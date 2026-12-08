import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import {
    easeOutBack,
    easeOutCubic,
    roundRectPath,
    UiButtonSpring,
    UiFeedbackState,
    UiIconAtlas,
    UiIconId,
    UiIcons,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    BOSS_WALL_THRESHOLDS,
    format2048Display,
    getTierColors,
    JELLY_SKINS,
    JELLY_UPGRADES,
    JellyAudio,
    JellyRunModel,
    JellySkinId,
    JellyUpgradeId,
} from './JellyRunModel';

type TrackObjKind =
    | 'cube'
    | 'barrier'
    | 'wedge'
    | 'roller'
    | 'saw'
    | 'ring'
    | 'cash'
    | 'gate'
    | 'wildcard'
    | 'shield'
    | 'boost'
    | 'boss_wall';
type GateOp = 'mul2' | 'addHalf' | 'div2' | 'greed_mul2' | 'safe_shield' | 'mystery';
type CubeSyncRole = 'none' | 'match' | 'half' | 'double';
type TrackLayout = 'full' | 'narrow' | 'split_rails';
type CubeExpr = 'normal' | 'happy' | 'panic' | 'fever' | 'dizzy';

interface ProjResult {
    y: number;
    scale: number;
    halfW: number;
    centerX: number;
}

interface TrackObject {
    id: number;
    z: number;
    vz: number;
    laneX: number;
    baseLaneX: number;
    sweepAmp: number;
    sweepSpeed: number;
    vxLane: number;
    width: number;
    kind: TrackObjKind;
    value: number;
    hit: boolean;
    closeCalled: boolean;
    pushCooldown: number;
    homeTargetId: number;
    magnetPulled: boolean;
    sx: number;
    vsx: number;
    flashT: number;
    syncRole: CubeSyncRole;
    gateOp: GateOp | null;
    gateGroupId: number;
    pushChain: number;
}

interface TrackSegment {
    zStart: number;
    zEnd: number;
    layout: TrackLayout;
    rescuedSpawned: boolean;
    hasBridgePlank: boolean;
}

interface TrailSample {
    laneX: number;
    z: number;
    yLift: number;
}

interface PlayerCube {
    laneX: number;
    vxLane: number;
    value: number;
    yLift: number;
    vyLift: number;
    sx: number;
    vsx: number;
    shearX: number;
    vShearX: number;
    bankDeg: number;
    falling: boolean;
    crushedTimer: number;
    offTrackTimer: number;
    flashT: number;
    blinkTimer: number;
    blinkDur: number;
    expr: CubeExpr;
    exprTimer: number;
    trail: TrailSample[];
    lastTrailZ: number;
}

interface JellyDroplet {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
    gravity: number;
}

interface ShockRing {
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

interface SliceFlash {
    active: boolean;
    x: number;
    y: number;
    life: number;
    maxLife: number;
    angle: number;
}

interface ConfettiPiece {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vRot: number;
    flip: number;
    vFlip: number;
    w: number;
    h: number;
    color: string;
    life: number;
    maxLife: number;
}

interface MelonChip {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    life: number;
}

interface CrownBurstRing {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    life: number;
    maxLife: number;
    isLegend: boolean;
    rot: number;
}

interface CloudProp {
    x: number;
    y: number;
    scale: number;
    speed: number;
}

interface CandyToast {
    x: number;
    y: number;
    vy: number;
    text: string;
    color: string;
    lipColor: string;
    size: number;
    life: number;
    maxLife: number;
    pill: boolean;
    strokeW: number;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

const BASE_HORIZON_Y = 222;
const BASE_VIEW_DIST = 1180;
const BASE_PLAYER_Y = 905;
const TRACK_HALF_W_BOTTOM = 268;
const TRACK_HALF_W_TOP = 88;
const DISC_MULTS = [2, 3, 4, 5, 8, 10, 15];
const RUN_MILESTONES = [128, 256, 512, 1024, 2048, 4096] as const;

const OUTLINE = '#2D144D';
const CREAM = '#FFFDF7';
const CANDY_PINK = '#FF4D8D';
const CANDY_PINK_LIP = '#C81E68';
const CANDY_ORANGE = '#FF8A2B';
const CANDY_ORANGE_LIP = '#C2410C';
const CANDY_MINT = '#22D3A6';
const CANDY_MINT_LIP = '#0D9488';
const CANDY_LEMON = '#FDE047';
const CANDY_LEMON_LIP = '#CA8A04';
const CANDY_SKY = '#38BDF8';
const CANDY_SKY_LIP = '#0284C7';
const CANDY_GRAPE = '#A855F7';
const CANDY_GRAPE_LIP = '#7E22CE';
const RAINBOW_COLS = ['#FF4D8D', '#FF8A2B', '#FDE047', '#22D3A6', '#38BDF8', '#A855F7'];

const FEVER_CHAIN_REQ = 4;
const COMBO_DECAY_MAX = 3.5;
const FEVER_DURATION = 5.0;
const COYOTE_TIME = 0.12;
const INPUT_BUFFER_DUR = 0.14;
const GESTURE_DEBOUNCE = 0.18;
const FIXED_SIM_DT = 1 / 60;

// Biome-matched runway track identity palettes (curbs, dashes, under-slab, deck tint)
const BIOME_TRACK_THEMES: Record<
    string,
    { slabTop: string; slabL: string; slabR: string; deck: string; curb: string; rail: string; dash: string }
> = {
    tropical_cyan: {
        slabTop: '#60A5FA',
        slabL: '#3B82F6',
        slabR: '#2563EB',
        deck: '#FFFDF9',
        curb: CANDY_PINK,
        rail: '#93C5FD',
        dash: '#BAE6FD',
    },
    sunset_sorbet: {
        slabTop: '#FB923C',
        slabL: '#F97316',
        slabR: '#EA580C',
        deck: '#FFFBEB',
        curb: '#FB7185',
        rail: '#FDBA74',
        dash: '#FDE68A',
    },
    mint_glacier: {
        slabTop: '#2DD4BF',
        slabL: '#14B8A6',
        slabR: '#0D9488',
        deck: '#F0FDFA',
        curb: '#06B6D4',
        rail: '#5EEAD4',
        dash: '#99F6E4',
    },
    neon_soda: {
        slabTop: '#8B5CF6',
        slabL: '#7C3AED',
        slabR: '#5B21B6',
        deck: '#FAF5FF',
        curb: '#E879F9',
        rail: '#C4B5FD',
        dash: '#DDD6FE',
    },
};

// Shop, Ready CTA & Result modal layout constants (shared between hit-testing and drawing for 0px drift)
const SHOP_CARD_X = 46;
const SHOP_CARD_Y = 158;
const SHOP_CARD_W = W - 92;
const SHOP_CARD_H = 974;
const SHOP_SKIN_TOP = 266;
const SHOP_SKIN_ROW_STEP = 324;
const SHOP_SKIN_H = 304;
const SHOP_UPG_TOP = 968;
const READY_CTA_X = W * 0.5 - 168;
const READY_CTA_Y = 666;
const READY_CTA_W = 336;
const READY_CTA_H = 76;
const WIN_BTN_TOP = 606;
const WIN_BTN_SECOND = 694;
const FAIL_BTN_TOP = 604;
const FAIL_BTN_SECOND = 692;

// 4px stepped GPU char-atlas font buckets (16/20/24/28/32/36) — slashes dynamic GPU atlas churn by >85%!
const FONT_BUCKETS: Record<number, string> = {
    16: 'bold 16px PingFang SC',
    20: 'bold 20px PingFang SC',
    24: 'bold 24px PingFang SC',
    28: 'bold 28px PingFang SC',
    32: 'bold 32px PingFang SC',
    36: 'bold 36px PingFang SC',
};

function bucketFontSize(rawPx: number): number {
    const stepped = Math.round(rawPx / 4) * 4;
    return stepped < 16 ? 16 : stepped > 36 ? 36 : stepped;
}

// Pre-allocated unit-circle cos/sin LUTs (interleaved [cos0, sin0, ...]) for zero-trig ellipse generation
const UNIT_CIRCLE_LUT = new Map<number, Float32Array>();
function getUnitCircleLut(segs: number): Float32Array {
    let lut = UNIT_CIRCLE_LUT.get(segs);
    if (!lut) {
        lut = new Float32Array(segs * 2);
        const step = (Math.PI * 2) / segs;
        for (let i = 0; i < segs; i++) {
            const a = i * step;
            lut[i * 2] = Math.cos(a);
            lut[i * 2 + 1] = Math.sin(a);
        }
        UNIT_CIRCLE_LUT.set(segs, lut);
    }
    return lut;
}
for (const segCount of [10, 12, 14, 16, 18, 20]) {
    getUnitCircleLut(segCount);
}

// Pre-computed upper-left cube gloss shoulder arc unit offsets (6 points + tip dot)
const GLOSS_ARC_LUT = new Float32Array(14);
for (let k = 0; k <= 5; k++) {
    const ang = Math.PI * (1.04 + (k / 5) * 0.42);
    GLOSS_ARC_LUT[k * 2] = Math.cos(ang);
    GLOSS_ARC_LUT[k * 2 + 1] = Math.sin(ang);
}
GLOSS_ARC_LUT[12] = Math.cos(Math.PI * 1.54);
GLOSS_ARC_LUT[13] = Math.sin(Math.PI * 1.54);

function clamp(v: number, lo: number, hi: number): number {
    return v < lo ? lo : v > hi ? hi : v;
}

export class JellyRunGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _worldLayer!: Laya.Sprite;
    private _hudLayer!: Laya.Sprite;
    private readonly _model = new JellyRunModel();
    private readonly _sfx = new JellyAudio();
    private readonly _uiState = new UiFeedbackState();
    private readonly _uiAudio = new UiMicroAudio();

    // Run state
    private _cubes: PlayerCube[] = [];
    private _splitHeld = false;
    private _splitSpread = 0;
    private _steerX = 0;
    private _prevSteerX = 0;
    private _steerVelX = 0;
    private _z = 0;
    private _baseSpeed = 375;
    private _trackLen = 4900;
    private _nextSpawnZ = 0;
    private _segCounter = 0;
    private _gateCounter = 0;
    private _objSeq = 1;
    private _objects: TrackObject[] = [];
    private _segments: TrackSegment[] = [];

    // Fairness, Sugar Fever & Scoring
    private _invulnTimer = 0;
    private _streak = 0;
    private _comboTimer = 0;
    private _feverTimer = 0;
    private _turboTimer = 0;
    private _gutsUsed = false;
    private _simAccum = 0;
    private _gauntletWallsSmashed = 0;
    private _gauntletBonusAwarded = 0;
    private _displayCoins = 0;
    private _bubbleShield = false;
    private _closeCalls = 0;
    private _cliffDanger = 0;
    private _sprintBoosted = false;
    private _sprintPerfect: 0 | 1 | 2 = 0;
    private _sprintCursor = 0;
    private _sprintCursorPrev = 0.5;
    private _recentRunValue = 8;
    private _runMaxValue = 8;
    private _highestCelebratedMilestone = 0;
    private _hitstopTimer = 0;
    private _coinPopTimer = 0;
    private _feverSparkTimer = 0;

    // Finish launch state (multi-hop multiplier staircase climb)
    private _phase: 'ready' | 'run' | 'launch' | 'win' | 'fail' = 'ready';
    private _launchZ = 0;
    private _hopIdx = 0;
    private _hopT = 0;
    private _reachedDiscIdx = -1;
    private _launchTouchedDown = false;
    private _launchHoldTimer = 0;
    private _landedDiscIdx = 0;
    private _targetMult = 2;
    private _lastPayout = 0;
    private _doubled = false;
    private _revived = false;
    private _shopOpen = false;
    private _modalPopT = 0;

    // Lifecycle & Reward-Ad race guards
    private _runGen = 0;
    private _adPending = false;
    private _disposed = false;

    // Silky One-Thumb Controls, Multi-Touch ID Tracking & Input Buffer
    private _dragging = false;
    private _dragTouchId: number | null = null;
    private _dragRefY = 0;
    private _dragLastX = 0;
    private _dragLastY = 0;
    private _gestureDebounce = 0;
    private _inputBufferAction: 'split' | 'merge' | null = null;
    private _inputBufferTimer = 0;
    private _keyLeft = false;
    private _keyRight = false;

    // Dynamic 2.5D Chase Camera Rig (World-only transform, HUD rock-steady!)
    private _camHorizonY = BASE_HORIZON_Y;
    private _camViewDist = BASE_VIEW_DIST;
    private _camPlayerY = BASE_PLAYER_Y;
    private _camX = 0;
    private _camRollDeg = 0;
    private _camZoom = 1.0;
    private _camZoomPunch = 0;
    private _camLookAhead = 0;
    private _camShakeX = 0;
    private _camShakeY = 0;
    private _camShakeVX = 0;
    private _camShakeVY = 0;

    // Scenery & Zero-GC VFX Pools
    private _time = 0;
    private readonly _clouds: CloudProp[] = [];
    private readonly _droplets: JellyDroplet[] = [];
    private _dropletCursor = 0;
    private readonly _shockRings: ShockRing[] = [];
    private _ringCursor = 0;
    private readonly _crownRings: CrownBurstRing[] = [];
    private _crownRingCursor = 0;
    private readonly _sliceFlashes: SliceFlash[] = [];
    private _sliceCursor = 0;
    private readonly _confetti: ConfettiPiece[] = [];
    private _confettiCursor = 0;
    private readonly _melonChips: MelonChip[] = [];
    private _melonCursor = 0;
    private readonly _floats: CandyToast[] = [];

    // Zero-GC frame scratch arrays, projection out-objects & per-frame polygon pool
    private readonly _aliveScratch: PlayerCube[] = [];
    private readonly _visibleScratch: TrackObject[] = [];
    private readonly _projScratchA: ProjResult = { y: 0, scale: 1, halfW: TRACK_HALF_W_BOTTOM, centerX: W * 0.5 };
    private readonly _projScratchB: ProjResult = { y: 0, scale: 1, halfW: TRACK_HALF_W_BOTTOM, centerX: W * 0.5 };
    private readonly _projScratchLane: ProjResult = { y: 0, scale: 1, halfW: TRACK_HALF_W_BOTTOM, centerX: W * 0.5 };
    private readonly _polyPool: number[][] = [];
    private _polyPoolCursor = 0;
    private readonly _ribbonLeftScratch: number[] = [];
    private readonly _ribbonRightScratch: number[] = [];
    private readonly _coinSpring: UiButtonSpring = { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
    private _cachedWxBtnY: number | null = null;
    private _uiAudioAttachedCtx: AudioContext | null = null;

    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    private _pointerUpHandler!: (e: PointerEvent) => void;
    private _blurHandler!: () => void;
    private _audioGestureHandler!: () => void;
    private _visibilityHandler!: () => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    private get _isFever(): boolean {
        return this._feverTimer > 0;
    }

    protected override onInit(): void {
        this._model.load();
        this._displayCoins = this._model.coins;
        this._sfx.muted = this._model.muted;
        this._uiAudio.muted = this._model.muted;
        void UiIconAtlas.preload(['core', 'combat', 'craft']);

        this._vp = new VerticalViewport(this.root, '#38BDF8');

        this._worldLayer = new Laya.Sprite();
        this._worldLayer.size(W, H);
        this._worldLayer.pivot(W * 0.5, H * 0.5);
        this._worldLayer.pos(W * 0.5, H * 0.5);
        this._vp.content.addChild(this._worldLayer);

        this._hudLayer = new Laya.Sprite();
        this._hudLayer.size(W, H);
        this._vp.content.addChild(this._hudLayer);

        this._initPoolsAndScenery();
        this._resetRun(false);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            this._unlockAudio();
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = true;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                e.preventDefault();
                if (this._phase === 'run') this._requestSplitOrMerge('split');
            }
            if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                e.preventDefault();
                if (this._phase === 'run') this._requestSplitOrMerge('merge');
            }
            if (e.code === 'Space') {
                e.preventDefault();
                if (this._shopOpen) {
                    this._shopOpen = false;
                    return;
                }
                if (this._phase === 'ready') {
                    this._phase = 'run';
                    this._uiAudio.playClickPop(1.1);
                    this._syncBgmState();
                } else if (this._phase === 'run') {
                    if (!this._tryFinishTimingTap()) {
                        this._requestSplitOrMerge(this._splitHeld ? 'merge' : 'split');
                    }
                } else if (this._phase === 'win' || this._phase === 'fail') {
                    this._uiAudio.playClickPop(1.15);
                    this._resetRun(true);
                }
            }
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = false;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = false;
        };
        this._pointerUpHandler = (e: PointerEvent) => {
            // Cancel desktop mouse drag when released outside canvas without disturbing multi-touch thumb 1
            if (!e || e.pointerType !== 'touch') {
                this._dragging = false;
                this._dragTouchId = null;
                this._uiState.setPressed(null);
            }
        };
        this._blurHandler = () => {
            this._keyLeft = false;
            this._keyRight = false;
            this._dragging = false;
            this._dragTouchId = null;
            this._uiState.setPressed(null);
        };
        this._audioGestureHandler = () => {
            if (!this._disposed && !this._model.muted) {
                this._unlockAudio();
            }
        };
        this._visibilityHandler = () => {
            if (!this._disposed && !this._model.muted && typeof document !== 'undefined' && document.visibilityState === 'visible') {
                this._unlockAudio();
            }
        };
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
            window.addEventListener('pointerup', this._pointerUpHandler);
            window.addEventListener('blur', this._blurHandler);
            // Capture native DOM gestures so ComfyUI jelly_bgm.m4a unlocks seamlessly on very first Ready/Run interaction
            window.addEventListener('pointerdown', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('touchstart', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('touchend', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('mousedown', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('click', this._audioGestureHandler, { capture: true, passive: true });
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('visibilitychange', this._visibilityHandler);
        }
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        this._disposed = true;
        this._runGen++;
        this._adPending = false;
        this._uiAudioAttachedCtx = null;
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('keyup', this._keyUpHandler);
            window.removeEventListener('pointerup', this._pointerUpHandler);
            window.removeEventListener('blur', this._blurHandler);
            window.removeEventListener('pointerdown', this._audioGestureHandler, true);
            window.removeEventListener('touchstart', this._audioGestureHandler, true);
            window.removeEventListener('touchend', this._audioGestureHandler, true);
            window.removeEventListener('mousedown', this._audioGestureHandler, true);
            window.removeEventListener('click', this._audioGestureHandler, true);
        }
        if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', this._visibilityHandler);
        }
        this._sfx.dispose();
        this._uiAudio.dispose();
        this._vp.dispose();
    }

    private _unlockAudio(): void {
        const ctx = this._sfx.unlock();
        if (ctx) {
            if (this._uiAudioAttachedCtx !== ctx) {
                this._uiAudio.attachContext(ctx);
                this._uiAudioAttachedCtx = ctx;
            }
        } else {
            this._uiAudio.unlock();
        }
        this._syncBgmState();
    }

    private _syncBgmState(): void {
        if (this._model.muted) {
            this._sfx.setBgmState('muted');
            return;
        }
        if (this._shopOpen || this._phase === 'ready' || this._phase === 'fail') {
            this._sfx.setBgmState('ready');
        } else if (this._phase === 'win') {
            this._sfx.setBgmState('win');
        } else if (this._phase === 'run' && this._isFever) {
            this._sfx.setBgmState('fever');
        } else {
            this._sfx.setBgmState('run');
        }
    }

    private _initPoolsAndScenery(): void {
        for (let i = 0; i < 120; i++) {
            this._droplets.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 8,
                color: CANDY_PINK,
                life: 0,
                maxLife: 0.4,
                gravity: 420,
            });
        }
        for (let i = 0; i < 24; i++) {
            this._shockRings.push({
                active: false,
                x: 0,
                y: 0,
                r: 12,
                maxR: 90,
                color: '#FFFFFF',
                life: 0,
                maxLife: 0.35,
                lineW: 4,
            });
        }
        for (let i = 0; i < 6; i++) {
            this._crownRings.push({
                active: false,
                x: 0,
                y: 0,
                r: 22,
                maxR: 150,
                life: 0,
                maxLife: 0.58,
                isLegend: false,
                rot: 0,
            });
        }
        for (let i = 0; i < 8; i++) {
            this._sliceFlashes.push({
                active: false,
                x: 0,
                y: 0,
                life: 0,
                maxLife: 0.24,
                angle: 0,
            });
        }
        for (let i = 0; i < 140; i++) {
            this._confetti.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                rot: 0,
                vRot: 0,
                flip: 0,
                vFlip: 0,
                w: 12,
                h: 7,
                color: CANDY_PINK,
                life: 0,
                maxLife: 1.5,
            });
        }
        for (let i = 0; i < 40; i++) {
            this._melonChips.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                rot: 0,
                life: 0,
            });
        }
        // Parallax fluffy marshmallow clouds
        const cloudSeeds = [
            { x: 95, y: 120, scale: 0.9, speed: 12 },
            { x: 350, y: 95, scale: 1.15, speed: 9 },
            { x: 610, y: 138, scale: 0.85, speed: 14 },
            { x: 215, y: 185, scale: 0.7, speed: 7 },
            { x: 520, y: 192, scale: 0.78, speed: 10 },
        ];
        for (const c of cloudSeeds) this._clouds.push(c);
    }

    private _clearPools(): void {
        for (let i = 0; i < this._droplets.length; i++) this._droplets[i].active = false;
        for (let i = 0; i < this._shockRings.length; i++) this._shockRings[i].active = false;
        for (let i = 0; i < this._crownRings.length; i++) this._crownRings[i].active = false;
        for (let i = 0; i < this._sliceFlashes.length; i++) this._sliceFlashes[i].active = false;
        for (let i = 0; i < this._confetti.length; i++) this._confetti[i].active = false;
        for (let i = 0; i < this._melonChips.length; i++) this._melonChips[i].active = false;
        this._floats.length = 0;
    }

    private _resetRun(autoStart: boolean): void {
        this._runGen++;
        this._adPending = false;
        this._keyLeft = false;
        this._keyRight = false;

        const startVal = this._model.getStartValue();
        this._cubes = [this._makePlayerCube(0, startVal)];
        this._bubbleShield = false;
        this._splitHeld = false;
        this._splitSpread = 0;
        this._steerX = 0;
        this._prevSteerX = 0;
        this._steerVelX = 0;
        this._z = 0;
        this._baseSpeed = 375 + Math.min(125, (this._model.level - 1) * 14);
        this._trackLen = this._model.endlessMode ? 999999 : 4900 + Math.min(2000, (this._model.level - 1) * 350);
        this._objects.length = 0;
        this._segments.length = 0;
        this._clearPools();

        this._invulnTimer = 0;
        this._streak = 0;
        this._comboTimer = 0;
        this._feverTimer = 0;
        this._turboTimer = 0;
        this._gutsUsed = false;
        this._simAccum = 0;
        this._gauntletWallsSmashed = 0;
        this._gauntletBonusAwarded = 0;
        this._closeCalls = 0;
        this._cliffDanger = 0;
        this._sprintBoosted = false;
        this._sprintPerfect = 0;
        this._sprintCursorPrev = 0.5;
        this._recentRunValue = startVal;
        this._runMaxValue = startVal;
        this._highestCelebratedMilestone = startVal;
        this._hitstopTimer = 0;
        this._coinPopTimer = 0;
        this._feverSparkTimer = 0;

        this._launchZ = 0;
        this._hopIdx = 0;
        this._hopT = 0;
        this._reachedDiscIdx = -1;
        this._launchTouchedDown = false;
        this._launchHoldTimer = 0;
        this._modalPopT = 0;

        this._gestureDebounce = 0;
        this._inputBufferAction = null;
        this._inputBufferTimer = 0;
        this._dragging = false;
        this._dragTouchId = null;

        this._camHorizonY = BASE_HORIZON_Y;
        this._camViewDist = BASE_VIEW_DIST;
        this._camPlayerY = BASE_PLAYER_Y;
        this._camX = 0;
        this._camRollDeg = 0;
        this._camZoom = 1.0;
        this._camZoomPunch = 0;
        this._camLookAhead = 0;
        this._camShakeX = 0;
        this._camShakeY = 0;
        this._camShakeVX = 0;
        this._camShakeVY = 0;

        this._model.runCash = 0;
        this._model.mergeChain = 0;
        this._phase = autoStart ? 'run' : 'ready';
        this._doubled = false;
        this._revived = false;

        this._nextSpawnZ = 420;
        this._segCounter = 0;
        this._gateCounter = 0;
        this._ensureAdaptiveCourseAhead();
        if (!this._model.endlessMode) {
            this._spawnBossWallGauntlet();
        }
        this._syncBgmState();
    }

    /** Spawns the 5 physical translucent Candy-Glass Boss Walls (128..2048) along the climax gauntlet strip! */
    private _spawnBossWallGauntlet(): void {
        const startZ = this._trackLen - 580;
        for (let i = 0; i < BOSS_WALL_THRESHOLDS.length; i++) {
            const wallZ = startZ + i * 100;
            this._objects.push(this._makeObj(wallZ, 0, 1.85, 'boss_wall', BOSS_WALL_THRESHOLDS[i], 'none'));
        }
    }

    private _hasAffordableShopItem(): boolean {
        for (let i = 0; i < JELLY_SKINS.length; i++) {
            const sk = JELLY_SKINS[i];
            if (!this._model.ownedSkins.includes(sk.id) && this._model.coins >= sk.price) return true;
        }
        for (let i = 0; i < JELLY_UPGRADES.length; i++) {
            const u = JELLY_UPGRADES[i];
            const lv = this._model.upgrades[u.id] ?? 0;
            if (lv < u.maxLevel && this._model.coins >= this._model.getUpgradeCost(u.id)) return true;
        }
        return false;
    }

    private _makePlayerCube(laneX: number, value: number): PlayerCube {
        return {
            laneX,
            vxLane: 0,
            value,
            yLift: 0,
            vyLift: 0,
            sx: 1,
            vsx: 0,
            shearX: 0,
            vShearX: 0,
            bankDeg: 0,
            falling: false,
            crushedTimer: 0,
            offTrackTimer: 0,
            flashT: 0,
            blinkTimer: 1.8 + Math.random() * 2.4,
            blinkDur: 0,
            expr: 'normal',
            exprTimer: 0,
            trail: [],
            lastTrailZ: this._z,
        };
    }

    private _fillAliveScratch(): PlayerCube[] {
        this._aliveScratch.length = 0;
        for (let i = 0; i < this._cubes.length; i++) {
            const c = this._cubes[i];
            if (!c.falling) this._aliveScratch.push(c);
        }
        return this._aliveScratch;
    }

    private _playerCubeSize(val: number, isSplitPair: boolean): number {
        const tier = clamp(Math.log2(Math.max(2, val)) - 1, 0, 10);
        const base = 88 + tier * 3.4;
        return isSplitPair ? base * 0.88 : base;
    }

    private _steerLimit(): number {
        const alive = this._fillAliveScratch();
        // Tightened 0.26 split limit guarantees clean rail margin over split_rails chasm (±0.24)
        return this._splitHeld || alive.length >= 2 ? 0.26 : 0.86;
    }

    private _triggerShake(ix: number, iy: number): void {
        this._camShakeVX += ix;
        this._camShakeVY += iy;
    }

    private _spawnDroplets(x: number, y: number, count: number, color: string, speed = 240, size = 8.5, rainbow = false): void {
        for (let i = 0; i < count; i++) {
            const d = this._droplets[this._dropletCursor];
            this._dropletCursor = (this._dropletCursor + 1) % this._droplets.length;
            const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
            const sp = speed * (0.45 + Math.random() * 0.85);
            const life = 0.28 + Math.random() * 0.28;
            d.active = true;
            d.x = x + (Math.random() - 0.5) * 14;
            d.y = y + (Math.random() - 0.5) * 14;
            d.vx = Math.cos(a) * sp;
            d.vy = Math.sin(a) * sp - 90;
            d.size = size * (0.65 + Math.random() * 0.65);
            d.color = rainbow ? RAINBOW_COLS[i % RAINBOW_COLS.length] : color;
            d.life = life;
            d.maxLife = life;
            d.gravity = 560;
        }
    }

    private _spawnShockRing(x: number, y: number, maxR: number, color: string, lineW = 4.5, dur = 0.32): void {
        const r = this._shockRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._shockRings.length;
        r.active = true;
        r.x = x;
        r.y = y;
        r.r = 10;
        r.maxR = maxR;
        r.color = color;
        r.life = dur;
        r.maxLife = dur;
        r.lineW = lineW;
    }

    private _spawnSliceFlash(x: number, y: number): void {
        const s = this._sliceFlashes[this._sliceCursor];
        this._sliceCursor = (this._sliceCursor + 1) % this._sliceFlashes.length;
        s.active = true;
        s.x = x;
        s.y = y;
        s.life = 0.24;
        s.maxLife = 0.24;
        s.angle = (Math.random() - 0.5) * 0.22;
    }

    private _spawnConfetti(x: number, y: number, count: number, spreadX = 320, upVel = 420): void {
        for (let i = 0; i < count; i++) {
            const p = this._confetti[this._confettiCursor];
            this._confettiCursor = (this._confettiCursor + 1) % this._confetti.length;
            const life = 1.1 + Math.random() * 0.9;
            p.active = true;
            p.x = x + (Math.random() - 0.5) * 80;
            p.y = y + (Math.random() - 0.5) * 30;
            p.vx = (Math.random() - 0.5) * spreadX * 2;
            p.vy = -upVel * (0.45 + Math.random() * 0.85);
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 11;
            p.flip = Math.random() * Math.PI * 2;
            p.vFlip = 6 + Math.random() * 8;
            p.w = 10 + Math.random() * 7;
            p.h = 6 + Math.random() * 4;
            p.color = RAINBOW_COLS[i % RAINBOW_COLS.length];
            p.life = life;
            p.maxLife = life;
        }
    }

    /** Celebratory radial candy-confetti fountain erupting outward & upward on 2048 milestone breakthroughs! */
    private _spawnRadialConfettiFountain(x: number, y: number, count: number, isLegend: boolean): void {
        for (let i = 0; i < count; i++) {
            const p = this._confetti[this._confettiCursor];
            this._confettiCursor = (this._confettiCursor + 1) % this._confetti.length;
            const frac = count > 1 ? i / (count - 1) : 0.5;
            // Lush 240-degree upward radial umbrella fountain with golden glitter pieces on 2048+
            const angle = -Math.PI * 1.16 + frac * Math.PI * 1.32 + (Math.random() - 0.5) * 0.22;
            const speed = (isLegend ? 320 : 250) + Math.random() * (isLegend ? 310 : 250);
            const life = (isLegend ? 1.4 : 1.15) + Math.random() * 0.85;
            p.active = true;
            p.x = x + Math.cos(angle) * (10 + Math.random() * 14);
            p.y = y + Math.sin(angle) * (10 + Math.random() * 14);
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed - (isLegend ? 175 : 130);
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 13;
            p.flip = Math.random() * Math.PI * 2;
            p.vFlip = 7 + Math.random() * 9;
            p.w = (isLegend ? 12 : 10) + Math.random() * 7;
            p.h = (isLegend ? 7 : 6) + Math.random() * 4;
            p.color =
                isLegend && i % 3 === 0
                    ? CANDY_LEMON
                    : isLegend && i % 7 === 0
                    ? '#FFFFFF'
                    : RAINBOW_COLS[i % RAINBOW_COLS.length];
            p.life = life;
            p.maxLife = life;
        }
    }

    private _spawnCrownBurstRing(x: number, y: number, maxR: number, isLegend: boolean): void {
        const cr = this._crownRings[this._crownRingCursor];
        this._crownRingCursor = (this._crownRingCursor + 1) % this._crownRings.length;
        const dur = isLegend ? 0.72 : 0.58;
        cr.active = true;
        cr.x = x;
        cr.y = y;
        cr.r = 22;
        cr.maxR = maxR;
        cr.life = dur;
        cr.maxLife = dur;
        cr.isLegend = isLegend;
        cr.rot = -Math.PI * 0.5;
    }

    private _spawnMelonChip(x: number, y: number): void {
        const m = this._melonChips[this._melonCursor];
        this._melonCursor = (this._melonCursor + 1) % this._melonChips.length;
        m.active = true;
        m.x = x + (Math.random() - 0.5) * 44;
        m.y = y + 26;
        m.vx = (Math.random() - 0.5) * 95;
        m.vy = 75 + Math.random() * 75;
        m.rot = Math.random() * 6.28;
        m.life = 0.68;
    }

    private _pushFloat(
        x: number,
        y: number,
        text: string,
        color: string,
        size = 28,
        life = 0.85,
        pill = false,
        lipColor = CANDY_ORANGE_LIP,
        strokeW = 4
    ): void {
        if (this._floats.length >= 24) this._floats.shift();
        this._floats.push({
            x: clamp(x, 120, W - 120),
            y,
            vy: pill ? -42 : -76,
            text,
            color,
            lipColor,
            size,
            life,
            maxLife: life,
            pill,
            strokeW,
        });
    }

    /**
     * LIVE-ADAPTIVE COURSE SPAWNER:
     * Generates fair, escalating patterns anchored to the player's LIVE cube values,
     * including push-chain alignments, translucent twin choice gates, and safe split rails.
     */
    private _ensureAdaptiveCourseAhead(): void {
        const horizonLimit = this._model.endlessMode ? this._z + 1580 : Math.min(this._trackLen - 940, this._z + 1580);
        while (this._nextSpawnZ < horizonLimit) {
            const z = this._nextSpawnZ;
            const alive = this._fillAliveScratch();
            let minVal = 2;
            let maxVal = 2;
            if (alive.length === 1) {
                minVal = alive[0].value;
                maxVal = alive[0].value;
            } else if (alive.length >= 2) {
                minVal = Math.min(alive[0].value, alive[1].value);
                maxVal = Math.max(alive[0].value, alive[1].value);
            }
            const hasUnequalPair = alive.length === 2 && alive[0].value !== alive[1].value;

            if (hasUnequalPair) {
                const rescueSide = alive[0].value === minVal ? -0.44 : 0.44;
                this._objects.push(this._makeObj(z, rescueSide, 0.36, 'cube', minVal, 'none'));
                this._objects.push(this._makeObj(z + 185, 0, 0.36, 'cube', maxVal * 2, 'double'));
                this._nextSpawnZ += 365;
                this._segCounter++;
                continue;
            }

            // Seed pattern rotation per level so every stage opens with a fresh layout!
            const pattern = (this._segCounter + this._model.level * 3) % 10;
            const curVal =
                alive.length === 2 && alive[0].value === alive[1].value
                    ? JellyRunModel.combineSplitValues(alive[0].value, alive[1].value)
                    : Math.max(2, maxVal);
            const half = JellyRunModel.splitValue(curVal);

            if (pattern === 0) {
                // Domino push-chain setup (optionally lined up into a breakable candy barrier ahead!)
                const lane = this._segCounter % 2 === 0 ? -0.38 : 0.38;
                const chainLane = lane * 0.65;
                this._objects.push(this._makeObj(z, lane, 0.36, 'cube', curVal, 'match'));
                this._objects.push(this._makeObj(z + 135, chainLane, 0.35, 'cube', curVal, 'match'));
                this._objects.push(this._makeObj(z + 255, chainLane, 0.35, 'cube', curVal, 'match'));
                if (this._segCounter % 2 === 1) {
                    this._objects.push(this._makeObj(z + 335, chainLane, 0.42, 'barrier', 0));
                }
            } else if (pattern === 1 && curVal >= 4) {
                // Twin Rails Chasm + Razor Wedge Splitter (plus sweeping saw tension on deeper cycles!)
                this._segments.push({
                    zStart: z + 96,
                    zEnd: z + 368,
                    layout: 'split_rails',
                    rescuedSpawned: false,
                    hasBridgePlank: false,
                });
                this._objects.push(this._makeObj(z, 0, 0.32, 'wedge', 0));
                this._objects.push(this._makeObj(z + 210, -0.6, 0.34, 'cube', half, 'half'));
                this._objects.push(this._makeObj(z + 210, 0.6, 0.34, 'cube', half, 'half'));
                if (this._segCounter >= 9 && curVal >= 8) {
                    const railSaw = this._makeObj(z + 320, 0, 0.38, 'saw', 0);
                    railSaw.sweepAmp = 0.44;
                    railSaw.sweepSpeed = 2.65;
                    this._objects.push(railSaw);
                }
            } else if (pattern === 2) {
                // Golden-Cyan Jump Hoop over Sweeping Candy Roller into Mint-Gold Star-Coin
                this._objects.push(this._makeObj(z, 0, 0.56, 'ring', 0));
                const roller = this._makeObj(z + 165, 0, 0.54, 'roller', 0);
                roller.sweepAmp = 0.36;
                roller.sweepSpeed = 2.6;
                this._objects.push(roller);
                this._objects.push(this._makeObj(z + 245, 0, 0.34, 'cash', 60));
            } else if (pattern === 3) {
                // Narrow Center Bridge with high-stakes merge cube in dead center
                this._segments.push({
                    zStart: z + 42,
                    zEnd: z + 308,
                    layout: 'narrow',
                    rescuedSpawned: false,
                    hasBridgePlank: false,
                });
                this._objects.push(this._makeObj(z + 170, 0, 0.36, 'cube', curVal, 'match'));
                if (this._segCounter % 2 === 1) {
                    this._objects.push(this._makeObj(z + 290, 0, 0.38, 'shield', 0));
                }
            } else if (pattern === 4 && curVal >= 4) {
                // Spinning Saw-Blade Slicer + Dual-Lane Flank Half-Cubes (alternate with Center Barrier!)
                if (Math.floor(this._segCounter / 9) % 2 === 0) {
                    const saw = this._makeObj(z, 0, 0.42, 'saw', 0);
                    saw.sweepAmp = 0.48;
                    saw.sweepSpeed = 2.85;
                    this._objects.push(saw);
                    this._objects.push(this._makeObj(z + 168, -0.6, 0.34, 'cube', half, 'half'));
                    this._objects.push(this._makeObj(z + 168, 0.6, 0.34, 'cube', half, 'half'));
                    this._objects.push(this._makeObj(z + 238, 0, 0.34, 'cash', 65));
                } else {
                    this._objects.push(this._makeObj(z, 0, 0.38, 'barrier', 0));
                    this._objects.push(this._makeObj(z + 18, -0.62, 0.34, 'cube', half, 'half'));
                    this._objects.push(this._makeObj(z + 18, 0.62, 0.34, 'cube', half, 'half'));
                }
            } else if (pattern === 5) {
                // Sweeping Roller + High-Value Matching Cube + Star-Coin
                const roller = this._makeObj(z, 0, 0.44, 'roller', 0);
                roller.sweepAmp = 0.46;
                roller.sweepSpeed = 2.85;
                this._objects.push(roller);
                const side = this._segCounter % 4 === 1 ? -0.48 : 0.48;
                this._objects.push(this._makeObj(z + 150, side, 0.36, 'cube', curVal, 'match'));
                this._objects.push(this._makeObj(z + 230, -side, 0.34, 'cash', 75));
            } else if (pattern === 6) {
                // Side Barriers -> Thread the center needle for matching cube!
                this._objects.push(this._makeObj(z, -0.68, 0.38, 'barrier', 0));
                this._objects.push(this._makeObj(z, 0.68, 0.38, 'barrier', 0));
                this._objects.push(this._makeObj(z + 28, 0, 0.36, 'cube', curVal, 'match'));
            } else if (pattern === 7) {
                // Rotating Twin Choice Gates: (a) Classic ×2 vs ÷2, (b) Greed Dilemma (×2+金币雨 vs +half+护盾), (c) Mystery ? Candy Gate vs +half!
                const goodSide = this._gateCounter % 2 === 0 ? -0.49 : 0.49;
                const gateStyle = (this._gateCounter + this._model.level) % 3;
                this._gateCounter++;
                const groupId = this._objSeq;
                if (gateStyle === 0) {
                    const leftGate = this._makeObj(z, goodSide, 0.86, 'gate', 2, 'none', 'mul2', groupId);
                    const rightGate = this._makeObj(z, -goodSide, 0.86, 'gate', 2, 'none', 'div2', groupId);
                    this._objects.push(leftGate, rightGate);
                } else if (gateStyle === 1) {
                    const greedGate = this._makeObj(z, goodSide, 0.86, 'gate', 2, 'none', 'greed_mul2', groupId);
                    const safeGate = this._makeObj(z, -goodSide, 0.86, 'gate', half, 'half', 'safe_shield', groupId);
                    this._objects.push(greedGate, safeGate);
                } else {
                    const mysteryGate = this._makeObj(z, goodSide, 0.86, 'gate', 0, 'none', 'mystery', groupId);
                    const steadyGate = this._makeObj(z, -goodSide, 0.86, 'gate', half, 'half', 'addHalf', groupId);
                    this._objects.push(mysteryGate, steadyGate);
                }
                this._objects.push(this._makeObj(z + 175, goodSide * 0.45, 0.34, 'cash', 55));
            } else if (pattern === 9) {
                // Glowing Turbo Boost Strip -> exhilarating high-speed merge sprint + coin trail!
                const boostLane = this._segCounter % 2 === 0 ? -0.34 : 0.34;
                this._objects.push(this._makeObj(z, boostLane, 0.56, 'boost', 0));
                this._objects.push(this._makeObj(z + 145, boostLane, 0.36, 'cube', curVal, 'match'));
                this._objects.push(this._makeObj(z + 245, -boostLane * 0.5, 0.34, 'cash', 70));
                this._objects.push(this._makeObj(z + 320, 0, 0.36, 'cube', curVal, 'match'));
            } else {
                // High-Speed Spinning Saw Slicer Gauntlet: intentionally slice into twin lanes OR dodge for center payout!
                const saw = this._makeObj(z, 0, 0.42, 'saw', 0);
                saw.sweepAmp = 0.54;
                saw.sweepSpeed = 3.15;
                this._objects.push(saw);
                if (curVal >= 4) {
                    this._objects.push(this._makeObj(z + 165, -0.58, 0.34, 'cube', half, 'half'));
                    this._objects.push(this._makeObj(z + 165, 0.58, 0.34, 'cube', half, 'half'));
                    this._objects.push(this._makeObj(z + 275, 0, 0.35, 'cube', curVal, 'match'));
                } else {
                    const side = this._segCounter % 2 === 0 ? -0.46 : 0.46;
                    this._objects.push(this._makeObj(z + 150, side, 0.36, 'cube', curVal, 'match'));
                    this._objects.push(this._makeObj(z + 225, -side, 0.34, 'cash', 60));
                }
                // Rainbow Wildcard Power-Up Cube (merges with ANY value for guaranteed instant ×2!)
                if (this._segCounter >= 5) {
                    this._objects.push(this._makeObj(z + 340, this._segCounter % 2 === 0 ? 0.36 : -0.36, 0.38, 'wildcard', 0));
                }
            }

            this._nextSpawnZ += 408;
            this._segCounter++;
        }
    }

    /** Re-syncs unpassed far track cubes & +half gates (dz > 380) whenever player cube value changes! */
    private _syncFarTrackCubes(): void {
        const alive = this._fillAliveScratch();
        if (alive.length === 0) return;
        let anchorVal = alive[0].value;
        if (alive.length >= 2) {
            anchorVal =
                alive[0].value === alive[1].value
                    ? JellyRunModel.combineSplitValues(alive[0].value, alive[1].value)
                    : Math.max(alive[0].value, alive[1].value);
        }
        anchorVal = Math.max(2, anchorVal);
        const halfVal = JellyRunModel.splitValue(anchorVal);

        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            if (o.hit || o.syncRole === 'none') continue;
            if (o.z - this._z <= 380) continue;
            if (o.kind === 'cube' && Math.abs(o.vz) < 1) {
                if (o.syncRole === 'match') o.value = anchorVal;
                else if (o.syncRole === 'half') o.value = halfVal;
                else if (o.syncRole === 'double') o.value = anchorVal * 2;
            } else if (o.kind === 'gate' && (o.gateOp === 'addHalf' || o.gateOp === 'safe_shield')) {
                o.value = halfVal;
            }
        }
    }

    /** Spawns an immediate rescue matching cube at _z + 300 whenever player holds two unequal split cubes! */
    private _ensureUnequalPairRescue(): void {
        const alive = this._fillAliveScratch();
        if (alive.length !== 2 || alive[0].value === alive[1].value) return;
        if (!this._model.endlessMode && this._z + 340 >= this._trackLen - 220) return;

        const smallIdx = alive[0].value < alive[1].value ? 0 : 1;
        const minVal = alive[smallIdx].value;

        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            if (o.hit || o.kind !== 'cube') continue;
            const dz = o.z - this._z;
            if (dz >= 55 && dz <= 520 && o.value === minVal) return;
        }

        let rescueZ = this._z + 300;
        // Nudge slightly if an obstacle or gate occupies the exact same z slice
        for (let attempt = 0; attempt < 3; attempt++) {
            let blocked = false;
            for (let i = 0; i < this._objects.length; i++) {
                const o = this._objects[i];
                if (o.hit) continue;
                if (Math.abs(o.z - rescueZ) < 62 && (o.kind === 'barrier' || o.kind === 'roller' || o.kind === 'saw' || o.kind === 'gate' || o.kind === 'wedge')) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked) break;
            rescueZ += 72;
        }

        const seg = this._segmentAt(rescueZ);
        let laneX = smallIdx === 0 ? -0.44 : 0.44;
        if (seg?.layout === 'narrow') laneX = 0;
        else if (seg?.layout === 'split_rails') laneX = smallIdx === 0 ? -0.58 : 0.58;

        this._objects.push(this._makeObj(rescueZ, laneX, 0.38, 'cube', minVal, 'none'));
    }

    /** Prevents value-2 split_rails softlock: feeds a rescue 2-cube ahead OR deploys a safety candy plank! */
    private _guardValueTwoSplitRails(): void {
        const alive = this._fillAliveScratch();
        if (alive.length !== 1 || alive[0].value > 2) return;
        for (let i = 0; i < this._segments.length; i++) {
            const seg = this._segments[i];
            if (seg.layout !== 'split_rails') continue;
            const distToStart = seg.zStart - this._z;
            if (distToStart > 175 && distToStart < 1200 && !seg.rescuedSpawned) {
                seg.rescuedSpawned = true;
                this._objects.push(this._makeObj(seg.zStart - 135, 0, 0.4, 'cube', 2, 'none'));
            } else if (distToStart <= 240 && seg.zEnd > this._z - 20) {
                seg.hasBridgePlank = true;
            }
        }
    }

    private _makeObj(
        z: number,
        laneX: number,
        width: number,
        kind: TrackObjKind,
        value: number,
        syncRole: CubeSyncRole = 'none',
        gateOp: GateOp | null = null,
        gateGroupId = 0
    ): TrackObject {
        return {
            id: this._objSeq++,
            z,
            vz: 0,
            laneX,
            baseLaneX: laneX,
            sweepAmp: 0,
            sweepSpeed: 0,
            vxLane: 0,
            width,
            kind,
            value,
            hit: false,
            closeCalled: false,
            pushCooldown: 0,
            homeTargetId: 0,
            magnetPulled: false,
            sx: 1,
            vsx: 0,
            flashT: 0,
            syncRole,
            gateOp,
            gateGroupId,
            pushChain: 0,
        };
    }

    private _segmentAt(z: number): TrackSegment | null {
        for (let i = 0; i < this._segments.length; i++) {
            const seg = this._segments[i];
            if (z >= seg.zStart && z <= seg.zEnd) return seg;
        }
        return null;
    }

    private _layoutAt(z: number): TrackLayout {
        const seg = this._segmentAt(z);
        return seg ? seg.layout : 'full';
    }

    private _isSupportedOnTrack(laneX: number, z: number): boolean {
        const seg = this._segmentAt(z);
        if (!seg) return Math.abs(laneX) <= 0.98;
        if (seg.layout === 'narrow') return Math.abs(laneX) <= 0.41;
        if (seg.hasBridgePlank && Math.abs(laneX) <= 0.36) return true;
        return Math.abs(laneX) >= 0.24 && Math.abs(laneX) <= 0.98;
    }

    private _requestSplitOrMerge(action: 'split' | 'merge'): void {
        if (this._phase !== 'run') return;
        const ok = this._setSplit(action === 'split', false);
        if (!ok) {
            this._inputBufferAction = action;
            this._inputBufferTimer = INPUT_BUFFER_DUR;
        } else {
            this._inputBufferAction = null;
            this._inputBufferTimer = 0;
        }
    }

    private _setSplit(wantSplit: boolean, silentReject = false): boolean {
        if (this._phase !== 'run') return false;
        const alive = this._fillAliveScratch();
        if (alive.length === 0) return false;

        if (wantSplit) {
            if (alive.length === 1 && alive[0].value >= 4) {
                const c = alive[0];
                const half = JellyRunModel.splitValue(c.value);
                // Safe center clamp matching tightened 0.26 split steer limit so rails never trap a cube!
                const safeCenter = clamp(c.laneX, -0.26, 0.26);
                this._steerX = safeCenter;
                const cL = this._makePlayerCube(safeCenter - 0.18, half);
                const cR = this._makePlayerCube(safeCenter + 0.18, half);
                cL.yLift = c.yLift;
                cL.vyLift = c.vyLift + 45;
                cL.sx = 0.84;
                cL.vsx = 4.6;
                cL.vShearX = -6;
                cR.yLift = c.yLift;
                cR.vyLift = c.vyLift + 45;
                cR.sx = 0.84;
                cR.vsx = 4.6;
                cR.vShearX = 6;
                this._cubes = [cL, cR];
                this._splitSpread = 0.18;
                this._splitHeld = true;
                this._sfx.playSplit(true);
                const sx = this._laneToScreenX(safeCenter, 0);
                this._spawnDroplets(sx, this._camPlayerY - c.yLift - 25, 14, getTierColors(half).top, 210, 7.5);
                this._spawnShockRing(sx, this._camPlayerY - c.yLift - 20, 62, getTierColors(half).top, 3.5, 0.24);
                return true;
            }
            if (alive.length === 2) {
                this._steerX = clamp(this._steerX, -0.26, 0.26);
                this._splitHeld = true;
                this._sfx.playSplit(true);
                return true;
            }
            if (!silentReject) {
                this._uiState.triggerReject('split_btn');
                this._uiAudio.playReject();
                this._pushFloat(W * 0.5, this._camPlayerY - 148, '需要 ≥4 才能分裂', OUTLINE, 22, 0.85, true, CANDY_ORANGE_LIP);
            }
            return false;
        }

        if (this._splitHeld || alive.length >= 2) {
            this._splitHeld = false;
            this._sfx.playSplit(false);
            this._tryAutoSnapMerge();
            return true;
        }
        return false;
    }

    private _registerMergeSuccess(x: number, y: number, newVal: number, isSnap: boolean, bonusCash = 0): void {
        this._streak++;
        this._model.mergeChain++;
        this._comboTimer = COMBO_DECAY_MAX;
        this._model.recordValue(newVal);
        if (newVal > this._runMaxValue) this._runMaxValue = newVal;
        if (bonusCash > 0) {
            this._model.runCash += bonusCash * (this._isFever ? 2 : 1);
            this._coinPopTimer = 0.28;
        }

        const wasFever = this._isFever;
        const feverJustTriggered = !wasFever && this._model.mergeChain >= FEVER_CHAIN_REQ;
        if (feverJustTriggered) {
            const effFeverDur = this._model.getFeverDuration(FEVER_DURATION);
            this._feverTimer = effFeverDur;
            this._sfx.playFever();
            this._hitstopTimer = Math.max(this._hitstopTimer, 0.048);
            this._camZoomPunch = 0.09;
            this._triggerShake(0, 14);
            this._spawnConfetti(W * 0.5, 360, 42, 340, 260);
            this._spawnShockRing(x, y, 140, CANDY_LEMON, 6, 0.42);
            this._spawnDroplets(x, y, 22, CANDY_PINK, 310, 9.5, true);
            this._pushFloat(W * 0.5, 620, 'SUGAR FEVER! ×2', CANDY_LEMON, 36, 1.15);
            for (let i = 0; i < this._cubes.length; i++) {
                this._cubes[i].flashT = 1.0;
                this._cubes[i].expr = 'fever';
                this._cubes[i].exprTimer = effFeverDur;
            }
        } else {
            this._sfx.playMerge(Math.max(0, this._model.mergeChain - 1), this._isFever);
            if (newVal >= 256) {
                this._hitstopTimer = Math.max(this._hitstopTimer, 0.044);
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.075);
            } else if (newVal >= 64 || this._model.mergeChain >= 3 || isSnap) {
                this._hitstopTimer = Math.max(this._hitstopTimer, 0.028);
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.05);
            } else {
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.032);
            }
            const col = getTierColors(newVal).top;
            this._spawnDroplets(x, y, isSnap ? 20 : 16, col, 260, 8.5, this._isFever);
            this._spawnShockRing(x, y, isSnap ? 95 : 78, this._isFever ? CANDY_LEMON : col, 4.5, 0.3);
        }

        const celebratedMilestone = this._maybeCelebrateMilestone(x, y, newVal, feverJustTriggered);
        if (!celebratedMilestone && !feverJustTriggered && newVal >= 2048) {
            this._spawnConfetti(x, y - 40, 32, 300, 380);
        }
    }

    /** Fires radial candy-confetti fountain + golden crown burst ring + crisp comic callout + ascending harmonic chord on new run-best milestones (128..4096)! */
    private _maybeCelebrateMilestone(x: number, y: number, val: number, feverJustTriggered = false): boolean {
        let hitMilestone = 0;
        for (let i = 0; i < RUN_MILESTONES.length; i++) {
            const m = RUN_MILESTONES[i];
            if (val >= m && m > this._highestCelebratedMilestone) {
                hitMilestone = m;
            }
        }
        if (hitMilestone === 0 && val >= 8192 && val > this._highestCelebratedMilestone) {
            hitMilestone = val;
        }
        if (hitMilestone === 0) return false;

        this._highestCelebratedMilestone = hitMilestone;
        const isLegend = hitMilestone >= 2048;

        let callout = `★ ${format2048Display(hitMilestone)}!`;
        let color = CANDY_LEMON;
        let size = 38;
        let life = 1.25;
        let confettiCount = 28;
        let maxR = 144;

        if (hitMilestone === 128) {
            callout = '★ 128!';
            color = CANDY_LEMON;
            size = 38;
            life = 1.22;
            confettiCount = 28;
            maxR = 144;
        } else if (hitMilestone === 256) {
            callout = '★ 256! 闪耀!';
            color = '#A5F3FC';
            size = 39;
            life = 1.28;
            confettiCount = 34;
            maxR = 154;
        } else if (hitMilestone === 512) {
            callout = '★ 512! 超能!';
            color = '#F5C2FF';
            size = 40;
            life = 1.32;
            confettiCount = 40;
            maxR = 166;
        } else if (hitMilestone === 1024) {
            callout = '★ 1024! 王者!';
            color = CANDY_LEMON;
            size = 42;
            life = 1.42;
            confettiCount = 48;
            maxR = 180;
        } else if (hitMilestone === 2048) {
            callout = '★ 2048!! 传奇!';
            color = CANDY_LEMON;
            size = 44;
            life = 1.65;
            confettiCount = 62;
            maxR = 200;
        } else if (hitMilestone === 4096) {
            callout = '★ 4096!! 神话!';
            color = CANDY_LEMON;
            size = 46;
            life = 1.75;
            confettiCount = 72;
            maxR = 216;
        } else {
            callout = `★ ${format2048Display(hitMilestone)}!! 传说!`;
            color = CANDY_LEMON;
            size = 46;
            life = 1.75;
            confettiCount = 72;
            maxR = 220;
        }

        // 1. Celebratory radial candy-confetti fountain (+ twin golden flanking jets for 2048+!)
        this._spawnRadialConfettiFountain(x, y - 24, confettiCount, isLegend);
        if (isLegend) {
            this._spawnRadialConfettiFountain(W * 0.24, y - 40, 18, true);
            this._spawnRadialConfettiFountain(W * 0.76, y - 40, 18, true);
        }
        this._spawnDroplets(x, y - 16, isLegend ? 26 : 18, CANDY_LEMON, isLegend ? 330 : 285, 9.0, true);

        // 2. Golden crown burst ring + crisp inner shimmer shock ring
        this._spawnCrownBurstRing(x, y - 26, maxR, isLegend);
        this._spawnShockRing(x, y - 26, maxR * 0.88, '#FFFFFF', isLegend ? 5.5 : 4.2, isLegend ? 0.44 : 0.34);

        // 3. Crisp dark-plum outlined comic callout clear of both player cube pop text & Fever banner
        this._pushFloat(W * 0.5, feverJustTriggered ? 500 : 542, callout, color, size, life, false, CANDY_LEMON_LIP, isLegend ? 5 : 4);

        // 4. Ascending harmonic fanfare chord + dopamine camera punch
        this._sfx.playMilestone(hitMilestone);
        this._hitstopTimer = Math.max(this._hitstopTimer, isLegend ? 0.056 : 0.034);
        this._camZoomPunch = Math.max(this._camZoomPunch, isLegend ? 0.11 : 0.078);
        this._triggerShake(0, isLegend ? 16 : 10);
        for (let i = 0; i < this._cubes.length; i++) {
            const pc = this._cubes[i];
            if (!pc.falling) {
                pc.flashT = 1.0;
                pc.expr = isLegend || this._isFever ? 'fever' : 'happy';
                pc.exprTimer = Math.max(pc.exprTimer, isLegend ? 1.4 : 0.9);
            }
        }
        return true;
    }

    /** Magnetic auto-merge synced to exact tier-scaled visual edge contact! */
    private _tryAutoSnapMerge(): void {
        if (this._splitHeld) return;
        const alive = this._fillAliveScratch();
        if (alive.length < 2) return;
        const a = alive[0];
        const b = alive[1];
        const splitSz = this._playerCubeSize(a.value, true);
        const contactLaneDist = clamp((splitSz * 0.96) / TRACK_HALF_W_BOTTOM, 0.24, 0.42);
        if (a.value === b.value && Math.abs(a.laneX - b.laneX) <= contactLaneDist) {
            const combined = JellyRunModel.combineSplitValues(a.value, b.value);
            const midLane = clamp((a.laneX + b.laneX) * 0.5, -0.82, 0.82);
            const merged = this._makePlayerCube(midLane, combined);
            merged.yLift = Math.max(a.yLift, b.yLift);
            merged.vyLift = Math.max(a.vyLift, b.vyLift) + 155;
            merged.sx = 1.46;
            merged.vsx = -5.8;
            merged.flashT = 1.0;
            merged.expr = this._isFever ? 'fever' : 'happy';
            merged.exprTimer = 0.75;
            merged.trail = a.trail.slice(-8);
            this._cubes = [merged];
            this._splitSpread = 0;

            const sx = this._laneToScreenX(merged.laneX, 0);
            const sy = this._camPlayerY - merged.yLift - 25;
            this._registerMergeSuccess(sx, sy, combined, true);
            this._syncFarTrackCubes();
            this._pushFloat(
                sx,
                this._camPlayerY - merged.yLift - 146,
                `合体 ${format2048Display(combined)}!${this._model.mergeChain >= 2 ? ` ×${this._model.mergeChain}` : ''}`,
                CANDY_LEMON,
                32,
                0.88
            );
        }
    }

    private _isInFinishTimingWindow(): boolean {
        if (this._phase !== 'run' || this._model.endlessMode || this._sprintBoosted) return false;
        const rem = this._trackLen - this._z;
        return rem > 0 && rem < 620;
    }

    /** Clutch Finish Timing Bar: ONLY sweet-zone taps award bonus launch tiers (+2 gold, +1 warm, 0 miss)! */
    private _tryFinishTimingTap(): boolean {
        if (!this._isInFinishTimingWindow()) return false;

        this._sprintBoosted = true;
        const dist = Math.abs(this._sprintCursor - 0.5);
        if (dist <= 0.11) {
            this._sprintPerfect = 2;
            this._sfx.playFever();
            this._camZoomPunch = 0.085;
            this._triggerShake(0, 12);
            this._spawnConfetti(W * 0.5, 760, 26, 260, 320);
            this._spawnShockRing(W * 0.5, 780, 125, CANDY_LEMON, 5.5, 0.36);
            this._pushFloat(W * 0.5, 690, '黄金起跳! 射程 +2 档', CANDY_LEMON, 34, 1.1);
        } else if (dist <= 0.24) {
            this._sprintPerfect = 1;
            this._sfx.playMerge(4, false);
            this._camZoomPunch = 0.05;
            this._triggerShake(0, 7);
            this._spawnDroplets(W * 0.5, 780, 16, CANDY_ORANGE, 240, 8);
            this._pushFloat(W * 0.5, 705, '强力起跳! 射程 +1 档', '#FDBA74', 30, 0.95);
        } else {
            this._sprintPerfect = 0;
            this._sfx.playSplit(false);
            this._pushFloat(W * 0.5, 720, '普通起跳', '#E2E8F0', 24, 0.72);
        }
        return true;
    }

    // ==================== Interactive UI Hit-Testing & Multi-Touch ====================

    private _hudRightBtnY(): number {
        const g = globalThis as {
            wx?: {
                getMenuButtonBoundingClientRect?: () => { bottom?: number };
                getSystemInfoSync?: () => { windowHeight?: number; screenHeight?: number };
            };
        };
        if (typeof g.wx === 'undefined') return 50;
        if (this._cachedWxBtnY !== null) return this._cachedWxBtnY;
        let y = 134;
        try {
            const rect = g.wx.getMenuButtonBoundingClientRect?.();
            const sys = g.wx.getSystemInfoSync?.();
            const winH = sys?.windowHeight || sys?.screenHeight || 0;
            if (rect && typeof rect.bottom === 'number' && winH > 0) {
                y = clamp(Math.round((rect.bottom / winH) * H + 36), 124, 176);
            }
        } catch {
            // Fallback static safe offset below WeChat capsule row
        }
        this._cachedWxBtnY = y;
        return y;
    }

    private _getTopRightBtnLayout(): { y: number; shopX: number; modeX: number | null; muteX: number } {
        const y = this._hudRightBtnY();
        if (this._phase === 'run') {
            return { y, shopX: 586, modeX: null, muteX: 652 };
        }
        return { y, shopX: 520, modeX: 586, muteX: 652 };
    }

    private _eventToVirtual(e?: Laya.Event): { x: number; y: number } {
        if (e && typeof e.stageX === 'number' && typeof e.stageY === 'number' && Number.isFinite(e.stageX) && Number.isFinite(e.stageY)) {
            return this._vp.stageToVirtual(e.stageX, e.stageY);
        }
        return this._vp.getPointerVirtual();
    }

    private _hitCircle(px: number, py: number, cx: number, cy: number, r: number): boolean {
        const dx = px - cx;
        const dy = py - cy;
        return dx * dx + dy * dy <= r * r;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._shopOpen) {
            if (this._hitCircle(px, py, 634, SHOP_CARD_Y + 45, 26)) return 'shop_close';
            for (let i = 0; i < JELLY_SKINS.length; i++) {
                const col = i % 2;
                const row = Math.floor(i / 2);
                const cx = 74 + col * 296;
                const cy = SHOP_SKIN_TOP + row * SHOP_SKIN_ROW_STEP;
                if (VfxDraw.hitRect(px, py, cx, cy, 276, SHOP_SKIN_H)) return `skin_${i}`;
            }
            for (let u = 0; u < JELLY_UPGRADES.length; u++) {
                const ux = 74 + u * 194;
                if (VfxDraw.hitRect(px, py, ux, SHOP_UPG_TOP, 184, 134)) return `upg_${JELLY_UPGRADES[u].id}`;
            }
            return null;
        }

        if (this._phase === 'win') {
            if (!this._doubled && VfxDraw.hitRect(px, py, 120, WIN_BTN_TOP, 480, 72)) return 'win_double';
            const nextY = this._doubled ? WIN_BTN_TOP : WIN_BTN_SECOND;
            if (VfxDraw.hitRect(px, py, 120, nextY, 392, 74)) return 'win_next';
            if (this._hitCircle(px, py, 560, nextY + 37, 37)) return 'win_shop';
            return null;
        }

        if (this._phase === 'fail') {
            if (!this._revived && VfxDraw.hitRect(px, py, 120, FAIL_BTN_TOP, 480, 72)) return 'fail_revive';
            const retryY = this._revived ? FAIL_BTN_TOP : FAIL_BTN_SECOND;
            if (VfxDraw.hitRect(px, py, 120, retryY, 392, 74)) return 'fail_retry';
            if (this._hitCircle(px, py, 560, retryY + 37, 37)) return 'fail_shop';
            return null;
        }

        // Top-right HUD circular controls (WeChat safe-area offset + hud_mode hidden during active run!)
        const topBtns = this._getTopRightBtnLayout();
        if (this._hitCircle(px, py, topBtns.shopX, topBtns.y, 27)) return 'hud_shop';
        if (topBtns.modeX !== null && this._hitCircle(px, py, topBtns.modeX, topBtns.y, 27)) return 'hud_mode';
        if (this._hitCircle(px, py, topBtns.muteX, topBtns.y, 27)) return 'hud_mute';

        // Ready screen unmistakable Primary CTA pill
        if (this._phase === 'ready' && VfxDraw.hitRect(px, py, READY_CTA_X, READY_CTA_Y, READY_CTA_W, READY_CTA_H)) {
            return 'ready_start';
        }

        // Bottom thumb-zone Split/Merge toy pill (cleanly right of bottom-left #hub-back circle!)
        if (this._phase === 'run' && VfxDraw.hitRect(px, py, 170, 1140, 380, 84)) {
            return 'split_btn';
        }
        return null;
    }

    private _onDown(e?: Laya.Event): void {
        this._unlockAudio();
        const pt = this._eventToVirtual(e);
        const tid = e && typeof e.touchId === 'number' ? e.touchId : 0;
        const hitId = this._hitTestUi(pt.x, pt.y);
        this._uiState.setHover(hitId);
        this._uiState.setPressed(hitId);

        if (this._shopOpen) {
            // Dismiss Shop on close button OR any tap outside the card bounds!
            if (hitId === 'shop_close' || !VfxDraw.hitRect(pt.x, pt.y, SHOP_CARD_X, SHOP_CARD_Y, SHOP_CARD_W, SHOP_CARD_H)) {
                this._uiState.triggerPop('shop_close', pt.x, pt.y, CANDY_PINK, 42);
                this._uiAudio.playClickPop(0.95);
                this._shopOpen = false;
                this._syncBgmState();
                return;
            }
            if (hitId && hitId.startsWith('upg_')) {
                const uid = hitId.slice(4) as JellyUpgradeId;
                const uRes = this._model.buyUpgrade(uid);
                if (uRes.ok) {
                    this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_LEMON, 52);
                    this._sfx.playShopBuy();
                    this._spawnConfetti(pt.x, pt.y - 24, 16, 170, 220);
                    if (this._phase === 'ready') this._resetRun(false);
                } else {
                    this._uiState.triggerReject(hitId);
                    this._uiAudio.playReject();
                    this._pushFloat(W * 0.5, 250, uRes.cost === 0 ? '已满级!' : '金币不足!', OUTLINE, 22, 0.9, true, CANDY_PINK_LIP);
                }
                return;
            }
            if (hitId && hitId.startsWith('skin_')) {
                const idx = parseInt(hitId.slice(5), 10);
                const skin = JELLY_SKINS[idx];
                if (skin) {
                    const res = this._model.buyOrEquipSkin(skin.id);
                    if (res !== 'insufficient') {
                        this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_MINT, 58);
                        this._sfx.playShopBuy();
                        this._spawnConfetti(pt.x, pt.y - 30, 18, 180, 240);
                    } else {
                        this._uiState.triggerReject(hitId);
                        this._uiAudio.playReject();
                        this._pushFloat(W * 0.5, 250, '金币不足!', OUTLINE, 22, 0.9, true, CANDY_PINK_LIP);
                    }
                }
            }
            return;
        }

        if (hitId === 'hud_shop') {
            this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_PINK, 42);
            this._uiAudio.playClickPop(1.08);
            this._dragging = false;
            this._dragTouchId = null;
            this._shopOpen = true;
            this._syncBgmState();
            return;
        }
        if (hitId === 'hud_mode') {
            this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_GRAPE, 42);
            this._uiAudio.playClickPop(1.02);
            this._model.endlessMode = !this._model.endlessMode;
            this._resetRun(false);
            return;
        }
        if (hitId === 'hud_mute') {
            this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_SKY, 42);
            this._model.muted = !this._model.muted;
            this._sfx.muted = this._model.muted;
            this._uiAudio.muted = this._model.muted;
            this._model.save();
            if (!this._model.muted) {
                this._unlockAudio();
                this._uiAudio.playClickPop(1.1);
            } else {
                this._syncBgmState();
            }
            return;
        }

        if (this._phase === 'win') {
            if (hitId === 'win_double' && !this._doubled && !this._adPending) {
                this._adPending = true;
                const gen = this._runGen;
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_LEMON, 54);
                this._uiAudio.playClickPop(1.12);
                void this.platform
                    .requestRewardAd('run_double')
                    .then((ok) => {
                        if (this._disposed || gen !== this._runGen || this._phase !== 'win' || this._doubled) return;
                        if (ok) {
                            this._doubled = true;
                            this._model.coins += this._lastPayout;
                            this._model.save();
                            this._coinPopTimer = 0.4;
                            this._sfx.playWin();
                            this._spawnConfetti(W * 0.5, 560, 32, 280, 340);
                            this._pushFloat(W * 0.5, 570, `+${this._lastPayout} 双倍到账!`, CANDY_LEMON, 34, 1.2);
                        }
                    })
                    .finally(() => {
                        if (!this._disposed && gen === this._runGen) this._adPending = false;
                    });
                return;
            }
            if (hitId === 'win_next') {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_MINT, 54);
                this._uiAudio.playClickPop(1.18);
                this._resetRun(true);
                return;
            }
            if (hitId === 'win_shop') {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_PINK, 44);
                this._uiAudio.playClickPop(1.05);
                this._shopOpen = true;
                this._syncBgmState();
                return;
            }
            return;
        }

        if (this._phase === 'fail') {
            if (hitId === 'fail_revive' && !this._revived && !this._adPending) {
                this._adPending = true;
                const gen = this._runGen;
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_MINT, 54);
                this._uiAudio.playClickPop(1.1);
                void this.platform
                    .requestRewardAd('boss_continue')
                    .then((ok) => {
                        if (this._disposed || gen !== this._runGen || this._phase !== 'fail' || this._revived) return;
                        if (ok) {
                            this._revived = true;
                            this._phase = 'run';
                            // Revive with current run's recent value (never lifetime bestValue/4!)
                            const revVal = Math.max(4, this._recentRunValue);
                            const c = this._makePlayerCube(0, revVal);
                            c.yLift = 135;
                            c.vyLift = 270;
                            c.flashT = 1.0;
                            c.expr = 'happy';
                            c.exprTimer = 1.2;
                            this._cubes = [c];
                            this._steerX = 0;
                            this._splitHeld = false;
                            this._splitSpread = 0;
                            this._invulnTimer = 1.6;
                            this._syncFarTrackCubes();
                            this._syncBgmState();
                            this._sfx.playWin();
                            this._spawnShockRing(W * 0.5, this._camPlayerY - 40, 110, CANDY_MINT, 5, 0.38);
                        }
                    })
                    .finally(() => {
                        if (!this._disposed && gen === this._runGen) this._adPending = false;
                    });
                return;
            }
            if (hitId === 'fail_retry') {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_ORANGE, 54);
                this._uiAudio.playClickPop(1.1);
                this._resetRun(true);
                return;
            }
            if (hitId === 'fail_shop') {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_PINK, 44);
                this._uiAudio.playClickPop(1.05);
                this._shopOpen = true;
                this._syncBgmState();
                return;
            }
            return;
        }

        // Forgiving finish timing tap: ANY non-HUD tap/press during inTimingWindow locks the timing cursor!
        if (this._isInFinishTimingWindow()) {
            this._uiState.triggerPop(hitId ?? 'split_btn', pt.x, pt.y, CANDY_LEMON, 58);
            this._tryFinishTimingTap();
            if (hitId === 'split_btn') return;
        }

        // Multi-touch safe split/merge tap: second thumb hitting split_btn NEVER disturbs thumb 1's active drag!
        if (hitId === 'split_btn' && this._phase === 'run') {
            this._uiState.triggerPop(hitId, pt.x, pt.y, this._splitHeld ? CANDY_MINT : CANDY_ORANGE, 56);
            this._requestSplitOrMerge(this._splitHeld ? 'merge' : 'split');
            return;
        }

        if (this._phase === 'ready') {
            if (hitId === 'ready_start') {
                this._uiState.triggerPop('ready_start', pt.x, pt.y, CANDY_MINT, 64);
            }
            this._phase = 'run';
            this._uiAudio.playClickPop(1.12);
            this._syncBgmState();
        }
        if (!this._dragging || this._dragTouchId === null || this._dragTouchId === tid) {
            this._dragging = true;
            this._dragTouchId = tid;
            this._dragRefY = pt.y;
            this._dragLastX = pt.x;
            this._dragLastY = pt.y;
        }
    }

    private _onMove(e?: Laya.Event): void {
        const pt = this._eventToVirtual(e);
        const tid = e && typeof e.touchId === 'number' ? e.touchId : 0;
        const hitId = this._hitTestUi(pt.x, pt.y);
        if (this._uiState.setHover(hitId)) {
            this._uiAudio.playHoverTick();
        }

        if (!this._dragging || this._phase !== 'run' || this._shopOpen) return;
        if (this._dragTouchId !== null && tid !== this._dragTouchId) return;

        const stepDx = pt.x - this._dragLastX;
        const stepDy = pt.y - this._dragLastY;
        this._dragLastX = pt.x;
        this._dragLastY = pt.y;

        // Crisp incremental delta steering — eliminates edge-sticky overshoot!
        const limit = this._steerLimit();
        this._steerX = clamp(this._steerX + stepDx / 235, -limit, limit);

        // If primarily steering horizontally, gently drift _dragRefY toward finger so diagonal drift doesn't false-trigger
        if (Math.abs(stepDx) > Math.abs(stepDy) * 1.45) {
            this._dragRefY += (pt.y - this._dragRefY) * 0.25;
        }

        // Continuous down-swipe (split) & up-swipe (merge) within a SINGLE thumb hold!
        if (this._gestureDebounce <= 0) {
            const dy = pt.y - this._dragRefY;
            if (dy > 38 && !this._splitHeld) {
                this._requestSplitOrMerge('split');
                this._dragRefY = pt.y;
                this._gestureDebounce = GESTURE_DEBOUNCE;
            } else if (dy < -38 && this._splitHeld) {
                this._requestSplitOrMerge('merge');
                this._dragRefY = pt.y;
                this._gestureDebounce = GESTURE_DEBOUNCE;
            }
        }
    }

    private _onUp(e?: Laya.Event): void {
        if (!this._model.muted) {
            this._unlockAudio();
        }
        const tid = e && typeof e.touchId === 'number' ? e.touchId : null;
        this._uiState.setPressed(null);
        // Only release active drag when the steering thumb itself lifts (multi-touch safe!)
        if (tid === null || this._dragTouchId === null || tid === this._dragTouchId) {
            this._dragging = false;
            this._dragTouchId = null;
        }
    }

    // ==================== Main Update Loop ====================

    private _update(dt: number): void {
        const rawDt = Math.min(Math.max(0, dt), 0.05);
        this._time += rawDt;
        const prevCursor = this._sprintCursorPrev;
        this._sprintCursor = Math.sin(this._time * 6.4) * 0.5 + 0.5;
        if (
            this._isInFinishTimingWindow() &&
            ((prevCursor < 0.5 && this._sprintCursor >= 0.5) || (prevCursor > 0.5 && this._sprintCursor <= 0.5))
        ) {
            this._sfx.playTick();
        }
        this._sprintCursorPrev = this._sprintCursor;
        this._uiState.update(rawDt);

        // Smooth rolling coin counter animation
        const coinDiff = this._model.coins - this._displayCoins;
        if (Math.abs(coinDiff) < 0.6) this._displayCoins = this._model.coins;
        else this._displayCoins += coinDiff * Math.min(1, rawDt * 12);

        if (this._gestureDebounce > 0) this._gestureDebounce = Math.max(0, this._gestureDebounce - rawDt);
        if (this._coinPopTimer > 0) this._coinPopTimer = Math.max(0, this._coinPopTimer - rawDt);
        if (this._phase === 'win' || this._phase === 'fail') {
            this._modalPopT = Math.min(1, this._modalPopT + rawDt * 4.2);
        }

        // Drift clouds smoothly
        for (let i = 0; i < this._clouds.length; i++) {
            const cl = this._clouds[i];
            cl.x += cl.speed * rawDt;
            if (cl.x > W + 110) cl.x = -110;
        }

        // Update spring shake & camera zoom punch even during hitstop for crunchy feel!
        this._updateCameraRig(rawDt);

        // Hitstop freeze for tactile merges/slices/crushes/glass smashes
        if (this._hitstopTimer > 0) {
            this._hitstopTimer = Math.max(0, this._hitstopTimer - rawDt);
            this._syncBgmState();
            this._updateVfxPools(rawDt * 0.35);
            this._render(rawDt);
            return;
        }

        if (this._invulnTimer > 0) this._invulnTimer = Math.max(0, this._invulnTimer - rawDt);

        // Fixed-step 1/60s simulation accumulator (identical physics across 30fps / 60Hz / 120Hz phones!)
        if (!this._shopOpen) {
            if (this._phase === 'run' || this._phase === 'launch') {
                this._simAccum = Math.min(0.05, this._simAccum + rawDt);
                while (this._simAccum >= FIXED_SIM_DT) {
                    if (this._phase === 'run') this._stepRun(FIXED_SIM_DT);
                    else if (this._phase === 'launch') this._stepFinishLaunch(FIXED_SIM_DT);
                    else break;
                    this._simAccum -= FIXED_SIM_DT;
                    if (this._hitstopTimer > 0) {
                        this._simAccum = 0;
                        break;
                    }
                }
            } else if (this._phase === 'ready') {
                this._simAccum = 0;
                this._stepReadyIdle(rawDt);
            }
        }

        this._syncBgmState();
        this._updateVfxPools(rawDt);
        this._render(rawDt);
    }

    private _stepReadyIdle(dt: number): void {
        // Gentle lively bounce & periodic blink on start screen
        const c = this._cubes[0];
        if (!c) return;
        c.sx = 1 + Math.sin(this._time * 5.2) * 0.045;
        c.shearX = Math.sin(this._time * 2.6) * 0.08;
        this._stepCubeBlinkAndExpr(c, dt, false);
    }

    private _stepCubeBlinkAndExpr(c: PlayerCube, dt: number, nearDanger: boolean): void {
        if (c.flashT > 0) c.flashT = Math.max(0, c.flashT - dt * 5.5);
        if (c.exprTimer > 0) {
            c.exprTimer = Math.max(0, c.exprTimer - dt);
            if (c.exprTimer <= 0) c.expr = 'normal';
        }
        if (c.blinkDur > 0) {
            c.blinkDur = Math.max(0, c.blinkDur - dt);
        } else {
            c.blinkTimer -= dt;
            if (c.blinkTimer <= 0) {
                c.blinkDur = 0.13;
                c.blinkTimer = 2.2 + Math.random() * 2.4;
            }
        }
        if (this._isFever) {
            c.expr = 'fever';
        } else if (c.crushedTimer > 0) {
            c.expr = 'dizzy';
        } else if (nearDanger || c.offTrackTimer > 0.01) {
            c.expr = 'panic';
        } else if (c.exprTimer <= 0) {
            c.expr = 'normal';
        }
    }

    private _updateCameraRig(dt: number): void {
        // Directional damped spring shake
        const kShake = 260;
        const dShake = 18;
        this._camShakeVX += (-this._camShakeX * kShake - this._camShakeVX * dShake) * dt;
        this._camShakeVY += (-this._camShakeY * kShake - this._camShakeVY * dShake) * dt;
        this._camShakeX += this._camShakeVX * dt;
        this._camShakeY += this._camShakeVY * dt;
        if (Math.abs(this._camShakeX) < 0.08 && Math.abs(this._camShakeVX) < 0.5) {
            this._camShakeX = 0;
            this._camShakeVX = 0;
        }
        if (Math.abs(this._camShakeY) < 0.08 && Math.abs(this._camShakeVY) < 0.5) {
            this._camShakeY = 0;
            this._camShakeVY = 0;
        }

        this._camZoomPunch *= Math.pow(0.0015, dt);

        if (this._phase === 'launch' || this._phase === 'win') {
            const camLift = this._phase === 'win' ? 1 : easeOutCubic(clamp(this._launchZ * 1.45 + 0.15, 0, 1));
            const targetHorizon = BASE_HORIZON_Y + camLift * 410;
            const targetPlayerY = BASE_PLAYER_Y + camLift * 340;
            const hopApexBell = Math.sin(this._hopT * Math.PI);
            const targetZoom = this._phase === 'win' ? 1.02 : 1.0 + hopApexBell * 0.045;
            this._camHorizonY += (targetHorizon - this._camHorizonY) * Math.min(1, dt * 6.5);
            this._camPlayerY += (targetPlayerY - this._camPlayerY) * Math.min(1, dt * 6.5);
            this._camViewDist += (BASE_VIEW_DIST - this._camViewDist) * Math.min(1, dt * 6);
            this._camX += (0 - this._camX) * Math.min(1, dt * 7);
            this._camRollDeg += (0 - this._camRollDeg) * Math.min(1, dt * 7);
            this._camZoom += (targetZoom - this._camZoom) * Math.min(1, dt * 6);
        } else {
            // Look-ahead pitch detection approaching narrow, split_rails, or wedge
            let lookTarget = 0;
            for (let i = 0; i < this._segments.length; i++) {
                const seg = this._segments[i];
                if (seg.zEnd > this._z && seg.zStart < this._z + 560) {
                    lookTarget = 1;
                    break;
                }
            }
            if (lookTarget === 0) {
                for (let i = 0; i < this._objects.length; i++) {
                    const o = this._objects[i];
                    if (!o.hit && (o.kind === 'wedge' || o.kind === 'gate' || o.kind === 'saw') && o.z > this._z && o.z < this._z + 500) {
                        lookTarget = 0.85;
                        break;
                    }
                }
            }
            this._camLookAhead += (lookTarget - this._camLookAhead) * Math.min(1, dt * 4.5);

            // Dynamic camera pullback for crisp forward sightlines when split, high-tier (>=256), or Fever!
            const alive = this._fillAliveScratch();
            let maxAliveVal = 2;
            for (let i = 0; i < alive.length; i++) {
                if (alive[i].value > maxAliveVal) maxAliveVal = alive[i].value;
            }
            const isSplitWide = this._splitHeld || alive.length >= 2;
            const isHighTier = maxAliveVal >= 256;
            let pullback = 0;
            if (isSplitWide) pullback = Math.max(pullback, 0.72);
            if (isHighTier) pullback = Math.max(pullback, 0.78);
            if (this._isFever || (isSplitWide && isHighTier)) pullback = 1.0;

            const speedFov = this._isFever ? 1.0 : this._streak >= 3 ? 0.55 : 0;
            const targetHorizon = BASE_HORIZON_Y - this._camLookAhead * 26 - pullback * 10 + speedFov * 6;
            const targetViewDist =
                BASE_VIEW_DIST + this._camLookAhead * 110 + pullback * 140 + (this._isFever ? 0 : speedFov * 55);
            const targetZoom = 1.0 - pullback * 0.07; // Smooth pullback down to 0.93
            const targetRoll = clamp(-this._steerVelX * 0.58, -1.6, 1.6);

            this._camHorizonY += (targetHorizon - this._camHorizonY) * Math.min(1, dt * 6.5);
            this._camViewDist += (targetViewDist - this._camViewDist) * Math.min(1, dt * 5.5);
            this._camPlayerY += (BASE_PLAYER_Y - this._camPlayerY) * Math.min(1, dt * 6);
            this._camX += (this._steerX * 0.48 - this._camX) * Math.min(1, dt * 7.5);
            this._camRollDeg += (targetRoll - this._camRollDeg) * Math.min(1, dt * 9);
            this._camZoom += (targetZoom - this._camZoom) * Math.min(1, dt * 6);
        }

        // Apply world-only camera transform! (_hudLayer stays 100% rock-steady!)
        const finalZoom = this._camZoom + this._camZoomPunch;
        this._worldLayer.scale(finalZoom, finalZoom);
        this._worldLayer.rotation = this._camRollDeg;
        this._worldLayer.pos(W * 0.5 + this._camShakeX, H * 0.5 + this._camShakeY);
    }

    private _stepRun(dt: number): void {
        // Consume 0.14s split/merge input buffer as soon as state permits
        if (this._inputBufferAction !== null) {
            this._inputBufferTimer -= dt;
            if (this._inputBufferTimer <= 0) {
                this._inputBufferAction = null;
            } else if (this._setSplit(this._inputBufferAction === 'split', true)) {
                this._inputBufferAction = null;
                this._inputBufferTimer = 0;
            }
        }

        // Combo 3.5s decay & 5.0s Sugar Fever countdown
        if (this._feverTimer > 0) {
            this._feverTimer = Math.max(0, this._feverTimer - dt);
            if (this._feverTimer <= 0) {
                this._model.mergeChain = 0;
                this._comboTimer = 0;
            }
        } else if (this._comboTimer > 0) {
            this._comboTimer = Math.max(0, this._comboTimer - dt);
            if (this._comboTimer <= 0) {
                this._model.mergeChain = 0;
                this._streak = 0;
            }
        }

        // Safe per-frame steer clamping
        const limit = this._steerLimit();
        if (this._keyLeft) this._steerX -= dt * 2.55;
        if (this._keyRight) this._steerX += dt * 2.55;
        this._steerX = clamp(this._steerX, -limit, limit);

        const rawVelX = (this._steerX - this._prevSteerX) / Math.max(0.004, dt);
        this._steerVelX += (rawVelX - this._steerVelX) * Math.min(1, dt * 14);
        this._prevSteerX = this._steerX;

        // Speed calculation: Sugar Fever (+24%) + Turbo Boost Strip (+32%) > Overdrive (+14%) > Base + Endless ramp,
        // with gentle 0.78× anticipation ramp slow-mo during the finish timing window!
        if (this._turboTimer > 0) this._turboTimer = Math.max(0, this._turboTimer - dt);
        const feverMult = this._isFever ? 1.24 : this._streak >= 3 ? 1.14 : 1.0 + Math.min(0.08, this._streak * 0.03);
        const turboMult = this._turboTimer > 0 ? 1.32 : 1.0;
        const endlessBoost = this._model.endlessMode ? Math.min(240, this._z * 0.014) : 0;
        const timingSlowMo = this._isInFinishTimingWindow() ? 0.78 : 1.0;
        const curSpeed = (this._baseSpeed + endlessBoost) * feverMult * turboMult * timingSlowMo;
        this._z += curSpeed * dt;

        // Adaptive course, prompt unequal-pair rescue & value-2 softlock guard
        this._ensureAdaptiveCourseAhead();
        this._ensureUnequalPairRescue();
        this._guardValueTwoSplitRails();

        // Update track objects: cooldowns, cube spring bounce, sweeping rollers, Fever magnet, & lane-homing pushed cubes
        const aliveList = this._fillAliveScratch();
        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            if (o.hit) continue;
            if (o.pushCooldown > 0) o.pushCooldown = Math.max(0, o.pushCooldown - dt);
            o.magnetPulled = false;

            if (o.kind === 'cube') {
                if (Math.abs(1 - o.sx) > 0.002 || Math.abs(o.vsx) > 0.01) {
                    const sf = (1 - o.sx) * 175 - o.vsx * 11.5;
                    o.vsx += sf * dt;
                    o.sx = clamp(o.sx + o.vsx * dt, 0.68, 1.48);
                } else {
                    o.sx = 1;
                    o.vsx = 0;
                }
                if (o.flashT > 0) o.flashT = Math.max(0, o.flashT - dt * 5.2);
            }

            if (o.sweepAmp > 0) {
                o.laneX = o.baseLaneX + Math.sin(this._time * o.sweepSpeed + o.id) * o.sweepAmp;
            }

            // Sugar Fever magnetized surge: gently pull nearby matching cubes (dz < 220, |dx| < 0.45) & coins toward hero!
            const dzObj = o.z - this._z;
            if (this._isFever && dzObj > 8 && ((o.kind === 'cube' && dzObj < 220) || (o.kind === 'cash' && dzObj < 280))) {
                const maxLat = o.kind === 'cube' ? 0.45 : 0.65;
                let bestCube: PlayerCube | null = null;
                let bestDist = maxLat;
                for (let k = 0; k < aliveList.length; k++) {
                    const pc = aliveList[k];
                    if (o.kind === 'cash' || pc.value === o.value) {
                        const d = Math.abs(pc.laneX - o.laneX);
                        if (d < bestDist) {
                            bestDist = d;
                            bestCube = pc;
                        }
                    }
                }
                if (bestCube && bestDist > 0.03) {
                    const pullRate =
                        o.kind === 'cube' ? 5.5 + (1 - dzObj / 220) * 6.5 : 8.5;
                    o.laneX += (bestCube.laneX - o.laneX) * Math.min(1, dt * pullRate);
                    o.magnetPulled = true;
                }
            }

            // Pushed cube physics + smart lane-homing toward matching cubes ahead!
            if (o.kind === 'cube' && (Math.abs(o.vz) > 1 || Math.abs(o.vxLane) > 0.01)) {
                o.z += o.vz * dt;
                if (o.homeTargetId > 0) {
                    let target: TrackObject | null = null;
                    for (let j = 0; j < this._objects.length; j++) {
                        const cand = this._objects[j];
                        if (cand.id === o.homeTargetId && !cand.hit && cand.kind === 'cube' && cand.value === o.value) {
                            target = cand;
                            break;
                        }
                    }
                    if (target) {
                        o.laneX += (target.laneX - o.laneX) * Math.min(1, dt * 11);
                    } else {
                        o.homeTargetId = 0;
                    }
                }
                o.laneX = clamp(o.laneX + o.vxLane * dt, -0.84, 0.84);
                o.vz *= Math.pow(0.28, dt);
                o.vxLane *= Math.pow(0.18, dt);

                // Fast pushed cube shatters barriers & rollers ahead (+35 cash + confetti burst)!
                if (o.vz > curSpeed) {
                    for (let j = 0; j < this._objects.length; j++) {
                        const haz = this._objects[j];
                        if (haz.hit || (haz.kind !== 'barrier' && haz.kind !== 'roller')) continue;
                        if (Math.abs(haz.z - o.z) < 52 && Math.abs(haz.laneX - o.laneX) < haz.width * 0.52 + 0.22) {
                            haz.hit = true;
                            o.vz *= 0.65;
                            const smashCash = 35 * (this._isFever ? 2 : 1);
                            this._model.runCash += smashCash;
                            this._coinPopTimer = 0.28;
                            const hProj = this._project(Math.max(0, haz.z - this._z));
                            const hx = hProj.centerX + haz.laneX * hProj.halfW;
                            this._sfx.playGlassShatter(1);
                            this._triggerShake(0, 10);
                            this._camZoomPunch = Math.max(this._camZoomPunch, 0.055);
                            this._spawnConfetti(hx, hProj.y - 30, 22, 260, 320);
                            this._spawnDroplets(hx, hProj.y - 22, 16, '#F43F5E', 260, 8, true);
                            this._spawnShockRing(hx, hProj.y - 24, 96, CANDY_LEMON, 5, 0.34);
                            this._pushFloat(hx, hProj.y - 72, `撞碎障碍! +${smashCash}`, CANDY_LEMON, 28, 0.9);
                            break;
                        }
                    }
                }

                // True Domino Push-Chain Bowling: preserve momentum & re-acquire next matching cube!
                for (let j = 0; j < this._objects.length; j++) {
                    const other = this._objects[j];
                    if (other === o || other.hit || other.kind !== 'cube') continue;
                    if (Math.abs(other.z - o.z) < 48 && Math.abs(other.laneX - o.laneX) < 0.36 && other.value === o.value) {
                        o.hit = true;
                        other.value *= 2;
                        other.sx = 1.44;
                        other.vsx = -5.4;
                        other.flashT = 1.0;
                        other.vz = curSpeed + 520;
                        other.pushChain = (o.pushChain || 1) + 1;

                        // Re-acquire next matching target ahead for multi-cube domino bowling!
                        let nextTargetId = 0;
                        let bestDz = 580;
                        for (let k = 0; k < this._objects.length; k++) {
                            const cand = this._objects[k];
                            if (cand === other || cand.hit || cand.kind !== 'cube' || cand.value !== other.value) continue;
                            const dAhead = cand.z - other.z;
                            if (dAhead > 18 && dAhead < bestDz && Math.abs(cand.laneX - other.laneX) < 0.85) {
                                bestDz = dAhead;
                                nextTargetId = cand.id;
                            }
                        }
                        other.homeTargetId = nextTargetId;
                        other.vxLane = 0;

                        const proj = this._project(Math.max(0, other.z - this._z));
                        const sx = proj.centerX + other.laneX * proj.halfW;
                        const bonusCash = 30 * Math.min(3, other.pushChain);
                        this._registerMergeSuccess(sx, proj.y - 25, other.value, false, bonusCash);
                        this._pushFloat(
                            sx,
                            proj.y - 62,
                            other.pushChain >= 2
                                ? `连环撞击! ×${other.pushChain} → ${format2048Display(other.value)}`
                                : `连锁 ${format2048Display(other.value)} +${bonusCash * (this._isFever ? 2 : 1)}`,
                            CANDY_MINT,
                            28,
                            0.9
                        );
                        break;
                    }
                }
            }
        }

        // Radiant rainbow trailing speed sparkles during Sugar Fever!
        if (this._isFever && aliveList.length > 0) {
            this._feverSparkTimer -= dt;
            if (this._feverSparkTimer <= 0) {
                this._feverSparkTimer = 0.04;
                for (let k = 0; k < aliveList.length; k++) {
                    const pc = aliveList[k];
                    const px = this._laneToScreenX(pc.laneX, 0);
                    const py = this._camPlayerY - pc.yLift - 14;
                    const d = this._droplets[this._dropletCursor];
                    this._dropletCursor = (this._dropletCursor + 1) % this._droplets.length;
                    const life = 0.24 + Math.random() * 0.18;
                    d.active = true;
                    d.x = px + (Math.random() - 0.5) * 68;
                    d.y = py + (Math.random() - 0.5) * 24;
                    d.vx = (Math.random() - 0.5) * 145;
                    d.vy = 250 + Math.random() * 190;
                    d.size = 5.5 + Math.random() * 4.2;
                    d.color = RAINBOW_COLS[Math.floor(this._time * 18 + k * 2 + Math.random() * 3) % RAINBOW_COLS.length];
                    d.life = life;
                    d.maxLife = life;
                    d.gravity = 160;
                }
            }
        }

        // Update recent run value for fair revive
        if (aliveList.length > 0) {
            const combinedNow =
                aliveList.length >= 2
                    ? JellyRunModel.combineSplitValues(aliveList[0].value, aliveList[1].value)
                    : aliveList[0].value;
            this._recentRunValue = Math.max(4, combinedNow);
            if (combinedNow > this._runMaxValue) this._runMaxValue = combinedNow;
        }

        // Target split spread & magnetic convergence when merging!
        const hasTwoEqualMerging =
            !this._splitHeld && aliveList.length >= 2 && aliveList[0].value === aliveList[1].value;
        const unequalRestSpread =
            aliveList.length >= 2 && aliveList[0].value !== aliveList[1].value
                ? Math.max(
                      0.24,
                      ((this._playerCubeSize(aliveList[0].value, true) + this._playerCubeSize(aliveList[1].value, true)) *
                          0.52) /
                          TRACK_HALF_W_BOTTOM
                  )
                : 0;
        const targetSpread =
            this._splitHeld && aliveList.length >= 2
                ? 0.58
                : aliveList.length >= 2 && aliveList[0].value !== aliveList[1].value
                ? unequalRestSpread
                : 0;

        if (hasTwoEqualMerging) {
            // Accelerating magnetic elastic attraction pulling halves smoothly together until edge contact (< 0.22)!
            const dist = Math.abs(aliveList[0].laneX - aliveList[1].laneX);
            const pullRate = 6.5 + (1 - clamp(dist / 1.16, 0, 1)) * 12;
            this._splitSpread = Math.max(0, this._splitSpread - pullRate * dt * 0.45);
        } else {
            this._splitSpread += (targetSpread - this._splitSpread) * Math.min(1, dt * 15);
        }

        let maxCliffTension = 0;
        let anyCubeFell = false;
        const layNow = this._layoutAt(this._z);
        const laySoon = this._layoutAt(this._z + 190);

        for (let i = this._cubes.length - 1; i >= 0; i--) {
            const c = this._cubes[i];

            // Elastic squash-stretch spring
            const springF = (1 - c.sx) * 175 - c.vsx * 11.5;
            c.vsx += springF * dt;
            c.sx = clamp(c.sx + c.vsx * dt, 0.62, 1.56);
            if (c.crushedTimer > 0) c.crushedTimer = Math.max(0, c.crushedTimer - dt);

            if (c.falling) {
                c.vyLift -= 1580 * dt;
                c.yLift += c.vyLift * dt;
                c.bankDeg += (c.laneX >= 0 ? 180 : -180) * dt;
                if (c.yLift < -440) this._cubes.splice(i, 1);
                continue;
            }

            const aliveIdx = aliveList.indexOf(c);
            const targetLane =
                aliveList.length >= 2
                    ? this._steerX + (aliveIdx === 0 ? -this._splitSpread : this._splitSpread)
                    : this._steerX;

            const prevLane = c.laneX;
            const followRate = hasTwoEqualMerging ? 18 : 15;
            c.laneX += (targetLane - c.laneX) * Math.min(1, dt * followRate) + c.vxLane * dt;
            c.vxLane *= Math.pow(0.05, dt);

            // Top-cap inertia shear lag & banking lean (±14 deg) driven by actual lateral speed!
            const actualLatVel = (c.laneX - prevLane) / Math.max(0.004, dt);
            const targetShear = clamp(-actualLatVel * 0.16, -0.55, 0.55);
            const shearAcc = (targetShear - c.shearX) * 160 - c.vShearX * 14;
            c.vShearX += shearAcc * dt;
            c.shearX = clamp(c.shearX + c.vShearX * dt, -0.65, 0.65);

            const targetBank = clamp(actualLatVel * 5.2, -14, 14);
            c.bankDeg += (targetBank - c.bankDeg) * Math.min(1, dt * 14);

            // Jump & landing physics + soft plop sound
            if (c.yLift > 0 || c.vyLift !== 0) {
                c.vyLift -= 1400 * dt;
                c.yLift += c.vyLift * dt;
                if (c.yLift <= 0) {
                    c.yLift = 0;
                    c.vyLift = 0;
                    c.sx = 1.34;
                    c.vsx = -4.5;
                    this._sfx.playLand();
                    const landX = this._laneToScreenX(c.laneX, 0);
                    this._spawnDroplets(landX, this._camPlayerY + 4, 8, getTierColors(c.value).top, 140, 6);
                }
            }

            // Record path-history jelly ribbon trail
            if (this._z - c.lastTrailZ >= 20 || c.trail.length === 0) {
                c.lastTrailZ = this._z;
                c.trail.push({ laneX: c.laneX, z: this._z, yLift: c.yLift });
                if (c.trail.length > 16) c.trail.shift();
            }

            // Cliff proximity tension & hazard look-ahead expression
            let nearDanger = false;
            if (layNow === 'narrow' || laySoon === 'narrow') {
                const t = clamp((Math.abs(c.laneX) - 0.24) / 0.18, 0, 1);
                maxCliffTension = Math.max(maxCliffTension, t);
                if (t > 0.35) nearDanger = true;
            } else if (layNow === 'split_rails' || laySoon === 'split_rails') {
                const segNow = this._segmentAt(this._z) ?? this._segmentAt(this._z + 190);
                if (!segNow || !segNow.hasBridgePlank) {
                    const t = clamp((0.36 - Math.abs(c.laneX)) / 0.18, 0, 1);
                    maxCliffTension = Math.max(maxCliffTension, t);
                    if (t > 0.35) nearDanger = true;
                }
            }
            if (!nearDanger) {
                for (let j = 0; j < this._objects.length; j++) {
                    const o = this._objects[j];
                    if (o.hit || (o.kind !== 'barrier' && o.kind !== 'roller' && o.kind !== 'saw')) continue;
                    const dz = o.z - this._z;
                    if (dz > 20 && dz < 230 && Math.abs(o.laneX - c.laneX) < o.width * 0.55 + 0.16) {
                        nearDanger = true;
                        break;
                    }
                }
            }

            // Track support check with 0.12s Cliff Coyote Time + Fever invincible hover!
            const supported = this._isSupportedOnTrack(c.laneX, this._z);
            if (supported || c.yLift > 4 || this._invulnTimer > 0 || this._isFever) {
                c.offTrackTimer = 0;
            } else {
                c.offTrackTimer += dt;
                c.bankDeg += Math.sin(this._time * 55) * 6;
                if (c.offTrackTimer >= COYOTE_TIME) {
                    if (this._bubbleShield) {
                        // Bubble Shield cliff rescue: auto-bounce cube cleanly back to center!
                        this._bubbleShield = false;
                        c.offTrackTimer = 0;
                        c.laneX = 0;
                        this._steerX = 0;
                        c.vyLift = 480;
                        c.yLift = Math.max(c.yLift, 16);
                        c.sx = 0.76;
                        c.vsx = 5.8;
                        c.flashT = 0.9;
                        c.expr = 'happy';
                        c.exprTimer = 0.95;
                        this._invulnTimer = Math.max(this._invulnTimer, 0.9);
                        this._sfx.playBounce();
                        this._sfx.playJump();
                        this._spawnShockRing(W * 0.5, this._camPlayerY - 24, 118, '#38BDF8', 5.5, 0.36);
                        this._spawnDroplets(W * 0.5, this._camPlayerY - 24, 20, '#7DD3FC', 270, 8.0);
                        this._pushFloat(W * 0.5, this._camPlayerY - 155, '泡泡救援!', '#7DD3FC', 30, 0.95);
                        continue;
                    }
                    c.falling = true;
                    anyCubeFell = true;
                    c.vyLift = -95;
                    this._streak = 0;
                    this._model.mergeChain = 0;
                    this._comboTimer = 0;
                    this._sfx.playHit();
                    this._triggerShake(0, 10);
                    this._pushFloat(this._laneToScreenX(c.laneX, 0), this._camPlayerY - 146, '掉下悬崖!', OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                    continue;
                }
            }

            this._stepCubeBlinkAndExpr(c, dt, nearDanger);

            // Watermelon skin chips
            if (this._model.equippedSkin === 'watermelon' && c.yLift < 10 && Math.random() < 0.24) {
                this._spawnMelonChip(this._laneToScreenX(c.laneX, 0), this._camPlayerY);
            }
        }

        this._cliffDanger += (maxCliffTension - this._cliffDanger) * Math.min(1, dt * 10);
        if (anyCubeFell) this._syncFarTrackCubes();
        this._tryAutoSnapMerge();

        if (this._fillAliveScratch().length === 0) {
            this._phase = 'fail';
            this._modalPopT = 0;
            this._model.save();
            return;
        }

        // Collisions & Near-Miss detection
        for (let oi = 0; oi < this._objects.length; oi++) {
            const o = this._objects[oi];
            if (o.hit) continue;
            const dz = o.z - this._z;
            if (dz < -50 || dz > 52) continue;

            for (let i = this._cubes.length - 1; i >= 0; i--) {
                const c = this._cubes[i];
                if (c.falling) continue;
                const isSaw = o.kind === 'saw';
                const isHazard = o.kind === 'barrier' || o.kind === 'roller';
                const halfReach = isHazard ? o.width * 0.42 + 0.13 : isSaw ? o.width * 0.46 + 0.14 : o.width * 0.54 + 0.19;
                const latDist = Math.abs(c.laneX - o.laneX);
                const sx = this._laneToScreenX(c.laneX, 0);

                // Near-Miss reward when skimming right past a hazard or spinning saw-blade
                if ((isHazard || isSaw) && !o.closeCalled && dz < -10 && latDist > halfReach && latDist < halfReach + 0.18 && c.yLift < 45) {
                    o.closeCalled = true;
                    this._closeCalls++;
                    this._streak++;
                    this._comboTimer = Math.max(this._comboTimer, COMBO_DECAY_MAX * 0.85);
                    const cashGain = 25 * (this._isFever ? 2 : 1);
                    this._model.runCash += cashGain;
                    this._coinPopTimer = 0.24;
                    this._sfx.playNearMiss();
                    this._spawnDroplets(sx, this._camPlayerY - 35, 10, CANDY_SKY, 220, 6.5);
                    this._pushFloat(sx, this._camPlayerY - 148, `极限擦身 +${cashGain}`, '#7DD3FC', 26, 0.85);
                }

                // Physical Candy-Glass Boss Wall Gauntlet collision!
                if (o.kind === 'boss_wall') {
                    if (Math.abs(dz) > 36) continue;
                    const aliveNow = this._fillAliveScratch();
                    const heroCombinedVal =
                        aliveNow.length >= 2
                            ? JellyRunModel.combineSplitValues(aliveNow[0].value, aliveNow[1].value)
                            : aliveNow[0]?.value ?? 2;
                    const wallIdx = Math.max(0, BOSS_WALL_THRESHOLDS.indexOf(o.value));
                    if (heroCombinedVal >= o.value) {
                        o.hit = true;
                        this._gauntletWallsSmashed++;
                        this._gauntletBonusAwarded += 45;
                        this._model.runCash += 45;
                        this._coinPopTimer = 0.32;
                        this._hitstopTimer = Math.max(this._hitstopTimer, 0.042);
                        this._camZoomPunch = Math.max(this._camZoomPunch, 0.095);
                        this._triggerShake((Math.random() - 0.5) * 14, 16);
                        this._sfx.playGlassShatter(wallIdx);
                        // Directional rainbow candy-glass shard explosion + shock rings!
                        this._spawnRadialConfettiFountain(W * 0.5, this._camPlayerY - 45, 34, wallIdx >= 3);
                        this._spawnDroplets(W * 0.5, this._camPlayerY - 40, 26, getTierColors(o.value).front, 340, 9.5, true);
                        this._spawnShockRing(W * 0.5, this._camPlayerY - 45, 155, CANDY_LEMON, 6.2, 0.4);
                        this._spawnSliceFlash(W * 0.5 - 60, this._camPlayerY - 55);
                        this._spawnSliceFlash(W * 0.5 + 60, this._camPlayerY - 55);
                        for (let k = 0; k < aliveNow.length; k++) {
                            aliveNow[k].sx = 1.4;
                            aliveNow[k].vsx = -5.5;
                            aliveNow[k].flashT = 0.9;
                            aliveNow[k].expr = 'fever';
                            aliveNow[k].exprTimer = 0.9;
                        }
                        this._pushFloat(W * 0.5, this._camPlayerY - 165, `破壁 ${format2048Display(o.value)}! +45`, CANDY_LEMON, 33, 0.95);
                    } else if (!o.closeCalled) {
                        // Wall cracks dramatically with spiderweb decals as hero vaults over!
                        o.closeCalled = true;
                        o.flashT = 1.0;
                        this._sfx.playBounce();
                        this._triggerShake(0, 9);
                        this._spawnDroplets(W * 0.5, this._camPlayerY - 42, 14, '#E0F2FE', 220, 7.5);
                        for (let k = 0; k < aliveNow.length; k++) {
                            aliveNow[k].vyLift = Math.max(aliveNow[k].vyLift, 240);
                            aliveNow[k].sx = 0.78;
                            aliveNow[k].vsx = 4.8;
                        }
                        this._pushFloat(W * 0.5, this._camPlayerY - 155, `壁垒需 ${format2048Display(o.value)} 击碎!`, OUTLINE, 22, 0.85, true, CANDY_SKY_LIP);
                    }
                    break;
                }

                if (o.kind === 'gate') {
                    if (o.closeCalled || Math.abs(dz) > 34 || c.yLift > 95) continue;
                    const sideMatch = o.laneX >= 0 ? c.laneX >= 0 : c.laneX < 0;
                    if (latDist > 0.54 || !sideMatch) continue;
                    o.hit = true;
                    const aliveNowCount = this._fillAliveScratch().length;
                    if (aliveNowCount === 1 && o.gateGroupId > 0) {
                        for (let j = 0; j < this._objects.length; j++) {
                            const sib = this._objects[j];
                            if (sib !== o && sib.kind === 'gate' && sib.gateGroupId === o.gateGroupId) {
                                sib.closeCalled = true;
                            }
                        }
                    }

                    if (o.gateOp === 'mul2' || o.gateOp === 'greed_mul2') {
                        const isGreed = o.gateOp === 'greed_mul2';
                        c.value *= 2;
                        c.sx = 1.44;
                        c.vsx = -5.6;
                        c.vyLift = Math.max(c.vyLift, 165);
                        c.flashT = 1.0;
                        c.expr = this._isFever ? 'fever' : 'happy';
                        c.exprTimer = 0.78;
                        const greedCash = isGreed ? 75 : 20;
                        this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 30, c.value, false, greedCash);
                        this._syncFarTrackCubes();
                        this._ensureUnequalPairRescue();
                        if (isGreed) {
                            this._sfx.playCash();
                            this._spawnConfetti(sx, this._camPlayerY - 60, 26, 280, 340);
                        }
                        this._spawnDroplets(sx, this._camPlayerY - 36, 18, isGreed ? CANDY_LEMON : CANDY_MINT, 250, 8.5, this._isFever || isGreed);
                        this._spawnShockRing(sx, this._camPlayerY - 36, 98, isGreed ? CANDY_LEMON : CANDY_MINT, 5, 0.34);
                        this._pushFloat(
                            sx,
                            this._camPlayerY - c.yLift - 148,
                            isGreed ? `×2 金币雨 +${greedCash * (this._isFever ? 2 : 1)}!` : `×2 → ${format2048Display(c.value)}!`,
                            isGreed ? CANDY_LEMON : CANDY_MINT,
                            31,
                            0.9
                        );
                        this._tryAutoSnapMerge();
                    } else if (o.gateOp === 'addHalf' || o.gateOp === 'safe_shield') {
                        const grantsShield = o.gateOp === 'safe_shield';
                        if (grantsShield) {
                            this._bubbleShield = true;
                        }
                        const addVal = Math.max(2, o.value);
                        if (c.value <= addVal) {
                            c.value *= 2;
                            c.sx = 1.42;
                            c.vsx = -5.4;
                            c.vyLift = Math.max(c.vyLift, 155);
                            c.flashT = 1.0;
                            c.expr = this._isFever ? 'fever' : 'happy';
                            c.exprTimer = 0.72;
                            this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 30, c.value, false, 25);
                            this._syncFarTrackCubes();
                            this._ensureUnequalPairRescue();
                            this._spawnDroplets(sx, this._camPlayerY - 36, 16, CANDY_SKY, 240, 8);
                            this._spawnShockRing(sx, this._camPlayerY - 36, 92, CANDY_SKY, 4.5, 0.32);
                            this._pushFloat(
                                sx,
                                this._camPlayerY - c.yLift - 148,
                                grantsShield ? `+护盾 · ${format2048Display(c.value)}!` : `+${format2048Display(addVal)} → ${format2048Display(c.value)}!`,
                                '#7DD3FC',
                                30,
                                0.9
                            );
                            this._tryAutoSnapMerge();
                        } else {
                            // Single larger cube absorbs cyan +half as Fever combo surge + rich Star-Coins!
                            const gain = 45 * (this._isFever ? 2 : 1);
                            this._model.runCash += gain;
                            this._coinPopTimer = 0.3;
                            c.sx = 1.32;
                            c.vsx = -4.6;
                            c.vyLift = Math.max(c.vyLift, 130);
                            c.flashT = 0.7;
                            c.expr = this._isFever ? 'fever' : 'happy';
                            c.exprTimer = 0.65;
                            this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 30, c.value, false, 0);
                            this._spawnDroplets(sx, this._camPlayerY - 36, 16, CANDY_SKY, 235, 7.5);
                            this._spawnShockRing(sx, this._camPlayerY - 36, 86, CANDY_SKY, 4.2, 0.3);
                            this._pushFloat(
                                sx,
                                this._camPlayerY - c.yLift - 148,
                                grantsShield ? `护盾充能 +${gain}!` : `+${format2048Display(addVal)} 充能 +${gain}`,
                                '#7DD3FC',
                                27,
                                0.85
                            );
                        }
                    } else if (o.gateOp === 'mystery') {
                        // Mystery ? Candy Gate: rolls ×2 / Instant Sugar Fever / +120 Jackpot!
                        const roll = Math.floor(Math.random() * 3);
                        c.sx = 1.46;
                        c.vsx = -5.6;
                        c.vyLift = Math.max(c.vyLift, 185);
                        c.flashT = 1.0;
                        c.expr = 'fever';
                        c.exprTimer = 0.95;
                        this._spawnConfetti(sx, this._camPlayerY - 50, 28, 300, 340);
                        this._spawnShockRing(sx, this._camPlayerY - 36, 118, CANDY_LEMON, 5.5, 0.38);
                        if (roll === 0) {
                            c.value *= 2;
                            this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 30, c.value, false, 30);
                            this._syncFarTrackCubes();
                            this._ensureUnequalPairRescue();
                            this._pushFloat(sx, this._camPlayerY - 150, `盲盒大吉! ×2 → ${format2048Display(c.value)}`, CANDY_LEMON, 31, 0.95);
                            this._tryAutoSnapMerge();
                        } else if (roll === 1) {
                            const effFeverDur = this._model.getFeverDuration(FEVER_DURATION);
                            this._feverTimer = effFeverDur;
                            this._model.mergeChain = Math.max(this._model.mergeChain, FEVER_CHAIN_REQ);
                            this._sfx.playFever();
                            this._hitstopTimer = Math.max(this._hitstopTimer, 0.044);
                            this._camZoomPunch = Math.max(this._camZoomPunch, 0.09);
                            this._triggerShake(0, 12);
                            this._pushFloat(sx, this._camPlayerY - 150, '盲盒狂热! INSTANT FEVER!', CANDY_LEMON, 32, 1.05);
                        } else {
                            const jackpot = 120 * (this._isFever ? 2 : 1);
                            this._model.runCash += jackpot;
                            this._coinPopTimer = 0.35;
                            this._sfx.playCash();
                            this._sfx.playMilestone(256);
                            this._pushFloat(sx, this._camPlayerY - 150, `盲盒大奖! +${jackpot}`, CANDY_LEMON, 32, 1.0);
                        }
                    } else if (o.gateOp === 'div2') {
                        if (this._isFever) {
                            const bonus = 40;
                            this._model.runCash += bonus;
                            this._coinPopTimer = 0.25;
                            this._sfx.playPush();
                            this._triggerShake(0, 7);
                            this._spawnDroplets(sx, this._camPlayerY - 30, 16, '#FB7185', 260, 8, true);
                            this._pushFloat(sx, this._camPlayerY - 146, `冲碎 ÷2 +${bonus}!`, CANDY_LEMON, 28, 0.78);
                        } else if (this._bubbleShield) {
                            this._bubbleShield = false;
                            this._invulnTimer = 0.65;
                            this._sfx.playBounce();
                            this._spawnShockRing(sx, this._camPlayerY - 28, 108, '#38BDF8', 5.2, 0.34);
                            this._spawnDroplets(sx, this._camPlayerY - 28, 18, '#7DD3FC', 260, 8.0);
                            this._pushFloat(sx, this._camPlayerY - 148, '泡泡盾挡下 ÷2!', '#7DD3FC', 27, 0.9);
                        } else if (this._invulnTimer <= 0) {
                            this._invulnTimer = 0.55;
                            this._streak = 0;
                            this._model.mergeChain = 0;
                            this._comboTimer = 0;
                            c.value = JellyRunModel.splitValue(c.value);
                            c.sx = 1.46;
                            c.vsx = -2.0;
                            c.crushedTimer = 0.36;
                            c.expr = 'dizzy';
                            c.exprTimer = 0.55;
                            this._triggerShake(0, 12);
                            this._sfx.playHit();
                            this._spawnDroplets(sx, this._camPlayerY - 24, 16, '#FB7185', 235, 8);
                            this._spawnShockRing(sx, this._camPlayerY - 24, 80, '#F43F5E', 4.5, 0.28);
                            this._syncFarTrackCubes();
                            this._ensureUnequalPairRescue();
                            this._pushFloat(sx, this._camPlayerY - 146, `÷2 → ${format2048Display(c.value)}`, OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                        } else {
                            this._spawnShockRing(sx, this._camPlayerY - 28, 72, CANDY_SKY, 3.8, 0.24);
                            this._pushFloat(sx, this._camPlayerY - 146, '护盾免疫!', '#7DD3FC', 23, 0.72);
                        }
                    }
                    break;
                }

                if (latDist > halfReach) continue;

                if (o.kind === 'ring') {
                    o.hit = true;
                    for (let k = 0; k < this._cubes.length; k++) {
                        const cc = this._cubes[k];
                        if (!cc.falling) {
                            cc.vyLift = 640;
                            cc.sx = 0.72;
                            cc.vsx = 6.2;
                            cc.expr = this._isFever ? 'fever' : 'happy';
                            cc.exprTimer = 0.8;
                        }
                    }
                    this._sfx.playJump();
                    this._camZoomPunch = 0.045;
                    this._spawnShockRing(sx, this._camPlayerY - 22, 95, CANDY_LEMON, 5, 0.34);
                    this._spawnDroplets(sx, this._camPlayerY - 24, 16, CANDY_SKY, 240, 7.5);
                    break;
                }

                if (o.kind === 'boost' && c.yLift < 42) {
                    o.hit = true;
                    this._turboTimer = Math.max(this._turboTimer, 1.85);
                    const bCash = 25 * (this._isFever ? 2 : 1);
                    this._model.runCash += bCash;
                    this._coinPopTimer = 0.28;
                    this._sfx.playNearMiss();
                    this._sfx.playJump();
                    this._camZoomPunch = Math.max(this._camZoomPunch, 0.068);
                    this._triggerShake(0, 7);
                    c.sx = 0.78;
                    c.vsx = 5.2;
                    c.expr = 'fever';
                    c.exprTimer = 1.2;
                    this._spawnShockRing(sx, this._camPlayerY - 22, 108, '#38BDF8', 4.8, 0.34);
                    this._spawnDroplets(sx, this._camPlayerY - 22, 18, CANDY_LEMON, 290, 8, true);
                    this._pushFloat(sx, this._camPlayerY - 148, `极速加速带! +${bCash}`, '#7DD3FC', 29, 0.88);
                    break;
                }

                if (o.kind === 'wildcard') {
                    o.hit = true;
                    c.value *= 2;
                    c.sx = 1.48;
                    c.vsx = -5.8;
                    c.vyLift = Math.max(c.vyLift, 210);
                    c.flashT = 1.0;
                    c.expr = 'fever';
                    c.exprTimer = 0.95;
                    this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 25, c.value, true, 35);
                    this._syncFarTrackCubes();
                    this._ensureUnequalPairRescue();
                    this._spawnConfetti(sx, this._camPlayerY - 50, 22, 260, 280);
                    this._pushFloat(sx, this._camPlayerY - 148, `万能翻倍 → ${format2048Display(c.value)}!`, CANDY_LEMON, 31, 0.95);
                    break;
                }

                if (o.kind === 'shield') {
                    o.hit = true;
                    this._bubbleShield = true;
                    this._sfx.playCash();
                    c.expr = 'happy';
                    c.exprTimer = 0.8;
                    this._spawnShockRing(sx, this._camPlayerY - 35, 92, '#38BDF8', 4.5, 0.34);
                    this._spawnDroplets(sx, this._camPlayerY - 35, 16, '#7DD3FC', 230, 7.5);
                    this._pushFloat(sx, this._camPlayerY - 146, '泡泡护盾!', '#38BDF8', 29, 0.9);
                    break;
                }

                if (o.kind === 'cash') {
                    o.hit = true;
                    const mult = this._isFever ? 2 : this._streak >= 3 ? 2 : 1;
                    const gain = o.value * mult;
                    this._model.runCash += gain;
                    this._coinPopTimer = 0.3;
                    this._sfx.playCash();
                    c.expr = this._isFever ? 'fever' : 'happy';
                    c.exprTimer = 0.55;
                    this._spawnDroplets(sx, this._camPlayerY - 35, 14, CANDY_LEMON, 230, 7.5);
                    this._spawnShockRing(sx, this._camPlayerY - 35, 68, CANDY_MINT, 3.8, 0.26);
                    this._pushFloat(sx, this._camPlayerY - 142, `+${gain}`, CANDY_LEMON, 29, 0.82);
                    break;
                }

                if (o.kind === 'wedge' && c.yLift < 45) {
                    o.hit = true;
                    if (c.value >= 4 && this._fillAliveScratch().length === 1) {
                        const half = JellyRunModel.splitValue(c.value);
                        // Safe wedge separation: clamp safeCenter ±0.14 with initial spread 0.44 so BOTH halves clear chasm (±0.24) immediately!
                        const safeCenter = clamp(c.laneX, -0.14, 0.14);
                        this._steerX = safeCenter;
                        const cL = this._makePlayerCube(safeCenter - 0.44, half);
                        const cR = this._makePlayerCube(safeCenter + 0.44, half);
                        cL.vsx = 5.5;
                        cL.vShearX = -8;
                        cR.vsx = 5.5;
                        cR.vShearX = 8;
                        this._cubes = [cL, cR];
                        this._splitSpread = 0.44;
                        this._splitHeld = true;
                        this._hitstopTimer = Math.max(this._hitstopTimer, 0.03);
                        this._triggerShake(0, 8);
                        this._sfx.playSlice();
                        this._spawnSliceFlash(sx, this._camPlayerY - 30);
                        this._spawnDroplets(sx, this._camPlayerY - 28, 18, getTierColors(half).top, 250, 8);
                        this._pushFloat(sx, this._camPlayerY - 146, '一分为二!', '#7DD3FC', 28, 0.8);
                    }
                    break;
                }

                if (o.kind === 'cube') {
                    if (c.value === o.value) {
                        o.hit = true;
                        c.value *= 2;
                        c.sx = 1.44;
                        c.vsx = -5.6;
                        c.vyLift = Math.max(c.vyLift, 165);
                        c.flashT = 1.0;
                        c.expr = this._isFever ? 'fever' : 'happy';
                        c.exprTimer = 0.72;
                        this._registerMergeSuccess(sx, this._camPlayerY - c.yLift - 25, c.value, false);
                        this._syncFarTrackCubes();
                        this._ensureUnequalPairRescue();
                        this._pushFloat(
                            sx,
                            this._camPlayerY - c.yLift - 144,
                            `${format2048Display(c.value)}!${this._model.mergeChain >= 2 ? ` ×${this._model.mergeChain}` : ''}`,
                            this._isFever || this._streak >= 3 ? CANDY_LEMON : '#FFFFFF',
                            30,
                            0.82
                        );
                        this._tryAutoSnapMerge();
                    } else if (c.value > o.value) {
                        if (o.pushCooldown > 0) break;
                        o.pushCooldown = 0.22;
                        o.vz = curSpeed + 660;
                        o.pushChain = 1;
                        o.sx = 0.78;
                        o.vsx = 4.6;
                        // Find nearest matching cube ahead for smart lane-homing!
                        let bestTargetId = 0;
                        let bestDz = 560;
                        for (let j = 0; j < this._objects.length; j++) {
                            const cand = this._objects[j];
                            if (cand === o || cand.hit || cand.kind !== 'cube' || cand.value !== o.value) continue;
                            const dAhead = cand.z - o.z;
                            if (dAhead > 18 && dAhead < bestDz && Math.abs(cand.laneX - o.laneX) < 0.78) {
                                bestDz = dAhead;
                                bestTargetId = cand.id;
                            }
                        }
                        o.homeTargetId = bestTargetId;
                        o.vxLane = bestTargetId > 0 ? 0 : clamp((o.laneX - c.laneX) * 0.9, -1.1, 1.1);
                        c.sx = 0.84;
                        c.vsx = 4.2;
                        this._sfx.playPush();
                        this._spawnDroplets(sx, this._camPlayerY - 22, 8, getTierColors(o.value).top, 175, 6.5);
                    } else {
                        // Larger cube: rubbery gelatin bounce WITHOUT deleting the larger cube!
                        if (o.pushCooldown > 0) break;
                        o.pushCooldown = 0.35;
                        o.sx = 1.18;
                        o.vsx = -3.4;
                        const dir = c.laneX >= o.laneX ? 1 : -1;
                        const onNarrow = layNow === 'narrow' || laySoon === 'narrow';
                        c.vxLane = dir * (onNarrow ? 0.42 : 1.35);
                        c.vyLift = Math.max(c.vyLift, onNarrow ? 150 : 90);
                        c.sx = 0.7;
                        c.vsx = 5.2;
                        c.vShearX = -dir * 7;
                        c.expr = 'dizzy';
                        c.exprTimer = 0.45;
                        this._triggerShake(dir * 10, 5);
                        this._sfx.playBounce();
                        this._spawnDroplets(sx, this._camPlayerY - 25, 10, '#FDA4AF', 180, 6.5);
                        this._pushFloat(sx, this._camPlayerY - 146, `需 ${format2048Display(o.value)} 合并`, OUTLINE, 21, 0.8, true, CANDY_PINK_LIP);
                    }
                    break;
                }

                if (isSaw && c.yLift < 48) {
                    if (this._isFever) {
                        // Sugar Fever invincible saw-blade shatter!
                        o.hit = true;
                        const bonus = 50;
                        this._model.runCash += bonus;
                        this._coinPopTimer = 0.28;
                        this._sfx.playSlice();
                        this._triggerShake(0, 9);
                        this._spawnSliceFlash(sx, this._camPlayerY - 26);
                        this._spawnDroplets(sx, this._camPlayerY - 24, 20, CANDY_LEMON, 300, 8.5, true);
                        this._spawnShockRing(sx, this._camPlayerY - 24, 90, CANDY_LEMON, 4.5, 0.3);
                        this._pushFloat(sx, this._camPlayerY - 146, `撞碎锯片 +${bonus}!`, CANDY_LEMON, 28, 0.78);
                        break;
                    }

                    const aliveCount = this._fillAliveScratch().length;
                    if (aliveCount === 1 && c.value >= 4) {
                        // Signature Spinning Saw-Blade Slicer: cleanly slices single jelly into two equal bouncing halves!
                        o.hit = true;
                        const half = JellyRunModel.splitValue(c.value);
                        const onNarrow = layNow === 'narrow' || laySoon === 'narrow';
                        const safeCenter = onNarrow ? 0 : clamp(c.laneX, -0.22, 0.22);
                        const spread = onNarrow ? 0.22 : 0.42;
                        this._steerX = safeCenter;
                        const cL = this._makePlayerCube(safeCenter - spread, half);
                        const cR = this._makePlayerCube(safeCenter + spread, half);
                        cL.yLift = c.yLift;
                        cL.vyLift = Math.max(c.vyLift, 195);
                        cL.sx = 0.78;
                        cL.vsx = 6.0;
                        cL.vShearX = -9;
                        cL.flashT = 0.8;
                        cR.yLift = c.yLift;
                        cR.vyLift = Math.max(c.vyLift, 195);
                        cR.sx = 0.78;
                        cR.vsx = 6.0;
                        cR.vShearX = 9;
                        cR.flashT = 0.8;
                        this._cubes = [cL, cR];
                        this._splitSpread = spread;
                        this._splitHeld = true;
                        this._invulnTimer = Math.max(this._invulnTimer, 0.28);
                        this._hitstopTimer = Math.max(this._hitstopTimer, 0.036);
                        this._camZoomPunch = Math.max(this._camZoomPunch, 0.055);
                        this._triggerShake(0, 10);
                        this._sfx.playSlice();
                        this._spawnSliceFlash(sx, this._camPlayerY - 32);
                        this._spawnDroplets(sx, this._camPlayerY - 28, 22, getTierColors(half).top, 270, 8.5);
                        this._spawnDroplets(sx, this._camPlayerY - 30, 8, CANDY_LEMON, 310, 5.5);
                        this._spawnShockRing(sx, this._camPlayerY - 28, 92, '#38BDF8', 4.5, 0.3);
                        this._pushFloat(sx, this._camPlayerY - 148, `电锯切分 ${format2048Display(half)}×2!`, '#7DD3FC', 28, 0.85);
                        break;
                    }

                    // Already at val === 2 OR hit while split: shield-friendly bounce / halve feedback!
                    o.hit = true;
                    if (this._bubbleShield) {
                        this._bubbleShield = false;
                        this._invulnTimer = 0.7;
                        this._sfx.playBounce();
                        this._spawnShockRing(sx, this._camPlayerY - 28, 108, '#38BDF8', 5.2, 0.34);
                        this._spawnDroplets(sx, this._camPlayerY - 28, 18, '#7DD3FC', 260, 8.0);
                        this._pushFloat(sx, this._camPlayerY - 148, '泡泡盾弹开锯片!', '#7DD3FC', 27, 0.9);
                        break;
                    }
                    if (this._invulnTimer > 0) {
                        this._sfx.playBounce();
                        this._spawnShockRing(sx, this._camPlayerY - 28, 76, CANDY_SKY, 4, 0.26);
                        this._pushFloat(sx, this._camPlayerY - 146, '护盾弹开!', '#7DD3FC', 23, 0.72);
                        break;
                    }

                    this._invulnTimer = 0.85;
                    this._hitstopTimer = Math.max(this._hitstopTimer, 0.04);
                    this._streak = 0;
                    this._model.mergeChain = 0;
                    this._comboTimer = 0;
                    const dir = c.laneX >= o.laneX ? 1 : -1;
                    const onNarrow = layNow === 'narrow' || laySoon === 'narrow';
                    this._triggerShake(dir * 14, 12);

                    if (c.value >= 4) {
                        c.value = JellyRunModel.splitValue(c.value);
                        c.vxLane = dir * (onNarrow ? 0.35 : 1.15);
                        c.vyLift = Math.max(c.vyLift, 165);
                        c.sx = 1.44;
                        c.vsx = -2.2;
                        c.crushedTimer = 0.36;
                        c.expr = 'dizzy';
                        c.exprTimer = 0.55;
                        this._sfx.playSlice();
                        this._spawnSliceFlash(sx, this._camPlayerY - 26);
                        this._spawnDroplets(sx, this._camPlayerY - 24, 18, '#FB7185', 250, 8);
                        this._spawnShockRing(sx, this._camPlayerY - 24, 84, '#F43F5E', 4.5, 0.28);
                        this._syncFarTrackCubes();
                        this._ensureUnequalPairRescue();
                        this._pushFloat(sx, this._camPlayerY - 146, `锯片减半 → ${format2048Display(c.value)}`, OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                    } else {
                        c.vxLane = dir * (onNarrow ? 0.35 : 1.25);
                        c.vyLift = Math.max(c.vyLift, 195);
                        c.sx = 0.72;
                        c.vsx = 5.4;
                        c.crushedTimer = 0.32;
                        c.expr = 'dizzy';
                        c.exprTimer = 0.55;
                        this._sfx.playBounce();
                        this._spawnDroplets(sx, this._camPlayerY - 24, 14, CANDY_LEMON, 240, 6.5);
                        this._spawnShockRing(sx, this._camPlayerY - 24, 78, CANDY_SKY, 4.2, 0.28);
                        this._pushFloat(sx, this._camPlayerY - 146, '锯片弹飞! 护盾启动', OUTLINE, 22, 0.85, true, CANDY_ORANGE_LIP);
                    }
                    break;
                }

                if (isHazard && c.yLift < 45) {
                    if (this._isFever) {
                        // Sugar Fever invincible smash!
                        o.hit = true;
                        const bonus = 40;
                        this._model.runCash += bonus;
                        this._coinPopTimer = 0.25;
                        this._sfx.playPush();
                        this._triggerShake(0, 8);
                        this._spawnDroplets(sx, this._camPlayerY - 24, 18, CANDY_PINK, 280, 8.5, true);
                        this._spawnShockRing(sx, this._camPlayerY - 24, 82, CANDY_LEMON, 4, 0.28);
                        this._pushFloat(sx, this._camPlayerY - 146, `撞碎 +${bonus}!`, CANDY_LEMON, 28, 0.75);
                        break;
                    }
                    if (this._bubbleShield) {
                        this._bubbleShield = false;
                        o.hit = true;
                        this._invulnTimer = 0.65;
                        this._model.runCash += 30;
                        this._sfx.playBounce();
                        this._triggerShake(0, 8);
                        this._spawnShockRing(sx, this._camPlayerY - 24, 110, '#38BDF8', 5.5, 0.34);
                        this._spawnDroplets(sx, this._camPlayerY - 24, 18, '#7DD3FC', 270, 8.0);
                        this._pushFloat(sx, this._camPlayerY - 148, '泡泡盾碎裂抵挡! +30', '#7DD3FC', 26, 0.9);
                        break;
                    }
                    if (this._invulnTimer <= 0) {
                        o.hit = true;
                        this._invulnTimer = 0.85;
                        this._hitstopTimer = 0.045;
                        this._triggerShake((Math.random() - 0.5) * 18, 16);
                        this._streak = 0;
                        this._model.mergeChain = 0;
                        this._comboTimer = 0;
                        this._sfx.playHit();
                        this._spawnDroplets(sx, this._camPlayerY - 14, 20, '#F43F5E', 260, 8.5);
                        this._spawnShockRing(sx, this._camPlayerY - 14, 88, '#F43F5E', 5, 0.3);

                        if (this._fillAliveScratch().length > 1) {
                            this._cubes.splice(i, 1);
                            this._splitHeld = false;
                            this._syncFarTrackCubes();
                            this._pushFloat(sx, this._camPlayerY - 146, '压碎一半!', OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                        } else if (c.value >= 4) {
                            c.value = JellyRunModel.splitValue(c.value);
                            c.crushedTimer = 0.42;
                            // Spring impulse squish instead of hard-locking drawSx!
                            c.sx = 1.5;
                            c.vsx = -1.8;
                            c.expr = 'dizzy';
                            c.exprTimer = 0.6;
                            this._syncFarTrackCubes();
                            this._pushFloat(sx, this._camPlayerY - 146, `÷2 → ${format2048Display(c.value)}`, OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                        } else if (!this._gutsUsed) {
                            // Last-Stand "Guts" Jelly-Bounce Save (1x per run): dramatic sky bounce + 60ms hitstop + BGM dip!
                            this._gutsUsed = true;
                            c.vyLift = 540;
                            c.yLift = Math.max(c.yLift, 16);
                            c.sx = 0.68;
                            c.vsx = 6.8;
                            c.flashT = 1.0;
                            c.expr = 'panic';
                            c.exprTimer = 1.1;
                            this._invulnTimer = 1.4;
                            this._hitstopTimer = Math.max(this._hitstopTimer, 0.06);
                            this._camZoomPunch = Math.max(this._camZoomPunch, 0.095);
                            this._sfx.playBounce();
                            this._spawnShockRing(sx, this._camPlayerY - 24, 134, CANDY_LEMON, 6.0, 0.42);
                            this._spawnDroplets(sx, this._camPlayerY - 24, 24, CANDY_PINK, 310, 8.5, true);
                            this._pushFloat(sx, this._camPlayerY - 165, '极限弹生!', CANDY_LEMON, 34, 1.15);
                        } else {
                            this._cubes = [];
                            this._phase = 'fail';
                            this._modalPopT = 0;
                            this._model.save();
                            return;
                        }
                        break;
                    }
                }
            }
        }

        // Zero-GC in-place prune of passed objects & segments behind _z - 220!
        this._prunePassedTrack();

        // Finish Ramp Launch!
        if (!this._model.endlessMode && this._z >= this._trackLen) {
            const alive = this._fillAliveScratch();
            const finalPow =
                alive.length >= 2
                    ? JellyRunModel.combineSplitValues(alive[0].value, alive[1].value)
                    : alive[0]?.value ?? 2;
            const launchCube = this._makePlayerCube(0, finalPow);
            launchCube.expr = 'fever';
            launchCube.exprTimer = 3.0;
            launchCube.sx = 0.78;
            launchCube.vsx = 5.5;
            this._cubes = [launchCube];
            this._splitHeld = false;
            this._splitSpread = 0;
            this._steerX = 0;

            // Candy-Glass Boss Wall Gauntlet resolution (reconciles exact bonus without double-awarding live smashes!)
            const gauntlet = JellyRunModel.resolveBossWallGauntlet(finalPow);
            const remainingGauntletCash = Math.max(0, gauntlet.bonusCash - this._gauntletBonusAwarded);
            if (remainingGauntletCash > 0) {
                this._model.runCash += remainingGauntletCash;
            }
            if (gauntlet.wallsBroken > 0) {
                this._spawnConfetti(W * 0.5, this._camPlayerY - 80, 34, 340, 440);
                this._pushFloat(
                    W * 0.5,
                    this._camPlayerY - 165,
                    `连破 ${gauntlet.wallsBroken} 道糖霜壁垒! +${gauntlet.bonusCash}`,
                    CANDY_LEMON,
                    28,
                    1.25
                );
            }

            const exp = Math.max(1, Math.round(Math.log2(finalPow)));
            const bonusTier = this._sprintPerfect + (gauntlet.wallsBroken >= 3 ? 1 : 0);
            this._landedDiscIdx = clamp(Math.floor((exp - 3) / 1.55) + bonusTier, 0, DISC_MULTS.length - 1);
            this._targetMult = DISC_MULTS[this._landedDiscIdx];
            this._launchZ = 0;
            this._hopIdx = 0;
            this._hopT = 0;
            this._reachedDiscIdx = -1;
            this._launchTouchedDown = false;
            this._launchHoldTimer = 0;
            this._phase = 'launch';
            this._sfx.playLaunch();
            this._maybeCelebrateMilestone(W * 0.5, this._camPlayerY - 30, finalPow, false);
            this._spawnShockRing(W * 0.5, this._camPlayerY - 20, 120, CANDY_LEMON, 6, 0.42);
            this._spawnConfetti(W * 0.5, this._camPlayerY - 50, 28, 280, 420);
        }
    }

    private _prunePassedTrack(): void {
        const cutoff = this._z - 220;
        let wObj = 0;
        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            if (!o.hit && o.z >= cutoff) {
                this._objects[wObj++] = o;
            }
        }
        this._objects.length = wObj;

        let wSeg = 0;
        for (let i = 0; i < this._segments.length; i++) {
            const s = this._segments[i];
            if (s.zEnd >= cutoff) {
                this._segments[wSeg++] = s;
            }
        }
        this._segments.length = wSeg;
    }

    /** Multi-hop multiplier staircase climb (0 → 1 → ... → _landedDiscIdx) with safe vertical bounds & 0.35× climax slam! */
    private _stepFinishLaunch(dt: number): void {
        const c = this._cubes[0];
        if (!this._launchTouchedDown) {
            const isFinalHop = this._hopIdx >= this._landedDiscIdx;
            const inFinalSlowMo = isFinalHop && this._hopT > 0.34 && this._hopT < 0.78;
            const hopRate = isFinalHop ? (inFinalSlowMo ? 1.45 * 0.35 : 1.45) : 3.05;
            this._hopT = Math.min(1, this._hopT + dt * hopRate);
            this._launchZ = clamp((this._hopIdx + this._hopT) / Math.max(1, this._landedDiscIdx + 1), 0, 1);

            if (c) {
                const springF = (1 - c.sx) * 180 - c.vsx * 11;
                c.vsx += springF * dt;
                c.sx = clamp(c.sx + c.vsx * dt, 0.72, 1.48);
                if (c.flashT > 0) c.flashT = Math.max(0, c.flashT - dt * 4.5);
                c.bankDeg = Math.sin(this._hopT * Math.PI * 2) * (isFinalHop ? 11 : 7);
                if (Math.random() < (inFinalSlowMo ? 0.38 : 0.6)) {
                    const pos = this._getLaunchCubeScreenPos();
                    this._spawnDroplets(pos.x, pos.y, 1, CANDY_LEMON, 110, 6.2, true);
                }
            }

            if (this._hopT >= 1) {
                const step = this._hopIdx;
                this._reachedDiscIdx = step;
                const pos = this._getLaunchCubeScreenPos();
                const multVal = DISC_MULTS[step];
                const stepCoins = multVal * 5;
                this._model.runCash += stepCoins;
                this._coinPopTimer = 0.28;

                // Ascending marimba-bell strike + squash-bounce + shock ring + +coin sparks on EVERY pad!
                this._sfx.playDiscHit(step);

                if (isFinalHop) {
                    this._launchTouchedDown = true;
                    this._launchHoldTimer = 0.62;
                    this._sfx.duckBgm(0.5, 0.36);
                    if (c) {
                        c.sx = 1.48;
                        c.vsx = -6.8;
                        c.flashT = 1.0;
                        c.bankDeg = 0;
                    }
                    this._hitstopTimer = Math.max(this._hitstopTimer, 0.055);
                    this._camZoomPunch = 0.115;
                    this._triggerShake(0, 22);
                    this._spawnShockRing(pos.x, pos.y, 170, CANDY_LEMON, 7, 0.48);
                    this._spawnShockRing(pos.x, pos.y, 118, CANDY_PINK, 5, 0.36);
                    this._spawnDroplets(pos.x, pos.y - 10, 26, CANDY_LEMON, 310, 9.5, true);
                    this._spawnConfetti(pos.x, pos.y - 30, 56, 360, 440);
                    this._pushFloat(pos.x, Math.max(210, pos.y - 96), `×${this._targetMult}! +${stepCoins}`, CANDY_LEMON, 44, 1.15);
                } else {
                    if (c) {
                        c.sx = 1.38;
                        c.vsx = -5.6;
                        c.flashT = 0.65;
                        c.bankDeg = 0;
                    }
                    this._camZoomPunch = 0.045;
                    this._triggerShake(0, 8);
                    this._spawnShockRing(pos.x, pos.y, 108, CANDY_MINT, 4.8, 0.32);
                    this._spawnDroplets(pos.x, pos.y - 8, 12, CANDY_LEMON, 220, 7.2, false);
                    this._pushFloat(pos.x + (step % 2 === 0 ? -82 : 82), Math.max(210, pos.y - 68), `×${multVal} +${stepCoins}`, CANDY_LEMON, 26, 0.72);
                    this._hopIdx++;
                    this._hopT = 0;
                }
            }
        } else {
            if (c) {
                const springF = (1 - c.sx) * 175 - c.vsx * 11;
                c.vsx += springF * dt;
                c.sx = clamp(c.sx + c.vsx * dt, 0.72, 1.48);
                if (c.flashT > 0) c.flashT = Math.max(0, c.flashT - dt * 4);
            }
            this._launchHoldTimer -= dt;
            if (this._launchHoldTimer <= 0) {
                this._phase = 'win';
                this._modalPopT = 0;
                const finalVal = this._cubes[0]?.value ?? 2;
                this._lastPayout = this._model.settleStageWin(finalVal, this._targetMult);
                this._coinPopTimer = 0.45;
                this._sfx.playWin();
                this._spawnConfetti(W * 0.5, 340, 48, 350, 320);
            }
        }
    }

    private _updateVfxPools(dt: number): void {
        for (let i = 0; i < this._droplets.length; i++) {
            const d = this._droplets[i];
            if (!d.active) continue;
            d.life -= dt;
            if (d.life <= 0) {
                d.active = false;
                continue;
            }
            d.vy += d.gravity * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
        }
        for (let i = 0; i < this._shockRings.length; i++) {
            const r = this._shockRings[i];
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) {
                r.active = false;
                continue;
            }
            const t = 1 - r.life / r.maxLife;
            r.r = 10 + (r.maxR - 10) * easeOutCubic(t);
        }
        for (let i = 0; i < this._crownRings.length; i++) {
            const cr = this._crownRings[i];
            if (!cr.active) continue;
            cr.life -= dt;
            if (cr.life <= 0) {
                cr.active = false;
                continue;
            }
            const t = 1 - cr.life / cr.maxLife;
            cr.r = 22 + (cr.maxR - 22) * easeOutCubic(t);
            cr.rot += (cr.isLegend ? 1.85 : 1.35) * dt;
        }
        for (let i = 0; i < this._sliceFlashes.length; i++) {
            const s = this._sliceFlashes[i];
            if (!s.active) continue;
            s.life -= dt;
            if (s.life <= 0) s.active = false;
        }
        for (let i = 0; i < this._confetti.length; i++) {
            const p = this._confetti[i];
            if (!p.active) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
                continue;
            }
            p.vy += 460 * dt;
            p.vx *= Math.pow(0.42, dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.vRot * dt;
            p.flip += p.vFlip * dt;
        }
        for (let i = 0; i < this._melonChips.length; i++) {
            const m = this._melonChips[i];
            if (!m.active) continue;
            m.life -= dt;
            if (m.life <= 0) {
                m.active = false;
                continue;
            }
            m.x += m.vx * dt;
            m.y += m.vy * dt;
            m.vy += 320 * dt;
            m.rot += 6.5 * dt;
        }
    }

    // ==================== 2.5D Projection & Zero-GC Geometry Pool ====================

    private _allocPoly(len: number): number[] {
        const idx = this._polyPoolCursor++;
        let arr = this._polyPool[idx];
        if (!arr) {
            arr = new Array<number>(len);
            this._polyPool[idx] = arr;
        } else if (arr.length !== len) {
            arr.length = len;
        }
        return arr;
    }

    private _quadPts(
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        x3: number,
        y3: number
    ): number[] {
        const pts = this._allocPoly(8);
        pts[0] = x0;
        pts[1] = y0;
        pts[2] = x1;
        pts[3] = y1;
        pts[4] = x2;
        pts[5] = y2;
        pts[6] = x3;
        pts[7] = y3;
        return pts;
    }

    /** Supports negative dz smoothly down to the bottom of screen using reusable out-object (zero per-call allocation!). */
    private _project(dz: number, out: ProjResult = this._projScratchA): ProjResult {
        const vd = this._camViewDist;
        let depth: number;
        if (dz >= 0) {
            const t = Math.min(1, dz / vd);
            depth = Math.pow(1 - t, 1.55);
        } else {
            depth = 1 - (dz / vd) * 1.55;
        }
        out.y = this._camHorizonY + (this._camPlayerY - this._camHorizonY) * depth;
        out.halfW = TRACK_HALF_W_TOP + (TRACK_HALF_W_BOTTOM - TRACK_HALF_W_TOP) * depth;
        out.scale = Math.max(0.28, 0.34 + 0.66 * depth);
        // Subtle parallax shift from lateral camera lag
        out.centerX = W * 0.5 - this._camX * 68 * (0.25 + 0.75 * Math.min(1.25, depth));
        return out;
    }

    private _laneToScreenX(laneX: number, dz: number): number {
        const p = this._project(dz, this._projScratchLane);
        return p.centerX + laneX * p.halfW;
    }

    private _getIslandScreenPos(k: number): { x: number; y: number; s: number } {
        const finishDz = this._trackLen - this._z;
        const approach = this._phase === 'launch' || this._phase === 'win' ? 1 : clamp(1 - finishDz / this._camViewDist, 0, 1);
        const arcLift =
            this._phase === 'win'
                ? 1
                : this._phase === 'launch'
                ? easeOutCubic(clamp(this._launchZ * 1.45 + 0.15, 0, 1))
                : 0;
        // Keeps all 7 staircase pads cleanly framed in [355, 739] during launch/win (ZERO top clipping!)
        const baseTop = 190 + arcLift * 165;
        const stepY = 38 + arcLift * 26;
        const y = baseTop + (DISC_MULTS.length - 1 - k) * stepY + (1 - approach) * 34;
        const s = (0.50 + (DISC_MULTS.length - 1 - k) * 0.082) * (1 + arcLift * 0.18);
        const x = W * 0.5 - this._camX * 22;
        return { x, y, s };
    }

    private _getLaunchCubeScreenPos(): { x: number; y: number; sz: number } {
        const curIdx = clamp(this._hopIdx, 0, DISC_MULTS.length - 1);
        const targetIsl = this._getIslandScreenPos(curIdx);
        const baseSz = this._playerCubeSize(this._cubes[0]?.value ?? 8, false);

        if (this._phase === 'win' || this._launchTouchedDown) {
            const landIsl = this._getIslandScreenPos(this._landedDiscIdx);
            return {
                x: landIsl.x,
                y: clamp(landIsl.y - 10, 250, 920),
                sz: clamp(baseSz * (0.76 + landIsl.s * 0.22), 76, 108),
            };
        }

        const startX = curIdx === 0 ? W * 0.5 : this._getIslandScreenPos(curIdx - 1).x;
        const startY = curIdx === 0 ? BASE_PLAYER_Y : this._getIslandScreenPos(curIdx - 1).y - 10;
        const endX = targetIsl.x;
        const endY = targetIsl.y - 10;
        const t = this._hopT;
        const isFinalHop = curIdx >= this._landedDiscIdx;
        const arcH = curIdx === 0 ? 145 : isFinalHop ? 132 : 102;
        const x = startX + (endX - startX) * t;
        const rawY = startY + (endY - startY) * t - Math.sin(t * Math.PI) * arcH;
        // Strictly bounded inside safe vertical range [250, 920] for zero top-of-screen clipping!
        const y = clamp(rawY, 250, 920);
        const sz = clamp(baseSz * (0.78 + targetIsl.s * 0.20) + Math.sin(t * Math.PI) * 7, 74, 112);
        return { x, y, sz };
    }

    // ==================== Render Pipeline ====================

    private _render(dt: number): void {
        const wg = this._worldLayer.graphics;
        const hg = this._hudLayer.graphics;
        wg.clear();
        hg.clear();
        this._polyPoolCursor = 0;

        this._drawSkyAndBackdrop(wg);
        this._drawMultiplierIslands(wg);
        this._drawRunway3D(wg);
        this._drawFinishArchAndRamp(wg);
        this._drawTrackObjects(wg);
        this._drawJellyRibbonsAndTether(wg);
        this._drawMelonChips(wg);
        this._drawPlayerCubes(wg);
        this._drawCustomVfx(wg);

        // HUD Layer (100% immune to world camera shake/tilt!)
        this._drawCliffDangerEdge(hg);
        this._drawFeverEdgeGlow(hg);
        this._drawHud(hg);
        if (this._shopOpen) this._drawShop(hg);
        else if (this._phase === 'win') this._drawWinOverlay(hg);
        else if (this._phase === 'fail') this._drawFailOverlay(hg);
        this._updateAndDrawToasts(hg, dt);
        this._uiState.drawRipples(hg);
    }

    private _drawSkyAndBackdrop(g: Laya.Graphics): void {
        // 4 Rotating Candy Sky Biomes (Tropical Cyan / Sunset Sorbet / Mint Glacier / Neon Night Soda)!
        const biome = this._model.getBiomeForLevel();
        const hz = this._camHorizonY;
        g.drawRect(-120, -120, W + 240, Math.max(150, hz * 0.45 + 120), biome.skyTop);
        g.drawRect(-120, hz * 0.45, W + 240, Math.max(40, hz * 0.35), biome.skyMid);
        g.drawRect(-120, hz * 0.80, W + 240, Math.max(40, hz * 0.25), biome.skyLow);
        // Sunlit warm candy horizon mist band
        g.drawRect(-120, hz - 14, W + 240, 48, biome.horizonMist);
        // Pastel sea/sky below horizon
        g.drawRect(-120, hz + 34, W + 240, 260, biome.seaTop);
        g.drawRect(-120, hz + 294, W + 240, H - hz + 200, biome.seaBot);

        // Crisp warm sun/moon disk (ZERO concentric halo rings!)
        const sunX = W - 108 - this._camX * 14;
        const sunY = Math.min(126, hz - 78);
        g.drawCircle(sunX, sunY, 31, biome.sunColor);
        VfxDraw.withAlpha(g, 0.55, () => g.drawCircle(sunX - 7, sunY - 7, 13, '#FFFDF7'));

        // Parallax fluffy marshmallow clouds
        for (let i = 0; i < this._clouds.length; i++) {
            const cl = this._clouds[i];
            const cx = cl.x - this._camX * 26 * cl.scale;
            const cy = cl.y + (hz - BASE_HORIZON_Y) * 0.42;
            const s = cl.scale;
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawCircle(cx - 28 * s, cy + 6 * s, 22 * s, '#FFFFFF');
                g.drawCircle(cx, cy - 8 * s, 30 * s, '#FFFFFF');
                g.drawCircle(cx + 30 * s, cy + 4 * s, 23 * s, '#FFFFFF');
                g.drawPath(cx - 42 * s, cy + 6 * s, roundRectPath(84 * s, 22 * s, 11 * s), { fillStyle: '#FFFFFF' });
            });
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawPath(cx - 38 * s, cy + 19 * s, roundRectPath(76 * s, 9 * s, 4.5 * s), { fillStyle: '#BAE6FD' });
            });
        }

        // Smooth rolling pastel candy hills along the horizon (ZERO concentric donut rings, pooled poly buffer!)
        const camShift = this._camX * 34;
        const hillBaseY = hz + 28;
        const steps = 20;
        const hillLen = (steps + 3) * 2;
        const backHill = this._allocPoly(hillLen);
        backHill[0] = -120;
        backHill[1] = hillBaseY;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const hx = -120 + t * (W + 240);
            const wave =
                Math.sin(t * Math.PI * 2.6 + camShift * 0.008) * 20 +
                Math.cos(t * Math.PI * 5.0 + 0.7) * 9;
            const idx = (i + 1) * 2;
            backHill[idx] = hx;
            backHill[idx + 1] = hz - 6 - Math.max(-6, wave);
        }
        backHill[hillLen - 2] = W + 120;
        backHill[hillLen - 1] = hillBaseY;
        VfxDraw.withAlpha(g, 0.78, () => g.drawPoly(0, 0, backHill, biome.backHill));

        const frontHill = this._allocPoly(hillLen);
        frontHill[0] = -120;
        frontHill[1] = hillBaseY;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const hx = -120 + t * (W + 240);
            const wave =
                Math.sin(t * Math.PI * 3.4 + 1.4 + camShift * 0.014) * 15 +
                Math.cos(t * Math.PI * 6.2 - 0.5) * 6;
            const idx = (i + 1) * 2;
            frontHill[idx] = hx;
            frontHill[idx + 1] = hz + 5 - Math.max(-5, wave);
        }
        frontHill[hillLen - 2] = W + 120;
        frontHill[hillLen - 1] = hillBaseY;
        VfxDraw.withAlpha(g, 0.82, () => g.drawPoly(0, 0, frontHill, biome.frontHill));

        // Soft sunlit mist horizon blend
        VfxDraw.withAlpha(g, 0.52, () => {
            g.drawRect(-120, hz + 10, W + 240, 22, '#FFFDF7');
        });

        // Dynamic speedlines along edges (rainbow-gold during Sugar Fever or Turbo Boost!)
        const isTurbo = this._turboTimer > 0;
        const activeFast = this._isFever || isTurbo || this._streak >= 3;
        const lineCount = this._isFever || isTurbo ? 14 : activeFast ? 10 : 5;
        VfxDraw.withAlpha(g, this._isFever || isTurbo ? 0.65 : activeFast ? 0.45 : 0.24, () => {
            for (let i = 0; i < lineCount; i++) {
                const isLeft = i < lineCount / 2;
                const slot = isLeft ? i : i - Math.floor(lineCount / 2);
                const lx = isLeft ? 18 + slot * 20 : W - 18 - slot * 20;
                const ly = ((this._time * (this._isFever || isTurbo ? 1280 : activeFast ? 960 : 540) + i * 173) % (H + 140)) - 70;
                const col = this._isFever || isTurbo ? RAINBOW_COLS[i % RAINBOW_COLS.length] : activeFast ? CANDY_LEMON : '#FFFFFF';
                g.drawLine(lx, ly, lx, ly + (this._isFever || isTurbo ? 104 : activeFast ? 78 : 42), col, this._isFever || isTurbo ? 4.5 : 3);
            }
        });
    }

    private _drawMultiplierIslands(g: Laya.Graphics): void {
        if (this._model.endlessMode) return;
        const finishDz = this._trackLen - this._z;
        if (finishDz > this._camViewDist + 340 && this._phase !== 'launch' && this._phase !== 'win') return;

        for (let k = DISC_MULTS.length - 1; k >= 0; k--) {
            const isl = this._getIslandScreenPos(k);
            const rx = 114 * isl.s;
            const ry = 32 * isl.s;
            const thick = 20 * isl.s;
            const stepped = (this._phase === 'launch' || this._phase === 'win') && k <= this._reachedDiscIdx;
            const isFinalPad =
                (this._phase === 'win' || (this._phase === 'launch' && this._launchTouchedDown)) &&
                k === this._landedDiscIdx;
            const topCol = isFinalPad
                ? CANDY_LEMON
                : stepped
                ? '#A7F3D0'
                : k >= 5
                ? '#FDE68A'
                : k >= 3
                ? '#FBCFE8'
                : '#FFFDF7';
            const sideCol = isFinalPad
                ? CANDY_ORANGE
                : stepped
                ? CANDY_MINT
                : k >= 5
                ? '#F59E0B'
                : k >= 3
                ? '#EC4899'
                : '#38BDF8';
            const rimCol = isFinalPad ? CANDY_PINK : stepped ? '#0F766E' : OUTLINE;

            // Soft cloud shadow underneath floating island
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawPoly(0, 0, this._ellipsePts(isl.x, isl.y + thick + 12 * isl.s, rx * 0.88, ry * 0.78, 16), '#0C4A6E');
            });

            // 3D Candy platform lower cylinder lip
            g.drawPoly(0, 0, this._ellipsePts(isl.x, isl.y + thick, rx, ry, 20), sideCol, rimCol, Math.max(2, 3.5 * isl.s));
            g.drawRect(isl.x - rx, isl.y, rx * 2, thick, sideCol);

            // Top face of multiplier island
            g.drawPoly(0, 0, this._ellipsePts(isl.x, isl.y, rx, ry, 20), topCol, rimCol, Math.max(2.2, 4.2 * isl.s));
            // Inner glossy ring
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawPoly(0, 0, this._ellipsePts(isl.x, isl.y - 2 * isl.s, rx * 0.78, ry * 0.7, 16), undefined, '#FFFFFF', Math.max(1.5, 2.5 * isl.s));
            });

            const islFz = bucketFontSize(28 * isl.s);
            VfxDraw.drawText(
                g,
                `×${DISC_MULTS[k]}`,
                isl.x,
                isl.y - 13 * isl.s,
                FONT_BUCKETS[islFz],
                isFinalPad ? CANDY_PINK : stepped ? '#065F46' : OUTLINE,
                '#FFFFFF',
                2.5,
                'center'
            );
        }
    }

    private _ellipsePts(cx: number, cy: number, rx: number, ry: number, segs: number): number[] {
        const lut = getUnitCircleLut(segs);
        const pts = this._allocPoly(segs * 2);
        for (let i = 0; i < segs; i++) {
            const k = i * 2;
            pts[k] = cx + lut[k] * rx;
            pts[k + 1] = cy + lut[k + 1] * ry;
        }
        return pts;
    }

    private _drawRunway3D(g: Laya.Graphics): void {
        const farSlices = 22;
        const nearSlices = 8; // Extends smoothly past PLAYER_SCREEN_Y all the way below H (fixes 910..1280 drop-off!)
        const sliceDz = this._camViewDist / farSlices;
        const finishZ = this._model.endlessMode ? 99999999 : this._trackLen;
        const biome = this._model.getBiomeForLevel();
        const theme = BIOME_TRACK_THEMES[biome.id] ?? BIOME_TRACK_THEMES.tropical_cyan;

        for (let i = farSlices - 1; i >= -nearSlices; i--) {
            const zN = i * sliceDz;
            const zF = (i + 1) * sliceDz;
            const worldZN = this._z + zN;
            if (worldZN > finishZ + 20) continue;

            const seg = this._segmentAt(worldZN);
            const lay: TrackLayout = seg ? seg.layout : 'full';
            const pN = this._project(zN, this._projScratchA);
            const pF = this._project(zF, this._projScratchB);
            if (pF.y > H + 120) continue;

            const wallN = 26 * pN.scale;
            const wallF = 26 * pF.scale;
            const curbStripe = Math.floor((worldZN + 10000) / 95) % 2 === 0;

            if (lay === 'full') {
                const xFL = pF.centerX - pF.halfW;
                const xFR = pF.centerX + pF.halfW;
                const xNL = pN.centerX - pN.halfW;
                const xNR = pN.centerX + pN.halfW;

                // 3D Extruded under-slab thickness tinted per active JELLY_BIOMES theme (pooled zero-GC quads!)
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFR, pF.y, xFR, pF.y + wallF, xFL, pF.y + wallF), theme.slabTop);
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF), theme.slabL);
                g.drawPoly(0, 0, this._quadPts(xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF), theme.slabR);

                // Glossy biome-tinted top deck surface
                const deckCol = this._isFever ? (curbStripe ? '#FFF5F8' : '#FEFCE8') : theme.deck;
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2), deckCol);

                // Painted alternating candy curbs per active biome (rainbow during Fever or Turbo!)
                const curbCol =
                    this._isFever || this._turboTimer > 0
                        ? RAINBOW_COLS[Math.abs(Math.floor(worldZN / 95)) % RAINBOW_COLS.length]
                        : curbStripe
                        ? theme.curb
                        : '#FFFFFF';
                const cWF = pF.halfW * 0.085;
                const cWN = pN.halfW * 0.085;
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFL + cWF, pF.y, xNL + cWN, pN.y + 1, xNL, pN.y + 1), curbCol);
                g.drawPoly(0, 0, this._quadPts(xFR - cWF, pF.y, xFR, pF.y, xNR, pN.y + 1, xNR - cWN, pN.y + 1), curbCol);

                // Crisp candy outline rails
                g.drawLine(xFL, pF.y, xNL, pN.y, theme.rail, Math.max(1.5, 2.5 * pN.scale));
                g.drawLine(xFR, pF.y, xNR, pN.y, theme.rail, Math.max(1.5, 2.5 * pN.scale));

                // Scrolling perspective lane dashes tinted per biome
                if (curbStripe) {
                    const dwF = pF.halfW * 0.032;
                    const dwN = pN.halfW * 0.032;
                    VfxDraw.withAlpha(g, 0.58, () => {
                        g.drawPoly(
                            0,
                            0,
                            this._quadPts(
                                pF.centerX - dwF,
                                pF.y,
                                pF.centerX + dwF,
                                pF.y,
                                pN.centerX + dwN,
                                pN.y + 1,
                                pN.centerX - dwN,
                                pN.y + 1
                            ),
                            this._isFever || this._turboTimer > 0 ? CANDY_LEMON : theme.dash
                        );
                    });
                }
            } else if (lay === 'narrow') {
                const nF = pF.halfW * 0.41;
                const nN = pN.halfW * 0.41;
                const xFL = pF.centerX - nF;
                const xFR = pF.centerX + nF;
                const xNL = pN.centerX - nN;
                const xNR = pN.centerX + nN;

                // 3D Extruded mint-jade bridge walls
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF), '#0D9488');
                g.drawPoly(0, 0, this._quadPts(xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF), '#0F766E');
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2), '#ECFDF5');

                // Mint-cream candy edge curbs
                const cCol = curbStripe ? CANDY_MINT : '#FFFFFF';
                const cWF = nF * 0.16;
                const cWN = nN * 0.16;
                g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFL + cWF, pF.y, xNL + cWN, pN.y + 1, xNL, pN.y + 1), cCol);
                g.drawPoly(0, 0, this._quadPts(xFR - cWF, pF.y, xFR, pF.y, xNR, pN.y + 1, xNR - cWN, pN.y + 1), cCol);
            } else {
                // Twin Split Rails + optional value-2 safety bridge plank!
                for (let sIdx = 0; sIdx < 2; sIdx++) {
                    const side = sIdx === 0 ? -1 : 1;
                    const iF = side * pF.halfW * 0.24;
                    const oF = side * pF.halfW * 0.96;
                    const iN = side * pN.halfW * 0.24;
                    const oN = side * pN.halfW * 0.96;
                    const xFL = pF.centerX + Math.min(iF, oF);
                    const xFR = pF.centerX + Math.max(iF, oF);
                    const xNL = pN.centerX + Math.min(iN, oN);
                    const xNR = pN.centerX + Math.max(iN, oN);

                    // 3D Extruded strawberry-coral rail walls
                    g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF), '#E11D48');
                    g.drawPoly(0, 0, this._quadPts(xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF), '#BE123C');
                    g.drawPoly(0, 0, this._quadPts(xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2), '#FFF1F2');

                    // Tangerine/white candy inner danger curb
                    const innerEdgeF = pF.centerX + iF;
                    const innerEdgeN = pN.centerX + iN;
                    const cCol = curbStripe ? CANDY_ORANGE : '#FFFFFF';
                    g.drawLine(innerEdgeF, pF.y, innerEdgeN, pN.y, cCol, Math.max(2, 5 * pN.scale));
                }

                // Safety candy plank if player reached split_rails stuck at value 2!
                if (seg && seg.hasBridgePlank) {
                    const bF = pF.halfW * 0.26;
                    const bN = pN.halfW * 0.26;
                    g.drawPoly(
                        0,
                        0,
                        this._quadPts(
                            pF.centerX - bF,
                            pF.y,
                            pF.centerX + bF,
                            pF.y,
                            pN.centerX + bN,
                            pN.y + 1,
                            pN.centerX - bN,
                            pN.y + 1
                        ),
                        curbStripe ? '#6EE7B7' : '#A7F3D0',
                        '#0D9488',
                        Math.max(1.5, 2 * pN.scale)
                    );
                }
            }
        }

        // Crisp Painted Perspective Road Chevrons ahead of Split Rails (diverging) & Narrow Bridge (converging) — ZERO overlapping floor text!
        for (let i = 0; i < this._segments.length; i++) {
            const seg = this._segments[i];
            for (let c = 0; c < 2; c++) {
                const chevDz = seg.zStart - 120 - c * 115 - this._z;
                if (chevDz <= -40 || chevDz >= this._camViewDist - 40) continue;
                const p = this._project(chevDz, this._projScratchA);
                const pulse = 0.65 + 0.35 * Math.sin(this._time * 12 - c * 1.4);
                const s = p.scale;
                VfxDraw.withAlpha(g, pulse, () => {
                    const isSplitRails = seg.layout === 'split_rails';
                    const col = isSplitRails ? CANDY_PINK : CANDY_MINT;
                    const baseOff = p.halfW * (isSplitRails ? 0.22 : 0.56);
                    const tipOff = p.halfW * (isSplitRails ? 0.54 : 0.20);
                    const h = 14 * s;
                    const lTri = this._allocPoly(6);
                    lTri[0] = p.centerX - baseOff; lTri[1] = p.y - h;
                    lTri[2] = p.centerX - tipOff; lTri[3] = p.y;
                    lTri[4] = p.centerX - baseOff; lTri[5] = p.y + h;
                    const rTri = this._allocPoly(6);
                    rTri[0] = p.centerX + baseOff; rTri[1] = p.y - h;
                    rTri[2] = p.centerX + tipOff; rTri[3] = p.y;
                    rTri[4] = p.centerX + baseOff; rTri[5] = p.y + h;
                    g.drawPoly(0, 0, lTri, col, '#FFFFFF', 2 * s);
                    g.drawPoly(0, 0, rTri, col, '#FFFFFF', 2 * s);
                });
            }
        }
    }

    /** Physical checkered finish arch + inclined rainbow launch ramp at _trackLen! */
    private _drawFinishArchAndRamp(g: Laya.Graphics): void {
        if (this._model.endlessMode) return;
        const finishDz = this._trackLen - this._z;
        if (finishDz < -260 || finishDz > this._camViewDist) return;

        // Inclined Rainbow Launch Ramp right at finish line!
        const rampSteps = 6;
        const rampLen = 220;
        for (let r = rampSteps - 1; r >= 0; r--) {
            const rDzN = finishDz - 110 + (r / rampSteps) * rampLen;
            const rDzF = finishDz - 110 + ((r + 1) / rampSteps) * rampLen;
            if (rDzF < -120 || rDzN > this._camViewDist) continue;
            const pN = this._project(rDzN, this._projScratchA);
            const pF = this._project(rDzF, this._projScratchB);
            const liftN = (r / rampSteps) * 95 * pN.scale;
            const liftF = ((r + 1) / rampSteps) * 95 * pF.scale;
            const col = RAINBOW_COLS[r % RAINBOW_COLS.length];
            g.drawPoly(
                0,
                0,
                this._quadPts(
                    pF.centerX - pF.halfW * 0.92,
                    pF.y - liftF,
                    pF.centerX + pF.halfW * 0.92,
                    pF.y - liftF,
                    pN.centerX + pN.halfW * 0.92,
                    pN.y - liftN + 1,
                    pN.centerX - pN.halfW * 0.92,
                    pN.y - liftN + 1
                ),
                col,
                '#FFFFFF',
                1.5
            );
        }

        // Physical Checkered Finish Arch straddling the runway right before the ramp!
        if (finishDz - 120 > -80 && finishDz - 120 < this._camViewDist) {
            const p = this._project(finishDz - 120);
            const s = p.scale;
            const pillarW = 24 * s;
            const archH = 195 * s;
            const leftX = p.centerX - p.halfW - pillarW * 0.35;
            const rightX = p.centerX + p.halfW - pillarW * 0.65;

            // Striped candy arch pillars
            g.drawPath(leftX, p.y - archH, roundRectPath(pillarW, archH + 8 * s, 8 * s), { fillStyle: '#FFFFFF' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.5, 3 * s) });
            g.drawPath(rightX, p.y - archH, roundRectPath(pillarW, archH + 8 * s, 8 * s), { fillStyle: '#FFFFFF' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.5, 3 * s) });
            for (let st = 0; st < 5; st++) {
                const sy = p.y - archH + 14 * s + st * 36 * s;
                g.drawRect(leftX + 2, sy, pillarW - 4, 14 * s, st % 2 === 0 ? CANDY_PINK : CANDY_LEMON);
                g.drawRect(rightX + 2, sy, pillarW - 4, 14 * s, st % 2 === 0 ? CANDY_PINK : CANDY_LEMON);
            }

            // Overhead Checkered Banner
            const banX = leftX - 4 * s;
            const banY = p.y - archH - 22 * s;
            const banW = rightX + pillarW - leftX + 8 * s;
            const banH = 44 * s;
            g.drawPath(banX, banY, roundRectPath(banW, banH, 12 * s), { fillStyle: '#FFFDF7' }, { strokeStyle: OUTLINE, lineWidth: Math.max(2, 3.5 * s) });
            const cols = 10;
            const cellW = (banW - 8 * s) / cols;
            const cellH = (banH - 8 * s) * 0.5;
            for (let row = 0; row < 2; row++) {
                for (let col = 0; col < cols; col++) {
                    if ((row + col) % 2 === 0) {
                        g.drawRect(banX + 4 * s + col * cellW, banY + 4 * s + row * cellH, cellW, cellH, OUTLINE);
                    }
                }
            }
        }
    }

    private _drawTrackObjects(g: Laya.Graphics): void {
        const vis = this._visibleScratch;
        vis.length = 0;
        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            const dz = o.z - this._z;
            if (!o.hit && dz >= -30 && dz <= this._camViewDist) {
                vis.push(o);
            }
        }
        vis.sort((a, b) => b.z - a.z);

        const alive = this._fillAliveScratch();

        for (let i = 0; i < vis.length; i++) {
            const o = vis[i];
            const dz = o.z - this._z;
            const proj = this._project(dz);
            const sx = proj.centerX + o.laneX * proj.halfW;
            const sy = proj.y;
            const s = proj.scale;

            if (o.kind === 'cube') {
                // Determine semantic relation to player cubes: matching / pushable / blocker
                let relation: 'match' | 'small' | 'big' = 'small';
                let matched = false;
                let anyGreater = false;
                for (let k = 0; k < alive.length; k++) {
                    if (alive[k].value === o.value) matched = true;
                    else if (alive[k].value > o.value) anyGreater = true;
                }
                if (matched) relation = 'match';
                else if (anyGreater) relation = 'small';
                else relation = 'big';

                // Sugar Fever radiant magnetic tether arc to nearest matching hero cube!
                if (o.magnetPulled && alive.length > 0) {
                    let pc = alive[0];
                    let bestD = 99;
                    for (let k = 0; k < alive.length; k++) {
                        if (alive[k].value === o.value) {
                            const d = Math.abs(alive[k].laneX - o.laneX);
                            if (d < bestD) {
                                bestD = d;
                                pc = alive[k];
                            }
                        }
                    }
                    const px = this._laneToScreenX(pc.laneX, 0);
                    const py = this._camPlayerY - pc.yLift - 40;
                    const magCol = RAINBOW_COLS[Math.floor(this._time * 14 + o.id) % RAINBOW_COLS.length];
                    VfxDraw.withAlpha(g, 0.62, () => {
                        g.drawLine(sx, sy - 42 * s, px, py, magCol, Math.max(2.5, 4.5 * s));
                        g.drawLine(sx, sy - 42 * s, px, py, '#FFFFFF', Math.max(1.2, 2 * s));
                    });
                }

                const trackSz = (78 + clamp(Math.log2(Math.max(2, o.value)) - 1, 0, 10) * 2.4) * s;
                this._drawTrackCube(g, sx, sy, trackSz, o.value, o.laneX, relation, s, o.sx, o.flashT);
            } else if (o.kind === 'gate') {
                this._drawChoiceGate(g, sx, sy, o.width * proj.halfW * 1.02, o, s);
            } else if (o.kind === 'cash') {
                this._drawStarCoinGem(g, sx, sy, 46 * s, o.id);
            } else if (o.kind === 'wildcard') {
                const rad = 42 * s;
                const pulse = 1 + Math.sin(this._time * 8 + o.id) * 0.08;
                const rw = rad * 1.9 * pulse;
                g.drawPath(sx - rw * 0.5, sy - rw * 0.95, roundRectPath(rw, rw * 0.92, 14 * s), { fillStyle: '#A855F7' }, { strokeStyle: '#FEF08A', lineWidth: Math.max(2, 4 * s) });
                VfxDraw.withAlpha(g, 0.5, () => {
                    g.drawPath(sx - rw * 0.4, sy - rw * 0.84, roundRectPath(rw * 0.8, rw * 0.32, 8 * s), { fillStyle: '#38BDF8' });
                });
                VfxDraw.drawText(g, '×2', sx, sy - rw * 0.62, `bold ${Math.max(12, Math.round(28 * s))}px PingFang SC`, '#FEF08A', OUTLINE, Math.max(1.5, 3 * s), 'center');
            } else if (o.kind === 'shield') {
                const rad = 36 * s;
                const bob = Math.sin(this._time * 6 + o.id) * 6 * s;
                VfxDraw.withAlpha(g, 0.38, () => g.drawCircle(sx, sy - rad - bob, rad * 1.15, '#38BDF8'));
                g.drawCircle(sx, sy - rad - bob, rad, '#BAE6FD', '#0284C7', Math.max(2, 3.5 * s));
                UiIcons.drawShield(g, sx, sy - rad - bob, rad * 0.56, '#FFFFFF', '#0284C7');
            } else if (o.kind === 'boost') {
                this._drawTurboBoostStrip(g, sx, sy, o.width * proj.halfW * 1.05, s, o.id);
            } else if (o.kind === 'boss_wall') {
                this._drawBossWall(g, proj.centerX, proj.halfW, sy, o, s);
            } else if (o.kind === 'ring') {
                this._drawJumpHoop(g, sx, sy, s);
            } else if (o.kind === 'wedge') {
                this._drawRazorWedge(g, sx, sy, s, o.id);
            } else if (o.kind === 'barrier') {
                this._drawCandyBarrier(g, sx, sy, o.width * proj.halfW * 1.12, s);
            } else if (o.kind === 'roller') {
                this._drawSpinningRoller(g, proj.centerX, proj.halfW, sx, sy, o, s);
            } else if (o.kind === 'saw') {
                this._drawSpinningSaw(g, proj.centerX, proj.halfW, sx, sy, o, s);
            }
        }
    }

    /** Glowing Turbo Boost Strip embedded flush on runway with animated neon speed chevrons! */
    private _drawTurboBoostStrip(g: Laya.Graphics, sx: number, sy: number, bw: number, s: number, seed: number): void {
        const bh = 68 * s;
        const bx = sx - bw * 0.5;
        const by = sy - bh * 0.5;
        const glowCol = RAINBOW_COLS[Math.floor(this._time * 8 + seed) % RAINBOW_COLS.length];
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawPath(bx - 5 * s, by - 4 * s, roundRectPath(bw + 10 * s, bh + 8 * s, 14 * s), { fillStyle: glowCol });
        });
        g.drawPath(bx, by, roundRectPath(bw, bh, 12 * s), { fillStyle: '#0EA5E9' }, { strokeStyle: '#FEF08A', lineWidth: Math.max(1.8, 3 * s) });
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawPath(bx + 5 * s, by + 4 * s, roundRectPath(Math.max(4, bw - 10 * s), bh * 0.35, 6 * s), { fillStyle: '#FFFFFF' });
        });
        // 3 animated scrolling upward chevrons (>>>)
        for (let k = 0; k < 3; k++) {
            const prog = (this._time * 2.8 + k * 0.33) % 1;
            const cy = by + bh - 8 * s - prog * (bh - 16 * s);
            const alpha = Math.sin(prog * Math.PI);
            const cw = bw * 0.3;
            const ch = 9 * s;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawLines(0, 0, [sx - cw, cy + ch, sx, cy - ch, sx + cw, cy + ch], '#FFFFFF', Math.max(2.2, 4.8 * s));
                g.drawLines(0, 0, [sx - cw, cy + ch, sx, cy - ch, sx + cw, cy + ch], CANDY_LEMON, Math.max(1.4, 2.6 * s));
            });
        }
    }

    /** Physical translucent numbered Candy-Glass Boss Wall (128..2048) spanning the climax gauntlet strip! */
    private _drawBossWall(g: Laya.Graphics, centerX: number, halfW: number, sy: number, o: TrackObject, s: number): void {
        const gw = halfW * 1.9;
        const gh = 132 * s;
        const gx = centerX - gw * 0.5;
        const gy = sy - gh;
        const pal = getTierColors(o.value);
        const aliveNow = this._fillAliveScratch();
        const heroVal =
            aliveNow.length >= 2
                ? JellyRunModel.combineSplitValues(aliveNow[0].value, aliveNow[1].value)
                : aliveNow[0]?.value ?? 2;
        const canBreak = heroVal >= o.value;
        const cracked = o.closeCalled;
        const postW = Math.max(5, 13 * s);

        VfxDraw.withAlpha(g, cracked ? 0.58 : 0.96, () => {
            // Soft base contact shadow
            VfxDraw.withAlpha(g, 0.25, () => {
                g.drawPoly(0, 0, this._ellipsePts(centerX, sy + 7 * s, gw * 0.52, 12 * s, 14), OUTLINE);
            });

            // Translucent frosted candy-glass slab tinted by tier color
            VfxDraw.withAlpha(g, 0.62, () => {
                g.drawPath(gx + postW * 0.5, gy + 18 * s, roundRectPath(Math.max(12, gw - postW), gh - 18 * s, 12 * s), {
                    fillStyle: pal.front,
                });
            });
            // Luminous inner candy frost core
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawPath(gx + postW, gy + 24 * s, roundRectPath(Math.max(8, gw - postW * 2), gh - 30 * s, 9 * s), {
                    fillStyle: pal.top,
                });
            });

            // Diagonal specular candy-glass reflection bands
            VfxDraw.withAlpha(g, 0.42, () => {
                const px0 = gx + gw * 0.14;
                const px1 = gx + gw * 0.28;
                g.drawPoly(0, 0, this._quadPts(px0, gy + 22 * s, px1, gy + 22 * s, px1 - 24 * s, sy - 6 * s, px0 - 24 * s, sy - 6 * s), '#FFFFFF');
                const px2 = gx + gw * 0.66;
                g.drawPoly(0, 0, this._quadPts(px2, gy + 22 * s, px2 + 18 * s, gy + 22 * s, px2 - 6 * s, sy - 6 * s, px2 - 24 * s, sy - 6 * s), '#FFFFFF');
            });

            // Spiderweb crack decals (subtle tension cracks when breakable, dramatic fracture web if impacted!)
            if (canBreak || cracked) {
                const crackAlpha = cracked ? 0.9 : 0.42;
                const cx = centerX;
                const cy = gy + gh * 0.55;
                VfxDraw.withAlpha(g, crackAlpha, () => {
                    const rays = cracked ? 7 : 4;
                    for (let r = 0; r < rays; r++) {
                        const a = (r / rays) * Math.PI * 2 + 0.4;
                        const len = (cracked ? 66 : 36) * s;
                        const mx = cx + Math.cos(a) * len * 0.55;
                        const my = cy + Math.sin(a) * len * 0.48;
                        const ex = cx + Math.cos(a + 0.16) * len;
                        const ey = cy + Math.sin(a + 0.16) * len * 0.8;
                        g.drawLines(0, 0, [cx, cy, mx, my, ex, ey], '#FFFFFF', Math.max(1.4, 2.6 * s));
                    }
                });
            }

            // Reinforced side frame posts & glowing candy-gold header bar
            const rimCol = canBreak ? CANDY_LEMON : pal.side;
            g.drawPath(gx, gy + 12 * s, roundRectPath(postW, gh - 8 * s, 5 * s), { fillStyle: rimCol }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.8 * s) });
            g.drawPath(gx + gw - postW, gy + 12 * s, roundRectPath(postW, gh - 8 * s, 5 * s), { fillStyle: rimCol }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.8 * s) });

            const hdrH = Math.max(14, 26 * s);
            g.drawPath(gx - 3 * s, gy, roundRectPath(gw + 6 * s, hdrH, 10 * s), { fillStyle: canBreak ? CANDY_MINT : pal.side }, { strokeStyle: OUTLINE, lineWidth: Math.max(2, 3.2 * s) });
            VfxDraw.withAlpha(g, 0.48, () => {
                g.drawPath(gx + 8 * s, gy + 3 * s, roundRectPath(Math.max(8, gw - 16 * s), hdrH * 0.3, 4 * s), { fillStyle: '#FFFFFF' });
            });
            if (s > 0.38) {
                VfxDraw.drawText(
                    g,
                    canBreak ? '可击碎 · +45' : '糖霜壁垒',
                    centerX,
                    gy + hdrH * 0.14,
                    'bold 13px PingFang SC',
                    '#FFFFFF',
                    OUTLINE,
                    1.8,
                    'center'
                );
            }

            // Bold iconic threshold number centered on glass panel!
            const label = format2048Display(o.value);
            const fz = bucketFontSize((label.length >= 4 ? 30 : 38) * s);
            VfxDraw.drawText(
                g,
                label,
                centerX,
                gy + hdrH + (gh - hdrH) * 0.46 - fz * 0.54,
                FONT_BUCKETS[fz],
                '#FFFFFF',
                OUTLINE,
                Math.max(2.4, 4.0 * s),
                'center'
            );
        });
    }

    /** Translucent twin choice gate panel (Classic ×2/÷2, Greed Dilemma ×2+金币雨 / +half+护盾, & Mystery ? Rainbow Gate)! */
    private _drawChoiceGate(g: Laya.Graphics, sx: number, sy: number, gw: number, o: TrackObject, s: number): void {
        const gh = 112 * s;
        const postW = Math.max(4, 11 * s);
        const gx = sx - gw * 0.5;
        const gy = sy - gh;
        const fadedAlpha = o.closeCalled ? 0.32 : 1.0;

        const isMul = o.gateOp === 'mul2';
        const isGreed = o.gateOp === 'greed_mul2';
        const isAdd = o.gateOp === 'addHalf';
        const isSafe = o.gateOp === 'safe_shield';
        const isMystery = o.gateOp === 'mystery';

        const rainbowCol = RAINBOW_COLS[Math.floor(this._time * 7 + o.id) % RAINBOW_COLS.length];
        const glassCol = isMystery
            ? rainbowCol
            : isGreed
            ? '#F59E0B'
            : isMul
            ? '#34D399'
            : isSafe || isAdd
            ? '#38BDF8'
            : '#FB7185';
        const headerCol = isMystery
            ? '#7C3AED'
            : isGreed
            ? '#D97706'
            : isMul
            ? '#059669'
            : isSafe
            ? '#0D9488'
            : isAdd
            ? '#0284C7'
            : '#E11D48';
        const postCol = isMystery
            ? '#FDE047'
            : isGreed
            ? '#FEF08A'
            : isMul
            ? '#A7F3D0'
            : isSafe || isAdd
            ? '#BAE6FD'
            : '#FECDD3';
        const label = isMystery
            ? '?'
            : isGreed
            ? '×2+金'
            : isMul
            ? '×2'
            : isSafe
            ? `+${format2048Display(o.value)}`
            : isAdd
            ? `+${format2048Display(o.value)}`
            : '÷2';
        const badgeText = isMystery
            ? '神秘盲盒'
            : isGreed
            ? '金币雨'
            : isSafe
            ? '附赠护盾'
            : isMul
            ? '翻倍'
            : isAdd
            ? '充能'
            : '减半';

        VfxDraw.withAlpha(g, fadedAlpha, () => {
            // Soft ground shadow
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawPoly(0, 0, this._ellipsePts(sx, sy + 6 * s, gw * 0.52, 10 * s, 14), OUTLINE);
            });

            // Translucent glowing candy-glass pane
            VfxDraw.withAlpha(g, 0.56, () => {
                g.drawPath(gx + postW * 0.5, gy + 16 * s, roundRectPath(Math.max(8, gw - postW), gh - 16 * s, 10 * s), {
                    fillStyle: glassCol,
                });
            });

            // Subtle diagonal specular glass reflection bands
            VfxDraw.withAlpha(g, 0.34, () => {
                const px0 = gx + gw * 0.18;
                const px1 = gx + gw * 0.34;
                g.drawPoly(
                    0,
                    0,
                    this._quadPts(px0, gy + 20 * s, px1, gy + 20 * s, px1 - 18 * s, sy - 6 * s, px0 - 18 * s, sy - 6 * s),
                    '#FFFFFF'
                );
                g.drawPoly(
                    0,
                    0,
                    this._quadPts(px1 + 12 * s, gy + 20 * s, px1 + 20 * s, gy + 20 * s, px1 + 2 * s, sy - 6 * s, px1 - 6 * s, sy - 6 * s),
                    '#FFFFFF'
                );
            });

            // Twin candy side posts
            g.drawPath(gx, gy + 10 * s, roundRectPath(postW, gh - 4 * s, 5 * s), { fillStyle: postCol }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.6 * s) });
            g.drawPath(gx + gw - postW, gy + 10 * s, roundRectPath(postW, gh - 4 * s, 5 * s), { fillStyle: postCol }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.6 * s) });

            // Top glossy header crossbar
            const hdrH = Math.max(12, 24 * s);
            g.drawPath(gx - 2 * s, gy, roundRectPath(gw + 4 * s, hdrH, 9 * s), { fillStyle: headerCol }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.8, 3 * s) });
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawPath(gx + 6 * s, gy + 3 * s, roundRectPath(Math.max(6, gw - 12 * s), hdrH * 0.32, 4 * s), { fillStyle: '#FFFFFF' });
            });
            if (s > 0.42) {
                VfxDraw.drawText(g, badgeText, sx, gy + hdrH * 0.16, 'bold 12px PingFang SC', '#FFFFFF', OUTLINE, 1.8, 'center');
            }

            // Crisp glowing operator text centered inside the translucent panel (4px stepped font bucket!)
            const fz = bucketFontSize((label.length >= 4 ? 26 : 36) * s);
            VfxDraw.drawText(
                g,
                label,
                sx,
                gy + hdrH + (gh - hdrH) * 0.46 - fz * 0.54,
                FONT_BUCKETS[fz],
                '#FFFFFF',
                OUTLINE,
                Math.max(2.2, 3.6 * s),
                'center'
            );
        });
    }

    /** Track cube with crisp semantic cues: matching golden crown-glint, smaller push chevron, larger hazard rim. */
    private _drawTrackCube(
        g: Laya.Graphics,
        sx: number,
        sy: number,
        size: number,
        val: number,
        laneX: number,
        relation: 'match' | 'small' | 'big',
        s: number,
        cubeSx = 1.0,
        flashT = 0
    ): void {
        if (relation === 'match') {
            const pulse = 1 + Math.sin(this._time * 10) * 0.08;
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawPoly(0, 0, this._ellipsePts(sx, sy + 2 * s, size * 0.72 * pulse, size * 0.22 * pulse, 14), CANDY_LEMON);
            });
        } else if (relation === 'big') {
            // Muted blocker hazard rim
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawPoly(0, 0, this._ellipsePts(sx, sy + 2 * s, size * 0.66, size * 0.2, 14), '#F43F5E');
            });
        }

        this._drawJellyCube(
            g,
            sx,
            sy,
            size,
            val,
            cubeSx,
            0,
            0,
            laneX,
            false,
            'classic',
            'normal',
            false,
            flashT,
            relation
        );

        // Semantic floating cue above track cube
        if (relation === 'match') {
            // Golden 4-point sparkle crown-glint cue!
            const gy = sy - size * 1.24 - Math.sin(this._time * 8) * 6 * s;
            const gr = 14 * s * (0.92 + Math.sin(this._time * 12) * 0.14);
            this._drawSparkleStar(g, sx, gy, gr, CANDY_LEMON, '#FFFFFF');
            this._drawSparkleStar(g, sx - 20 * s, gy + 8 * s, gr * 0.52, '#FFFFFF', CANDY_LEMON);
            this._drawSparkleStar(g, sx + 20 * s, gy + 8 * s, gr * 0.52, '#FFFFFF', CANDY_LEMON);
        } else if (relation === 'small') {
            // Subtle push-forward mint chevron arrow
            const ay = sy - size * 1.18 - Math.sin(this._time * 7) * 4 * s;
            const aw = 12 * s;
            const ah = 8 * s;
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawPoly(0, 0, [sx, ay - ah, sx + aw, ay + ah, sx, ay + ah * 0.35, sx - aw, ay + ah], CANDY_MINT, '#FFFFFF', 1.8 * s);
            });
        }
    }

    /** Bobbing Mint-Gold Star-Coin / Faceted Gem (zero color clash with red hazards!). */
    private _drawStarCoinGem(g: Laya.Graphics, sx: number, sy: number, r: number, seed: number): void {
        const bob = Math.sin(this._time * 5.2 + seed) * r * 0.22;
        const spinW = Math.max(0.32, Math.abs(Math.cos(this._time * 3.4 + seed)));
        const cy = sy - r * 1.15 - bob;

        // Soft elliptical shadow
        VfxDraw.withAlpha(g, 0.25, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 2, r * 0.72, r * 0.22, 12), '#0F766E');
        });

        // Outer gold bevel rim (octagonal gem coin)
        const rx = r * spinW;
        const ptsOut = [
            sx, cy - r,
            sx + rx * 0.72, cy - r * 0.72,
            sx + rx, cy,
            sx + rx * 0.72, cy + r * 0.72,
            sx, cy + r,
            sx - rx * 0.72, cy + r * 0.72,
            sx - rx, cy,
            sx - rx * 0.72, cy - r * 0.72,
        ];
        g.drawPoly(0, 0, ptsOut, CANDY_LEMON, '#B45309', Math.max(2, r * 0.09));

        // Inner mint-emerald diamond crystal core!
        const irx = rx * 0.68;
        const iry = r * 0.68;
        g.drawPoly(0, 0, [sx, cy - iry, sx + irx, cy, sx, cy + iry, sx - irx, cy], CANDY_MINT, '#FFFFFF', Math.max(1.4, r * 0.05));

        // Bright upper-left candy facet highlight & sparkle glint
        VfxDraw.withAlpha(g, 0.78, () => {
            g.drawPoly(0, 0, [sx, cy - iry * 0.85, sx + irx * 0.45, cy - iry * 0.12, sx - irx * 0.45, cy - iry * 0.12], '#FFFFFF');
        });
        this._drawSparkleStar(g, sx + rx * 0.65, cy - r * 0.68, r * 0.34, '#FFFFFF', CANDY_LEMON);
    }

    /** Tilted 3D Golden-Cyan Jump Hoop + animated rising chevrons! */
    private _drawJumpHoop(g: Laya.Graphics, sx: number, sy: number, s: number): void {
        const rx = 86 * s;
        const ry = 46 * s;
        const cy = sy - 34 * s;

        // Ground shadow
        VfxDraw.withAlpha(g, 0.24, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 4 * s, rx * 0.92, 16 * s, 16), '#0284C7');
        });

        // Glowing cyan energy disc inside hoop
        VfxDraw.withAlpha(g, 0.26 + Math.sin(this._time * 8) * 0.08, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, cy, rx * 0.88, ry * 0.84, 18), '#67E8F9');
        });

        // Outer golden candy hoop with deep outline
        g.drawPoly(0, 0, this._ellipsePts(sx, cy, rx, ry, 20), undefined, OUTLINE, Math.max(4, 14 * s));
        g.drawPoly(0, 0, this._ellipsePts(sx, cy, rx, ry, 20), undefined, CANDY_LEMON, Math.max(3, 9.5 * s));
        g.drawPoly(0, 0, this._ellipsePts(sx, cy - 2 * s, rx * 0.93, ry * 0.9, 18), undefined, '#FFFFFF', Math.max(1.5, 2.5 * s));

        // Two rising upward boost chevrons inside the hoop!
        for (let c = 0; c < 2; c++) {
            const prog = (this._time * 2.2 + c * 0.5) % 1;
            const ay = sy - 10 * s - prog * 64 * s;
            const alpha = Math.sin(prog * Math.PI);
            VfxDraw.withAlpha(g, alpha, () => {
                const cw = 22 * s;
                const ch = 12 * s;
                g.drawLines(0, 0, [sx - cw, ay + ch, sx, ay - ch, sx + cw, ay + ch], '#FFFFFF', Math.max(2.5, 5.5 * s));
                g.drawLines(0, 0, [sx - cw, ay + ch, sx, ay - ch, sx + cw, ay + ch], CANDY_MINT, Math.max(1.8, 3.2 * s));
            });
        }
    }

    /** Metallic Beveled Razor Prism with sweeping blade glint! */
    private _drawRazorWedge(g: Laya.Graphics, sx: number, sy: number, s: number, seed: number): void {
        const h = 88 * s;
        const w = 38 * s;
        // Shadow
        VfxDraw.withAlpha(g, 0.28, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 6 * s, w * 1.15, 12 * s, 12), OUTLINE);
        });
        // Left steel facet (darker metallic)
        g.drawPoly(0, 0, [sx, sy - h, sx, sy + 8 * s, sx - w, sy + 4 * s], '#94A3B8', OUTLINE, Math.max(2, 3 * s));
        // Right chrome facet (bright specular)
        g.drawPoly(0, 0, [sx, sy - h, sx + w, sy + 4 * s, sx, sy + 8 * s], '#F1F5F9', OUTLINE, Math.max(2, 3 * s));
        // Razor-sharp glowing cyan-white blade spine
        g.drawLine(sx, sy - h + 2 * s, sx, sy + 6 * s, '#38BDF8', Math.max(3, 6 * s));
        g.drawLine(sx, sy - h + 2 * s, sx, sy + 6 * s, '#FFFFFF', Math.max(1.5, 2.5 * s));
        // Traveling metallic sparkle glint up the blade!
        const glintT = (this._time * 1.6 + seed * 0.37) % 1;
        const gy = sy + 4 * s - glintT * h;
        this._drawSparkleStar(g, sx, gy, 13 * s, '#FFFFFF', '#38BDF8');
    }

    /** 3D Candy-Striped Barrier Beam with grounded shadows & rounded posts! */
    private _drawCandyBarrier(g: Laya.Graphics, sx: number, sy: number, bw: number, s: number): void {
        const bh = 48 * s;
        const beamH = 34 * s;
        const postW = 14 * s;

        // Ground elliptical shadow
        VfxDraw.withAlpha(g, 0.25, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 12 * s, bw * 0.56, 12 * s, 14), OUTLINE);
        });

        // Twin 3D support posts
        g.drawPath(sx - bw * 0.42, sy - 14 * s, roundRectPath(postW, 32 * s, 5 * s), { fillStyle: '#F59E0B' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.5 * s) });
        g.drawPath(sx + bw * 0.42 - postW, sy - 14 * s, roundRectPath(postW, 32 * s, 5 * s), { fillStyle: '#F59E0B' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.6, 2.5 * s) });

        // Top 3D bevel slab of crossbar
        const bx = sx - bw * 0.5;
        const by = sy - bh;
        g.drawPoly(0, 0, [bx + 6 * s, by - 9 * s, bx + bw - 6 * s, by - 9 * s, bx + bw, by, bx, by], '#FCA5A5', OUTLINE, Math.max(1.5, 2.4 * s));

        // Main rounded candy-striped beam
        g.drawPath(bx, by, roundRectPath(bw, beamH, 8 * s), { fillStyle: '#FFFDF7' }, { strokeStyle: OUTLINE, lineWidth: Math.max(2, 3 * s) });
        const stripes = 5;
        const sw = (bw - 6 * s) / stripes;
        for (let k = 0; k < stripes; k += 2) {
            g.drawRect(bx + 3 * s + k * sw, by + 2 * s, sw, beamH - 4 * s, '#F43F5E');
        }
        // Top specular shine strip
        VfxDraw.withAlpha(g, 0.48, () => {
            g.drawPath(bx + 6 * s, by + 3 * s, roundRectPath(Math.max(4, bw - 12 * s), 7 * s, 3.5 * s), { fillStyle: '#FFFFFF' });
        });
    }

    /** Spinning 3D Striped Candy Roller mounted on a visible recessed sweep rail! */
    private _drawSpinningRoller(
        g: Laya.Graphics,
        centerX: number,
        halfW: number,
        sx: number,
        sy: number,
        o: TrackObject,
        s: number
    ): void {
        // 1. Visible sweep rail across exact motion range
        if (o.sweepAmp > 0) {
            const railL = centerX + (o.baseLaneX - o.sweepAmp - o.width * 0.45) * halfW;
            const railR = centerX + (o.baseLaneX + o.sweepAmp + o.width * 0.45) * halfW;
            g.drawPath(railL, sy - 4 * s, roundRectPath(railR - railL, 10 * s, 5 * s), { fillStyle: '#CBD5E1' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.4, 2 * s) });
            g.drawCircle(railL + 3 * s, sy + 1 * s, 7 * s, CANDY_ORANGE, OUTLINE, 2 * s);
            g.drawCircle(railR - 3 * s, sy + 1 * s, 7 * s, CANDY_ORANGE, OUTLINE, 2 * s);
        }

        const rw = o.width * halfW * 1.12;
        const rh = 58 * s;
        const rx = sx - rw * 0.5;
        const ry = sy - rh;

        // Ground shadow
        VfxDraw.withAlpha(g, 0.26, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 6 * s, rw * 0.54, 13 * s, 14), OUTLINE);
        });

        // Side mounting hub caps (golden candy gears)
        g.drawCircle(rx - 2 * s, sy - rh * 0.5, rh * 0.44, CANDY_LEMON, OUTLINE, Math.max(2, 3 * s));
        g.drawCircle(rx + rw + 2 * s, sy - rh * 0.5, rh * 0.44, CANDY_LEMON, OUTLINE, Math.max(2, 3 * s));

        // Cylindrical roller body
        g.drawPath(rx, ry, roundRectPath(rw, rh, 14 * s), { fillStyle: '#FF4D8D' }, { strokeStyle: OUTLINE, lineWidth: Math.max(2, 3.2 * s) });

        // Animated spinning horizontal candy bands showing rotation!
        const bandCount = 3;
        const phase = (this._time * 2.4) % 1;
        for (let b = 0; b < bandCount; b++) {
            const t = (b / bandCount + phase) % 1;
            const by = ry + 6 * s + t * (rh - 16 * s);
            const bandH = Math.max(4, 10 * s * Math.sin(t * Math.PI));
            VfxDraw.withAlpha(g, 0.82, () => {
                g.drawPath(rx + 4 * s, by, roundRectPath(Math.max(4, rw - 8 * s), bandH, bandH * 0.5), { fillStyle: '#FFF1F2' });
            });
        }
        // Cylinder upper specular gleam
        VfxDraw.withAlpha(g, 0.55, () => {
            g.drawPath(rx + 8 * s, ry + 5 * s, roundRectPath(Math.max(4, rw - 16 * s), 9 * s, 4.5 * s), { fillStyle: '#FFFFFF' });
        });
    }

    /** Gleaming animated spinning candy-chrome Saw-Blade Slicer with recessed rail slot & hot spark trail! */
    private _drawSpinningSaw(
        g: Laya.Graphics,
        centerX: number,
        halfW: number,
        sx: number,
        sy: number,
        o: TrackObject,
        s: number
    ): void {
        // 1. Recessed metallic track groove across exact horizontal sweep span
        if (o.sweepAmp > 0) {
            const slotL = centerX + (o.baseLaneX - o.sweepAmp - o.width * 0.44) * halfW;
            const slotR = centerX + (o.baseLaneX + o.sweepAmp + o.width * 0.44) * halfW;
            const slotW = Math.max(12, slotR - slotL);
            g.drawPath(slotL, sy - 4 * s, roundRectPath(slotW, 9 * s, 4.5 * s), { fillStyle: '#475569' }, { strokeStyle: OUTLINE, lineWidth: Math.max(1.4, 2 * s) });
            g.drawRect(slotL + 6 * s, sy - 1.5 * s, Math.max(4, slotW - 12 * s), 4 * s, '#0F172A');
            g.drawCircle(slotL + 3 * s, sy + 0.5 * s, 6.5 * s, CANDY_ORANGE, OUTLINE, Math.max(1.4, 2 * s));
            g.drawCircle(slotR - 3 * s, sy + 0.5 * s, 6.5 * s, CANDY_ORANGE, OUTLINE, Math.max(1.4, 2 * s));
        }

        const r = Math.max(18, o.width * halfW * 0.56);
        const cy = sy - r * 0.44;
        const velCos = o.sweepAmp > 0 ? Math.cos(this._time * o.sweepSpeed + o.id) : 1;
        const dirSign = velCos >= 0 ? 1 : -1;

        // 2. Ground elliptical shadow
        VfxDraw.withAlpha(g, 0.28, () => {
            g.drawPoly(0, 0, this._ellipsePts(sx, sy + 7 * s, r * 1.04, 12 * s, 14), OUTLINE);
        });

        // 3. Hot animated spark trail spraying opposite movement direction!
        for (let sp = 0; sp < 4; sp++) {
            const prog = (this._time * 5.8 + sp * 0.25 + o.id * 0.13) % 1;
            const spreadY = ((sp % 2 === 0 ? -1 : 1) * (4 + sp * 4.5) - prog * 18) * s;
            const distX = -dirSign * (r * 0.35 + prog * r * 1.45);
            const spX = sx + distX;
            const spY = sy - 3 * s + spreadY;
            const tailX = spX + dirSign * (11 * s * (1 - prog * 0.45));
            const tailY = spY + 4 * s * prog;
            const col = sp % 2 === 0 ? CANDY_LEMON : '#FF8A2B';
            VfxDraw.withAlpha(g, (1 - prog) * 0.92, () => {
                g.drawLine(spX, spY, tailX, tailY, col, Math.max(1.6, 3.2 * s * (1 - prog * 0.5)));
                g.drawCircle(spX, spY, Math.max(1.5, 3.4 * s * (1 - prog * 0.4)), '#FFFFFF');
            });
        }

        // 4. Spinning 12-tooth beveled candy-chrome buzzsaw blade (pooled zero-GC poly!)
        const teeth = 12;
        const rot = this._time * 13 * dirSign + o.id * 1.7;
        const rOuter = r * 1.12;
        const rInner = r * 0.84;
        const bladePts = this._allocPoly(teeth * 4);
        const stepA = (Math.PI * 2) / teeth;
        for (let t = 0; t < teeth; t++) {
            const aTip = rot + t * stepA;
            const aVal = aTip + stepA * 0.56;
            const k = t * 4;
            bladePts[k] = sx + Math.cos(aTip) * rOuter;
            bladePts[k + 1] = cy + Math.sin(aTip) * rOuter;
            bladePts[k + 2] = sx + Math.cos(aVal) * rInner;
            bladePts[k + 3] = cy + Math.sin(aVal) * rInner;
        }
        g.drawPoly(0, 0, bladePts, '#F8FAFC', OUTLINE, Math.max(1.8, 2.8 * s));

        // 5. Brushed silver disc + glowing cyan-chrome razor ring + candy-coral center hub
        g.drawCircle(sx, cy, r * 0.72, '#E2E8F0', '#94A3B8', Math.max(1.2, 2 * s));
        g.drawCircle(sx, cy, r * 0.56, undefined, '#38BDF8', Math.max(1.4, 2.5 * s));
        g.drawCircle(sx, cy, r * 0.34, '#F43F5E', OUTLINE, Math.max(1.6, 2.4 * s));
        g.drawCircle(sx, cy, r * 0.16, CANDY_LEMON, OUTLINE, Math.max(1.2, 1.8 * s));
        g.drawCircle(sx - r * 0.06, cy - r * 0.06, Math.max(1.4, r * 0.07), '#FFFFFF');

        // 6. Specular blade glint star near top-front cutting rim!
        const glintAng = -Math.PI * 0.5 + Math.sin(this._time * 5 + o.id) * 0.45;
        this._drawSparkleStar(
            g,
            sx + Math.cos(glintAng) * r * 0.88,
            cy + Math.sin(glintAng) * r * 0.88,
            Math.max(5, 11 * s),
            '#FFFFFF',
            '#38BDF8'
        );
    }

    /** Curved path-history jelly ribbon trail (rainbow during Fever!) + magnetic elastic candy-tether! */
    private _drawJellyRibbonsAndTether(g: Laya.Graphics): void {
        if (this._phase === 'launch' || this._phase === 'win') return;

        const skinDef = JELLY_SKINS.find((sk) => sk.id === this._model.equippedSkin) ?? JELLY_SKINS[0];

        // 1. Curved Path-History Jelly Ribbons
        for (let ci = 0; ci < this._cubes.length; ci++) {
            const c = this._cubes[ci];
            if (c.falling || c.yLift > 28 || c.trail.length < 2) continue;

            const baseCol =
                this._model.equippedSkin === 'classic' ? getTierColors(c.value).top : skinDef.trailColor;

            const leftPts = this._ribbonLeftScratch;
            const rightPts = this._ribbonRightScratch;
            leftPts.length = 0;
            rightPts.length = 0;
            const count = c.trail.length;

            for (let i = 0; i < count; i++) {
                const sm = c.trail[i];
                const dz = sm.z - this._z;
                if (dz < -360) continue;
                const p = this._project(dz, this._projScratchA);
                const frac = i / Math.max(1, count - 1);
                const halfRibbon = (14 + frac * 28) * p.scale;
                const px = p.centerX + sm.laneX * p.halfW;
                const py = p.y + 4;
                leftPts.push(px - halfRibbon, py);
                rightPts.push(px + halfRibbon, py);
            }
            // Add live cube foot anchor
            const liveX = this._laneToScreenX(c.laneX, 0);
            leftPts.push(liveX - 40, this._camPlayerY + 4);
            rightPts.push(liveX + 40, this._camPlayerY + 4);

            const nPts = leftPts.length;
            if (nPts < 4) continue;

            if (this._isFever || this._turboTimer > 0 || this._model.equippedSkin === 'rainbow') {
                // Multi-band rainbow candy ribbon (pooled poly buffers!)
                const bands = 5;
                for (let b = 0; b < bands; b++) {
                    const f0 = b / bands;
                    const f1 = (b + 1) / bands;
                    const bPoly = this._allocPoly(nPts * 2);
                    let wIdx = 0;
                    for (let i = 0; i < nPts; i += 2) {
                        const lx = leftPts[i];
                        const ly = leftPts[i + 1];
                        const rx = rightPts[i];
                        bPoly[wIdx++] = lx + (rx - lx) * f0;
                        bPoly[wIdx++] = ly;
                    }
                    for (let i = nPts - 2; i >= 0; i -= 2) {
                        const lx = leftPts[i];
                        const ly = leftPts[i + 1];
                        const rx = rightPts[i];
                        bPoly[wIdx++] = lx + (rx - lx) * f1;
                        bPoly[wIdx++] = ly;
                    }
                    const col = RAINBOW_COLS[(b + Math.floor(this._time * 10)) % RAINBOW_COLS.length];
                    VfxDraw.withAlpha(g, 0.56, () => g.drawPoly(0, 0, bPoly, col));
                }
                // Radiant rainbow trailing speed sparkles dancing along the Fever ribbon!
                if (this._isFever) {
                    for (let i = 0; i < nPts - 2; i += 4) {
                        const midX = (leftPts[i] + rightPts[i]) * 0.5;
                        const span = (rightPts[i] - leftPts[i]) * 0.45;
                        const waveX = Math.sin(this._time * 15 + i * 1.1 + ci * 2) * span;
                        const spY = leftPts[i + 1] - 4;
                        const spR = 6 + (i / nPts) * 7 * (0.75 + 0.25 * Math.sin(this._time * 18 + i));
                        const spCol = RAINBOW_COLS[(i + Math.floor(this._time * 14)) % RAINBOW_COLS.length];
                        this._drawSparkleStar(g, midX + waveX, spY, spR, spCol, '#FFFFFF');
                    }
                }
            } else {
                const poly = this._allocPoly(nPts * 2);
                let wIdx = 0;
                for (let i = 0; i < nPts; i += 2) {
                    poly[wIdx++] = leftPts[i];
                    poly[wIdx++] = leftPts[i + 1];
                }
                for (let i = nPts - 2; i >= 0; i -= 2) {
                    poly[wIdx++] = rightPts[i];
                    poly[wIdx++] = rightPts[i + 1];
                }
                VfxDraw.withAlpha(g, 0.44, () => g.drawPoly(0, 0, poly, baseCol));
                // Inner glossy white sheen line down the center of the jelly ribbon
                const midLine = this._allocPoly(nPts);
                for (let i = 0; i < nPts; i += 2) {
                    midLine[i] = (leftPts[i] + rightPts[i]) * 0.5;
                    midLine[i + 1] = leftPts[i + 1];
                }
                VfxDraw.withAlpha(g, 0.45, () => g.drawLines(0, 0, midLine, '#FFFFFF', 6));
            }
        }

        // 2. Magnetic Elastic Candy-Tether when equal halves are pulling together!
        const alive = this._fillAliveScratch();
        if (!this._splitHeld && alive.length >= 2 && alive[0].value === alive[1].value) {
            const a = alive[0];
            const b = alive[1];
            const dist = Math.abs(a.laneX - b.laneX);
            const contactMin = clamp((this._playerCubeSize(a.value, true) * 0.82) / TRACK_HALF_W_BOTTOM, 0.2, 0.36);
            if (dist > contactMin && dist < 0.94) {
                const ax = this._laneToScreenX(a.laneX, 0);
                const ay = this._camPlayerY - a.yLift - 48;
                const bx = this._laneToScreenX(b.laneX, 0);
                const by = this._camPlayerY - b.yLift - 48;
                const mx = (ax + bx) * 0.5;
                const my = (ay + by) * 0.5;
                const pinch = clamp(1 - dist / 0.85, 0.25, 1) * 26;
                const col = getTierColors(a.value).front;
                const topCol = getTierColors(a.value).top;

                // Elastic concave hourglass jelly bridge
                const tetherPoly = [
                    ax, ay - 28,
                    mx, my - pinch,
                    bx, by - 28,
                    bx, by + 28,
                    mx, my + pinch,
                    ax, ay + 28,
                ];
                g.drawPoly(0, 0, tetherPoly, col, OUTLINE, 2.5);
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawLine(ax, ay - 12, bx, by - 12, topCol, 6);
                    g.drawLine(ax, ay - 16, bx, by - 16, '#FFFFFF', 2.5);
                });
            }
        }
    }

    private _drawMelonChips(g: Laya.Graphics): void {
        for (let i = 0; i < this._melonChips.length; i++) {
            const m = this._melonChips[i];
            if (!m.active) continue;
            g.drawCircle(m.x, m.y, 12, '#FF4D8D', '#22C55E', 3.5);
            g.drawCircle(m.x - 3, m.y - 2, 1.8, OUTLINE);
            g.drawCircle(m.x + 3.5, m.y + 1.5, 1.8, OUTLINE);
        }
    }

    private _drawPlayerCubes(g: Laya.Graphics): void {
        const isInvuln = this._invulnTimer > 0;
        // Translucent pulsing alpha (0.45..1.0) instead of invisible blinkHide!
        const invulnAlpha = isInvuln ? 0.725 + Math.sin(this._time * 22) * 0.275 : 1.0;
        const isSplitPair = this._fillAliveScratch().length >= 2;

        for (let i = 0; i < this._cubes.length; i++) {
            const c = this._cubes[i];
            let sx = this._laneToScreenX(c.laneX, 0);
            let sy = this._camPlayerY - c.yLift;
            let sz = this._playerCubeSize(c.value, isSplitPair);
            let laneForPersp = c.laneX;

            if (this._phase === 'launch' || this._phase === 'win') {
                const pos = this._getLaunchCubeScreenPos();
                sx = pos.x;
                sy = pos.y;
                sz = pos.sz;
                laneForPersp = 0;
            }

            // Height-scaled soft elliptical shadow + colored jelly caustic tint!
            if (!c.falling && this._phase !== 'launch' && this._phase !== 'win') {
                const liftScale = clamp(1 - c.yLift * 0.0022, 0.35, 1);
                const shAlpha = clamp(0.32 - c.yLift * 0.0009, 0.08, 0.32);
                const causticCol = this._isFever ? CANDY_LEMON : getTierColors(c.value).top;
                VfxDraw.withAlpha(g, shAlpha, () => {
                    g.drawPoly(0, 0, this._ellipsePts(sx, this._camPlayerY + 8, sz * 0.56 * liftScale, 17 * liftScale, 16), OUTLINE);
                });
                VfxDraw.withAlpha(g, shAlpha * 0.72, () => {
                    g.drawPoly(0, 0, this._ellipsePts(sx, this._camPlayerY + 6, sz * 0.44 * liftScale, 12 * liftScale, 14), causticCol);
                });
            }

            // Glowing cyan invuln shield ring (always keeps player clearly visible during post-hit grace!)
            if (isInvuln && !c.falling) {
                const ringPulse = 1 + Math.sin(this._time * 18) * 0.07;
                const ringR = sz * 0.66 * ringPulse;
                VfxDraw.withAlpha(g, 0.36 + Math.sin(this._time * 22) * 0.16, () => {
                    g.drawCircle(sx, sy - sz * 0.5, ringR, '#67E8F9');
                });
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(sx, sy - sz * 0.5, ringR, undefined, '#38BDF8', 4);
                    g.drawCircle(sx, sy - sz * 0.5, ringR * 0.92, undefined, '#E0F2FE', 1.8);
                });
            }

            // Sugar Fever orbiting 4-point candy sparkles around player cube (ZERO big halo circles!)
            if (this._isFever && !c.falling) {
                for (let sp = 0; sp < 3; sp++) {
                    const ang = this._time * 5.2 + (sp * Math.PI * 2) / 3;
                    const spX = sx + Math.cos(ang) * sz * 0.68;
                    const spY = sy - sz * 0.55 + Math.sin(ang) * sz * 0.42;
                    this._drawSparkleStar(g, spX, spY, 10, RAINBOW_COLS[(sp * 2) % RAINBOW_COLS.length], '#FFFFFF');
                }
            }

            const drawCube = () => {
                this._drawJellyCube(
                    g,
                    sx,
                    sy,
                    sz,
                    c.value,
                    c.sx,
                    c.shearX,
                    c.bankDeg,
                    laneForPersp,
                    true,
                    this._model.equippedSkin,
                    c.expr,
                    c.blinkDur > 0,
                    c.flashT,
                    'none'
                );
            };
            if (isInvuln) {
                VfxDraw.withAlpha(g, invulnAlpha, drawCube);
            } else {
                drawCube();
            }
            if (this._bubbleShield) {
                const bRad = sz * 0.68 * (1 + Math.sin(this._time * 7) * 0.04);
                VfxDraw.withAlpha(g, 0.24, () => g.drawCircle(sx, sy - sz * 0.48, bRad, '#38BDF8'));
                g.drawCircle(sx, sy - sz * 0.48, bRad, undefined, '#BAE6FD', 3.5);
                VfxDraw.withAlpha(g, 0.65, () => g.drawCircle(sx - bRad * 0.34, sy - sz * 0.48 - bRad * 0.34, bRad * 0.16, '#FFFFFF'));
            }
        }
    }

    /**
     * Translucent Squishy 3D Gelatin-Pillow Cube Renderer:
     * - True volume-conserving squash/stretch (h = size / clamp(sx, 0.68, 1.48))
     * - Translucent outer gelatin shell (alpha 0.86) over a luminous inner subsurface core
     * - 2-3 subtle floating jelly bubbles + crisp top-left shoulder gloss arc clear of digits
     * - Radiant prismatic gold-crown treatment for 2048+
     * - Razor-sharp digits sized from Math.min(w, h) with high-contrast backing on bright tiers
     */
    private _drawJellyCube(
        g: Laya.Graphics,
        x: number,
        y: number,
        size: number,
        val: number,
        sx: number,
        shearX: number,
        bankDeg: number,
        laneX: number,
        isPlayer: boolean,
        skin: JellySkinId,
        expr: CubeExpr,
        blinking: boolean,
        flashT: number,
        trackRel: 'none' | 'match' | 'small' | 'big'
    ): void {
        const clampedSx = clamp(sx, 0.68, 1.48);
        const w = size * clampedSx;
        const h = size / clampedSx;
        const minDim = Math.min(w, h);
        const colors = getTierColors(val);
        const isPrismaticCrown = val >= 2048;

        let topCol = colors.top;
        let frontCol = colors.front;
        let sideCol = colors.side;
        let glowCol = colors.glow;
        let isBrightTier = Boolean(colors.isBright);

        if (isPlayer && skin === 'watermelon') {
            topCol = '#FF7AA2';
            frontCol = '#FF4D79';
            sideCol = '#BE123C';
            glowCol = '#FFE4EC';
            isBrightTier = false;
        } else if (isPlayer && (skin === 'rainbow' || this._isFever)) {
            const idx = Math.floor(this._time * (this._isFever ? 11 : 5.5)) % RAINBOW_COLS.length;
            topCol = RAINBOW_COLS[idx];
            frontCol = RAINBOW_COLS[(idx + 1) % RAINBOW_COLS.length];
            sideCol = RAINBOW_COLS[(idx + 2) % RAINBOW_COLS.length];
            glowCol = '#FFFDF7';
            isBrightTier = true;
        } else if (isPlayer && skin === 'gold') {
            topCol = '#FEF9C3';
            frontCol = '#FACC15';
            sideCol = '#B45309';
            glowCol = '#FFFFFF';
            isBrightTier = true;
        } else if (isPrismaticCrown) {
            isBrightTier = true;
        }

        const outlineCol =
            trackRel === 'match'
                ? '#CA8A04'
                : trackRel === 'big'
                ? '#9F1239'
                : isPrismaticCrown
                ? '#92400E'
                : OUTLINE;
        const lineW = Math.max(2.0, size * 0.034);

        const hasRot = Math.abs(bankDeg) > 0.25;
        if (hasRot) {
            g.save();
            g.rotate((bankDeg * Math.PI) / 180, x, y);
        }

        const hw = w * 0.5;
        const r = Math.min(24, minDim * 0.28);
        const depthY = Math.max(7, h * 0.14);
        const depthX = clamp(-laneX * 0.55, -0.5, 0.5) * w * 0.1;
        const shearShift = shearX * w * 0.16;

        const baseX = x - hw + depthX;
        const fy = y - h - depthY * 0.45;
        const fx = x - hw + shearShift;

        // 1. Seamless rounded 3D extruded gelatin underside lip
        VfxDraw.withAlpha(g, 0.92, () => {
            g.drawPath(
                baseX,
                fy + depthY,
                roundRectPath(w, h, r),
                { fillStyle: sideCol },
                { strokeStyle: outlineCol, lineWidth: lineW }
            );
        });

        // 2. Luminous inner subsurface core (glows visibly through the translucent outer gelatin shell!)
        const coreInsetX = Math.max(6, w * 0.12);
        const coreInsetY = Math.max(6, h * 0.15);
        const coreW = Math.max(8, w - coreInsetX * 2);
        const coreH = Math.max(8, h - coreInsetY * 1.9);
        const coreR = Math.max(4, r * 0.68);
        VfxDraw.withAlpha(g, 0.94, () => {
            g.drawPath(fx + coreInsetX, fy + coreInsetY, roundRectPath(coreW, coreH, coreR), { fillStyle: glowCol });
        });
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawPath(
                fx + w * 0.18,
                fy + h * 0.56,
                roundRectPath(w * 0.64, h * 0.29, Math.max(4, r * 0.48)),
                { fillStyle: '#FFFFFF' }
            );
        });

        // 3. Translucent outer gelatin shell (alpha 0.86) + crisp full-opacity silhouette rim
        VfxDraw.withAlpha(g, 0.86, () => {
            g.drawPath(fx, fy, roundRectPath(w, h, r), { fillStyle: frontCol });
        });
        g.drawPath(fx, fy, roundRectPath(w, h, r), undefined, { strokeStyle: outlineCol, lineWidth: lineW });

        // 4. Glossy domed upper gelatin cushion + warm subsurface bottom bounce-light
        const inset = Math.max(3.5, lineW * 1.15);
        const innerW = Math.max(8, w - inset * 2);
        const innerR = Math.max(4, r - inset * 0.8);
        VfxDraw.withAlpha(g, 0.52, () => {
            g.drawPath(fx + inset, fy + inset * 0.85, roundRectPath(innerW, Math.max(8, h * 0.34), innerR), {
                fillStyle: topCol,
            });
        });
        VfxDraw.withAlpha(g, 0.36, () => {
            g.drawPath(
                fx + w * 0.12,
                fy + h * 0.66,
                roundRectPath(w * 0.76, h * 0.22, Math.max(4, r * 0.45)),
                { fillStyle: glowCol }
            );
        });

        // 5. 2-3 subtle floating jelly bubbles suspended inside the translucent gelatin (clear of center text & face!)
        const bubPhase = this._time * 2.3 + val * 0.17;
        const b1R = clamp(minDim * 0.044, 1.8, 4.8);
        const b2R = clamp(minDim * 0.034, 1.5, 3.8);
        const b1x = fx + w * 0.16;
        const b1y = fy + h * 0.76 + Math.sin(bubPhase) * (h * 0.028);
        const b2x = fx + w * 0.84;
        const b2y = fy + h * 0.48 + Math.cos(bubPhase * 1.2) * (h * 0.026);
        VfxDraw.withAlpha(g, 0.38, () => {
            g.drawCircle(b1x, b1y, b1R, glowCol);
            g.drawCircle(b2x, b2y, b2R, glowCol);
        });
        VfxDraw.withAlpha(g, 0.76, () => {
            g.drawCircle(b1x - b1R * 0.3, b1y - b1R * 0.3, Math.max(1, b1R * 0.35), '#FFFFFF');
            g.drawCircle(b2x - b2R * 0.3, b2y - b2R * 0.3, Math.max(0.9, b2R * 0.35), '#FFFFFF');
        });
        if (size >= 58) {
            const b3R = clamp(minDim * 0.026, 1.3, 3.0);
            const b3x = fx + w * 0.80;
            const b3y = fy + h * 0.23 + Math.sin(bubPhase * 1.5 + 1.1) * (h * 0.02);
            VfxDraw.withAlpha(g, 0.34, () => g.drawCircle(b3x, b3y, b3R, '#FFFFFF'));
            VfxDraw.withAlpha(g, 0.72, () => g.drawCircle(b3x - b3R * 0.28, b3y - b3R * 0.28, Math.max(0.8, b3R * 0.36), '#FFFFFF'));
        }

        // 6. Skin-specific & 2048+ radiant prismatic gold-crown details
        if (isPlayer && skin === 'watermelon') {
            const rindH = Math.max(9, h * 0.14);
            g.drawPath(fx + inset, fy + h - rindH - inset * 0.5, roundRectPath(innerW, rindH, Math.max(4, innerR * 0.65)), {
                fillStyle: '#22C55E',
            });
            g.drawPath(
                fx + inset + 3,
                fy + h - rindH - inset * 0.5 - Math.max(2.5, h * 0.035),
                roundRectPath(Math.max(4, innerW - 6), Math.max(2.5, h * 0.04), 2),
                { fillStyle: '#DCFCE7' }
            );
            g.drawCircle(fx + w * 0.22, fy + h * 0.28, Math.max(2, size * 0.024), OUTLINE);
            g.drawCircle(fx + w * 0.78, fy + h * 0.30, Math.max(2, size * 0.024), OUTLINE);
        } else if ((isPlayer && skin === 'gold') || isPrismaticCrown) {
            // Animated champagne-prismatic shimmer sweep clipped inside the pillow
            const sweep = ((this._time * (isPrismaticCrown ? 1.15 : 0.9)) % 1.4) - 0.2;
            const bandX = clamp(fx + w * (0.14 + sweep * 0.55), fx + inset + 4, fx + w - inset - w * 0.22);
            const prismCol = isPrismaticCrown
                ? RAINBOW_COLS[Math.floor(this._time * 6) % RAINBOW_COLS.length]
                : '#FFFFFF';
            VfxDraw.withAlpha(g, isPrismaticCrown ? 0.32 : 0.36, () => {
                g.drawPath(bandX, fy + inset + 4, roundRectPath(w * 0.18, h - inset * 2 - 8, 6), { fillStyle: '#FFFFFF' });
            });
            if (isPrismaticCrown) {
                VfxDraw.withAlpha(g, 0.45, () => {
                    g.drawPath(fx + inset * 0.7, fy + inset * 0.7, roundRectPath(w - inset * 1.4, h - inset * 1.4, Math.max(4, r - 2)), undefined, {
                        strokeStyle: prismCol,
                        lineWidth: Math.max(1.5, size * 0.024),
                    });
                });
            }
        }

        // 7. Crisp top-left shoulder gloss arc using pre-allocated cos/sin LUT + pooled points!
        const arcR = Math.max(5, r * 0.72);
        const arcCx = fx + r + inset * 0.35;
        const arcCy = fy + r + inset * 0.35;
        const arcPts = this._allocPoly(12);
        for (let k = 0; k < 6; k++) {
            const idx = k * 2;
            arcPts[idx] = arcCx + GLOSS_ARC_LUT[idx] * arcR;
            arcPts[idx + 1] = arcCy + GLOSS_ARC_LUT[idx + 1] * arcR;
        }
        VfxDraw.withAlpha(g, 0.84, () => {
            g.drawLines(0, 0, arcPts, '#FFFFFF', Math.max(2.2, minDim * 0.044));
            const tipX = arcCx + GLOSS_ARC_LUT[12] * arcR;
            const tipY = arcCy + GLOSS_ARC_LUT[13] * arcR;
            g.drawCircle(tipX, tipY, Math.max(1.6, minDim * 0.026), '#FFFFFF');
        });

        // 8. Razor-sharp 2048 digits with 4px stepped GPU char-atlas font buckets (16/20/24/28/32/36)!
        const label = format2048Display(val);
        const lenFactor = label.length >= 4 ? 0.255 : label.length === 3 ? 0.315 : isPlayer ? 0.37 : 0.41;
        const fz = bucketFontSize(minDim * lenFactor);
        const numY = isPlayer ? fy + h * 0.16 : fy + h * 0.5 - fz * 0.56;
        const numCx = x + shearShift;

        if (isBrightTier) {
            const backW = Math.min(w - inset * 2.4, Math.max(fz * 1.25, label.length * fz * 0.66 + 14));
            const backH = Math.min(h * 0.44, fz * 1.18);
            const backY = numY + fz * 0.52 - backH * 0.5;
            VfxDraw.withAlpha(g, 0.38, () => {
                g.drawPath(numCx - backW * 0.5, backY, roundRectPath(backW, backH, backH * 0.5), { fillStyle: OUTLINE });
            });
        }

        VfxDraw.drawText(
            g,
            label,
            numCx,
            numY,
            FONT_BUCKETS[fz],
            '#FFFFFF',
            OUTLINE,
            isBrightTier ? 3.8 : 3.2,
            'center'
        );

        // 9. Cute Kawaii Reactive Face on player cubes scaled from minDim (clear of digits at every squash angle!)
        if (isPlayer && minDim >= 44) {
            this._drawKawaiiFace(g, numCx, fy + h * 0.70, minDim, expr, blinking);
        }

        // 10. Radiant Prismatic Gold-Crown perched atop 2048+ cubes!
        if (isPrismaticCrown && size >= 46) {
            const cw = Math.min(w * 0.42, size * 0.4);
            const ch = Math.max(10, size * 0.17);
            const cyBase = fy + 2;
            const crownPts = [
                numCx - cw * 0.5, cyBase,
                numCx - cw * 0.42, cyBase - ch * 0.85,
                numCx - cw * 0.16, cyBase - ch * 0.38,
                numCx, cyBase - ch * 1.15,
                numCx + cw * 0.16, cyBase - ch * 0.38,
                numCx + cw * 0.42, cyBase - ch * 0.85,
                numCx + cw * 0.5, cyBase,
            ];
            g.drawPoly(0, 0, crownPts, CANDY_LEMON, OUTLINE, Math.max(1.6, size * 0.025));
            g.drawCircle(numCx, cyBase - ch * 0.42, Math.max(2, size * 0.028), CANDY_PINK);
            this._drawSparkleStar(g, numCx + cw * 0.52, cyBase - ch * 0.95, Math.max(5, size * 0.09), '#FFFFFF', CANDY_LEMON);
        }

        // 11. White tier-up merge flash overlay
        if (flashT > 0.02) {
            VfxDraw.withAlpha(g, flashT * 0.78, () => {
                g.drawPath(fx, fy, roundRectPath(w, h, r), { fillStyle: '#FFFFFF' });
            });
        }

        if (hasRot) g.restore();
    }

    private _drawKawaiiFace(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        size: number,
        expr: CubeExpr,
        blinking: boolean
    ): void {
        const s = size / 104;
        const eyeOff = 17 * s;
        const eyeY = cy;

        // Soft rosy cheeks
        VfxDraw.withAlpha(g, 0.52, () => {
            g.drawPoly(0, 0, this._ellipsePts(cx - 26 * s, eyeY + 7 * s, 7.5 * s, 4.5 * s, 10), '#FF85B3');
            g.drawPoly(0, 0, this._ellipsePts(cx + 26 * s, eyeY + 7 * s, 7.5 * s, 4.5 * s, 10), '#FF85B3');
        });

        if (expr === 'fever') {
            // Sparkling spinning golden star-eyes!
            const sr = 9.5 * s * (0.92 + Math.sin(this._time * 16) * 0.14);
            this._drawSparkleStar(g, cx - eyeOff, eyeY, sr, CANDY_LEMON, '#FFFFFF');
            this._drawSparkleStar(g, cx + eyeOff, eyeY, sr, CANDY_LEMON, '#FFFFFF');
            // Joyful open D-smile
            g.drawPoly(0, 0, [cx - 8 * s, eyeY + 7 * s, cx + 8 * s, eyeY + 7 * s, cx + 5 * s, eyeY + 15 * s, cx - 5 * s, eyeY + 15 * s], OUTLINE);
            g.drawCircle(cx, eyeY + 12 * s, 3.2 * s, '#FF7AA2');
        } else if (expr === 'dizzy') {
            // Cute × × crossed eyes
            const d = 5.5 * s;
            for (const ex of [cx - eyeOff, cx + eyeOff]) {
                g.drawLine(ex - d, eyeY - d, ex + d, eyeY + d, OUTLINE, Math.max(2, 3 * s));
                g.drawLine(ex + d, eyeY - d, ex - d, eyeY + d, OUTLINE, Math.max(2, 3 * s));
            }
            g.drawLines(0, 0, [cx - 7 * s, eyeY + 11 * s, cx - 2 * s, eyeY + 8 * s, cx + 2 * s, eyeY + 12 * s, cx + 7 * s, eyeY + 9 * s], OUTLINE, Math.max(1.8, 2.5 * s));
        } else if (expr === 'panic') {
            // Wide white-rimmed startled eyes + little 'o' mouth!
            for (const ex of [cx - eyeOff, cx + eyeOff]) {
                g.drawCircle(ex, eyeY, 8 * s, '#FFFFFF', OUTLINE, Math.max(1.8, 2.4 * s));
                g.drawCircle(ex, eyeY, 3.2 * s, OUTLINE);
            }
            g.drawCircle(cx, eyeY + 11 * s, 4.5 * s, OUTLINE);
            g.drawCircle(cx, eyeY + 11 * s, 2.2 * s, '#FF85B3');
        } else if (expr === 'happy') {
            // Cheerful ^ ^ arched eyes + bright smile!
            for (const ex of [cx - eyeOff, cx + eyeOff]) {
                g.drawLines(0, 0, [ex - 6.5 * s, eyeY + 2 * s, ex, eyeY - 5 * s, ex + 6.5 * s, eyeY + 2 * s], OUTLINE, Math.max(2.2, 3.2 * s));
            }
            g.drawLines(0, 0, [cx - 8 * s, eyeY + 7 * s, cx, eyeY + 13 * s, cx + 8 * s, eyeY + 7 * s], OUTLINE, Math.max(2, 2.8 * s));
        } else if (blinking) {
            // Periodic soft blink (- -)
            g.drawLine(cx - eyeOff - 6 * s, eyeY, cx - eyeOff + 6 * s, eyeY, OUTLINE, Math.max(2, 3 * s));
            g.drawLine(cx + eyeOff - 6 * s, eyeY, cx + eyeOff + 6 * s, eyeY, OUTLINE, Math.max(2, 3 * s));
            g.drawLines(0, 0, [cx - 5 * s, eyeY + 8 * s, cx, eyeY + 11 * s, cx + 5 * s, eyeY + 8 * s], OUTLINE, Math.max(1.8, 2.5 * s));
        } else {
            // Classic glossy kawaii dot eyes with crisp white catchlights
            for (const ex of [cx - eyeOff, cx + eyeOff]) {
                g.drawCircle(ex, eyeY, 6.2 * s, OUTLINE);
                g.drawCircle(ex - 2 * s, eyeY - 2.2 * s, 2.4 * s, '#FFFFFF');
                g.drawCircle(ex + 2 * s, eyeY + 2 * s, 1.1 * s, '#FFFFFF');
            }
            g.drawLines(0, 0, [cx - 6 * s, eyeY + 7.5 * s, cx, eyeY + 11.5 * s, cx + 6 * s, eyeY + 7.5 * s], OUTLINE, Math.max(1.8, 2.6 * s));
        }
    }

    private _drawSparkleStar(g: Laya.Graphics, cx: number, cy: number, r: number, fill: string, core: string): void {
        const inner = r * 0.34;
        const pts = this._allocPoly(16);
        pts[0] = cx; pts[1] = cy - r;
        pts[2] = cx + inner; pts[3] = cy - inner;
        pts[4] = cx + r; pts[5] = cy;
        pts[6] = cx + inner; pts[7] = cy + inner;
        pts[8] = cx; pts[9] = cy + r;
        pts[10] = cx - inner; pts[11] = cy + inner;
        pts[12] = cx - r; pts[13] = cy;
        pts[14] = cx - inner; pts[15] = cy - inner;
        g.drawPoly(0, 0, pts, fill, OUTLINE, Math.max(1.2, r * 0.14));
        g.drawCircle(cx, cy, r * 0.25, core);
    }

    private _drawMiniCrown(g: Laya.Graphics, cx: number, cy: number, w: number, h: number): void {
        const hw = w * 0.5;
        const baseY = cy + h * 0.45;
        const pts = this._allocPoly(14);
        pts[0] = cx - hw;
        pts[1] = baseY;
        pts[2] = cx - hw * 0.86;
        pts[3] = baseY - h * 0.85;
        pts[4] = cx - hw * 0.34;
        pts[5] = baseY - h * 0.38;
        pts[6] = cx;
        pts[7] = baseY - h * 1.15;
        pts[8] = cx + hw * 0.34;
        pts[9] = baseY - h * 0.38;
        pts[10] = cx + hw * 0.86;
        pts[11] = baseY - h * 0.85;
        pts[12] = cx + hw;
        pts[13] = baseY;
        g.drawPoly(0, 0, pts, CANDY_LEMON, OUTLINE, Math.max(1.8, w * 0.08));
        g.drawCircle(cx, baseY - h * 0.38, Math.max(2, w * 0.095), CANDY_PINK);
        g.drawCircle(cx - hw * 0.48, baseY - h * 0.28, Math.max(1.4, w * 0.06), '#FFFFFF');
        g.drawCircle(cx + hw * 0.48, baseY - h * 0.28, Math.max(1.4, w * 0.06), '#FFFFFF');
    }

    /** Custom Glossy VFX: directional jelly splash droplets, crisp shock rings, golden crown bursts, wedge blade glint & 3D confetti! */
    private _drawCustomVfx(g: Laya.Graphics): void {
        // 1. Crisp thin shock rings
        for (let i = 0; i < this._shockRings.length; i++) {
            const r = this._shockRings[i];
            if (!r.active) continue;
            const ratio = r.life / r.maxLife;
            VfxDraw.withAlpha(g, ratio * 0.9, () => {
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, Math.max(1.2, r.lineW * ratio));
            });
        }

        // 1b. Golden crown burst rings for 2048 milestone ladder celebrations!
        for (let i = 0; i < this._crownRings.length; i++) {
            const cr = this._crownRings[i];
            if (!cr.active) continue;
            const ratio = cr.life / cr.maxLife;
            const alpha = Math.min(1, ratio * 1.45);
            const ringW = Math.max(2, (cr.isLegend ? 9.5 : 7.2) * ratio);
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawCircle(cr.x, cr.y, cr.r, undefined, OUTLINE, ringW + 4.5);
                g.drawCircle(cr.x, cr.y, cr.r, undefined, CANDY_LEMON, ringW);
                g.drawCircle(cr.x, cr.y, Math.max(4, cr.r - ringW * 0.45), undefined, '#FFFFFF', Math.max(1.2, ringW * 0.32));
                if (cr.isLegend) {
                    g.drawCircle(cr.x, cr.y, cr.r * 0.72, undefined, CANDY_PINK, Math.max(1.5, ringW * 0.55));
                }

                const spokeCount = cr.isLegend ? 10 : 8;
                const step = (Math.PI * 2) / spokeCount;
                for (let sIdx = 0; sIdx < spokeCount; sIdx++) {
                    const ang = cr.rot + sIdx * step;
                    const px = cr.x + Math.cos(ang) * cr.r;
                    const py = cr.y + Math.sin(ang) * cr.r;
                    if (sIdx % 2 === 0) {
                        const cScale = (cr.isLegend ? 1.15 : 0.92) * (0.65 + ratio * 0.45);
                        this._drawMiniCrown(g, px, py, 26 * cScale, 15 * cScale);
                    } else {
                        const sr = (cr.isLegend ? 13 : 10) * (0.55 + ratio * 0.55);
                        this._drawSparkleStar(g, px, py, sr, CANDY_LEMON, '#FFFFFF');
                    }
                }

                const apexScale = (cr.isLegend ? 1.55 : 1.2) * (0.7 + ratio * 0.4);
                this._drawMiniCrown(g, cr.x, cr.y - cr.r - 10 * apexScale, 36 * apexScale, 21 * apexScale);
            });
        }

        // 2. Wedge metallic slice flash
        for (let i = 0; i < this._sliceFlashes.length; i++) {
            const s = this._sliceFlashes[i];
            if (!s.active) continue;
            const ratio = s.life / s.maxLife;
            const len = 115 * (1.2 - ratio * 0.4);
            const dx = Math.sin(s.angle) * len;
            const dy = Math.cos(s.angle) * len;
            VfxDraw.withAlpha(g, ratio, () => {
                g.drawLine(s.x - dx, s.y - dy, s.x + dx, s.y + dy, '#38BDF8', 11 * ratio);
                g.drawLine(s.x - dx, s.y - dy, s.x + dx, s.y + dy, '#FFFFFF', 4.5 * ratio);
                this._drawSparkleStar(g, s.x, s.y, 26 * ratio, '#FFFFFF', '#38BDF8');
            });
        }

        // 3. Directional glossy teardrop jelly splash droplets with white specular dots!
        for (let i = 0; i < this._droplets.length; i++) {
            const d = this._droplets[i];
            if (!d.active) continue;
            const ratio = d.life / d.maxLife;
            const rad = Math.max(2.2, d.size * (0.45 + ratio * 0.65));
            const sp = Math.hypot(d.vx, d.vy) || 1;
            const ux = d.vx / sp;
            const uy = d.vy / sp;
            const nx = -uy;
            const ny = ux;
            const tailLen = rad * (1.5 + Math.min(1.6, sp * 0.004));

            VfxDraw.withAlpha(g, Math.min(1, ratio * 1.35), () => {
                // Teardrop tail pointing opposite velocity + glossy bulb head (pooled zero-GC quad!)
                g.drawPoly(
                    0,
                    0,
                    this._quadPts(
                        d.x - ux * tailLen,
                        d.y - uy * tailLen,
                        d.x + nx * rad * 0.78,
                        d.y + ny * rad * 0.78,
                        d.x + ux * rad * 0.9,
                        d.y + uy * rad * 0.9,
                        d.x - nx * rad * 0.78,
                        d.y - ny * rad * 0.78
                    ),
                    d.color,
                    OUTLINE,
                    1.4
                );
                g.drawCircle(d.x, d.y, rad * 0.86, d.color);
                // Crisp white candy gloss pinpoint dot!
                g.drawCircle(d.x - rad * 0.28, d.y - rad * 0.28, Math.max(1.2, rad * 0.3), '#FFFFFF');
            });
        }

        // 4. Tumbling 3D-flipping rainbow confetti!
        for (let i = 0; i < this._confetti.length; i++) {
            const p = this._confetti[i];
            if (!p.active) continue;
            const alpha = Math.min(1, (p.life / p.maxLife) * 2.2);
            const flipScale = Math.max(0.18, Math.abs(Math.cos(p.flip)));
            const cw = p.w;
            const ch = p.h * flipScale;
            const cos = Math.cos(p.rot);
            const sin = Math.sin(p.rot);
            const hw = cw * 0.5;
            const hh = ch * 0.5;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawPoly(
                    0,
                    0,
                    this._quadPts(
                        p.x + (-hw * cos - -hh * sin),
                        p.y + (-hw * sin + -hh * cos),
                        p.x + (hw * cos - -hh * sin),
                        p.y + (hw * sin + -hh * cos),
                        p.x + (hw * cos - hh * sin),
                        p.y + (hw * sin + hh * cos),
                        p.x + (-hw * cos - hh * sin),
                        p.y + (-hw * sin + hh * cos)
                    ),
                    p.color,
                    OUTLINE,
                    1
                );
            });
        }
    }

    // ==================== Candy-Toy Arcade UI Primitives (Mario Party × Fall Guys) ====================

    private _drawCandyPill(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        fill: string,
        lipCol: string,
        spring?: UiButtonSpring,
        opts?: { radius?: number; activeGlow?: string; borderW?: number; sheenTime?: number }
    ): { cx: number; cy: number; bx: number; by: number; sw: number; sh: number; scale: number } {
        const sp = spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const pop = Math.sin(sp.popT * Math.PI) * 0.1;
        const scale = 1 + sp.hoverT * 0.045 - sp.pressT * 0.065 + pop;
        const liftY = -sp.hoverT * 3 + sp.pressT * 4.5;
        const shakeX = Math.sin(sp.shakeT * 36) * 5 * sp.shakeT;
        const sw = w * scale;
        const sh = h * scale;
        const bx = x + (w - sw) * 0.5 + shakeX;
        const by = y + (h - sh) * 0.5 + liftY;
        const r = opts?.radius ?? sh * 0.5;
        const lipDepth = Math.max(2, 6 - sp.pressT * 4);
        const bw = opts?.borderW ?? 3.2;

        // Soft lavender-plum drop shadow
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawPath(bx, by + lipDepth + 3.5, roundRectPath(sw, sh, r), { fillStyle: OUTLINE });
        });
        // Candy-glazed 3D lower lip
        g.drawPath(bx, by + lipDepth, roundRectPath(sw, sh, r), { fillStyle: lipCol }, { strokeStyle: OUTLINE, lineWidth: bw });
        // Main candy body
        g.drawPath(bx, by, roundRectPath(sw, sh, r), { fillStyle: fill }, { strokeStyle: opts?.activeGlow ?? OUTLINE, lineWidth: bw });
        // Optional animated diagonal sheen sweep for Primary CTAs
        if (opts?.sheenTime !== undefined) {
            const phase = (opts.sheenTime * 0.6) % 2.2;
            if (phase < 1.0) {
                const skew = Math.min(24, sh * 0.36);
                const bandW = Math.min(38, sw * 0.16);
                const rawX = bx - skew + (sw + skew * 2 - bandW) * phase;
                const insetX = Math.min(r * 0.5, 16);
                const xTL = clamp(rawX + skew * 0.5, bx + insetX, bx + sw - insetX);
                const xTR = clamp(rawX + skew * 0.5 + bandW, xTL, bx + sw - insetX);
                const xBL = clamp(rawX - skew * 0.5, bx + insetX, bx + sw - insetX);
                const xBR = clamp(rawX - skew * 0.5 + bandW, xBL, bx + sw - insetX);
                if (xTR - xTL > 3 || xBR - xBL > 3) {
                    VfxDraw.withAlpha(g, 0.32 * Math.sin(phase * Math.PI), () => {
                        g.drawPoly(0, 0, this._quadPts(xTL, by + 3, xTR, by + 3, xBR, by + sh - 3, xBL, by + sh - 3), '#FFFFFF');
                    });
                }
            }
        }
        // Signature top-left white gloss bean highlight!
        const beanW = Math.min(34, sw * 0.22);
        const beanH = Math.min(10, sh * 0.18);
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawPath(bx + Math.max(12, r * 0.45), by + 5.5, roundRectPath(beanW, beanH, beanH * 0.5), { fillStyle: '#FFFFFF' });
            g.drawCircle(bx + Math.max(12, r * 0.45) + beanW + 6, by + 5.5 + beanH * 0.5, beanH * 0.38, '#FFFFFF');
        });

        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, bx, by, sw, sh, scale };
    }

    private _drawCandyCircle(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        fill: string,
        lipCol: string,
        spring?: UiButtonSpring
    ): { cx: number; cy: number; r: number } {
        const sp = spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const pop = Math.sin(sp.popT * Math.PI) * 0.11;
        const scale = 1 + sp.hoverT * 0.065 - sp.pressT * 0.08 + pop;
        const liftY = -sp.hoverT * 2.5 + sp.pressT * 4;
        const rr = r * scale;
        const y = cy + liftY;
        const lip = Math.max(2, 5.5 - sp.pressT * 3.5);

        VfxDraw.withAlpha(g, 0.22, () => g.drawCircle(cx, y + lip + 3, rr, OUTLINE));
        g.drawCircle(cx, y + lip, rr, lipCol, OUTLINE, 3);
        g.drawCircle(cx, y, rr, fill, OUTLINE, 3);
        // Glossy top-left candy bean dot
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawCircle(cx - rr * 0.34, y - rr * 0.36, rr * 0.22, '#FFFFFF');
            g.drawCircle(cx - rr * 0.06, y - rr * 0.5, rr * 0.1, '#FFFFFF');
        });
        return { cx, cy: y, r: rr };
    }

    private _drawCandyCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        lipCol: string
    ): void {
        VfxDraw.withAlpha(g, 0.25, () => {
            g.drawPath(x, y + 12, roundRectPath(w, h, r), { fillStyle: OUTLINE });
        });
        g.drawPath(x, y + 7, roundRectPath(w, h, r), { fillStyle: lipCol }, { strokeStyle: OUTLINE, lineWidth: 3.8 });
        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: CREAM }, { strokeStyle: OUTLINE, lineWidth: 3.8 });
        // Glossy top-left candy highlight bean on card rim
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawPath(x + 22, y + 8, roundRectPath(52, 10, 5), { fillStyle: '#FFFFFF' });
            g.drawCircle(x + 84, y + 13, 4.5, '#FFFFFF');
        });
    }

    private _drawIcon(g: Laya.Graphics, id: UiIconId, cx: number, cy: number, size: number, tint?: string | null): void {
        if (UiIconAtlas.draw(g, id, cx, cy, size, 1, 0, tint ?? null)) return;
        // Clean vector fallback for headless / pre-load frames
        const r = size * 0.45;
        if (id === 'coin') UiIcons.drawCoin(g, cx, cy, r);
        else if (id === 'flag') UiIcons.drawFlag(g, cx, cy, r, CANDY_PINK);
        else if (id === 'crown') UiIcons.drawCrown(g, cx, cy, r, CANDY_LEMON, OUTLINE);
        else if (id === 'star') UiIcons.drawStar(g, cx, cy, r, true, OUTLINE, CANDY_LEMON);
        else if (id === 'portal') UiIcons.drawPortalIcon(g, cx, cy, r, CANDY_GRAPE);
        else if (id === 'sound_on') UiIcons.drawSound(g, cx, cy, r, false, OUTLINE);
        else if (id === 'sound_off') UiIcons.drawSound(g, cx, cy, r, true, OUTLINE);
        else if (id === 'play') UiIcons.drawPlay(g, cx, cy, r, '#FFFFFF', OUTLINE);
        else if (id === 'reset') UiIcons.drawReset(g, cx, cy, r, '#FFFFFF');
        else if (id === 'close') UiIcons.drawClose(g, cx, cy, r, '#FFFFFF');
        else if (id === 'shield') UiIcons.drawShield(g, cx, cy, r, '#FFFFFF', OUTLINE);
        else if (id === 'flame') UiIcons.drawFlame(g, cx, cy, r, CANDY_ORANGE);
        else if (id === 'bolt') UiIcons.drawBolt(g, cx, cy, r, CANDY_LEMON);
        else if (id === 'warning') UiIcons.drawWarningTri(g, cx, cy, r, CANDY_ORANGE);
    }

    private _drawVectorCheck(g: Laya.Graphics, cx: number, cy: number, r: number, color: string): void {
        g.drawLines(0, 0, [cx - r * 0.65, cy, cx - r * 0.15, cy + r * 0.55, cx + r * 0.72, cy - r * 0.52], color, 3.4);
    }

    /** Razor-sharp dark-plum (#2D144D) outlined float pop text (bypasses thin stroke clamping for bright runways). */
    private _drawOutlinedFloatText(
        g: Laya.Graphics,
        text: string,
        x: number,
        y: number,
        size: number,
        fillColor: string,
        lineWidth = 4
    ): void {
        VfxDraw.ensureLayaTextMetricsFix();
        const fontStr = `bold ${Math.round(size)}px ${VfxDraw.getSystemFontFamily()}`;
        VfxDraw.withAlpha(g, 0.34, () => {
            g.fillBorderText(text, x, y + 2.5, fontStr, OUTLINE, 'center', lineWidth, OUTLINE);
        });
        g.fillBorderText(text, x, y, fontStr, fillColor, 'center', lineWidth, OUTLINE);
    }

    /** Crisp marshmallow toast pills & high-contrast outlined floating arcade callouts rendered cleanly ABOVE cubes on HUD layer. */
    private _updateAndDrawToasts(g: Laya.Graphics, dt: number): void {
        for (let i = this._floats.length - 1; i >= 0; i--) {
            const f = this._floats[i];
            f.life -= dt;
            if (f.life <= 0) {
                this._floats.splice(i, 1);
                continue;
            }
            f.y += f.vy * dt;
            f.vy *= Math.pow(0.28, dt);
            const alpha = clamp((f.life / f.maxLife) * 1.85, 0, 1);
            VfxDraw.withAlpha(g, alpha, () => {
                if (f.pill) {
                    let units = 0;
                    for (let k = 0; k < f.text.length; k++) {
                        units += f.text.charCodeAt(k) > 255 ? 1.0 : 0.6;
                    }
                    const pw = Math.max(132, Math.round(units * f.size + 42));
                    const ph = Math.round(f.size + 22);
                    const px = clamp(f.x - pw * 0.5, 22, W - pw - 22);
                    const py = f.y - ph * 0.5;
                    const box = this._drawCandyPill(g, px, py, pw, ph, CREAM, f.lipColor, undefined, { borderW: 2.6 });
                    VfxDraw.drawText(
                        g,
                        f.text,
                        box.cx,
                        box.cy - f.size * 0.54,
                        `bold ${Math.round(f.size)}px PingFang SC`,
                        f.color,
                        'transparent',
                        0,
                        'center'
                    );
                } else {
                    this._drawOutlinedFloatText(g, f.text, f.x, f.y, f.size, f.color, f.strokeW);
                }
            });
        }
    }

    // ==================== HUD & Overlays ====================

    private _drawCliffDangerEdge(g: Laya.Graphics): void {
        if (this._cliffDanger <= 0.12 || this._phase !== 'run' || this._isFever) return;
        VfxDraw.withAlpha(g, this._cliffDanger * 0.36, () => {
            g.drawRect(0, 0, 22, H, '#FF4D8D');
            g.drawRect(W - 22, 0, 22, H, '#FF4D8D');
        });
    }

    private _drawFeverEdgeGlow(g: Laya.Graphics): void {
        if (!this._isFever || this._phase !== 'run') return;
        const col = RAINBOW_COLS[Math.floor(this._time * 10) % RAINBOW_COLS.length];
        VfxDraw.withAlpha(g, 0.28 + Math.sin(this._time * 14) * 0.1, () => {
            g.drawRect(0, 0, 14, H, col);
            g.drawRect(W - 14, 0, 14, H, col);
        });
    }

    private _drawHud(g: Laya.Graphics): void {
        // 1. Coin Pill (top-left is 100% clear! Smooth rolling coin counter + pop bounce!)
        const coinT = Math.min(1, this._coinPopTimer / 0.3);
        const coinPulse = this._coinPopTimer > 0 ? Math.sin(coinT * Math.PI) * 0.08 : 0;
        this._coinSpring.popT = coinPulse * 4;
        const coinBox = this._drawCandyPill(g, 18, 22, 152, 56, CREAM, CANDY_LEMON_LIP, this._coinSpring);
        this._drawIcon(g, 'coin', coinBox.bx + 28, coinBox.cy, 30);
        VfxDraw.drawText(
            g,
            `${Math.round(this._displayCoins)}`,
            coinBox.bx + 48,
            coinBox.cy - 13,
            'bold 23px PingFang SC',
            OUTLINE,
            'transparent',
            0,
            'left'
        );
        if (this._phase === 'run' && this._model.runCash > 0) {
            const rc = this._drawCandyPill(g, 24, 86, 114, 30, '#ECFDF5', CANDY_MINT_LIP, undefined, { borderW: 2.2 });
            VfxDraw.drawText(g, `+${this._model.runCash}`, rc.cx, rc.cy - 9, 'bold 16px PingFang SC', '#0F766E', 'transparent', 0, 'center');
        }

        // 2. Stage / Endless Candy Pill with integrated slim rainbow progress bar + sliding mini jelly marker!
        const stageLip = this._isFever ? CANDY_PINK_LIP : this._model.endlessMode ? CANDY_GRAPE_LIP : CANDY_SKY_LIP;
        const stageBox = this._drawCandyPill(g, 180, 22, 298, 56, CREAM, stageLip);
        if (!this._model.endlessMode) {
            this._drawIcon(g, 'flag', stageBox.bx + 26, stageBox.by + 19, 22);
            VfxDraw.drawText(
                g,
                `第 ${this._model.level} 关`,
                stageBox.cx + 8,
                stageBox.by + 7,
                'bold 20px PingFang SC',
                OUTLINE,
                'transparent',
                0,
                'center'
            );
            // Integrated slim rainbow progress bar
            const prog = clamp(this._z / this._trackLen, 0, 1);
            const barX = stageBox.bx + 22;
            const barY = stageBox.by + 36;
            const barW = stageBox.sw - 44;
            const barH = 11;
            g.drawPath(barX, barY, roundRectPath(barW, barH, 5.5), { fillStyle: '#E2E8F0' }, { strokeStyle: OUTLINE, lineWidth: 1.8 });
            const innerW = barW - 3;
            const fillW = innerW * prog;
            if (fillW > 3) {
                // Progressive candy rainbow bands unveiled cleanly from left to right!
                const segs = 5;
                const fullSegW = innerW / segs;
                for (let sIdx = 0; sIdx < segs; sIdx++) {
                    const sx0 = sIdx * fullSegW;
                    if (sx0 >= fillW) break;
                    const sw = Math.min(fullSegW + (sIdx < segs - 1 ? 1.5 : 0), fillW - sx0);
                    if (sw > 1) {
                        g.drawPath(
                            barX + 1.5 + sx0,
                            barY + 1.5,
                            roundRectPath(sw, barH - 3, 3.5),
                            { fillStyle: RAINBOW_COLS[sIdx % RAINBOW_COLS.length] }
                        );
                    }
                }
            }
            // Sliding mini jelly cube marker!
            const mx = barX + prog * barW;
            const liveVal = this._cubes[0]?.value ?? 2;
            const mCol = getTierColors(liveVal).front;
            g.drawPath(mx - 7, barY - 4, roundRectPath(14, 15, 4), { fillStyle: mCol }, { strokeStyle: OUTLINE, lineWidth: 1.8 });
            g.drawCircle(mx - 2.5, barY - 0.5, 1.8, '#FFFFFF');
        } else {
            this._drawIcon(g, 'crown', stageBox.bx + 26, stageBox.by + 19, 22);
            VfxDraw.drawText(
                g,
                `无尽 · 最高 ${format2048Display(this._model.endlessBest)}`,
                stageBox.cx + 10,
                stageBox.by + 7,
                'bold 19px PingFang SC',
                OUTLINE,
                'transparent',
                0,
                'center'
            );
            const distM = Math.floor(this._z / 12);
            const barX = stageBox.bx + 22;
            const barY = stageBox.by + 36;
            const barW = stageBox.sw - 44;
            g.drawPath(barX, barY, roundRectPath(barW, 10, 5), { fillStyle: '#EDE9FE' }, { strokeStyle: OUTLINE, lineWidth: 1.6 });
            const pulseProg = (distM % 200) / 200;
            if (pulseProg > 0.03) {
                g.drawPath(barX + 1.5, barY + 1.5, roundRectPath((barW - 3) * pulseProg, 7, 3.5), { fillStyle: CANDY_GRAPE });
            }
        }

        // 3. Circular PNG Arcade Buttons (WeChat safe-area offset below capsule + red-dot affordable Shop badge!)
        const topBtns = this._getTopRightBtnLayout();
        const shopBtn = this._drawCandyCircle(g, topBtns.shopX, topBtns.y, 26, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('hud_shop'));
        this._drawIcon(g, 'star', shopBtn.cx, shopBtn.cy, 27);
        if (this._hasAffordableShopItem() && !this._shopOpen) {
            const dotR = 8 + Math.sin(this._time * 7) * 1.2;
            g.drawCircle(shopBtn.cx + 18, shopBtn.cy - 18, dotR, '#EF4444', '#FFFFFF', 2.4);
        }

        if (topBtns.modeX !== null) {
            const modeBtn = this._drawCandyCircle(
                g,
                topBtns.modeX,
                topBtns.y,
                26,
                this._model.endlessMode ? CANDY_MINT : CANDY_GRAPE,
                this._model.endlessMode ? CANDY_MINT_LIP : CANDY_GRAPE_LIP,
                this._uiState.getSpring('hud_mode')
            );
            this._drawIcon(g, this._model.endlessMode ? 'flag' : 'portal', modeBtn.cx, modeBtn.cy, 26);
        }

        const muteBtn = this._drawCandyCircle(
            g,
            topBtns.muteX,
            topBtns.y,
            26,
            this._model.muted ? '#E2E8F0' : CANDY_SKY,
            this._model.muted ? '#94A3B8' : CANDY_SKY_LIP,
            this._uiState.getSpring('hud_mute')
        );
        this._drawIcon(g, this._model.muted ? 'sound_off' : 'sound_on', muteBtn.cx, muteBtn.cy, 26);

        // 4. Sugar Fever / Combo Decay Timer Pill (aligned strictly to x=180, w=298 so WeChat top-right buttons NEVER overlap!)
        if (this._phase === 'run') {
            let subPillBottomY = 82;
            if (this._isFever) {
                const effFeverDur = this._model.getFeverDuration(FEVER_DURATION);
                const ratio = clamp(this._feverTimer / Math.max(0.1, effFeverDur), 0, 1);
                const fCol = RAINBOW_COLS[Math.floor(this._time * 8) % RAINBOW_COLS.length];
                const fBox = this._drawCandyPill(g, 180, 90, 298, 42, fCol, CANDY_PINK_LIP);
                this._drawIcon(g, 'flame', fBox.bx + 24, fBox.cy - 2, 22);
                this._drawIcon(g, 'star', fBox.bx + fBox.sw - 24, fBox.cy - 2, 20);
                VfxDraw.drawText(g, 'SUGAR FEVER ×2', fBox.cx, fBox.by + 6, 'bold 17.5px PingFang SC', '#FFFFFF', OUTLINE, 2.5, 'center');
                // Fever drain bar
                g.drawPath(fBox.bx + 42, fBox.by + 30, roundRectPath(fBox.sw - 84, 7, 3.5), { fillStyle: OUTLINE });
                g.drawPath(fBox.bx + 43.5, fBox.by + 31.5, roundRectPath(Math.max(4, (fBox.sw - 87) * ratio), 4, 2), { fillStyle: CANDY_LEMON });
                subPillBottomY = 140;
            } else if (this._model.mergeChain >= 1 && this._comboTimer > 0) {
                const decayRatio = clamp(this._comboTimer / COMBO_DECAY_MAX, 0, 1);
                const cBox = this._drawCandyPill(g, 180, 90, 298, 38, CREAM, CANDY_ORANGE_LIP);
                this._drawIcon(g, 'bolt', cBox.bx + 22, cBox.cy - 2, 20);
                VfxDraw.drawText(
                    g,
                    `连击 ×${this._model.mergeChain}`,
                    cBox.bx + 40,
                    cBox.by + 5,
                    'bold 17px PingFang SC',
                    OUTLINE,
                    'transparent',
                    0,
                    'left'
                );
                // 4 Fever charge pips on the right
                for (let p = 0; p < FEVER_CHAIN_REQ; p++) {
                    const px = cBox.bx + 178 + p * 23;
                    const lit = p < this._model.mergeChain;
                    g.drawCircle(px, cBox.by + 15, 7, lit ? CANDY_PINK : '#E2E8F0', OUTLINE, 1.8);
                }
                // Visible 3.5s combo decay timer strip
                const bw = cBox.sw - 40;
                g.drawPath(cBox.bx + 20, cBox.by + 27, roundRectPath(bw, 6, 3), { fillStyle: '#E2E8F0' });
                g.drawPath(cBox.bx + 20, cBox.by + 27, roundRectPath(Math.max(4, bw * decayRatio), 6, 3), { fillStyle: CANDY_ORANGE });
                subPillBottomY = 136;
            }

            // Sleek Next Boss Wall Chip near stage progress bar (strictly inside x=228..430!)
            if (!this._model.endlessMode) {
                const aliveNow = this._fillAliveScratch();
                const curVal =
                    aliveNow.length >= 2
                        ? JellyRunModel.combineSplitValues(aliveNow[0].value, aliveNow[1].value)
                        : aliveNow[0]?.value ?? 2;
                let nextWall = 0;
                for (let w = 0; w < BOSS_WALL_THRESHOLDS.length; w++) {
                    if (BOSS_WALL_THRESHOLDS[w] > curVal) {
                        nextWall = BOSS_WALL_THRESHOLDS[w];
                        break;
                    }
                }
                const chipY = subPillBottomY + 4;
                const chipW = 196;
                const chipX = 180 + (298 - chipW) * 0.5;
                const allBroken = nextWall === 0;
                const chipBox = this._drawCandyPill(
                    g,
                    chipX,
                    chipY,
                    chipW,
                    28,
                    allBroken ? '#FEF9C3' : '#FFFDF7',
                    allBroken ? CANDY_LEMON_LIP : CANDY_SKY_LIP,
                    undefined,
                    { borderW: 2.0 }
                );
                const chipLabel = allBroken ? '全壁垒可击碎!' : `下道壁垒: ${format2048Display(nextWall)}`;
                VfxDraw.drawText(
                    g,
                    chipLabel,
                    chipBox.cx,
                    chipBox.cy - 8.5,
                    'bold 14.5px PingFang SC',
                    allBroken ? '#B45309' : OUTLINE,
                    'transparent',
                    0,
                    'center'
                );
            }
        }

        // 5. Ready Overlay: Glossy Title Emblem + Visual Swipe Cues + Unmistakable Primary CTA Pill!
        if (this._phase === 'ready' && !this._shopOpen) {
            const bob = Math.sin(this._time * 3.2) * 7;
            // Glossy Candy Title Emblem
            const emX = 114;
            const emY = 278 + bob;
            const emW = 492;
            const emH = 148;
            this._drawCandyCard(g, emX, emY, emW, emH, 34, CANDY_PINK);

            // Crown star accent on top of title emblem
            this._drawIcon(g, 'crown', W * 0.5, emY - 8, 44);
            VfxDraw.drawText(g, 'JELLY RUN', W * 0.5, emY + 26, 'bold 54px PingFang SC', CANDY_PINK, OUTLINE, 5, 'center');
            // 2048 candy pill badge
            this._drawCandyPill(g, W * 0.5 - 78, emY + 90, 156, 40, CANDY_LEMON, CANDY_ORANGE_LIP);
            VfxDraw.drawText(g, '2048', W * 0.5, emY + 96, 'bold 26px PingFang SC', OUTLINE, 'transparent', 0, 'center');

            // Minimal Visual Swipe-Hint Pill (left/right animated knob + crisp vector arrows — zero paragraph!)
            const hintY = 486;
            this._drawCandyPill(g, W * 0.5 - 124, hintY, 248, 58, CREAM, CANDY_SKY_LIP);
            const slideX = W * 0.5 + Math.sin(this._time * 3.8) * 58;
            // Track groove inside swipe pill
            g.drawPath(W * 0.5 - 78, hintY + 23, roundRectPath(156, 12, 6), { fillStyle: '#E0F2FE' }, { strokeStyle: '#93C5FD', lineWidth: 1.5 });
            // Left & right candy arrows
            g.drawPoly(0, 0, [W * 0.5 - 98, hintY + 29, W * 0.5 - 82, hintY + 18, W * 0.5 - 82, hintY + 40], CANDY_SKY, OUTLINE, 2);
            g.drawPoly(0, 0, [W * 0.5 + 98, hintY + 29, W * 0.5 + 82, hintY + 18, W * 0.5 + 82, hintY + 40], CANDY_SKY, OUTLINE, 2);
            // Animated glossy candy thumb orb
            g.drawCircle(slideX, hintY + 29, 15, CANDY_PINK, OUTLINE, 2.8);
            g.drawCircle(slideX - 5, hintY + 24, 4.2, '#FFFFFF');

            // Compact split/merge vertical swipe gesture cue pill right below
            const splitCueY = hintY + 70;
            const cueBox = this._drawCandyPill(g, W * 0.5 - 144, splitCueY, 288, 44, CREAM, CANDY_ORANGE_LIP, undefined, { borderW: 2.5 });
            const cuePulse = Math.sin(this._time * 4.5) * 2.5;
            // Mini down arrow (split)
            const dAx = cueBox.bx + 34;
            const dAy = cueBox.cy + cuePulse;
            g.drawPoly(0, 0, [dAx - 8, dAy - 5, dAx + 8, dAy - 5, dAx, dAy + 6], CANDY_ORANGE, OUTLINE, 1.8);
            VfxDraw.drawText(g, '下滑分裂', cueBox.bx + 90, cueBox.cy - 10, 'bold 17px PingFang SC', OUTLINE, 'transparent', 0, 'center');
            // Center dot divider
            g.drawCircle(cueBox.cx, cueBox.cy, 3, '#CBD5E1');
            // Mini up arrow (merge)
            const uAx = cueBox.cx + 22;
            const uAy = cueBox.cy - cuePulse;
            g.drawPoly(0, 0, [uAx - 8, uAy + 5, uAx + 8, uAy + 5, uAx, uAy - 6], CANDY_MINT, OUTLINE, 1.8);
            VfxDraw.drawText(g, '上滑合体', cueBox.cx + 78, cueBox.cy - 10, 'bold 17px PingFang SC', OUTLINE, 'transparent', 0, 'center');

            // Unmistakable Glossy Primary CTA: 开始冲刺 (breathing pulse + diagonal sheen sweep!)
            const ctaSp = this._uiState.getSpring('ready_start');
            const breathe = Math.sin(this._time * 4.2) * 0.025;
            const bw = READY_CTA_W * (1 + breathe);
            const bh = READY_CTA_H * (1 + breathe);
            const bx = W * 0.5 - bw * 0.5;
            const by = READY_CTA_Y + (READY_CTA_H - bh) * 0.5;
            const startBtn = this._drawCandyPill(g, bx, by, bw, bh, CANDY_MINT, CANDY_MINT_LIP, ctaSp, {
                sheenTime: this._time,
                borderW: 3.6,
            });
            this._drawIcon(g, 'play', startBtn.bx + 54, startBtn.cy, 32);
            VfxDraw.drawText(g, '开始冲刺', startBtn.cx + 14, startBtn.cy - 17, 'bold 32px PingFang SC', '#FFFFFF', OUTLINE, 3.2, 'center');
        }

        // 6. Finish Ramp Timing Bar & Bottom Thumb-Zone Split/Merge Toy Pill (cleanly right of bottom-left #hub-back!)
        if (this._phase === 'run' && !this._shopOpen) {
            const inTimingWindow = this._isInFinishTimingWindow();

            if (inTimingWindow) {
                // Crisp forgiving-tap cue above timing bar
                VfxDraw.drawText(g, '点击任意处锁定黄金起跳!', W * 0.5, 1034, 'bold 21px PingFang SC', CANDY_LEMON, OUTLINE, 3, 'center');

                // Glossy Candy Finish Timing Bar (Coral Miss | Warm Orange +1 | Gold Center +2)
                const bx = 140;
                const by = 1068;
                const bw = 440;
                const bh = 44;
                g.drawPath(bx, by + 5, roundRectPath(bw, bh, 22), { fillStyle: OUTLINE });
                g.drawPath(bx, by, roundRectPath(bw, bh, 22), { fillStyle: '#FCA5A5' }, { strokeStyle: OUTLINE, lineWidth: 3.2 });
                // Warm edge zone (0.5 ± 0.24 => width 0.48)
                const warmW = bw * 0.48;
                g.drawPath(bx + (bw - warmW) * 0.5, by + 3, roundRectPath(warmW, bh - 6, 16), { fillStyle: CANDY_ORANGE });
                // Gold sweet center zone (0.5 ± 0.11 => width 0.22)
                const goldW = bw * 0.22;
                g.drawPath(bx + (bw - goldW) * 0.5, by + 3, roundRectPath(goldW, bh - 6, 12), { fillStyle: CANDY_LEMON });
                // Sliding glossy pointer
                const px = bx + 16 + this._sprintCursor * (bw - 32);
                g.drawPath(px - 8, by - 7, roundRectPath(16, bh + 14, 8), { fillStyle: '#FFFFFF' }, { strokeStyle: OUTLINE, lineWidth: 3 });
                g.drawCircle(px, by + bh * 0.5, 5, CANDY_PINK);

                // Tactile Launch Toy Pill
                const btn = this._drawCandyPill(g, 170, 1140, 380, 84, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('split_btn'));
                this._drawIcon(g, 'bolt', btn.bx + 54, btn.cy, 34);
                VfxDraw.drawText(g, '黄金起跳!', btn.cx + 12, btn.cy - 16, 'bold 30px PingFang SC', '#FFFFFF', OUTLINE, 3, 'center');
            } else {
                const aliveHud = this._fillAliveScratch();
                const hasUnequalPair = aliveHud.length === 2 && aliveHud[0].value !== aliveHud[1].value;
                const isSplit = this._splitHeld;
                const showUnequalCue = hasUnequalPair && !isSplit;
                const fill = showUnequalCue ? CANDY_SKY : isSplit ? CANDY_MINT : CANDY_ORANGE;
                const lip = showUnequalCue ? CANDY_SKY_LIP : isSplit ? CANDY_MINT_LIP : CANDY_ORANGE_LIP;
                const btn = this._drawCandyPill(g, 170, 1140, 380, 84, fill, lip, this._uiState.getSpring('split_btn'));

                if (showUnequalCue) {
                    this._drawSparkleStar(g, btn.bx + 48, btn.cy, 15, CANDY_LEMON, '#FFFFFF');
                    VfxDraw.drawText(
                        g,
                        '对齐同数自动合体',
                        btn.cx + 18,
                        btn.cy - 14,
                        'bold 26px PingFang SC',
                        '#FFFFFF',
                        OUTLINE,
                        3,
                        'center'
                    );
                } else {
                    // Crisp vector split (< >) or merge (> <) arrows + concise label
                    const ax = btn.bx + 62;
                    const ay = btn.cy;
                    if (isSplit) {
                        g.drawPoly(0, 0, [ax - 22, ay - 11, ax - 5, ay, ax - 22, ay + 11], '#FFFFFF', OUTLINE, 2.2);
                        g.drawPoly(0, 0, [ax + 22, ay - 11, ax + 5, ay, ax + 22, ay + 11], '#FFFFFF', OUTLINE, 2.2);
                    } else {
                        g.drawPoly(0, 0, [ax - 6, ay - 11, ax - 23, ay, ax - 6, ay + 11], '#FFFFFF', OUTLINE, 2.2);
                        g.drawPoly(0, 0, [ax + 6, ay - 11, ax + 23, ay, ax + 6, ay + 11], '#FFFFFF', OUTLINE, 2.2);
                    }
                    VfxDraw.drawText(
                        g,
                        isSplit ? '合二为一' : '一分为二',
                        btn.cx + 22,
                        btn.cy - 16,
                        'bold 30px PingFang SC',
                        '#FFFFFF',
                        OUTLINE,
                        3,
                        'center'
                    );
                }
            }
        }
    }

    /** Marshmallow Shop Card with LIVE wobbling 3D jelly cube previews + clean Permanent Upgrades divider! */
    private _drawShop(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.52, () => g.drawRect(0, 0, W, H, OUTLINE));
        this._drawCandyCard(g, SHOP_CARD_X, SHOP_CARD_Y, SHOP_CARD_W, SHOP_CARD_H, 34, CANDY_SKY);

        const hdrY = SHOP_CARD_Y + 45;
        // Header
        this._drawIcon(g, 'star', 92, hdrY, 32);
        VfxDraw.drawText(g, '果冻工坊', 118, hdrY - 16, 'bold 30px PingFang SC', OUTLINE, 'transparent', 0, 'left');

        // Header rolling coin balance pill
        const bal = this._drawCandyPill(g, 434, hdrY - 24, 148, 46, '#FEF9C3', CANDY_LEMON_LIP);
        this._drawIcon(g, 'coin', bal.bx + 24, bal.cy, 24);
        VfxDraw.drawText(g, `${Math.round(this._displayCoins)}`, bal.bx + 42, bal.cy - 11, 'bold 20px PingFang SC', OUTLINE, 'transparent', 0, 'left');

        // Close button
        const cls = this._drawCandyCircle(g, 634, hdrY, 25, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('shop_close'));
        this._drawIcon(g, 'close', cls.cx, cls.cy, 24);

        // 2x2 Skin Tiles with LIVE 3D wobbling jelly cubes!
        for (let i = 0; i < JELLY_SKINS.length; i++) {
            const skin = JELLY_SKINS[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = 74 + col * 296;
            const cy = SHOP_SKIN_TOP + row * SHOP_SKIN_ROW_STEP;
            const owned = this._model.ownedSkins.includes(skin.id);
            const active = this._model.equippedSkin === skin.id;
            const sp = this._uiState.getSpring(`skin_${i}`);

            const tileFill = active ? '#ECFDF5' : '#FFF8F0';
            const tileLip = active ? CANDY_MINT_LIP : '#E2D4F0';
            const tile = this._drawCandyPill(g, cx, cy, 276, SHOP_SKIN_H, tileFill, tileLip, sp, {
                radius: 26,
                activeGlow: active ? CANDY_MINT : undefined,
            });

            // Soft pastel stage spotlight behind live 3D preview cube
            const stageY = tile.by + 128;
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawPoly(0, 0, this._ellipsePts(tile.cx, stageY + 12, 58, 16, 14), OUTLINE);
            });

            // LIVE WOBBLING 3D JELLY CUBE PREVIEW!
            const wobSx = 1 + Math.sin(this._time * 4.2 + i * 1.4) * 0.075;
            const wobShear = Math.sin(this._time * 2.8 + i * 1.9) * 0.14;
            const wobBank = Math.sin(this._time * 2.4 + i) * 5;
            const previewVal = skin.id === 'gold' ? 2048 : skin.id === 'rainbow' ? 512 : skin.id === 'watermelon' ? 128 : 64;
            const previewExpr: CubeExpr = active ? 'happy' : 'normal';
            const previewBlink = Math.sin(this._time * 1.4 + i * 2.1) > 0.96;

            this._drawJellyCube(
                g,
                tile.cx,
                stageY,
                84,
                previewVal,
                wobSx,
                wobShear,
                wobBank,
                col === 0 ? -0.32 : 0.32,
                true,
                skin.id,
                previewExpr,
                previewBlink,
                0,
                'none'
            );

            // Skin name & concise perk line
            VfxDraw.drawText(g, skin.name, tile.cx, tile.by + 156, 'bold 23px PingFang SC', OUTLINE, 'transparent', 0, 'center');
            VfxDraw.drawText(g, skin.desc, tile.cx, tile.by + 188, 'bold 14px PingFang SC', '#645480', 'transparent', 0, 'center');

            // Action button pill at tile bottom (high-contrast locked price pills!)
            const affordable = this._model.coins >= skin.price;
            const btnFill = active ? CANDY_MINT : owned ? CANDY_SKY : affordable ? '#FEF3C7' : '#EDE9FE';
            const btnLip = active ? CANDY_MINT_LIP : owned ? CANDY_SKY_LIP : affordable ? '#F59E0B' : '#A78BFA';
            const b = this._drawCandyPill(g, tile.bx + 20, tile.by + 228, tile.sw - 40, 52, btnFill, btnLip);

            if (active) {
                this._drawVectorCheck(g, b.cx - 46, b.cy, 11, '#FFFFFF');
                VfxDraw.drawText(g, '已装备', b.cx + 10, b.cy - 12, 'bold 20px PingFang SC', '#FFFFFF', OUTLINE, 2, 'center');
            } else if (owned) {
                VfxDraw.drawText(g, '装备', b.cx, b.cy - 12, 'bold 21px PingFang SC', '#FFFFFF', OUTLINE, 2, 'center');
            } else {
                this._drawIcon(g, 'coin', b.cx - 42, b.cy, 25);
                VfxDraw.drawText(g, `${skin.price}`, b.cx + 10, b.cy - 12, 'bold 22px PingFang SC', OUTLINE, 'transparent', 0, 'center');
            }
        }

        // Clean Ceremonial Section Divider: ━━ 永久强化 ━━
        const divY = SHOP_UPG_TOP - 28;
        VfxDraw.withAlpha(g, 0.38, () => {
            g.drawLine(82, divY, W * 0.5 - 78, divY, OUTLINE, 2.4);
            g.drawLine(W * 0.5 + 78, divY, W - 82, divY, OUTLINE, 2.4);
        });
        g.drawCircle(W * 0.5 - 70, divY, 3.5, CANDY_PINK);
        g.drawCircle(W * 0.5 + 70, divY, 3.5, CANDY_PINK);
        VfxDraw.drawText(g, '永久强化', W * 0.5, divY - 10, 'bold 18px PingFang SC', '#645480', 'transparent', 0, 'center');

        // Permanent Coin Upgrades Row (Start Value / Fever Duration / Coin Boost!)
        for (let u = 0; u < JELLY_UPGRADES.length; u++) {
            const upg = JELLY_UPGRADES[u];
            const lv = this._model.upgrades[upg.id] ?? 0;
            const maxed = lv >= upg.maxLevel;
            const cost = this._model.getUpgradeCost(upg.id);
            const afford = !maxed && this._model.coins >= cost;
            const ux = 74 + u * 194;
            const uy = SHOP_UPG_TOP;
            const tile = this._drawCandyPill(
                g,
                ux,
                uy,
                184,
                134,
                maxed ? '#ECFDF5' : afford ? '#FEF9C3' : '#F3E8FF',
                maxed ? CANDY_MINT_LIP : afford ? '#F59E0B' : '#C4B5FD',
                this._uiState.getSpring(`upg_${upg.id}`),
                { radius: 22 }
            );
            VfxDraw.drawText(g, `${upg.name} Lv.${lv}`, tile.cx, tile.by + 16, 'bold 18px PingFang SC', OUTLINE, 'transparent', 0, 'center');
            VfxDraw.drawText(g, upg.shortDesc, tile.cx, tile.by + 46, 'bold 14px PingFang SC', '#645480', 'transparent', 0, 'center');
            const btn = this._drawCandyPill(
                g,
                tile.bx + 14,
                tile.by + 74,
                tile.sw - 28,
                44,
                maxed ? CANDY_MINT : afford ? CANDY_PINK : '#DDD6FE',
                maxed ? CANDY_MINT_LIP : afford ? CANDY_PINK_LIP : '#A78BFA'
            );
            if (maxed) {
                VfxDraw.drawText(g, '已满级', btn.cx, btn.cy - 11, 'bold 18px PingFang SC', '#FFFFFF', OUTLINE, 2, 'center');
            } else {
                this._drawIcon(g, 'coin', btn.cx - 32, btn.cy, 22);
                VfxDraw.drawText(
                    g,
                    `${cost}`,
                    btn.cx + 12,
                    btn.cy - 11,
                    'bold 19px PingFang SC',
                    afford ? '#FFFFFF' : OUTLINE,
                    afford ? OUTLINE : 'transparent',
                    afford ? 2 : 0,
                    'center'
                );
            }
        }
    }

    /** Compact Glossy Candy Victory Card with Dynamic 1-3★ Pop Rating & Strict 1-CTA Hierarchy! */
    private _drawWinOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.48, () => g.drawRect(0, 0, W, H, OUTLINE));
        const pop = easeOutBack(this._modalPopT);
        const dy = (1 - pop) * 40;
        const cardH = this._doubled ? 400 : 488;
        const cardY = 316 + dy;
        this._drawCandyCard(g, 76, cardY, 568, cardH, 36, CANDY_LEMON);

        // Dynamic 1-3★ Victory Rating (<128: 1★, 128..511: 2★, 512+: 3★) with staggered pop-in animation!
        const finalVal = this._cubes[0]?.value ?? 2;
        const starsEarned = finalVal >= 512 ? 3 : finalVal >= 128 ? 2 : 1;
        const starPositions: Array<[number, number, number]> = [
            [W * 0.5 - 66, cardY + 6, 44],
            [W * 0.5, cardY - 12, 58],
            [W * 0.5 + 66, cardY + 6, 44],
        ];
        for (let sIdx = 0; sIdx < 3; sIdx++) {
            const [sx, sy, baseSize] = starPositions[sIdx];
            const earned = sIdx < starsEarned;
            const starT = clamp((this._modalPopT - sIdx * 0.14) / 0.45, 0, 1);
            const starScale = earned ? easeOutBack(starT) : 0.86;
            const drawSz = Math.max(8, baseSize * starScale);
            if (earned) {
                this._drawIcon(g, 'star', sx, sy, drawSz);
            } else {
                VfxDraw.withAlpha(g, 0.35, () => {
                    UiIcons.drawStar(g, sx, sy, drawSz * 0.46, false, '#64748B', '#CBD5E1');
                });
            }
        }

        VfxDraw.drawText(g, `×${this._targetMult} 完美着陆!`, W * 0.5, cardY + 46, 'bold 40px PingFang SC', CANDY_PINK, OUTLINE, 4, 'center');

        // Compact 2-pill stat strip (Final Cube | Payout)
        const leftStat = this._drawCandyPill(g, 116, cardY + 120, 224, 96, '#FFF1F2', '#FBCFE8', undefined, { radius: 24 });
        VfxDraw.drawText(g, '最终果冻', leftStat.cx, leftStat.by + 14, 'bold 16px PingFang SC', '#831843', 'transparent', 0, 'center');
        VfxDraw.drawText(g, format2048Display(finalVal), leftStat.cx, leftStat.by + 42, 'bold 34px PingFang SC', CANDY_PINK, OUTLINE, 2.5, 'center');

        const rightStat = this._drawCandyPill(g, 380, cardY + 120, 224, 96, '#FEFCE8', '#FDE68A', undefined, { radius: 24 });
        VfxDraw.drawText(g, this._doubled ? '双倍已到账' : '结算奖励', rightStat.cx, rightStat.by + 14, 'bold 16px PingFang SC', '#854D0E', 'transparent', 0, 'center');
        this._drawIcon(g, 'coin', rightStat.cx - 48, rightStat.by + 60, 30);
        VfxDraw.drawText(
            g,
            `+${this._doubled ? this._lastPayout * 2 : this._lastPayout}`,
            rightStat.cx + 16,
            rightStat.by + 44,
            'bold 32px PingFang SC',
            '#16A34A',
            OUTLINE,
            2.2,
            'center'
        );

        // Compact close-call badge strip
        VfxDraw.drawText(
            g,
            `极限擦身 ${this._closeCalls} 次  ·  本局最高 ${format2048Display(this._runMaxValue)}`,
            W * 0.5,
            cardY + 240,
            'bold 18px PingFang SC',
            '#645480',
            'transparent',
            0,
            'center'
        );

        // Strict 1-CTA Hierarchy: Secondary cream-slate IAA button + 1 Vivid Primary Mint Next-Stage CTA!
        if (!this._doubled) {
            const dbl = this._drawCandyPill(g, 120, WIN_BTN_TOP + dy, 480, 72, '#F8FAFC', '#CBD5E1', this._uiState.getSpring('win_double'));
            this._drawIcon(g, 'star', dbl.bx + 42, dbl.cy, 28);
            this._drawIcon(g, 'coin', dbl.bx + dbl.sw - 42, dbl.cy, 26);
            VfxDraw.drawText(g, `双倍领取 +${this._lastPayout}`, dbl.cx, dbl.cy - 14, 'bold 25px PingFang SC', OUTLINE, 'transparent', 0, 'center');
        }
        const nextY = (this._doubled ? WIN_BTN_TOP : WIN_BTN_SECOND) + dy;
        const nxt = this._drawCandyPill(g, 120, nextY, 392, 74, CANDY_MINT, CANDY_MINT_LIP, this._uiState.getSpring('win_next'), {
            sheenTime: this._time,
        });
        this._drawIcon(g, 'play', nxt.bx + 44, nxt.cy, 30);
        VfxDraw.drawText(g, '下一关', nxt.cx + 12, nxt.cy - 15, 'bold 28px PingFang SC', '#FFFFFF', OUTLINE, 2.8, 'center');

        const skBtn = this._drawCandyCircle(g, 560, nextY + 37, 37, '#F8FAFC', '#CBD5E1', this._uiState.getSpring('win_shop'));
        this._drawIcon(g, 'crown', skBtn.cx, skBtn.cy, 32);
        if (this._hasAffordableShopItem()) {
            g.drawCircle(skBtn.cx + 24, skBtn.cy - 24, 8, '#EF4444', '#FFFFFF', 2.4);
        }
    }

    /** Compact Glossy Candy Retry Card enforcing Strict 1-CTA Hierarchy! */
    private _drawFailOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.48, () => g.drawRect(0, 0, W, H, OUTLINE));
        const pop = easeOutBack(this._modalPopT);
        const dy = (1 - pop) * 40;
        const cardH = this._revived ? 392 : 480;
        const cardY = 322 + dy;
        this._drawCandyCard(g, 76, cardY, 568, cardH, 36, CANDY_ORANGE);

        this._drawIcon(g, 'warning', W * 0.5, cardY - 4, 52);
        VfxDraw.drawText(g, '差一点就过啦!', W * 0.5, cardY + 46, 'bold 38px PingFang SC', CANDY_PINK, OUTLINE, 4, 'center');

        // Compact 2-pill stat strip (This Run | Best)
        const s1 = this._drawCandyPill(g, 116, cardY + 118, 224, 92, '#FFF7ED', '#FED7AA', undefined, { radius: 24 });
        VfxDraw.drawText(g, '本局最高', s1.cx, s1.by + 14, 'bold 16px PingFang SC', '#9A3412', 'transparent', 0, 'center');
        VfxDraw.drawText(g, format2048Display(this._runMaxValue), s1.cx, s1.by + 40, 'bold 33px PingFang SC', CANDY_ORANGE, OUTLINE, 2.5, 'center');

        const s2 = this._drawCandyPill(g, 380, cardY + 118, 224, 92, '#FEFCE8', '#FDE68A', undefined, { radius: 24 });
        VfxDraw.drawText(g, '历史最高', s2.cx, s2.by + 14, 'bold 16px PingFang SC', '#854D0E', 'transparent', 0, 'center');
        this._drawIcon(g, 'crown', s2.cx - 46, s2.by + 58, 28);
        VfxDraw.drawText(g, format2048Display(this._model.bestValue), s2.cx + 16, s2.by + 42, 'bold 32px PingFang SC', CANDY_PINK, OUTLINE, 2.5, 'center');

        VfxDraw.drawText(
            g,
            `极限擦身 ${this._closeCalls} 次`,
            W * 0.5,
            cardY + 232,
            'bold 18px PingFang SC',
            '#645480',
            'transparent',
            0,
            'center'
        );

        // Strict 1-CTA Hierarchy: Secondary cream-slate Revive + 1 Vivid Primary Retry CTA!
        if (!this._revived) {
            const rev = this._drawCandyPill(g, 120, FAIL_BTN_TOP + dy, 480, 72, '#F8FAFC', '#CBD5E1', this._uiState.getSpring('fail_revive'));
            this._drawIcon(g, 'shield', rev.bx + 42, rev.cy, 28);
            VfxDraw.drawText(
                g,
                `护盾复活 (${format2048Display(Math.max(4, this._recentRunValue))})`,
                rev.cx + 14,
                rev.cy - 14,
                'bold 24px PingFang SC',
                OUTLINE,
                'transparent',
                0,
                'center'
            );
        }
        const retryY = (this._revived ? FAIL_BTN_TOP : FAIL_BTN_SECOND) + dy;
        const ret = this._drawCandyPill(g, 120, retryY, 392, 74, CANDY_ORANGE, CANDY_ORANGE_LIP, this._uiState.getSpring('fail_retry'), {
            sheenTime: this._time,
        });
        this._drawIcon(g, 'reset', ret.bx + 44, ret.cy, 30);
        VfxDraw.drawText(g, '再来一局', ret.cx + 12, ret.cy - 15, 'bold 28px PingFang SC', '#FFFFFF', OUTLINE, 2.8, 'center');

        const skBtn = this._drawCandyCircle(g, 560, retryY + 37, 37, '#F8FAFC', '#CBD5E1', this._uiState.getSpring('fail_shop'));
        this._drawIcon(g, 'crown', skBtn.cx, skBtn.cy, 32);
        if (this._hasAffordableShopItem()) {
            g.drawCircle(skBtn.cx + 24, skBtn.cy - 24, 8, '#EF4444', '#FFFFFF', 2.4);
        }
    }
}
