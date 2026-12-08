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
    UiRarityTier,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import {
    CACTUS_WORLD_X,
    CACTUS_WORLD_Y,
    COMBO_WINDOW_SEC,
    computeEndlessThreat,
    COUNTER_WINDOW_PROGRESS,
    DINING_LAMP_X,
    DINING_LAMP_Y,
    FEVER_DURATION_SEC,
    isPointOnCactus,
    MOSQ_FIXED_DT,
    MOSQ_GEAR_SPECS,
    MOSQ_HITSTOP_COUNTER_SEC,
    MOSQ_HITSTOP_KILL_SEC,
    MOSQ_MAX_FRAME_DT,
    MOSQ_SLAP_BUFFER_SEC,
    MOSQ_WORLD_H,
    MOSQ_WORLD_W,
    MosqBgmState,
    MosqGearId,
    MosqPerkIcon,
    MosquitoAudio,
    MosquitoEntity,
    MosquitoNightModel,
    NIGHT_MUTATORS,
    NIGHT_SPECS,
    NightMutatorId,
    RoomPropEntity,
    SLAP_WEAPONS,
    SlapWeaponId,
    STUDY_LAMP_X,
    STUDY_LAMP_Y,
    ZAPPER_CHAIN_MAX,
    ZAPPER_CHAIN_RADIUS,
} from './MosquitoModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface SplatMark {
    x: number;
    y: number;
    seed: number;
    age: number;
    isQueen: boolean;
    weapon: SlapWeaponId;
    bloated?: boolean;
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
    shape: 'streak' | 'star' | 'shard' | 'dust';
    rot: number;
    vrot: number;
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
    lineW: number;
}

interface PaperPageFx {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vrot: number;
    wobblePhase: number;
    life: number;
    maxLife: number;
}

interface WallBangFx {
    active: boolean;
    x: number;
    y: number;
    delay: number;
    fired: boolean;
    life: number;
    maxLife: number;
    label: string;
    rot: number;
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
    rot: number;
    delay: number;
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

interface FeverTrailDot {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    life: number;
    maxLife: number;
    isStar: boolean;
    rot: number;
    vrot: number;
    layer: 'hand' | 'reticle';
}

const MOSQUITO_MANIFEST: Record<string, string> = {
    room_study: './assets/textures/room_study.jpg',
    room_dining: './assets/textures/room_dining.jpg',
    hands_open: './assets/textures/hands_open.png',
    hands_mid: './assets/textures/hands_mid.png',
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
const DOCK_X0 = W * 0.5 - DOCK_TOTAL_SLOTS_W * 0.5;
const DOCK_Y = H - 76;
const FOCUS_CX = DOCK_X0 - 46;
const FOCUS_CY = DOCK_Y + DOCK_SLOT_H * 0.5;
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
const PERK_CARD_W = 228;
const PERK_CARD_H = 266;
const PERK_CARD_GAP = 24;
const PERK_ROW_X0 = W * 0.5 - (3 * PERK_CARD_W + 2 * PERK_CARD_GAP) * 0.5;
const PERK_ROW_Y = 186;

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
    private _slowMoTail = 0;
    private _goldEdgeFlash = 0;
    private _shake = 0;
    private _shakeX = 0;
    private _shakeY = 0;
    private _recoilX = 0;
    private _recoilY = 0;
    private _recoilVx = 0;
    private _recoilVy = 0;
    private _itchCardRattle = 0;
    private _noiseBarRattle = 0;
    private _zoom = 1;
    private _zoomPivotX = 680;
    private _zoomPivotY = 470;
    private _zoomPivotHold = 0;
    private _modalAnim = 0;
    private _modalElapsed = 0;
    private _gearModalOpen = false;
    private _gearModalAnim = 0;
    private _feverHiHatTimer = 0;
    private _feverHiHatStep = 0;
    private _nightBannerTimer = 0;
    private _gradeStampPlayed = false;

    // Bedroom atmosphere kinetics (inertia-coasting ceiling fans + randomized thunderstorm double-flash)
    private _fanSpinSpeed = 0;
    private _fanAngle = 0;
    private _stormCooldown = 2.4;
    private _lightningFlash = 0;
    private _lightningAfterFlashDelay = 0;
    private _lightningBoltSeed = 1;
    private _thunderDelay = 0;
    private _thunderIntensity = 1.0;
    private readonly _bugAltitude = new Map<number, number>();

    // Animated trailing delta bars for tactile gauge feel
    private _biteTrail = 0.15;
    private _noiseTrail = 0;
    private _bossHpTrail = 1;
    private _bossHpTrackedId = -1;
    private _lastBossHp = -1;
    private _bossDamageFlash = 0;

    // Focus smooth blend, audio state & clickable toggle
    private _focusBlend = 0;
    private _wasFocusing = false;
    private _focusHeartbeatTimer = 0;
    private _focusUiToggle = false;

    // Weapon kinetics & cactus blocked feedback
    private _weaponEquipAnim = 0;
    private _lastSlapHit = false;
    private _lastSlapCounter = false;
    private _cactusBlockedFlash = 0;
    private _reticleLockLerp = 0;

    private _camX = 680;
    private _camSnapTargetX: number | null = null;
    private _chargeHolding = false;
    private _chargeSec = 0;
    private _pendingChargeRatio = 0;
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
    private _slapImpactX = W * 0.5;
    private _slapImpactY = H * 0.5;
    private _victoryDelay = 0;
    private _headlineText = '';
    private _headlineColor = LAMP_BRIGHT;
    private _headlineTimer = 0;
    private _headlineMaxTimer = 0.92;
    private _feverMaxDuration = FEVER_DURATION_SEC;
    private _pointerInside = false;
    private _lastCursor = '';
    private _biteFlash = 0;
    private _killReticleFlash = 0;
    private _nearestDx = 0;
    private _nearestDist = 9999;
    private _diveWhinedIds = new Set<number>();
    private _diveWhineCd = 0;
    private _counterGlintChirpIds = new Set<number>();
    private _counterGlintChirpCd = 0;
    private readonly _coyoteHistory: Array<Map<number, { x: number; y: number }>> = [
        new Map(),
        new Map(),
        new Map(),
        new Map(),
    ];
    private readonly _coyotePointPools: Array<Array<{ x: number; y: number }>> = [[], [], [], []];
    private _coyoteCursor = 0;
    private _coyoteCount = 0;
    private readonly _tmpMat = new Laya.Matrix();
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
    private readonly _paperPages: PaperPageFx[] = [];
    private _pageCursor = 0;
    private readonly _wallBangs: WallBangFx[] = [];
    private _wallBangCursor = 0;
    private readonly _feverTrailDots: FeverTrailDot[] = [];
    private _feverTrailCursor = 0;
    private _feverTrailDistAccum = 0;
    private _feverAmbientTimer = 0;
    private _prevFeverHandX = W * 0.5;
    private _prevFeverHandY = H - 165;

    private _keys = { up: false, down: false, left: false, right: false, shift: false };
    private _rightMouseDown = false;
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    private _ctxMenuHandler!: (e: MouseEvent) => void;
    private _mouseDownWinHandler!: (e: MouseEvent) => void;
    private _mouseUpWinHandler!: (e: MouseEvent) => void;
    private _pointerUnlockHandler!: () => void;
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

        for (let i = 0; i < 140; i++) {
            this._sparks.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                color: '#EF4444',
                size: 6,
                life: 0,
                maxLife: 0.4,
                shape: 'streak',
                rot: 0,
                vrot: 0,
            });
        }
        for (let i = 0; i < 8; i++) {
            this._impactRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 60, color: LAMP_BRIGHT, life: 0, maxLife: 0.17, lineW: 2.2 });
        }
        for (let i = 0; i < 12; i++) {
            this._ghostSouls.push({ active: false, x: 0, y: 0, vx: 0, life: 0, maxLife: 1.1, isQueen: false });
            this._chainBolts.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, delay: 0, life: 0, maxLife: 0.26 });
        }
        for (let i = 0; i < 18; i++) {
            this._floatingPops.push({ active: false, x: 0, y: 0, vy: -64, text: '', color: '#4ADE80', size: 24, rot: 0, delay: 0, life: 0, maxLife: 0.85 });
        }
        for (let i = 0; i < 6; i++) {
            this._comicBursts.push({ active: false, x: 0, y: 0, life: 0, maxLife: 0.28 });
        }
        for (let i = 0; i < 24; i++) {
            this._cactusSpines.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, life: 0, maxLife: 0.55 });
            this._paperPages.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, wobblePhase: 0, life: 0, maxLife: 1.1 });
        }
        for (let i = 0; i < 4; i++) {
            this._wallBangs.push({ active: false, x: 0, y: 0, delay: 0, fired: false, life: 0, maxLife: 0.44, label: 'BANG!', rot: 0 });
        }
        for (let i = 0; i < 44; i++) {
            this._feverTrailDots.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 3.5,
                life: 0,
                maxLife: 0.36,
                isStar: false,
                rot: 0,
                vrot: 0,
                layer: 'reticle',
            });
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
        this._pointerUnlockHandler = () => {
            if (!this._model.muted && this._ui.hoverId !== 'sound_btn') {
                this._unlockAudio();
            }
        };
        this._mouseDownWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = true;
            if (!this._model.muted && this._ui.hoverId !== 'sound_btn') {
                this._unlockAudio();
            }
        };
        this._mouseUpWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = false;
        };
        this._blurHandler = () => {
            this._pointerInside = false;
            this._clearHeldInputs();
            if (this._phase === 'play' && this._victoryDelay <= 0) {
                this._setPhase('pause');
            } else {
                this._syncCursor();
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
            this._syncBgmState();
        };
        this._visChangeHandler = () => {
            if (typeof document !== 'undefined' && document.hidden) {
                this._pointerInside = false;
                this._clearHeldInputs();
                if (this._phase === 'play' && this._victoryDelay <= 0) {
                    this._setPhase('pause');
                } else {
                    this._syncCursor();
                }
                this._sfx.updateBuzz(false, 9999, 0, this._time, false);
                this._sfx.updateFanHum(false, false);
                this._syncBgmState();
            } else if (!this._model.muted && this._sfx.getContext()) {
                this._unlockAudio();
            } else {
                this._syncBgmState();
            }
        };

        this._keyDownHandler = (e: KeyboardEvent) => {
            this._unlockAudio();
            if (e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.up = true;
            if (e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.down = true;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = true;
            if (e.code === 'Space') {
                e.preventDefault();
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
                if (this._gearModalOpen) {
                    this._gearModalOpen = false;
                    this._uiSfx.playClickPop(0.88);
                    return;
                }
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
            window.addEventListener('pointerdown', this._pointerUnlockHandler);
            window.addEventListener('touchstart', this._pointerUnlockHandler);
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
            this._seedFeverShowcaseTrail();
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
            this._modalElapsed = 1;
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
            this._seedFeverShowcaseTrail();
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
            this._modalElapsed = 1;
        } else if (mode === 'title_endless') {
            this._model.highestUnlockedNight = 4;
            this._model.nightGrades = ['S', 'S', 'A', 'S', 'A'];
            this._model.bestEndlessNight = 11;
            this._model.totalKills = 86;
            this._titleEndlessSelected = true;
            this._setPhase('title');
            this._modalAnim = 1;
            this._modalElapsed = 1;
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
            window.removeEventListener('pointerdown', this._pointerUnlockHandler);
            window.removeEventListener('touchstart', this._pointerUnlockHandler);
            window.removeEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this._visChangeHandler);
            if (document.body) {
                this._lastCursor = 'default';
                document.body.style.cursor = 'default';
            }
        }
        this._uiSfx.dispose();
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        if (this._model.muted) {
            this._syncBgmState();
            return;
        }
        this._sfx.muted = false;
        this._uiSfx.muted = false;
        // Set target BGM state first so unlock() starts mosq_bgm.m4a directly at the live Title/Play/Fever gain!
        this._syncBgmState();
        this._sfx.unlock();
        const sharedCtx = this._sfx.getContext();
        if (sharedCtx) this._uiSfx.attachContext(sharedCtx);
        this._uiSfx.unlock();
        this._syncBgmState();
    }

    private _syncBgmState(): void {
        const hidden = typeof document !== 'undefined' && document.hidden;
        let desired: MosqBgmState;
        if (this._model.muted || hidden) {
            desired = 'muted';
        } else if (this._phase === 'play' && this._victoryDelay <= 0) {
            if (this._model.focusing) desired = 'focus';
            else if (this._model.feverTimer > 0) desired = 'fever';
            else desired = 'play';
        } else {
            desired = 'title';
        }
        this._sfx.setBgmState(desired);
    }

    private _getActiveMutatorList(): NightMutatorId[] {
        if (this._model.activeMutators.length > 0) return this._model.activeMutators;
        if (this._model.activeMutator !== 'none') return [this._model.activeMutator];
        return [];
    }

    private _clearHeldInputs(): void {
        this._keys.up = false;
        this._keys.down = false;
        this._keys.left = false;
        this._keys.right = false;
        this._keys.shift = false;
        this._rightMouseDown = false;
        this._focusUiToggle = false;
        this._slapBuffer = 0;
        this._camVx = 0;
        this._camVy = 0;
    }

    /** Updates UiFeedbackState.hoverId without directly mutating document.body.style.cursor (avoiding double-writes). */
    private _setUiHover(id: string | null): boolean {
        const changed = id !== this._ui.hoverId;
        this._ui.hoverId = id;
        return changed && id !== null;
    }

    private _syncCursor(): void {
        if (typeof document === 'undefined' || !document.body) return;
        const desired =
            this._phase === 'play' && this._pointerInside && !this._ui.hoverId
                ? 'none'
                : this._ui.hoverId
                  ? 'pointer'
                  : 'default';
        if (this._lastCursor !== desired || document.body.style.cursor !== desired) {
            this._lastCursor = desired;
            document.body.style.cursor = desired;
        }
    }

    private _showHeadline(text: string, color: string, duration = 0.92): void {
        this._headlineText = text;
        this._headlineColor = color;
        this._headlineTimer = duration;
        this._headlineMaxTimer = Math.max(0.15, duration);
    }

    private _getZoomPivotScreen(cx = this._camX, cy = this._camY): { x: number; y: number } {
        const px = W * 0.5 + (this._zoomPivotX - cx);
        const py = H * 0.5 + (this._zoomPivotY - cy);
        return {
            x: Math.max(W * 0.16, Math.min(W * 0.84, px)),
            y: Math.max(H * 0.16, Math.min(H * 0.84, py)),
        };
    }

    private _screenToWorld(sx: number, sy: number): { x: number; y: number } {
        const z = Math.max(0.5, this._zoom);
        const p = this._getZoomPivotScreen(this._camX, this._camY);
        return {
            x: this._camX + (p.x - W * 0.5) + (sx - p.x) / z,
            y: this._camY + (p.y - H * 0.5) + (sy - p.y) / z,
        };
    }

    private _setPhase(next: 'title' | 'play' | 'perk' | 'pause' | 'result'): void {
        this._phase = next;
        this._modalAnim = 0;
        this._modalElapsed = 0;
        this._gearModalOpen = false;
        this._gearModalAnim = 0;
        this._gradeStampPlayed = false;
        this._ui.setPressed(null);
        this._setUiHover(null);
        this._clearHeldInputs();
        if (next === 'play' && this._pointerInside && this._vp) {
            const pt = this._vp.getPointerVirtual();
            if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
                this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
                this._reticleY = Math.max(36, Math.min(H - 36, pt.y));
                this._prevReticleX = this._reticleX;
                this._prevReticleY = this._reticleY;
                this._reticleVx = 0;
                this._reticleVy = 0;
                this._setUiHover(this._hitTestUi(pt.x, pt.y));
            }
        }
        this._syncCursor();
        this._syncBgmState();
    }

    /** Restores a spotless Night 1 bedroom showcase (live orbiting bugs, warm lamp, zero splats/coils/fans/mutators). */
    private _resetToTitleShowcase(): void {
        const keepEndless = this._model.endlessMode;
        const keepNightIdx = Math.min(this._model.highestUnlockedNight, Math.max(0, this._model.nightIndex));
        this._model.startNight(0);
        this._model.nightIndex = keepNightIdx;
        this._titleEndlessSelected = keepEndless;
        this._resetStageVisuals();
        this._nightBannerTimer = 0;
        this._camX = 690;
        this._camY = 456;
        this._prevCamX = 690;
        this._prevCamY = 456;
        this._setPhase('title');
    }

    private _beginNight(idx: number, resetPerks = true): void {
        this._model.startNight(idx, Math.random, resetPerks);
        this._resetStageVisuals();
        this._nightBannerTimer = 2.2;
        this._setPhase('play');
    }

    private _beginEndlessNight(nightNum: number, resetRun = false): void {
        this._model.startEndlessNight(nightNum, resetRun);
        this._resetStageVisuals();
        this._nightBannerTimer = 2.2;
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
        this._slapImpactX = W * 0.5;
        this._slapImpactY = H * 0.5;
        this._hitStop = 0;
        this._slowMoTail = 0;
        this._goldEdgeFlash = 0;
        this._shake = 0;
        this._shakeX = 0;
        this._shakeY = 0;
        this._recoilX = 0;
        this._recoilY = 0;
        this._recoilVx = 0;
        this._recoilVy = 0;
        this._itchCardRattle = 0;
        this._noiseBarRattle = 0;
        this._victoryDelay = 0;
        this._headlineText = '';
        this._headlineTimer = 0;
        this._headlineMaxTimer = 0.92;
        this._feverMaxDuration = FEVER_DURATION_SEC;
        this._biteFlash = 0;
        this._killReticleFlash = 0;
        this._zoom = 1;
        this._zoomPivotX = this._camX;
        this._zoomPivotY = this._camY;
        this._zoomPivotHold = 0;
        this._bossHpTrail = 1;
        this._bossHpTrackedId = -1;
        this._lastBossHp = -1;
        this._bossDamageFlash = 0;
        this._focusBlend = 0;
        this._wasFocusing = false;
        this._focusHeartbeatTimer = 0;
        this._focusUiToggle = false;
        this._weaponEquipAnim = 0;
        this._lastSlapHit = false;
        this._lastSlapCounter = false;
        this._cactusBlockedFlash = 0;
        this._reticleLockLerp = 0;
        this._diveWhinedIds.clear();
        this._diveWhineCd = 0;
        this._counterGlintChirpIds.clear();
        this._counterGlintChirpCd = 0;
        for (let i = 0; i < this._coyoteHistory.length; i++) {
            this._coyoteHistory[i].clear();
        }
        this._coyoteCursor = 0;
        this._coyoteCount = 0;
        this._bugAltitude.clear();
        this._fanSpinSpeed = this._model.fanOn ? (this._model.hasMutator('gale_wind') ? 17.0 : 13.5) : 0;
        this._stormCooldown = 2.0 + Math.random() * 2.4;
        this._lightningFlash = 0;
        this._lightningAfterFlashDelay = 0;
        this._thunderDelay = 0;
        this._splats = [];
        for (const p of this._sparks) p.active = false;
        for (const r of this._impactRings) r.active = false;
        for (const s of this._ghostSouls) s.active = false;
        for (const b of this._chainBolts) b.active = false;
        for (const c of this._comicBursts) c.active = false;
        for (const f of this._floatingPops) f.active = false;
        for (const sp of this._cactusSpines) sp.active = false;
        for (const pg of this._paperPages) pg.active = false;
        for (const wb of this._wallBangs) wb.active = false;
        for (const fd of this._feverTrailDots) fd.active = false;
        this._feverTrailDistAccum = 0;
        this._feverAmbientTimer = 0;
        this._feverHiHatTimer = 0;
        this._feverHiHatStep = 0;
        this._prevFeverHandX = W * 0.5;
        this._prevFeverHandY = H - 165;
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
        if (this._model.weapon !== w) {
            this._weaponEquipAnim = 1.0;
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
            this._sfx.updateFanHum(false, false);
        }
        this._syncBgmState();
    }

    private _compactHeadline(raw: string): string {
        if (!raw) return '';
        if (raw === 'COUNTER SLAP!!') return 'COUNTER!';
        if (raw === 'PARRY!!') return 'PARRY!!';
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
            this._showHeadline('COIL LIT!', '#4ADE80', 0.78);
        } else {
            this._ui.triggerReject('slot_3');
            this._uiSfx.playReject();
        }
    }

    private _hitTestGearModal(px: number, py: number): string | null {
        const mw = 580;
        const mh = 398;
        const mx = W * 0.5 - mw * 0.5;
        const my = H * 0.5 - mh * 0.5;
        if (Math.hypot(px - (mx + mw - 28), py - (my + 28)) <= 22) return 'gear_close';
        const cardW = 258;
        const cardH = 128;
        const gapX = 16;
        const gapY = 14;
        const startX = W * 0.5 - cardW - gapX * 0.5;
        const startY = my + 82;
        for (let gi = 0; gi < MOSQ_GEAR_SPECS.length; gi++) {
            const col = gi % 2;
            const row = Math.floor(gi / 2);
            const gx = startX + col * (cardW + gapX);
            const gy = startY + row * (cardH + gapY);
            if (VfxDraw.hitRect(px, py, gx, gy, cardW, cardH)) return `gear_${MOSQ_GEAR_SPECS[gi].id}`;
        }
        if (!VfxDraw.hitRect(px, py, mx, my, mw, mh)) return 'gear_close';
        return 'gear_panel';
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._gearModalOpen && (this._phase === 'title' || this._phase === 'result')) {
            return this._hitTestGearModal(px, py);
        }
        if (this._phase === 'title') {
            if (Math.hypot(px - TITLE_SOUND_CX, py - TITLE_SOUND_CY) <= 24) return 'sound_btn';
            if (VfxDraw.hitRect(px, py, W - 242, 18, 168, 44)) return 'title_gear_btn';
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
            if (VfxDraw.hitRect(px, py, W * 0.5 - 196, 486, 178, 54)) return 'res_primary';
            if (VfxDraw.hitRect(px, py, W * 0.5 - 6, 486, 126, 54)) return 'res_gear';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 130, 486, 68, 54)) return 'res_menu';
            return null;
        }

        // Play HUD interactive hit targets (including mutator pips & mini perk medallions for hover tooltips!)
        const mutList = this._getActiveMutatorList();
        for (let mi = 0; mi < mutList.length; mi++) {
            if (Math.hypot(px - (34 + mi * 24), py - 72) <= 12) return `mut_pip_${mi}`;
        }
        const activePerks = this._model.getActivePerks();
        for (let pi = 0; pi < activePerks.length; pi++) {
            if (Math.hypot(px - (193 + pi * 21), py - 84) <= 10.5) return `hud_perk_${pi}`;
        }
        if (Math.hypot(px - SOUND_CX, py - SOUND_CY) <= 22) return 'sound_btn';
        if (Math.hypot(px - PAUSE_CX, py - PAUSE_CY) <= 22) return 'pause_btn';
        if (VfxDraw.hitRect(px, py, LAMP_CX - 22, LAMP_CY - 23, 44, 46)) return 'lamp_btn';
        if (VfxDraw.hitRect(px, py, FAN_CX - 22, FAN_CY - 23, 44, 46)) return 'fan_btn';
        for (let i = 0; i < 4; i++) {
            const sx = DOCK_X0 + i * (DOCK_SLOT_W + DOCK_GAP);
            if (VfxDraw.hitRect(px, py, sx, DOCK_Y, DOCK_SLOT_W, DOCK_SLOT_H)) return `slot_${i}`;
        }
        if (Math.hypot(px - FOCUS_CX, py - FOCUS_CY) <= 34) return 'focus_btn';
        if (Math.hypot(px - CLAP_CX, py - CLAP_CY) <= 34) return 'clap_btn';
        if (VfxDraw.hitRect(px, py, 82, H - 64, 98, 42)) return 'snap_study';
        if (VfxDraw.hitRect(px, py, W - 118, H - 64, 98, 42)) return 'snap_dining';
        if (VfxDraw.hitRect(px, py, 0, H * 0.5 - 38, 96, 76)) return 'radar_left';
        if (VfxDraw.hitRect(px, py, W - 96, H * 0.5 - 38, 96, 76)) return 'radar_right';
        return null;
    }

    private _onMove(): void {
        this._pointerInside = true;
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._phase === 'play' && !hit) {
            this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
            this._reticleY = Math.max(36, Math.min(H - 36, pt.y));
        }
        if (this._setUiHover(hit)) {
            this._uiSfx.playHoverTick();
        }
        this._syncCursor();
    }

    private _onUp(): void {
        this._ui.setPressed(null);
        if (this._chargeHolding && this._phase === 'play' && this._victoryDelay <= 0) {
            this._chargeHolding = false;
            const cr = Math.max(0, Math.min(1, (this._chargeSec - 0.11) / 0.25));
            this._chargeSec = 0;
            this._pendingChargeRatio = cr;
            this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
        } else {
            this._chargeHolding = false;
            this._chargeSec = 0;
        }
    }

    private _onOut(): void {
        this._pointerInside = false;
        this._ui.setPressed(null);
        this._setUiHover(null);
        this._syncCursor();
    }

    private _onDown(e: Laya.Event): void {
        if ((e.nativeEvent as MouseEvent | undefined)?.button === 2) return;

        this._pointerInside = true;
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (hit !== 'sound_btn') {
            this._unlockAudio();
        }

        if (this._gearModalOpen && (this._phase === 'title' || this._phase === 'result')) {
            if (hit === 'gear_close') {
                this._gearModalOpen = false;
                this._uiSfx.playClickPop(0.88);
                return;
            }
            if (hit && hit.startsWith('gear_')) {
                const gid = hit.slice(5) as MosqGearId;
                const r = this._model.buyGearUpgrade(gid);
                if (r.ok) {
                    this._ui.triggerPop(hit, pt.x, pt.y, LAMP_BRIGHT, 30);
                    this._uiSfx.playStarPop(2);
                } else {
                    this._ui.triggerReject(hit);
                    this._uiSfx.playReject();
                }
            }
            return;
        }

        if (this._phase === 'title') {
            if (hit === 'sound_btn') {
                this._toggleSoundAction(TITLE_SOUND_CX, TITLE_SOUND_CY);
                return;
            }
            if (hit === 'title_gear_btn') {
                this._gearModalOpen = true;
                this._ui.triggerPop('title_gear_btn', pt.x, pt.y, LAMP_BRIGHT, 28);
                this._uiSfx.playClickPop(1.16);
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
                this._resetToTitleShowcase();
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_primary') {
                this._uiSfx.playClickPop(1.15);
                this._handleResultPrimary();
            } else if (hit === 'res_gear') {
                this._gearModalOpen = true;
                this._ui.triggerPop('res_gear', pt.x, pt.y, LAMP_BRIGHT, 28);
                this._uiSfx.playClickPop(1.18);
            } else if (hit === 'res_menu') {
                this._uiSfx.playClickPop(0.9);
                this._resetToTitleShowcase();
            }
            return;
        }

        // Play HUD clicks (reticle position is preserved so CLAP & COIL fire at the player's aimed spot!)
        if (hit && (hit.startsWith('mut_pip_') || hit.startsWith('hud_perk_'))) {
            return;
        }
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
        if (hit === 'focus_btn') {
            if (this._model.focusLockout) {
                this._ui.triggerReject('focus_btn');
                this._uiSfx.playReject();
            } else {
                this._focusUiToggle = !this._focusUiToggle;
                this._ui.triggerPop('focus_btn', FOCUS_CX, FOCUS_CY, '#38BDF8', 28);
                this._uiSfx.playClickPop(this._focusUiToggle ? 1.22 : 0.88);
            }
            return;
        }
        if (hit === 'snap_study' || hit === 'radar_left') {
            this._camSnapTargetX = 640;
            this._ui.triggerPop('snap_study', 69, H - 43, LAMP_BRIGHT, 26);
            this._uiSfx.playClickPop(1.12);
            return;
        }
        if (hit === 'snap_dining' || hit === 'radar_right') {
            this._camSnapTargetX = 1400;
            this._ui.triggerPop('snap_dining', W - 69, H - 43, '#38BDF8', 26);
            this._uiSfx.playClickPop(1.12);
            return;
        }
        if (hit === 'clap_btn') {
            this._ui.triggerPop('clap_btn', CLAP_CX, CLAP_CY, LAMP_BRIGHT, 30);
            this._pendingChargeRatio = 0;
            this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
            return;
        }

        // Playfield click: update reticle to click spot and test un-zoomed world coordinates!
        this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
        this._reticleY = Math.max(36, Math.min(H - 36, pt.y));

        // Lamp Lure Clickable In-World Switches (Study Desk Lamp, Dining Pendant Globe OR Dining Wall Switch!)
        const clickWorld = this._screenToWorld(pt.x, pt.y);
        if (
            Math.hypot(clickWorld.x - STUDY_LAMP_X, clickWorld.y - STUDY_LAMP_Y) < 60 ||
            Math.hypot(clickWorld.x - 122, clickWorld.y - 600) < 60 ||
            Math.hypot(clickWorld.x - DINING_LAMP_X, clickWorld.y - DINING_LAMP_Y) < 76 ||
            Math.hypot(clickWorld.x - DINING_LAMP_X, clickWorld.y - 135) < 88 ||
            Math.hypot(clickWorld.x - 1955, clickWorld.y - 460) < 46
        ) {
            this._toggleLampAction();
            this._spawnSparks(clickWorld.x, clickWorld.y, '#FEF08A', 12);
            return;
        }

        // Start tactile Hold-to-Charge (quick click releases instantly; hold >= 0.24s unleashes Charged Thunder-Clap / Overcharge Zapper / Seismic Slam!)
        this._chargeHolding = true;
        this._chargeSec = 0;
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
        this._syncBgmState();
        if (this._phase !== 'play') {
            this._modalAnim = Math.min(1, this._modalAnim + dt * 3.4);
            this._modalElapsed += dt;
            const gTarget = this._gearModalOpen ? 1 : 0;
            this._gearModalAnim += (gTarget - this._gearModalAnim) * Math.min(1, dt * 14);
            if (!this._gearModalOpen && this._gearModalAnim < 0.01) this._gearModalAnim = 0;
            if (this._phase === 'result' && this._modalAnim > 0.55 && !this._gradeStampPlayed) {
                this._gradeStampPlayed = true;
                this._uiSfx.playStarPop(this._wonNight ? 2 : 0);
                this._shake = 5;
            }
        } else if (this._nightBannerTimer > 0) {
            this._nightBannerTimer = Math.max(0, this._nightBannerTimer - dt);
        }

        // Inertia-smoothed ceiling fan spin & coasting rotation (always mounted even when OFF!)
        const targetFanSpin =
            this._phase === 'play' && this._model.fanOn
                ? this._model.hasMutator('gale_wind')
                    ? 17.0
                    : 13.5
                : 0;
        const fanAccel = targetFanSpin > this._fanSpinSpeed ? 3.8 : 1.45;
        this._fanSpinSpeed += (targetFanSpin - this._fanSpinSpeed) * Math.min(1, dt * fanAccel);
        if (targetFanSpin === 0 && this._fanSpinSpeed < 0.04) this._fanSpinSpeed = 0;
        this._fanAngle += this._fanSpinSpeed * dt;

        // Thunderstorm randomized double-flash room-wide lightning + delayed distant rolling thunder SFX!
        if (this._lightningFlash > 0) {
            this._lightningFlash = Math.max(0, this._lightningFlash - dt * 5.2);
        }
        if (this._lightningAfterFlashDelay > 0) {
            this._lightningAfterFlashDelay -= dt;
            if (this._lightningAfterFlashDelay <= 0) {
                this._lightningAfterFlashDelay = 0;
                this._lightningFlash = 0.88;
                this._lightningBoltSeed = Math.floor(Math.random() * 9999);
            }
        }
        if (this._thunderDelay > 0) {
            this._thunderDelay -= dt;
            if (this._thunderDelay <= 0) {
                this._thunderDelay = 0;
                if (this._phase === 'play') {
                    this._sfx.playThunder(this._thunderIntensity);
                }
            }
        }
        if (this._phase === 'play' && this._victoryDelay <= 0 && this._model.hasMutator('thunderstorm')) {
            this._stormCooldown -= dt;
            if (this._stormCooldown <= 0) {
                this._lightningFlash = 1.0;
                this._lightningAfterFlashDelay = 0.14 + Math.random() * 0.09;
                this._lightningBoltSeed = Math.floor(Math.random() * 9999);
                this._thunderDelay = 0.36 + Math.random() * 0.38;
                this._thunderIntensity = 0.78 + Math.random() * 0.35;
                this._stormCooldown = 4.6 + Math.random() * 5.4;
            }
        }

        // Smooth trailing gauges & Boss HP damage-chunk lag
        const biteTarget = this._model.bitePercent / 100;
        this._biteTrail += (biteTarget - this._biteTrail) * Math.min(1, dt * (biteTarget > this._biteTrail ? 14 : 3.5));
        const noiseTarget = this._model.noisePercent / 100;
        this._noiseTrail += (noiseTarget - this._noiseTrail) * Math.min(1, dt * 4.0);

        const activeQ = this._model.getNearestActiveQueen(this._camX, this._camY);
        if (activeQ) {
            const qRatio = activeQ.hp / Math.max(1, activeQ.maxHp);
            if (activeQ.id !== this._bossHpTrackedId) {
                this._bossHpTrackedId = activeQ.id;
                this._bossHpTrail = qRatio;
                this._lastBossHp = activeQ.hp;
            } else {
                if (activeQ.hp < this._lastBossHp) {
                    this._bossDamageFlash = 1.0;
                }
                this._lastBossHp = activeQ.hp;
                this._bossHpTrail += (qRatio - this._bossHpTrail) * Math.min(1, dt * (qRatio > this._bossHpTrail ? 12 : 3.2));
            }
        } else {
            this._bossHpTrackedId = -1;
            this._lastBossHp = -1;
        }
        if (this._bossDamageFlash > 0) this._bossDamageFlash = Math.max(0, this._bossDamageFlash - dt * 5.4);
        if (this._itchCardRattle > 0) this._itchCardRattle = Math.max(0, this._itchCardRattle - dt * 3.8);
        if (this._noiseBarRattle > 0) this._noiseBarRattle = Math.max(0, this._noiseBarRattle - dt * 3.6);
        if (this._goldEdgeFlash > 0) this._goldEdgeFlash = Math.max(0, this._goldEdgeFlash - dt);
        if (this._weaponEquipAnim > 0) this._weaponEquipAnim = Math.max(0, this._weaponEquipAnim - dt / 0.12);
        if (this._cactusBlockedFlash > 0) this._cactusBlockedFlash = Math.max(0, this._cactusBlockedFlash - dt * 3.6);

        // Smooth Focus visual blend (0 -> 1 over 0.14s)
        const focusTarget = this._phase === 'play' && this._model.focusing ? 1 : 0;
        const focusStep = dt / 0.14;
        this._focusBlend += Math.max(-focusStep, Math.min(focusStep, focusTarget - this._focusBlend));

        this._prevCamX = this._camX;
        this._prevCamY = this._camY;

        // Keep viewport wrapper rock-steady (HUD never shakes; world shake & recoil live in world render pass!)
        this._vp.setShake(0, 0);

        // True hitstop freeze: locks weapon slap peak, shake/recoil release, sparks & world motion so impact truly punches!
        if (this._phase === 'play' && this._hitStop > 0) {
            this._prevReticleX = this._reticleX;
            this._prevReticleY = this._reticleY;
            this._hitStop = Math.max(0, this._hitStop - dt);
            return;
        }

        // World-only micro-shake decay (frozen during hitstop so punch lands on hitstop release!)
        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 42);
            this._shakeX = (Math.random() - 0.5) * this._shake;
            this._shakeY = (Math.random() - 0.5) * this._shake;
        } else {
            this._shake = 0;
            this._shakeX = 0;
            this._shakeY = 0;
        }

        // Spring-damped directional camera recoil offset
        const kSpring = 265;
        const cDamp = 22;
        this._recoilVx += (-kSpring * this._recoilX - cDamp * this._recoilVx) * dt;
        this._recoilVy += (-kSpring * this._recoilY - cDamp * this._recoilVy) * dt;
        this._recoilX += this._recoilVx * dt;
        this._recoilY += this._recoilVy * dt;
        if (Math.abs(this._recoilX) < 0.04 && Math.abs(this._recoilVx) < 0.5) {
            this._recoilX = 0;
            this._recoilVx = 0;
        }
        if (Math.abs(this._recoilY) < 0.04 && Math.abs(this._recoilVy) < 0.5) {
            this._recoilY = 0;
            this._recoilVy = 0;
        }

        // Post-hitstop dramatic slow-motion tail (0.34s: 0.32x -> 1.0x smoothstep)
        let slowTailScale = 1.0;
        if (this._slowMoTail > 0) {
            this._slowMoTail = Math.max(0, this._slowMoTail - dt);
            const u = 1 - this._slowMoTail / 0.34;
            slowTailScale = 0.32 + 0.68 * (u * u * (3 - 2 * u));
        }

        const targetZoom = this._victoryDelay > 0 ? 1.075 : this._model.focusing ? 1.075 : 1.0;
        this._zoom += (targetZoom - this._zoom) * Math.min(1, dt * 8);

        // World-tracked zoom pivot: holds on impact point during punches/victory, biases 30% toward cursor in Focus!
        if (this._zoomPivotHold > 0) {
            this._zoomPivotHold = Math.max(0, this._zoomPivotHold - dt);
        } else if (this._phase === 'play' && this._model.focusing) {
            const fWx = this._camX + (this._reticleX - W * 0.5) * 0.3;
            const fWy = this._camY + (this._reticleY - H * 0.5) * 0.3;
            this._zoomPivotX += (fWx - this._zoomPivotX) * Math.min(1, dt * 7);
            this._zoomPivotY += (fWy - this._zoomPivotY) * Math.min(1, dt * 7);
        } else {
            this._zoomPivotX += (this._camX - this._zoomPivotX) * Math.min(1, dt * 6);
            this._zoomPivotY += (this._camY - this._zoomPivotY) * Math.min(1, dt * 6);
        }

        // Track smooth cursor velocity for dynamic velocity-tilted weapons (±11°) & fast-swipe slash arcs!
        const prevRx = this._prevReticleX;
        const prevRy = this._prevReticleY;
        const rawVx = (this._reticleX - prevRx) / dt;
        const rawVy = (this._reticleY - prevRy) / dt;
        this._prevReticleX = this._reticleX;
        this._prevReticleY = this._reticleY;
        const velSmooth = Math.min(1, dt * 14);
        this._reticleVx += (rawVx - this._reticleVx) * velSmooth;
        this._reticleVy += (rawVy - this._reticleVy) * velSmooth;
        const maxTiltRad = (11 * Math.PI) / 180;
        const targetTilt = Math.max(-maxTiltRad, Math.min(maxTiltRad, this._reticleVx * 0.00024));
        this._weaponTilt += (targetTilt - this._weaponTilt) * Math.min(1, dt * 12);

        // Update & emit Clap Fever crisp golden trailing shimmer dots behind moving reticle & hands!
        for (const fd of this._feverTrailDots) {
            if (!fd.active) continue;
            fd.x += fd.vx * dt;
            fd.y += fd.vy * dt;
            fd.vx *= Math.pow(0.16, dt);
            fd.vy = fd.vy * Math.pow(0.18, dt) - 20 * dt;
            fd.rot += fd.vrot * dt;
            fd.life -= dt;
            if (fd.life <= 0) fd.active = false;
        }
        const curHandX =
            this._model.weapon === 'hands'
                ? W * 0.5 + (this._reticleX - W * 0.5) * 0.42
                : Math.min(W - 146, Math.max(W * 0.55, this._reticleX + 134));
        const curHandY =
            this._model.weapon === 'hands'
                ? H - 165 + (this._reticleY - H * 0.5) * 0.24
                : Math.min(H - 133, Math.max(H * 0.52, this._reticleY + 110));
        if (this._phase === 'play' && this._victoryDelay <= 0 && this._model.feverTimer > 0) {
            const rdx = this._reticleX - prevRx;
            const rdy = this._reticleY - prevRy;
            const moveDist = Math.hypot(rdx, rdy);
            if (moveDist > 1.5) {
                const ux = rdx / moveDist;
                const uy = rdy / moveDist;
                this._feverTrailDistAccum += moveDist;
                let spawned = 0;
                while (this._feverTrailDistAccum >= 12 && spawned < 4) {
                    this._feverTrailDistAccum -= 12;
                    spawned++;
                    const frac = Math.min(1, spawned / 4);
                    const jitter = (Math.random() - 0.5) * 14;
                    const sx = prevRx + rdx * frac - uy * jitter;
                    const sy = prevRy + rdy * frac + ux * jitter;
                    const isStar = (this._feverTrailCursor & 3) === 0;
                    this._spawnFeverTrailDot(
                        sx,
                        sy,
                        -ux * (22 + Math.random() * 24) + (Math.random() - 0.5) * 18,
                        -uy * (22 + Math.random() * 24) - 8 + (Math.random() - 0.5) * 16,
                        isStar ? 3.2 + Math.random() * 1.6 : 2.5 + Math.random() * 2.1,
                        0.26 + Math.random() * 0.18,
                        isStar,
                        'reticle'
                    );
                }
                if (this._feverTrailDistAccum > 48) this._feverTrailDistAccum = 0;
            }
            const hdx = curHandX - this._prevFeverHandX;
            const hdy = curHandY - this._prevFeverHandY;
            const handMove = Math.hypot(hdx, hdy);
            if (handMove > 4.5 || this._slapAnim > 0.42) {
                const slapBlend = this._slapAnim > 0.42 ? 0.55 : 0;
                const hx = curHandX + (this._slapImpactX - curHandX) * slapBlend;
                const hy = curHandY + (this._slapImpactY - curHandY) * slapBlend;
                const spreadX = this._model.weapon === 'hands' ? (Math.random() < 0.5 ? -58 : 58) + (Math.random() - 0.5) * 28 : (Math.random() - 0.5) * 44;
                const spreadY = (Math.random() - 0.5) * 34;
                const isStar = (this._feverTrailCursor % 3) === 0;
                this._spawnFeverTrailDot(
                    hx + spreadX,
                    hy + spreadY,
                    -hdx * 1.4 + (Math.random() - 0.5) * 24,
                    -hdy * 1.4 - 14 + (Math.random() - 0.5) * 20,
                    isStar ? 3.6 + Math.random() * 1.8 : 2.8 + Math.random() * 2.2,
                    0.28 + Math.random() * 0.2,
                    isStar,
                    'hand'
                );
            }
            this._feverAmbientTimer -= dt;
            if (this._feverAmbientTimer <= 0) {
                this._feverAmbientTimer = 0.085;
                const ang = this._time * 3.8 + Math.random() * 1.4;
                const orbitR = 17 + Math.random() * 11;
                this._spawnFeverTrailDot(
                    this._reticleX + Math.cos(ang) * orbitR,
                    this._reticleY + Math.sin(ang) * orbitR,
                    Math.cos(ang) * 14,
                    Math.sin(ang) * 14 - 16,
                    2.2 + Math.random() * 1.5,
                    0.34,
                    (this._feverTrailCursor & 1) === 0,
                    'reticle'
                );
            }
            // Rhythmic 138-BPM hi-hat percussion pulse driving Clap Fever frenzy tempo!
            this._feverHiHatTimer -= dt;
            if (this._feverHiHatTimer <= 0) {
                this._feverHiHatTimer = 0.217;
                this._sfx.playFeverHiHat((this._feverHiHatStep & 1) === 0);
                this._feverHiHatStep++;
            }
        } else {
            this._feverHiHatTimer = 0;
        }
        this._prevFeverHandX = curHandX;
        this._prevFeverHandY = curHandY;

        const vfxDt = dt * Math.min(this._victoryDelay > 0 ? 0.48 : 1.0, slowTailScale);
        if (this._slapBuffer > 0) this._slapBuffer = Math.max(0, this._slapBuffer - dt);
        if (this._slapCooldown > 0) this._slapCooldown = Math.max(0, this._slapCooldown - dt);
        if (this._slapAnim > 0) this._slapAnim = Math.max(0, this._slapAnim - vfxDt * 3.25);
        if (this._slapSmear > 0) this._slapSmear = Math.max(0, this._slapSmear - vfxDt * 6.2);
        if (this._cactusWobble > 0) this._cactusWobble = Math.max(0, this._cactusWobble - vfxDt * 1.38);
        if (this._headlineTimer > 0) this._headlineTimer = Math.max(0, this._headlineTimer - dt);
        if (this._biteFlash > 0) this._biteFlash = Math.max(0, this._biteFlash - dt * 2.4);
        if (this._killReticleFlash > 0) this._killReticleFlash = Math.max(0, this._killReticleFlash - dt * 3.8);
        if (this._diveWhineCd > 0) this._diveWhineCd = Math.max(0, this._diveWhineCd - dt);
        if (this._counterGlintChirpCd > 0) this._counterGlintChirpCd = Math.max(0, this._counterGlintChirpCd - dt);

        for (const s of this._splats) {
            if (s.age < 5) s.age += vfxDt;
        }
        for (const sp of this._sparks) {
            if (!sp.active) continue;
            sp.x += sp.vx * vfxDt;
            sp.y += sp.vy * vfxDt;
            sp.vy += (sp.shape === 'dust' ? 60 : sp.shape === 'shard' ? 420 : 280) * vfxDt;
            if (sp.shape === 'dust') {
                sp.vx *= Math.pow(0.22, vfxDt);
            }
            sp.rot += sp.vrot * vfxDt;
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
            if (fp.delay > 0) {
                fp.delay = Math.max(0, fp.delay - vfxDt);
                continue;
            }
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
        for (const pg of this._paperPages) {
            if (!pg.active) continue;
            pg.wobblePhase += vfxDt * 7.2;
            pg.x += (pg.vx + Math.sin(pg.wobblePhase) * 78) * vfxDt;
            pg.y += pg.vy * vfxDt;
            pg.vx *= Math.pow(0.28, vfxDt);
            pg.vy = Math.min(115, pg.vy + 185 * vfxDt);
            pg.rot += (pg.vrot + Math.cos(pg.wobblePhase) * 2.4) * vfxDt;
            pg.life -= vfxDt;
            if (pg.life <= 0) pg.active = false;
        }
        for (const wb of this._wallBangs) {
            if (!wb.active) continue;
            if (wb.delay > 0) {
                wb.delay = Math.max(0, wb.delay - dt);
                if (wb.delay === 0 && !wb.fired) {
                    wb.fired = true;
                    this._noiseBarRattle = 1.0;
                    this._shake = Math.max(this._shake, 7.5);
                    this._applyRecoil(-6, 2);
                    this._spawnImpactRing(wb.x, wb.y, '#FCA5A5', 74, 3.4);
                    this._spawnSparks(wb.x, wb.y, '#FEF08A', 8, 'star');
                }
                continue;
            }
            wb.life -= dt;
            if (wb.life <= 0) wb.active = false;
        }

        // Gentle atmospheric title-stage camera sway & lazy mosquitoes orbiting across the moonlight beam!
        if (this._phase === 'title') {
            this._camX = 690 + Math.sin(this._time * 0.32) * 44;
            this._camY = 456 + Math.cos(this._time * 0.25) * 10;
            for (let idx = 0; idx < this._model.mosquitoes.length; idx++) {
                const m = this._model.mosquitoes[idx];
                if (!m.alive) continue;
                m.wingPhase += dt * 32;
                const ph = this._time * (0.52 + idx * 0.11) + idx * 1.7;
                const nx = 685 + Math.sin(ph) * (150 + (idx % 3) * 42) + Math.cos(ph * 0.6) * 40;
                const ny = 325 + Math.sin(ph * 2.0 + idx) * (76 + (idx % 2) * 28);
                m.vx = (nx - m.x) / dt;
                m.vy = (ny - m.y) / dt;
                m.x = nx;
                m.y = ny;
                m.state = 'dart';
                this._bugAltitude.set(m.id, 1.0);
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
            return;
        }

        if (this._phase !== 'play') {
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
            return;
        }

        // Dramatic slow-mo victory beat so final-kill splat, rising soul & SWEET DREAMS! play out cleanly!
        if (this._victoryDelay > 0) {
            this._victoryDelay = Math.max(0, this._victoryDelay - dt);
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
            if (this._victoryDelay === 0) {
                this._setPhase('result');
            }
            return;
        }

        // Anti-drift precision camera panning: wide 0.42 deadzone + quadratic ramp + 0.35x Focus damping!
        const overHud = this._ui.hoverId !== null;
        const normX = (this._reticleX / W - 0.5) * 2;
        const normY = (this._reticleY / H - 0.5) * 2;
        const edgeRamp = (norm: number): number => {
            const abs = Math.abs(norm);
            if (abs <= 0.42) return 0;
            const t = Math.min(1, (abs - 0.42) / 0.58);
            return Math.sign(norm) * t * t;
        };
        const focusPanDamp = this._model.focusing ? 0.35 : 1.0;
        const allowEdgePan = this._pointerInside && !overHud;
        const keyX = (this._keys.right ? 1 : 0) - (this._keys.left ? 1 : 0);
        const keyY = (this._keys.down ? 1 : 0) - (this._keys.up ? 1 : 0);
        const desiredVx = keyX * 560 + (allowEdgePan ? edgeRamp(normX) * 380 * focusPanDamp : 0);
        const desiredVy = keyY * 380 + (allowEdgePan ? edgeRamp(normY) * 250 * focusPanDamp : 0);
        const camSmooth = Math.min(1, dt * 12);
        this._camVx += (desiredVx - this._camVx) * camSmooth;
        this._camVy += (desiredVy - this._camVy) * camSmooth;
        const minCamX = W * 0.5;
        const maxCamX = MOSQ_WORLD_W - W * 0.5;
        const minCamY = H * 0.5;
        const maxCamY = MOSQ_WORLD_H - H * 0.5;
        if (this._chargeHolding && this._phase === 'play') {
            this._chargeSec = Math.min(0.6, this._chargeSec + dt);
        }
        if (this._camSnapTargetX !== null && this._phase === 'play') {
            const diff = this._camSnapTargetX - this._camX;
            if (Math.abs(diff) < 8) {
                this._camX = this._camSnapTargetX;
                this._camSnapTargetX = null;
            } else {
                this._camX += diff * Math.min(1, dt * 11);
            }
        }
        const nextCamX = this._camX + this._camVx * dt;
        const nextCamY = this._camY + this._camVy * dt;
        if (nextCamX <= minCamX || nextCamX >= maxCamX) this._camVx = 0;
        if (nextCamY <= minCamY || nextCamY >= maxCamY) this._camVy = 0;
        this._camX = Math.max(minCamX, Math.min(maxCamX, nextCamX));
        this._camY = Math.max(minCamY, Math.min(maxCamY, nextCamY));

        const aimWorld = this._screenToWorld(this._reticleX, this._reticleY);
        const aimWorldX = aimWorld.x;
        const aimWorldY = aimWorld.y;

        // Snapshot live mosquito positions into 4 pooled Maps (zero 60Hz GC!) for 55ms coyote hit-frame forgiveness
        const cSlot = this._coyoteCursor;
        const coyoteSnap = this._coyoteHistory[cSlot];
        const ptPool = this._coyotePointPools[cSlot];
        coyoteSnap.clear();
        let ptIdx = 0;
        for (let i = 0; i < this._model.mosquitoes.length; i++) {
            const m = this._model.mosquitoes[i];
            if (!m.alive) continue;
            let pt = ptPool[ptIdx];
            if (!pt) {
                pt = { x: m.x, y: m.y };
                ptPool[ptIdx] = pt;
            } else {
                pt.x = m.x;
                pt.y = m.y;
            }
            coyoteSnap.set(m.id, pt);
            ptIdx++;
        }
        this._coyoteCursor = (cSlot + 1) & 3;
        if (this._coyoteCount < 4) this._coyoteCount++;

        // Cactus-stun blocked-click shake + band-aid flash!
        if (this._slapBuffer > 0 && this._model.handStunTimer > 0) {
            this._slapBuffer = 0;
            this._cactusBlockedFlash = 1.0;
            this._shake = Math.max(this._shake, 4.5);
            this._uiSfx.playReject();
            this._spawnFloatingPop(aimWorldX, aimWorldY - 22, 'OUCH!', LED_RED, 20);
        }

        if (this._slapBuffer > 0 && this._slapCooldown <= 0 && this._model.handStunTimer <= 0) {
            this._slapBuffer = 0;
            const w = SLAP_WEAPONS[this._model.weapon];
            this._slapCooldown = this._model.getEffectiveCooldown(this._model.weapon);
            this._slapAnim = 1.0;
            this._slapImpactX = this._reticleX;
            this._slapImpactY = this._reticleY;

            // Capture directional swipe vector for fast-swing slash arcs & directional recoil!
            const swipeSpd = Math.hypot(this._reticleVx, this._reticleVy);
            if (swipeSpd > 80) {
                this._lastSwipeDirX = this._reticleVx / swipeSpd;
                this._lastSwipeDirY = this._reticleVy / swipeSpd;
            } else {
                this._lastSwipeDirX = this._model.weapon === 'hands' ? 0 : -0.82;
                this._lastSwipeDirY = this._model.weapon === 'hands' ? -1 : -0.57;
            }
            this._slapSmear = Math.max(0.55, Math.min(1, swipeSpd / 850));

            const chargeRatio = this._pendingChargeRatio;
            this._pendingChargeRatio = 0;
            // 55ms coyote hit-frame forgiveness using unified effective radius (including Gear Shop + Charge!)
            const slapAim = this._applyCoyoteHitForgiveness(aimWorldX, aimWorldY, chargeRatio);
            const res = this._model.performSlap(slapAim.x, slapAim.y, chargeRatio);
            if (res.cooldownRefund > 0) {
                this._slapCooldown *= Math.max(0.15, 1 - res.cooldownRefund);
            }
            const killedQueen = res.kills.some((k) => k.kind === 'queen');
            const isDramatic = res.counterKill || res.counterParry || killedQueen;
            this._lastSlapHit = res.hits.length > 0;
            this._lastSlapCounter = res.counterKill || res.counterParry || res.chargedPower;

            if (res.chargedPower && !res.prickedCactus) {
                this._sfx.playChargedThunder(this._model.weapon);
            }
            if (res.silentKill && !res.counterKill && res.chainArcs.length === 0) {
                this._sfx.playSilentThwip(res.comboAfter);
            } else if (res.hits.length === 0 && res.shockedCampers > 0 && !res.prickedCactus) {
                this._sfx.playWallThud();
            } else if (!res.prickedCactus) {
                this._sfx.playSlap(
                    this._model.weapon,
                    res.hits.length > 0,
                    res.comboAfter,
                    res.counterKill || res.counterParry,
                    res.chainArcs.length,
                    res.kills.length > 0
                );
            }
            if (res.bloatedPopped) {
                this._sfx.playBloatedPop();
            }
            if (res.propHit) {
                this._sfx.playGlassClatter(res.propShattered);
            }

            // Weighted spring-damped directional camera recoil (1.45x boost on Charged Thunder-Clap!)
            const baseRecoilMag = isDramatic
                ? 14
                : this._model.weapon === 'book'
                  ? 10
                  : this._model.weapon === 'zapper'
                    ? 6
                    : 3;
            const recoilMag = baseRecoilMag * (res.chargedPower && !res.prickedCactus ? 1.45 : 1.0);
            const rDirX = Math.abs(this._lastSwipeDirX) + Math.abs(this._lastSwipeDirY) > 0.1 ? this._lastSwipeDirX : 0;
            const rDirY = Math.abs(this._lastSwipeDirX) + Math.abs(this._lastSwipeDirY) > 0.1 ? this._lastSwipeDirY : 1;
            this._applyRecoil(rDirX * recoilMag, rDirY * recoilMag);

            if (res.noiseScatter) {
                this._sfx.playNeighborThump();
                this._spawnNeighborWallBangs();
            }
            this._shake = res.chargedPower && !res.prickedCactus
                ? 14
                : isDramatic
                  ? 12
                  : res.bloatedPopped
                    ? 11
                    : res.kills.length > 0
                      ? 9
                      : res.noiseScatter || res.propShattered
                        ? 9.5
                        : res.hits.length === 0 && res.shockedCampers > 0
                          ? 8.5
                          : res.prickedCactus
                            ? 8
                            : this._model.weapon === 'book'
                              ? 7
                              : 3;

            // Visceral Charged Thunder-Clap Feedback: 105ms hitstop + radial thunder-ring + comic "⚡惊雷拍!" starburst!
            if (res.chargedPower && !res.prickedCactus) {
                const effR = this._model.getEffectiveSlapRadius(this._model.weapon, chargeRatio);
                this._hitStop = Math.max(this._hitStop, 0.105);
                this._goldEdgeFlash = Math.max(this._goldEdgeFlash, 0.048);
                this._zoom = Math.max(this._zoom, 1.085);
                this._zoomPivotX = slapAim.x;
                this._zoomPivotY = slapAim.y;
                this._zoomPivotHold = Math.max(this._zoomPivotHold, 0.36);
                this._spawnImpactRing(slapAim.x, slapAim.y, '#FACC15', Math.round(effR * 1.75), 5.0);
                this._spawnImpactRing(slapAim.x, slapAim.y, '#FEF9C3', Math.round(effR * 1.15), 3.2);
                this._spawnComicBurst(slapAim.x, slapAim.y);
                this._spawnSparks(slapAim.x, slapAim.y, '#FDE047', 16, 'star');
                this._spawnSparks(slapAim.x, slapAim.y, this._model.weapon === 'zapper' ? '#38BDF8' : '#FB923C', 14, 'streak');
                this._spawnFloatingPop(slapAim.x, slapAim.y - 42, '⚡惊雷拍!', '#FDE047', 30);
            }

            // Interactive Slapstick Room Prop hit/shatter burst feedback!
            if (res.propHit) {
                const hitProp = this._model.props.find((p) => p.id === res.propHit);
                if (hitProp) {
                    if (res.propShattered) {
                        this._spawnImpactRing(hitProp.x, hitProp.y, '#38BDF8', 240, 3.6);
                        this._spawnSparks(hitProp.x, hitProp.y, '#E0F2FE', 18, 'shard');
                        this._spawnSparks(hitProp.x, hitProp.y, '#60A5FA', 12, 'shard');
                        this._spawnFloatingPop(hitProp.x, hitProp.y - 36, '糟糕! 碎了!', '#FCA5A5', 26);
                        this._spawnFloatingPop(hitProp.x, hitProp.y - 62, '+2🪙 · 噪音+14%', '#FDE047', 17, 0.08);
                    } else if (hitProp.id === 'bookshelf') {
                        this._spawnImpactRing(hitProp.x, hitProp.y, '#FDE68A', 240, 2.8);
                        this._spawnPaperPages(hitProp.x, hitProp.y, 7);
                        this._spawnSparks(hitProp.x, hitProp.y, '#E7E5E4', 8, 'dust');
                        this._spawnFloatingPop(hitProp.x, hitProp.y - 34, '哐当! +2🪙', '#FDE047', 22);
                    } else {
                        this._spawnImpactRing(hitProp.x, hitProp.y, '#F59E0B', 240, 2.8);
                        this._spawnSparks(hitProp.x, hitProp.y, '#D97706', 12, 'streak');
                        this._spawnSparks(hitProp.x, hitProp.y, '#FEF3C7', 6, 'dust');
                        this._spawnFloatingPop(hitProp.x, hitProp.y - 34, '叮当! +2🪙', '#FDE047', 22);
                    }
                }
            }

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
            this._spawnImpactRing(slapAim.x, slapAim.y, ringCol, Math.min(64, w.radius * 0.65), 2.4);
            if (this._model.feverTimer > 0) {
                for (let fi = 0; fi < 6; fi++) {
                    const fa = (fi * Math.PI * 2) / 6 + Math.random() * 0.4;
                    const fSpd = 46 + Math.random() * 64;
                    this._spawnFeverTrailDot(
                        this._slapImpactX + Math.cos(fa) * 16,
                        this._slapImpactY + Math.sin(fa) * 16,
                        Math.cos(fa) * fSpd,
                        Math.sin(fa) * fSpd - 12,
                        fi % 2 === 0 ? 4.4 : 3.2,
                        0.32 + Math.random() * 0.14,
                        fi % 2 === 0,
                        'reticle'
                    );
                }
            }

            // Book heavy-slugger true-radius wall shockwave (230–333px) + fluttering paper pages!
            if (this._model.weapon === 'book' && !res.prickedCactus) {
                const bookShockR = w.radius * (2.35 + 0.35 * this._model.getPerkStacks('heavy_tome'));
                this._spawnImpactRing(slapAim.x, slapAim.y, '#FDE68A', Math.round(bookShockR * 0.62), 3.8);
                this._spawnImpactRing(slapAim.x, slapAim.y, '#E7E5E4', Math.round(bookShockR), 2.6);
                this._spawnSparks(slapAim.x, slapAim.y, '#E7E5E4', 10, 'dust');
                this._spawnPaperPages(slapAim.x, slapAim.y, res.kills.length > 0 ? 8 : 5);
            }

            // Staggered chain lightning bolts + exact 35ms staggered "ZAP!" pops on chain victims!
            for (let ci = 0; ci < res.chainArcs.length; ci++) {
                const arc = res.chainArcs[ci];
                this._spawnChainBolt(arc.x1, arc.y1, arc.x2, arc.y2, ci * 0.035);
                this._spawnFloatingPop(arc.x2, arc.y2 - 22, 'ZAP!', '#38BDF8', 21, ci * 0.035);
            }

            // Wall-shocked camper "DIZZY!" micro-pops + tiny golden stun stars!
            for (const scBug of res.shockedTargets) {
                this._spawnFloatingPop(scBug.x, scBug.y - 24, 'DIZZY!', '#FDE047', 20);
                this._spawnSparks(scBug.x, scBug.y, '#FDE047', 6, 'star');
            }

            if (res.prickedCactus) {
                this._cactusWobble = 1.0;
                this._spawnCactusSpines(693, 546, 14);
                this._spawnSparks(CACTUS_WORLD_X, CACTUS_WORLD_Y, '#4ADE80', 12, 'streak');
                this._spawnFloatingPop(693, 472, 'OUCH!', '#4ADE80', 26);
                this._sfx.playCactusBoing();
            } else if (res.kills.length > 0) {
                const anchor = res.kills[0];
                const isFinalKill = this._model.getAliveCount() === 0 && this._model.reinforcementsPending === 0;
                this._hitStop = isDramatic ? MOSQ_HITSTOP_COUNTER_SEC : MOSQ_HITSTOP_KILL_SEC;
                this._zoom = isDramatic ? 1.1 : isFinalKill ? 1.09 : 1.055;
                if (isDramatic || isFinalKill) {
                    this._zoomPivotX = anchor.x;
                    this._zoomPivotY = anchor.y;
                    this._zoomPivotHold = isFinalKill ? 0.8 : 0.46;
                }
                if (isDramatic) {
                    this._slowMoTail = 0.34;
                    this._goldEdgeFlash = 0.048;
                }
                this._killReticleFlash = 1.0;
                const sparkCol = res.counterKill ? '#FDE047' : this._model.weapon === 'zapper' ? '#38BDF8' : '#EF4444';
                for (const k of res.kills) {
                    const wasBloated = res.bloatedTargets.includes(k);
                    this._splats.push({
                        x: k.x,
                        y: k.y,
                        seed: k.id * 17.3,
                        age: 0,
                        isQueen: k.kind === 'queen',
                        weapon: this._model.weapon,
                        bloated: wasBloated,
                    });
                    this._spawnGhostSoul(k.x, k.y, k.kind === 'queen');
                    this._spawnSparks(k.x, k.y, wasBloated ? '#DC2626' : sparkCol, wasBloated ? 24 : res.counterKill || k.kind === 'queen' ? 18 : 14, 'streak');
                    this._spawnSparks(k.x, k.y, res.counterKill ? '#FFFFFF' : '#FEF08A', res.counterKill || k.kind === 'queen' || wasBloated ? 8 : 5, 'star');
                    if (wasBloated) {
                        this._spawnImpactRing(k.x, k.y, '#EF4444', 175, 4.4);
                        this._spawnImpactRing(k.x, k.y, '#FCA5A5', 110, 2.8);
                        this._spawnFloatingPop(k.x, k.y - 46, '血包爆裂! -10%痒', '#4ADE80', 24);
                        this._spawnFloatingPop(k.x + 26, k.y - 72, '+6🪙', '#FDE047', 20, 0.08);
                    }
                }
                // Punchy tilted on-target comic pop sticker!
                const impactLabel = res.counterKill
                    ? 'POW!!'
                    : res.silentKill
                      ? 'SHH!'
                      : this._model.weapon === 'zapper'
                        ? 'BZZT!'
                        : this._model.weapon === 'book'
                          ? 'WHACK!'
                          : 'PA!';
                const impactCol = res.counterKill
                    ? '#FDE047'
                    : res.silentKill
                      ? '#4ADE80'
                      : this._model.weapon === 'zapper'
                        ? '#38BDF8'
                        : this._model.weapon === 'book'
                          ? '#FBBF24'
                          : PAPER_CREAM;
                this._spawnFloatingPop(anchor.x, anchor.y - 18, impactLabel, impactCol, res.counterKill ? 30 : 25);

                if (res.counterKill) {
                    const relief =
                        8 + 6 * this._model.getPerkStacks('zen_focus') + (this._model.hasMutator('blood_moon') ? 4 : 0);
                    this._spawnComicBurst(anchor.x, anchor.y);
                    this._spawnFloatingPop(anchor.x + 26, anchor.y - 44, `-${relief}%`, '#4ADE80', 26);
                } else if (res.silentKill && this._model.getPerkStacks('silent_palm') > 0) {
                    this._spawnFloatingPop(anchor.x + 22, anchor.y - 42, `-${5 * this._model.getPerkStacks('silent_palm')}%`, '#86EFAC', 22);
                }
                for (const h of res.hits) {
                    if (!res.kills.includes(h)) {
                        this._spawnSparks(h.x, h.y, h.kind === 'queen' ? '#FB7185' : '#CBD5E1', 9, 'shard');
                    }
                }
            } else if (res.hits.length > 0) {
                const anchor = res.hits[0];
                if (res.counterParry) {
                    const parryRelief = 4 + 2 * this._model.getPerkStacks('zen_focus');
                    this._hitStop = MOSQ_HITSTOP_COUNTER_SEC;
                    this._slowMoTail = 0.34;
                    this._goldEdgeFlash = 0.048;
                    this._zoom = 1.09;
                    this._zoomPivotX = anchor.x;
                    this._zoomPivotY = anchor.y;
                    this._zoomPivotHold = 0.46;
                    this._spawnComicBurst(anchor.x, anchor.y);
                    this._spawnFloatingPop(anchor.x, anchor.y - 22, 'PARRY!!', '#FDE047', 30);
                    this._spawnFloatingPop(anchor.x + 28, anchor.y - 48, `-${parryRelief}%`, '#4ADE80', 22);
                    for (const h of res.hits) {
                        this._spawnSparks(h.x, h.y, '#FDE047', 12, 'star');
                        this._spawnSparks(h.x, h.y, h.kind === 'queen' ? '#FB7185' : '#CBD5E1', 8, 'shard');
                    }
                } else {
                    // Non-lethal Armor/Queen crack: crisp 0.04s micro-hitstop + chitin shards + "CRACK!" pop
                    this._hitStop = Math.max(this._hitStop, 0.04);
                    this._spawnFloatingPop(anchor.x, anchor.y - 20, 'CRACK!', '#FEF08A', 24);
                    const hitCol = this._model.weapon === 'zapper' ? '#38BDF8' : '#FEF08A';
                    for (const h of res.hits) {
                        this._spawnSparks(h.x, h.y, hitCol, 8, 'streak');
                        this._spawnSparks(h.x, h.y, h.kind === 'queen' ? '#FB7185' : '#CBD5E1', 10, 'shard');
                    }
                }
            } else {
                this._spawnSparks(slapAim.x, slapAim.y, '#FEF08A', 6, 'streak');
                // Near-miss graze feedback using unified effective slap radius!
                const effR = this._model.getEffectiveSlapRadius(this._model.weapon, chargeRatio);
                let grazeBug: MosquitoEntity | null = null;
                let bestGap = Infinity;
                for (const m of this._model.mosquitoes) {
                    if (!m.alive || res.shockedTargets.includes(m)) continue;
                    const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : m.bloated ? 10 : 0;
                    const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
                    const reach = (effR + sizeBonus) * stateMult;
                    const dist = Math.hypot(m.x - slapAim.x, m.y - slapAim.y);
                    if (dist > reach && dist <= reach + 52 && dist - reach < bestGap) {
                        bestGap = dist - reach;
                        grazeBug = m;
                    }
                }
                if (grazeBug) {
                    const gx = (slapAim.x + grazeBug.x) * 0.5;
                    const gy = (slapAim.y + grazeBug.y) * 0.5;
                    this._spawnSparks(slapAim.x, slapAim.y, '#E2E8F0', 7, 'dust');
                    this._spawnFloatingPop(gx, gy - 14, 'CLOSE!', '#FDE68A', 17);
                }
            }

            // Clap Fever activation fanfare + golden radial burst + Fever extension callout!
            if (res.feverTriggered) {
                const fAnchor = res.kills[0] ?? slapAim;
                this._sfx.playFeverFanfare();
                this._goldEdgeFlash = Math.max(this._goldEdgeFlash, 0.048);
                this._spawnImpactRing(fAnchor.x, fAnchor.y, '#FDE047', 210, 4.2);
                this._spawnImpactRing(fAnchor.x, fAnchor.y, '#FB923C', 142, 2.8);
                this._spawnSparks(fAnchor.x, fAnchor.y, '#FDE047', 16, 'star');
                this._spawnSparks(fAnchor.x, fAnchor.y, '#FB923C', 12, 'streak');
                this._spawnFloatingPop(fAnchor.x, fAnchor.y - 54, 'FEVER!! ×2🪙', '#FDE047', 28);
            } else if (res.feverExtended) {
                const fAnchor = res.kills[0] ?? slapAim;
                this._spawnFloatingPop(fAnchor.x - 24, fAnchor.y - 52, '+0.7s 狂热!', '#FDE047', 19);
            }

            if (res.feverTriggered && !res.counterKill && !killedQueen) {
                this._showHeadline('FEVER!!', '#FDE047', 1.05);
            } else if (res.headline) {
                const hlCol =
                    res.counterKill || res.counterParry || res.chainArcs.length > 0
                        ? '#FBBF24'
                        : res.silentKill
                          ? '#86EFAC'
                          : res.prickedCactus
                            ? '#4ADE80'
                            : res.noiseScatter && res.kills.length === 0
                              ? '#FCA5A5'
                              : PAPER_CREAM;
                this._showHeadline(this._compactHeadline(res.headline), hlCol, 0.92);
            }
        }

        const wantsFocus = this._keys.shift || this._rightMouseDown || this._focusUiToggle;
        // Pass camera view center (NOT cursor!) so stereo buzz, radar & dive trajectories match camera!
        const simDt = dt * slowTailScale;
        const step = this._model.step(simDt, this._camX, this._camY, wantsFocus);

        // Smooth wall-cast shadow altitude per mosquito (converges cleanly to 0 as a bug lands on the wall!)
        for (let i = 0; i < this._model.mosquitoes.length; i++) {
            const m = this._model.mosquitoes[i];
            if (!m.alive) {
                this._bugAltitude.delete(m.id);
                continue;
            }
            let targetAlt: number;
            if (m.state === 'perch') {
                targetAlt = 0;
            } else if (m.state === 'dive') {
                targetAlt = 1.0 + m.diveProgress * 0.95;
            } else if (m.state === 'stunned') {
                targetAlt = 0.62;
            } else {
                const dTarget = Math.hypot(m.targetX - m.x, m.targetY - m.y);
                targetAlt = dTarget < 115 ? 0.28 + 0.72 * (dTarget / 115) : 1.0;
            }
            const curAlt = this._bugAltitude.get(m.id) ?? targetAlt;
            const rate = targetAlt < curAlt ? 7.8 : 5.4;
            this._bugAltitude.set(m.id, curAlt + (targetAlt - curAlt) * Math.min(1, dt * rate));
        }
        if (this._model.focusLockout) {
            this._focusUiToggle = false;
        }
        if (this._model.focusing !== this._wasFocusing) {
            this._sfx.playFocusWhoosh(this._model.focusing);
            this._wasFocusing = this._model.focusing;
            this._focusHeartbeatTimer = 0.24;
        }
        if (this._model.focusing) {
            this._focusHeartbeatTimer -= dt;
            if (this._focusHeartbeatTimer <= 0) {
                this._sfx.playFocusHeartbeat();
                this._focusHeartbeatTimer = 0.72;
            }
        }
        if (this._model.feverTimer <= 0) {
            this._feverMaxDuration = FEVER_DURATION_SEC;
        }
        this._nearestDist = step.nearestDist;
        this._nearestDx = step.nearestDx;
        const buzzIsQueen = step.maxDiveProgress > 0.05 ? step.divingIsQueen : step.nearestIsQueen;
        this._sfx.updateBuzz(
            true,
            step.nearestDist,
            step.nearestDx,
            this._time,
            this._model.focusing,
            step.maxDiveProgress,
            step.divingDx,
            buzzIsQueen,
            step.nearestSputtering
        );
        this._sfx.updateFanHum(this._model.fanOn, this._model.focusing);

        // Rising dive-whine telegraph + razor Counter-Slap eye-glint chirp synced to COUNTER_WINDOW_PROGRESS!
        for (const m of this._model.mosquitoes) {
            if (!m.alive || m.state !== 'dive') {
                this._diveWhinedIds.delete(m.id);
                this._counterGlintChirpIds.delete(m.id);
            } else {
                if (m.diveProgress >= 0.24 && !this._diveWhinedIds.has(m.id)) {
                    this._diveWhinedIds.add(m.id);
                    if (this._diveWhineCd <= 0) {
                        this._sfx.playDiveWhine(m.x - this._camX, m.kind === 'queen');
                        this._diveWhineCd = 0.35;
                    }
                }
                if (m.diveProgress >= COUNTER_WINDOW_PROGRESS && !this._counterGlintChirpIds.has(m.id)) {
                    this._counterGlintChirpIds.add(m.id);
                    if (this._counterGlintChirpCd <= 0) {
                        this._sfx.playCounterGlintChirp(m.x - this._camX);
                        this._counterGlintChirpCd = 0.28;
                    }
                } else if (m.diveProgress < COUNTER_WINDOW_PROGRESS) {
                    this._counterGlintChirpIds.delete(m.id);
                }
            }
        }

        // Queen Boss Phase 2 Blood Frenzy trigger!
        if (step.queenFrenzyTriggered && step.queenFrenzyPos) {
            const qp = step.queenFrenzyPos;
            this._hitStop = Math.max(this._hitStop, 0.06);
            this._shake = 13;
            this._applyRecoil(0, 12);
            this._zoom = 1.08;
            this._zoomPivotX = qp.x;
            this._zoomPivotY = qp.y;
            this._zoomPivotHold = 0.45;
            this._spawnImpactRing(qp.x, qp.y, '#F43F5E', 142, 4.5);
            this._spawnImpactRing(qp.x, qp.y, '#FDA4AF', 94, 2.8);
            this._spawnSparks(qp.x, qp.y, '#F43F5E', 22, 'streak');
            this._spawnSparks(qp.x, qp.y, '#FDE047', 8, 'star');
            this._sfx.playQueenFrenzyShriek();
            this._showHeadline('BLOOD FRENZY!!', '#FB7185', 1.1);
        }
        // Queen Boss Phase 2 V-Formation Staggered Dive Raid Telegraph!
        if (step.queenRaidTriggered && step.queenRaidPos) {
            const rp = step.queenRaidPos;
            this._shake = Math.max(this._shake, 8);
            this._spawnImpactRing(rp.x, rp.y, '#FB7185', 130, 3.8);
            this._spawnImpactRing(rp.x - 76, rp.y - 54, '#FDE047', 58, 2.4);
            this._spawnImpactRing(rp.x + 76, rp.y - 54, '#FDE047', 58, 2.4);
            this._sfx.playQueenSummonChirp(rp.x - this._camX);
            this._showHeadline('女王突袭!', '#FB7185', 1.2);
        }
        // Queen Boss Gnat Summon rings + sparks + chirp!
        if (step.summonedGnats.length > 0) {
            for (const sg of step.summonedGnats) {
                this._spawnImpactRing(sg.x, sg.y, '#FB7185', 46, 2.4);
                this._spawnSparks(sg.x, sg.y, '#FDA4AF', 10, 'streak');
            }
            this._sfx.playQueenSummonChirp(step.summonedGnats[0].qx - this._camX);
        }

        if (step.coilNovaBurst) {
            this._shake = 10;
            this._sfx.playCoilNova();
            this._spawnImpactRing(this._model.coil.x, this._model.coil.y, '#4ADE80', 320, 4.4);
            this._spawnImpactRing(this._model.coil.x, this._model.coil.y, '#BBF7D0', 195, 2.8);
            this._spawnSparks(this._model.coil.x, this._model.coil.y, '#4ADE80', 18, 'star');
            this._spawnSparks(this._model.coil.x, this._model.coil.y, '#DCFCE7', 12, 'dust');
            let novaPops = 0;
            for (const mq of this._model.mosquitoes) {
                if (!mq.alive || novaPops >= 4) continue;
                this._spawnFloatingPop(mq.x, mq.y - 24, 'DIZZY!', '#86EFAC', 19, novaPops * 0.04);
                novaPops++;
            }
            this._showHeadline('COIL NOVA!', '#4ADE80', 0.95);
        }
        if (step.reinforcementsSpawned > 0) {
            this._shake = 8;
            this._sfx.playReinforcementSwarm();
            this._showHeadline(`+${step.reinforcementsSpawned} SWARM!`, LED_RED, 0.95);
        }
        if (step.bitten) {
            this._biteFlash = 1.0;
            this._itchCardRattle = 1.0;
            this._shake = step.gutsTriggered ? 11 : 8;
            if (step.gutsTriggered) {
                this._hitStop = Math.max(this._hitStop, 0.06);
                this._goldEdgeFlash = Math.max(this._goldEdgeFlash, 0.048);
                this._sfx.playGutsSave();
                this._showHeadline('LAST STAND!', '#FCA5A5', 1.0);
            } else {
                this._sfx.playBite();
            }
        }
        if (step.won) {
            this._wonNight = true;
            this._victoryDelay = 0.68;
            if (!this._headlineText || this._headlineTimer < 0.45) {
                this._showHeadline('SWEET DREAMS!', '#4ADE80', 0.92);
            } else {
                this._headlineTimer = Math.max(this._headlineTimer, 0.92);
                this._headlineMaxTimer = Math.max(this._headlineMaxTimer, this._headlineTimer);
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
            this._sfx.playVictory();
            this._syncBgmState();
        } else if (step.lost) {
            this._wonNight = false;
            this._setPhase('result');
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            this._sfx.updateFanHum(false, false);
        }
    }

    /** Subtle 55ms coyote hit-frame forgiveness using unified effective slap radius! */
    private _applyCoyoteHitForgiveness(wx: number, wy: number, chargeRatio = 0): { x: number; y: number } {
        if (this._model.weapon === 'hands' && isPointOnCactus(wx, wy)) {
            return { x: wx, y: wy };
        }
        const effRadius = this._model.getEffectiveSlapRadius(this._model.weapon, chargeRatio);

        // If already hitting a live mosquito directly, keep exact click point!
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : m.bloated ? 10 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            const reach = (effRadius + sizeBonus) * stateMult;
            if (Math.hypot(m.x - wx, m.y - wy) <= reach) {
                return { x: wx, y: wy };
            }
        }

        // Otherwise check if a live mosquito was inside slap radius within the last ~55ms (3 prior frames)
        let bestTarget: MosquitoEntity | null = null;
        let bestDist = Infinity;
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : m.bloated ? 10 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            const reach = (effRadius + sizeBonus) * stateMult;
            const curDist = Math.hypot(m.x - wx, m.y - wy);
            if (curDist > reach + 24) continue;

            let wasInRange = false;
            for (let i = 0; i < this._coyoteCount; i++) {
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
        if (this._model.weapon === 'hands' && isPointOnCactus(nx, ny)) {
            return { x: wx, y: wy };
        }
        return { x: nx, y: ny };
    }

    private _applyRecoil(dx: number, dy: number): void {
        this._recoilX = Math.max(-22, Math.min(22, this._recoilX + dx));
        this._recoilY = Math.max(-22, Math.min(22, this._recoilY + dy));
        this._recoilVx += dx * 8.5;
        this._recoilVy += dy * 8.5;
    }

    private _spawnImpactRing(wx: number, wy: number, color: string, maxR: number, lineW = 2.4): void {
        const r = this._impactRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._impactRings.length;
        r.active = true;
        r.x = wx;
        r.y = wy;
        r.r = 8;
        r.maxR = Math.min(380, maxR);
        r.color = color;
        r.lineW = lineW;
        r.maxLife = maxR > 200 ? 0.36 : maxR > 90 ? 0.28 : 0.19;
        r.life = r.maxLife;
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

    private _spawnFloatingPop(wx: number, wy: number, text: string, color: string, size = 24, delay = 0): void {
        const fp = this._floatingPops[this._popCursor];
        this._popCursor = (this._popCursor + 1) % this._floatingPops.length;
        fp.active = true;
        fp.x = wx;
        fp.y = wy;
        fp.vy = -86;
        fp.text = text;
        fp.color = color;
        fp.size = size;
        // Punchy ±8° comic sticker tilt
        fp.rot = ((Math.random() * 2 - 1) * 8 * Math.PI) / 180;
        fp.delay = Math.max(0, delay);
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

    private _spawnPaperPages(wx: number, wy: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const pg = this._paperPages[this._pageCursor];
            this._pageCursor = (this._pageCursor + 1) % this._paperPages.length;
            const a = -Math.PI + Math.random() * Math.PI * 2;
            const spd = 80 + Math.random() * 140;
            pg.active = true;
            pg.x = wx + (Math.random() - 0.5) * 36;
            pg.y = wy + (Math.random() - 0.5) * 24;
            pg.vx = Math.cos(a) * spd;
            pg.vy = -55 - Math.random() * 85;
            pg.rot = (Math.random() - 0.5) * 1.4;
            pg.vrot = (Math.random() - 0.5) * 6;
            pg.wobblePhase = Math.random() * 6.28;
            pg.maxLife = 0.85 + Math.random() * 0.45;
            pg.life = pg.maxLife;
        }
    }

    private _spawnNeighborWallBangs(): void {
        // Place staggered slapstick bursts on the room divider wall (x=1040), clamped onscreen if looking far away!
        const minVisX = this._camX - W * 0.42;
        const maxVisX = this._camX + W * 0.42;
        const wallX = Math.max(minVisX, Math.min(maxVisX, 1040));
        const baseY = Math.max(170, Math.min(MOSQ_WORLD_H - 220, this._camY));
        const specs: Array<{ dy: number; delay: number; label: string; rot: number }> = [
            { dy: -44, delay: 0.06, label: 'BANG!', rot: -0.11 },
            { dy: 42, delay: 0.23, label: 'BANG!!', rot: 0.1 },
        ];
        for (const sp of specs) {
            const wb = this._wallBangs[this._wallBangCursor];
            this._wallBangCursor = (this._wallBangCursor + 1) % this._wallBangs.length;
            wb.active = true;
            wb.x = wallX;
            wb.y = baseY + sp.dy;
            wb.delay = sp.delay;
            wb.fired = false;
            wb.maxLife = 0.54;
            wb.life = 0.54;
            wb.label = sp.label;
            wb.rot = sp.rot;
        }
    }

    private _spawnFeverTrailDot(
        x: number,
        y: number,
        vx: number,
        vy: number,
        size: number,
        maxLife: number,
        isStar: boolean,
        layer: 'hand' | 'reticle'
    ): void {
        const fd = this._feverTrailDots[this._feverTrailCursor];
        this._feverTrailCursor = (this._feverTrailCursor + 1) % this._feverTrailDots.length;
        fd.active = true;
        fd.x = x;
        fd.y = y;
        fd.vx = vx;
        fd.vy = vy;
        fd.size = size;
        fd.maxLife = maxLife;
        fd.life = maxLife;
        fd.isStar = isStar;
        fd.rot = Math.random() * Math.PI;
        fd.vrot = (Math.random() - 0.5) * 5.2;
        fd.layer = layer;
    }

    private _seedFeverShowcaseTrail(): void {
        for (let i = 0; i < 7; i++) {
            const u = (i + 1) / 7;
            this._spawnFeverTrailDot(
                this._reticleX - u * 86 + Math.sin(u * 4.5) * 10,
                this._reticleY + u * 26 - Math.cos(u * 3.2) * 8,
                -18,
                -10,
                4.2 - u * 1.4,
                0.38,
                i % 2 === 0,
                'reticle'
            );
        }
    }

    private _spawnSparks(
        sx: number,
        sy: number,
        color: string,
        count: number,
        shape: 'streak' | 'star' | 'shard' | 'dust' = 'streak'
    ): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd =
                shape === 'dust'
                    ? 60 + Math.random() * 145
                    : shape === 'shard'
                      ? 120 + Math.random() * 220
                      : 110 + Math.random() * 270;
            p.active = true;
            p.x = sx;
            p.y = sy;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - (shape === 'dust' ? 25 : 70);
            p.color = color;
            p.shape = shape;
            p.rot = a;
            p.vrot = (Math.random() - 0.5) * 16;
            p.size = shape === 'dust' ? 5 + Math.random() * 6 : shape === 'star' ? 6 + Math.random() * 5 : 4 + Math.random() * 5;
            p.maxLife = shape === 'dust' ? 0.34 + Math.random() * 0.25 : 0.24 + Math.random() * 0.24;
            p.life = p.maxLife;
        }
    }

    // ==================== Atmospheric Midnight Cel-Shaded World + Commercial Brass UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        const cx = this._prevCamX + (this._camX - this._prevCamX) * alpha;
        const cy = this._prevCamY + (this._camY - this._prevCamY) * alpha;
        const ox = Math.min(0, Math.max(W - MOSQ_WORLD_W, W * 0.5 - cx + this._shakeX + this._recoilX));
        const oy = Math.min(0, Math.max(H - MOSQ_WORLD_H, H * 0.5 - cy + this._shakeY + this._recoilY));
        const panDx = cx - MOSQ_WORLD_W * 0.5;
        const panDy = cy - MOSQ_WORLD_H * 0.5;

        const zoomed = Math.abs(this._zoom - 1) > 0.002;
        const zPivot = this._getZoomPivotScreen(cx, cy);
        if (zoomed) {
            g.save();
            g.translate(zPivot.x * (1 - this._zoom), zPivot.y * (1 - this._zoom));
            g.scale(this._zoom, this._zoom);
        }

        // 1. Base Two-Room Midnight Panorama, Wobbling Cactus, Interactive Slapstick Room Props & Weapon-Distinct Splats
        this._drawRoomBase(g, ox, oy);
        if (this._cactusWobble > 0.004) {
            this._drawWobblingCactus(g, ox, oy);
        }
        this._drawRoomProps(g, ox, oy);
        for (const s of this._splats) {
            const sx = s.x + ox;
            const sy = s.y + oy;
            if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
            // Brief 0.18s pop-in elastic squash animation: scale 0.35 -> 1.18 -> 1.0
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
            const baseR = (s.bloated ? 14.8 : s.isQueen ? 12.6 : 8.0) * sc;
            const dropSpread = 0.35 + 0.65 * Math.min(1, popT * 1.25);

            if (s.weapon === 'zapper') {
                // Charred electric soot smudge + toasted scorch tendrils + rising curly smoke wisp!
                VfxDraw.withAlpha(g, 0.78, () => {
                    g.save();
                    g.translate(sx, sy);
                    g.scale(sqX * 1.15, sqY * 0.92);
                    VfxDraw.withAlpha(g, 0.45, () => {
                        g.drawCircle(0, 0, baseR * 1.55, '#1E293B');
                    });
                    g.drawCircle(0, 0, baseR * 1.05, '#0F172A', '#334155', 1.2);
                    for (let k = 0; k < 6; k++) {
                        const a = s.seed + (k * Math.PI * 2) / 6;
                        const d1 = baseR * 0.8;
                        const d2 = (baseR * 1.65 + (k % 2) * 5) * dropSpread;
                        g.drawLine(Math.cos(a) * d1, Math.sin(a) * d1, Math.cos(a) * d2, Math.sin(a) * d2, '#1E293B', 1.5);
                    }
                    // Tiny crispy charred bug body core
                    g.drawCircle(0, 0, Math.max(2.2, baseR * 0.34), '#020617');
                    g.restore();
                });
                if (s.age < 3.8) {
                    const smokeFade = Math.max(0, 1 - s.age / 3.8);
                    const pts: number[] = [];
                    for (let step = 0; step <= 6; step++) {
                        const u = step / 6;
                        const sway = Math.sin(this._time * 3.8 + s.seed + u * 4.2) * (4 + u * 8) + (this._model.fanOn ? u * u * 20 : 0);
                        pts.push(sx + sway, sy - 6 - u * (24 + Math.min(26, s.age * 16)));
                    }
                    VfxDraw.withAlpha(g, smokeFade * 0.36, () => {
                        g.drawLines(0, 0, pts, '#CBD5E1', 2.4);
                    });
                }
            } else {
                // Hands / Book crimson splat + tiny squashed insect silhouette/legs + slow blood-drip on Queen!
                const dropCount = s.isQueen ? 8 : 6;
                VfxDraw.withAlpha(g, 0.84, () => {
                    // Slow gravity blood-drip trickling downward on Queen kills
                    if (s.isQueen && s.age > 0.14) {
                        const dripLen = Math.min(42, (s.age - 0.14) * 14);
                        g.drawLine(sx + 3, sy + baseR * 0.5, sx + 3, sy + baseR * 0.5 + dripLen, '#991B1B', 3.4);
                        g.drawCircle(sx + 3, sy + baseR * 0.5 + dripLen + 1.5, 2.7, '#B91C1C', '#450A0A', 0.8);
                    }
                    g.save();
                    g.translate(sx, sy);
                    g.scale(sqX, sqY);
                    g.drawCircle(0, 0, baseR, '#B91C1C', '#450A0A', 1.6);
                    // Glossy wet comic highlight dot
                    VfxDraw.withAlpha(g, 0.52, () => {
                        g.drawCircle(-baseR * 0.28, -baseR * 0.28, Math.max(1.4, baseR * 0.22), '#FCA5A5');
                    });
                    // Tiny squashed insect silhouette + 4 splayed legs + crumpled wing wisps inside splat!
                    const legR = baseR * 0.92;
                    const bodyScale = s.isQueen ? 1.45 : 1.0;
                    g.save();
                    g.rotate(s.seed % 3.14);
                    // Splayed bent legs
                    g.drawLines(0, 0, [-2 * bodyScale, -1, -legR * 0.7, -legR * 0.55, -legR * 1.05, -legR * 0.2], '#290C0C', 1.2);
                    g.drawLines(0, 0, [2 * bodyScale, -1, legR * 0.72, -legR * 0.5, legR * 1.08, -legR * 0.15], '#290C0C', 1.2);
                    g.drawLines(0, 0, [-2 * bodyScale, 2, -legR * 0.65, legR * 0.5, -legR * 0.95, legR * 0.85], '#290C0C', 1.2);
                    g.drawLines(0, 0, [2 * bodyScale, 2, legR * 0.65, legR * 0.55, legR * 0.95, legR * 0.82], '#290C0C', 1.2);
                    // Crumpled translucent wing wisps
                    VfxDraw.withAlpha(g, 0.4, () => {
                        g.drawPoly(0, 0, [0, 0, -5 * bodyScale, -7 * bodyScale, -2 * bodyScale, -2 * bodyScale], '#F8FAFC');
                        g.drawPoly(0, 0, [0, 0, 6 * bodyScale, -5 * bodyScale, 2 * bodyScale, -1 * bodyScale], '#F8FAFC');
                    });
                    // Flattened dark thorax/abdomen
                    g.drawPoly(
                        0,
                        0,
                        [-1.6 * bodyScale, -4.5 * bodyScale, 1.8 * bodyScale, -4.2 * bodyScale, 2.2 * bodyScale, 4.5 * bodyScale, -1.8 * bodyScale, 4.2 * bodyScale],
                        '#2A0E12'
                    );
                    g.restore();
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
        }

        // 2. True Per-Room Chiaroscuro Darkness Split at Divider Wall (ox + 1040) BEFORE light cones, moonlight, flashlight & coil!
        const dividerX = ox + 1040;
        const blackout = this._model.hasMutator('blackout');
        const flashLift = this._lightningFlash * 0.34;
        if (blackout) {
            const bothAlpha = Math.max(0.14, 0.56 - flashLift);
            VfxDraw.withAlpha(g, bothAlpha, () => {
                g.drawRect(ox - 80, oy - 80, 1120, MOSQ_WORLD_H + 160, '#050816');
                g.drawRect(dividerX, oy - 80, MOSQ_WORLD_W - 1040 + 80, MOSQ_WORLD_H + 160, '#050816');
            });
        } else if (this._model.lampWarmOn) {
            // Study is warm & crisp; Dining is shadowy (0.36)!
            const diningAlpha = Math.max(0.08, 0.36 - flashLift * 0.55);
            VfxDraw.withAlpha(g, diningAlpha, () => {
                g.drawRect(dividerX, oy - 80, MOSQ_WORLD_W - 1040 + 80, MOSQ_WORLD_H + 160, '#050816');
            });
        } else {
            // Dining is brightly lit; Study is cool midnight shadow (0.38)!
            const studyAlpha = Math.max(0.08, 0.38 - flashLift * 0.55);
            VfxDraw.withAlpha(g, studyAlpha, () => {
                g.drawRect(ox - 80, oy - 80, 1120, MOSQ_WORLD_H + 160, '#050816');
            });
        }

        // 3. 2.5D Volumetric Moonlight Shafts, Multi-Layer Warm Lamp Cones, Dust & World-Space Fan Breeze
        this._drawRoomLighting(g, ox, oy, panDx, panDy);

        // 4. Compact Glowing Mosquito Coil + Curling S-Curve Smoke Ribbons + Drifting 300px Lure Ember Motes
        if (this._model.coil.active) {
            const cl = this._model.coil;
            const sx = cl.x + ox;
            const sy = cl.y + oy;
            const windBend = this._model.fanOn ? 1 : 0;

            // Drifting green ember motes gently spiraling inward from the 300px lure radius (NO harsh neon circle!)
            for (let m = 0; m < 12; m++) {
                const ph = (this._time * 0.28 + m / 12) % 1;
                const dist = cl.radius * (1 - ph * 0.88);
                const ang = m * 2.39996 + this._time * 0.42 + ph * 1.4;
                const mx = sx + Math.cos(ang) * dist + windBend * ph * 18;
                const my = sy + Math.sin(ang) * dist * 0.72;
                if (mx < -20 || mx > W + 20 || my < -20 || my > H + 20) continue;
                const moteAlpha = Math.sin(ph * Math.PI) * 0.52;
                VfxDraw.withAlpha(g, moteAlpha, () => {
                    g.drawCircle(mx, my, 2.2 + (m % 2) * 1.0, '#4ADE80');
                    g.drawCircle(mx, my, 1.0, '#DCFCE7');
                });
            }

            // Curling S-curve incense smoke ribbons bending smoothly downwind when Fan [F] is active!
            for (let k = 0; k < 3; k++) {
                const ph = (this._time * 0.52 + k * 0.33) % 1;
                const pts: number[] = [];
                const segs = 7;
                for (let sIdx = 0; sIdx <= segs; sIdx++) {
                    const u = sIdx / segs;
                    const rise = u * 64 + ph * 18;
                    const sCurve = Math.sin(u * Math.PI * 2.1 - this._time * 3.2 + k * 2.1) * (6 + u * 10);
                    const downwind = windBend * (u * u * 54 + u * 12);
                    pts.push(sx + 8 + sCurve + downwind, sy - 7 - rise);
                }
                const ribbonAlpha = Math.sin(ph * Math.PI) * 0.34;
                VfxDraw.withAlpha(g, ribbonAlpha * 0.55, () => {
                    g.drawLines(0, 0, pts, '#BBF7D0', 5.2);
                });
                VfxDraw.withAlpha(g, ribbonAlpha, () => {
                    g.drawLines(0, 0, pts, '#F0FDF4', 2.0);
                });
            }

            // Compact ceramic coil saucer + subtle life arc
            g.drawCircle(sx, sy + 2.5, 22, COMIC_INK);
            g.drawCircle(sx, sy, 21, PLUM_WOOD, '#22C55E', 2.2);
            UiKit.drawArcMeter(g, sx, sy, 23, -90, 270, cl.life / cl.maxLife, '#4ADE80', PLUM_DEEP, 2.2);
            UiIcons.drawCoil(g, sx, sy, 13.5, true);
            // Tiny glowing ember spark tip
            VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 12) * 0.22, () => {
                g.drawCircle(sx + 8, sy - 6, 3.0, '#FB923C');
                g.drawCircle(sx + 8, sy - 6, 1.4, '#FEF08A');
            });
        }

        // 5. Impact Shockwaves, Mosquitoes, Chain Lightning, Paper Pages, Wall-Bangs, Ghost Souls & Styled Sparks!
        for (const r of this._impactRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.52, () => {
                g.drawCircle(r.x + ox, r.y + oy, r.r, undefined, r.color, r.lineW * p + 0.7);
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
        // Razor radial comic impact lines on Counter-Slap / Parry!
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
        // Fluttering Book paper-page particles!
        for (const pg of this._paperPages) {
            if (!pg.active) continue;
            const px = pg.x + ox;
            const py = pg.y + oy;
            if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
            const p = pg.life / pg.maxLife;
            const flipScale = 0.35 + 0.65 * Math.abs(Math.cos(pg.wobblePhase * 0.85));
            VfxDraw.withAlpha(g, Math.min(1, p * 2.0), () => {
                g.save();
                g.translate(px, py);
                g.rotate(pg.rot);
                g.scale(1, flipScale);
                g.drawRect(-7, -5, 14, 10, PAPER_CREAM, COMIC_INK, 1.3);
                g.drawLine(-4.5, -2, 4.5, -2, '#94A3B8', 1.0);
                g.drawLine(-4.5, 1.5, 3, 1.5, '#94A3B8', 1.0);
                g.restore();
            });
        }
        // Staggered slapstick Neighbor Wall-Bang bursts ("BANG!" + comic anger vein + shock arcs!)
        for (const wb of this._wallBangs) {
            if (!wb.active || wb.delay > 0) continue;
            const p = wb.life / wb.maxLife;
            const prog = 1 - p;
            const popIn = easeOutBack(Math.min(1, prog * 5.5));
            const wx = wb.x + ox;
            const wy = wb.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 2.2), () => {
                // Vibrating comic shock arcs flanking the wall impact
                for (let side = -1; side <= 1; side += 2) {
                    const rx = wx + side * (22 + prog * 28);
                    g.drawLines(0, 0, [rx, wy - 20, rx + side * 8, wy, rx, wy + 20], COMIC_INK, 4.6);
                    g.drawLines(0, 0, [rx, wy - 20, rx + side * 8, wy, rx, wy + 20], '#FCA5A5', 2.4);
                }
                g.save();
                g.translate(wx, wy);
                g.rotate(wb.rot);
                g.scale(popIn, popIn);
                // Crisp stylized comic anger vein (💢) badge above BANG!
                const ax = 0;
                const ay = -34;
                g.drawCircle(ax, ay, 13, PAPER_CREAM, COMIC_INK, 2.2);
                const veinPairs: Array<[number, number, number, number, number, number]> = [
                    [-6, -2, -2, -2, -2, -6],
                    [6, -2, 2, -2, 2, -6],
                    [-6, 2, -2, 2, -2, 6],
                    [6, 2, 2, 2, 2, 6],
                ];
                for (const [x1, y1, x2, y2, x3, y3] of veinPairs) {
                    g.drawLines(ax, ay, [x1, y1, x2, y2, x3, y3], LED_RED, 2.2);
                }
                VfxDraw.drawText(g, wb.label, 0, -10, 'bold 26px PingFang SC', '#FCA5A5', COMIC_INK, 4.2);
                g.restore();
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
        // Cuphead-style Ghost Souls: wavy scalloped lower tail + mini fluttering angel wings + tilted golden halo!
        for (const gs of this._ghostSouls) {
            if (!gs.active) continue;
            const p = gs.life / gs.maxLife;
            const sx = gs.x + ox;
            const sy = gs.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.6) * 0.9, () => {
                const rad = gs.isQueen ? 15 : 9;
                const flap = Math.sin(this._time * 20 + gs.x) * 0.42;
                const wave = Math.sin(this._time * 11 + gs.y * 0.08) * 2.4;

                // Mini fluttering angel wings on left & right sides
                for (let side = -1; side <= 1; side += 2) {
                    g.save();
                    g.translate(sx + side * rad * 0.82, sy - rad * 0.08);
                    g.rotate(side * (-0.35 + flap));
                    g.drawPoly(
                        0,
                        0,
                        [0, 0, side * rad * 0.95, -rad * 0.55, side * rad * 1.1, rad * 0.05, side * rad * 0.65, rad * 0.35],
                        '#FFFFFF',
                        '#94A3B8',
                        1.2
                    );
                    g.restore();
                }

                // Domed ghost body with flowing 3-wave lower tail
                const bodyPts = [
                    sx - rad, sy,
                    sx - rad * 0.88, sy - rad * 0.72,
                    sx - rad * 0.42, sy - rad * 1.05,
                    sx + rad * 0.42, sy - rad * 1.05,
                    sx + rad * 0.88, sy - rad * 0.72,
                    sx + rad, sy,
                    sx + rad * 0.92, sy + rad * 1.15 + wave * 0.5,
                    sx + rad * 0.48, sy + rad * 0.78 - wave * 0.6,
                    sx, sy + rad * 1.28 + wave,
                    sx - rad * 0.48, sy + rad * 0.78 - wave * 0.6,
                    sx - rad * 0.92, sy + rad * 1.15 + wave * 0.5,
                ];
                g.drawPoly(0, 0, bodyPts, '#F8FAFC', '#64748B', 1.4);
                g.drawCircle(sx - rad * 0.34, sy - rad * 0.2, 1.8, '#0F172A');
                g.drawCircle(sx + rad * 0.34, sy - rad * 0.2, 1.8, '#0F172A');
                // Tiny tilted golden angel halo oval overhead
                g.save();
                g.translate(sx, sy - rad * 1.45);
                g.scale(1, 0.42);
                g.drawCircle(0, 0, rad * 0.72, undefined, '#FDE047', 2.4);
                g.restore();
            });
        }
        // Stylized Sparks: velocity-aligned tapered streaks, 4-point comic stars, chitin shards & soft dust puffs (ZERO ugly raw circles!)
        for (const p of this._sparks) {
            if (!p.active) continue;
            const sx = p.x + ox;
            const sy = p.y + oy;
            if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
            const ratio = p.life / p.maxLife;
            VfxDraw.withAlpha(g, Math.min(1, ratio * 1.3), () => {
                if (p.shape === 'star') {
                    const rOut = p.size * (0.6 + ratio * 0.95);
                    const rIn = rOut * 0.28;
                    g.save();
                    g.translate(sx, sy);
                    g.rotate(p.rot * 0.4);
                    g.drawPoly(
                        0,
                        0,
                        [0, -rOut, rIn, -rIn, rOut, 0, rIn, rIn, 0, rOut, -rIn, rIn, -rOut, 0, -rIn, -rIn],
                        p.color,
                        COMIC_INK,
                        1.1
                    );
                    g.restore();
                } else if (p.shape === 'shard') {
                    const s = p.size * (0.55 + ratio * 0.65);
                    g.save();
                    g.translate(sx, sy);
                    g.rotate(p.rot);
                    g.drawPoly(0, 0, [-s, -s * 0.35, s * 0.85, -s * 0.55, s * 0.45, s * 0.6, -s * 0.65, s * 0.4], p.color, COMIC_INK, 1.3);
                    g.restore();
                } else if (p.shape === 'dust') {
                    const d = p.size * (1.2 - ratio * 0.35);
                    VfxDraw.withAlpha(g, ratio * 0.48, () => {
                        g.drawCircle(sx - d * 0.3, sy, d * 0.72, p.color);
                        g.drawCircle(sx + d * 0.35, sy - d * 0.15, d * 0.6, p.color);
                        g.drawCircle(sx, sy + d * 0.22, d * 0.52, '#FFFFFF');
                    });
                } else {
                    // Velocity-aligned tapered comic streak dart
                    const spd = Math.hypot(p.vx, p.vy) || 1;
                    const ux = p.vx / spd;
                    const uy = p.vy / spd;
                    const nx = -uy;
                    const ny = ux;
                    const len = Math.max(7, Math.min(26, spd * 0.068)) * (0.45 + ratio * 0.75);
                    const halfW = Math.max(1.4, p.size * 0.34 * ratio);
                    const pts = [
                        sx + ux * len * 0.55, sy + uy * len * 0.55,
                        sx + nx * halfW, sy + ny * halfW,
                        sx - ux * len * 0.75, sy - uy * len * 0.75,
                        sx - nx * halfW, sy - ny * halfW,
                    ];
                    g.drawPoly(0, 0, pts, p.color, COMIC_INK, 1.0);
                    g.drawLine(sx - ux * len * 0.3, sy - uy * len * 0.3, sx + ux * len * 0.35, sy + uy * len * 0.35, '#FFFFFF', Math.max(1.0, halfW * 0.55));
                }
            });
        }
        // Tilted (±8°) on-target comic pop stickers!
        for (const fp of this._floatingPops) {
            if (!fp.active || fp.delay > 0) continue;
            const p = fp.life / fp.maxLife;
            const popIn = easeOutBack(Math.min(1, (1 - p) * 5.2));
            const fx = fp.x + ox;
            const fy = fp.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 2.4), () => {
                g.save();
                g.translate(fx, fy);
                g.rotate(fp.rot);
                VfxDraw.drawText(
                    g,
                    fp.text,
                    0,
                    0,
                    `bold ${Math.max(14, Math.round(fp.size * popIn))}px PingFang SC`,
                    fp.color,
                    COMIC_INK,
                    3.8
                );
                g.restore();
            });
        }

        if (zoomed) g.restore();

        // 6. Screen-Edge Atmospheric Tints, Smooth Focus Vignette, Diegetic High-Itch Pulse & 2-Frame Gold Flash!
        if (this._model.hasMutator('blood_moon') && this._phase === 'play') {
            VfxDraw.withAlpha(g, 0.08 + Math.sin(this._time * 3) * 0.02, () => {
                g.drawRect(0, 0, W, 5, '#BE123C');
                g.drawRect(0, H - 5, W, 5, '#BE123C');
            });
        }
        // Smooth Focus midnight vignette + subtle eye-focus cinema corner brackets (driven by _focusBlend)
        if (this._focusBlend > 0.01 && this._phase === 'play') {
            const fb = this._focusBlend;
            VfxDraw.withAlpha(g, 0.075 * fb, () => g.drawRect(0, 0, W, H, '#17153B'));
            for (let k = 0; k < 8; k++) {
                const t = 1 - k / 8;
                const band = 7;
                VfxDraw.withAlpha(g, t * t * 0.14 * fb, () => {
                    g.drawRect(0, k * band, W, band, '#0F172A');
                    g.drawRect(0, H - (k + 1) * band, W, band, '#0F172A');
                    g.drawRect(k * band, 0, band, H, '#0F172A');
                    g.drawRect(W - (k + 1) * band, 0, band, H, '#0F172A');
                });
            }
            const inset = 22 + (1 - fb) * 16;
            const arm = 26;
            VfxDraw.withAlpha(g, 0.42 * fb, () => {
                g.drawLines(0, 0, [inset, inset + arm, inset, inset, inset + arm, inset], '#7DD3FC', 2.4);
                g.drawLines(0, 0, [W - inset - arm, inset, W - inset, inset, W - inset, inset + arm], '#7DD3FC', 2.4);
                g.drawLines(0, 0, [inset, H - inset - arm, inset, H - inset, inset + arm, H - inset], '#7DD3FC', 2.4);
                g.drawLines(0, 0, [W - inset - arm, H - inset, W - inset, H - inset, W - inset, H - inset - arm], '#7DD3FC', 2.4);
            });
        }
        if (this._model.feverTimer > 0 && this._phase === 'play') {
            this._drawFeverCornerShimmer(g);
        }
        // Diegetic pulsing crimson edge-vignette scaling smoothly from bitePercent = 72% -> 99%!
        if (this._phase === 'play' && this._model.bitePercent >= 72) {
            const urg = Math.max(0, Math.min(1, (this._model.bitePercent - 72) / 27));
            const pulse = 0.62 + 0.38 * Math.sin(this._time * (5.2 + urg * 5.8));
            const depth = 6;
            const strip = 4 + Math.round(urg * 4);
            for (let k = 0; k < depth; k++) {
                const t = 1 - k / depth;
                VfxDraw.withAlpha(g, t * t * urg * 0.22 * pulse, () => {
                    g.drawRect(0, k * strip, W, strip, '#DC2626');
                    g.drawRect(0, H - (k + 1) * strip, W, strip, '#DC2626');
                    g.drawRect(k * strip, 0, strip, H, '#DC2626');
                    g.drawRect(W - (k + 1) * strip, 0, strip, H, '#DC2626');
                });
            }
        }
        if (this._biteFlash > 0.01 && this._phase === 'play') {
            VfxDraw.withAlpha(g, this._biteFlash * 0.28, () => {
                g.drawRect(0, 0, 10, H, LED_RED);
                g.drawRect(W - 10, 0, 10, H, LED_RED);
                g.drawRect(0, 0, W, 8, LED_RED);
                g.drawRect(0, H - 8, W, 8, LED_RED);
            });
        }
        // Crisp 2-frame golden screen-edge flash on Counter-Slap, Parry & Queen kills!
        if (this._goldEdgeFlash > 0.002 && this._phase === 'play') {
            const gf = Math.min(1, this._goldEdgeFlash / 0.048);
            VfxDraw.withAlpha(g, 0.1 * gf, () => g.drawRect(0, 0, W, H, '#FEF08A'));
            VfxDraw.withAlpha(g, 0.65 * gf, () => {
                g.drawRect(0, 0, W, 11, '#FDE047');
                g.drawRect(0, H - 11, W, 11, '#FDE047');
                g.drawRect(0, 0, 11, H, '#FDE047');
                g.drawRect(W - 11, 0, 11, H, '#FDE047');
            });
        }

        // 7. First-Person Weapon, Clap Fever Golden Swat Trail & Clean Single-Ring Precision Reticle
        if (this._phase === 'play') {
            this._drawFeverTrailDots(g, 'hand');
        }
        if (this._phase !== 'title') {
            this._drawFirstPersonWeapon(g);
        }
        if (this._phase === 'play') {
            this._drawFeverTrailDots(g, 'reticle');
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
            const elapsed = Math.max(0, this._headlineMaxTimer - this._headlineTimer);
            const t = Math.min(1, elapsed * 7.5);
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
            if (this._gearModalAnim > 0.01) {
                this._drawGearWorkshopModal(g);
            }
        } else {
            this._drawHud(g, diveAlertLeft, diveAlertRight);
            if (this._phase === 'perk') this._drawPerkDraftOverlay(g);
            else if (this._phase === 'pause') this._drawPauseOverlay(g);
            else if (this._phase === 'result') {
                this._drawResultOverlay(g);
                if (this._gearModalAnim > 0.01) {
                    this._drawGearWorkshopModal(g);
                }
            }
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

            // Subtle translucent crimson window glass wash on BOTH rooms during Blood Moon mutator
            if (this._model.hasMutator('blood_moon')) {
                VfxDraw.withAlpha(g, 0.18, () => {
                    g.drawRect(ox + 602, oy + 126, 340, 396, '#BE123C');
                    g.drawRect(ox + 1772, oy + 164, 142, 654, '#BE123C');
                });
            }

            // Thunderstorm animated diagonal rain streaks & outdoor lightning fork inside windows!
            if (this._model.hasMutator('thunderstorm')) {
                // Study window glass (ox + 604..940, oy + 128..520)
                const winL = ox + 604;
                const winT = oy + 128;
                const winW = 336;
                const winH = 392;
                if (this._lightningFlash > 0.12) {
                    VfxDraw.withAlpha(g, this._lightningFlash * 0.45, () => {
                        g.drawRect(winL, winT, winW, winH, '#E0F2FE');
                        g.drawRect(ox + 1772, oy + 164, 142, 654, '#DBEAFE');
                    });
                    const boltX = winL + 60 + ((this._lightningBoltSeed * 53) % 200);
                    VfxDraw.withAlpha(g, Math.min(1, this._lightningFlash * 1.15), () => {
                        VfxDraw.drawLightning(
                            g,
                            boltX,
                            winT + 8,
                            boltX - 38,
                            winT + winH - 22,
                            '#93C5FD',
                            '#FFFFFF',
                            6,
                            20,
                            this._lightningBoltSeed,
                            3.0
                        );
                    });
                }
                const rainAlpha = 0.28 + this._lightningFlash * 0.28;
                VfxDraw.withAlpha(g, rainAlpha, () => {
                    for (let r = 0; r < 22; r++) {
                        const t = (this._time * (1.85 + (r % 4) * 0.25) + r * 0.173) % 1;
                        const x0 = winL + ((r * 47 + 20) % (winW - 24));
                        const y0 = winT + t * (winH - 42);
                        const len = 26 + (r % 3) * 11;
                        const x1 = Math.max(winL + 2, x0 - len * 0.34);
                        const y1 = Math.min(winT + winH - 4, y0 + len);
                        g.drawLine(x0, y0, x1, y1, r % 3 === 0 ? '#E0F2FE' : '#93C5FD', r % 3 === 0 ? 1.8 : 1.2);
                    }
                    // Diagonal rain sheen across Dining tall glass door (ox + 1774..1910, oy + 166..812)
                    for (let r = 0; r < 14; r++) {
                        const t = (this._time * (1.75 + (r % 3) * 0.24) + r * 0.21) % 1;
                        const dx0 = ox + 1784 + ((r * 37) % 118);
                        const dy0 = oy + 168 + t * 600;
                        const len = 30 + (r % 3) * 12;
                        const dx1 = Math.max(ox + 1774, dx0 - len * 0.34);
                        const dy1 = Math.min(oy + 812, dy0 + len);
                        g.drawLine(dx0, dy0, dx1, dy1, '#BAE6FD', 1.3);
                    }
                });
            }

            g.drawRect(ox + roomW - 14, oy, 28, roomH, '#251D20', '#0E0C12', 3.5);

            // Soft moonlit dim tucked cleanly inside whichever painted lamp shade is currently OFF
            if (!this._model.lampWarmOn) {
                VfxDraw.withAlpha(g, 0.24, () => {
                    g.drawPath(ox + 79, oy + 563, roundRectPath(86, 71, 8), { fillStyle: '#1E293B' });
                });
            } else {
                VfxDraw.withAlpha(g, 0.3, () => {
                    g.drawCircle(DINING_LAMP_X + ox, 118 + oy, 76, '#1E3A8A');
                });
            }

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

    /** 3 Interactive Slapstick Room Props: Study Tea Mug, Study Bookshelf Stack & Dining Porcelain Vase! */
    private _drawRoomProps(g: Laya.Graphics, ox: number, oy: number): void {
        const aimW = this._screenToWorld(this._reticleX, this._reticleY);
        for (let i = 0; i < this._model.props.length; i++) {
            const p: RoomPropEntity = this._model.props[i];
            const px = p.x + ox;
            const py = p.y + oy;
            if (px < -110 || px > W + 110 || py < -110 || py > H + 110) continue;

            const wob = p.wobble;
            const wAng = wob > 0.005 ? Math.sin((1 - wob) * Math.PI * 6.5) * wob * 0.28 : 0;
            const hovered =
                this._phase === 'play' &&
                !p.shattered &&
                p.cooldown <= 0 &&
                !this._ui.hoverId &&
                Math.hypot(aimW.x - p.x, aimW.y - p.y) <= p.radius + 26;

            if (p.id === 'porcelain_vase' && p.shattered) {
                // Scattered blue-and-white porcelain shards on dining sideboard
                VfxDraw.withAlpha(g, 0.9, () => {
                    const shards: Array<[number, number, number, number]> = [
                        [-26, 22, -10, 14],
                        [-8, 28, 12, 18],
                        [18, 24, 32, 16],
                        [-16, 12, -2, 6],
                        [6, 14, 22, 10],
                    ];
                    for (let k = 0; k < shards.length; k++) {
                        const [x1, y1, x2, y2] = shards[k];
                        g.drawPoly(px, py, [x1, y1, x2, y2, (x1 + x2) * 0.5 + 3, y1 + 8], k % 2 === 0 ? '#F8FAFC' : '#93C5FD', COMIC_INK, 1.8);
                    }
                });
                continue;
            }

            if (hovered) {
                const hp = 0.55 + 0.35 * Math.sin(this._time * 9);
                VfxDraw.withAlpha(g, hp * 0.55, () => {
                    g.drawCircle(px, py, p.radius * 0.88, undefined, p.breakable ? '#38BDF8' : LAMP_BRIGHT, 2.6);
                });
            }

            g.save();
            g.translate(px, py + 18);
            g.rotate(wAng);
            g.translate(0, -18);

            if (p.id === 'tea_mug') {
                // Steaming Cel-Shaded Ceramic Study Tea Mug
                g.drawCircle(24, 2, 12, undefined, COMIC_INK, 6.2);
                g.drawCircle(24, 2, 12, undefined, '#FDE68A', 3.0);
                g.drawPath(-22, -22, roundRectPath(44, 44, 9), { fillStyle: '#FEF3C7' }, { strokeStyle: COMIC_INK, lineWidth: 3.0 });
                g.drawPath(-19, -20, roundRectPath(38, 11, 5), { fillStyle: '#92400E' }, { strokeStyle: COMIC_INK, lineWidth: 1.8 });
                g.drawPath(-14, -3, roundRectPath(28, 16, 5), { fillStyle: '#F59E0B' });
                // Tiny curling midnight steam wisps
                const st = Math.sin(this._time * 3.4) * 4;
                VfxDraw.withAlpha(g, 0.42, () => {
                    g.drawLines(0, 0, [-7, -28, -9 + st, -40, -5 - st, -52], '#FFFBEB', 2.2);
                    g.drawLines(0, 0, [7, -26, 9 - st, -38, 5 + st, -49], '#FFFBEB', 2.0);
                });
            } else if (p.id === 'bookshelf') {
                // Tilted Hardcover Study Bookshelf Stack
                g.drawPath(-34, 8, roundRectPath(68, 18, 4), { fillStyle: '#1E3A8A' }, { strokeStyle: COMIC_INK, lineWidth: 2.8 });
                g.drawLine(-26, 17, 26, 17, '#FDE68A', 2.2);
                g.drawPath(-30, -10, roundRectPath(62, 18, 4), { fillStyle: '#991B1B' }, { strokeStyle: COMIC_INK, lineWidth: 2.8 });
                g.drawLine(-22, -1, 22, -1, '#FCA5A5', 2.0);
                g.save();
                g.rotate(-0.08);
                g.drawPath(-26, -27, roundRectPath(54, 17, 4), { fillStyle: '#166534' }, { strokeStyle: COMIC_INK, lineWidth: 2.8 });
                g.drawLine(-18, -19, 18, -19, '#86EFAC', 2.0);
                g.restore();
            } else {
                // Blue-and-White Dining Porcelain Vase (Fragile!)
                g.drawPoly(
                    0,
                    0,
                    [-16, -34, 16, -34, 12, -16, 26, 4, 22, 26, -22, 26, -26, 4, -12, -16],
                    '#F8FAFC',
                    COMIC_INK,
                    3.2
                );
                // Cobalt porcelain floral band
                g.drawPath(-21, -2, roundRectPath(42, 13, 5), { fillStyle: '#2563EB' });
                g.drawCircle(0, 4.5, 5, '#BFDBFE');
                g.drawCircle(-11, 4.5, 3, '#BFDBFE');
                g.drawCircle(11, 4.5, 3, '#BFDBFE');
                // Rim oval highlight
                g.drawPath(-17, -37, roundRectPath(34, 7, 3.5), { fillStyle: '#DBEAFE' }, { strokeStyle: COMIC_INK, lineWidth: 2.2 });
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawLine(-13, -10, -16, 16, '#FFFFFF', 2.4);
                });
            }

            g.restore();

            if (wob > 0.08) {
                VfxDraw.withAlpha(g, Math.min(1, wob * 1.4), () => {
                    g.drawLines(0, 0, [px - 40, py - 18, px - 48, py - 2, px - 38, py + 14], '#FEF08A', 2.4);
                    g.drawLines(0, 0, [px + 40, py - 18, px + 48, py - 2, px + 38, py + 14], '#FEF08A', 2.4);
                });
            }
        }
    }

    private _drawRoomLighting(g: Laya.Graphics, ox: number, oy: number, panDx: number, panDy: number): void {
        const studyTex = this._atlas.get('room_study');
        const diningTex = this._atlas.get('room_dining');
        if (!studyTex || !diningTex) return;

        // Plane 2 (1.09x foreground depth parallax) for volumetric moonlight shafts & foreground dust motes
        const fgOx = ox - panDx * 0.09;
        const fgOy = oy - panDy * 0.09;

        // Volumetric Diagonal Moonlight Shafts: anchored at study window top, sweeping with 1.09x parallax at bottom!
        const wx0 = 595 + ox;
        const wy0 = 125 + oy;
        const fShiftX = fgOx - ox;
        const fShiftY = fgOy - oy;
        const isBlood = this._model.hasMutator('blood_moon');
        const isBlackout = this._model.hasMutator('blackout');
        const lFlash = this._lightningFlash;
        const shaftOuter = lFlash > 0.1 ? '#E0F2FE' : isBlood ? '#F43F5E' : '#BAE6FD';
        const shaftInner = lFlash > 0.1 ? '#FFFFFF' : isBlood ? '#FDA4AF' : '#E0F2FE';
        const outerShaftA = lFlash > 0.1 ? 0.14 + lFlash * 0.28 : isBlood ? 0.17 : isBlackout ? 0.13 : 0.095;
        const innerShaftA = lFlash > 0.1 ? 0.10 + lFlash * 0.22 : isBlood ? 0.12 : isBlackout ? 0.095 : 0.068;
        VfxDraw.withAlpha(g, outerShaftA, () => {
            g.drawPoly(
                0,
                0,
                [wx0, wy0, wx0 + 365, wy0 + 18, wx0 + 165 + fShiftX, wy0 + 840 + fShiftY, wx0 - 200 + fShiftX, wy0 + 820 + fShiftY],
                shaftOuter
            );
        });
        VfxDraw.withAlpha(g, innerShaftA, () => {
            g.drawPoly(
                0,
                0,
                [wx0 + 70, wy0 + 10, wx0 + 280, wy0 + 20, wx0 + 82 + fShiftX, wy0 + 810 + fShiftY, wx0 - 110 + fShiftX, wy0 + 790 + fShiftY],
                shaftInner
            );
        });

        // Room-Wide Double-Flash Thunderstorm Illumination across BOTH rooms!
        if (lFlash > 0.01) {
            VfxDraw.withAlpha(g, lFlash * 0.26, () => {
                g.drawRect(ox - 80, oy - 80, MOSQ_WORLD_W + 160, MOSQ_WORLD_H + 160, '#DBEAFE');
            });
            // Bright cool diagonal lightning bounce off Dining tall glass door!
            const dWx = 1772 + ox;
            const dWy = 164 + oy;
            VfxDraw.withAlpha(g, lFlash * 0.24, () => {
                g.drawPoly(
                    0,
                    0,
                    [dWx, dWy, dWx + 142, dWy, dWx - 80 + fShiftX, dWy + 720 + fShiftY, dWx - 280 + fShiftX, dWy + 700 + fShiftY],
                    '#E0F2FE'
                );
            });
        }

        // Blood Moon Crimson Atmospheric Spill & Floating Red Motes across BOTH rooms!
        if (isBlood) {
            const crimsonPulse = 0.075 + Math.sin(this._time * 2.2) * 0.018;
            VfxDraw.withAlpha(g, crimsonPulse, () => {
                g.drawRect(ox - 40, oy, MOSQ_WORLD_W + 80, 460, '#9F1239');
            });
            const dWx = 1772 + ox;
            const dWy = 164 + oy;
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPoly(
                    0,
                    0,
                    [dWx, dWy, dWx + 142, dWy, dWx - 75 + fShiftX, dWy + 730 + fShiftY, dWx - 295 + fShiftX, dWy + 710 + fShiftY],
                    '#F43F5E'
                );
            });
            for (let bm = 0; bm < 20; bm++) {
                const isFg = bm >= 12;
                const pxOff = isFg ? fgOx : ox;
                const pyOff = isFg ? fgOy : oy;
                const bSeed = bm * 193.7;
                const bmx = ((bSeed * 19 + this._time * (16 + (bm % 4) * 5 + this._fanSpinSpeed * 2.8)) % (MOSQ_WORLD_W - 100)) + 50 + pxOff;
                const bmy = ((bSeed * 31 - this._time * (14 + (bm % 3) * 4) + 2000) % (MOSQ_WORLD_H - 160)) + 80 + pyOff;
                if (bmx < -12 || bmx > W + 12 || bmy < -12 || bmy > H + 12) continue;
                const pulse = 0.34 + 0.34 * (0.5 + 0.5 * Math.sin(this._time * 3.1 + bm));
                const r = (isFg ? 3.2 : 2.1) + (bm % 2) * 0.8;
                VfxDraw.withAlpha(g, pulse * 0.52, () => g.drawCircle(bmx, bmy, r * 2.1, '#F43F5E'));
                VfxDraw.withAlpha(g, pulse, () => g.drawCircle(bmx, bmy, r, '#FDA4AF'));
            }
        }

        // Multi-Layer Volumetric Triangular Warm Lamp Light Cone + Filament Highlight (Dining pendant gently sways when Fan blows!)
        const lx = (this._model.lampWarmOn ? STUDY_LAMP_X : DINING_LAMP_X) + ox;
        const ly = (this._model.lampWarmOn ? STUDY_LAMP_Y : DINING_LAMP_Y) + oy;
        const flicker = Math.sin(this._time * 3.8) * 5;
        const fanRatio = Math.min(1.25, this._fanSpinSpeed / 13.5);
        const pendantSway = !this._model.lampWarmOn ? fanRatio * (22 + Math.sin(this._time * 3.6) * 18) : 0;
        const darkContrast = isBlackout || !this._model.lampWarmOn;
        const baseA = isBlackout ? 0.24 : darkContrast ? 0.18 : 0.13;
        // Layer 1: Wide outer warm amber atmospheric spill cone
        VfxDraw.withAlpha(g, baseA * 0.58, () => {
            g.drawPoly(
                0,
                0,
                [
                    lx - 42 + pendantSway * 0.12, ly - 10,
                    lx + 42 + pendantSway * 0.12, ly - 10,
                    lx + 235 + flicker + pendantSway, ly + 335,
                    lx - 235 - flicker + pendantSway, ly + 335,
                ],
                '#F59E0B'
            );
        });
        // Layer 2: Mid volumetric golden triangular light cone
        VfxDraw.withAlpha(g, baseA, () => {
            g.drawPoly(
                0,
                0,
                [
                    lx - 32 + pendantSway * 0.12, ly - 10,
                    lx + 32 + pendantSway * 0.12, ly - 10,
                    lx + 165 + flicker * 0.6 + pendantSway * 0.85, ly + 290,
                    lx - 165 - flicker * 0.6 + pendantSway * 0.85, ly + 290,
                ],
                '#FEF08A'
            );
        });
        // Layer 3: Bright tight incandescent inner core cone
        VfxDraw.withAlpha(g, baseA * 1.18, () => {
            g.drawPoly(
                0,
                0,
                [
                    lx - 18 + pendantSway * 0.12, ly - 8,
                    lx + 18 + pendantSway * 0.12, ly - 8,
                    lx + 82 + pendantSway * 0.52, ly + 175,
                    lx - 82 + pendantSway * 0.52, ly + 175,
                ],
                '#FFFBEB'
            );
        });
        // Crisp glowing bulb filament highlight tucked inside the lampshade mouth
        const filX = lx + pendantSway * 0.12;
        VfxDraw.withAlpha(g, 0.85 + Math.sin(this._time * 7.5) * 0.12, () => {
            g.drawPoly(0, 0, [filX - 10, ly - 7, filX + 10, ly - 7, filX + 5, ly + 7, filX - 5, ly + 7], '#FEF9C3');
            g.drawLines(0, 0, [filX - 5, ly - 3, filX - 2, ly + 4, filX + 2, ly + 4, filX + 5, ly - 3], '#FFFFFF', 1.8);
        });

        // Focus UV Blacklight Flashlight Cone + Blackout Spotlight Halo (illuminates perched campers within 260px!)
        const aimW = this._screenToWorld(this._reticleX, this._reticleY);
        const uvActive = (this._model.focusActive || isBlackout) && this._phase === 'play';
        if (uvActive) {
            const flx = aimW.x + ox;
            const fly = aimW.y + oy;
            const isUvFocus = this._model.focusActive;
            const originX = W * 0.5 + (this._reticleX - W * 0.5) * 0.18;
            const originY = H + 30;
            const bdx = flx - originX;
            const bdy = fly - originY;
            const bLen = Math.hypot(bdx, bdy) || 1;
            const bnx = -bdy / bLen;
            const bny = bdx / bLen;
            // Projected UV / Flashlight volumetric beam cone from bottom vantage to cursor
            VfxDraw.withAlpha(g, isUvFocus ? 0.11 : 0.075, () => {
                g.drawPoly(
                    0,
                    0,
                    [
                        originX - bnx * 24, originY - bny * 24,
                        originX + bnx * 24, originY + bny * 24,
                        flx + bnx * 195, fly + bny * 195,
                        flx - bnx * 195, fly - bny * 195,
                    ],
                    isUvFocus ? '#6D28D9' : '#FEF3C7'
                );
            });
            VfxDraw.withAlpha(g, isUvFocus ? 0.09 : 0.055, () => {
                g.drawCircle(flx, fly, 260, isUvFocus ? '#7C3AED' : '#FEF3C7');
            });
            VfxDraw.withAlpha(g, isUvFocus ? 0.12 : 0.085, () => {
                g.drawCircle(flx, fly, 165, isUvFocus ? '#38BDF8' : '#FEF9C3');
            });
            VfxDraw.withAlpha(g, isUvFocus ? 0.10 : 0.11, () => {
                g.drawCircle(flx, fly, 96, isUvFocus ? '#C4B5FD' : '#FFFBEB');
            });
            VfxDraw.withAlpha(g, isUvFocus ? 0.24 : 0.16, () => {
                g.drawCircle(flx, fly, 260, undefined, isUvFocus ? '#A78BFA' : '#FEF9C3', 1.8);
            });

            // Illuminate perched wall campers within 260px with glowing UV neon outlines & acoustic sonar rings!
            for (let mi = 0; mi < this._model.mosquitoes.length; mi++) {
                const m = this._model.mosquitoes[mi];
                if (!m.alive || m.state !== 'perch') continue;
                const d = Math.hypot(m.x - aimW.x, m.y - aimW.y);
                if (d > 260) continue;
                const msx = m.x + ox;
                const msy = m.y + oy;
                const prox = Math.max(0.25, 1 - d / 260);
                const sonarPhase = (this._time * 1.9 + m.id * 0.37) % 1;
                const sonarR = 16 + sonarPhase * 42;
                VfxDraw.withAlpha(g, (1 - sonarPhase) * 0.68 * prox, () => {
                    g.drawCircle(msx, msy, sonarR, undefined, '#22D3EE', 2.2);
                });
                const neonPulse = 0.65 + 0.35 * Math.sin(this._time * 12 + m.id);
                VfxDraw.withAlpha(g, 0.24 * prox * neonPulse, () => {
                    g.drawCircle(msx, msy, 25, '#C084FC');
                });
                VfxDraw.withAlpha(g, 0.9 * prox, () => {
                    g.drawCircle(msx, msy, 20, undefined, '#67E8F9', 2.4);
                    g.drawLine(msx - 27, msy, msx - 21, msy, '#C084FC', 2.0);
                    g.drawLine(msx + 21, msy, msx + 27, msy, '#C084FC', 2.0);
                    g.drawLine(msx, msy - 27, msx, msy - 21, '#C084FC', 2.0);
                    g.drawLine(msx, msy + 21, msx, msy + 27, '#C084FC', 2.0);
                });
            }
        }

        // Mounted Top-Edge Ceiling Fans (ALWAYS visible even when OFF, coasting smoothly with inertia _fanSpinSpeed!)
        const fanAnchors = [520, 1520];
        const blurRatio = Math.min(1, this._fanSpinSpeed / 11.5);
        for (let fi = 0; fi < fanAnchors.length; fi++) {
            const fx = fanAnchors[fi] + ox;
            const fy = 28 + oy;
            if (fx < -240 || fx > W + 240) continue;
            const rot = this._fanAngle + fi * 1.1;
            // Subtle spinning air-disc blur streak scaled smoothly by current fan speed
            if (blurRatio > 0.08) {
                VfxDraw.withAlpha(g, 0.16 * blurRatio, () => {
                    g.save();
                    g.translate(fx, fy + 16);
                    g.scale(1, 0.16);
                    g.drawCircle(0, 0, 152, '#0F172A');
                    g.restore();
                });
            }
            // 4 foreshortened sweeping dark ceiling fan blades
            for (let b = 0; b < 4; b++) {
                const a = rot + (b * Math.PI) * 0.5;
                const tipX = fx + Math.cos(a) * 146;
                const tipY = fy + 16 + Math.sin(a) * 20;
                const side = Math.sin(a) * 7;
                VfxDraw.withAlpha(g, 0.62 + 0.16 * (1 - blurRatio), () => {
                    g.drawPoly(0, 0, [fx, fy + 14, tipX - side, tipY - 4, tipX + side, tipY + 5, fx, fy + 18], '#110C1B');
                });
            }
            // Downrod & motor hub silhouette
            g.drawRect(fx - 4, fy - 30, 8, 44, '#110C1B');
            g.drawPath(fx - 20, fy + 8, roundRectPath(40, 14, 7), { fillStyle: '#1E162B' }, { strokeStyle: '#090612', lineWidth: 1.5 });
        }

        // Drifting Midground (1.0x) & Foreground (1.09x) Warm Midnight Dust Motes
        for (let i = 0; i < 24; i++) {
            const isFg = i >= 14;
            const seed = i * 137.5;
            const pxOff = isFg ? fgOx : ox;
            const pyOff = isFg ? fgOy : oy;
            const mx = ((seed * 17 + this._time * (9 + (i % 5) * 2.5 + this._fanSpinSpeed * 4.4)) % (MOSQ_WORLD_W - 120)) + 60 + pxOff;
            const my = ((seed * 29 + Math.sin(this._time * 0.9 + i) * 36) % (MOSQ_WORLD_H - 180)) + 90 + pyOff;
            if (mx < -10 || mx > W + 10 || my < -10 || my > H + 10) continue;
            const twinkle = 0.22 + 0.32 * (0.5 + 0.5 * Math.sin(this._time * 2.4 + i));
            const nearLamp = Math.hypot(mx - lx, my - ly) < 250;
            const r = (nearLamp ? 2.2 : 1.6) * (isFg ? 1.38 : 1.0);
            VfxDraw.withAlpha(g, nearLamp ? twinkle * 1.4 : twinkle * (isFg ? 0.85 : 0.65), () => {
                g.drawCircle(mx, my, r, nearLamp ? '#FEF08A' : '#BAE6FD');
            });
        }

        // World-Space Animated Ceiling Fan Breeze Ribbons (smoothly fade in/out with fan inertia!)
        if (blurRatio > 0.06) {
            const span = MOSQ_WORLD_W + 320;
            for (let k = 0; k < 8; k++) {
                const worldBx = ((this._time * 285 + k * 295) % span) - 160;
                const worldBy = 170 + (k % 5) * 128 + Math.sin(this._time * 4.2 + k) * 16;
                const bx = worldBx + ox;
                const by = worldBy + oy;
                if (bx < -160 || bx > W + 160 || by < -40 || by > H + 40) continue;
                VfxDraw.withAlpha(g, 0.22 * blurRatio, () => {
                    g.drawLines(0, 0, [bx, by, bx + 54, by + 7, bx + 114, by - 5, bx + 152, by + 2], '#E0F2FE', 2.0);
                });
            }
        }

        // Warm Hover Rim on Clickable In-World Study Lamp, Dining Pendant Globe & Dining Wall Switch!
        if (this._phase === 'play' && !this._ui.hoverId) {
            const hoverPulse = 0.65 + 0.35 * Math.sin(this._time * 9);
            if (Math.hypot(aimW.x - STUDY_LAMP_X, aimW.y - STUDY_LAMP_Y) < 68 || Math.hypot(aimW.x - 122, aimW.y - 600) < 64) {
                VfxDraw.withAlpha(g, 0.88 * hoverPulse, () => {
                    g.drawPath(ox + 74, oy + 557, roundRectPath(96, 84, 10), undefined, { strokeStyle: LAMP_BRIGHT, lineWidth: 3.0 });
                });
                this._drawRoundKeyBadge(g, ox + 174, oy + 560, 'L', LAMP_BRIGHT, COMIC_INK);
            } else if (
                Math.hypot(aimW.x - DINING_LAMP_X, aimW.y - DINING_LAMP_Y) < 78 ||
                Math.hypot(aimW.x - DINING_LAMP_X, aimW.y - 135) < 92
            ) {
                const dlx = DINING_LAMP_X + ox;
                const dly = 122 + oy;
                VfxDraw.withAlpha(g, 0.9 * hoverPulse, () => {
                    g.drawCircle(dlx, dly, 82, undefined, LAMP_BRIGHT, 3.0);
                });
                this._drawRoundKeyBadge(g, dlx + 74, dly + 42, 'L', LAMP_BRIGHT, COMIC_INK);
            } else if (Math.hypot(aimW.x - 1955, aimW.y - 460) < 54) {
                const swx = 1940 + ox;
                const swy = 436 + oy;
                VfxDraw.withAlpha(g, 0.9 * hoverPulse, () => {
                    g.drawPath(swx - 4, swy - 4, roundRectPath(38, 56, 9), undefined, { strokeStyle: LAMP_BRIGHT, lineWidth: 3.0 });
                });
                this._drawRoundKeyBadge(g, swx + 15, swy - 16, 'L', LAMP_BRIGHT, COMIC_INK);
            }
        }

        // Contextual Cactus Thorn Warning Icon ONLY when bare-hand aiming near cactus stem/body
        const cxPos = CACTUS_WORLD_X + ox;
        const cyPos = CACTUS_WORLD_Y + oy;
        const nearCactus =
            isPointOnCactus(aimW.x, aimW.y) ||
            (Math.abs(aimW.x - CACTUS_WORLD_X) < 98 && aimW.y >= CACTUS_WORLD_Y - 155 && aimW.y <= CACTUS_WORLD_Y + 95);
        if (this._phase === 'play' && this._model.weapon === 'hands' && nearCactus) {
            const bob = Math.sin(this._time * 10) * 3;
            const onHazard = isPointOnCactus(aimW.x, aimW.y);
            UiIcons.drawWarningTri(g, cxPos - 4, cyPos - 134 + bob, 13, onHazard ? LED_RED : '#F59E0B');
        }
    }

    private _drawTripoMosquito(g: Laya.Graphics, m: MosquitoEntity, ox: number, oy: number): void {
        const isQueen = m.kind === 'queen';
        const isArmor = m.kind === 'armored';
        const isSwift = m.kind === 'swift' || m.kind === 'gnat';
        const takingOff = m.state === 'perch' && m.stateTimer > 0 && m.stateTimer <= 0.45;
        const takeoffU = takingOff ? 1 - m.stateTimer / 0.45 : 0;
        const shiverX = takingOff ? Math.sin(this._time * 62 + m.id * 3.1) * (1.8 + takeoffU * 3.2) : 0;
        const shiverY = takingOff ? Math.cos(this._time * 54 + m.id * 1.7) * (1.2 + takeoffU * 2.0) : 0;
        const sx = m.x + ox + shiverX;
        const sy = m.y + oy + shiverY;
        const cullPad = isQueen ? 210 : 140;
        if (sx < -cullPad || sx > W + cullPad || sy < -cullPad || sy > H + cullPad) return;

        const queenPhase2 = isQueen && m.hp <= Math.max(2, Math.floor(m.maxHp * 0.45));
        const baseSize = isQueen ? 160 : isArmor ? 104 : isSwift ? 72 : 84;
        const diveScale = m.state === 'dive' ? 1 + m.diveProgress * 0.72 : 1;
        const bloatedScale = m.bloated ? 1.32 : 1;
        const size = baseSize * diveScale * bloatedScale;

        // Shrinking On-Screen Dive Telegraph Ring + Subtle Aim Cone (crimson wind-up 0..0.32 -> golden parry brackets 0.32..1.0)!
        if (m.state === 'dive') {
            const p = Math.max(0, Math.min(1, m.diveProgress));
            const ready = p >= COUNTER_WINDOW_PROGRESS;
            const rMin = isQueen ? 44 : 24;
            const rMax = isQueen ? 114 : 72;
            const ringR = rMax - (rMax - rMin) * p;

            // Subtle directional dive aim cone pointing along live dive velocity toward view center
            let dirX = m.vx;
            let dirY = m.vy;
            let dirLen = Math.hypot(dirX, dirY);
            if (dirLen < 1) {
                dirX = this._camX - m.x;
                dirY = this._camY - m.y;
                dirLen = Math.hypot(dirX, dirY) || 1;
            }
            const ux = dirX / dirLen;
            const uy = dirY / dirLen;
            const nx = -uy;
            const ny = ux;
            const coneLen = (isQueen ? 96 : 64) * (0.75 + p * 0.55);
            const coneHalf = (isQueen ? 34 : 22) * (1.15 - p * 0.35);
            const tipX = sx + ux * coneLen;
            const tipY = sy + uy * coneLen;
            const c1x = tipX + nx * coneHalf;
            const c1y = tipY + ny * coneHalf;
            const c2x = tipX - nx * coneHalf;
            const c2y = tipY - ny * coneHalf;
            const coneFill = ready ? '#FDE047' : '#F43F5E';
            const coneAlpha = ready ? 0.13 + Math.sin(this._time * 24) * 0.04 : 0.1 + (p / COUNTER_WINDOW_PROGRESS) * 0.1;
            VfxDraw.withAlpha(g, coneAlpha, () => {
                g.drawPoly(0, 0, [sx, sy, c1x, c1y, c2x, c2y], coneFill);
            });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawLine(sx, sy, c1x, c1y, coneFill, 1.5);
                g.drawLine(sx, sy, c2x, c2y, coneFill, 1.5);
            });

            // Inner bite-impact threshold guide ring
            VfxDraw.withAlpha(g, 0.32, () => {
                g.drawCircle(sx, sy, rMin, undefined, ready ? '#FEF08A' : '#FCA5A5', 1.5);
            });

            if (!ready) {
                // Phase 1 (0..0.32): Crimson fill + shrinking crimson warning ring
                const fillRatio = p / COUNTER_WINDOW_PROGRESS;
                VfxDraw.withAlpha(g, 0.08 + fillRatio * 0.13, () => {
                    g.drawCircle(sx, sy, ringR, '#F43F5E');
                });
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(sx, sy, ringR, undefined, LED_RED, 2.5);
                });
            } else {
                // Phase 2 (0.32..1.0): Golden counter-parry ring + 4 bold counter-parry corner brackets!
                const urgentPulse = p > 0.8 ? 0.72 + 0.28 * Math.sin(this._time * 36) : 0.92;
                const col = p > 0.85 && Math.sin(this._time * 36) > 0.3 ? '#FFFFFF' : '#FDE047';
                VfxDraw.withAlpha(g, 0.14 * urgentPulse, () => {
                    g.drawCircle(sx, sy, ringR, '#FDE047');
                });
                VfxDraw.withAlpha(g, urgentPulse, () => {
                    g.drawCircle(sx, sy, ringR, undefined, col, 2.8);
                    const bR = ringR + 5;
                    const arm = isQueen ? 14 : 10;
                    const corners: Array<[number, number]> = [
                        [-1, -1],
                        [1, -1],
                        [1, 1],
                        [-1, 1],
                    ];
                    for (const [cxS, cyS] of corners) {
                        const bx = sx + cxS * bR * 0.72;
                        const by = sy + cyS * bR * 0.72;
                        const pts = [bx - cxS * arm, by, bx, by, bx, by - cyS * arm];
                        g.drawLines(0, 0, pts, COMIC_INK, 5.2);
                        g.drawLines(0, 0, pts, col, 2.8);
                    }
                });
            }
        }

        // Fiery amber 2-dot wing/speed trail behind airborne swift mosquitoes!
        if (m.kind === 'swift' && m.state !== 'perch' && m.state !== 'stunned') {
            const spd = Math.hypot(m.vx, m.vy);
            if (spd > 65) {
                const tx = -m.vx / spd;
                const ty = -m.vy / spd;
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawCircle(sx + tx * 15, sy + ty * 15, 4.2, '#FB923C');
                    g.drawCircle(sx + tx * 15, sy + ty * 15, 2.0, '#FEF08A');
                });
                VfxDraw.withAlpha(g, 0.3, () => {
                    g.drawCircle(sx + tx * 28, sy + ty * 28, 2.8, '#F97316');
                });
            }
        }

        // Soft offset wall-cast depth shadow beneath ALL bugs (converges smoothly under the bug as it lands!)
        const alt = this._bugAltitude.get(m.id) ?? (m.state === 'perch' ? 0 : 1);
        const activeLampX = this._model.lampWarmOn ? STUDY_LAMP_X : DINING_LAMP_X;
        const activeLampY = this._model.lampWarmOn ? STUDY_LAMP_Y : DINING_LAMP_Y;
        const ldx = m.x - activeLampX;
        const ldy = m.y - activeLampY;
        const lLen = Math.hypot(ldx, ldy) || 1;
        const castX = 3 + ((ldx / lLen) * 16 + 6) * alt;
        const castY = (isQueen ? 18 : 11) + (Math.max(10, (ldy / lLen) * 14 + 22)) * alt;
        const shRad = (isQueen ? 21 : 9.5) * (1 + alt * 0.36);
        const shAlpha = Math.max(0.11, 0.34 - alt * 0.13);
        if (alt > 0.14) {
            VfxDraw.withAlpha(g, shAlpha * 0.45, () => {
                g.save();
                g.translate(sx + castX, sy + castY);
                g.scale(1.12 + alt * 0.12, 0.5 + alt * 0.08);
                g.drawCircle(0, 0, shRad * 1.38, '#05070E');
                g.restore();
            });
        }
        VfxDraw.withAlpha(g, shAlpha, () => {
            g.save();
            g.translate(sx + castX, sy + castY);
            g.scale(1.0 + alt * 0.1, 0.48 + alt * 0.06);
            g.drawCircle(0, 0, shRad, '#090B14');
            g.restore();
        });

        // Faint high-contrast rim highlight around airborne mosquitoes in Blackout so dark-room hunting stays crisp & thrilling!
        if (this._model.hasMutator('blackout') && m.state !== 'perch') {
            const aimW = this._screenToWorld(this._reticleX, this._reticleY);
            const inBeam = this._phase === 'play' && Math.hypot(m.x - aimW.x, m.y - aimW.y) < 185;
            const rimR = (isQueen ? 36 : isArmor ? 22 : 16) * Math.min(1.3, diveScale);
            const rimCol = m.state === 'dive' ? '#FEF08A' : inBeam ? '#FFFBEB' : '#BAE6FD';
            VfxDraw.withAlpha(g, inBeam ? 0.24 : 0.13, () => {
                g.drawCircle(sx, sy, rimR * 1.28, rimCol);
            });
            VfxDraw.withAlpha(g, inBeam ? 0.56 : 0.32, () => {
                g.drawCircle(sx, sy, rimR, undefined, rimCol, 1.8);
            });
        }

        // Pause wing flaps cleanly on perch (frameIdx = 0); twitch rapidly during 0.45s takeoff telegraph!
        const frameIdx =
            m.state === 'perch'
                ? takingOff
                    ? Math.floor(this._time * 38) % 2
                    : 0
                : Math.floor(Math.abs(m.wingPhase * 0.55)) % 6;
        const key = isArmor || isQueen ? `mosq_arm_${frameIdx}` : `mosq_${frameIdx}`;
        const flipX = m.vx < -15;
        const tilt = m.state === 'perch' ? 0 : Math.max(-0.35, Math.min(0.35, m.vx * 0.001));
        const tint =
            m.flashTimer > 0
                ? '#FFFFFF'
                : m.bloated
                  ? '#FCA5A5'
                  : queenPhase2
                    ? '#FDA4AF'
                    : m.kind === 'swift'
                      ? '#FDBA74'
                      : m.kind === 'gnat'
                        ? '#FDE047'
                        : null;
        // Ruby-bellied Blood-Bloated Pinata glow orb!
        if (m.bloated) {
            const bPulse = 1 + Math.sin(this._time * 11 + m.id) * 0.12;
            const bellyR = 13.5 * diveScale * bPulse;
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawCircle(sx, sy + 5, bellyR * 1.55, '#F43F5E');
            });
            g.drawCircle(sx, sy + 6, bellyR, '#DC2626', '#450A0A', 2.2);
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawCircle(sx - bellyR * 0.3, sy + 6 - bellyR * 0.28, Math.max(2.2, bellyR * 0.28), '#FECDD3');
            });
        }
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
            tint
        );
        if (!drew) g.drawCircle(sx, sy, 12 * diveScale, isQueen ? LED_RED : PLUM_WOOD, COMIC_INK, 2);

        // 0.45s rapid buzz-shiver takeoff telegraph vibration arcs!
        if (takingOff) {
            VfxDraw.withAlpha(g, 0.55 + takeoffU * 0.4, () => {
                g.drawLines(0, 0, [sx - 20, sy - 10, sx - 25, sy, sx - 20, sy + 10], '#FEF08A', 2.0);
                g.drawLines(0, 0, [sx + 20, sy - 10, sx + 25, sy, sx + 20, sy + 10], '#FEF08A', 2.0);
            });
        } else if (m.state === 'perch' && this._phase === 'play' && this._model.weapon === 'hands' && !isQueen) {
            // Subtle emerald stealth-kill cue when bare hands are equipped on a perched bug!
            const pulse = 0.55 + 0.35 * Math.sin(this._time * 6 + m.id);
            VfxDraw.withAlpha(g, pulse, () => {
                g.drawCircle(sx, sy - 26, 4.2, '#4ADE80', COMIC_INK, 1.4);
                g.drawLines(0, 0, [sx - 12, sy - 26, sx - 7, sy - 26], '#86EFAC', 1.6);
                g.drawLines(0, 0, [sx + 7, sy - 26, sx + 12, sy - 26], '#86EFAC', 1.6);
            });
        }

        // Razor-sharp 4-point comic cross-star glint (✦) synced to COUNTER_WINDOW_PROGRESS!
        if (m.state === 'dive' && m.diveProgress >= COUNTER_WINDOW_PROGRESS) {
            const eyeX = sx + (flipX ? -size * 0.035 : size * 0.035);
            const eyeY = sy - size * 0.125;
            this._drawComicEyeGlint(g, eyeX, eyeY, size, m.diveProgress);
        }

        // Decoupled Pass A — Persistent Identity Emblems (Queen crown & Armored segmented HP/shield pips up to 3-HP N14+!)
        const crownY = sy - size * 0.48;
        if (isQueen) {
            UiIcons.drawCrown(g, sx, crownY, (queenPhase2 ? 15 : 13) * Math.min(1.25, diveScale), LAMP_BRIGHT, COMIC_INK);
            if (m.state === 'perch' || m.state === 'stunned') {
                UiIcons.drawCrosshair(g, sx, sy, 18, LAMP_BRIGHT);
            }
        } else if (isArmor) {
            const scaleClamp = Math.min(1.25, diveScale);
            if (m.hp > 1) {
                UiIcons.drawShield(g, sx + 32 * scaleClamp, sy - 22, 10.5, m.hp >= 3 ? '#93C5FD' : '#CBD5E1', COMIC_INK);
            }
            // Segmented HP / shell pips cleanly readable for both 2-HP and N14+ 3-HP armored shells!
            const totalPips = Math.max(2, m.maxHp);
            const pipW = 10;
            const pipH = 5.5;
            const pipGap = 3.5;
            const rowW = totalPips * pipW + (totalPips - 1) * pipGap;
            const px0 = sx - rowW * 0.5;
            const py = sy + 27 * scaleClamp;
            for (let pi = 0; pi < totalPips; pi++) {
                const filled = pi < m.hp;
                const fillCol = !filled ? '#1E293B' : pi === 0 ? '#FB923C' : pi >= 2 ? '#93C5FD' : '#E2E8F0';
                g.drawPath(
                    px0 + pi * (pipW + pipGap),
                    py,
                    roundRectPath(pipW, pipH, 2.5),
                    { fillStyle: fillCol },
                    { strokeStyle: COMIC_INK, lineWidth: 1.5 }
                );
            }
        }

        // Decoupled Pass B — Transient State Emblems (drawn for ALL kinds so Queens & Armored show Dive & Stun cues!)
        if (m.state === 'dive') {
            const ready = m.diveProgress >= COUNTER_WINDOW_PROGRESS;
            const badgeY = isQueen ? crownY - 24 : sy - Math.round(38 * (0.88 + diveScale * 0.2));
            if (ready) UiIcons.drawBolt(g, sx, badgeY, isQueen ? 11.5 : 10, LAMP_BRIGHT);
            else UiIcons.drawWarningTri(g, sx, badgeY, isQueen ? 11 : 9.5, LED_RED);
        } else if (m.state === 'stunned') {
            const orbitR = isQueen ? 38 : 22;
            const starY = isQueen ? sy - size * 0.32 : sy - 34;
            const starR = isQueen ? 7.6 : 6.5;
            for (let i = 0; i < 3; i++) {
                const a = this._time * 6 + (i * Math.PI * 2) / 3;
                UiIcons.drawStar(g, sx + Math.cos(a) * orbitR, starY + Math.sin(a) * (isQueen ? 10 : 7), starR, true, COMIC_INK, LAMP_BRIGHT);
            }
        }
    }

    /** Razor-sharp 4-point comic cross-star glint (✦) at the mosquito's eyes — zero halo ring! */
    private _drawComicEyeGlint(g: Laya.Graphics, cx: number, cy: number, mosqSize: number, diveProgress: number): void {
        const since = Math.max(0, diveProgress - COUNTER_WINDOW_PROGRESS);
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

    /** 2-stage elastic slap follow-through: ~120ms punchy impact compression hold -> smooth elastic recoil overshoot -> settle bounce! */
    private _evalSlapState(a: number): { posT: number; squashX: number; squashY: number; kickRot: number } {
        if (a <= 0.001) return { posT: 0, squashX: 1, squashY: 1, kickRot: 0 };
        const t = 1 - Math.max(0, Math.min(1, a));
        // Stage 0: Punchy ~117ms impact peak & wall-slam compression hold (0..38%) so claps & slams read clearly!
        if (t < 0.38) {
            const p = t / 0.38;
            const compress = Math.sin((1 - p * 0.58) * Math.PI * 0.5);
            return {
                posT: 1.0,
                squashX: 1 + 0.16 * compress,
                squashY: 1 - 0.16 * compress,
                kickRot: -0.095 * compress,
            };
        }
        // Stages 1 & 2: Smooth damped spring release -> recoil overshoot -> rest (0)
        const u = (t - 0.38) / 0.62;
        const decay = Math.exp(-3.0 * u);
        const win = 1 - u * u * u * u;
        const posT = decay * Math.cos(u * Math.PI * 1.95) * win;
        const reboundStretch = Math.sin(u * Math.PI * 1.95) * decay * win * 0.11;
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
        const m = this._tmpMat;
        m.identity();
        m.translate(-w * 0.5, -h * 0.5);
        m.scale(scaleX, scaleY);
        if (Math.abs(rotation) > 0.001) m.rotate(rotation);
        m.translate(cx, cy);
        g.drawTexture(tex, 0, 0, w, h, m, 1);
    }

    /** Helper to draw a cute cartoon band-aid plaster (used on cactus-stunned hands & reticle!). */
    private _drawBandAid(g: Laya.Graphics, cx: number, cy: number, scale = 1, flash = 0): void {
        g.save();
        g.translate(cx, cy);
        g.rotate(-0.42);
        g.scale(scale, scale);
        const fill = flash > 0.2 ? '#FFF1F2' : '#FCD34D';
        const pad = flash > 0.2 ? '#FFFFFF' : '#FEF3C7';
        g.drawPath(-16, -6, roundRectPath(32, 12, 6), { fillStyle: fill }, { strokeStyle: COMIC_INK, lineWidth: 2.0 });
        g.drawRect(-6, -4.5, 12, 9, pad, COMIC_INK, 1.0);
        // Tiny cross plaster overlap
        g.rotate(1.42);
        g.drawPath(-14, -5.5, roundRectPath(28, 11, 5.5), { fillStyle: fill }, { strokeStyle: COMIC_INK, lineWidth: 1.8 });
        g.drawRect(-5, -4, 10, 8, pad, COMIC_INK, 0.9);
        g.restore();
    }

    /** Cuphead × WarioWare curved slash arcs replacing flat lines: Book gold crescent, Zapper cyan arc, Hands twin converging clap arcs! */
    private _drawSwipeSmear(g: Laya.Graphics, ax: number, ay: number): void {
        const swipeSpd = Math.hypot(this._reticleVx, this._reticleVy);
        const fastT = swipeSpd > 520 ? Math.min(1, (swipeSpd - 520) / 720) : 0;
        const slapT = this._slapAnim > 0.48 ? this._slapSmear * ((this._slapAnim - 0.48) / 0.52) : 0;
        const strength = Math.max(fastT * 0.75, slapT);
        if (strength <= 0.06) return;

        let ux = this._lastSwipeDirX;
        let uy = this._lastSwipeDirY;
        if (fastT * 0.75 >= slapT && swipeSpd > 1) {
            ux = this._reticleVx / swipeSpd;
            uy = this._reticleVy / swipeSpd;
        }
        const ang = Math.atan2(uy, ux);

        VfxDraw.withAlpha(g, Math.min(0.86, strength * 0.88), () => {
            if (this._model.weapon === 'hands') {
                // Twin converging clap-pressure crescent arcs pinching inward onto (ax, ay)!
                const spread = 66 - slapT * 26;
                const arcR = 46 + strength * 16;
                const outerCol = this._model.feverTimer > 0 || this._lastSlapCounter ? '#FDE047' : '#D6CBB8';
                VfxDraw.drawSlashArc(
                    g,
                    ax - spread * 0.35,
                    ay,
                    arcR,
                    Math.PI * 0.62,
                    Math.PI * 1.38,
                    outerCol,
                    PAPER_CREAM,
                    14,
                    10 + strength * 8
                );
                VfxDraw.drawSlashArc(
                    g,
                    ax + spread * 0.35,
                    ay,
                    arcR,
                    -Math.PI * 0.38,
                    Math.PI * 0.38,
                    outerCol,
                    PAPER_CREAM,
                    14,
                    10 + strength * 8
                );
            } else if (this._model.weapon === 'zapper') {
                // Crackling cyan electric crescent arc + jagged lightning rim spark!
                const arcR = 72 + strength * 22;
                const cx = ax - ux * 36;
                const cy = ay - uy * 36;
                VfxDraw.drawSlashArc(g, cx, cy, arcR, ang - 1.05, ang + 1.05, '#0284C7', '#ECFEFF', 16, 14 + strength * 10);
                const x1 = cx + Math.cos(ang - 0.85) * arcR;
                const y1 = cy + Math.sin(ang - 0.85) * arcR;
                const x2 = cx + Math.cos(ang + 0.85) * arcR;
                const y2 = cy + Math.sin(ang + 0.85) * arcR;
                VfxDraw.drawLightning(g, x1, y1, x2, y2, '#38BDF8', '#FFFFFF', 5, 11, Math.floor(this._time * 42), 2.6);
            } else {
                // Heavy Cuphead cream/gold sweeping arc for Book!
                const arcR = 80 + strength * 26;
                const cx = ax - ux * 42;
                const cy = ay - uy * 42;
                VfxDraw.drawSlashArc(
                    g,
                    cx,
                    cy,
                    arcR,
                    ang - 1.18,
                    ang + 1.18,
                    this._model.feverTimer > 0 ? '#FB923C' : '#F59E0B',
                    PAPER_CREAM,
                    18,
                    18 + strength * 14
                );
            }
        });
    }

    private _drawFirstPersonWeapon(g: Laya.Graphics): void {
        const rx = this._reticleX;
        const ry = this._reticleY;
        const slap = this._evalSlapState(this._slapAnim);
        const clapT = slap.posT;
        const isContact = clapT > 0.52;
        // Lock slammed weapon & starburst to _slapImpactX/Y during impact hold & hitstop, blending back smoothly on rebound!
        const impactLock = isContact || this._hitStop > 0 ? 1 : this._slapAnim > 0.001 ? Math.max(0, Math.min(1, clapT / 0.52)) : 0;
        const targetX = rx + (this._slapImpactX - rx) * impactLock;
        const targetY = ry + (this._slapImpactY - ry) * impactLock;
        const burstX = this._slapImpactX;
        const burstY = this._slapImpactY;
        const blockedShake = this._cactusBlockedFlash > 0 ? Math.sin(this._time * 68) * 14 * this._cactusBlockedFlash : 0;
        const stunWiggle = (this._model.handStunTimer > 0 ? Math.sin(this._time * 42) * 18 : 0) + blockedShake;

        // 120ms spring slide-up weapon-equip bounce!
        const equipY = this._weaponEquipAnim > 0 ? (1 - easeOutBack(1 - this._weaponEquipAnim)) * 96 : 0;
        const equipRot = this._weaponEquipAnim > 0 ? this._weaponEquipAnim * 0.16 : 0;

        // Focus poised pull-back anticipation pose (driven by smooth _focusBlend) + Hold-to-Charge pull-back wind-up pose (>= 0.07s)!
        const fb = this._focusBlend;
        const chargeWind =
            this._phase === 'play' && this._chargeHolding && this._chargeSec >= 0.07 && !isContact && this._model.handStunTimer <= 0
                ? Math.min(1, (this._chargeSec - 0.07) / 0.28)
                : 0;
        const liveChargeRatio = this._chargeHolding && this._chargeSec >= 0.08 ? Math.max(0, Math.min(1, (this._chargeSec - 0.11) / 0.25)) : 0;
        const chargeReady = chargeWind > 0 && this._model.isChargedPower(this._model.weapon, liveChargeRatio);
        const focusTremor =
            (fb > 0.05 ? Math.sin(this._time * 22) * 1.4 * fb : 0) +
            (chargeWind > 0 ? Math.sin(this._time * (38 + chargeWind * 28)) * (1.8 + chargeWind * 3.6) : 0);

        // Gentle organic idle breathing (vertical float, subtle ±1° sway & ±1.2% breath scale)
        const breathBob = Math.sin(this._time * 2.7) * 5.5 * (1 - fb * 0.45);
        const breathRot = Math.sin(this._time * 1.9 + 0.6) * 0.017;
        const breathScale = 1 + Math.sin(this._time * 2.7) * 0.012;
        const tilt = this._weaponTilt;

        if (this._phase === 'play') {
            this._drawSwipeSmear(g, this._slapAnim > 0.48 ? burstX : rx, this._slapAnim > 0.48 ? burstY : ry);
        }

        if (this._model.weapon === 'hands') {
            const isClapped = isContact;
            const isAnticipating =
                !isClapped &&
                this._slapBuffer > 0 &&
                this._slapCooldown > 0 &&
                this._slapCooldown <= 0.09 &&
                this._model.handStunTimer <= 0;
            const isRebounding = !isClapped && clapT > 0.14;
            const useMid = (isAnticipating || isRebounding) && Boolean(this._atlas.get('hands_mid'));
            const key = isClapped ? 'hands_clap' : useMid ? 'hands_mid' : 'hands_open';
            const reachT = Math.max(0, isAnticipating ? Math.max(clapT, 0.34) : clapT);
            // Smoothly interpolate from idle bottom stance right onto (targetX, targetY) + pull-back wind-up pose on hold!
            const idleX = W * 0.5 + (rx - W * 0.5) * 0.42;
            const idleY = H - 165 + (ry - H * 0.5) * 0.24 + breathBob - fb * 16 + chargeWind * 34;
            const clapY = Math.max(targetY + 62, Math.min(H - 130, targetY + 86));
            const clapHalfH = Math.max(202, Math.min(258, H - clapY - 56));
            const handH = isClapped ? clapHalfH * 2 : useMid ? 445 + reachT * 46 : 395 + reachT * 24 + chargeWind * 20;
            const handW = isClapped ? handH * 3.62 : useMid ? 920 : 1260 - reachT * 180 - fb * 78 + chargeWind * 195;
            const drawX = idleX + (targetX - idleX) * reachT + stunWiggle + focusTremor;
            const drawY = idleY + (clapY - idleY) * reachT + (clapT < 0 ? -clapT * 26 : 0) + equipY;
            const handRot = tilt * (isClapped ? 0.52 : 0.85) + breathRot + slap.kickRot * 0.45 + equipRot * 0.5;
            const sx = slap.squashX * (isClapped ? 1 : breathScale * (1 + chargeWind * 0.05));
            const sy = slap.squashY * (isClapped ? 1 : breathScale * (1 - chargeWind * 0.04));

            if (chargeReady && !isClapped) {
                VfxDraw.withAlpha(g, 0.26 + Math.sin(this._time * 24) * 0.1, () => {
                    g.drawCircle(drawX - 180, drawY - 40, 58, '#FACC15');
                    g.drawCircle(drawX + 180, drawY - 40, 58, '#FACC15');
                });
            }
            this._drawWeaponTransformed(g, key, drawX, drawY, handW, handH, handRot, sx, sy);
            if (this._model.handStunTimer > 0) {
                this._drawBandAid(g, drawX - 96, drawY - 46, 1.35, this._cactusBlockedFlash);
                this._drawBandAid(g, drawX + 96, drawY - 46, 1.35, this._cactusBlockedFlash);
            }
            if (isClapped) {
                if (this._lastSlapHit) {
                    // Punchy 12-ray comic starburst locked to exact impact point!
                    const rays = 12;
                    for (let k = 0; k < rays; k++) {
                        const a = (k * Math.PI * 2) / rays + 0.14;
                        const r0 = k % 2 === 0 ? 40 : 48;
                        const r1 = (k % 2 === 0 ? 114 : 84) * (this._lastSlapCounter ? 1.18 : 1.0);
                        g.drawLine(burstX + Math.cos(a) * r0, burstY + Math.sin(a) * r0, burstX + Math.cos(a) * r1, burstY + Math.sin(a) * r1, COMIC_INK, k % 2 === 0 ? 6.2 : 4.2);
                        g.drawLine(
                            burstX + Math.cos(a) * r0,
                            burstY + Math.sin(a) * r0,
                            burstX + Math.cos(a) * r1,
                            burstY + Math.sin(a) * r1,
                            this._lastSlapCounter ? '#FDE047' : k % 2 === 0 ? '#FEF08A' : '#FFFFFF',
                            k % 2 === 0 ? 3.5 : 2.2
                        );
                    }
                } else {
                    // Faint wispy air-puff lines locked to exact clap point on empty-air miss!
                    VfxDraw.withAlpha(g, 0.42, () => {
                        for (let k = 0; k < 6; k++) {
                            const a = (k * Math.PI) / 3 + 0.25;
                            g.drawLine(burstX + Math.cos(a) * 38, burstY + Math.sin(a) * 38, burstX + Math.cos(a) * 68, burstY + Math.sin(a) * 68, PAPER_CREAM, 2.2);
                        }
                    });
                }
            }
        } else if (this._model.weapon === 'book') {
            // Ergonomic ready pose + Focus & Hold-to-Charge cock-back wind-up pose!
            const isSlam = isContact;
            const idleX = Math.min(W - 148, Math.max(W * 0.55, rx + 135)) + fb * 18 + chargeWind * 46 + focusTremor;
            const idleY = Math.min(H - 132, Math.max(H * 0.52, ry + 112)) + breathBob + fb * 12 + chargeWind * 28;
            const bx = idleX + (targetX - idleX) * clapT + blockedShake;
            const by = idleY + (targetY - idleY) * clapT + equipY;
            const bSize = isSlam ? 310 : 255 + chargeWind * 14;
            const bRot = (isSlam ? -0.06 : 0.14 + fb * 0.14 + chargeWind * 0.28) + tilt + breathRot + slap.kickRot + equipRot;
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
            // Ergonomic Electric Zapper + Focus & Hold-to-Charge pull-back wind-up + overcharge arcs!
            const isSlam = isContact;
            const idleX = Math.min(W - 144, Math.max(W * 0.55, rx + 132)) + fb * 18 + chargeWind * 42 + focusTremor;
            const idleY = Math.min(H - 134, Math.max(H * 0.52, ry + 108)) + breathBob + fb * 10 + chargeWind * 26;
            const zx = idleX + (targetX - idleX) * clapT + blockedShake;
            const zy = idleY + (targetY - idleY) * clapT + equipY;
            const zSize = isSlam ? 320 : 265 + chargeWind * 14;
            const zRot = (isSlam ? -0.08 : 0.16 + fb * 0.13 + chargeWind * 0.26) + tilt + breathRot + slap.kickRot + equipRot;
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
                VfxDraw.drawLightning(g, burstX - 56, burstY - 28, burstX + 56, burstY + 20, '#38BDF8', '#FFFFFF', 6, 16, Math.floor(this._time * 36), 4.2);
            } else if (chargeReady || Math.sin(this._time * 18) > 0.65) {
                VfxDraw.withAlpha(g, chargeReady ? 0.95 : 0.72, () => {
                    VfxDraw.drawLightning(g, zx - 32, zy - 48, zx + 28, zy - 10, chargeReady ? '#FACC15' : '#38BDF8', '#ECFEFF', 4, 11, Math.floor(this._time * 28), chargeReady ? 3.0 : 2.2);
                });
            }
        }
    }

    /** Clap Fever subtle animated golden sparkle rim at top/bottom screen corners (all alphas strictly <= 0.20). */
    private _drawFeverCornerShimmer(g: Laya.Graphics): void {
        const feverFade = Math.min(1, this._model.feverTimer / 0.5);
        const rimAlpha = (0.09 + Math.sin(this._time * 8) * 0.03) * feverFade;
        VfxDraw.withAlpha(g, rimAlpha, () => {
            g.drawRect(0, 0, W, 5, LAMP_BRIGHT);
            g.drawRect(0, H - 5, W, 5, LAMP_BRIGHT);
            g.drawRect(0, 0, 5, H, LAMP_BRIGHT);
            g.drawRect(W - 5, 0, 5, H, LAMP_BRIGHT);
        });

        const corners: ReadonlyArray<[number, number, number, number]> = [
            [0, 0, 1, 1],
            [W, 0, -1, 1],
            [0, H, 1, -1],
            [W, H, -1, -1],
        ];
        const sparkleOffsets: ReadonlyArray<[number, number]> = [
            [24, 18],
            [62, 14],
            [18, 52],
            [96, 28],
        ];
        for (let ci = 0; ci < corners.length; ci++) {
            const [cx, cy, sx, sy] = corners[ci];
            const pulse = 0.72 + 0.28 * Math.sin(this._time * 5.2 + ci * 1.57);
            // Soft outer & inner golden corner sheen wedges
            VfxDraw.withAlpha(g, 0.068 * pulse * feverFade, () => {
                g.drawPoly(0, 0, [cx, cy, cx + sx * 168, cy, cx, cy + sy * 98], '#F59E0B');
            });
            VfxDraw.withAlpha(g, 0.105 * pulse * feverFade, () => {
                g.drawPoly(0, 0, [cx, cy, cx + sx * 102, cy, cx, cy + sy * 58], '#FEF08A');
            });
            // Crisp golden corner shimmer rim accent bracket
            VfxDraw.withAlpha(g, (0.12 + 0.06 * pulse) * feverFade, () => {
                const bx = cx + sx * 7;
                const by = cy + sy * 7;
                g.drawLines(0, 0, [bx, by + sy * 30, bx, by, bx + sx * 48, by], '#FDE047', 2.4);
            });
            // Animated twinkling 4-point golden corner sparkles (alpha <= 0.19)
            for (let si = 0; si < sparkleOffsets.length; si++) {
                const [oxOff, oyOff] = sparkleOffsets[si];
                const ph = this._time * (4.4 + si * 1.15) + ci * 1.9 + si * 2.3;
                const tw = 0.5 + 0.5 * Math.sin(ph);
                const driftX = Math.sin(ph * 0.55) * 4;
                const driftY = Math.cos(ph * 0.48) * 3;
                const px = cx + sx * (oxOff + driftX);
                const py = cy + sy * (oyOff + driftY);
                const rOut = 3.2 + tw * 4.4;
                const rIn = rOut * 0.26;
                const spAlpha = (0.05 + tw * 0.14) * feverFade;
                VfxDraw.withAlpha(g, spAlpha, () => {
                    g.drawPoly(
                        0,
                        0,
                        [
                            px, py - rOut,
                            px + rIn, py - rIn,
                            px + rOut, py,
                            px + rIn, py + rIn,
                            px, py + rOut,
                            px - rIn, py + rIn,
                            px - rOut, py,
                            px - rIn, py - rIn,
                        ],
                        si % 2 === 0 ? '#FEF08A' : LAMP_BRIGHT
                    );
                    g.drawCircle(px, py, Math.max(1.0, rIn * 0.72), '#FFFBEB');
                });
            }
        }
    }

    /** Crisp golden trailing shimmer dots behind the moving reticle & swatting hands during Clap Fever! */
    private _drawFeverTrailDots(g: Laya.Graphics, layer: 'hand' | 'reticle'): void {
        for (let i = 0; i < this._feverTrailDots.length; i++) {
            const fd = this._feverTrailDots[i];
            if (!fd.active || fd.layer !== layer) continue;
            const p = Math.max(0, Math.min(1, fd.life / fd.maxLife));
            const ease = Math.sqrt(p);
            const sz = fd.size * (0.38 + 0.62 * ease);
            VfxDraw.withAlpha(g, 0.3 * p, () => {
                g.drawCircle(fd.x, fd.y, sz * 1.85, '#F59E0B');
            });
            if (fd.isStar) {
                const rOut = sz * 1.9;
                const rIn = sz * 0.44;
                VfxDraw.withAlpha(g, 0.94 * ease, () => {
                    g.save();
                    g.translate(fd.x, fd.y);
                    g.rotate(fd.rot);
                    g.drawPoly(
                        0,
                        0,
                        [0, -rOut, rIn, -rIn, rOut, 0, rIn, rIn, 0, rOut, -rIn, rIn, -rOut, 0, -rIn, -rIn],
                        '#FDE047',
                        '#B45309',
                        0.9
                    );
                    g.drawCircle(0, 0, Math.max(1.1, sz * 0.44), '#FFFBEB');
                    g.restore();
                });
            } else {
                VfxDraw.withAlpha(g, 0.92 * ease, () => {
                    g.drawCircle(fd.x, fd.y, sz, '#FDE047', '#B45309', 0.85);
                });
                VfxDraw.withAlpha(g, 0.96 * ease, () => {
                    g.drawCircle(fd.x, fd.y, Math.max(1.1, sz * 0.46), '#FFFBEB');
                });
            }
        }
    }

    /** Reactive Lock-On Reticle: color-coded contracting ticks for Cactus Hazard, Silent-Kill, Counter Dive, Zapper Chain & Stun! */
    private _drawReticle(g: Laya.Graphics): void {
        const stunned = this._model.handStunTimer > 0;
        const stunShakeX = stunned ? Math.sin(this._time * 52) * (4.5 + this._cactusBlockedFlash * 5) : 0;
        const rx = this._reticleX + stunShakeX;
        const ry = this._reticleY;
        const wSpec = SLAP_WEAPONS[this._model.weapon];

        // Evaluate cactus hazard FIRST (matching performSlap priority) + 100% truthful unified getEffectiveSlapRadius!
        const liveChargeRatio = this._chargeHolding && this._chargeSec >= 0.08 ? Math.max(0, Math.min(1, (this._chargeSec - 0.11) / 0.25)) : 0;
        let lockState: 'none' | 'stun' | 'cactus' | 'counter' | 'silent' | 'chain' | 'hit' = stunned ? 'stun' : 'none';
        if (!stunned) {
            const aimW = this._screenToWorld(this._reticleX, this._reticleY);
            if (this._model.weapon === 'hands' && isPointOnCactus(aimW.x, aimW.y)) {
                lockState = 'cactus';
            } else {
                const effRadius = this._model.getEffectiveSlapRadius(this._model.weapon, liveChargeRatio);
                let primaryInReach: MosquitoEntity | null = null;
                for (const m of this._model.mosquitoes) {
                    if (!m.alive) continue;
                    const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : m.bloated ? 10 : 0;
                    const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
                    const reach = (effRadius + sizeBonus) * stateMult;
                    if (Math.hypot(m.x - aimW.x, m.y - aimW.y) <= reach) {
                        if (m.state === 'dive' && m.diveProgress >= COUNTER_WINDOW_PROGRESS) {
                            lockState = 'counter';
                            primaryInReach = m;
                            break;
                        }
                        if (!primaryInReach) primaryInReach = m;
                    }
                }
                if (lockState === 'none' && primaryInReach) {
                    if (this._model.weapon === 'hands' && primaryInReach.state === 'perch' && primaryInReach.hp <= 1) {
                        lockState = 'silent';
                    } else if (this._model.weapon === 'zapper') {
                        const isStorm = this._model.hasMutator('thunderstorm');
                        const chargedNow = this._model.isChargedPower('zapper', liveChargeRatio);
                        const chainRadius = ZAPPER_CHAIN_RADIUS + 70 * this._model.getPerkStacks('chain_surge') + (chargedNow ? 80 : 0) + (isStorm ? 60 : 0);
                        const hasChain =
                            ZAPPER_CHAIN_MAX > 0 &&
                            this._model.mosquitoes.some(
                                (o) => o.alive && o !== primaryInReach && Math.hypot(o.x - primaryInReach!.x, o.y - primaryInReach!.y) <= chainRadius
                            );
                        lockState = hasChain ? 'chain' : 'hit';
                    } else {
                        lockState = 'hit';
                    }
                }
            }
        }

        const wantLock = lockState !== 'none' && lockState !== 'stun' && lockState !== 'cactus' ? 1 : 0;
        this._reticleLockLerp += (wantLock - this._reticleLockLerp) * 0.28;

        const retCol =
            lockState === 'stun' || lockState === 'cactus'
                ? LED_RED
                : lockState === 'counter'
                  ? '#FDE047'
                  : lockState === 'silent'
                    ? '#4ADE80'
                    : lockState === 'chain'
                      ? '#38BDF8'
                      : this._killReticleFlash > 0.1 || this._model.feverTimer > 0
                        ? LAMP_BRIGHT
                        : lockState === 'hit'
                          ? '#FEF08A'
                          : PAPER_CREAM;

        const baseR = this._model.focusing ? 14 : 18;
        const contract =
            lockState === 'counter'
                ? 4.2 + Math.sin(this._time * 22) * 1.4
                : lockState === 'silent' || lockState === 'chain'
                  ? 3.8
                  : 2.2;
        const retR = baseR - this._reticleLockLerp * contract;
        const tickLen = lockState === 'counter' ? 10 : 8;
        const lineW =
            lockState === 'counter' || lockState === 'silent' || lockState === 'chain' || lockState === 'cactus' ? 2.4 : 1.8;

        VfxDraw.withAlpha(g, 0.94, () => {
            if (lockState === 'counter') {
                VfxDraw.withAlpha(g, 0.32, () => {
                    g.drawCircle(rx, ry, retR + 5, undefined, '#FDE047', 3.0);
                });
            }
            if (lockState === 'cactus') {
                VfxDraw.withAlpha(g, 0.24 + Math.sin(this._time * 18) * 0.08, () => {
                    g.drawCircle(rx, ry, retR + 4, '#DC2626');
                });
            }
            g.drawCircle(rx, ry, retR, undefined, retCol, lineW);
            g.drawLine(rx - retR - tickLen, ry, rx - retR + 2, ry, retCol, lineW);
            g.drawLine(rx + retR - 2, ry, rx + retR + tickLen, ry, retCol, lineW);
            g.drawLine(rx, ry - retR - tickLen, rx, ry - retR + 2, retCol, lineW);
            g.drawLine(rx, ry + retR - 2, rx, ry + retR + tickLen, retCol, lineW);
            g.drawCircle(rx, ry, lockState === 'counter' ? 2.8 : 2.0, retCol);

            // Diagonal contracting lock brackets on Silent-Kill or Counter-Slap ready!
            if (lockState === 'silent' || lockState === 'counter') {
                const d = retR * 0.78;
                const d2 = d + 6;
                g.drawLine(rx - d2, ry - d2, rx - d, ry - d, retCol, 2.2);
                g.drawLine(rx + d, ry - d, rx + d2, ry - d2, retCol, 2.2);
                g.drawLine(rx - d2, ry + d2, rx - d, ry + d, retCol, 2.2);
                g.drawLine(rx + d, ry + d, rx + d2, ry + d2, retCol, 2.2);
            }
            // Crackling cyan mini-spark ticks on Zapper chain ready!
            if (lockState === 'chain') {
                const j = Math.sin(this._time * 38) * 3.5;
                g.drawLines(0, 0, [rx - retR - 3, ry - retR - 2, rx - retR + 2 + j, ry - retR + 3, rx - retR + 5, ry - retR - 1], '#ECFEFF', 1.8);
                g.drawLines(0, 0, [rx + retR + 3, ry + retR + 2, rx + retR - 2 - j, ry + retR - 3, rx + retR - 5, ry + retR + 1], '#ECFEFF', 1.8);
            }
            // Red thorn X + crimson/amber warning icon when bare hands aim over the cactus!
            if (lockState === 'cactus') {
                g.drawLine(rx - 7, ry - 7, rx + 7, ry + 7, LED_RED, 2.6);
                g.drawLine(rx + 7, ry - 7, rx - 7, ry + 7, LED_RED, 2.6);
                UiIcons.drawWarningTri(g, rx + 21, ry - 20, 10, '#F59E0B');
            }
            // Red blocked X + cartoon band-aid icon when hand is cactus-stunned!
            if (lockState === 'stun') {
                g.drawLine(rx - 7, ry - 7, rx + 7, ry + 7, LED_RED, 2.6);
                g.drawLine(rx + 7, ry - 7, rx - 7, ry + 7, LED_RED, 2.6);
                this._drawBandAid(g, rx + 22, ry + 18, 0.72, this._cactusBlockedFlash);
            }
        });

        // Minimal Focus indicator ONLY while actively draining/recharging
        const focusRatio = this._model.focusEnergy / 100;
        if (this._model.focusing || focusRatio < 0.98) {
            UiKit.drawArcMeter(g, rx, ry, 25, 210, 150, focusRatio, this._model.focusLockout ? '#F87171' : '#93C5FD', PLUM_DEEP, 2.2);
        }
        // Minimal Cooldown / Fever indicator ONLY while cooling down or in Fever (uses effective Fever cooldown!)
        const effCd = Math.max(0.01, this._model.getEffectiveCooldown(this._model.weapon));
        const cdReady = 1 - Math.max(0, Math.min(1, this._slapCooldown / effCd));
        void wSpec;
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

    /** Clean comic edge-arrow + compact sticker badge whenever an off-screen mosquito dives (synced to dynamic zoom pivot!) */
    private _drawOffscreenDiveAlerts(g: Laya.Graphics, cx: number, cy: number): { left: boolean; right: boolean } {
        let left = false;
        let right = false;
        const z = this._zoom;
        const zPivot = this._getZoomPivotScreen(cx, cy);
        const halfX = W * 0.5 - 50;
        const halfY = H * 0.5 - 108;

        for (const m of this._model.mosquitoes) {
            if (!m.alive || m.state !== 'dive') continue;
            const ux0 = m.x + (W * 0.5 - cx);
            const uy0 = m.y + (H * 0.5 - cy);
            const sx = zPivot.x + (ux0 - zPivot.x) * z;
            const sy = zPivot.y + (uy0 - zPivot.y) * z;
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

            const ready = m.diveProgress >= COUNTER_WINDOW_PROGRESS;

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
        // Subtle commercial dual-tone vertical depth + crisp 1px upper highlight bevel
        if (w > 24 && h > 18) {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(x + 2, y + h * 0.56, roundRectPath(w - 4, h * 0.42, Math.max(2, r - 2)), { fillStyle: '#090612' });
            });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawLine(x + Math.max(6, r * 0.65), y + 1.5, x + w - Math.max(6, r * 0.65), y + 1.5, '#FFFFFF', 1.2);
            });
        }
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

    /** Physical digital bedside alarm clock widget: ghost 88:88 LCD, 1Hz blinking :, LED bloom, comic rattle & dual mutators! */
    private _drawAlarmClockWidget(g: Laya.Graphics, x: number, y: number): void {
        const w = 156;
        const h = 58;
        const urgent = this._phase === 'play' && (this._model.bitePercent >= 75 || this._model.noisePercent >= 80);
        const rattleBurst = urgent && Math.sin(this._time * 3.8) > 0.15;
        const rattleRot = rattleBurst ? Math.sin(this._time * 52) * 0.042 : 0;
        const rattleLift = rattleBurst ? -Math.abs(Math.sin(this._time * 26)) * 2.4 : 0;

        g.save();
        g.translate(x + w * 0.5, y + h * 0.5 + rattleLift);
        if (Math.abs(rattleRot) > 0.0005) g.rotate(rattleRot);
        const lx = -w * 0.5;
        const ly = -h * 0.5;

        // Brass top snooze bar + cute stubby rubber feet
        g.drawPath(lx + 46, ly - 5, roundRectPath(64, 9, 4), { fillStyle: LAMP_GOLD }, { strokeStyle: COMIC_INK, lineWidth: 2.2 });
        g.drawPath(lx + 18, ly + h - 2, roundRectPath(16, 7, 3), { fillStyle: COMIC_INK });
        g.drawPath(lx + w - 34, ly + h - 2, roundRectPath(16, 7, 3), { fillStyle: COMIC_INK });
        // Cartoon alarm-clock rattle vibration arcs flanking the snooze bar under urgency!
        if (rattleBurst) {
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawLines(0, 0, [lx + 36, ly - 9, lx + 31, ly - 3, lx + 35, ly + 3], LAMP_BRIGHT, 2.0);
                g.drawLines(0, 0, [lx + 120, ly - 9, lx + 125, ly - 3, lx + 121, ly + 3], LAMP_BRIGHT, 2.0);
            });
        }

        // Cozy plum-wood clock body
        this._drawStickerBox(g, lx, ly, w, h, 14, PLUM_WOOD, 4, urgent ? LED_RED : COMIC_INK, 2.5);
        // Subtle wood upper highlight
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(lx + 8, ly + 3, roundRectPath(w - 16, 6, 3), { fillStyle: PAPER_CREAM });
        });

        // Recessed retro dark LCD window
        g.drawPath(lx + 8, ly + 9, roundRectPath(w - 16, h - 18, 8), { fillStyle: '#120A18' }, { strokeStyle: '#3D2E4F', lineWidth: 1.5 });

        // Left: Moon PNG + N1 (or ∞6)
        UiIcons.drawMoon(g, lx + 24, ly + 29, 9.5, LAMP_BRIGHT, '#120A18');
        const nightTag = this._model.endlessMode ? `∞${this._model.endlessNight}` : `N${this._model.spec.night}`;
        VfxDraw.drawText(g, nightTag, lx + 52, ly + 21, 'bold 14px PingFang SC', this._model.endlessMode ? '#D8B4FE' : LAMP_BRIGHT, 'transparent', 0);

        // Divider hairline inside LCD
        g.drawLine(lx + 74, ly + 16, lx + 74, ly + h - 16, '#2D203B', 1.2);

        // Right: Faint "88:88" LCD ghost under-segments + soft red/gold LED bloom + 1Hz blinking ":"!
        const ledCol = this._model.feverTimer > 0 ? LAMP_BRIGHT : LED_RED;
        VfxDraw.withAlpha(g, 0.14, () => {
            VfxDraw.drawText(g, '88:88', lx + 112, ly + 18, 'bold 19px PingFang SC', '#881337', 'transparent', 0);
        });
        // Subtle LED glow bloom inside LCD glass
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(lx + 81, ly + 15, roundRectPath(62, 26, 8), { fillStyle: ledCol });
        });
        const clk = this._model.formatClock();
        const shortTime = clk.timeText.replace(/\s*AM$/i, '');
        const [hhPart, mmPart] = shortTime.split(':');
        const colonOn = Math.floor(this._time * 2) % 2 === 0;
        VfxDraw.drawText(g, hhPart ?? '02', lx + 95, ly + 18, 'bold 19px PingFang SC', ledCol, 'transparent', 0);
        VfxDraw.drawText(g, mmPart ?? '49', lx + 129, ly + 18, 'bold 19px PingFang SC', ledCol, 'transparent', 0);
        VfxDraw.withAlpha(g, colonOn ? 1.0 : 0.16, () => {
            VfxDraw.drawText(g, ':', lx + 112, ly + 17, 'bold 19px PingFang SC', ledCol, 'transparent', 0);
        });

        // Pure-icon Endless mutator pip(s): renders BOTH side-by-side on N12+ dual-mutator nights (hoverable for tooltips!)
        const mutList = this._getActiveMutatorList();
        for (let mi = 0; mi < mutList.length; mi++) {
            const mut = mutList[mi];
            const mx = lx + 16 + mi * 24;
            const my = ly + h - 2;
            const isHov = this._ui.hoverId === `mut_pip_${mi}`;
            g.drawCircle(mx, my, isHov ? 11.2 : 10, PLUM_WOOD, isHov ? NIGHT_MUTATORS[mut].color : COMIC_INK, isHov ? 2.4 : 2.0);
            this._drawMutatorIcon(g, mut, mx, my, isHov ? 6.8 : 6.2);
        }
        g.restore();
    }

    private _drawMutatorIcon(g: Laya.Graphics, mut: NightMutatorId, cx: number, cy: number, r: number): void {
        if (mut === 'blackout') UiIcons.drawBulb(g, cx, cy, r, false);
        else if (mut === 'gale_wind') UiIcons.drawWind(g, cx, cy, r, '#67E8F9');
        else if (mut === 'thunderstorm') UiIcons.drawBolt(g, cx, cy, r, '#FBBF24');
        else UiIcons.drawMoon(g, cx, cy, r, LED_RED, PLUM_WOOD);
    }

    private _drawHud(g: Laya.Graphics, diveAlertLeft = false, diveAlertRight = false): void {
        const biteDanger = this._model.bitePercent >= 70;
        const noiseHigh = this._model.noisePercent >= 75;

        // ===== 1. Top-Left: Physical Bedside Alarm Clock + Paired Itch & Decibel Gauges (micro-rattle ONLY on bite / bang!) =====
        this._drawAlarmClockWidget(g, 18, 16);

        const itchOffX = this._itchCardRattle > 0 ? Math.sin(this._time * 60) * 4.2 * this._itchCardRattle : 0;
        const itchOffY = this._itchCardRattle > 0 ? Math.cos(this._time * 52) * 2.4 * this._itchCardRattle : 0;
        const noiseOffX = this._noiseBarRattle > 0 ? Math.sin(this._time * 66) * 4.8 * this._noiseBarRattle : 0;

        // Warm Paper-Cream tactile bedroom gauge card right beside the clock (strictly 2 clean slim bars!)
        this._drawStickerBox(g, 184 + itchOffX, 17 + itchOffY, 152, 54, 14, PAPER_CREAM, 4, biteDanger ? LED_RED : COMIC_INK, 2.5);
        // Row 1: Itch Thermometer (Drop PNG + capsule bar + %)
        UiIcons.drawDrop(g, 202 + itchOffX, 33 + itchOffY, 8.5, biteDanger ? LED_RED : LAMP_GOLD, COMIC_INK);
        UiKit.drawCapsuleGauge(
            g,
            216 + itchOffX,
            27 + itchOffY,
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
            314 + itchOffX,
            25 + itchOffY,
            'bold 13px PingFang SC',
            biteDanger ? '#DC2626' : PLUM_WOOD,
            'transparent',
            0
        );
        // Row 2: Decibel Meter (WaveBars PNG + capsule bar + 18% fan floor tick + pulsing "SHH!" urgency glow >= 75%!)
        const noiseBarX = 216 + itchOffX + noiseOffX;
        const noiseBarY = 51 + itchOffY;
        const noiseBarW = 106;
        const shhPulse = 0.5 + 0.5 * Math.sin(this._time * 12);
        if (noiseHigh) {
            VfxDraw.withAlpha(g, 0.2 + shhPulse * 0.28, () => {
                g.drawPath(noiseBarX - 3, noiseBarY - 3, roundRectPath(noiseBarW + 6, 16, 8), { fillStyle: LED_RED });
            });
        }
        UiIcons.drawWaveBars(g, 202 + itchOffX + noiseOffX, 56 + itchOffY, 8.5, Math.max(0.22, this._model.noisePercent / 100), noiseHigh ? LED_RED : '#D97706');
        UiKit.drawCapsuleGauge(
            g,
            noiseBarX,
            noiseBarY,
            noiseBarW,
            10,
            this._model.noisePercent / 100,
            this._noiseTrail,
            noiseHigh ? LED_RED : '#D97706',
            '#FDE68A',
            PLUM_WOOD,
            COMIC_INK,
            Math.max(this._noiseBarRattle > 0.05 ? 0.6 : 0, noiseHigh ? 0.35 + shhPulse * 0.48 : 0)
        );
        // Crisp 18% noise-floor notch tick whenever Ceiling Fan is ON without silentFan perk/mutator
        const silentFan = this._model.getPerkStacks('gale_master') > 0 || this._model.hasMutator('gale_wind');
        if (this._model.fanOn && !silentFan) {
            const tickX = noiseBarX + noiseBarW * 0.18;
            g.drawLine(tickX, noiseBarY - 2, tickX, noiseBarY + 12, COMIC_INK, 3.2);
            g.drawLine(tickX, noiseBarY - 1.5, tickX, noiseBarY + 11.5, '#7DD3FC', 1.6);
        }
        // Pulsing "SHH!" comic urgency sticker badge when Noise >= 75%!
        if (noiseHigh) {
            const shhScale = 0.96 + shhPulse * 0.09;
            g.save();
            g.translate(362 + itchOffX + noiseOffX, 55 + itchOffY);
            g.rotate(-0.07 + Math.sin(this._time * 22) * 0.04);
            g.scale(shhScale, shhScale);
            this._drawStickerBox(g, -22, -12, 44, 24, 9, LED_RED, 2.5, COMIC_INK, 2.0);
            VfxDraw.drawText(g, 'SHH!', 0, -6.5, 'bold 12px PingFang SC', PAPER_CREAM, 'transparent', 0);
            g.restore();
        }

        // Mini 18px active-perk medallions tucked cleanly beneath the Top-Left gauge card!
        const hudPerks = this._model.getActivePerks();
        for (let pi = 0; pi < hudPerks.length; pi++) {
            const { spec, stacks } = hudPerks[pi];
            const px = 193 + pi * 21;
            const py = 84;
            const isHov = this._ui.hoverId === `hud_perk_${pi}`;
            g.drawCircle(px, py + 1.5, 9, COMIC_INK);
            g.drawCircle(px, py, isHov ? 10 : 9, PLUM_WOOD, isHov ? LAMP_BRIGHT : spec.color, isHov ? 2.1 : 1.7);
            this._drawPerkIcon(g, spec.icon, px, py, 5.6, spec.color);
            if (stacks > 1) {
                g.drawCircle(px + 6.5, py + 6.5, 4.8, LAMP_BRIGHT, COMIC_INK, 1.2);
                VfxDraw.drawText(g, `${stacks}`, px + 6.5, py + 2, 'bold 8px PingFang SC', COMIC_INK, 'transparent', 0);
            }
        }

        // ===== 2. Top-Center: Clean Boss HP Sticker Bar with Smoothed Damage-Chunk Lag + White Flash! =====
        const aliveQueens = this._model.getActiveQueens();
        const activeQueen = this._model.getNearestActiveQueen(this._camX, this._camY);
        if (activeQueen && (this._phase === 'play' || this._phase === 'pause')) {
            const bw = 248;
            const bh = 34;
            const flashBump = this._bossDamageFlash > 0 ? Math.sin(this._bossDamageFlash * Math.PI) * 2.5 : 0;
            const bx = W * 0.5 - bw * 0.5;
            const by = 18 - flashBump;
            const p2 = activeQueen.hp <= Math.max(2, Math.floor(activeQueen.maxHp * 0.45));
            this._drawStickerBox(g, bx, by, bw, bh, 17, PLUM_WOOD, 4, this._bossDamageFlash > 0.2 ? '#FFFFFF' : COMIC_INK, 2.5);
            UiIcons.drawCrown(g, bx + 22, by + bh * 0.5, 10, p2 ? '#FB923C' : LAMP_BRIGHT, COMIC_INK);
            const barX = aliveQueens.length >= 2 ? bx + 54 : bx + 40;
            const barW = aliveQueens.length >= 2 ? 140 : 156;
            if (aliveQueens.length >= 2) {
                VfxDraw.drawText(g, `×${aliveQueens.length}`, bx + 42, by + 10, 'bold 12px PingFang SC', LAMP_BRIGHT, 'transparent', 0);
            }
            const curRatio = activeQueen.hp / Math.max(1, activeQueen.maxHp);
            const trailRatio = Math.max(curRatio, this._bossHpTrail);
            UiKit.drawCapsuleGauge(
                g,
                barX,
                by + 11,
                barW,
                12,
                curRatio,
                trailRatio,
                p2 ? '#FB923C' : LED_RED,
                '#FFE4E6',
                PLUM_DEEP,
                COMIC_INK,
                this._bossDamageFlash * 0.65
            );
            // Brief crisp white damage flash across the HP bar
            if (this._bossDamageFlash > 0.05) {
                VfxDraw.withAlpha(g, this._bossDamageFlash * 0.5, () => {
                    g.drawPath(barX, by + 11, roundRectPath(barW, 12, 6), { fillStyle: '#FFFFFF' });
                });
            }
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
            UiIcons.drawFan(g, ix, iy, 11.5 * sc, this._fanAngle * 0.85 + 0.4, this._model.fanOn);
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

        // Transient Combo Sticker (streak >= 2) + Compact Golden FEVER Countdown Pill right beside it!
        const showCombo = this._model.comboCount >= 2 && this._model.comboTimer > 0;
        if (showCombo) {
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
        if (this._model.feverTimer > 0 && this._phase === 'play') {
            const fw = 112;
            const fh = 34;
            const fx = showCombo ? W - 18 - 82 - 8 - fw : W - 18 - fw;
            const fy = 76;
            const pulse = 0.5 + 0.5 * Math.sin(this._time * 10);
            const feverDenom = Math.max(FEVER_DURATION_SEC, this._feverMaxDuration);
            const ratio = Math.max(0, Math.min(1, this._model.feverTimer / feverDenom));
            VfxDraw.withAlpha(g, 0.22 + pulse * 0.2, () => {
                g.drawPath(fx - 3, fy - 3, roundRectPath(fw + 6, fh + 6, 15), { fillStyle: '#FDE047' });
            });
            this._drawStickerBox(g, fx, fy, fw, fh, 12, '#FDE047', 3, COMIC_INK, 2.4);
            UiIcons.drawBolt(g, fx + 17, fy + 15, 8.5, '#DC2626');
            VfxDraw.drawText(g, `FEVER ${this._model.feverTimer.toFixed(1)}s`, fx + 64, fy + 7.5, 'bold 13px PingFang SC', PLUM_WOOD, 'transparent', 0);
            const barW = Math.max(4, (fw - 16) * ratio);
            g.drawPath(fx + 8, fy + fh - 6, roundRectPath(fw - 16, 3.5, 1.8), { fillStyle: '#CA8A04' });
            g.drawPath(fx + 8, fy + fh - 6, roundRectPath(barW, 3.5, 1.8), { fillStyle: '#DC2626' });
        }

        // Brief 2.2s Non-Blocking Night / Mutator Banner at Night Start!
        if (this._phase === 'play' && this._nightBannerTimer > 0) {
            const elapsed = 2.2 - this._nightBannerTimer;
            const enterT = Math.min(1, elapsed / 0.24);
            const exitT = Math.min(1, this._nightBannerTimer / 0.36);
            const alpha = Math.min(enterT, exitT);
            const slideY = (1 - easeOutBack(enterT)) * -18 - (1 - exitT) * 10;
            const bannerY = (activeQueen ? 62 : 18) + slideY;
            const muts = this._getActiveMutatorList();
            const primaryMut: NightMutatorId = muts[0] ?? 'none';
            const mutSpec = NIGHT_MUTATORS[primaryMut];
            const titleText =
                muts.length > 0
                    ? `∞N${this._model.endlessNight} · ${muts.map((id) => NIGHT_MUTATORS[id].label).join(' + ')}`
                    : `${this._model.spec.title} · ${mutSpec.label}`;
            const hintText =
                muts.length >= 2
                    ? `${NIGHT_MUTATORS[muts[0]].hint}  |  ${NIGHT_MUTATORS[muts[1]].shortTag}`
                    : mutSpec.hint;
            const bw = Math.min(500, Math.max(280, Math.max(titleText.length * 14, hintText.length * 12) + 84));
            const bh = 46;
            const bx = W * 0.5 - bw * 0.5;
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawStickerBox(g, bx, bannerY, bw, bh, 14, PLUM_WOOD, 4, mutSpec.color, 2.4);
                g.drawPath(bx + 6, bannerY + 7, roundRectPath(5, bh - 14, 2.5), { fillStyle: mutSpec.color });
                if (muts.length > 0) {
                    this._drawMutatorIcon(g, muts[0], bx + 26, bannerY + bh * 0.5, 9);
                } else {
                    UiIcons.drawMoon(g, bx + 26, bannerY + bh * 0.5, 9, LAMP_BRIGHT, PLUM_WOOD);
                }
                VfxDraw.drawText(g, titleText, W * 0.5 + 8, bannerY + 6.5, 'bold 15px PingFang SC', muts.length > 0 ? mutSpec.color : LAMP_BRIGHT, 'transparent', 0);
                VfxDraw.drawText(g, hintText, W * 0.5 + 8, bannerY + 25.5, 'bold 11.5px PingFang SC', PAPER_CREAM, 'transparent', 0);
            });
        }

        // Off-Screen Buzz Radar handled cleanly by clickable directional count badges below (zero stacked decals!)
        void diveAlertLeft;
        void diveAlertRight;

        // ===== 4. Bottom-Center: Round [Shift] Eye-Focus Pod + Comic Sticker Weapon Tray + Round CLAP Sticker =====
        const focusRatio = this._model.focusEnergy / 100;
        const focusActive = this._model.focusing;
        const focusLocked = this._model.focusLockout;
        const focusRes = UiKit.drawCircleButton(g, {
            cx: FOCUS_CX,
            cy: FOCUS_CY,
            r: 30,
            fill: focusActive ? '#0EA5E9' : focusLocked ? '#334155' : PLUM_WOOD,
            lipColor: focusActive ? '#0369A1' : PLUM_DEEP,
            border: COMIC_INK,
            borderW: 2.6,
            spring: this._ui.getSpring('focus_btn'),
        });
        UiKit.drawArcMeter(
            g,
            focusRes.cx,
            focusRes.cy,
            32.5 * focusRes.scale,
            -90,
            270,
            focusRatio,
            focusLocked ? '#F87171' : focusActive ? '#E0F2FE' : '#38BDF8',
            PLUM_DEEP,
            3.0
        );
        UiIcons.drawEyeFocus(
            g,
            focusRes.cx,
            focusRes.cy,
            15.5 * focusRes.scale,
            focusActive ? PAPER_CREAM : focusLocked ? '#94A3B8' : '#7DD3FC',
            focusActive
        );
        this._drawRoundKeyBadge(
            g,
            focusRes.cx - 21 * focusRes.scale,
            focusRes.cy - 21 * focusRes.scale,
            '⇧',
            focusActive ? '#E0F2FE' : PAPER_WARM,
            COMIC_INK
        );
        if (this._ui.hoverId === 'focus_btn' && this._phase === 'play') {
            this._drawStickerTooltip(g, focusRes.cx, DOCK_Y - 10, focusLocked ? '回能中' : '屏息 [Shift]', false);
        }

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

        // Compact Round CLAP Sticker Button right beside the tray (uses effective Fever cooldown!)
        const maxCd = this._model.getEffectiveCooldown(this._model.weapon);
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

        // Quick Room-Snap Pills + Screen-Edge Offscreen Danger Chevrons + Hold-to-Charge Per-Weapon Meter!
        if (this._phase === 'play') {
            const inStudy = this._camX < 1020;
            this._drawStickerBox(g, 82, H - 64, 98, 42, 14, inStudy ? LAMP_GOLD : PLUM_MID, 3, COMIC_INK, 2.2);
            VfxDraw.drawCrispText(g, '📖 书房', 131, H - 51, 'bold 14px PingFang SC', inStudy ? COMIC_INK : PAPER_CREAM, 'center', inStudy ? 0.15 : 0.72);
            this._drawStickerBox(g, W - 118, H - 64, 98, 42, 14, !inStudy ? '#38BDF8' : PLUM_MID, 3, COMIC_INK, 2.2);
            VfxDraw.drawCrispText(g, '🍽 餐厅', W - 69, H - 51, 'bold 14px PingFang SC', !inStudy ? COMIC_INK : PAPER_CREAM, 'center', !inStudy ? 0.15 : 0.72);

            const radar = this._model.getOffscreenBuzzSummary(this._camX, W * 0.45);
            const pulse = 0.78 + Math.sin(this._time * 8.5) * 0.22;
            const threatArcs: Array<{ angleRad: number; life: number; maxLife: number; intensity?: number }> = [];
            if (radar.leftDiving) threatArcs.push({ angleRad: Math.PI, life: 1, maxLife: 1, intensity: 0.75 * pulse });
            if (radar.rightDiving) threatArcs.push({ angleRad: 0, life: 1, maxLife: 1, intensity: 0.75 * pulse });
            if (threatArcs.length > 0) {
                UiKit.drawEdgeThreatGlow(g, W, H, threatArcs, 1, this._time);
            }
            // Sleek flush screen-edge danger chevron tabs (never floating in mid-room!)
            const cyEdge = H * 0.5;
            if (radar.leftCount > 0) {
                const hov = this._ui.hoverId === 'radar_left';
                const tabW = hov ? 80 : 72;
                const fillCol = radar.leftDiving ? '#DC2626' : PLUM_WOOD;
                const rimCol = radar.leftDiving ? '#FEF08A' : LAMP_GOLD;
                VfxDraw.withAlpha(g, Math.min(1, pulse + (hov ? 0.18 : 0)), () => {
                    g.drawPoly(
                        0,
                        0,
                        [0, cyEdge - 28, tabW - 14, cyEdge - 28, tabW, cyEdge, tabW - 14, cyEdge + 28, 0, cyEdge + 28],
                        fillCol,
                        rimCol,
                        2.0
                    );
                    g.drawPoly(0, 0, [18, cyEdge - 10, 7, cyEdge, 18, cyEdge + 10], radar.leftDiving ? '#FEF08A' : LAMP_BRIGHT);
                    VfxDraw.drawCrispText(g, `×${radar.leftCount}`, 40, cyEdge - 13, 'bold 16px PingFang SC', PAPER_CREAM, 'center', 0.8);
                    VfxDraw.drawCrispText(g, radar.leftDiving ? '俯冲!' : '书房', 38, cyEdge + 5, 'bold 10px PingFang SC', radar.leftDiving ? '#FEF08A' : '#CBD5E1', 'center', 0.8);
                });
            }
            if (radar.rightCount > 0) {
                const hov = this._ui.hoverId === 'radar_right';
                const tabW = hov ? 80 : 72;
                const fillCol = radar.rightDiving ? '#DC2626' : PLUM_WOOD;
                const rimCol = radar.rightDiving ? '#FEF08A' : '#38BDF8';
                VfxDraw.withAlpha(g, Math.min(1, pulse + (hov ? 0.18 : 0)), () => {
                    g.drawPoly(
                        0,
                        0,
                        [W, cyEdge - 28, W - tabW + 14, cyEdge - 28, W - tabW, cyEdge, W - tabW + 14, cyEdge + 28, W, cyEdge + 28],
                        fillCol,
                        rimCol,
                        2.0
                    );
                    g.drawPoly(0, 0, [W - 18, cyEdge - 10, W - 7, cyEdge, W - 18, cyEdge + 10], radar.rightDiving ? '#FEF08A' : '#7DD3FC');
                    VfxDraw.drawCrispText(g, `×${radar.rightCount}`, W - 40, cyEdge - 13, 'bold 16px PingFang SC', PAPER_CREAM, 'center', 0.8);
                    VfxDraw.drawCrispText(g, radar.rightDiving ? '俯冲!' : '餐厅', W - 38, cyEdge + 5, 'bold 10px PingFang SC', radar.rightDiving ? '#FEF08A' : '#CBD5E1', 'center', 0.8);
                });
            }

            // Hold-to-Charge Radial Reticle Meter with accurate per-weapon ready threshold (hands 0.70 / book 0.60 / zapper 0.55)!
            if (this._chargeHolding && this._chargeSec >= 0.08) {
                const cr = Math.max(0, Math.min(1, (this._chargeSec - 0.11) / 0.25));
                const thresh = this._model.getChargeThreshold(this._model.weapon);
                const full = cr >= thresh;
                const normFill = Math.max(0.08, Math.min(1, cr / Math.max(0.01, thresh)));
                UiKit.drawArcMeter(
                    g,
                    this._reticleX,
                    this._reticleY,
                    full ? 42 : 36,
                    -90,
                    270,
                    normFill,
                    full ? '#FACC15' : '#38BDF8',
                    COMIC_INK,
                    full ? 5 : 3.5
                );
                if (full) {
                    const pillW = 98;
                    const pillH = 24;
                    const px = Math.max(12, Math.min(W - pillW - 12, this._reticleX - pillW * 0.5));
                    const py = Math.max(12, this._reticleY - 68);
                    g.drawPath(px, py + 2, roundRectPath(pillW, pillH, 12), { fillStyle: '#090612' });
                    g.drawPath(px, py, roundRectPath(pillW, pillH, 12), { fillStyle: PLUM_DEEP }, { strokeStyle: '#FACC15', lineWidth: 1.8 });
                    VfxDraw.drawCrispText(g, '⚡蓄满松手!', px + pillW * 0.5, py + 5.5, 'bold 12px PingFang SC', '#FEF08A', 'center', 0.82);
                }
            }
        }

        // Short hover-only comic sticker tooltips for Top-Right wall-switches, Mutator pips & Mini Active Perks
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
            if (this._ui.hoverId && this._ui.hoverId.startsWith('mut_pip_')) {
                const mi = parseInt(this._ui.hoverId.slice(8), 10);
                const muts = this._getActiveMutatorList();
                const mut = muts[mi];
                if (mut) {
                    const spec = NIGHT_MUTATORS[mut];
                    this._drawStickerTooltip(g, 34 + mi * 24, 84, `${spec.label} · ${spec.hint}`, true);
                }
            }
            if (this._ui.hoverId && this._ui.hoverId.startsWith('hud_perk_')) {
                const pi = parseInt(this._ui.hoverId.slice(9), 10);
                const item = hudPerks[pi];
                if (item) {
                    this._drawStickerTooltip(
                        g,
                        193 + pi * 21,
                        95,
                        `${item.spec.name} Lv.${item.stacks} · ${item.spec.shortStat}`,
                        true
                    );
                }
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

        // Sleek Collapsible 「装备工坊」 Button on Top-Right beside Sound Button (keeps midnight bedroom art 100% uncluttered!)
        const affordAny = this._model.hasAffordableGear();
        const gearBtn = UiKit.drawSquircleButton(g, {
            x: W - 242,
            y: 18,
            w: 168,
            h: 44,
            r: 22,
            fill: PLUM_WOOD,
            lipColor: PLUM_DEEP,
            border: affordAny ? LAMP_BRIGHT : COMIC_INK,
            borderW: 2.4,
            activeGlow: affordAny ? LAMP_GOLD : null,
            active: affordAny,
            glossAlpha: 0.16,
            spring: this._ui.getSpring('title_gear_btn'),
        });
        UiIcons.drawBolt(g, gearBtn.cx - 60 * gearBtn.scale, gearBtn.cy, 9.5 * gearBtn.scale, LAMP_BRIGHT);
        VfxDraw.drawCrispText(g, '装备工坊', gearBtn.cx - 14 * gearBtn.scale, gearBtn.cy - 7, 'bold 13.5px PingFang SC', PAPER_CREAM, 'center', 0.8);
        g.drawPath(gearBtn.cx + 26 * gearBtn.scale, gearBtn.cy - 11, roundRectPath(48, 22, 11), { fillStyle: PLUM_DEEP }, { strokeStyle: LAMP_GOLD, lineWidth: 1.4 });
        VfxDraw.drawCrispText(g, `${this._model.coins}`, gearBtn.cx + 50 * gearBtn.scale, gearBtn.cy - 6, 'bold 11.5px PingFang SC', LAMP_BRIGHT, 'center', 0.7);
        if (affordAny) {
            const dotPulse = 5.5 + Math.sin(this._time * 8) * 1.4;
            VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(W - 80, 22, dotPulse * 1.6, '#4ADE80'));
            g.drawCircle(W - 80, 22, 5.5, '#22C55E', COMIC_INK, 1.6);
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
        VfxDraw.drawText(g, '∞', endBtn.cx - 19, endBtn.cy - 12, 'bold 21px PingFang SC', endSel ? '#581C87' : '#E9D5FF', 'transparent', 0);
        if (this._model.bestEndlessNight >= 6) {
            // Wide 32×20 capsule badge so "N15" / "N99" never clips!
            g.drawPath(
                endBtn.cx + 2,
                endBtn.cy - 10,
                roundRectPath(32, 20, 10),
                { fillStyle: '#7C3AED' },
                { strokeStyle: COMIC_INK, lineWidth: 1.8 }
            );
            VfxDraw.drawText(g, `N${this._model.bestEndlessNight}`, endBtn.cx + 18, endBtn.cy - 5.5, 'bold 10px PingFang SC', PAPER_CREAM, 'transparent', 0);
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

        // Compact Active Perks mini-medallion strip below the pause card
        this._drawActivePerksStrip(g, W * 0.5, H * 0.5 + 118);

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
        const cardX = W * 0.5 - 232;
        const cardY = 148;
        const cardW = 464;
        const cardH = 416;
        UiKit.drawCelestialPanel(g, cardX, cardY, cardW, cardH, 24, {
            topFill: PAPER_CREAM,
            botFill: PAPER_WARM,
            border: COMIC_INK,
            innerHairline: '#FFFFFF',
            shadowCol: COMIC_INK,
            borderW: 3.0,
            shadowY: 7,
            rivets: true,
            rivetCol: LAMP_GOLD,
        });
        // Playful colored top ribbon header bar
        g.drawPath(cardX + 12, cardY + 10, roundRectPath(cardW - 24, 12, 6), { fillStyle: accent });

        // Chunky Comic Medal Stamp (S/A/B) or Bite Drop Emblem
        const stampT = Math.max(0, Math.min(1, (this._modalAnim - 0.28) * 2.5));
        const stampScale = stampT > 0 ? easeOutBack(stampT) : 0.01;
        const stampY = 216;
        if (this._wonNight) {
            const grade = this._model.computeNightGrade();
            const gCol = grade === 'S' ? LAMP_GOLD : grade === 'A' ? '#0284C7' : PLUM_MID;
            g.drawCircle(W * 0.5, stampY + 4 * stampScale, 38 * stampScale, COMIC_INK);
            g.drawCircle(W * 0.5, stampY, 38 * stampScale, gCol, COMIC_INK, 3.2);
            g.drawCircle(W * 0.5, stampY, 29 * stampScale, undefined, PAPER_CREAM, 1.8);
            VfxDraw.drawText(g, grade, W * 0.5, stampY - 21 * stampScale, `bold ${Math.round(40 * stampScale)}px PingFang SC`, PAPER_CREAM, COMIC_INK, 3);
        } else {
            g.drawCircle(W * 0.5, stampY + 4 * stampScale, 36 * stampScale, COMIC_INK);
            g.drawCircle(W * 0.5, stampY, 36 * stampScale, '#FEE2E2', COMIC_INK, 3.2);
            UiIcons.drawDrop(g, W * 0.5, stampY, 19 * stampScale, LED_RED, COMIC_INK);
        }

        // Unified Chinese Copy ("第 N 夜通关!" / "无尽第 N 夜通关!" / "第 N 夜失眠!")
        const nightNum = this._model.endlessMode ? this._model.endlessNight : this._model.spec.night;
        const resTitle = this._model.endlessMode
            ? `无尽第 ${nightNum} 夜${this._wonNight ? '通关!' : '失眠!'}`
            : `第 ${nightNum} 夜${this._wonNight ? '通关!' : '失眠!'}`;
        VfxDraw.drawText(g, resTitle, W * 0.5, 266, 'bold 24px PingFang SC', PLUM_WOOD, 'transparent', 0);

        // 4 Crisp Icon + Number Sticker Tiles with dual-tone depth
        const stats = [
            { kind: 'kill', val: `${this._model.killsThisNight}`, label: '消灭' },
            { kind: 'combo', val: `×${this._model.maxComboThisNight}`, label: '连拍' },
            { kind: 'counter', val: `${this._model.counterKillsThisNight}`, label: '反杀' },
            { kind: 'bite', val: `${Math.round(this._model.bitePercent)}%`, label: '叮咬' },
        ];
        for (let i = 0; i < stats.length; i++) {
            const cx = W * 0.5 - 150 + i * 100;
            this._drawStickerBox(g, cx - 44, 304, 88, 72, 14, PAPER_CREAM, 3, COMIC_INK, 2.2);
            if (stats[i].kind === 'kill') VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', cx, 336, 54, 54);
            else if (stats[i].kind === 'combo') UiIcons.drawFlame(g, cx, 326, 11.5, '#FB923C');
            else if (stats[i].kind === 'counter') UiIcons.drawShield(g, cx, 326, 11.5, '#38BDF8', COMIC_INK);
            else UiIcons.drawDrop(g, cx, 326, 10.5, LED_RED, COMIC_INK);
            VfxDraw.drawText(g, stats[i].val, cx, 342, 'bold 16.5px PingFang SC', PLUM_WOOD, 'transparent', 0);
            VfxDraw.drawText(g, stats[i].label, cx, 360, 'bold 10px PingFang SC', '#64748B', 'transparent', 0);
        }

        // Animated Bounty Coins Earned (+N) + Current Balance Strip & Night Milestone Badge!
        const coinT = Math.max(0, Math.min(1, (this._modalElapsed - 0.18) / 0.65));
        const easedCoin = 1 - Math.pow(1 - coinT, 3);
        const shownEarned = Math.round(this._model.coinsEarnedThisNight * easedCoin);
        this._drawStickerBox(g, W * 0.5 - 196, 390, 392, 42, 14, PLUM_WOOD, 3, LAMP_GOLD, 2.2);
        VfxDraw.drawCrispText(
            g,
            `🪙 本夜赏金 +${shownEarned}`,
            W * 0.5 - 92,
            403.5,
            'bold 14.5px PingFang SC',
            '#FDE047',
            'center',
            0.8
        );
        g.drawLine(W * 0.5 + 8, 398, W * 0.5 + 8, 424, '#475569', 1.4);
        VfxDraw.drawCrispText(
            g,
            `当前余额 ${this._model.coins} 金`,
            W * 0.5 + 102,
            403.5,
            'bold 13.5px PingFang SC',
            PAPER_CREAM,
            'center',
            0.78
        );

        // Night 1 Clear -> Zapper Unlock Sticker; N2+ Clear -> Sleep Saved Tag!
        if (!this._model.endlessMode && this._wonNight && this._model.nightIndex === 0) {
            this._drawStickerBox(g, W * 0.5 - 114, 442, 228, 32, 12, '#E0F2FE', 2.5, COMIC_INK, 2.0);
            VfxDraw.drawSpriteFit(g, this._atlas, 'zapper_idle', W * 0.5 - 78, 458, 28, 26);
            VfxDraw.drawText(g, '解锁新武器 · 电蚊拍 [3]', W * 0.5 + 14, 451, 'bold 12.5px PingFang SC', '#0369A1', 'transparent', 0);
        } else if (this._wonNight && (this._model.endlessMode || this._model.nightIndex >= 1)) {
            const sleepText = this._model.formatClock().sleepText;
            this._drawStickerBox(g, W * 0.5 - 104, 442, 208, 32, 12, '#EEF2FF', 2.5, COMIC_INK, 2.0);
            UiIcons.drawMoon(g, W * 0.5 - 76, 458, 9, LAMP_GOLD, '#EEF2FF');
            VfxDraw.drawText(g, `保住睡眠 ${sleepText}`, W * 0.5 + 10, 451, 'bold 13px PingFang SC', PLUM_WOOD, 'transparent', 0);
        }

        // Bottom Action Row: Primary (下一夜 / 重试) + 「装备工坊」 + 「标题」
        const nextBtn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 196,
            y: 486,
            w: 178,
            h: 54,
            r: 16,
            fill: this._wonNight ? '#22C55E' : LAMP_GOLD,
            lipColor: this._wonNight ? '#15803D' : LAMP_GOLD_LIP,
            border: COMIC_INK,
            borderW: 2.6,
            active: true,
            glossAlpha: 0.28,
            spring: this._ui.getSpring('res_primary'),
        });
        if (this._wonNight) {
            UiIcons.drawPlay(g, nextBtn.cx - 42, nextBtn.cy, 13 * nextBtn.scale, PAPER_CREAM, COMIC_INK);
            VfxDraw.drawCrispText(g, '下一夜', nextBtn.cx + 14, nextBtn.cy - 11, 'bold 20px PingFang SC', PAPER_CREAM, 'center', 0.85);
        } else {
            UiIcons.drawReset(g, nextBtn.cx - 38, nextBtn.cy, 13 * nextBtn.scale, PAPER_CREAM);
            VfxDraw.drawCrispText(g, '重试', nextBtn.cx + 14, nextBtn.cy - 11, 'bold 20px PingFang SC', PAPER_CREAM, 'center', 0.85);
        }

        const affordGear = this._model.hasAffordableGear();
        const resGearBtn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 6,
            y: 486,
            w: 126,
            h: 54,
            r: 16,
            fill: PLUM_WOOD,
            lipColor: PLUM_DEEP,
            border: affordGear ? LAMP_BRIGHT : COMIC_INK,
            borderW: 2.5,
            activeGlow: affordGear ? LAMP_GOLD : null,
            active: affordGear,
            glossAlpha: 0.16,
            spring: this._ui.getSpring('res_gear'),
        });
        UiIcons.drawBolt(g, resGearBtn.cx - 38 * resGearBtn.scale, resGearBtn.cy, 9 * resGearBtn.scale, LAMP_BRIGHT);
        VfxDraw.drawCrispText(g, '装备工坊', resGearBtn.cx + 10 * resGearBtn.scale, resGearBtn.cy - 8.5, 'bold 14.5px PingFang SC', PAPER_CREAM, 'center', 0.82);
        if (affordGear) {
            g.drawCircle(W * 0.5 + 114, 492, 6, '#22C55E', COMIC_INK, 1.8);
        }

        const menuRes = UiKit.drawSquircleButton(g, {
            x: W * 0.5 + 130,
            y: 486,
            w: 68,
            h: 54,
            r: 16,
            fill: PLUM_MID,
            lipColor: PLUM_DEEP,
            border: COMIC_INK,
            borderW: 2.5,
            glossAlpha: 0.14,
            spring: this._ui.getSpring('res_menu'),
        });
        VfxDraw.drawCrispText(g, '标题', menuRes.cx, menuRes.cy - 8.5, 'bold 15px PingFang SC', PAPER_CREAM, 'center', 0.8);

        g.restore();
    }

    /** Beveled Commercial 「装备工坊」 Modal accessible from both Title & Result Card with 4 rarity-framed upgrade cards! */
    private _drawGearWorkshopModal(g: Laya.Graphics): void {
        const anim = Math.max(0.01, Math.min(1, this._gearModalAnim));
        const sc = easeOutBack(anim);
        VfxDraw.withAlpha(g, 0.72 * anim, () => g.drawRect(0, 0, W, H, '#0C0714'));

        g.save();
        g.translate(W * 0.5 * (1 - sc), H * 0.5 * (1 - sc));
        g.scale(sc, sc);

        const mw = 580;
        const mh = 398;
        const mx = W * 0.5 - mw * 0.5;
        const my = H * 0.5 - mh * 0.5;
        UiKit.drawCelestialPanel(g, mx, my, mw, mh, 22, {
            topFill: '#2A1F38',
            botFill: PLUM_DEEP,
            border: LAMP_GOLD,
            innerHairline: '#FDE68A',
            shadowCol: '#05030A',
            borderW: 2.8,
            shadowY: 8,
            rivets: true,
            rivetCol: LAMP_BRIGHT,
        });

        // Header Bar: Title + Live Coin Balance + Close Button
        UiIcons.drawBolt(g, mx + 34, my + 34, 12, LAMP_BRIGHT);
        VfxDraw.drawCrispText(g, '装备工坊', mx + 54, my + 22, 'bold 22px PingFang SC', PAPER_CREAM, 'left', 0.85);
        VfxDraw.drawCrispText(g, '永久强化 · 长按蓄力触发⚡惊雷拍', mx + 154, my + 27, 'bold 12px PingFang SC', '#CBD5E1', 'left', 0.75);

        g.drawPath(mx + mw - 166, my + 16, roundRectPath(106, 32, 16), { fillStyle: '#140D1E' }, { strokeStyle: LAMP_GOLD, lineWidth: 1.8 });
        VfxDraw.drawCrispText(g, `🪙 ${this._model.coins}`, mx + mw - 113, my + 24.5, 'bold 14px PingFang SC', '#FDE047', 'center', 0.82);

        const closeHov = this._ui.hoverId === 'gear_close';
        g.drawCircle(mx + mw - 28, my + 30, closeHov ? 18 : 16, closeHov ? LED_RED : PLUM_MID, COMIC_INK, 2.2);
        VfxDraw.drawCrispText(g, '×', mx + mw - 28, my + 19, 'bold 20px PingFang SC', PAPER_CREAM, 'center', 0.8);

        // 2×2 Spring-Animated Rarity-Framed Upgrade Cards
        const cardW = 258;
        const cardH = 128;
        const gapX = 16;
        const gapY = 14;
        const startX = W * 0.5 - cardW - gapX * 0.5;
        const startY = my + 82;
        const tiers: readonly UiRarityTier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

        for (let gi = 0; gi < MOSQ_GEAR_SPECS.length; gi++) {
            const sp = MOSQ_GEAR_SPECS[gi];
            const lv = this._model.gearLevels[sp.id] ?? 0;
            const maxed = lv >= sp.maxLevel;
            const cost = this._model.getGearUpgradeCost(sp.id);
            const afford = !maxed && this._model.coins >= cost;
            const col = gi % 2;
            const row = Math.floor(gi / 2);
            const gx = startX + col * (cardW + gapX);
            const gy = startY + row * (cardH + gapY);
            const spring = this._ui.getSpring(`gear_${sp.id}`);
            const liftY = -spring.hoverT * 3.5 + spring.pressT * 2.5;
            const shakeX = Math.sin(spring.shakeT * 36) * 4.5 * spring.shakeT;
            const rarity: UiRarityTier = tiers[Math.min(tiers.length - 1, lv)];

            UiKit.drawRarityFrame(g, gx + shakeX, gy + liftY, cardW, cardH, rarity, this._time + gi * 0.55, {
                cut: 11,
                selected: afford && spring.hoverT > 0.15,
            });

            const cx = gx + shakeX;
            const cy = gy + liftY;
            VfxDraw.drawCrispText(g, sp.name, cx + 16, cy + 14, 'bold 16.5px PingFang SC', PAPER_CREAM, 'left', 0.85);
            VfxDraw.drawCrispText(
                g,
                maxed ? 'MAX' : `Lv.${lv}/${sp.maxLevel}`,
                cx + cardW - 16,
                cy + 16,
                'bold 12.5px PingFang SC',
                maxed ? '#86EFAC' : LAMP_BRIGHT,
                'right',
                0.8
            );
            VfxDraw.drawCrispText(g, sp.shortDesc, cx + 16, cy + 40, 'bold 12.5px PingFang SC', '#CBD5E1', 'left', 0.78);

            // Segmented level pips
            for (let k = 0; k < sp.maxLevel; k++) {
                const px = cx + 16 + k * 34;
                const filled = k < lv;
                g.drawPath(px, cy + 66, roundRectPath(28, 7, 3.5), { fillStyle: filled ? '#FACC15' : '#1E293B' }, { strokeStyle: '#090612', lineWidth: 1.0 });
            }

            // Bottom Buy / Max Action Pill
            const btnW = cardW - 32;
            const btnH = 30;
            const bx = cx + 16;
            const by = cy + 86;
            g.drawPath(
                bx,
                by,
                roundRectPath(btnW, btnH, 10),
                { fillStyle: maxed ? '#14532D' : afford ? LAMP_GOLD : '#1E293B' },
                { strokeStyle: COMIC_INK, lineWidth: 1.8 }
            );
            VfxDraw.drawCrispText(
                g,
                maxed ? '✓ 已满级' : afford ? `升级 · 🪙 ${cost}` : `需 🪙 ${cost}`,
                bx + btnW * 0.5,
                by + 7.5,
                'bold 13px PingFang SC',
                maxed ? '#86EFAC' : afford ? COMIC_INK : '#94A3B8',
                'center',
                afford ? 0.12 : 0.75
            );
        }

        // Bottom tip bar
        VfxDraw.drawCrispText(g, '点击任意升级项立即生效 · 按 Esc 或点击空白处返回', W * 0.5, my + mh - 28, 'bold 11.5px PingFang SC', '#94A3B8', 'center', 0.7);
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

    /** Compact Active Perks mini-medallion strip shown in Pause & Perk Draft overlays. */
    private _drawActivePerksStrip(g: Laya.Graphics, cx: number, cy: number): void {
        const active = this._model.getActivePerks();
        if (active.length === 0) return;
        const itemW = 40;
        const gap = 8;
        const padX = 14;
        const stripW = active.length * itemW + Math.max(0, active.length - 1) * gap + padX * 2;
        const stripH = 44;
        this._drawStickerBox(g, cx - stripW * 0.5, cy - stripH * 0.5, stripW, stripH, 22, PAPER_CREAM, 3.5, COMIC_INK, 2.2);
        const x0 = cx - (active.length * itemW + Math.max(0, active.length - 1) * gap) * 0.5 + itemW * 0.5;
        for (let i = 0; i < active.length; i++) {
            const { spec, stacks } = active[i];
            const mx = x0 + i * (itemW + gap);
            g.drawCircle(mx, cy + 1.5, 16, COMIC_INK);
            g.drawCircle(mx, cy, 16, PLUM_WOOD, COMIC_INK, 2.0);
            this._drawPerkIcon(g, spec.icon, mx, cy, 10.5, spec.color);
            if (stacks > 1) {
                g.drawCircle(mx + 12, cy + 11, 7.5, LAMP_BRIGHT, COMIC_INK, 1.5);
                VfxDraw.drawText(g, `${stacks}`, mx + 12, cy + 5.5, 'bold 9.5px PingFang SC', COMIC_INK, 'transparent', 0);
            }
        }
    }

    private _drawPerkDraftOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.74 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#120A1C'));

        // Draft Header Pill + Upcoming Night Mutator Badge(s)
        g.save();
        g.translate(W * 0.5 * (1 - s), 124 * (1 - s));
        g.scale(s, s);

        const nextTag = this._pendingNextMode === 'endless' ? `∞N${this._pendingNextNight}` : `N${this._pendingNextNight + 1}`;
        this._drawStickerBox(g, W * 0.5 - 102, 74, 204, 46, 23, PAPER_CREAM, 4, COMIC_INK, 2.8);
        UiIcons.drawStar(g, W * 0.5 - 66, 97, 12.5, true, COMIC_INK, LAMP_GOLD);
        VfxDraw.drawText(g, `下一夜 ${nextTag}`, W * 0.5 + 14, 84, 'bold 21px PingFang SC', PLUM_WOOD, 'transparent', 0);

        if (this._pendingNextMode === 'endless') {
            const nextThreat = computeEndlessThreat(this._pendingNextNight);
            const muts = nextThreat.mutators;
            const badgeH = 30;
            const badgeY = 132;
            const badgeGap = 12;
            const badgeWidths = muts.map((id) => {
                const sp = NIGHT_MUTATORS[id];
                const txt = muts.length === 1 ? `${sp.label} · ${sp.hint}` : `${sp.label} · ${sp.shortTag || sp.hint}`;
                return Math.max(138, Math.round(txt.length * 11.5 + 48));
            });
            const totalW = badgeWidths.reduce((a, b) => a + b, 0) + Math.max(0, muts.length - 1) * badgeGap;
            let curX = W * 0.5 - totalW * 0.5;
            for (let mi = 0; mi < muts.length; mi++) {
                const mut = muts[mi];
                const mSpec = NIGHT_MUTATORS[mut];
                const bw = badgeWidths[mi];
                const txt = muts.length === 1 ? `${mSpec.label} · ${mSpec.hint}` : `${mSpec.label} · ${mSpec.shortTag || mSpec.hint}`;
                this._drawStickerBox(g, curX, badgeY, bw, badgeH, 15, PLUM_WOOD, 3, mSpec.color, 2.2);
                this._drawMutatorIcon(g, mut, curX + 18, badgeY + badgeH * 0.5, 7.5);
                VfxDraw.drawText(g, txt, curX + bw * 0.5 + 10, badgeY + 7.5, 'bold 12px PingFang SC', mSpec.color, 'transparent', 0);
                curX += bw + badgeGap;
            }
        } else {
            const nextSpec = NIGHT_SPECS[Math.min(NIGHT_SPECS.length - 1, Math.max(0, this._pendingNextNight))];
            if (nextSpec) {
                const bw = Math.max(196, Math.round(nextSpec.title.length * 14 + 44));
                const bx = W * 0.5 - bw * 0.5;
                this._drawStickerBox(g, bx, 132, bw, 30, 15, PLUM_WOOD, 3, LAMP_GOLD, 2.0);
                UiIcons.drawMoon(g, bx + 18, 147, 7.2, LAMP_BRIGHT, PLUM_WOOD);
                VfxDraw.drawText(g, nextSpec.title, W * 0.5 + 8, 139.5, 'bold 12.5px PingFang SC', PAPER_CREAM, 'transparent', 0);
            }
        }
        g.restore();

        // 3 Staggered Deal-In Perk Cards (i * 0.08s), smooth continuous sp.hoverT glow & lift (ZERO 4px active snap!)
        const picks = this._model.pendingPerkDraft ?? [];
        for (let i = 0; i < picks.length; i++) {
            const p = picks[i];
            const cardDelay = i * 0.08;
            const rawCardT = Math.max(0, Math.min(1, (this._modalElapsed - cardDelay) / 0.26));
            if (rawCardT <= 0.001) continue;
            const dealScale = 0.84 + 0.16 * easeOutBack(rawCardT);
            const dealSlideY = (1 - Math.min(1, rawCardT)) * 28;
            const dealAlpha = Math.min(1, rawCardT * 2.6);

            const cardX = PERK_ROW_X0 + i * (PERK_CARD_W + PERK_CARD_GAP);
            const cardCenterX = cardX + PERK_CARD_W * 0.5;
            const cardCenterY = PERK_ROW_Y + PERK_CARD_H * 0.5;
            const sp = this._ui.getSpring(`perk_${i}`);
            const hoverT = sp.hoverT;
            const smoothLiftY = -hoverT * 5.0;
            const curStacks = this._model.getPerkStacks(p.id);
            const nextStacks = Math.min(p.maxStacks, curStacks + 1);

            VfxDraw.withAlpha(g, dealAlpha, () => {
                g.save();
                g.translate(cardCenterX, cardCenterY + dealSlideY);
                g.scale(dealScale, dealScale);
                g.translate(-cardCenterX, -cardCenterY);

                // Smooth continuous hover halo tinted by p.color (driven purely by hoverT!)
                if (hoverT > 0.005) {
                    VfxDraw.withAlpha(g, hoverT * 0.44, () => {
                        g.drawPath(
                            cardX - 6,
                            PERK_ROW_Y + smoothLiftY - 6,
                            roundRectPath(PERK_CARD_W + 12, PERK_CARD_H + 12, 24),
                            { fillStyle: p.color }
                        );
                    });
                }

                const btn = UiKit.drawSquircleButton(g, {
                    x: cardX,
                    y: PERK_ROW_Y + smoothLiftY,
                    w: PERK_CARD_W,
                    h: PERK_CARD_H,
                    r: 20,
                    fill: PAPER_CREAM,
                    lipColor: PLUM_WOOD,
                    border: COMIC_INK,
                    borderW: 2.8,
                    activeGlow: null,
                    active: false,
                    glossAlpha: 0.24,
                    spring: sp,
                });

                const cardW = PERK_CARD_W * btn.scale;
                const cardH = PERK_CARD_H * btn.scale;
                const cardLeft = btn.cx - cardW * 0.5;
                const cardTop = btn.cy - cardH * 0.5;

                // Continuous hover border glow over card rim (ZERO threshold snap!)
                if (hoverT > 0.005) {
                    VfxDraw.withAlpha(g, hoverT * 0.92, () => {
                        g.drawPath(
                            cardLeft,
                            cardTop,
                            roundRectPath(cardW, cardH, 20),
                            undefined,
                            { strokeStyle: p.color, lineWidth: 3.4 }
                        );
                    });
                }

                // Color-Coded Card Top Header Accent Ribbon using p.color
                g.drawPath(
                    cardLeft + 10 * btn.scale,
                    cardTop + 9 * btn.scale,
                    roundRectPath(cardW - 20 * btn.scale, 10 * btn.scale, 5),
                    { fillStyle: p.color },
                    { strokeStyle: COMIC_INK, lineWidth: 1.5 }
                );

                // Large Crisp Icon inside Dark Plum Medallion ringed with p.color
                const crestY = btn.cy - 64 * btn.scale;
                g.drawCircle(btn.cx, crestY + 3, 35 * btn.scale, COMIC_INK);
                g.drawCircle(btn.cx, crestY, 35 * btn.scale, PLUM_WOOD, p.color, 2.8);
                this._drawPerkIcon(g, p.icon, btn.cx, crestY, 20 * btn.scale, p.color);

                // Full Evocative Perk Name (e.g. "无声如来掌", "花露水护体")
                const nameSize = p.name.length > 6 ? 16 : 19;
                VfxDraw.drawText(g, p.name, btn.cx, btn.cy - 18 * btn.scale, `bold ${nameSize}px PingFang SC`, PLUM_WOOD, 'transparent', 0);

                // Level Upgrade Pill ("Lv.0 → 1" or "满级补给" for bonus supply cards)
                const lvText = p.isBonusSupply ? '满级补给' : `Lv.${curStacks} → ${nextStacks}`;
                const bw = 96 * btn.scale;
                const bh = 25;
                g.drawPath(
                    btn.cx - bw * 0.5,
                    btn.cy + 10 * btn.scale,
                    roundRectPath(bw, bh, 12.5),
                    { fillStyle: PLUM_WOOD },
                    { strokeStyle: p.color, lineWidth: 1.8 }
                );
                VfxDraw.drawText(g, lvText, btn.cx, btn.cy + 10 * btn.scale + 5.5, 'bold 12.5px PingFang SC', p.color, 'transparent', 0);

                // Full Readable Stat Line inside Subtle Warm Plaque (p.shortStat)
                const statW = (PERK_CARD_W - 22) * btn.scale;
                const statH = 32;
                const statY = btn.cy + 43 * btn.scale;
                g.drawPath(
                    btn.cx - statW * 0.5,
                    statY,
                    roundRectPath(statW, statH, 10),
                    { fillStyle: PAPER_WARM },
                    { strokeStyle: '#D6CBB8', lineWidth: 1.4 }
                );
                VfxDraw.drawText(g, p.shortStat, btn.cx, statY + 8.5, 'bold 11.5px PingFang SC', PLUM_WOOD, 'transparent', 0);

                // Stack Pips (or Golden Star emblem for Bonus Supply cards)
                if (p.isBonusSupply) {
                    UiIcons.drawStar(g, btn.cx, btn.cy + 88 * btn.scale, 7.5, true, COMIC_INK, p.color);
                } else {
                    const pipGap = 14;
                    const px0 = btn.cx - ((p.maxStacks - 1) * pipGap) * 0.5;
                    for (let k = 0; k < p.maxStacks; k++) {
                        const owned = k < curStacks;
                        const nextPip = k === curStacks;
                        g.drawCircle(
                            px0 + k * pipGap,
                            btn.cy + 88 * btn.scale,
                            4.2,
                            owned ? p.color : nextPip ? '#22C55E' : '#D6CBB8',
                            COMIC_INK,
                            1.5
                        );
                    }
                }

                // Cute Round Keycap [1] [2] [3]
                this._drawRoundKeyBadge(g, btn.cx, btn.cy + 111 * btn.scale, `${i + 1}`, hoverT > 0.4 ? p.color : PAPER_WARM, COMIC_INK);

                g.restore();
            });
        }

        // Compact Active Perks mini-medallion strip below the 3 draft cards!
        VfxDraw.withAlpha(g, Math.min(1, this._modalAnim * 1.8), () => {
            this._drawActivePerksStrip(g, W * 0.5, PERK_ROW_Y + PERK_CARD_H + 40);
        });
    }
}
