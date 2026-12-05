import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    roundRectPath,
    UiFeedbackState,
    UiIconAtlas,
    UiIcons,
    UiKit,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import {
    CACTUS_RADIUS,
    CACTUS_WORLD_X,
    CACTUS_WORLD_Y,
    COMBO_WINDOW_SEC,
    DINING_LAMP_X,
    DINING_LAMP_Y,
    FEVER_DURATION_SEC,
    MOSQ_FIXED_DT,
    MOSQ_HITSTOP_COUNTER_SEC,
    MOSQ_HITSTOP_KILL_SEC,
    MOSQ_MAX_FRAME_DT,
    MOSQ_SLAP_BUFFER_SEC,
    MOSQ_WORLD_H,
    MOSQ_WORLD_W,
    MosqPerkId,
    MosqPerkIcon,
    MosquitoAudio,
    MosquitoEntity,
    MosquitoNightModel,
    NIGHT_SPECS,
    SLAP_WEAPONS,
    SlapWeaponId,
    STUDY_LAMP_X,
    STUDY_LAMP_Y,
} from './MosquitoModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface SplatMark {
    x: number;
    y: number;
    seed: number;
    age: number;
    isQueen: boolean;
}

interface SparkDot {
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

interface ImpactRing {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    color: string;
    life: number;
    maxLife: number;
}

interface GhostSoul {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    life: number;
    maxLife: number;
    isQueen: boolean;
}

interface ChainBoltFx {
    active: boolean;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    delay: number;
    life: number;
    maxLife: number;
}

interface ComicBurstFx {
    active: boolean;
    x: number;
    y: number;
    life: number;
    maxLife: number;
}

interface FloatingPop {
    active: boolean;
    x: number;
    y: number;
    vy: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface CactusSpine {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vrot: number;
    life: number;
    maxLife: number;
}

const MOSQUITO_MANIFEST: Record<string, string> = {
    room_study: './assets/textures/room_study.jpg',
    room_dining: './assets/textures/room_dining.jpg',
    hands_open: './assets/textures/hands_open.png',
    hands_clap: './assets/textures/hands_clap.png',
    book_idle: './assets/textures/book_idle.png',
    book_slam: './assets/textures/book_slam.png',
    zapper_idle: './assets/textures/zapper_idle.png',
    zapper_slam: './assets/textures/zapper_slam.png',
    mosq_0: './assets/textures/mosquito_3d_f0.png',
    mosq_1: './assets/textures/mosquito_3d_f1.png',
    mosq_2: './assets/textures/mosquito_3d_f2.png',
    mosq_3: './assets/textures/mosquito_3d_f3.png',
    mosq_4: './assets/textures/mosquito_3d_f4.png',
    mosq_5: './assets/textures/mosquito_3d_f5.png',
    mosq_arm_0: './assets/textures/mosquito_armored_f0.png',
    mosq_arm_1: './assets/textures/mosquito_armored_f1.png',
    mosq_arm_2: './assets/textures/mosquito_armored_f2.png',
    mosq_arm_3: './assets/textures/mosquito_armored_f3.png',
    mosq_arm_4: './assets/textures/mosquito_armored_f4.png',
    mosq_arm_5: './assets/textures/mosquito_armored_f5.png',
};

const DOCK_SLOT_W = 68;
const DOCK_SLOT_H = 58;
const DOCK_GAP = 10;
const DOCK_TOTAL_SLOTS_W = 4 * DOCK_SLOT_W + 3 * DOCK_GAP;
const DOCK_X0 = W * 0.5 - 189;
const DOCK_Y = H - 76;
const CLAP_CX = DOCK_X0 + DOCK_TOTAL_SLOTS_W + 46;
const CLAP_CY = DOCK_Y + DOCK_SLOT_H * 0.5;

// Top-Right single horizontal bedroom control strip
const TOP_ROW_CY = 40;
const LAMP_CX = W - 186;
const LAMP_CY = TOP_ROW_CY;
const FAN_CX = W - 134;
const FAN_CY = TOP_ROW_CY;
const PAUSE_CX = W - 82;
const PAUSE_CY = TOP_ROW_CY;
const SOUND_CX = W - 34;
const SOUND_CY = TOP_ROW_CY;
const TITLE_SOUND_CX = W - 40;
const TITLE_SOUND_CY = 40;

// Title bottom night sticker row
const TITLE_BTN_W = 76;
const TITLE_BTN_H = 52;
const TITLE_BTN_GAP = 10;
const TITLE_ROW_X0 = W * 0.5 - (6 * TITLE_BTN_W + 5 * TITLE_BTN_GAP) * 0.5;
const TITLE_ROW_Y = 532;

// Perk draft sticker cards
const PERK_CARD_W = 196;
const PERK_CARD_H = 236;
const PERK_CARD_GAP = 28;
const PERK_ROW_X0 = W * 0.5 - (3 * PERK_CARD_W + 2 * PERK_CARD_GAP) * 0.5;
const PERK_ROW_Y = 216;

// Tactile Analog Bedroom × Comic Pop-Art Sticker Palette
const PAPER_CREAM = '#FFFBEB';
const PAPER_WARM = '#F3EAD8';
const PLUM_WOOD = '#23192D';
const PLUM_DEEP = '#160F1E';
const PLUM_MID = '#352745';
const COMIC_INK = '#1C1427';
const LED_RED = '#FF4D4D';
const LAMP_GOLD = '#F59E0B';
const LAMP_GOLD_LIP = '#B45309';
const LAMP_BRIGHT = '#FBBF24';

const PERK_UI_META: Record<MosqPerkId, { shortName: string; badge: string }> = {
    chain_surge: { shortName: '电弧', badge: '+2' },
    silent_palm: { shortName: '静掌', badge: '+22%' },
    heavy_tome: { shortName: '重书', badge: '-40%' },
    coil_nova: { shortName: '香爆', badge: '+1' },
    zen_focus: { shortName: '凝神', badge: '+65%' },
    fever_spark: { shortName: '狂热', badge: '+3s' },
    gale_master: { shortName: '强风', badge: '-55%' },
    iron_skin: { shortName: '护体', badge: '-25%' },
};

/**
 * Tactile Analog Bedroom × Comic Pop-Art Sticker 《深夜拍蚊子》:
 * - Volumetric moonlight shafts, warm fixture cones & drifting midnight dust
 * - Physical digital bedside alarm clock, chunky itch/decibel gauges, tactile wall switches & comic sticker weapon tray
 * - Crisp PNG icons (UiIconAtlas) with minimal ring VFX and punchy 1-2 word comic callouts
 */
export class MosquitoGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new MosquitoNightModel();
    private readonly _sfx = new MosquitoAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();

    private _phase: 'title' | 'play' | 'perk' | 'pause' | 'result' = 'title';
    private _wonNight = false;
    private _titleEndlessSelected = false;
    private _pendingNextMode: 'campaign' | 'endless' = 'campaign';
    private _pendingNextNight = 1;
    private _time = 0;
    private _accum = 0;
    private _hitStop = 0;
    private _shake = 0;
    private _zoom = 1;
    private _modalAnim = 0;
    private _gradeStampPlayed = false;

    // Animated trailing delta bars for tactile gauge feel
    private _biteTrail = 0.15;
    private _noiseTrail = 0;

    private _camX = 680;
    private _camY = 470;
    private _prevCamX = 680;
    private _prevCamY = 470;
    private _camVx = 0;
    private _camVy = 0;
    private _reticleX = W * 0.5;
    private _reticleY = H * 0.5;
    private _prevReticleX = W * 0.5;
    private _prevReticleY = H * 0.5;
    private _reticleVx = 0;
    private _reticleVy = 0;
    private _weaponTilt = 0;
    private _lastSwipeDirX = 1;
    private _lastSwipeDirY = 0;
    private _slapSmear = 0;
    private _cactusWobble = 0;

    private _slapAnim = 0;
    private _slapCooldown = 0;
    private _slapBuffer = 0;
    private _victoryDelay = 0;
    private _headlineText = '';
    private _headlineColor = LAMP_BRIGHT;
    private _headlineTimer = 0;
    private _feverMaxDuration = FEVER_DURATION_SEC;
    private _biteFlash = 0;
    private _killReticleFlash = 0;
    private _nearestDx = 0;
    private _nearestDist = 9999;
    private _diveWhinedIds = new Set<number>();
    private _diveWhineCd = 0;
    private _counterGlintChirpIds = new Set<number>();
    private _counterGlintChirpCd = 0;
    private _coyoteHistory: Array<Map<number, { x: number; y: number }>> = [];
    private _splats: SplatMark[] = [];
    private readonly _sparks: SparkDot[] = [];
    private _sparkCursor = 0;
    private readonly _impactRings: ImpactRing[] = [];
    private _ringCursor = 0;
    private readonly _ghostSouls: GhostSoul[] = [];
    private _soulCursor = 0;
    private readonly _chainBolts: ChainBoltFx[] = [];
    private _boltCursor = 0;
    private readonly _comicBursts: ComicBurstFx[] = [];
    private _burstCursor = 0;
    private readonly _floatingPops: FloatingPop[] = [];
    private _popCursor = 0;
    private readonly _cactusSpines: CactusSpine[] = [];
    private _spineCursor = 0;

    private _keys = { up: false, down: false, left: false, right: false, shift: false };
    private _rightMouseDown = false;
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    private _ctxMenuHandler!: (e: MouseEvent) => void;
    private _mouseDownWinHandler!: (e: MouseEvent) => void;
    private _mouseUpWinHandler!: (e: MouseEvent) => void;
    private _blurHandler!: () => void;
    private _visChangeHandler!: () => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._model.loadSave();
        this._sfx.muted = this._model.muted;
        this._uiSfx.muted = this._model.muted;

        this._vp = new StageViewport(this.root, '#090C18');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 120; i++) {
            this._sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: '#EF4444', size: 6, life: 0, maxLife: 0.4 });
        }
        for (let i = 0; i < 4; i++) {
            this._impactRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 60, color: LAMP_BRIGHT, life: 0, maxLife: 0.17 });
        }
        for (let i = 0; i < 12; i++) {
            this._ghostSouls.push({ active: false, x: 0, y: 0, vx: 0, life: 0, maxLife: 1.1, isQueen: false });
            this._chainBolts.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, delay: 0, life: 0, maxLife: 0.26 });
            this._floatingPops.push({ active: false, x: 0, y: 0, vy: -64, text: '', color: '#4ADE80', size: 24, life: 0, maxLife: 0.85 });
        }
        for (let i = 0; i < 4; i++) {
            this._comicBursts.push({ active: false, x: 0, y: 0, life: 0, maxLife: 0.28 });
        }
        for (let i = 0; i < 24; i++) {
            this._cactusSpines.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, life: 0, maxLife: 0.55 });
        }

        this._model.startNight(0);
        this._modalAnim = 0;
        void this._atlas.preload(MOSQUITO_MANIFEST);
        void UiIconAtlas.preload(['core', 'combat', 'craft']);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onOut);

        this._ctxMenuHandler = (e: MouseEvent) => e.preventDefault();
        this._mouseDownWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = true;
        };
        this._mouseUpWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = false;
        };
        this._blurHandler = () => {
            this._clearHeldInputs();
            if (this._phase === 'play' && this._victoryDelay <= 0) {
                this._setPhase('pause');
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
        };
        this._visChangeHandler = () => {
            if (typeof document !== 'undefined' && document.hidden) {
                this._clearHeldInputs();
                if (this._phase === 'play' && this._victoryDelay <= 0) {
                    this._setPhase('pause');
                }
                this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            }
        };

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.up = true;
            if (e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.down = true;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = true;
            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                if (this._phase === 'title') {
                    this._uiSfx.playClickPop(1.1);
                    if (this._titleEndlessSelected) this._beginEndlessNight(6, true);
                    else this._beginNight(this._model.nightIndex, true);
                } else if (this._phase === 'play' && this._victoryDelay <= 0) {
                    this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
                    this._ui.triggerPop('clap_btn', CLAP_CX, CLAP_CY, LAMP_BRIGHT, 30);
                } else if (this._phase === 'result') {
                    this._uiSfx.playClickPop(1.1);
                    this._handleResultPrimary();
                }
                return;
            }
            if (this._phase === 'perk') {
                if (e.code === 'Digit1') this._choosePerk(0);
                if (e.code === 'Digit2') this._choosePerk(1);
                if (e.code === 'Digit3') this._choosePerk(2);
                return;
            }
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this._phase === 'play' && this._victoryDelay <= 0) this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
                return;
            }
            // Combat hotkeys strictly gated to active play phase!
            if (this._phase !== 'play' || this._victoryDelay > 0) return;

            if (e.code === 'KeyQ' || e.code === 'Tab') {
                e.preventDefault();
                this._cycleWeapon();
            }
            if (e.code === 'Digit1') this._selectWeapon('hands', 0);
            if (e.code === 'Digit2') this._selectWeapon('book', 1);
            if (e.code === 'Digit3') this._selectWeapon('zapper', 2);
            if (e.code === 'Digit4' || e.code === 'KeyC') this._tryDeployCoil();
            if (e.code === 'KeyL') this._toggleLampAction();
            if (e.code === 'KeyF') this._toggleFanAction();
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.up = false;
            if (e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.down = false;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.left = false;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.right = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = false;
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
            window.addEventListener('contextmenu', this._ctxMenuHandler);
            window.addEventListener('mousedown', this._mouseDownWinHandler);
            window.addEventListener('mouseup', this._mouseUpWinHandler);
            window.addEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', this._visChangeHandler);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    private _applyUrlShowcaseIfRequested(): void {
        if (typeof window === 'undefined' || !window.location?.search) return;
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('showcase');
        if (!mode) return;
        if (mode === 'play') {
            this._beginNight(0);
        } else if (mode === 'zapper') {
            this._model.highestUnlockedNight = 2;
            this._beginNight(2);
            this._model.weapon = 'zapper';
            this._model.fanOn = true;
            this._model.comboCount = 3;
            this._model.comboTimer = COMBO_WINDOW_SEC;
            this._model.feverTimer = 4.8;
            this._model.deployCoil(540, 460);
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 760;
                q.y = 350;
                q.hp = 3;
                q.state = 'perch';
            }
            this._spawnChainBolt(540, 420, 740, 355);
            this._spawnImpactRing(540, 420, '#38BDF8', 110);
        } else if (mode === 'boss') {
            this._model.highestUnlockedNight = 2;
            this._beginNight(2);
            this._model.weapon = 'book';
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 690;
                q.y = 350;
                q.hp = 2;
                q.state = 'dive';
                q.diveProgress = 0.52;
            }
        } else if (mode === 'result') {
            this._beginNight(0);
            this._model.killsThisNight = 4;
            this._model.maxComboThisNight = 3;
            this._model.counterKillsThisNight = 1;
            this._model.bitePercent = 12;
            this._wonNight = true;
            this._setPhase('result');
            this._modalAnim = 1;
        } else if (mode === 'endless') {
            this._beginEndlessNight(9, true);
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('fever_spark');
            this._model.applyPerk('coil_nova');
            this._model.weapon = 'zapper';
            this._model.comboCount = 3;
            this._model.comboTimer = COMBO_WINDOW_SEC;
            this._model.feverTimer = 5.4;
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 760;
                q.y = 365;
                q.hp = 4;
                q.state = 'perch';
            }
        } else if (mode === 'endless_n15') {
            this._beginEndlessNight(15, true);
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('fever_spark');
            this._model.applyPerk('coil_nova');
            this._model.applyPerk('iron_skin');
            this._model.weapon = 'zapper';
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 740;
                q.y = 355;
                q.hp = Math.max(2, Math.floor(q.maxHp * 0.4));
                q.state = 'dive';
                q.diveProgress = 0.52;
            }
        } else if (mode === 'perk') {
            this._beginEndlessNight(6, true);
            this._model.applyPerk('chain_surge');
            this._model.rollPerkDraft();
            this._pendingNextMode = 'endless';
            this._pendingNextNight = 7;
            this._setPhase('perk');
            this._modalAnim = 1;
        } else if (mode === 'title_endless') {
            this._model.highestUnlockedNight = 4;
            this._model.nightGrades = ['S', 'S', 'A', 'S', 'A'];
            this._model.bestEndlessNight = 11;
            this._model.totalKills = 86;
            this._titleEndlessSelected = true;
            this._setPhase('title');
            this._modalAnim = 1;
        }
    }

    protected override onStart(): void {
        this._render(1);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onOut);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('keyup', this._keyUpHandler);
            window.removeEventListener('contextmenu', this._ctxMenuHandler);
            window.removeEventListener('mousedown', this._mouseDownWinHandler);
            window.removeEventListener('mouseup', this._mouseUpWinHandler);
            window.removeEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this._visChangeHandler);
            if (document.body) document.body.style.cursor = 'default';
        }
        this._uiSfx.dispose();
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        this._sfx.unlock();
        const sharedCtx = this._sfx.getContext();
        if (sharedCtx) this._uiSfx.attachContext(sharedCtx);
        this._uiSfx.unlock();
    }

    private _clearHeldInputs(): void {
        this._keys.up = false;
        this._keys.down = false;
        this._keys.left = false;
        this._keys.right = false;
        this._keys.shift = false;
        this._rightMouseDown = false;
        this._camVx = 0;
        this._camVy = 0;
    }

    private _syncCursor(): void {
        if (typeof document === 'undefined' || !document.body) return;
        if (this._phase === 'play' && !this._ui.hoverId) {
            document.body.style.cursor = 'none';
        } else {
            document.body.style.cursor = this._ui.hoverId ? 'pointer' : 'default';
        }
    }

    private _screenToWorld(sx: number, sy: number): { x: number; y: number } {
        const z = Math.max(0.5, this._zoom);
        return {
            x: this._camX + (sx - W * 0.5) / z,
            y: this._camY + (sy - H * 0.5) / z,
        };
    }

    private _setPhase(next: 'title' | 'play' | 'perk' | 'pause' | 'result'): void {
        this._phase = next;
        this._modalAnim = 0;
        this._gradeStampPlayed = false;
        this._ui.setPressed(null);
        this._ui.setHover(null);
        if (next !== 'play') this._clearHeldInputs();
        this._syncCursor();
    }

    private _beginNight(idx: number, resetPerks = true): void {
        this._model.startNight(idx, Math.random, resetPerks);
        this._resetStageVisuals();
        this._setPhase('play');
    }

    private _beginEndlessNight(nightNum: number, resetRun = false): void {
        this._model.startEndlessNight(nightNum, resetRun);
        this._resetStageVisuals();
        this._setPhase('play');
    }

    private _resetStageVisuals(): void {
        this._camX = 680;
        this._camY = 470;
        this._prevCamX = this._camX;
        this._prevCamY = this._camY;
        this._camVx = 0;
        this._camVy = 0;
        this._reticleX = W * 0.5;
        this._reticleY = H * 0.5;
        this._prevReticleX = W * 0.5;
        this._prevReticleY = H * 0.5;
        this._reticleVx = 0;
        this._reticleVy = 0;
        this._weaponTilt = 0;
        this._lastSwipeDirX = 1;
        this._lastSwipeDirY = 0;
        this._slapSmear = 0;
        this._cactusWobble = 0;
        this._biteTrail = this._model.bitePercent / 100;
        this._noiseTrail = 0;
        this._slapAnim = 0;
        this._slapCooldown = 0;
        this._slapBuffer = 0;
        this._hitStop = 0;
        this._shake = 0;
        this._victoryDelay = 0;
        this._headlineText = '';
        this._headlineTimer = 0;
        this._feverMaxDuration = FEVER_DURATION_SEC;
        this._biteFlash = 0;
        this._killReticleFlash = 0;
        this._zoom = 1;
        this._diveWhinedIds.clear();
        this._diveWhineCd = 0;
        this._counterGlintChirpIds.clear();
        this._counterGlintChirpCd = 0;
        this._coyoteHistory = [];
        this._splats = [];
        for (const p of this._sparks) p.active = false;
        for (const r of this._impactRings) r.active = false;
        for (const s of this._ghostSouls) s.active = false;
        for (const b of this._chainBolts) b.active = false;
        for (const c of this._comicBursts) c.active = false;
        for (const f of this._floatingPops) f.active = false;
        for (const sp of this._cactusSpines) sp.active = false;
        this._vp?.setShake(0, 0);
    }

    private _handleResultPrimary(): void {
        if (!this._wonNight) {
            if (this._model.endlessMode) this._beginEndlessNight(this._model.endlessNight, false);
            else this._beginNight(this._model.nightIndex, false);
            return;
        }
        // Won the night! Queue next stage (seamlessly entering Endless Night 6 after Night 5!) and open 3-Choice Sleep Perk Draft!
        if (this._model.endlessMode) {
            this._pendingNextMode = 'endless';
            this._pendingNextNight = this._model.endlessNight + 1;
        } else if (this._model.nightIndex >= NIGHT_SPECS.length - 1) {
            this._pendingNextMode = 'endless';
            this._pendingNextNight = 6;
        } else {
            this._pendingNextMode = 'campaign';
            this._pendingNextNight = this._model.nightIndex + 1;
        }
        this._model.rollPerkDraft();
        this._setPhase('perk');
    }

    private _choosePerk(slotIdx: number): void {
        const picks = this._model.pendingPerkDraft;
        if (!picks || slotIdx < 0 || slotIdx >= picks.length) return;
        const chosen = picks[slotIdx];
        this._model.applyPerk(chosen.id);
        const cx = PERK_ROW_X0 + slotIdx * (PERK_CARD_W + PERK_CARD_GAP) + PERK_CARD_W * 0.5;
        this._ui.triggerPop(`perk_${slotIdx}`, cx, PERK_ROW_Y + PERK_CARD_H * 0.5, chosen.color, 34);
        this._uiSfx.playStarPop(2);
        if (this._pendingNextMode === 'endless') {
            this._beginEndlessNight(this._pendingNextNight, false);
        } else {
            this._beginNight(this._pendingNextNight, false);
        }
    }

    private _selectWeapon(w: SlapWeaponId, slotIdx: number): void {
        const sx = DOCK_X0 + slotIdx * (DOCK_SLOT_W + DOCK_GAP) + DOCK_SLOT_W * 0.5;
        const sy = DOCK_Y + DOCK_SLOT_H * 0.5;
        if (!this._model.isWeaponUnlocked(w)) {
            this._ui.triggerReject(`slot_${slotIdx}`);
            this._uiSfx.playReject();
            return;
        }
        this._model.weapon = w;
        this._ui.triggerPop(`slot_${slotIdx}`, sx, sy, LAMP_BRIGHT, 28);
        this._uiSfx.playClickPop(1.0 + slotIdx * 0.12);
    }

    private _cycleWeapon(): void {
        if (this._model.weapon === 'hands') this._selectWeapon('book', 1);
        else if (this._model.weapon === 'book' && this._model.isWeaponUnlocked('zapper')) this._selectWeapon('zapper', 2);
        else this._selectWeapon('hands', 0);
    }

    private _toggleLampAction(): void {
        this._model.toggleLamp();
        this._ui.triggerPop('lamp_btn', LAMP_CX, LAMP_CY, LAMP_BRIGHT, 26);
        this._sfx.playWallSwitch(this._model.lampWarmOn);
    }

    private _toggleFanAction(): void {
        this._model.toggleFan();
        this._ui.triggerPop('fan_btn', FAN_CX, FAN_CY, PAPER_CREAM, 26);
        this._sfx.playWallSwitch(this._model.fanOn);
        this._sfx.playFanToggle(this._model.fanOn);
    }

    private _toggleSoundAction(cx: number, cy: number): void {
        this._model.muted = !this._model.muted;
        this._sfx.muted = this._model.muted;
        this._uiSfx.muted = this._model.muted;
        this._model.saveProgress();
        this._ui.triggerPop('sound_btn', cx, cy, LAMP_BRIGHT, 24);
        if (!this._model.muted) {
            this._unlockAudio();
            this._uiSfx.playClickPop(1.2);
        } else {
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
        }
    }

    private _compactHeadline(raw: string): string {
        if (!raw) return '';
        if (raw === 'COUNTER SLAP!!') return 'COUNTER!';
        if (raw === 'QUEEN SLAYER!!') return 'QUEEN DOWN!';
        if (raw.startsWith('OUCH!')) return 'OUCH!';
        if (raw.startsWith('SHH!!')) return 'SHH!!';
        if (raw.startsWith('震晕')) return 'STUNNED!';
        if (raw.startsWith('母皇受创')) return 'CRIT!';
        return raw;
    }

    private _tryDeployCoil(): void {
        const sx = DOCK_X0 + 3 * (DOCK_SLOT_W + DOCK_GAP) + DOCK_SLOT_W * 0.5;
        const sy = DOCK_Y + DOCK_SLOT_H * 0.5;
        if (this._phase !== 'play' || this._victoryDelay > 0) return;
        const pos = this._screenToWorld(this._reticleX, this._reticleY);
        if (this._model.deployCoil(pos.x, pos.y)) {
            this._ui.triggerPop('slot_3', sx, sy, '#22C55E', 28);
            this._sfx.playCoilLight();
            this._spawnSparks(pos.x, pos.y, '#4ADE80', 14);
            this._spawnImpactRing(pos.x, pos.y, '#4ADE80', 48);
            this._headlineText = 'COIL LIT!';
            this._headlineColor = '#4ADE80';
            this._headlineTimer = 0.78;
        } else {
            this._ui.triggerReject('slot_3');
            this._uiSfx.playReject();
        }
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._phase === 'title') {
            if (Math.hypot(px - TITLE_SOUND_CX, py - TITLE_SOUND_CY) <= 24) return 'sound_btn';
            for (let i = 0; i < NIGHT_SPECS.length; i++) {
                const bx = TITLE_ROW_X0 + i * (TITLE_BTN_W + TITLE_BTN_GAP);
                if (VfxDraw.hitRect(px, py, bx, TITLE_ROW_Y, TITLE_BTN_W, TITLE_BTN_H)) return `night_${i}`;
            }
            const endX = TITLE_ROW_X0 + 5 * (TITLE_BTN_W + TITLE_BTN_GAP);
            if (VfxDraw.hitRect(px, py, endX, TITLE_ROW_Y, TITLE_BTN_W, TITLE_BTN_H)) return 'night_endless';
            if (VfxDraw.hitRect(px, py, W * 0.5 - 108, 602, 216, 60)) return 'play_btn';
            return null;
        }
        if (this._phase === 'perk') {
            const picks = this._model.pendingPerkDraft ?? [];
            for (let i = 0; i < picks.length; i++) {
                const cx = PERK_ROW_X0 + i * (PERK_CARD_W + PERK_CARD_GAP);
                if (VfxDraw.hitRect(px, py, cx, PERK_ROW_Y, PERK_CARD_W, PERK_CARD_H)) return `perk_${i}`;
            }
            return null;
        }
        if (this._phase === 'pause') {
            if (Math.hypot(px - (W * 0.5 - 92), py - (H * 0.5 + 18)) <= 36) return 'pause_resume';
            if (Math.hypot(px - W * 0.5, py - (H * 0.5 + 18)) <= 36) return 'pause_restart';
            if (Math.hypot(px - (W * 0.5 + 92), py - (H * 0.5 + 18)) <= 36) return 'pause_menu';
            return null;
        }
        if (this._phase === 'result') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 144, 468, 200, 58)) return 'res_primary';
            if (Math.hypot(px - (W * 0.5 + 104), py - 497) <= 32) return 'res_menu';
            return null;
        }

        // Play HUD interactive hit targets
        if (Math.hypot(px - SOUND_CX, py - SOUND_CY) <= 22) return 'sound_btn';
        if (Math.hypot(px - PAUSE_CX, py - PAUSE_CY) <= 22) return 'pause_btn';
        if (VfxDraw.hitRect(px, py, LAMP_CX - 22, LAMP_CY - 23, 44, 46)) return 'lamp_btn';
        if (VfxDraw.hitRect(px, py, FAN_CX - 22, FAN_CY - 23, 44, 46)) return 'fan_btn';
        for (let i = 0; i < 4; i++) {
            const sx = DOCK_X0 + i * (DOCK_SLOT_W + DOCK_GAP);
            if (VfxDraw.hitRect(px, py, sx, DOCK_Y, DOCK_SLOT_W, DOCK_SLOT_H)) return `slot_${i}`;
        }
        if (Math.hypot(px - CLAP_CX, py - CLAP_CY) <= 34) return 'clap_btn';
        return null;
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._phase === 'play' && !hit) {
            this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
            this._reticleY = Math.max(36, Math.min(H - 36, pt.y));
        }
        if (this._ui.setHover(hit)) {
            this._uiSfx.playHoverTick();
        }
        this._syncCursor();
    }

    private _onUp(): void {
        this._ui.setPressed(null);
    }

    private _onOut(): void {
        this._ui.setPressed(null);
        this._ui.setHover(null);
        if (typeof document !== 'undefined' && document.body) {
            document.body.style.cursor = 'default';
        }
    }

    private _onDown(e: Laya.Event): void {
        if ((e.nativeEvent as MouseEvent | undefined)?.button === 2) return;

        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (hit !== 'sound_btn') {
            this._unlockAudio();
        }

        if (this._phase === 'title') {
            if (hit === 'sound_btn') {
                this._toggleSoundAction(TITLE_SOUND_CX, TITLE_SOUND_CY);
                return;
            }
            if (hit === 'night_endless') {
                this._titleEndlessSelected = true;
                this._ui.triggerPop('night_endless', pt.x, pt.y, '#C084FC', 28);
                this._uiSfx.playClickPop(1.22);
                return;
            }
            if (hit && hit.startsWith('night_')) {
                const idx = parseInt(hit.slice(6), 10);
                if (idx <= this._model.highestUnlockedNight) {
                    this._titleEndlessSelected = false;
                    this._model.nightIndex = idx;
                    this._ui.triggerPop(hit, pt.x, pt.y, LAMP_BRIGHT, 28);
                    this._uiSfx.playClickPop(1.1);
                } else {
                    this._ui.triggerReject(hit);
                    this._uiSfx.playReject();
                }
                return;
            }
            if (hit === 'play_btn') {
                this._ui.triggerPop('play_btn', pt.x, pt.y, this._titleEndlessSelected ? '#C084FC' : LAMP_BRIGHT, 34);
                this._uiSfx.playClickPop(1.18);
                if (this._titleEndlessSelected) this._beginEndlessNight(6, true);
                else this._beginNight(this._model.nightIndex, true);
            }
            return;
        }
        if (this._phase === 'perk') {
            if (hit && hit.startsWith('perk_')) {
                const idx = parseInt(hit.slice(5), 10);
                this._choosePerk(idx);
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'pause_resume' || !hit) {
                this._uiSfx.playClickPop(1.1);
                this._setPhase('play');
            } else if (hit === 'pause_restart') {
                this._uiSfx.playClickPop(0.95);
                if (this._model.endlessMode) this._beginEndlessNight(this._model.endlessNight, false);
                else this._beginNight(this._model.nightIndex, false);
            } else if (hit === 'pause_menu') {
                this._uiSfx.playClickPop(0.85);
                this._setPhase('title');
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_primary') {
                this._uiSfx.playClickPop(1.15);
                this._handleResultPrimary();
            } else if (hit === 'res_menu') {
                this._uiSfx.playClickPop(0.9);
                this._setPhase('title');
            }
            return;
        }

        // Play HUD clicks (reticle position is preserved so CLAP & COIL fire at the player's aimed spot!)
        if (hit === 'sound_btn') {
            this._toggleSoundAction(SOUND_CX, SOUND_CY);
            return;
        }
        if (hit === 'pause_btn') {
            if (this._victoryDelay > 0) return;
            this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, LAMP_BRIGHT, 24);
            this._uiSfx.playClickPop(0.9);
            this._setPhase('pause');
            return;
        }
        if (this._victoryDelay > 0) return;
        if (hit === 'lamp_btn') {
            this._toggleLampAction();
            return;
        }
        if (hit === 'fan_btn') {
            this._toggleFanAction();
            return;
        }
        if (hit === 'slot_0') {
            this._selectWeapon('hands', 0);
            return;
        }
        if (hit === 'slot_1') {
            this._selectWeapon('book', 1);
            return;
        }
        if (hit === 'slot_2') {
            this._selectWeapon('zapper', 2);
            return;
        }
        if (hit === 'slot_3') {
            this._tryDeployCoil();
            return;
        }
        if (hit === 'clap_btn') {
            this._ui.triggerPop('clap_btn', CLAP_CX, CLAP_CY, LAMP_BRIGHT, 30);
            this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
            return;
        }

        // Playfield click: update reticle to click spot and test un-zoomed world coordinates!
        this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
        this._reticleY = Math.max(36, Math.min(H - 36, pt.y));

        // Lamp Lure Clickable In-World Switches (Study Desk Lamp OR Dining Wall Switch!)
        const clickWorld = this._screenToWorld(pt.x, pt.y);
        if (
            Math.hypot(clickWorld.x - STUDY_LAMP_X, clickWorld.y - STUDY_LAMP_Y) < 60 ||
            Math.hypot(clickWorld.x - 1955, clickWorld.y - 460) < 46
        ) {
            this._toggleLampAction();
            this._spawnSparks(clickWorld.x, clickWorld.y, '#FEF08A', 12);
            return;
        }

        this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
        this._ui.triggerPop('clap_btn', pt.x, pt.y, PAPER_CREAM, 22);
    }

    private _onFrame(rawDt: number): void {
        const dt = Math.min(MOSQ_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= MOSQ_FIXED_DT && steps < 4) {
            this._stepFixed(MOSQ_FIXED_DT);
            this._accum -= MOSQ_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > MOSQ_FIXED_DT) this._accum = 0;
        this._render(this._accum / MOSQ_FIXED_DT);
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') {
            this._modalAnim = Math.min(1, this._modalAnim + dt * 3.4);
            if (this._phase === 'result' && this._modalAnim > 0.55 && !this._gradeStampPlayed) {
                this._gradeStampPlayed = true;
                this._uiSfx.playStarPop(this._wonNight ? 2 : 0);
                this._shake = 6;
            }
        }

        // Smooth trailing gauges
        const biteTarget = this._model.bitePercent / 100;
        this._biteTrail += (biteTarget - this._biteTrail) * Math.min(1, dt * (biteTarget > this._biteTrail ? 14 : 3.5));
        const noiseTarget = this._model.noisePercent / 100;
        this._noiseTrail += (noiseTarget - this._noiseTrail) * Math.min(1, dt * 4.0);

        this._prevCamX = this._camX;
        this._prevCamY = this._camY;

        const targetZoom = this._victoryDelay > 0 ? 1.065 : this._model.focusing ? 1.075 : 1.0;
        this._zoom += (targetZoom - this._zoom) * Math.min(1, dt * 8);

        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 42);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        // True hitstop freeze: locks weapon slap peak, sparks, impact rings, and world motion so hits genuinely pop!
        if (this._phase === 'play' && this._hitStop > 0) {
            this._prevReticleX = this._reticleX;
            this._prevReticleY = this._reticleY;
            this._hitStop = Math.max(0, this._hitStop - dt);
            return;
        }

        // Track smooth cursor velocity for dynamic velocity-tilted weapons (±11°) & fast-swipe smear streaks!
        const rawVx = (this._reticleX - this._prevReticleX) / dt;
        const rawVy = (this._reticleY - this._prevReticleY) / dt;
        this._prevReticleX = this._reticleX;
        this._prevReticleY = this._reticleY;
        const velSmooth = Math.min(1, dt * 14);
        this._reticleVx += (rawVx - this._reticleVx) * velSmooth;
        this._reticleVy += (rawVy - this._reticleVy) * velSmooth;
        const maxTiltRad = (11 * Math.PI) / 180;
        const targetTilt = Math.max(-maxTiltRad, Math.min(maxTiltRad, this._reticleVx * 0.00024));
        this._weaponTilt += (targetTilt - this._weaponTilt) * Math.min(1, dt * 12);

        const vfxDt = this._victoryDelay > 0 ? dt * 0.48 : dt;
        if (this._slapBuffer > 0) this._slapBuffer = Math.max(0, this._slapBuffer - dt);
        if (this._slapCooldown > 0) this._slapCooldown = Math.max(0, this._slapCooldown - dt);
        if (this._slapAnim > 0) this._slapAnim = Math.max(0, this._slapAnim - vfxDt * 3.85);
        if (this._slapSmear > 0) this._slapSmear = Math.max(0, this._slapSmear - vfxDt * 6.2);
        if (this._cactusWobble > 0) this._cactusWobble = Math.max(0, this._cactusWobble - vfxDt * 1.38);
        if (this._headlineTimer > 0) this._headlineTimer = Math.max(0, this._headlineTimer - dt);
        if (this._biteFlash > 0) this._biteFlash = Math.max(0, this._biteFlash - dt * 2.4);
        if (this._killReticleFlash > 0) this._killReticleFlash = Math.max(0, this._killReticleFlash - dt * 3.8);
        if (this._diveWhineCd > 0) this._diveWhineCd = Math.max(0, this._diveWhineCd - dt);
        if (this._counterGlintChirpCd > 0) this._counterGlintChirpCd = Math.max(0, this._counterGlintChirpCd - dt);

        for (const s of this._splats) {
            if (s.age < 1) s.age += vfxDt;
        }
        for (const sp of this._sparks) {
            if (!sp.active) continue;
            sp.x += sp.vx * vfxDt;
            sp.y += sp.vy * vfxDt;
            sp.vy += 280 * vfxDt;
            sp.life -= vfxDt;
            if (sp.life <= 0) sp.active = false;
        }
        for (const r of this._impactRings) {
            if (!r.active) continue;
            r.life -= vfxDt;
            if (r.life <= 0) r.active = false;
            else r.r = 12 + (r.maxR - 12) * (1 - r.life / r.maxLife);
        }
        for (const s of this._ghostSouls) {
            if (!s.active) continue;
            s.life -= vfxDt;
            s.y -= 54 * vfxDt;
            s.x += (s.vx + Math.sin(this._time * 6 + s.y * 0.04) * 26) * vfxDt;
            if (s.life <= 0) s.active = false;
        }
        for (const b of this._chainBolts) {
            if (!b.active) continue;
            if (b.delay > 0) {
                b.delay = Math.max(0, b.delay - vfxDt);
                continue;
            }
            b.life -= vfxDt;
            if (b.life <= 0) b.active = false;
        }
        for (const cb of this._comicBursts) {
            if (!cb.active) continue;
            cb.life -= vfxDt;
            if (cb.life <= 0) cb.active = false;
        }
        for (const fp of this._floatingPops) {
            if (!fp.active) continue;
            fp.life -= vfxDt;
            fp.y += fp.vy * vfxDt;
            fp.vy *= Math.pow(0.18, vfxDt);
            if (fp.life <= 0) fp.active = false;
        }
        for (const sp of this._cactusSpines) {
            if (!sp.active) continue;
            sp.x += sp.vx * vfxDt;
            sp.y += sp.vy * vfxDt;
            sp.vy += 420 * vfxDt;
            sp.rot += sp.vrot * vfxDt;
            sp.life -= vfxDt;
            if (sp.life <= 0) sp.active = false;
        }

        // Gentle atmospheric title-stage camera sway & lazy mosquito flutter!
        if (this._phase === 'title') {
            this._camX = 690 + Math.sin(this._time * 0.32) * 44;
            this._camY = 456 + Math.cos(this._time * 0.25) * 10;
            for (const m of this._model.mosquitoes) {
                if (!m.alive) continue;
                m.wingPhase += dt * 28;
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            return;
        }

        if (this._phase !== 'play') {
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            return;
        }

        // Dramatic slow-mo victory beat so final-kill splat, rising soul & SWEET DREAMS! play out cleanly!
        if (this._victoryDelay > 0) {
            this._victoryDelay = Math.max(0, this._victoryDelay - dt);
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            if (this._victoryDelay === 0) {
                this._setPhase('result');
            }
            return;
        }

        // Silky velocity-integrated camera panning with smooth deadzone ramp (pauses edge-pan over HUD!)
        const overHud = this._ui.hoverId !== null;
        const normX = (this._reticleX / W - 0.5) * 2;
        const normY = (this._reticleY / H - 0.5) * 2;
        const edgeRamp = (norm: number): number => {
            const abs = Math.abs(norm);
            if (abs <= 0.28) return 0;
            return Math.sign(norm) * Math.min(1, (abs - 0.28) / 0.72);
        };
        const keyX = (this._keys.right ? 1 : 0) - (this._keys.left ? 1 : 0);
        const keyY = (this._keys.down ? 1 : 0) - (this._keys.up ? 1 : 0);
        const desiredVx = keyX * 560 + (overHud ? 0 : edgeRamp(normX) * 340);
        const desiredVy = keyY * 380 + (overHud ? 0 : edgeRamp(normY) * 220);
        const camSmooth = Math.min(1, dt * 12);
        this._camVx += (desiredVx - this._camVx) * camSmooth;
        this._camVy += (desiredVy - this._camVy) * camSmooth;
        const minCamX = W * 0.5;
        const maxCamX = MOSQ_WORLD_W - W * 0.5;
        const minCamY = H * 0.5;
        const maxCamY = MOSQ_WORLD_H - H * 0.5;
        const nextCamX = this._camX + this._camVx * dt;
        const nextCamY = this._camY + this._camVy * dt;
        if (nextCamX <= minCamX || nextCamX >= maxCamX) this._camVx = 0;
        if (nextCamY <= minCamY || nextCamY >= maxCamY) this._camVy = 0;
        this._camX = Math.max(minCamX, Math.min(maxCamX, nextCamX));
        this._camY = Math.max(minCamY, Math.min(maxCamY, nextCamY));

        const aimWorld = this._screenToWorld(this._reticleX, this._reticleY);
        const aimWorldX = aimWorld.x;
        const aimWorldY = aimWorld.y;

        // Snapshot live mosquito positions for subtle 55ms coyote hit-frame forgiveness (model stays 100% deterministic!)
        const coyoteSnap = new Map<number, { x: number; y: number }>();
        for (const m of this._model.mosquitoes) {
            if (m.alive) coyoteSnap.set(m.id, { x: m.x, y: m.y });
        }
        this._coyoteHistory.push(coyoteSnap);
        if (this._coyoteHistory.length > 4) this._coyoteHistory.shift();

        if (this._slapBuffer > 0 && this._slapCooldown <= 0 && this._model.handStunTimer <= 0) {
            this._slapBuffer = 0;
            const w = SLAP_WEAPONS[this._model.weapon];
            this._slapCooldown = w.cooldown;
            this._slapAnim = 1.0;

            // Capture directional swipe vector for fast-swing comic smear streaks!
            const swipeSpd = Math.hypot(this._reticleVx, this._reticleVy);
            if (swipeSpd > 80) {
                this._lastSwipeDirX = this._reticleVx / swipeSpd;
                this._lastSwipeDirY = this._reticleVy / swipeSpd;
            } else {
                this._lastSwipeDirX = this._model.weapon === 'hands' ? 0 : -0.82;
                this._lastSwipeDirY = this._model.weapon === 'hands' ? -1 : -0.57;
            }
            this._slapSmear = Math.max(0.55, Math.min(1, swipeSpd / 850));

            // 55ms coyote hit-frame forgiveness when a darting mosquito just slipped off the crosshair edge
            const slapAim = this._applyCoyoteHitForgiveness(aimWorldX, aimWorldY);
            const res = this._model.performSlap(slapAim.x, slapAim.y);
            if (res.silentKill && !res.counterKill && res.chainArcs.length === 0) {
                this._sfx.playSilentThwip(res.comboAfter);
            } else if (!res.prickedCactus) {
                this._sfx.playSlap(this._model.weapon, res.hits.length > 0, res.comboAfter, res.counterKill, res.chainArcs.length);
            }
            if (res.noiseScatter) {
                this._sfx.playNeighborThump();
            }
            this._shake = res.counterKill
                ? 12
                : res.kills.length > 0
                  ? 9
                  : res.noiseScatter
                    ? 9
                    : res.prickedCactus
                      ? 8
                      : this._model.weapon === 'book'
                        ? 6
                        : 3;

            if (this._model.feverTimer > 0 && (res.kills.length > 0 || this._model.feverTimer > this._feverMaxDuration)) {
                this._feverMaxDuration = Math.max(FEVER_DURATION_SEC, this._model.feverTimer);
            }

            const ringCol =
                this._model.weapon === 'zapper'
                    ? '#38BDF8'
                    : this._model.feverTimer > 0
                      ? LAMP_BRIGHT
                      : this._model.weapon === 'book'
                        ? '#FDE047'
                        : PAPER_CREAM;
            this._spawnImpactRing(slapAim.x, slapAim.y, ringCol, Math.min(58, w.radius * 0.62));

            for (let ci = 0; ci < res.chainArcs.length; ci++) {
                const arc = res.chainArcs[ci];
                this._spawnChainBolt(arc.x1, arc.y1, arc.x2, arc.y2, ci * 0.035);
            }

            if (res.prickedCactus) {
                this._cactusWobble = 1.0;
                this._spawnCactusSpines(693, 546, 14);
                this._spawnSparks(CACTUS_WORLD_X, CACTUS_WORLD_Y, '#4ADE80', 12);
                this._spawnFloatingPop(693, 472, 'OUCH!', '#4ADE80', 26);
                this._sfx.playCactusBoing();
            } else if (res.kills.length > 0) {
                this._hitStop = res.counterKill ? MOSQ_HITSTOP_COUNTER_SEC : MOSQ_HITSTOP_KILL_SEC;
                this._zoom = res.counterKill ? 1.09 : 1.05;
                this._killReticleFlash = 1.0;
                const sparkCol = res.counterKill ? '#FDE047' : this._model.weapon === 'zapper' ? '#38BDF8' : '#EF4444';
                for (const k of res.kills) {
                    this._splats.push({ x: k.x, y: k.y, seed: k.id * 17.3, age: 0, isQueen: k.kind === 'queen' });
                    this._spawnGhostSoul(k.x, k.y, k.kind === 'queen');
                    this._spawnSparks(k.x, k.y, sparkCol, res.counterKill ? 26 : 20);
                }
                if (res.counterKill) {
                    const anchor = res.kills[0];
                    const relief =
                        8 + 6 * this._model.getPerkStacks('zen_focus') + (this._model.hasMutator('blood_moon') ? 4 : 0);
                    this._spawnComicBurst(anchor.x, anchor.y);
                    this._spawnFloatingPop(anchor.x, anchor.y - 26, `-${relief}%`, '#4ADE80', 28);
                } else if (res.silentKill && this._model.getPerkStacks('silent_palm') > 0) {
                    const anchor = res.kills[0];
                    this._spawnFloatingPop(anchor.x, anchor.y - 24, `-${5 * this._model.getPerkStacks('silent_palm')}%`, '#86EFAC', 22);
                }
                for (const h of res.hits) {
                    if (!res.kills.includes(h)) {
                        this._spawnSparks(h.x, h.y, '#FEF08A', 10);
                    }
                }
            } else if (res.hits.length > 0) {
                const hitCol = this._model.weapon === 'zapper' ? '#38BDF8' : '#FEF08A';
                for (const h of res.hits) {
                    this._spawnSparks(h.x, h.y, hitCol, 12);
                }
            } else {
                this._spawnSparks(slapAim.x, slapAim.y, '#FEF08A', 8);
            }

            if (res.headline) {
                this._headlineText = this._compactHeadline(res.headline);
                this._headlineColor = res.counterKill || res.chainArcs.length > 0
                    ? '#FBBF24'
                    : res.silentKill
                      ? '#86EFAC'
                      : res.prickedCactus
                        ? '#4ADE80'
                        : res.noiseScatter && res.kills.length === 0
                          ? '#FCA5A5'
                          : PAPER_CREAM;
                this._headlineTimer = 0.92;
            }
        }

        const wantsFocus = this._keys.shift || this._rightMouseDown;
        // Pass camera view center (NOT cursor!) so stereo buzz, radar & dive trajectories match camera!
        const step = this._model.step(dt, this._camX, this._camY, wantsFocus);
        if (this._model.feverTimer <= 0) {
            this._feverMaxDuration = FEVER_DURATION_SEC;
        }
        this._nearestDist = step.nearestDist;
        this._nearestDx = step.nearestDx;
        this._sfx.updateBuzz(true, step.nearestDist, step.nearestDx, this._time, this._model.focusing);

        // Rising dive-whine telegraph + razor Counter-Slap eye-glint chirp when crossing diveProgress >= 0.35!
        for (const m of this._model.mosquitoes) {
            if (!m.alive || m.state !== 'dive') {
                this._diveWhinedIds.delete(m.id);
                this._counterGlintChirpIds.delete(m.id);
            } else {
                if (m.diveProgress >= 0.26 && !this._diveWhinedIds.has(m.id)) {
                    this._diveWhinedIds.add(m.id);
                    if (this._diveWhineCd <= 0) {
                        this._sfx.playDiveWhine(m.x - this._camX, m.kind === 'queen');
                        this._diveWhineCd = 0.35;
                    }
                }
                if (m.diveProgress >= 0.35 && !this._counterGlintChirpIds.has(m.id)) {
                    this._counterGlintChirpIds.add(m.id);
                    if (this._counterGlintChirpCd <= 0) {
                        this._sfx.playCounterGlintChirp(m.x - this._camX);
                        this._counterGlintChirpCd = 0.28;
                    }
                } else if (m.diveProgress < 0.35) {
                    this._counterGlintChirpIds.delete(m.id);
                }
            }
        }

        if (step.coilNovaBurst) {
            this._shake = 10;
            this._sfx.playCoilLight();
            this._spawnImpactRing(this._model.coil.x, this._model.coil.y, '#4ADE80', 64);
            this._headlineText = 'COIL NOVA!';
            this._headlineColor = '#4ADE80';
            this._headlineTimer = 0.9;
        }
        if (step.reinforcementsSpawned > 0) {
            this._shake = 8;
            this._sfx.playBite();
            this._headlineText = `+${step.reinforcementsSpawned} SWARM!`;
            this._headlineColor = LED_RED;
            this._headlineTimer = 0.95;
        }
        if (step.bitten) {
            this._biteFlash = 1.0;
            this._shake = 8;
            this._sfx.playBite();
            if (step.gutsTriggered) {
                this._headlineText = 'LAST STAND!';
                this._headlineColor = '#FCA5A5';
                this._headlineTimer = 0.9;
            }
        }
        if (step.won) {
            this._wonNight = true;
            this._victoryDelay = 0.68;
            if (!this._headlineText || this._headlineTimer < 0.45) {
                this._headlineText = 'SWEET DREAMS!';
                this._headlineColor = '#4ADE80';
            }
            this._headlineTimer = Math.max(this._headlineTimer, 0.92);
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
        } else if (step.lost) {
            this._wonNight = false;
            this._setPhase('result');
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
        }
    }

    /** Subtle 55ms coyote hit-frame forgiveness so zippy bugs that just left the reticle still register cleanly. */
    private _applyCoyoteHitForgiveness(wx: number, wy: number): { x: number; y: number } {
        if (this._model.weapon === 'hands' && Math.hypot(wx - CACTUS_WORLD_X, wy - CACTUS_WORLD_Y) <= CACTUS_RADIUS) {
            return { x: wx, y: wy };
        }
        const w = SLAP_WEAPONS[this._model.weapon];
        const feverBoost = this._model.feverTimer > 0 ? 1.25 : 1.0;
        const silentStacks = this._model.getPerkStacks('silent_palm');
        const weaponRadiusMult = this._model.weapon === 'hands' ? 1 + 0.22 * silentStacks : 1.0;

        // If already hitting a live mosquito directly, keep exact click point!
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            const reach = (w.radius * weaponRadiusMult * feverBoost + sizeBonus) * stateMult;
            if (Math.hypot(m.x - wx, m.y - wy) <= reach) {
                return { x: wx, y: wy };
            }
        }

        // Otherwise check if a live mosquito was inside slap radius within the last ~55ms (3 prior frames)
        let bestTarget: MosquitoEntity | null = null;
        let bestDist = Infinity;
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            const reach = (w.radius * weaponRadiusMult * feverBoost + sizeBonus) * stateMult;
            const curDist = Math.hypot(m.x - wx, m.y - wy);
            if (curDist > reach + 24) continue;

            let wasInRange = false;
            for (let i = 0; i < this._coyoteHistory.length; i++) {
                const prev = this._coyoteHistory[i].get(m.id);
                if (prev && Math.hypot(prev.x - wx, prev.y - wy) <= reach) {
                    wasInRange = true;
                    break;
                }
            }
            if (wasInRange && curDist < bestDist) {
                bestDist = curDist;
                bestTarget = m;
            }
        }
        if (!bestTarget) return { x: wx, y: wy };

        // Gently nudge aim point toward the coyote-matched bug (capped at 24px, never onto bare-hand cactus!)
        const dx = bestTarget.x - wx;
        const dy = bestTarget.y - wy;
        const len = Math.hypot(dx, dy) || 1;
        const nudge = Math.min(24, len);
        const nx = wx + (dx / len) * nudge;
        const ny = wy + (dy / len) * nudge;
        if (this._model.weapon === 'hands' && Math.hypot(nx - CACTUS_WORLD_X, ny - CACTUS_WORLD_Y) <= CACTUS_RADIUS) {
            return { x: wx, y: wy };
        }
        return { x: nx, y: ny };
    }

    private _spawnImpactRing(wx: number, wy: number, color: string, maxR: number): void {
        const r = this._impactRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._impactRings.length;
        r.active = true;
        r.x = wx;
        r.y = wy;
        r.r = 8;
        r.maxR = Math.min(64, maxR);
        r.color = color;
        r.maxLife = 0.17;
        r.life = 0.17;
    }

    private _spawnGhostSoul(wx: number, wy: number, isQueen: boolean): void {
        const s = this._ghostSouls[this._soulCursor];
        this._soulCursor = (this._soulCursor + 1) % this._ghostSouls.length;
        s.active = true;
        s.x = wx;
        s.y = wy;
        s.vx = (Math.random() - 0.5) * 24;
        s.maxLife = isQueen ? 1.5 : 1.05;
        s.life = s.maxLife;
        s.isQueen = isQueen;
    }

    private _spawnChainBolt(x1: number, y1: number, x2: number, y2: number, delay = 0): void {
        const b = this._chainBolts[this._boltCursor];
        this._boltCursor = (this._boltCursor + 1) % this._chainBolts.length;
        b.active = true;
        b.x1 = x1;
        b.y1 = y1;
        b.x2 = x2;
        b.y2 = y2;
        b.delay = Math.max(0, delay);
        b.maxLife = 0.28;
        b.life = 0.28;
    }

    private _spawnComicBurst(wx: number, wy: number): void {
        const cb = this._comicBursts[this._burstCursor];
        this._burstCursor = (this._burstCursor + 1) % this._comicBursts.length;
        cb.active = true;
        cb.x = wx;
        cb.y = wy;
        cb.maxLife = 0.28;
        cb.life = 0.28;
    }

    private _spawnFloatingPop(wx: number, wy: number, text: string, color: string, size = 24): void {
        const fp = this._floatingPops[this._popCursor];
        this._popCursor = (this._popCursor + 1) % this._floatingPops.length;
        fp.active = true;
        fp.x = wx;
        fp.y = wy;
        fp.vy = -86;
        fp.text = text;
        fp.color = color;
        fp.size = size;
        fp.maxLife = 0.88;
        fp.life = 0.88;
    }

    private _spawnCactusSpines(wx: number, wy: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const sp = this._cactusSpines[this._spineCursor];
            this._spineCursor = (this._spineCursor + 1) % this._cactusSpines.length;
            const a = -Math.PI * 0.92 + (i / Math.max(1, count - 1)) * Math.PI * 0.84 + (Math.random() - 0.5) * 0.35;
            const spd = 155 + Math.random() * 195;
            sp.active = true;
            sp.x = wx + (Math.random() - 0.5) * 34;
            sp.y = wy + (Math.random() - 0.5) * 52;
            sp.vx = Math.cos(a) * spd;
            sp.vy = Math.sin(a) * spd - 65;
            sp.rot = a;
            sp.vrot = (Math.random() - 0.5) * 18;
            sp.maxLife = 0.42 + Math.random() * 0.26;
            sp.life = sp.maxLife;
        }
    }

    private _spawnSparks(sx: number, sy: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 100 + Math.random() * 260;
            p.active = true;
            p.x = sx;
            p.y = sy;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 70;
            p.color = color;
            p.size = 4 + Math.random() * 5.5;
            p.maxLife = 0.25 + Math.random() * 0.26;
            p.life = p.maxLife;
        }
    }

    // ==================== Atmospheric Midnight Cel-Shaded World + Commercial Brass UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        const cx = this._prevCamX + (this._camX - this._prevCamX) * alpha;
        const cy = this._prevCamY + (this._camY - this._prevCamY) * alpha;
        const ox = W * 0.5 - cx;
        const oy = H * 0.5 - cy;

        const zoomed = Math.abs(this._zoom - 1) > 0.002;
        if (zoomed) {
            g.save();
            g.translate(W * 0.5 * (1 - this._zoom), H * 0.5 * (1 - this._zoom));
            g.scale(this._zoom, this._zoom);
        }

        // 1. Base Two-Room Midnight Panorama, Wobbling Cactus Prop & Juicy Squash-Pop Wall Splats (under darkness veil)
        this._drawRoomBase(g, ox, oy);
        if (this._cactusWobble > 0.004) {
            this._drawWobblingCactus(g, ox, oy);
        }
        for (const s of this._splats) {
            const sx = s.x + ox;
            const sy = s.y + oy;
            if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
            // Brief 0.18s pop-in elastic squash animation: scale 0.35 -> 1.18 -> 1.0 + radial comic droplets!
            const popT = Math.min(1, s.age / 0.18);
            let sc = 1.0;
            let sqX = 1.0;
            let sqY = 1.0;
            if (popT < 0.55) {
                const p = popT / 0.55;
                sc = 0.35 + (1.18 - 0.35) * (1 - (1 - p) * (1 - p));
                sqX = 1 + 0.18 * Math.sin(p * Math.PI);
                sqY = 1 - 0.14 * Math.sin(p * Math.PI);
            } else if (popT < 1) {
                const p = (popT - 0.55) / 0.45;
                sc = 1.18 - 0.18 * (p * p * (3 - 2 * p));
                sqX = 1 - 0.06 * Math.sin(p * Math.PI);
                sqY = 1 + 0.06 * Math.sin(p * Math.PI);
            }
            const baseR = (s.isQueen ? 12.2 : 7.8) * sc;
            const dropSpread = 0.35 + 0.65 * Math.min(1, popT * 1.25);
            const dropCount = s.isQueen ? 8 : 6;
            VfxDraw.withAlpha(g, 0.82, () => {
                // Organic squashed main splat stamp
                g.save();
                g.translate(sx, sy);
                g.scale(sqX, sqY);
                g.drawCircle(0, 0, baseR, '#B91C1C', '#450A0A', 1.6);
                // Glossy wet comic highlight dot
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawCircle(-baseR * 0.28, -baseR * 0.28, Math.max(1.4, baseR * 0.24), '#FCA5A5');
                });
                g.restore();

                // Tiny radial comic droplets bursting outward from the wall impact
                for (let k = 0; k < dropCount; k++) {
                    const a = s.seed + (k * Math.PI * 2) / dropCount + Math.sin(s.seed + k * 2.7) * 0.24;
                    const dist = (baseR * 0.95 + (5.5 + ((s.seed * (k + 2)) % 9.5)) * (s.isQueen ? 1.35 : 1)) * dropSpread;
                    const dx = sx + Math.cos(a) * dist;
                    const dy = sy + Math.sin(a) * dist;
                    const dr = (2.1 + (k % 3) * 0.95) * sc * (s.isQueen ? 1.2 : 1);
                    if (k % 2 === 0) {
                        g.drawLine(sx + Math.cos(a) * (baseR * 0.65), sy + Math.sin(a) * (baseR * 0.65), dx, dy, '#991B1B', Math.max(1.2, dr * 0.65));
                    }
                    g.drawCircle(dx, dy, dr, '#DC2626', '#450A0A', 0.9);
                }
            });
        }

        // 2. Chiaroscuro Blackout / Lamp-Off Darkness Veil BEFORE light cones, moonlight, coil, lightning & dive lock-ons!
        const blackout = this._model.hasMutator('blackout');
        if (!this._model.lampWarmOn || blackout) {
            const veilAlpha = blackout ? (this._model.lampWarmOn ? 0.5 : 0.56) : 0.34;
            VfxDraw.withAlpha(g, veilAlpha, () => {
                g.drawRect(ox - 80, oy - 80, MOSQ_WORLD_W + 160, MOSQ_WORLD_H + 160, '#050816');
            });
        }

        // 3. Volumetric Moonlight Shafts, Warm Lamp Cones (carving golden pools out of darkness!), Dust & Fan Breeze
        this._drawRoomLighting(g, ox, oy);

        // 4. Compact Glowing Mosquito Coil + Subtle Rising Smoke Wisps (NO giant neon radar circles!)
        if (this._model.coil.active) {
            const cl = this._model.coil;
            const sx = cl.x + ox;
            const sy = cl.y + oy;
            // Delicate soft rising incense smoke wisps
            for (let k = 0; k < 3; k++) {
                const ph = (this._time * 0.55 + k * 0.33) % 1;
                const wx = sx + Math.sin(ph * 5.2 + k * 2.1) * 12;
                const wy = sy - 14 - ph * 46;
                VfxDraw.withAlpha(g, (1 - ph) * 0.28, () => g.drawCircle(wx, wy, 3.2 + ph * 4.5, '#DCFCE7'));
            }
            // Compact ceramic coil saucer + subtle life arc
            g.drawCircle(sx, sy + 2.5, 22, COMIC_INK);
            g.drawCircle(sx, sy, 21, PLUM_WOOD, '#22C55E', 2.2);
            UiKit.drawArcMeter(g, sx, sy, 23, -90, 270, cl.life / cl.maxLife, '#4ADE80', PLUM_DEEP, 2.2);
            UiIcons.drawCoil(g, sx, sy, 13.5, true);
            // Tiny glowing ember spark tip
            VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 12) * 0.22, () => {
                g.drawCircle(sx + 8, sy - 6, 2.8, '#FB923C');
            });
        }

        // 5. Minimal Impact Shockwaves, Mosquitoes, Chain Lightning, Ghost Souls & Sparks!
        for (const r of this._impactRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.34, () => {
                g.drawCircle(r.x + ox, r.y + oy, r.r, undefined, r.color, 1.6 * p + 0.6);
            });
        }
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            this._drawTripoMosquito(g, m, ox, oy);
        }
        for (const b of this._chainBolts) {
            if (!b.active || b.delay > 0) continue;
            VfxDraw.withAlpha(g, b.life / b.maxLife, () => {
                VfxDraw.drawLightning(
                    g,
                    b.x1 + ox,
                    b.y1 + oy,
                    b.x2 + ox,
                    b.y2 + oy,
                    '#38BDF8',
                    '#ECFEFF',
                    7,
                    18,
                    Math.floor(this._time * 40),
                    4.2
                );
            });
        }
        // Razor radial comic impact lines on Counter-Slap!
        for (const cb of this._comicBursts) {
            if (!cb.active) continue;
            const p = cb.life / cb.maxLife;
            const prog = 1 - p;
            const bx = cb.x + ox;
            const by = cb.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.5), () => {
                const rays = 14;
                for (let k = 0; k < rays; k++) {
                    const a = (k * Math.PI * 2) / rays + (k % 2) * 0.08;
                    const r0 = 16 + prog * 34;
                    const r1 = (k % 2 === 0 ? 78 : 54) + prog * 48;
                    const x0 = bx + Math.cos(a) * r0;
                    const y0 = by + Math.sin(a) * r0;
                    const x1 = bx + Math.cos(a) * r1;
                    const y1 = by + Math.sin(a) * r1;
                    g.drawLine(x0, y0, x1, y1, COMIC_INK, (k % 2 === 0 ? 6.2 : 4.2) * p + 1.2);
                    g.drawLine(x0, y0, x1, y1, k % 2 === 0 ? '#FEF08A' : '#FFFFFF', (k % 2 === 0 ? 3.4 : 2.2) * p + 0.6);
                }
            });
        }
        // Tiny flying green cactus spines on bare-hand cactus prick!
        for (const sp of this._cactusSpines) {
            if (!sp.active) continue;
            const sx = sp.x + ox;
            const sy = sp.y + oy;
            if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
            const p = sp.life / sp.maxLife;
            const dx = Math.cos(sp.rot) * 9;
            const dy = Math.sin(sp.rot) * 9;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.8), () => {
                g.drawLine(sx - dx, sy - dy, sx + dx, sy + dy, '#14532D', 3.4);
                g.drawLine(sx - dx * 0.8, sy - dy * 0.8, sx + dx * 0.9, sy + dy * 0.9, '#86EFAC', 1.7);
            });
        }
        for (const gs of this._ghostSouls) {
            if (!gs.active) continue;
            const p = gs.life / gs.maxLife;
            const sx = gs.x + ox;
            const sy = gs.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.6) * 0.88, () => {
                const rad = gs.isQueen ? 15 : 8.5;
                g.drawCircle(sx, sy, rad, '#F8FAFC', '#94A3B8', 1.4);
                g.drawCircle(sx - rad * 0.35, sy - 1, 1.8, '#0F172A');
                g.drawCircle(sx + rad * 0.35, sy - 1, 1.8, '#0F172A');
                // Tiny golden angel halo floating overhead!
                g.drawCircle(sx, sy - rad - 5, rad * 0.65, undefined, '#FDE047', 2.0);
            });
        }
        for (const p of this._sparks) {
            if (!p.active) continue;
            const sx = p.x + ox;
            const sy = p.y + oy;
            if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
            VfxDraw.withAlpha(g, p.life / p.maxLife, () => {
                g.drawCircle(sx, sy, p.size, p.color, '#14110F', 1.2);
            });
        }
        // Floating comic relief pops (-8% green relief on Counter-Slap, OUCH! on Cactus!)
        for (const fp of this._floatingPops) {
            if (!fp.active) continue;
            const p = fp.life / fp.maxLife;
            const popIn = easeOutBack(Math.min(1, (1 - p) * 5.2));
            const fx = fp.x + ox;
            const fy = fp.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 2.4), () => {
                VfxDraw.drawText(
                    g,
                    fp.text,
                    fx,
                    fy,
                    `bold ${Math.max(14, Math.round(fp.size * popIn))}px PingFang SC`,
                    fp.color,
                    COMIC_INK,
                    3.6
                );
            });
        }

        if (zoomed) g.restore();

        // 6. Single Ultra-Subtle Screen-Edge Atmospheric Tints (NO triple stacked side rectangles!)
        if (this._model.hasMutator('blood_moon') && this._phase === 'play') {
            VfxDraw.withAlpha(g, 0.08 + Math.sin(this._time * 3) * 0.02, () => {
                g.drawRect(0, 0, W, 5, '#BE123C');
                g.drawRect(0, H - 5, W, 5, '#BE123C');
            });
        }
        if (this._model.focusing && this._phase === 'play') {
            VfxDraw.withAlpha(g, 0.08, () => g.drawRect(0, 0, W, H, '#1E1B4B'));
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawRect(0, 0, 6, H, '#93C5FD');
                g.drawRect(W - 6, 0, 6, H, '#93C5FD');
            });
        }
        if (this._model.feverTimer > 0 && this._phase === 'play') {
            const fa = 0.09 + Math.sin(this._time * 8) * 0.03;
            VfxDraw.withAlpha(g, fa, () => {
                g.drawRect(0, 0, W, 5, LAMP_BRIGHT);
                g.drawRect(0, H - 5, W, 5, LAMP_BRIGHT);
                g.drawRect(0, 0, 5, H, LAMP_BRIGHT);
                g.drawRect(W - 5, 0, 5, H, LAMP_BRIGHT);
            });
        }
        if (this._biteFlash > 0.01 && this._phase === 'play') {
            VfxDraw.withAlpha(g, this._biteFlash * 0.28, () => {
                g.drawRect(0, 0, 10, H, LED_RED);
                g.drawRect(W - 10, 0, 10, H, LED_RED);
                g.drawRect(0, 0, W, 8, LED_RED);
                g.drawRect(0, H - 8, W, 8, LED_RED);
            });
        }

        // 7. First-Person Weapon & Clean Single-Ring Precision Reticle
        if (this._phase !== 'title') {
            this._drawFirstPersonWeapon(g);
        }
        if (this._phase === 'play') {
            this._drawReticle(g);
        }

        // 8. Off-Screen Dive Alerts + Punchy 1-2 Word Comic Impact Callout (NO verbose sublines!)
        let diveAlertLeft = false;
        let diveAlertRight = false;
        if (this._phase === 'play') {
            const alertSides = this._drawOffscreenDiveAlerts(g, cx, cy);
            diveAlertLeft = alertSides.left;
            diveAlertRight = alertSides.right;
        }
        if (this._headlineTimer > 0 && this._phase === 'play') {
            const t = Math.min(1, (0.95 - this._headlineTimer) * 7.5);
            const pop = easeOutBack(t);
            VfxDraw.withAlpha(g, Math.min(1, this._headlineTimer * 2.6), () => {
                VfxDraw.drawText(
                    g,
                    this._headlineText,
                    W * 0.5,
                    H * 0.42,
                    `bold ${Math.round(44 * pop)}px PingFang SC`,
                    this._headlineColor,
                    COMIC_INK,
                    5.0
                );
            });
        }

        // 9. Clean Phase Separation: NEVER bleed combat HUD behind the Title stage!
        if (this._phase === 'title') {
            this._drawTitleOverlay(g);
        } else {
            this._drawHud(g, diveAlertLeft, diveAlertRight);
            if (this._phase === 'perk') this._drawPerkDraftOverlay(g);
            else if (this._phase === 'pause') this._drawPauseOverlay(g);
            else if (this._phase === 'result') this._drawResultOverlay(g);
        }

        // 10. Global Touch Ripple Layer
        this._ui.drawRipples(g);
    }

    private _drawRoomBase(g: Laya.Graphics, ox: number, oy: number): void {
        g.drawRect(ox - 80, oy - 80, MOSQ_WORLD_W + 160, MOSQ_WORLD_H + 160, '#0E1222');
        const studyTex = this._atlas.get('room_study');
        const diningTex = this._atlas.get('room_dining');
        const roomW = 1040;
        const roomH = MOSQ_WORLD_H;

        if (studyTex && diningTex) {
            g.drawTexture(studyTex, ox, oy, roomW + 20, roomH);
            g.drawTexture(diningTex, ox + roomW - 20, oy, MOSQ_WORLD_W - roomW + 40, roomH);
            g.drawRect(ox + roomW - 14, oy, 28, roomH, '#251D20', '#0E0C12', 3.5);

            // Dining wall light switch
            g.drawPath(ox + 1940, oy + 436, roundRectPath(30, 48, 6), { fillStyle: '#F8FAFC' }, { strokeStyle: '#14110F', lineWidth: 2.5 });
            g.drawPath(ox + 1949, oy + (this._model.lampWarmOn ? 445 : 464), roundRectPath(12, 15, 3), { fillStyle: '#FACC15' }, { strokeStyle: '#14110F', lineWidth: 1.5 });
        } else {
            g.drawRect(ox, oy, roomW, roomH, '#7A4A28');
            g.drawRect(ox + roomW, oy, MOSQ_WORLD_W - roomW, roomH, '#1E2340');
        }
    }

    /** Slapstick spring-wobbling cactus animation matched to room_study.jpg windowsill cactus! */
    private _drawWobblingCactus(g: Laya.Graphics, ox: number, oy: number): void {
        const px = 689 + ox;
        const py = 634 + oy;
        if (px < -120 || px > W + 120 || py < -180 || py > H + 120) return;

        const blend = Math.min(1, this._cactusWobble * 6);
        // Cleanly mask the static painted green stem inside the window glass while our comic spring cactus wobbles
        VfxDraw.withAlpha(g, blend, () => {
            g.drawRect(644 + ox, 458 + oy, 98, 178, '#556481');
        });

        const phase = (1 - this._cactusWobble) * Math.PI * 7.2;
        const wAng = Math.sin(phase) * this._cactusWobble * 0.34;
        const scX = 1 + Math.abs(wAng) * 0.32;
        const scY = 1 - Math.abs(wAng) * 0.28;

        VfxDraw.withAlpha(g, blend, () => {
            g.save();
            g.translate(px, py);
            g.rotate(wAng);
            g.scale(scX, scY);

            // Left & right angled arms matching the painted cel-shaded study cactus
            g.drawPoly(0, 0, [-14, -76, -42, -48, -30, -34, -12, -52], '#59E39B', '#3D3244', 3.4);
            g.drawPoly(0, 0, [14, -84, 42, -56, 30, -42, 12, -60], '#59E39B', '#3D3244', 3.4);
            // Main upright rounded cactus body + dome cap
            g.drawPath(-16, -156, roundRectPath(32, 158, 16), { fillStyle: '#59E39B' }, { strokeStyle: '#3D3244', lineWidth: 3.6 });
            // Cute cel-shaded top cap highlight
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawPath(-9, -150, roundRectPath(10, 126, 5), { fillStyle: '#BBF7D0' });
            });
            // Tiny spiky needles bristling outward!
            const pins: Array<[number, number, number, number]> = [
                [-16, -128, -24, -133],
                [16, -122, 24, -127],
                [-16, -98, -24, -101],
                [16, -94, 24, -97],
                [-35, -52, -43, -55],
                [35, -60, 43, -63],
            ];
            for (const [x1, y1, x2, y2] of pins) {
                g.drawLine(x1, y1, x2, y2, '#14532D', 2.2);
            }
            g.restore();

            // Comic spring-boing vibration arcs beside the cactus!
            const vibA = Math.min(1, this._cactusWobble * 1.4) * 0.85;
            VfxDraw.withAlpha(g, vibA, () => {
                const sway = wAng * 44;
                g.drawLines(0, 0, [px - 54 + sway, py - 118, px - 64 + sway, py - 92, px - 52 + sway, py - 66], '#FEF08A', 2.6);
                g.drawLines(0, 0, [px + 54 + sway, py - 118, px + 64 + sway, py - 92, px + 52 + sway, py - 66], '#FEF08A', 2.6);
            });
        });
    }

    private _drawRoomLighting(g: Laya.Graphics, ox: number, oy: number): void {
        const studyTex = this._atlas.get('room_study');
        const diningTex = this._atlas.get('room_dining');
        if (!studyTex || !diningTex) return;

        // Volumetric Diagonal Moonlight Shafts aligned to the Study Window (extended cleanly past bottom edge!)
        const wx0 = 595 + ox;
        const wy0 = 125 + oy;
        const isBlood = this._model.hasMutator('blood_moon');
        const isBlackout = this._model.hasMutator('blackout');
        const stormFlash =
            this._model.hasMutator('thunderstorm') &&
            (Math.sin(this._time * 2.1) > 0.94 || Math.sin(this._time * 5.7) > 0.985);
        const shaftOuter = stormFlash ? '#E0F2FE' : isBlood ? '#F43F5E' : '#BAE6FD';
        const shaftInner = stormFlash ? '#FFFFFF' : isBlood ? '#FDA4AF' : '#E0F2FE';
        VfxDraw.withAlpha(g, stormFlash ? 0.3 : isBlood ? 0.17 : isBlackout ? 0.13 : 0.09, () => {
            g.drawPoly(0, 0, [wx0, wy0, wx0 + 365, wy0 + 18, wx0 + 165, wy0 + 840, wx0 - 200, wy0 + 820], shaftOuter);
        });
        VfxDraw.withAlpha(g, stormFlash ? 0.24 : isBlood ? 0.12 : isBlackout ? 0.095 : 0.065, () => {
            g.drawPoly(0, 0, [wx0 + 70, wy0 + 10, wx0 + 280, wy0 + 20, wx0 + 82, wy0 + 810, wx0 - 110, wy0 + 790], shaftInner);
        });

        // Fixture-Aligned Volumetric Warm Lamp Light Cone carving a cozy golden pool out of darkness
        const lx = (this._model.lampWarmOn ? STUDY_LAMP_X : DINING_LAMP_X) + ox;
        const ly = (this._model.lampWarmOn ? STUDY_LAMP_Y : DINING_LAMP_Y) + oy;
        const flicker = Math.sin(this._time * 3.8) * 6;
        const darkContrast = isBlackout || !this._model.lampWarmOn;
        VfxDraw.withAlpha(g, isBlackout ? 0.26 : darkContrast ? 0.2 : 0.14, () => {
            g.drawPoly(0, 0, [lx - 38, ly - 10, lx + 38, ly - 10, lx + 178, ly + 295, lx - 178, ly + 295], '#FEF08A');
        });
        VfxDraw.withAlpha(g, isBlackout ? 0.2 : 0.13, () => {
            g.drawCircle(lx, ly + 8, 92 + flicker, '#FDE68A');
        });

        // Drifting Warm Midnight Dust Motes shimmering lazily in lamp & moonlight
        for (let i = 0; i < 20; i++) {
            const seed = i * 137.5;
            const mx = ((seed * 17 + this._time * (this._model.fanOn ? 62 : 9 + (i % 5) * 2.5)) % (MOSQ_WORLD_W - 120)) + 60 + ox;
            const my = ((seed * 29 + Math.sin(this._time * 0.9 + i) * 36) % (MOSQ_WORLD_H - 180)) + 90 + oy;
            if (mx < -10 || mx > W + 10 || my < -10 || my > H + 10) continue;
            const twinkle = 0.2 + 0.3 * (0.5 + 0.5 * Math.sin(this._time * 2.4 + i));
            const nearLamp = Math.hypot(mx - lx, my - ly) < 250;
            VfxDraw.withAlpha(g, nearLamp ? twinkle * 1.4 : twinkle * 0.65, () => {
                g.drawCircle(mx, my, nearLamp ? 2.2 : 1.6, nearLamp ? '#FEF08A' : '#BAE6FD');
            });
        }

        // Animated Ceiling Fan Breeze Ribbons across room when Fan [F] is active
        if (this._model.fanOn) {
            for (let k = 0; k < 5; k++) {
                const bx = (((this._time * 260 + k * 270) % (W + 240)) - 120);
                const by = 185 + k * 84 + Math.sin(this._time * 4 + k) * 12;
                VfxDraw.withAlpha(g, 0.2, () => {
                    g.drawLines(0, 0, [bx, by, bx + 48, by + 6, bx + 102, by - 4], '#E0F2FE', 2.0);
                });
            }
        }

        // Contextual Cactus Thorn Warning Icon ONLY when bare-hand aiming near cactus
        const aimW = this._screenToWorld(this._reticleX, this._reticleY);
        const cx = CACTUS_WORLD_X + ox;
        const cy = CACTUS_WORLD_Y + oy;
        if (this._phase === 'play' && this._model.weapon === 'hands' && Math.hypot(aimW.x - CACTUS_WORLD_X, aimW.y - CACTUS_WORLD_Y) < 115) {
            const bob = Math.sin(this._time * 10) * 3;
            UiIcons.drawWarningTri(g, cx, cy - 52 + bob, 13, '#4ADE80');
        }
    }

    private _drawTripoMosquito(g: Laya.Graphics, m: MosquitoEntity, ox: number, oy: number): void {
        const sx = m.x + ox;
        const sy = m.y + oy;
        const isQueen = m.kind === 'queen';
        const isArmor = m.kind === 'armored';
        const isSwift = m.kind === 'swift' || m.kind === 'gnat';
        const cullPad = isQueen ? 210 : 140;
        if (sx < -cullPad || sx > W + cullPad || sy < -cullPad || sy > H + cullPad) return;

        const queenPhase2 = isQueen && m.hp <= Math.max(2, Math.floor(m.maxHp * 0.45));
        const baseSize = isQueen ? 160 : isArmor ? 104 : isSwift ? 72 : 84;
        const diveScale = m.state === 'dive' ? 1 + m.diveProgress * 0.72 : 1;
        const size = baseSize * diveScale;

        // Grounded wall contact shadow when perched (NO dive halo ring — diving uses razor comic eye-glint ✦!)
        if (m.state === 'perch') {
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawCircle(sx + 5, sy + 12, isQueen ? 22 : 10, '#090B14');
            });
        }

        const frameIdx = Math.floor(Math.abs(m.wingPhase * 0.55)) % 6;
        const key = isArmor || isQueen ? `mosq_arm_${frameIdx}` : `mosq_${frameIdx}`;
        const flipX = m.vx < -15;
        const tilt = Math.max(-0.35, Math.min(0.35, m.vx * 0.001));
        // Offset sprite draw Y by +0.165 * size so the rendered mosquito body centroid aligns 1:1 with (m.x, m.y)!
        const drew = VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            key,
            sx,
            sy + size * 0.165,
            size,
            size,
            tilt,
            1,
            flipX,
            m.flashTimer > 0 ? '#FFFFFF' : queenPhase2 ? '#FDA4AF' : null
        );
        if (!drew) g.drawCircle(sx, sy, 12 * diveScale, isQueen ? LED_RED : PLUM_WOOD, COMIC_INK, 2);

        // Razor-sharp 4-point comic cross-star glint (✦) at the mosquito's eyes when entering golden Counter-Slap window!
        if (m.state === 'dive' && m.diveProgress >= 0.35) {
            const eyeX = sx + (flipX ? -size * 0.035 : size * 0.035);
            const eyeY = sy - size * 0.125;
            this._drawComicEyeGlint(g, eyeX, eyeY, size, m.diveProgress);
        }

        // Clean Crisp PNG Diegetic Status Emblems
        if (isQueen) {
            UiIcons.drawCrown(g, sx, sy - size * 0.5, (queenPhase2 ? 15 : 13) * Math.min(1.25, diveScale), LAMP_BRIGHT, COMIC_INK);
            if (m.state === 'perch' || m.state === 'stunned') {
                UiIcons.drawCrosshair(g, sx, sy, 18, LAMP_BRIGHT);
            }
        } else if (m.state === 'dive') {
            const ready = m.diveProgress >= 0.35;
            const badgeY = sy - Math.round(38 * (0.88 + diveScale * 0.2));
            if (ready) UiIcons.drawBolt(g, sx, badgeY, 10, LAMP_BRIGHT);
            else UiIcons.drawWarningTri(g, sx, badgeY, 9.5, LED_RED);
        } else if (m.state === 'stunned') {
            for (let i = 0; i < 3; i++) {
                const a = this._time * 6 + (i * Math.PI * 2) / 3;
                UiIcons.drawStar(g, sx + Math.cos(a) * 22, sy - 34 + Math.sin(a) * 7, 6.5, true, COMIC_INK, LAMP_BRIGHT);
            }
        } else if (isArmor && m.hp > 1) {
            UiIcons.drawShield(g, sx + 32, sy - 24, 10.5, '#CBD5E1', COMIC_INK);
        }
    }

    /** Razor-sharp 4-point comic cross-star glint (✦) at the mosquito's eyes — zero halo ring! */
    private _drawComicEyeGlint(g: Laya.Graphics, cx: number, cy: number, mosqSize: number, diveProgress: number): void {
        const since = Math.max(0, diveProgress - 0.35);
        const flare = since < 0.09 ? 0.65 + (since / 0.09) * 0.8 : 1.0 + Math.sin(this._time * 24) * 0.18;
        const rH = Math.max(20, mosqSize * 0.27) * flare;
        const rV = rH * 0.84;
        const pIn = rH * 0.14;
        const dRay = rH * 0.42;
        const dIn = rH * 0.08;

        // Crisp 45° golden cross sparkle underneath
        const diagPts = [
            cx + dRay, cy - dRay,
            cx + dIn, cy,
            cx + dRay, cy + dRay,
            cx, cy + dIn,
            cx - dRay, cy + dRay,
            cx - dIn, cy,
            cx - dRay, cy - dRay,
            cx, cy - dIn,
        ];
        g.drawPoly(0, 0, diagPts, '#FDE047', COMIC_INK, 1.4);

        // Primary razor-sharp 4-point comic star (✦)
        const starPts = [
            cx, cy - rV,
            cx + pIn, cy - pIn,
            cx + rH, cy,
            cx + pIn, cy + pIn,
            cx, cy + rV,
            cx - pIn, cy + pIn,
            cx - rH, cy,
            cx - pIn, cy - pIn,
        ];
        g.drawPoly(0, 0, starPts, '#FFFFFF', LAMP_GOLD, 2.0);
        g.drawCircle(cx, cy, Math.max(2.2, rH * 0.09), '#FFFFFF');
    }

    /** 2-stage elastic slap follow-through: frame-0 impact compression -> elastic recoil overshoot -> comic settle bounce! */
    private _evalSlapState(a: number): { posT: number; squashX: number; squashY: number; kickRot: number } {
        if (a <= 0.001) return { posT: 0, squashX: 1, squashY: 1, kickRot: 0 };
        const t = 1 - Math.max(0, Math.min(1, a));
        // Stage 0: Frame-0 impact peak & wall-slam compression hold (0..22%)
        if (t < 0.22) {
            const p = t / 0.22;
            const compress = Math.sin((1 - p * 0.65) * Math.PI * 0.5);
            return {
                posT: 1.0,
                squashX: 1 + 0.16 * compress,
                squashY: 1 - 0.16 * compress,
                kickRot: -0.095 * compress,
            };
        }
        // Stages 1 & 2: Damped comic spring recoil overshoot (-0.21) -> secondary forward bounce (+0.045) -> rest (0)
        const u = (t - 0.22) / 0.78;
        const decay = Math.exp(-3.2 * u);
        const win = 1 - u * u * u * u;
        const posT = decay * Math.cos(u * Math.PI * 2.15) * win;
        const reboundStretch = Math.sin(u * Math.PI * 2.15) * decay * win * 0.11;
        return {
            posT,
            squashX: 1 - reboundStretch,
            squashY: 1 + reboundStretch,
            kickRot: -0.095 * posT,
        };
    }

    /** Aspect-preserving weapon sprite draw supporting true non-uniform cartoon squash/stretch & rotation. */
    private _drawWeaponTransformed(
        g: Laya.Graphics,
        key: string,
        cx: number,
        cy: number,
        maxW: number,
        maxH: number,
        rotation: number,
        scaleX: number,
        scaleY: number
    ): void {
        const tex = this._atlas.get(key);
        if (!tex) return;
        const tw = Math.max(1, tex.width || tex.sourceWidth || 100);
        const th = Math.max(1, tex.height || tex.sourceHeight || 100);
        const fit = Math.min(maxW / tw, maxH / th);
        const w = tw * fit;
        const h = th * fit;
        const m = new Laya.Matrix();
        m.translate(-w * 0.5, -h * 0.5);
        m.scale(scaleX, scaleY);
        if (Math.abs(rotation) > 0.001) m.rotate(rotation);
        m.translate(cx, cy);
        g.drawTexture(tex, 0, 0, w, h, m, 1);
    }

    /** Crisp directional comic motion-smear streaks on fast cursor swipes & slap impacts! */
    private _drawSwipeSmear(g: Laya.Graphics, ax: number, ay: number): void {
        const swipeSpd = Math.hypot(this._reticleVx, this._reticleVy);
        const fastT = swipeSpd > 540 ? Math.min(1, (swipeSpd - 540) / 720) : 0;
        const slapT = this._slapAnim > 0.52 ? this._slapSmear * ((this._slapAnim - 0.52) / 0.48) : 0;
        const strength = Math.max(fastT * 0.72, slapT);
        if (strength <= 0.06) return;

        let ux = this._lastSwipeDirX;
        let uy = this._lastSwipeDirY;
        if (fastT * 0.72 >= slapT && swipeSpd > 1) {
            ux = this._reticleVx / swipeSpd;
            uy = this._reticleVy / swipeSpd;
        }
        const nx = -uy;
        const ny = ux;
        const col =
            this._model.weapon === 'zapper'
                ? '#38BDF8'
                : this._model.weapon === 'book' || this._model.feverTimer > 0
                  ? '#FDE047'
                  : PAPER_CREAM;
        const baseLen = (48 + strength * 64) * (this._model.weapon === 'book' ? 1.18 : 1.0);
        const offsets = [-20, 0, 20];
        VfxDraw.withAlpha(g, Math.min(0.56, strength * 0.56), () => {
            for (let i = 0; i < offsets.length; i++) {
                const off = offsets[i];
                const len = baseLen * (i === 1 ? 1.0 : 0.74);
                const x1 = ax + nx * off - ux * 16;
                const y1 = ay + ny * off - uy * 16;
                const x0 = x1 - ux * len;
                const y0 = y1 - uy * len;
                g.drawLine(x0, y0, x1, y1, col, i === 1 ? 3.8 : 2.2);
            }
        });
    }

    private _drawFirstPersonWeapon(g: Laya.Graphics): void {
        const rx = this._reticleX;
        const ry = this._reticleY;
        const slap = this._evalSlapState(this._slapAnim);
        const clapT = slap.posT;
        const isContact = clapT > 0.52;
        const stunWiggle = this._model.handStunTimer > 0 ? Math.sin(this._time * 42) * 18 : 0;

        // Gentle organic idle breathing (vertical float, subtle ±1° sway & ±1.2% breath scale)
        const breathBob = Math.sin(this._time * 2.7) * 5.5;
        const breathRot = Math.sin(this._time * 1.9 + 0.6) * 0.017;
        const breathScale = 1 + Math.sin(this._time * 2.7) * 0.012;
        const tilt = this._weaponTilt;

        if (this._phase === 'play') {
            this._drawSwipeSmear(g, rx, ry);
        }

        if (this._model.weapon === 'hands') {
            const isClapped = isContact;
            const key = isClapped ? 'hands_clap' : 'hands_open';
            const handW = isClapped ? 1160 : 1260 - clapT * 180;
            const handH = isClapped ? 420 : 395;
            const drawX = (isClapped ? rx : W * 0.5 + (rx - W * 0.5) * 0.36) + stunWiggle;
            const drawY = isClapped
                ? Math.max(ry + 55, H - 185)
                : H - 165 + (ry - H * 0.5) * 0.18 + breathBob - clapT * 28;
            const handRot = tilt * (isClapped ? 0.68 : 0.85) + breathRot + slap.kickRot * 0.45;
            const sx = slap.squashX * (isClapped ? 1 : breathScale);
            const sy = slap.squashY * (isClapped ? 1 : breathScale);

            this._drawWeaponTransformed(g, key, drawX, drawY, handW, handH, handRot, sx, sy);
            if (isClapped) {
                for (let k = 0; k < 10; k++) {
                    const a = (k * Math.PI) / 5 + 0.15;
                    g.drawLine(rx + Math.cos(a) * 48, ry + Math.sin(a) * 48, rx + Math.cos(a) * 108, ry + Math.sin(a) * 108, '#FEF08A', 4.0);
                }
            }
        } else if (this._model.weapon === 'book') {
            // Ergonomic ready pose + velocity-tilted swipe lean + 2-stage elastic overshoot rebound!
            const isSlam = isContact;
            const idleX = Math.min(W - 148, Math.max(W * 0.55, rx + 135));
            const idleY = Math.min(H - 132, Math.max(H * 0.52, ry + 112)) + breathBob;
            const bx = idleX + (rx - idleX) * clapT;
            const by = idleY + (ry - idleY) * clapT;
            const bSize = isSlam ? 310 : 255;
            const bRot = (isSlam ? -0.06 : 0.14) + tilt + breathRot + slap.kickRot;
            this._drawWeaponTransformed(
                g,
                isSlam ? 'book_slam' : 'book_idle',
                bx,
                by,
                bSize,
                bSize,
                bRot,
                slap.squashX * (isSlam ? 1 : breathScale),
                slap.squashY * (isSlam ? 1 : breathScale)
            );
        } else {
            // Ergonomic Electric Zapper + velocity-tilted swipe lean + elastic rebound + sizzling micro-sparks!
            const isSlam = isContact;
            const idleX = Math.min(W - 144, Math.max(W * 0.55, rx + 132));
            const idleY = Math.min(H - 134, Math.max(H * 0.52, ry + 108)) + breathBob;
            const zx = idleX + (rx - idleX) * clapT;
            const zy = idleY + (ry - idleY) * clapT;
            const zSize = isSlam ? 320 : 265;
            const zRot = (isSlam ? -0.08 : 0.16) + tilt + breathRot + slap.kickRot;
            this._drawWeaponTransformed(
                g,
                isSlam ? 'zapper_slam' : 'zapper_idle',
                zx,
                zy,
                zSize,
                zSize,
                zRot,
                slap.squashX * (isSlam ? 1 : breathScale),
                slap.squashY * (isSlam ? 1 : breathScale)
            );
            if (isSlam) {
                VfxDraw.drawLightning(g, rx - 56, ry - 28, rx + 56, ry + 20, '#38BDF8', '#FFFFFF', 6, 16, Math.floor(this._time * 36), 4.2);
            } else if (Math.sin(this._time * 18) > 0.65) {
                VfxDraw.withAlpha(g, 0.72, () => {
                    VfxDraw.drawLightning(g, zx - 26, zy - 44, zx + 22, zy - 12, '#38BDF8', '#ECFEFF', 4, 9, Math.floor(this._time * 24), 2.2);
                });
            }
        }
    }

    private _drawReticle(g: Laya.Graphics): void {
        const rx = this._reticleX;
        const ry = this._reticleY;
        const wSpec = SLAP_WEAPONS[this._model.weapon];

        // Single sharp clean aim ring + crisp ticks (NO stacked 3-ring halo around cursor!)
        const retCol = this._killReticleFlash > 0.1 || this._model.feverTimer > 0 ? LAMP_BRIGHT : PAPER_CREAM;
        const retR = this._model.focusing ? 14 : 18;
        VfxDraw.withAlpha(g, 0.92, () => {
            g.drawCircle(rx, ry, retR, undefined, retCol, 1.8);
            g.drawLine(rx - retR - 7, ry, rx - retR + 2, ry, retCol, 1.8);
            g.drawLine(rx + retR - 2, ry, rx + retR + 7, ry, retCol, 1.8);
            g.drawLine(rx, ry - retR - 7, rx, ry - retR + 2, retCol, 1.8);
            g.drawLine(rx, ry + retR - 2, rx, ry + retR + 7, retCol, 1.8);
            g.drawCircle(rx, ry, 2.0, retCol);
        });

        // Minimal Focus indicator ONLY while actively draining/recharging
        const focusRatio = this._model.focusEnergy / 100;
        if (this._model.focusing || focusRatio < 0.98) {
            UiKit.drawArcMeter(g, rx, ry, 25, 210, 150, focusRatio, '#93C5FD', PLUM_DEEP, 2.2);
        }
        // Minimal Cooldown / Fever indicator ONLY while cooling down or in Fever
        const cdReady = 1 - Math.max(0, Math.min(1, this._slapCooldown / Math.max(0.01, wSpec.cooldown)));
        if (this._slapCooldown > 0.01 || this._model.feverTimer > 0) {
            const feverDenom = Math.max(FEVER_DURATION_SEC, this._feverMaxDuration);
            const rightVal = this._model.feverTimer > 0 ? this._model.feverTimer / feverDenom : cdReady;
            const rightCol = this._model.feverTimer > 0 ? LAMP_BRIGHT : '#FDE047';
            UiKit.drawArcMeter(g, rx, ry, 25, 30, -30, rightVal, rightCol, PLUM_DEEP, 2.2);
        }

        // Crisp Kill X-marker burst on reticle
        if (this._killReticleFlash > 0.05) {
            const d0 = 5;
            const d1 = 12 + (1 - this._killReticleFlash) * 4;
            VfxDraw.withAlpha(g, this._killReticleFlash, () => {
                g.drawLine(rx - d1, ry - d1, rx - d0, ry - d0, LAMP_BRIGHT, 2.8);
                g.drawLine(rx + d0, ry - d0, rx + d1, ry - d1, LAMP_BRIGHT, 2.8);
                g.drawLine(rx - d1, ry + d1, rx - d0, ry + d0, LAMP_BRIGHT, 2.8);
                g.drawLine(rx + d0, ry + d0, rx + d1, ry + d1, LAMP_BRIGHT, 2.8);
            });
        }
    }

    /** Clean comic edge-arrow + compact sticker badge whenever an off-screen mosquito dives! */
    private _drawOffscreenDiveAlerts(g: Laya.Graphics, cx: number, cy: number): { left: boolean; right: boolean } {
        let left = false;
        let right = false;
        const z = this._zoom;
        const halfX = W * 0.5 - 50;
        const halfY = H * 0.5 - 108;

        for (const m of this._model.mosquitoes) {
            if (!m.alive || m.state !== 'dive') continue;
            const sx = W * 0.5 + (m.x - cx) * z;
            const sy = H * 0.5 + (m.y - cy) * z;
            if (sx >= 24 && sx <= W - 24 && sy >= 24 && sy <= H - 24) continue;

            const dx = sx - W * 0.5;
            const dy = sy - H * 0.5;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const nx = -uy;
            const ny = ux;
            const scale = Math.min(
                Math.abs(dx) > 1 ? halfX / Math.abs(dx) : Infinity,
                Math.abs(dy) > 1 ? halfY / Math.abs(dy) : Infinity
            );
            const ex = Math.max(50, Math.min(W - 50, W * 0.5 + dx * scale));
            const ey = Math.max(108, Math.min(H - 108, H * 0.5 + dy * scale));
            if (dx < 0) left = true;
            else right = true;

            const ready = m.diveProgress >= 0.35;

            // Crisp comic chevron arrow
            const baseX = ex + ux * 16;
            const baseY = ey + uy * 16;
            const tipX = ex + ux * 31;
            const tipY = ey + uy * 31;
            g.drawPoly(
                0,
                0,
                [baseX + nx * 9, baseY + ny * 9, tipX, tipY, baseX - nx * 9, baseY - ny * 9],
                ready ? LAMP_GOLD : LED_RED,
                COMIC_INK,
                2.2
            );

            // Compact round comic sticker badge + thin progress arc
            g.drawCircle(ex, ey + 2.5, 16, COMIC_INK);
            g.drawCircle(ex, ey, 16, ready ? PAPER_CREAM : '#3B111C', COMIC_INK, 2.2);
            UiKit.drawArcMeter(g, ex, ey, 18.5, -90, 270, m.diveProgress, ready ? LAMP_GOLD : LED_RED, PLUM_DEEP, 2.2);
            if (ready) UiIcons.drawBolt(g, ex, ey, 8.5, LAMP_GOLD);
            else UiIcons.drawWarningTri(g, ex, ey, 8.5, LED_RED);
        }
        return { left, right };
    }

    // ==================== Tactile Analog Bedroom × Comic Sticker UI Primitives ====================

    private _drawStickerBox(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        fill: string,
        shadowY = 4,
        border = COMIC_INK,
        borderW = 2.5
    ): void {
        if (shadowY > 0) {
            g.drawPath(x, y + shadowY, roundRectPath(w, h, r), { fillStyle: COMIC_INK });
        }
        g.drawPath(
            x,
            y,
            roundRectPath(w, h, r),
            { fillStyle: fill },
            borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined
        );
    }

    private _drawRoundKeyBadge(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        label: string,
        fill = PAPER_CREAM,
        textCol = COMIC_INK
    ): void {
        const r = 9.5;
        g.drawCircle(cx, cy + 1.5, r, COMIC_INK);
        g.drawCircle(cx, cy, r, fill, COMIC_INK, 2.0);
        VfxDraw.drawText(g, label, cx, cy - 5.5, 'bold 10px PingFang SC', textCol, 'transparent', 0);
    }

    private _drawStickerTooltip(g: Laya.Graphics, cx: number, anchorY: number, label: string, placeBelow = true): void {
        let charUnits = 0;
        for (let i = 0; i < label.length; i++) {
            charUnits += label.charCodeAt(i) > 255 ? 1.0 : 0.62;
        }
        const w = Math.max(50, Math.round(charUnits * 14 + 22));
        const h = 26;
        const x = Math.max(10, Math.min(W - w - 10, cx - w * 0.5));
        const y = placeBelow ? anchorY + 7 : anchorY - h - 7;
        const tipX = Math.max(x + 12, Math.min(x + w - 12, cx));
        this._drawStickerBox(g, x, y, w, h, 10, PAPER_CREAM, 3, COMIC_INK, 2.2);
        if (placeBelow) {
            g.drawPoly(0, 0, [tipX - 5, y + 1, tipX + 5, y + 1, tipX, y - 5], PAPER_CREAM, COMIC_INK, 1.8);
            g.drawRect(tipX - 5, y, 10, 3, PAPER_CREAM);
        } else {
            g.drawPoly(0, 0, [tipX - 5, y + h - 1, tipX + 5, y + h - 1, tipX, y + h + 5], PAPER_CREAM, COMIC_INK, 1.8);
            g.drawRect(tipX - 5, y + h - 3, 10, 3, PAPER_CREAM);
        }
        VfxDraw.drawText(g, label, x + w * 0.5, y + 5.5, 'bold 12px PingFang SC', PLUM_WOOD, 'transparent', 0);
    }

    /** Tactile bedroom wall-switch rocker plate (Lamp [L] / Fan [F]). */
    private _drawWallSwitch(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        id: string,
        active: boolean,
        keyLabel: string,
        drawIcon: (ix: number, iy: number, sc: number) => void
    ): void {
        const sp = this._ui.getSpring(id);
        const sc = 1 + sp.hoverT * 0.06 - sp.pressT * 0.07 + Math.sin(sp.popT * Math.PI) * 0.08;
        const pw = 44 * sc;
        const ph = 46 * sc;
        const px = cx - pw * 0.5;
        const py = cy - ph * 0.5 - sp.hoverT * 2 + sp.pressT * 2.5;

        // Cream wall-plate frame + solid comic shadow
        this._drawStickerBox(g, px, py, pw, ph, 11, active ? PAPER_CREAM : '#E8DFCF', 4, COMIC_INK, 2.4);

        // Recessed inner rocker pad (tilts up warm-lit when ON, rests shaded when OFF)
        const rx = px + 5 * sc;
        const ry = py + (active ? 5 : 9) * sc;
        const rw = pw - 10 * sc;
        const rh = ph - 14 * sc;
        g.drawPath(
            rx,
            ry,
            roundRectPath(rw, rh, 7),
            { fillStyle: active ? '#FEF3C7' : '#D6CBB8' },
            { strokeStyle: COMIC_INK, lineWidth: 1.6 }
        );
        // Indicator LED dot on top of switch plate
        g.drawCircle(cx, py + 4.5 * sc, 2.3, active ? LAMP_GOLD : '#94A3B8');

        drawIcon(cx, ry + rh * 0.5, sc);
        this._drawRoundKeyBadge(g, px + pw - 4, py + ph - 3, keyLabel, active ? LAMP_BRIGHT : PAPER_WARM, COMIC_INK);
    }

    /** Physical digital bedside alarm clock widget (Top-Left: Moon + Night + retro red LED time). */
    private _drawAlarmClockWidget(g: Laya.Graphics, x: number, y: number): void {
        const w = 156;
        const h = 58;
        // Brass top snooze bar + cute stubby rubber feet
        g.drawPath(x + 46, y - 5, roundRectPath(64, 9, 4), { fillStyle: LAMP_GOLD }, { strokeStyle: COMIC_INK, lineWidth: 2.2 });
        g.drawPath(x + 18, y + h - 2, roundRectPath(16, 7, 3), { fillStyle: COMIC_INK });
        g.drawPath(x + w - 34, y + h - 2, roundRectPath(16, 7, 3), { fillStyle: COMIC_INK });

        // Cozy plum-wood clock body
        this._drawStickerBox(g, x, y, w, h, 14, PLUM_WOOD, 4, COMIC_INK, 2.5);
        // Subtle wood upper highlight
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(x + 8, y + 3, roundRectPath(w - 16, 6, 3), { fillStyle: PAPER_CREAM });
        });

        // Recessed retro dark LCD window
        g.drawPath(x + 8, y + 9, roundRectPath(w - 16, h - 18, 8), { fillStyle: '#120A18' }, { strokeStyle: '#3D2E4F', lineWidth: 1.5 });

        // Left: Moon PNG + N1 (or ∞6)
        UiIcons.drawMoon(g, x + 24, y + 29, 9.5, LAMP_BRIGHT, '#120A18');
        const nightTag = this._model.endlessMode ? `∞${this._model.endlessNight}` : `N${this._model.spec.night}`;
        VfxDraw.drawText(g, nightTag, x + 52, y + 21, 'bold 14px PingFang SC', this._model.endlessMode ? '#D8B4FE' : LAMP_BRIGHT, 'transparent', 0);

        // Divider hairline inside LCD
        g.drawLine(x + 74, y + 16, x + 74, y + h - 16, '#2D203B', 1.2);

        // Right: Glowing retro digital alarm clock LED digits (02:49)
        const clk = this._model.formatClock();
        const shortTime = clk.timeText.replace(/\s*AM$/i, '');
        VfxDraw.drawText(g, shortTime, x + 111, y + 18, 'bold 20px PingFang SC', this._model.feverTimer > 0 ? LAMP_BRIGHT : LED_RED, 'transparent', 0);

        // Pure-icon Endless mutator pip cleanly pinned at bottom-left corner of clock (zero text!)
        if (this._model.activeMutator !== 'none') {
            const mx = x + 14;
            const my = y + h - 2;
            g.drawCircle(mx, my, 10, PLUM_WOOD, COMIC_INK, 2.0);
            if (this._model.activeMutator === 'blackout') UiIcons.drawBulb(g, mx, my, 6.2, false);
            else if (this._model.activeMutator === 'gale_wind') UiIcons.drawWind(g, mx, my, 6.2, '#67E8F9');
            else if (this._model.activeMutator === 'thunderstorm') UiIcons.drawBolt(g, mx, my, 6.2, '#FBBF24');
            else UiIcons.drawMoon(g, mx, my, 6.2, LED_RED, PLUM_WOOD);
        }
    }

    private _drawHud(g: Laya.Graphics, diveAlertLeft = false, diveAlertRight = false): void {
        const biteDanger = this._model.bitePercent >= 70;
        const noiseHigh = this._model.noisePercent >= 75;

        // ===== 1. Top-Left: Physical Bedside Alarm Clock + Paired Itch & Decibel Gauges (ZERO stacking!) =====
        this._drawAlarmClockWidget(g, 18, 16);

        // Warm Paper-Cream tactile bedroom gauge card right beside the clock (strictly 2 clean slim bars!)
        this._drawStickerBox(g, 184, 17, 152, 54, 14, PAPER_CREAM, 4, biteDanger ? LED_RED : COMIC_INK, 2.5);
        // Row 1: Itch Thermometer (Drop PNG + capsule bar + %)
        UiIcons.drawDrop(g, 202, 33, 8.5, biteDanger ? LED_RED : LAMP_GOLD, COMIC_INK);
        UiKit.drawCapsuleGauge(
            g,
            216,
            27,
            78,
            12,
            this._model.bitePercent / 100,
            this._biteTrail,
            biteDanger ? LED_RED : LAMP_GOLD,
            '#FCA5A5',
            PLUM_WOOD,
            COMIC_INK,
            biteDanger ? 0.4 + Math.sin(this._time * 10) * 0.3 : 0
        );
        VfxDraw.drawText(
            g,
            `${Math.round(this._model.bitePercent)}%`,
            314,
            25,
            'bold 13px PingFang SC',
            biteDanger ? '#DC2626' : PLUM_WOOD,
            'transparent',
            0
        );
        // Row 2: Decibel Meter (WaveBars PNG + capsule bar)
        UiIcons.drawWaveBars(g, 202, 56, 8.5, Math.max(0.22, this._model.noisePercent / 100), noiseHigh ? LED_RED : '#D97706');
        UiKit.drawCapsuleGauge(
            g,
            216,
            51,
            106,
            10,
            this._model.noisePercent / 100,
            this._noiseTrail,
            noiseHigh ? LED_RED : '#D97706',
            '#FDE68A',
            PLUM_WOOD,
            COMIC_INK,
            0
        );

        // ===== 2. Top-Center: Clean Boss HP Sticker Bar ONLY when a Blood Queen is alive! =====
        const aliveQueens = this._model.getActiveQueens();
        const activeQueen = this._model.getNearestActiveQueen(this._camX, this._camY);
        if (activeQueen && (this._phase === 'play' || this._phase === 'pause')) {
            const bw = 248;
            const bh = 34;
            const bx = W * 0.5 - bw * 0.5;
            const by = 18;
            const p2 = activeQueen.hp <= Math.max(2, Math.floor(activeQueen.maxHp * 0.45));
            this._drawStickerBox(g, bx, by, bw, bh, 17, PLUM_WOOD, 4, COMIC_INK, 2.5);
            UiIcons.drawCrown(g, bx + 22, by + bh * 0.5, 10, p2 ? '#FB923C' : LAMP_BRIGHT, COMIC_INK);
            const barX = aliveQueens.length >= 2 ? bx + 54 : bx + 40;
            const barW = aliveQueens.length >= 2 ? 140 : 156;
            if (aliveQueens.length >= 2) {
                VfxDraw.drawText(g, `×${aliveQueens.length}`, bx + 42, by + 10, 'bold 12px PingFang SC', LAMP_BRIGHT, 'transparent', 0);
            }
            UiKit.drawCapsuleGauge(
                g,
                barX,
                by + 11,
                barW,
                12,
                activeQueen.hp / Math.max(1, activeQueen.maxHp),
                activeQueen.hp / Math.max(1, activeQueen.maxHp),
                p2 ? '#FB923C' : LED_RED,
                '#FCA5A5',
                PLUM_DEEP,
                COMIC_INK,
                0
            );
            // Phase 2 notch mark
            const notchX = barX + barW * 0.45;
            g.drawLine(notchX, by + 10, notchX, by + 24, PAPER_CREAM, 1.8);
            VfxDraw.drawText(g, `${activeQueen.hp}/${activeQueen.maxHp}`, bx + bw - 26, by + 10, 'bold 13px PingFang SC', PAPER_CREAM, 'transparent', 0);
        }

        // ===== 3. Top-Right: ONE Clean Horizontal Row (Bug Tally + Lamp & Fan Wall-Switches + Pause & Sound) =====
        const alive = this._model.getAliveCount();
        const tallyX = W - 302;
        const tallyY = 18;
        this._drawStickerBox(g, tallyX, tallyY, 84, 44, 22, PAPER_CREAM, 4, COMIC_INK, 2.5);
        // mosq_0 visible silhouette is 32.4% of PNG box and shifted -16.4% vertically -> 68px box renders a crisp 22px silhouette centered!
        VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', tallyX + 26, tallyY + 33, 68, 68);
        VfxDraw.drawText(g, `×${alive}`, tallyX + 60, tallyY + 13, 'bold 16px PingFang SC', PLUM_WOOD, 'transparent', 0);
        if (this._model.reinforcementsPending > 0) {
            g.drawCircle(tallyX + 80, tallyY + 4, 10, LED_RED, COMIC_INK, 2.0);
            VfxDraw.drawText(g, `+${this._model.reinforcementsPending}`, tallyX + 80, tallyY - 2, 'bold 10px PingFang SC', PAPER_CREAM, 'transparent', 0);
        }

        // Tactile Bedroom Wall-Switches: Lamp [L] & Ceiling Fan [F]
        this._drawWallSwitch(g, LAMP_CX, LAMP_CY, 'lamp_btn', this._model.lampWarmOn, 'L', (ix, iy, sc) => {
            UiIcons.drawBulb(g, ix, iy, 11.5 * sc, this._model.lampWarmOn);
        });
        this._drawWallSwitch(g, FAN_CX, FAN_CY, 'fan_btn', this._model.fanOn, 'F', (ix, iy, sc) => {
            UiIcons.drawFan(g, ix, iy, 11.5 * sc, this._model.fanOn ? this._time * 11 : 0.4, this._model.fanOn);
        });

        // Round Cream Sticker Pause & Sound Buttons
        const pauseRes = UiKit.drawCircleButton(g, {
            cx: PAUSE_CX,
            cy: PAUSE_CY,
            r: 20,
            fill: PAPER_CREAM,
            lipColor: '#D6CBB8',
            border: COMIC_INK,
            borderW: 2.5,
            spring: this._ui.getSpring('pause_btn'),
        });
        UiIcons.drawPause(g, pauseRes.cx, pauseRes.cy, 10.5 * pauseRes.scale, PLUM_WOOD);

        const soundRes = UiKit.drawCircleButton(g, {
            cx: SOUND_CX,
            cy: SOUND_CY,
            r: 20,
            fill: this._model.muted ? '#E2D9C8' : PAPER_CREAM,
            lipColor: '#C5B8A1',
            border: COMIC_INK,
            borderW: 2.5,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, soundRes.cx, soundRes.cy, 10.5 * soundRes.scale, this._model.muted, PLUM_WOOD);

        // Transient Combo Sticker ONLY while combo streak >= 2 is active
        if (this._model.comboCount >= 2 && this._model.comboTimer > 0) {
            const hot = this._model.feverTimer > 0;
            const cw = 82;
            const ch = 34;
            const cx = W - 18 - cw;
            const cy = 76;
            this._drawStickerBox(g, cx, cy, cw, ch, 12, hot ? LAMP_BRIGHT : PAPER_CREAM, 3, COMIC_INK, 2.4);
            UiIcons.drawFlame(g, cx + 21, cy + 15, 10, hot ? LED_RED : '#FB923C');
            VfxDraw.drawText(g, `×${this._model.comboCount}`, cx + 52, cy + 5, 'bold 18px PingFang SC', PLUM_WOOD, 'transparent', 0);
            const barW = Math.max(4, (cw - 16) * (this._model.comboTimer / COMBO_WINDOW_SEC));
            g.drawPath(cx + 8, cy + ch - 6, roundRectPath(cw - 16, 3.5, 1.8), { fillStyle: '#D6CBB8' });
            g.drawPath(cx + 8, cy + ch - 6, roundRectPath(barW, 3.5, 1.8), { fillStyle: hot ? LED_RED : LAMP_GOLD });
        }

        // Off-Screen Pure-Icon Buzz Sticker Radar (yields to dive alert if active on that side)
        const radarGoRight = this._nearestDx > 0;
        const radarBlocked = radarGoRight ? diveAlertRight : diveAlertLeft;
        if (this._phase === 'play' && !radarBlocked && this._nearestDist > 520 && Math.abs(this._nearestDx) > 360) {
            const goRight = radarGoRight;
            const ix = goRight ? W - 44 : 44;
            const iy = H * 0.48;
            const pulse = 0.78 + Math.sin(this._time * 8) * 0.18;
            VfxDraw.withAlpha(g, pulse, () => {
                this._drawStickerBox(g, ix - 28, iy - 22, 56, 44, 14, PAPER_CREAM, 3.5, COMIC_INK, 2.4);
                VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', ix + (goRight ? -7 : 7), iy + 9.5, 58, 58, 0, 1, !goRight);
                VfxDraw.drawText(g, goRight ? '›' : '‹', ix + (goRight ? 15 : -15), iy - 12, 'bold 22px PingFang SC', PLUM_WOOD, 'transparent', 0);
            });
        }

        // ===== 4. Bottom-Center: Warm Cream/Plum Comic Sticker Weapon Tray + Round CLAP Sticker =====
        const trayPad = 8;
        this._drawStickerBox(
            g,
            DOCK_X0 - trayPad,
            DOCK_Y - trayPad,
            DOCK_TOTAL_SLOTS_W + trayPad * 2,
            DOCK_SLOT_H + trayPad * 2,
            18,
            PLUM_WOOD,
            4,
            COMIC_INK,
            2.5
        );

        const slots: {
            id: SlapWeaponId | 'coil';
            key: string;
            tip: string;
            active: boolean;
            unlocked: boolean;
            lip: string;
        }[] = [
            { id: 'hands', key: '1', tip: '徒手', active: this._model.weapon === 'hands', unlocked: true, lip: LAMP_GOLD_LIP },
            { id: 'book', key: '2', tip: '厚书', active: this._model.weapon === 'book', unlocked: true, lip: LAMP_GOLD_LIP },
            { id: 'zapper', key: '3', tip: '电拍', active: this._model.weapon === 'zapper', unlocked: this._model.isWeaponUnlocked('zapper'), lip: '#0369A1' },
            { id: 'coil', key: '4', tip: '蚊香', active: this._model.coil.active, unlocked: this._model.coilsLeft > 0 || this._model.coil.active, lip: '#15803D' },
        ];

        for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            const sx = DOCK_X0 + i * (DOCK_SLOT_W + DOCK_GAP);
            const isCoil = sl.id === 'coil';
            const res = UiKit.drawSquircleButton(g, {
                x: sx,
                y: DOCK_Y,
                w: DOCK_SLOT_W,
                h: DOCK_SLOT_H,
                r: 14,
                fill: sl.active ? (isCoil ? '#DCFCE7' : PAPER_CREAM) : PLUM_MID,
                lipColor: sl.active ? sl.lip : PLUM_DEEP,
                border: COMIC_INK,
                borderW: 2.4,
                activeGlow: sl.active ? (isCoil ? '#22C55E' : LAMP_GOLD) : null,
                active: sl.active,
                disabled: !sl.unlocked,
                glossAlpha: sl.active ? 0.28 : 0.1,
                spring: this._ui.getSpring(`slot_${i}`),
            });

            if (!sl.unlocked) {
                UiIcons.drawLock(g, res.cx, res.cy + 1, 14 * res.scale, '#94A3B8');
            } else if (sl.id === 'hands') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'hands_open', res.cx, res.cy + 3, 56 * res.scale, 40 * res.scale);
            } else if (sl.id === 'book') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'book_idle', res.cx, res.cy + 2, 42 * res.scale, 40 * res.scale);
            } else if (sl.id === 'zapper') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'zapper_idle', res.cx, res.cy + 2, 42 * res.scale, 40 * res.scale);
            } else {
                UiIcons.drawCoil(g, res.cx, res.cy + 1, 16.5 * res.scale, sl.active);
                const qx = res.cx + (DOCK_SLOT_W * 0.5 - 10) * res.scale;
                const qy = res.cy + (DOCK_SLOT_H * 0.5 - 10) * res.scale;
                g.drawCircle(qx, qy, 9.5, '#22C55E', COMIC_INK, 2.0);
                VfxDraw.drawText(g, `${this._model.coilsLeft}`, qx, qy - 6, 'bold 11px PingFang SC', PAPER_CREAM, 'transparent', 0);
            }
            this._drawRoundKeyBadge(
                g,
                res.cx - (DOCK_SLOT_W * 0.5 - 10) * res.scale,
                res.cy - (DOCK_SLOT_H * 0.5 - 10) * res.scale,
                sl.key,
                sl.active ? LAMP_BRIGHT : PAPER_WARM,
                COMIC_INK
            );

            if (this._ui.hoverId === `slot_${i}` && this._phase === 'play') {
                this._drawStickerTooltip(g, res.cx, DOCK_Y - 10, sl.unlocked ? sl.tip : 'N2', false);
            }
        }

        // Compact Round CLAP Sticker Button right beside the tray (touch/click friendly, NO pulsing halo!)
        const maxCd = SLAP_WEAPONS[this._model.weapon].cooldown;
        const cdRatio = Math.max(0, Math.min(1, this._slapCooldown / Math.max(0.01, maxCd)));
        const ready = cdRatio <= 0.01;
        const clapRes = UiKit.drawCircleButton(g, {
            cx: CLAP_CX,
            cy: CLAP_CY,
            r: 30,
            fill: ready ? LAMP_GOLD : PLUM_MID,
            lipColor: ready ? LAMP_GOLD_LIP : PLUM_DEEP,
            border: COMIC_INK,
            borderW: 2.6,
            cooldownRatio: ready ? 0 : cdRatio,
            spring: this._ui.getSpring('clap_btn'),
        });
        UiIcons.drawClapBurst(g, clapRes.cx, clapRes.cy, 16 * clapRes.scale, ready ? PAPER_CREAM : '#94A3B8');

        // Short hover-only comic sticker tooltips for Top-Right wall-switches & buttons
        if (this._phase === 'play') {
            if (this._ui.hoverId === 'lamp_btn') {
                this._drawStickerTooltip(g, LAMP_CX, LAMP_CY + 24, this._model.lampWarmOn ? '暖灯' : '吊灯', true);
            }
            if (this._ui.hoverId === 'fan_btn') {
                this._drawStickerTooltip(g, FAN_CX, FAN_CY + 24, '吊扇', true);
            }
            if (this._ui.hoverId === 'pause_btn') {
                this._drawStickerTooltip(g, PAUSE_CX, PAUSE_CY + 24, '暂停', true);
            }
            if (this._ui.hoverId === 'sound_btn') {
                this._drawStickerTooltip(g, SOUND_CX, SOUND_CY + 24, this._model.muted ? '开音' : '静音', true);
            }
        }
    }

    private _drawTitleOverlay(g: Laya.Graphics): void {
        const fade = Math.min(1, this._modalAnim * 2.2);

        // Zero-overlap, ultra-fine 3px cubic edge feathering (keeps bedroom wall & windowsill crystal clean with zero horizon banding!)
        for (let k = 0; k < 20; k++) {
            const t = 1 - k / 20;
            VfxDraw.withAlpha(g, t * t * t * 0.13 * fade, () => g.drawRect(0, k * 3, W, 3, '#160E1F'));
        }
        for (let k = 0; k < 44; k++) {
            const t = 1 - k / 44;
            VfxDraw.withAlpha(g, t * t * t * 0.24 * fade, () => g.drawRect(0, H - (k + 1) * 3, W, 3, '#160E1F'));
        }

        // Top-Left Playful Tilted Comic Stamp Title Sticker (ZERO verbose subtitle!)
        g.save();
        g.translate(152, 54);
        g.rotate(-0.025);
        this._drawStickerBox(g, -124, -30, 248, 60, 18, PAPER_CREAM, 5, COMIC_INK, 3.0);
        g.drawPath(-118, -24, roundRectPath(8, 48, 4), { fillStyle: LAMP_GOLD });
        UiIcons.drawMoon(g, -88, 0, 14, LAMP_GOLD, PAPER_CREAM);
        VfxDraw.drawText(g, '深夜拍蚊子', 20, -16, 'bold 31px PingFang SC', PLUM_WOOD, 'transparent', 0);
        g.restore();

        // Top-Right Crisp Round Sound Sticker Button
        const soundRes = UiKit.drawCircleButton(g, {
            cx: TITLE_SOUND_CX,
            cy: TITLE_SOUND_CY,
            r: 22,
            fill: this._model.muted ? '#E2D9C8' : PAPER_CREAM,
            lipColor: '#C5B8A1',
            border: COMIC_INK,
            borderW: 2.5,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, soundRes.cx, soundRes.cy, 11 * soundRes.scale, this._model.muted, PLUM_WOOD);
        if (this._ui.hoverId === 'sound_btn') {
            this._drawStickerTooltip(g, TITLE_SOUND_CX, TITLE_SOUND_CY + 24, this._model.muted ? '开音' : '静音', true);
        }

        // Bottom-Center Compact Night/Endless Sticker Toggles (N1..N5 + ∞)
        for (let i = 0; i < NIGHT_SPECS.length; i++) {
            const bx = TITLE_ROW_X0 + i * (TITLE_BTN_W + TITLE_BTN_GAP);
            const unlocked = i <= this._model.highestUnlockedNight;
            const selected = !this._titleEndlessSelected && i === this._model.nightIndex;
            const grade = this._model.nightGrades[i];
            const btn = UiKit.drawSquircleButton(g, {
                x: bx,
                y: TITLE_ROW_Y,
                w: TITLE_BTN_W,
                h: TITLE_BTN_H,
                r: 14,
                fill: selected ? PAPER_CREAM : unlocked ? PLUM_WOOD : PLUM_DEEP,
                lipColor: selected ? LAMP_GOLD : COMIC_INK,
                border: COMIC_INK,
                borderW: 2.4,
                activeGlow: selected ? LAMP_GOLD : null,
                active: selected,
                disabled: !unlocked,
                glossAlpha: selected ? 0.3 : 0.1,
                spring: this._ui.getSpring(`night_${i}`),
            });
            VfxDraw.drawText(g, `N${i + 1}`, btn.cx - 14, btn.cy - 9, 'bold 16px PingFang SC', selected ? PLUM_WOOD : PAPER_CREAM, 'transparent', 0);
            if (!unlocked) {
                UiIcons.drawLock(g, btn.cx + 18, btn.cy, 9.5, '#94A3B8');
            } else if (grade !== '-') {
                g.drawCircle(btn.cx + 18, btn.cy, 11, grade === 'S' ? LAMP_GOLD : '#0284C7', COMIC_INK, 1.8);
                VfxDraw.drawText(g, grade, btn.cx + 18, btn.cy - 6.5, 'bold 12px PingFang SC', PAPER_CREAM, 'transparent', 0);
            } else {
                UiIcons.drawMoon(g, btn.cx + 18, btn.cy, 8.5, selected ? LAMP_GOLD : '#CBD5E1', selected ? PAPER_CREAM : PLUM_WOOD);
            }
        }

        // 6th Sticker Toggle: Endless (∞)
        const endSel = this._titleEndlessSelected;
        const endBtn = UiKit.drawSquircleButton(g, {
            x: TITLE_ROW_X0 + 5 * (TITLE_BTN_W + TITLE_BTN_GAP),
            y: TITLE_ROW_Y,
            w: TITLE_BTN_W,
            h: TITLE_BTN_H,
            r: 14,
            fill: endSel ? '#F3E8FF' : '#3B1F5E',
            lipColor: endSel ? '#9333EA' : '#24113B',
            border: COMIC_INK,
            borderW: 2.4,
            activeGlow: endSel ? '#A855F7' : null,
            active: endSel,
            glossAlpha: 0.22,
            spring: this._ui.getSpring('night_endless'),
        });
        VfxDraw.drawText(g, '∞', endBtn.cx - 15, endBtn.cy - 12, 'bold 21px PingFang SC', endSel ? '#581C87' : '#E9D5FF', 'transparent', 0);
        if (this._model.bestEndlessNight >= 6) {
            g.drawCircle(endBtn.cx + 16, endBtn.cy, 12, '#7C3AED', COMIC_INK, 1.8);
            VfxDraw.drawText(g, `N${this._model.bestEndlessNight}`, endBtn.cx + 16, endBtn.cy - 5.5, 'bold 9.5px PingFang SC', PAPER_CREAM, 'transparent', 0);
        } else {
            UiIcons.drawFlame(g, endBtn.cx + 16, endBtn.cy, 9.5, endSel ? LAMP_GOLD : '#D8B4FE');
        }

        // Chunky Glossy Comic Play Sticker Button
        const playBtn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 108,
            y: 602,
            w: 216,
            h: 60,
            r: 20,
            fill: endSel ? '#8B5CF6' : LAMP_GOLD,
            lipColor: endSel ? '#5B21B6' : LAMP_GOLD_LIP,
            border: COMIC_INK,
            borderW: 2.8,
            activeGlow: endSel ? '#C084FC' : LAMP_BRIGHT,
            active: true,
            glossAlpha: 0.32,
            spring: this._ui.getSpring('play_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx - 32, playBtn.cy, 15 * playBtn.scale, PAPER_CREAM, COMIC_INK);
        VfxDraw.drawText(
            g,
            endSel ? '∞' : `N${this._model.nightIndex + 1}`,
            playBtn.cx + 22,
            playBtn.cy - 14,
            'bold 26px PingFang SC',
            PAPER_CREAM,
            COMIC_INK,
            3.0
        );
    }

    private _drawPauseOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.62 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#120A1C'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        this._drawStickerBox(g, W * 0.5 - 168, H * 0.5 - 88, 336, 176, 24, PAPER_CREAM, 6, COMIC_INK, 3.0);
        // Header pill strip
        g.drawPath(W * 0.5 - 42, H * 0.5 - 74, roundRectPath(84, 34, 17), { fillStyle: PLUM_WOOD }, { strokeStyle: COMIC_INK, lineWidth: 2.2 });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 57, 11, LAMP_BRIGHT);

        const r1 = UiKit.drawCircleButton(g, {
            cx: W * 0.5 - 92,
            cy: H * 0.5 + 18,
            r: 34,
            fill: '#22C55E',
            lipColor: '#15803D',
            border: COMIC_INK,
            borderW: 2.8,
            spring: this._ui.getSpring('pause_resume'),
        });
        UiIcons.drawPlay(g, r1.cx + 1, r1.cy, 15 * r1.scale, PAPER_CREAM, COMIC_INK);

        const r2 = UiKit.drawCircleButton(g, {
            cx: W * 0.5,
            cy: H * 0.5 + 18,
            r: 34,
            fill: LAMP_GOLD,
            lipColor: LAMP_GOLD_LIP,
            border: COMIC_INK,
            borderW: 2.8,
            spring: this._ui.getSpring('pause_restart'),
        });
        UiIcons.drawReset(g, r2.cx, r2.cy, 15 * r2.scale, PAPER_CREAM);

        const r3 = UiKit.drawCircleButton(g, {
            cx: W * 0.5 + 92,
            cy: H * 0.5 + 18,
            r: 34,
            fill: PLUM_WOOD,
            lipColor: PLUM_DEEP,
            border: COMIC_INK,
            borderW: 2.8,
            spring: this._ui.getSpring('pause_menu'),
        });
        UiIcons.drawGrid(g, r3.cx, r3.cy, 15 * r3.scale, PAPER_CREAM);

        g.restore();

        if (this._ui.hoverId === 'pause_resume') this._drawStickerTooltip(g, W * 0.5 - 92, H * 0.5 - 24, '继续', false);
        if (this._ui.hoverId === 'pause_restart') this._drawStickerTooltip(g, W * 0.5, H * 0.5 - 24, '重来', false);
        if (this._ui.hoverId === 'pause_menu') this._drawStickerTooltip(g, W * 0.5 + 92, H * 0.5 - 24, '选夜', false);
    }

    private _drawResultOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.68 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#120A1C'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const accent = this._wonNight ? '#22C55E' : LED_RED;
        const cardX = W * 0.5 - 220;
        const cardY = 166;
        const cardW = 440;
        const cardH = 384;
        this._drawStickerBox(g, cardX, cardY, cardW, cardH, 24, PAPER_CREAM, 6, COMIC_INK, 3.0);
        // Playful colored top ribbon header bar
        g.drawPath(cardX + 10, cardY + 10, roundRectPath(cardW - 20, 12, 6), { fillStyle: accent });

        // Chunky Comic Medal Stamp (S/A/B) or Bite Drop Emblem
        const stampT = Math.max(0, Math.min(1, (this._modalAnim - 0.28) * 2.5));
        const stampScale = stampT > 0 ? easeOutBack(stampT) : 0.01;
        const stampY = 232;
        if (this._wonNight) {
            const grade = this._model.computeNightGrade();
            const gCol = grade === 'S' ? LAMP_GOLD : grade === 'A' ? '#0284C7' : PLUM_MID;
            g.drawCircle(W * 0.5, stampY + 4 * stampScale, 40 * stampScale, COMIC_INK);
            g.drawCircle(W * 0.5, stampY, 40 * stampScale, gCol, COMIC_INK, 3.2);
            g.drawCircle(W * 0.5, stampY, 31 * stampScale, undefined, PAPER_CREAM, 1.8);
            VfxDraw.drawText(g, grade, W * 0.5, stampY - 22 * stampScale, `bold ${Math.round(42 * stampScale)}px PingFang SC`, PAPER_CREAM, COMIC_INK, 3);
        } else {
            g.drawCircle(W * 0.5, stampY + 4 * stampScale, 38 * stampScale, COMIC_INK);
            g.drawCircle(W * 0.5, stampY, 38 * stampScale, '#FEE2E2', COMIC_INK, 3.2);
            UiIcons.drawDrop(g, W * 0.5, stampY, 20 * stampScale, LED_RED, COMIC_INK);
        }

        const resTitle = this._model.endlessMode
            ? `∞N${this._model.endlessNight} ${this._wonNight ? 'CLEAR' : 'FAILED'}`
            : `N${this._model.spec.night} ${this._wonNight ? 'CLEAR' : 'FAILED'}`;
        VfxDraw.drawText(g, resTitle, W * 0.5, 286, 'bold 24px PingFang SC', PLUM_WOOD, 'transparent', 0);

        // 4 Crisp Icon + Number Sticker Tiles
        const stats = [
            { kind: 'kill', val: `${this._model.killsThisNight}` },
            { kind: 'combo', val: `×${this._model.maxComboThisNight}` },
            { kind: 'counter', val: `${this._model.counterKillsThisNight}` },
            { kind: 'bite', val: `${Math.round(this._model.bitePercent)}%` },
        ];
        for (let i = 0; i < stats.length; i++) {
            const cx = W * 0.5 - 147 + i * 98;
            this._drawStickerBox(g, cx - 42, 326, 84, 68, 14, PAPER_WARM, 3, COMIC_INK, 2.2);
            if (stats[i].kind === 'kill') VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', cx, 359.5, 58, 58);
            else if (stats[i].kind === 'combo') UiIcons.drawFlame(g, cx, 350, 12, '#FB923C');
            else if (stats[i].kind === 'counter') UiIcons.drawShield(g, cx, 350, 12, '#38BDF8', COMIC_INK);
            else UiIcons.drawDrop(g, cx, 350, 11, LED_RED, COMIC_INK);
            VfxDraw.drawText(g, stats[i].val, cx, 369, 'bold 17px PingFang SC', PLUM_WOOD, 'transparent', 0);
        }

        // Compact Zapper Icon Unlock Sticker on Night 1 Clear (icon + keycap only!)
        if (!this._model.endlessMode && this._wonNight && this._model.nightIndex === 0) {
            this._drawStickerBox(g, W * 0.5 - 74, 408, 148, 42, 14, '#E0F2FE', 3, COMIC_INK, 2.2);
            VfxDraw.drawSpriteFit(g, this._atlas, 'zapper_idle', W * 0.5 - 32, 429, 34, 32);
            UiIcons.drawBolt(g, W * 0.5 + 8, 429, 10, LAMP_GOLD);
            this._drawRoundKeyBadge(g, W * 0.5 + 42, 429, '3', LAMP_BRIGHT, COMIC_INK);
        }

        // Primary Chunky Comic Action Button + Secondary Round Grid Button
        const nextBtn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 144,
            y: 468,
            w: 200,
            h: 58,
            r: 18,
            fill: this._wonNight ? '#22C55E' : LAMP_GOLD,
            lipColor: this._wonNight ? '#15803D' : LAMP_GOLD_LIP,
            border: COMIC_INK,
            borderW: 2.6,
            active: true,
            glossAlpha: 0.28,
            spring: this._ui.getSpring('res_primary'),
        });
        if (this._wonNight) {
            UiIcons.drawPlay(g, nextBtn.cx - 42, nextBtn.cy, 14 * nextBtn.scale, PAPER_CREAM, COMIC_INK);
            VfxDraw.drawText(g, 'NEXT', nextBtn.cx + 18, nextBtn.cy - 13, 'bold 23px PingFang SC', PAPER_CREAM, COMIC_INK, 2.6);
        } else {
            UiIcons.drawReset(g, nextBtn.cx - 44, nextBtn.cy, 14 * nextBtn.scale, PAPER_CREAM);
            VfxDraw.drawText(g, 'RETRY', nextBtn.cx + 18, nextBtn.cy - 13, 'bold 23px PingFang SC', PAPER_CREAM, COMIC_INK, 2.6);
        }

        const menuRes = UiKit.drawCircleButton(g, {
            cx: W * 0.5 + 104,
            cy: 497,
            r: 29,
            fill: PLUM_WOOD,
            lipColor: PLUM_DEEP,
            border: COMIC_INK,
            borderW: 2.6,
            spring: this._ui.getSpring('res_menu'),
        });
        UiIcons.drawGrid(g, menuRes.cx, menuRes.cy, 14 * menuRes.scale, PAPER_CREAM);

        g.restore();
    }

    private _drawPerkIcon(g: Laya.Graphics, icon: MosqPerkIcon, cx: number, cy: number, r: number, color: string): void {
        if (icon === 'bolt') UiIcons.drawBolt(g, cx, cy, r * 1.05, color);
        else if (icon === 'hand') {
            if (!VfxDraw.drawSpriteFit(g, this._atlas, 'hands_open', cx, cy + 2, r * 2.5, r * 1.9)) {
                UiIcons.drawClapBurst(g, cx, cy, r * 1.02, color);
            }
        } else if (icon === 'book') {
            if (!VfxDraw.drawSpriteFit(g, this._atlas, 'book_idle', cx, cy, r * 2.1, r * 2.1)) {
                UiIcons.drawShield(g, cx, cy, r, color, COMIC_INK);
            }
        } else if (icon === 'coil') UiIcons.drawCoil(g, cx, cy, r * 1.08, true);
        else if (icon === 'eye') UiIcons.drawEyeFocus(g, cx, cy, r * 1.08, color, true);
        else if (icon === 'flame') UiIcons.drawFlame(g, cx, cy, r * 1.05, color);
        else if (icon === 'fan') UiIcons.drawFan(g, cx, cy, r * 1.12, this._time * 3.5, true);
        else UiIcons.drawDrop(g, cx, cy, r, color, COMIC_INK);
    }

    private _drawPerkDraftOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#120A1C'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Compact Comic Sticker Header Pill (Star PNG + N2 / ∞N7 — ZERO verbose prose!)
        const nextTag = this._pendingNextMode === 'endless' ? `∞N${this._pendingNextNight}` : `N${this._pendingNextNight + 1}`;
        this._drawStickerBox(g, W * 0.5 - 88, 128, 176, 48, 24, PAPER_CREAM, 4, COMIC_INK, 2.8);
        UiIcons.drawStar(g, W * 0.5 - 48, 152, 13, true, COMIC_INK, LAMP_GOLD);
        VfxDraw.drawText(g, nextTag, W * 0.5 + 16, 138, 'bold 24px PingFang SC', PLUM_WOOD, 'transparent', 0);

        const picks = this._model.pendingPerkDraft ?? [];
        for (let i = 0; i < picks.length; i++) {
            const p = picks[i];
            const meta = PERK_UI_META[p.id];
            const cardX = PERK_ROW_X0 + i * (PERK_CARD_W + PERK_CARD_GAP);
            const sp = this._ui.getSpring(`perk_${i}`);
            const hovered = sp.hoverT > 0.08;
            const curStacks = this._model.getPerkStacks(p.id);

            const btn = UiKit.drawSquircleButton(g, {
                x: cardX,
                y: PERK_ROW_Y,
                w: PERK_CARD_W,
                h: PERK_CARD_H,
                r: 20,
                fill: PAPER_CREAM,
                lipColor: hovered ? LAMP_GOLD : PLUM_WOOD,
                border: COMIC_INK,
                borderW: 2.8,
                activeGlow: hovered ? LAMP_GOLD : null,
                active: hovered,
                glossAlpha: 0.25,
                spring: sp,
            });

            // Large Crisp PNG Icon inside Dark Plum Medallion
            const crestY = btn.cy - 50 * btn.scale;
            g.drawCircle(btn.cx, crestY + 3, 38 * btn.scale, COMIC_INK);
            g.drawCircle(btn.cx, crestY, 38 * btn.scale, PLUM_WOOD, COMIC_INK, 2.6);
            this._drawPerkIcon(g, p.icon, btn.cx, crestY, 22 * btn.scale, p.color);

            // Short 2-char Name
            VfxDraw.drawText(g, meta.shortName, btn.cx, btn.cy + 4, 'bold 22px PingFang SC', PLUM_WOOD, 'transparent', 0);

            // Tiny Punchy Numeric Badge Pill (e.g. "-25%", "+3s", "+2")
            const bw = 78 * btn.scale;
            const bh = 28;
            g.drawPath(
                btn.cx - bw * 0.5,
                btn.cy + 34,
                roundRectPath(bw, bh, 14),
                { fillStyle: PLUM_WOOD },
                { strokeStyle: COMIC_INK, lineWidth: 2.0 }
            );
            VfxDraw.drawText(g, meta.badge, btn.cx, btn.cy + 39.5, 'bold 15px PingFang SC', LAMP_BRIGHT, 'transparent', 0);

            // Minimal Stack Pips
            const pipGap = 14;
            const px0 = btn.cx - ((p.maxStacks - 1) * pipGap) * 0.5;
            for (let k = 0; k < p.maxStacks; k++) {
                const owned = k < curStacks;
                const nextPip = k === curStacks;
                g.drawCircle(
                    px0 + k * pipGap,
                    btn.cy + 74,
                    4.2,
                    owned ? LAMP_GOLD : nextPip ? '#22C55E' : '#D6CBB8',
                    COMIC_INK,
                    1.5
                );
            }

            // Cute Round Keycap [1] [2] [3]
            this._drawRoundKeyBadge(g, btn.cx, btn.cy + 98, `${i + 1}`, hovered ? LAMP_BRIGHT : PAPER_WARM, COMIC_INK);
        }

        g.restore();
    }
}
