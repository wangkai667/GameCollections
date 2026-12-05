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
    format2048,
    getTierColors,
    JELLY_SKINS,
    JellyAudio,
    JellyRunModel,
    JellySkinId,
} from './JellyRunModel';

type TrackObjKind = 'cube' | 'barrier' | 'wedge' | 'roller' | 'ring' | 'cash';
type TrackLayout = 'full' | 'narrow' | 'split_rails';
type CubeExpr = 'normal' | 'happy' | 'panic' | 'fever' | 'dizzy';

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
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

const BASE_HORIZON_Y = 222;
const BASE_VIEW_DIST = 1180;
const BASE_PLAYER_Y = 905;
const TRACK_HALF_W_BOTTOM = 268;
const TRACK_HALF_W_TOP = 88;
const DISC_MULTS = [2, 3, 4, 5, 8, 10, 15];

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
    private _objSeq = 1;
    private _objects: TrackObject[] = [];
    private _segments: TrackSegment[] = [];

    // Fairness, Sugar Fever & Scoring
    private _invulnTimer = 0;
    private _streak = 0;
    private _comboTimer = 0;
    private _feverTimer = 0;
    private _closeCalls = 0;
    private _cliffDanger = 0;
    private _sprintBoosted = false;
    private _sprintPerfect: 0 | 1 | 2 = 0;
    private _sprintCursor = 0;
    private _recentRunValue = 8;
    private _runMaxValue = 8;
    private _hitstopTimer = 0;
    private _coinPopTimer = 0;

    // Finish launch state
    private _phase: 'ready' | 'run' | 'launch' | 'win' | 'fail' = 'ready';
    private _launchZ = 0;
    private _launchTouchedDown = false;
    private _launchHoldTimer = 0;
    private _landedDiscIdx = 0;
    private _targetMult = 2;
    private _lastPayout = 0;
    private _doubled = false;
    private _revived = false;
    private _shopOpen = false;
    private _modalPopT = 0;

    // Silky One-Thumb Controls & Input Buffer
    private _dragging = false;
    private _dragStartX = 0;
    private _dragRefY = 0;
    private _dragLastX = 0;
    private _dragLastY = 0;
    private _dragStartSteer = 0;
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
    private readonly _sliceFlashes: SliceFlash[] = [];
    private _sliceCursor = 0;
    private readonly _confetti: ConfettiPiece[] = [];
    private _confettiCursor = 0;
    private readonly _melonChips: MelonChip[] = [];
    private _melonCursor = 0;
    private readonly _floats: CandyToast[] = [];

    // Zero-GC frame scratch arrays
    private readonly _aliveScratch: PlayerCube[] = [];
    private readonly _visibleScratch: TrackObject[] = [];

    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    private get _isFever(): boolean {
        return this._feverTimer > 0;
    }

    protected override onInit(): void {
        this._model.load();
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
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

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
        window.addEventListener('keydown', this._keyDownHandler);
        window.addEventListener('keyup', this._keyUpHandler);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        window.removeEventListener('keydown', this._keyDownHandler);
        window.removeEventListener('keyup', this._keyUpHandler);
        this._uiAudio.dispose();
        this._vp.dispose();
    }

    private _unlockAudio(): void {
        const ctx = this._sfx.ensureContext();
        if (ctx) this._uiAudio.attachContext(ctx);
        else this._uiAudio.unlock();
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
        for (let i = 0; i < 90; i++) {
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
        for (let i = 0; i < this._sliceFlashes.length; i++) this._sliceFlashes[i].active = false;
        for (let i = 0; i < this._confetti.length; i++) this._confetti[i].active = false;
        for (let i = 0; i < this._melonChips.length; i++) this._melonChips[i].active = false;
        this._floats.length = 0;
    }

    private _resetRun(autoStart: boolean): void {
        const startVal = this._model.endlessMode
            ? 8
            : Math.min(32, Math.pow(2, 1 + Math.floor((this._model.level - 1) / 3)));
        this._cubes = [this._makePlayerCube(0, startVal)];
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
        this._closeCalls = 0;
        this._cliffDanger = 0;
        this._sprintBoosted = false;
        this._sprintPerfect = 0;
        this._recentRunValue = startVal;
        this._runMaxValue = startVal;
        this._hitstopTimer = 0;
        this._coinPopTimer = 0;

        this._launchZ = 0;
        this._launchTouchedDown = false;
        this._launchHoldTimer = 0;
        this._modalPopT = 0;

        this._gestureDebounce = 0;
        this._inputBufferAction = null;
        this._inputBufferTimer = 0;
        this._dragging = false;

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
        this._ensureAdaptiveCourseAhead();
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

    private _steerLimit(): number {
        const alive = this._fillAliveScratch();
        return this._splitHeld || alive.length >= 2 ? 0.34 : 0.86;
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
        lipColor = CANDY_ORANGE_LIP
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
        });
    }

    /**
     * LIVE-ADAPTIVE COURSE SPAWNER:
     * Generates fair, escalating patterns anchored to the player's LIVE cube values,
     * ensuring unequal pairs get immediate matching rescue cubes and value-2 runs never hit unsolvable chasms.
     */
    private _ensureAdaptiveCourseAhead(): void {
        const horizonLimit = this._model.endlessMode ? this._z + 1580 : Math.min(this._trackLen - 440, this._z + 1580);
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
                this._objects.push(this._makeObj(z, rescueSide, 0.36, 'cube', minVal));
                this._objects.push(this._makeObj(z + 185, 0, 0.36, 'cube', maxVal * 2));
                this._nextSpawnZ += 365;
                this._segCounter++;
                continue;
            }

            const pattern = this._segCounter % 7;
            const curVal = Math.max(2, maxVal);
            const half = JellyRunModel.splitValue(curVal);

            if (pattern === 0) {
                // Push-chain merge setup! Push smaller half into matching half ahead -> live chain surge!
                const lane = this._segCounter % 2 === 0 ? -0.42 : 0.42;
                this._objects.push(this._makeObj(z, lane, 0.36, 'cube', curVal));
                this._objects.push(this._makeObj(z + 150, -lane, 0.35, 'cube', half));
                this._objects.push(this._makeObj(z + 275, -lane, 0.35, 'cube', half));
            } else if (pattern === 1 && curVal >= 4) {
                // Twin Rails Chasm + Razor Wedge Splitter
                this._segments.push({
                    zStart: z + 58,
                    zEnd: z + 338,
                    layout: 'split_rails',
                    rescuedSpawned: false,
                    hasBridgePlank: false,
                });
                this._objects.push(this._makeObj(z, 0, 0.32, 'wedge', 0));
                this._objects.push(this._makeObj(z + 195, -0.60, 0.34, 'cube', half));
                this._objects.push(this._makeObj(z + 195, 0.60, 0.34, 'cube', half));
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
                this._objects.push(this._makeObj(z + 170, 0, 0.36, 'cube', curVal));
            } else if (pattern === 4 && curVal >= 4) {
                // Center Candy Barrier + Twin Flank Half-Cubes
                this._objects.push(this._makeObj(z, 0, 0.38, 'barrier', 0));
                this._objects.push(this._makeObj(z + 18, -0.62, 0.34, 'cube', half));
                this._objects.push(this._makeObj(z + 18, 0.62, 0.34, 'cube', half));
            } else if (pattern === 5) {
                // Sweeping Roller + High-Value Matching Cube + Star-Coin
                const roller = this._makeObj(z, 0, 0.44, 'roller', 0);
                roller.sweepAmp = 0.46;
                roller.sweepSpeed = 2.85;
                this._objects.push(roller);
                const side = this._segCounter % 4 === 1 ? -0.48 : 0.48;
                this._objects.push(this._makeObj(z + 150, side, 0.36, 'cube', curVal));
                this._objects.push(this._makeObj(z + 230, -side, 0.34, 'cash', 75));
            } else {
                // Side Barriers -> Thread the center needle for matching cube!
                this._objects.push(this._makeObj(z, -0.68, 0.38, 'barrier', 0));
                this._objects.push(this._makeObj(z, 0.68, 0.38, 'barrier', 0));
                this._objects.push(this._makeObj(z + 28, 0, 0.36, 'cube', curVal));
            }

            this._nextSpawnZ += 408;
            this._segCounter++;
        }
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
                this._objects.push(this._makeObj(seg.zStart - 135, 0, 0.40, 'cube', 2));
            } else if (distToStart <= 240 && seg.zEnd > this._z - 20) {
                seg.hasBridgePlank = true;
            }
        }
    }

    private _makeObj(z: number, laneX: number, width: number, kind: TrackObjKind, value: number): TrackObject {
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
                // Safe center clamp so splitting near runway edge NEVER flings a cube off track!
                const safeCenter = clamp(c.laneX, -0.34, 0.34);
                this._steerX = safeCenter;
                this._dragStartSteer = safeCenter;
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
                this._steerX = clamp(this._steerX, -0.34, 0.34);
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
        if (!wasFever && this._model.mergeChain >= FEVER_CHAIN_REQ) {
            this._feverTimer = FEVER_DURATION;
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
                this._cubes[i].exprTimer = FEVER_DURATION;
            }
        } else {
            this._sfx.playMerge(this._model.mergeChain, this._isFever);
            if (newVal >= 256) {
                this._hitstopTimer = Math.max(this._hitstopTimer, 0.044);
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.075);
            } else if (newVal >= 64 || this._model.mergeChain >= 3 || isSnap) {
                this._hitstopTimer = Math.max(this._hitstopTimer, 0.028);
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.05);
            } else {
                this._camZoomPunch = Math.max(this._camZoomPunch, 0.032);
            }
            if (newVal >= 2048) {
                this._spawnConfetti(x, y - 40, 38, 300, 380);
            }
            const col = getTierColors(newVal).top;
            this._spawnDroplets(x, y, isSnap ? 20 : 16, col, 260, 8.5, this._isFever);
            this._spawnShockRing(x, y, isSnap ? 95 : 78, this._isFever ? CANDY_LEMON : col, 4.5, 0.3);
        }
    }

    /** Magnetic auto-merge at true visual edge contact (< 0.22), using JellyRunModel.combineSplitValues! */
    private _tryAutoSnapMerge(): void {
        if (this._splitHeld) return;
        const alive = this._fillAliveScratch();
        if (alive.length < 2) return;
        const a = alive[0];
        const b = alive[1];
        if (a.value === b.value && Math.abs(a.laneX - b.laneX) < 0.22) {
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
            this._pushFloat(
                sx,
                this._camPlayerY - merged.yLift - 146,
                `合体 ${format2048(combined)}!${this._model.mergeChain >= 2 ? ` ×${this._model.mergeChain}` : ''}`,
                CANDY_LEMON,
                32,
                0.88
            );
        }
    }

    /** Clutch Finish Timing Bar: ONLY sweet-zone taps award bonus launch tiers (+2 gold, +1 warm, 0 miss)! */
    private _tryFinishTimingTap(): boolean {
        if (this._model.endlessMode || this._sprintBoosted) return false;
        const rem = this._trackLen - this._z;
        if (rem > 440 || rem <= 0) return false;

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

    // ==================== Interactive UI Hit-Testing ====================

    private _hitCircle(px: number, py: number, cx: number, cy: number, r: number): boolean {
        const dx = px - cx;
        const dy = py - cy;
        return dx * dx + dy * dy <= r * r;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._shopOpen) {
            if (this._hitCircle(px, py, 634, 219, 26)) return 'shop_close';
            for (let i = 0; i < JELLY_SKINS.length; i++) {
                const col = i % 2;
                const row = Math.floor(i / 2);
                const cx = 74 + col * 296;
                const cy = 286 + row * 336;
                if (VfxDraw.hitRect(px, py, cx, cy, 276, 314)) return `skin_${i}`;
            }
            return null;
        }

        if (this._phase === 'win') {
            if (!this._doubled && VfxDraw.hitRect(px, py, 120, 628, 480, 72)) return 'win_double';
            const nextY = this._doubled ? 656 : 716;
            if (VfxDraw.hitRect(px, py, 120, nextY, 392, 74)) return 'win_next';
            if (this._hitCircle(px, py, 560, nextY + 37, 37)) return 'win_shop';
            return null;
        }

        if (this._phase === 'fail') {
            if (!this._revived && VfxDraw.hitRect(px, py, 120, 616, 480, 72)) return 'fail_revive';
            const retryY = this._revived ? 648 : 706;
            if (VfxDraw.hitRect(px, py, 120, retryY, 392, 74)) return 'fail_retry';
            if (this._hitCircle(px, py, 560, retryY + 37, 37)) return 'fail_shop';
            return null;
        }

        // Top HUD circular controls
        if (this._hitCircle(px, py, 520, 50, 27)) return 'hud_shop';
        if (this._hitCircle(px, py, 586, 50, 27)) return 'hud_mode';
        if (this._hitCircle(px, py, 652, 50, 27)) return 'hud_mute';

        // Bottom thumb-zone Split/Merge toy pill (cleanly right of bottom-left #hub-back circle!)
        if (this._phase === 'run' && VfxDraw.hitRect(px, py, 170, 1140, 380, 84)) {
            return 'split_btn';
        }
        return null;
    }

    private _onDown(): void {
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        const hitId = this._hitTestUi(pt.x, pt.y);
        this._uiState.setHover(hitId);
        this._uiState.setPressed(hitId);

        if (this._shopOpen) {
            if (hitId === 'shop_close' || pt.y < 168 || pt.y > 974) {
                this._uiState.triggerPop('shop_close', pt.x, pt.y, CANDY_PINK, 42);
                this._uiAudio.playClickPop(0.95);
                this._shopOpen = false;
                return;
            }
            if (hitId && hitId.startsWith('skin_')) {
                const idx = parseInt(hitId.slice(5), 10);
                const skin = JELLY_SKINS[idx];
                if (skin) {
                    const res = this._model.buyOrEquipSkin(skin.id);
                    if (res !== 'insufficient') {
                        this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_MINT, 58);
                        this._sfx.playWin();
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
            this._shopOpen = true;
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
            }
            return;
        }

        if (this._phase === 'win') {
            if (hitId === 'win_double' && !this._doubled) {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_LEMON, 54);
                this._uiAudio.playClickPop(1.12);
                void this.platform.requestRewardAd('run_double').then((ok) => {
                    if (ok) {
                        this._doubled = true;
                        this._model.coins += this._lastPayout;
                        this._model.save();
                        this._coinPopTimer = 0.4;
                        this._sfx.playWin();
                        this._spawnConfetti(W * 0.5, 560, 32, 280, 340);
                        this._pushFloat(W * 0.5, 570, `+${this._lastPayout} 双倍到账!`, CANDY_LEMON, 34, 1.2);
                    }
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
                return;
            }
            return;
        }

        if (this._phase === 'fail') {
            if (hitId === 'fail_revive' && !this._revived) {
                this._uiState.triggerPop(hitId, pt.x, pt.y, CANDY_MINT, 54);
                this._uiAudio.playClickPop(1.1);
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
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
                        this._sfx.playWin();
                        this._spawnShockRing(W * 0.5, this._camPlayerY - 40, 110, CANDY_MINT, 5, 0.38);
                    }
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
                return;
            }
            return;
        }

        if (hitId === 'split_btn' && this._phase === 'run') {
            this._uiState.triggerPop(hitId, pt.x, pt.y, this._splitHeld ? CANDY_MINT : CANDY_ORANGE, 56);
            if (!this._tryFinishTimingTap()) {
                this._requestSplitOrMerge(this._splitHeld ? 'merge' : 'split');
            }
            return;
        }

        if (this._phase === 'ready') {
            this._phase = 'run';
            this._uiAudio.playClickPop(1.1);
        }
        this._dragging = true;
        this._dragStartX = pt.x;
        this._dragRefY = pt.y;
        this._dragLastX = pt.x;
        this._dragLastY = pt.y;
        this._dragStartSteer = this._steerX;
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        const hitId = this._hitTestUi(pt.x, pt.y);
        if (this._uiState.setHover(hitId)) {
            this._uiAudio.playHoverTick();
        }

        if (!this._dragging || this._phase !== 'run' || this._shopOpen) return;

        const dxTotal = pt.x - this._dragStartX;
        const stepDx = pt.x - this._dragLastX;
        const stepDy = pt.y - this._dragLastY;
        this._dragLastX = pt.x;
        this._dragLastY = pt.y;

        // Horizontal steering
        const limit = this._steerLimit();
        const targetSteer = clamp(this._dragStartSteer + dxTotal / 235, -limit, limit);
        this._steerX = targetSteer;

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
                // Re-anchor horizontal drag after safe center clamp
                this._dragStartX = pt.x;
                this._dragStartSteer = this._steerX;
            } else if (dy < -38 && this._splitHeld) {
                this._requestSplitOrMerge('merge');
                this._dragRefY = pt.y;
                this._gestureDebounce = GESTURE_DEBOUNCE;
                this._dragStartX = pt.x;
                this._dragStartSteer = this._steerX;
            }
        }
    }

    private _onUp(): void {
        this._dragging = false;
        this._uiState.setPressed(null);
    }

    // ==================== Main Update Loop ====================

    private _update(dt: number): void {
        const rawDt = Math.min(dt, 0.04);
        this._time += rawDt;
        this._sprintCursor = Math.sin(this._time * 6.4) * 0.5 + 0.5;
        this._uiState.update(rawDt);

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

        // Hitstop freeze for tactile merges/slices/crushes
        if (this._hitstopTimer > 0) {
            this._hitstopTimer = Math.max(0, this._hitstopTimer - rawDt);
            this._updateVfxPools(rawDt * 0.35);
            this._render(rawDt);
            return;
        }

        if (this._invulnTimer > 0) this._invulnTimer = Math.max(0, this._invulnTimer - rawDt);

        if (!this._shopOpen) {
            if (this._phase === 'run') this._stepRun(rawDt);
            else if (this._phase === 'launch') this._stepFinishLaunch(rawDt);
            else if (this._phase === 'ready') this._stepReadyIdle(rawDt);
        }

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
            const arcT = this._phase === 'win' ? 1 : easeOutCubic(this._launchZ);
            const targetHorizon = BASE_HORIZON_Y + arcT * 580;
            const targetPlayerY = BASE_PLAYER_Y + arcT * 460;
            const apexBell = Math.sin(this._launchZ * Math.PI);
            const targetZoom = this._phase === 'win' ? 1.02 : 1.0 + apexBell * 0.075;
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
                    if (!o.hit && o.kind === 'wedge' && o.z > this._z && o.z < this._z + 500) {
                        lookTarget = 0.85;
                        break;
                    }
                }
            }
            this._camLookAhead += (lookTarget - this._camLookAhead) * Math.min(1, dt * 4.5);

            const speedFov = this._isFever ? 1.0 : this._streak >= 3 ? 0.55 : 0;
            const targetHorizon = BASE_HORIZON_Y - this._camLookAhead * 26 + speedFov * 14;
            const targetViewDist = BASE_VIEW_DIST + this._camLookAhead * 110 + speedFov * 95;
            const targetZoom = 1.0 + speedFov * 0.032;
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

        // Speed calculation: Sugar Fever rainbow rush (+24%) > Overdrive (+14%) > Base + Endless ramp
        const feverMult = this._isFever ? 1.24 : this._streak >= 3 ? 1.14 : 1.0 + Math.min(0.08, this._streak * 0.03);
        const endlessBoost = this._model.endlessMode ? Math.min(240, this._z * 0.014) : 0;
        const curSpeed = (this._baseSpeed + endlessBoost) * feverMult;
        this._z += curSpeed * dt;

        // Adaptive course & value-2 softlock guard
        this._ensureAdaptiveCourseAhead();
        this._guardValueTwoSplitRails();

        // Update track objects: cooldowns, sweeping rollers, Sugar Fever magnet pull, & lane-homing pushed cubes
        const aliveList = this._fillAliveScratch();
        for (let i = 0; i < this._objects.length; i++) {
            const o = this._objects[i];
            if (o.hit) continue;
            if (o.pushCooldown > 0) o.pushCooldown = Math.max(0, o.pushCooldown - dt);
            o.magnetPulled = false;

            if (o.sweepAmp > 0) {
                o.laneX = o.baseLaneX + Math.sin(this._time * o.sweepSpeed + o.id) * o.sweepAmp;
            }

            // Sugar Fever magnetic attraction toward matching cubes & star-coins!
            const dzObj = o.z - this._z;
            if (this._isFever && dzObj > 10 && dzObj < 440 && (o.kind === 'cube' || o.kind === 'cash')) {
                let bestCube: PlayerCube | null = null;
                let bestDist = 99;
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
                if (bestCube && bestDist > 0.04) {
                    o.laneX += (bestCube.laneX - o.laneX) * Math.min(1, dt * 8.5);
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

                for (let j = 0; j < this._objects.length; j++) {
                    const other = this._objects[j];
                    if (other === o || other.hit || other.kind !== 'cube') continue;
                    if (Math.abs(other.z - o.z) < 48 && Math.abs(other.laneX - o.laneX) < 0.36 && other.value === o.value) {
                        o.hit = true;
                        other.value *= 2;
                        const proj = this._project(Math.max(0, other.z - this._z));
                        const sx = proj.centerX + other.laneX * proj.halfW;
                        const bonusCash = 30;
                        this._registerMergeSuccess(sx, proj.y - 25, other.value, false, bonusCash);
                        this._pushFloat(
                            sx,
                            proj.y - 62,
                            `连锁 ${format2048(other.value)} +${bonusCash * (this._isFever ? 2 : 1)}`,
                            CANDY_MINT,
                            27,
                            0.85
                        );
                        break;
                    }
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
        const targetSpread =
            this._splitHeld && aliveList.length >= 2
                ? 0.58
                : aliveList.length >= 2 && aliveList[0].value !== aliveList[1].value
                ? 0.24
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
                    if (o.hit || (o.kind !== 'barrier' && o.kind !== 'roller')) continue;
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
                    c.falling = true;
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
                const isHazard = o.kind === 'barrier' || o.kind === 'roller';
                const halfReach = isHazard ? o.width * 0.42 + 0.13 : o.width * 0.54 + 0.19;
                const latDist = Math.abs(c.laneX - o.laneX);
                const sx = this._laneToScreenX(c.laneX, 0);

                // Near-Miss reward when skimming right past a hazard
                if (isHazard && !o.closeCalled && dz < -10 && latDist > halfReach && latDist < halfReach + 0.18 && c.yLift < 45) {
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
                        // Safe wedge separation (±0.38 from clamped center!)
                        const safeCenter = clamp(c.laneX, -0.22, 0.22);
                        this._steerX = safeCenter;
                        this._dragStartSteer = safeCenter;
                        const cL = this._makePlayerCube(safeCenter - 0.38, half);
                        const cR = this._makePlayerCube(safeCenter + 0.38, half);
                        cL.vsx = 5.5;
                        cL.vShearX = -8;
                        cR.vsx = 5.5;
                        cR.vShearX = 8;
                        this._cubes = [cL, cR];
                        this._splitSpread = 0.38;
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
                        this._pushFloat(
                            sx,
                            this._camPlayerY - c.yLift - 144,
                            `${format2048(c.value)}!${this._model.mergeChain >= 2 ? ` ×${this._model.mergeChain}` : ''}`,
                            this._isFever || this._streak >= 3 ? CANDY_LEMON : '#FFFFFF',
                            30,
                            0.82
                        );
                        this._tryAutoSnapMerge();
                    } else if (c.value > o.value) {
                        if (o.pushCooldown > 0) break;
                        o.pushCooldown = 0.22;
                        o.vz = curSpeed + 660;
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
                        // Larger cube: bounce cleanly off WITHOUT deleting the larger cube!
                        if (o.pushCooldown > 0) break;
                        o.pushCooldown = 0.35;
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
                        this._sfx.playHit();
                        this._spawnDroplets(sx, this._camPlayerY - 25, 10, '#FDA4AF', 180, 6.5);
                        this._pushFloat(sx, this._camPlayerY - 146, `需 ${format2048(o.value)} 合并`, OUTLINE, 21, 0.8, true, CANDY_PINK_LIP);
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
                            this._pushFloat(sx, this._camPlayerY - 146, '压碎一半!', OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
                        } else if (c.value >= 4) {
                            c.value = JellyRunModel.splitValue(c.value);
                            c.crushedTimer = 0.42;
                            c.sx = 1.5;
                            c.vsx = -4.5;
                            c.expr = 'dizzy';
                            c.exprTimer = 0.6;
                            this._pushFloat(sx, this._camPlayerY - 146, `÷2 → ${format2048(c.value)}`, OUTLINE, 22, 0.85, true, CANDY_PINK_LIP);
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

            const exp = Math.max(1, Math.round(Math.log2(finalPow)));
            const bonusTier = this._sprintPerfect; // ONLY sweet-zone taps award +2 or +1!
            this._landedDiscIdx = clamp(Math.floor((exp - 3) / 1.55) + bonusTier, 0, DISC_MULTS.length - 1);
            this._targetMult = DISC_MULTS[this._landedDiscIdx];
            this._launchZ = 0;
            this._launchTouchedDown = false;
            this._launchHoldTimer = 0;
            this._phase = 'launch';
            this._sfx.playLaunch();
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

    private _stepFinishLaunch(dt: number): void {
        if (!this._launchTouchedDown) {
            // Dramatic 0.35x climax slow-mo at airborne apex!
            const inApex = this._launchZ > 0.36 && this._launchZ < 0.68;
            const timeScale = inApex ? 0.35 : 1.0;
            this._launchZ = Math.min(1, this._launchZ + dt * 0.88 * timeScale);

            const c = this._cubes[0];
            if (c) {
                c.sx = 1 + Math.sin(this._launchZ * Math.PI * 3) * 0.14;
                c.bankDeg = Math.sin(this._launchZ * Math.PI * 2) * 12;
                if (Math.random() < (inApex ? 0.35 : 0.65)) {
                    const pos = this._getLaunchCubeScreenPos();
                    this._spawnDroplets(pos.x, pos.y, 1, CANDY_LEMON, 110, 6.5, true);
                }
            }

            if (this._launchZ >= 1) {
                this._launchTouchedDown = true;
                this._launchHoldTimer = 0.56;
                const pos = this._getLaunchCubeScreenPos();
                if (c) {
                    c.sx = 1.5;
                    c.vsx = -6.5;
                    c.flashT = 1.0;
                    c.bankDeg = 0;
                }
                this._camZoomPunch = 0.11;
                this._triggerShake(0, 20);
                this._sfx.playDiscHit(this._landedDiscIdx);
                this._spawnShockRing(pos.x, pos.y, 165, CANDY_LEMON, 7, 0.46);
                this._spawnShockRing(pos.x, pos.y, 115, CANDY_PINK, 5, 0.34);
                this._spawnDroplets(pos.x, pos.y - 10, 24, CANDY_LEMON, 310, 9.5, true);
                this._spawnConfetti(pos.x, pos.y - 30, 56, 360, 440);
                this._pushFloat(pos.x, pos.y - 96, `×${this._targetMult}!`, CANDY_LEMON, 46, 1.1);
            }
        } else {
            const c = this._cubes[0];
            if (c) {
                const springF = (1 - c.sx) * 175 - c.vsx * 11;
                c.vsx += springF * dt;
                c.sx = clamp(c.sx + c.vsx * dt, 0.72, 1.55);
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

    // ==================== 2.5D Projection ====================

    /** Supports negative dz smoothly down to the bottom of screen (fixes y=910..1280 drop-off!). */
    private _project(dz: number): { y: number; scale: number; halfW: number; centerX: number } {
        const vd = this._camViewDist;
        let depth: number;
        if (dz >= 0) {
            const t = Math.min(1, dz / vd);
            depth = Math.pow(1 - t, 1.55);
        } else {
            depth = 1 - (dz / vd) * 1.55;
        }
        const y = this._camHorizonY + (this._camPlayerY - this._camHorizonY) * depth;
        const halfW = TRACK_HALF_W_TOP + (TRACK_HALF_W_BOTTOM - TRACK_HALF_W_TOP) * depth;
        const scale = Math.max(0.28, 0.34 + 0.66 * depth);
        // Subtle parallax shift from lateral camera lag
        const centerX = W * 0.5 - this._camX * 68 * (0.25 + 0.75 * Math.min(1.25, depth));
        return { y, halfW, scale, centerX };
    }

    private _laneToScreenX(laneX: number, dz: number): number {
        const p = this._project(dz);
        return p.centerX + laneX * p.halfW;
    }

    private _getIslandScreenPos(k: number): { x: number; y: number; s: number } {
        const finishDz = this._trackLen - this._z;
        const approach = this._phase === 'launch' || this._phase === 'win' ? 1 : clamp(1 - finishDz / this._camViewDist, 0, 1);
        const arcLift = this._phase === 'win' ? 1 : this._phase === 'launch' ? easeOutCubic(this._launchZ) : 0;
        const baseTop = 128 + arcLift * 145;
        const stepY = 42 + arcLift * 24;
        const y = baseTop + (DISC_MULTS.length - 1 - k) * stepY + (1 - approach) * 40;
        const s = (0.48 + (DISC_MULTS.length - 1 - k) * 0.088) * (1 + arcLift * 0.22);
        const x = W * 0.5 - this._camX * 22;
        return { x, y, s };
    }

    private _getLaunchCubeScreenPos(): { x: number; y: number; sz: number } {
        const isl = this._getIslandScreenPos(this._landedDiscIdx);
        const startY = BASE_PLAYER_Y;
        const t = this._launchZ;
        const y = startY + (isl.y - 12 - startY) * easeOutCubic(t) - Math.sin(t * Math.PI) * 290;
        const sz = 106 * (1 - t * 0.24 + Math.sin(t * Math.PI) * 0.14);
        return { x: isl.x, y, sz };
    }

    // ==================== Render Pipeline ====================

    private _render(dt: number): void {
        const wg = this._worldLayer.graphics;
        const hg = this._hudLayer.graphics;
        wg.clear();
        hg.clear();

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
        // Extended bounds (-90..W+90, -90..H+90) so ±1.6° camera tilt & shake never expose borders!
        const hz = this._camHorizonY;
        g.drawRect(-90, -90, W + 180, Math.max(120, hz * 0.45 + 90), '#38BDF8');
        g.drawRect(-90, hz * 0.45, W + 180, Math.max(40, hz * 0.35), '#67E8F9');
        g.drawRect(-90, hz * 0.80, W + 180, Math.max(40, hz * 0.25), '#BAE6FD');
        // Sunlit warm tropical-candy horizon mist band
        g.drawRect(-90, hz - 14, W + 180, 48, '#FEF9C3');
        // Tropical pastel turquoise sea/sky below horizon
        g.drawRect(-90, hz + 34, W + 180, 260, '#99F6E4');
        g.drawRect(-90, hz + 294, W + 180, H - hz + 140, '#67E8F9');

        // Crisp warm butter-yellow sun disk (ZERO concentric halo rings!)
        const sunX = W - 108 - this._camX * 14;
        const sunY = Math.min(126, hz - 78);
        g.drawCircle(sunX, sunY, 31, '#FEF08A');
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

        // Smooth rolling pastel candy hills along the horizon (ZERO concentric donut rings!)
        const camShift = this._camX * 34;
        const hillBaseY = hz + 28;
        const backHill: number[] = [-90, hillBaseY];
        const steps = 20;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const hx = -90 + t * (W + 180);
            const wave =
                Math.sin(t * Math.PI * 2.6 + camShift * 0.008) * 20 +
                Math.cos(t * Math.PI * 5.0 + 0.7) * 9;
            backHill.push(hx, hz - 6 - Math.max(-6, wave));
        }
        backHill.push(W + 90, hillBaseY);
        VfxDraw.withAlpha(g, 0.78, () => g.drawPoly(0, 0, backHill, '#DDD6FE'));

        const frontHill: number[] = [-90, hillBaseY];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const hx = -90 + t * (W + 180);
            const wave =
                Math.sin(t * Math.PI * 3.4 + 1.4 + camShift * 0.014) * 15 +
                Math.cos(t * Math.PI * 6.2 - 0.5) * 6;
            frontHill.push(hx, hz + 5 - Math.max(-5, wave));
        }
        frontHill.push(W + 90, hillBaseY);
        VfxDraw.withAlpha(g, 0.82, () => g.drawPoly(0, 0, frontHill, '#A7F3D0'));

        // Soft sunlit mist horizon blend
        VfxDraw.withAlpha(g, 0.52, () => {
            g.drawRect(-90, hz + 10, W + 180, 22, '#FFFDF7');
        });

        // Dynamic speedlines along edges (rainbow-gold during Sugar Fever!)
        const activeFast = this._isFever || this._streak >= 3;
        const lineCount = this._isFever ? 14 : activeFast ? 10 : 5;
        VfxDraw.withAlpha(g, this._isFever ? 0.65 : activeFast ? 0.45 : 0.24, () => {
            for (let i = 0; i < lineCount; i++) {
                const isLeft = i < lineCount / 2;
                const slot = isLeft ? i : i - Math.floor(lineCount / 2);
                const lx = isLeft ? 18 + slot * 20 : W - 18 - slot * 20;
                const ly = ((this._time * (this._isFever ? 1280 : activeFast ? 960 : 540) + i * 173) % (H + 140)) - 70;
                const col = this._isFever ? RAINBOW_COLS[i % RAINBOW_COLS.length] : activeFast ? CANDY_LEMON : '#FFFFFF';
                g.drawLine(lx, ly, lx, ly + (this._isFever ? 104 : activeFast ? 78 : 42), col, this._isFever ? 4.5 : 3);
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
            const hl = (this._phase === 'launch' || this._phase === 'win') && k === this._landedDiscIdx;
            const topCol = hl ? CANDY_LEMON : k >= 5 ? '#FDE68A' : k >= 3 ? '#FBCFE8' : '#FFFDF7';
            const sideCol = hl ? CANDY_ORANGE : k >= 5 ? '#F59E0B' : k >= 3 ? '#EC4899' : '#38BDF8';
            const rimCol = hl ? CANDY_PINK : OUTLINE;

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

            VfxDraw.drawText(
                g,
                `×${DISC_MULTS[k]}`,
                isl.x,
                isl.y - 13 * isl.s,
                `bold ${Math.round(28 * isl.s)}px PingFang SC`,
                hl ? CANDY_PINK : OUTLINE,
                '#FFFFFF',
                2.5,
                'center'
            );
        }
    }

    private _ellipsePts(cx: number, cy: number, rx: number, ry: number, segs: number): number[] {
        const pts: number[] = [];
        for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
        }
        return pts;
    }

    private _drawRunway3D(g: Laya.Graphics): void {
        const farSlices = 22;
        const nearSlices = 8; // Extends smoothly past PLAYER_SCREEN_Y all the way below H (fixes 910..1280 drop-off!)
        const sliceDz = this._camViewDist / farSlices;
        const finishZ = this._model.endlessMode ? 99999999 : this._trackLen;

        for (let i = farSlices - 1; i >= -nearSlices; i--) {
            const zN = i * sliceDz;
            const zF = (i + 1) * sliceDz;
            const worldZN = this._z + zN;
            if (worldZN > finishZ + 20) continue;

            const seg = this._segmentAt(worldZN);
            const lay: TrackLayout = seg ? seg.layout : 'full';
            const pN = this._project(zN);
            const pF = this._project(zF);
            if (pF.y > H + 120) continue;

            const wallN = 26 * pN.scale;
            const wallF = 26 * pF.scale;
            const curbStripe = Math.floor((worldZN + 10000) / 95) % 2 === 0;

            if (lay === 'full') {
                const xFL = pF.centerX - pF.halfW;
                const xFR = pF.centerX + pF.halfW;
                const xNL = pN.centerX - pN.halfW;
                const xNR = pN.centerX + pN.halfW;

                // 3D Extruded under-slab thickness
                g.drawPoly(0, 0, [xFL, pF.y, xFR, pF.y, xFR, pF.y + wallF, xFL, pF.y + wallF], '#60A5FA');
                g.drawPoly(0, 0, [xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF], '#3B82F6');
                g.drawPoly(0, 0, [xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF], '#2563EB');

                // Glossy cream-white top surface
                const deckCol = this._isFever ? (curbStripe ? '#FFF5F8' : '#FEFCE8') : '#FFFDF9';
                g.drawPoly(0, 0, [xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2], deckCol);

                // Painted alternating candy curbs along left & right edges
                const curbCol = this._isFever
                    ? RAINBOW_COLS[Math.abs(Math.floor(worldZN / 95)) % RAINBOW_COLS.length]
                    : curbStripe
                    ? CANDY_PINK
                    : '#FFFFFF';
                const cWF = pF.halfW * 0.085;
                const cWN = pN.halfW * 0.085;
                g.drawPoly(0, 0, [xFL, pF.y, xFL + cWF, pF.y, xNL + cWN, pN.y + 1, xNL, pN.y + 1], curbCol);
                g.drawPoly(0, 0, [xFR - cWF, pF.y, xFR, pF.y, xNR, pN.y + 1, xNR - cWN, pN.y + 1], curbCol);

                // Crisp candy outline rails
                g.drawLine(xFL, pF.y, xNL, pN.y, '#93C5FD', Math.max(1.5, 2.5 * pN.scale));
                g.drawLine(xFR, pF.y, xNR, pN.y, '#93C5FD', Math.max(1.5, 2.5 * pN.scale));

                // Scrolling perspective lane dashes
                if (curbStripe) {
                    const dwF = pF.halfW * 0.032;
                    const dwN = pN.halfW * 0.032;
                    VfxDraw.withAlpha(g, 0.55, () => {
                        g.drawPoly(
                            0,
                            0,
                            [
                                pF.centerX - dwF,
                                pF.y,
                                pF.centerX + dwF,
                                pF.y,
                                pN.centerX + dwN,
                                pN.y + 1,
                                pN.centerX - dwN,
                                pN.y + 1,
                            ],
                            this._isFever ? CANDY_LEMON : '#BAE6FD'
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
                g.drawPoly(0, 0, [xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF], '#0D9488');
                g.drawPoly(0, 0, [xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF], '#0F766E');
                g.drawPoly(0, 0, [xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2], '#ECFDF5');

                // Mint-cream candy edge curbs
                const cCol = curbStripe ? CANDY_MINT : '#FFFFFF';
                const cWF = nF * 0.16;
                const cWN = nN * 0.16;
                g.drawPoly(0, 0, [xFL, pF.y, xFL + cWF, pF.y, xNL + cWN, pN.y + 1, xNL, pN.y + 1], cCol);
                g.drawPoly(0, 0, [xFR - cWF, pF.y, xFR, pF.y, xNR, pN.y + 1, xNR - cWN, pN.y + 1], cCol);
            } else {
                // Twin Split Rails + optional value-2 safety bridge plank!
                for (const side of [-1, 1]) {
                    const iF = side * pF.halfW * 0.24;
                    const oF = side * pF.halfW * 0.96;
                    const iN = side * pN.halfW * 0.24;
                    const oN = side * pN.halfW * 0.96;
                    const xFL = pF.centerX + Math.min(iF, oF);
                    const xFR = pF.centerX + Math.max(iF, oF);
                    const xNL = pN.centerX + Math.min(iN, oN);
                    const xNR = pN.centerX + Math.max(iN, oN);

                    // 3D Extruded strawberry-coral rail walls
                    g.drawPoly(0, 0, [xFL, pF.y, xNL, pN.y + 1, xNL, pN.y + wallN, xFL, pF.y + wallF], '#E11D48');
                    g.drawPoly(0, 0, [xFR, pF.y, xNR, pN.y + 1, xNR, pN.y + wallN, xFR, pF.y + wallF], '#BE123C');
                    g.drawPoly(0, 0, [xFL, pF.y, xFR, pF.y, xNR, pN.y + 1.2, xNL, pN.y + 1.2], '#FFF1F2');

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
                        [
                            pF.centerX - bF,
                            pF.y,
                            pF.centerX + bF,
                            pF.y,
                            pN.centerX + bN,
                            pN.y + 1,
                            pN.centerX - bN,
                            pN.y + 1,
                        ],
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
                const p = this._project(chevDz);
                const pulse = 0.65 + 0.35 * Math.sin(this._time * 12 - c * 1.4);
                const s = p.scale;
                VfxDraw.withAlpha(g, pulse, () => {
                    if (seg.layout === 'split_rails') {
                        // Diverging coral/strawberry road arrows (<  >)
                        const col = CANDY_PINK;
                        const off = p.halfW * 0.22;
                        const tip = p.halfW * 0.54;
                        const h = 14 * s;
                        g.drawPoly(0, 0, [p.centerX - off, p.y - h, p.centerX - tip, p.y, p.centerX - off, p.y + h], col, '#FFFFFF', 2 * s);
                        g.drawPoly(0, 0, [p.centerX + off, p.y - h, p.centerX + tip, p.y, p.centerX + off, p.y + h], col, '#FFFFFF', 2 * s);
                    } else {
                        // Converging mint road arrows (>  <)
                        const col = CANDY_MINT;
                        const outer = p.halfW * 0.56;
                        const tip = p.halfW * 0.20;
                        const h = 14 * s;
                        g.drawPoly(0, 0, [p.centerX - outer, p.y - h, p.centerX - tip, p.y, p.centerX - outer, p.y + h], col, '#FFFFFF', 2 * s);
                        g.drawPoly(0, 0, [p.centerX + outer, p.y - h, p.centerX + tip, p.y, p.centerX + outer, p.y + h], col, '#FFFFFF', 2 * s);
                    }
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
            const pN = this._project(rDzN);
            const pF = this._project(rDzF);
            const liftN = (r / rampSteps) * 95 * pN.scale;
            const liftF = ((r + 1) / rampSteps) * 95 * pF.scale;
            const col = RAINBOW_COLS[r % RAINBOW_COLS.length];
            g.drawPoly(
                0,
                0,
                [
                    pF.centerX - pF.halfW * 0.92,
                    pF.y - liftF,
                    pF.centerX + pF.halfW * 0.92,
                    pF.y - liftF,
                    pN.centerX + pN.halfW * 0.92,
                    pN.y - liftN + 1,
                    pN.centerX - pN.halfW * 0.92,
                    pN.y - liftN + 1,
                ],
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

                // Sugar Fever magnetic tether arc!
                if (o.magnetPulled && alive.length > 0) {
                    const pc = alive[0];
                    const px = this._laneToScreenX(pc.laneX, 0);
                    const py = this._camPlayerY - pc.yLift - 40;
                    VfxDraw.withAlpha(g, 0.55, () => {
                        g.drawLine(sx, sy - 42 * s, px, py, CANDY_LEMON, 4 * s);
                    });
                }

                this._drawTrackCube(g, sx, sy, 92 * s, o.value, o.laneX, relation, s);
            } else if (o.kind === 'cash') {
                this._drawStarCoinGem(g, sx, sy, 46 * s, o.id);
            } else if (o.kind === 'ring') {
                this._drawJumpHoop(g, sx, sy, s);
            } else if (o.kind === 'wedge') {
                this._drawRazorWedge(g, sx, sy, s, o.id);
            } else if (o.kind === 'barrier') {
                this._drawCandyBarrier(g, sx, sy, o.width * proj.halfW * 1.12, s);
            } else if (o.kind === 'roller') {
                this._drawSpinningRoller(g, proj.centerX, proj.halfW, sx, sy, o, s);
            }
        }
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
        s: number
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
            1.0,
            0,
            0,
            laneX,
            false,
            'classic',
            'normal',
            false,
            0,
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

            const leftPts: number[] = [];
            const rightPts: number[] = [];
            const count = c.trail.length;

            for (let i = 0; i < count; i++) {
                const sm = c.trail[i];
                const dz = sm.z - this._z;
                if (dz < -360) continue;
                const p = this._project(dz);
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

            if (leftPts.length < 4) continue;

            const poly: number[] = [];
            for (let i = 0; i < leftPts.length; i += 2) poly.push(leftPts[i], leftPts[i + 1]);
            for (let i = rightPts.length - 2; i >= 0; i -= 2) poly.push(rightPts[i], rightPts[i + 1]);

            if (this._isFever || this._model.equippedSkin === 'rainbow') {
                // Multi-band rainbow candy ribbon!
                const bands = 5;
                for (let b = 0; b < bands; b++) {
                    const f0 = b / bands;
                    const f1 = (b + 1) / bands;
                    const bPoly: number[] = [];
                    for (let i = 0; i < leftPts.length; i += 2) {
                        const lx = leftPts[i];
                        const ly = leftPts[i + 1];
                        const rx = rightPts[i];
                        bPoly.push(lx + (rx - lx) * f0, ly);
                    }
                    for (let i = leftPts.length - 2; i >= 0; i -= 2) {
                        const lx = leftPts[i];
                        const ly = leftPts[i + 1];
                        const rx = rightPts[i];
                        bPoly.push(lx + (rx - lx) * f1, ly);
                    }
                    const col = RAINBOW_COLS[(b + Math.floor(this._time * 10)) % RAINBOW_COLS.length];
                    VfxDraw.withAlpha(g, 0.56, () => g.drawPoly(0, 0, bPoly, col));
                }
            } else {
                VfxDraw.withAlpha(g, 0.44, () => g.drawPoly(0, 0, poly, baseCol));
                // Inner glossy white sheen line down the center of the jelly ribbon
                const midLine: number[] = [];
                for (let i = 0; i < leftPts.length; i += 2) {
                    midLine.push((leftPts[i] + rightPts[i]) * 0.5, leftPts[i + 1]);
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
            if (dist > 0.16 && dist < 0.85) {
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
        const blinkHide = this._invulnTimer > 0 && Math.floor(this._time * 22) % 2 === 0;
        if (blinkHide) return;

        for (let i = 0; i < this._cubes.length; i++) {
            const c = this._cubes[i];
            let sx = this._laneToScreenX(c.laneX, 0);
            let sy = this._camPlayerY - c.yLift;
            let sz = 104;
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

            // Sugar Fever orbiting 4-point candy sparkles around player cube (ZERO big halo circles!)
            if (this._isFever && !c.falling) {
                for (let sp = 0; sp < 3; sp++) {
                    const ang = this._time * 5.2 + (sp * Math.PI * 2) / 3;
                    const spX = sx + Math.cos(ang) * sz * 0.68;
                    const spY = sy - sz * 0.55 + Math.sin(ang) * sz * 0.42;
                    this._drawSparkleStar(g, spX, spY, 10, RAINBOW_COLS[(sp * 2) % RAINBOW_COLS.length], '#FFFFFF');
                }
            }

            const drawSx = c.crushedTimer > 0 ? 1.52 : c.sx;
            this._drawJellyCube(
                g,
                sx,
                sy,
                sz,
                c.value,
                drawSx,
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
        }
    }

    /**
     * Seamless Cohesive Glossy 3D Candy-Pillow Cube Renderer:
     * - Smooth rounded-rectangle 3D extruded candy underside (zero diagonal corner spikes!)
     * - Elastic top-pillow inertia shift & squash-stretch + banking lean
     * - Subtle glossy top-edge bevel highlight tucked cleanly inside the top curve
     * - Translucent inner candy belly bounce-light + dual white specular bean highlights
     * - ONE crisp large number cleanly centered in upper-middle front face + cute reactive kawaii face below
     * - Reused cleanly for LIVE animated 3D skin previews inside the Shop!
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
        const w = size * sx;
        const h = size / Math.sqrt(Math.max(0.55, sx));
        const colors = getTierColors(val);

        let topCol = colors.top;
        let frontCol = colors.front;
        let sideCol = colors.side;
        let glowCol = colors.glow;

        if (isPlayer && skin === 'watermelon') {
            topCol = '#FF7AA2';
            frontCol = '#FF4D79';
            sideCol = '#BE123C';
            glowCol = '#FFE4EC';
        } else if (isPlayer && (skin === 'rainbow' || this._isFever)) {
            const idx = Math.floor(this._time * (this._isFever ? 11 : 5.5)) % RAINBOW_COLS.length;
            topCol = RAINBOW_COLS[idx];
            frontCol = RAINBOW_COLS[(idx + 1) % RAINBOW_COLS.length];
            sideCol = RAINBOW_COLS[(idx + 2) % RAINBOW_COLS.length];
            glowCol = '#FFFDF7';
        } else if (isPlayer && skin === 'gold') {
            topCol = '#FEF9C3';
            frontCol = '#FACC15';
            sideCol = '#B45309';
            glowCol = '#FFFFFF';
        }

        const outlineCol = trackRel === 'match' ? '#CA8A04' : trackRel === 'big' ? '#9F1239' : OUTLINE;
        const lineW = Math.max(2.0, size * 0.034);

        const hasRot = Math.abs(bankDeg) > 0.25;
        if (hasRot) {
            g.save();
            g.rotate((bankDeg * Math.PI) / 180, x, y);
        }

        const hw = w * 0.5;
        const r = Math.min(24, Math.min(w, h) * 0.28);
        const depthY = Math.max(7, h * 0.14);
        const depthX = clamp(-laneX * 0.55, -0.5, 0.5) * w * 0.1;
        const shearShift = shearX * w * 0.16;

        const baseX = x - hw + depthX;
        const fy = y - h - depthY * 0.45;
        const fx = x - hw + shearShift;

        // 1. Seamless rounded 3D extruded candy underside lip (zero sharp side spikes!)
        g.drawPath(
            baseX,
            fy + depthY,
            roundRectPath(w, h, r),
            { fillStyle: sideCol },
            { strokeStyle: outlineCol, lineWidth: lineW }
        );

        // 2. Plump glossy rounded front candy-pillow body
        g.drawPath(
            fx,
            fy,
            roundRectPath(w, h, r),
            { fillStyle: frontCol },
            { strokeStyle: outlineCol, lineWidth: lineW }
        );

        // 3. Glossy domed top-edge bevel highlight tucked cleanly INSIDE the top curve
        const inset = Math.max(3.5, lineW * 1.15);
        const innerW = Math.max(8, w - inset * 2);
        const innerR = Math.max(4, r - inset * 0.8);
        g.drawPath(fx + inset, fy + inset * 0.85, roundRectPath(innerW, Math.max(8, h * 0.34), innerR), {
            fillStyle: topCol,
        });
        VfxDraw.withAlpha(g, 0.36, () => {
            g.drawPath(fx + inset + 2, fy + inset * 0.9, roundRectPath(Math.max(6, innerW - 4), Math.max(5, h * 0.13), Math.max(3, innerR * 0.7)), {
                fillStyle: '#FFFFFF',
            });
        });

        // 4. Translucent inner candy belly subsurface bounce-light glow
        VfxDraw.withAlpha(g, 0.3, () => {
            g.drawPath(
                fx + w * 0.09,
                fy + h * 0.65,
                roundRectPath(w * 0.82, h * 0.25, Math.max(4, r * 0.5)),
                { fillStyle: glowCol }
            );
        });

        // 5. Skin-specific glossy details cleanly tucked inside rounded bounds
        if (isPlayer && skin === 'watermelon') {
            const rindH = Math.max(9, h * 0.14);
            g.drawPath(fx + inset, fy + h - rindH - inset * 0.5, roundRectPath(innerW, rindH, Math.max(4, innerR * 0.65)), {
                fillStyle: '#22C55E',
            });
            g.drawPath(fx + inset + 3, fy + h - rindH - inset * 0.5 - Math.max(2.5, h * 0.035), roundRectPath(Math.max(4, innerW - 6), Math.max(2.5, h * 0.04), 2), {
                fillStyle: '#DCFCE7',
            });
            g.drawCircle(fx + w * 0.22, fy + h * 0.24, Math.max(2, size * 0.026), OUTLINE);
            g.drawCircle(fx + w * 0.78, fy + h * 0.28, Math.max(2, size * 0.026), OUTLINE);
        } else if (isPlayer && skin === 'gold') {
            // Subtle warm inner champagne shimmer band clipped comfortably inside the pillow
            const sweep = ((this._time * 0.9) % 1.4) - 0.2;
            const bandX = clamp(fx + w * (0.14 + sweep * 0.55), fx + inset + 4, fx + w - inset - w * 0.22);
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawPath(bandX, fy + inset + 4, roundRectPath(w * 0.18, h - inset * 2 - 8, 6), { fillStyle: '#FFFFFF' });
            });
        }

        // 6. Dual white candy specular bean highlights (upper-left gloss pill + pinpoint dot)
        const shineX = fx + w * 0.14;
        const shineY = fy + h * 0.10;
        VfxDraw.withAlpha(g, 0.76, () => {
            g.drawPath(shineX, shineY, roundRectPath(Math.max(5, w * 0.2), Math.max(3.5, h * 0.09), 5), { fillStyle: '#FFFFFF' });
            g.drawCircle(shineX + w * 0.26, shineY + h * 0.045, Math.max(2, size * 0.03), '#FFFFFF');
        });

        // 7. ONE crisp large 2048 number cleanly centered on the front face (ZERO redundant duplicate number!)
        const label = format2048(val);
        const fz = Math.round(Math.max(15, size * (label.length >= 4 ? 0.27 : isPlayer ? 0.35 : 0.39)));
        const numY = isPlayer ? fy + h * 0.16 : fy + h * 0.5 - fz * 0.56;
        VfxDraw.drawText(
            g,
            label,
            x + shearShift,
            numY,
            `bold ${fz}px PingFang SC`,
            '#FFFFFF',
            OUTLINE,
            3.2,
            'center'
        );

        // 8. Cute Kawaii Reactive Face on player cubes cleanly below the single number
        if (isPlayer && size >= 52) {
            this._drawKawaiiFace(g, x + shearShift, fy + h * 0.69, size, expr, blinking);
        }

        // 9. White tier-up merge flash overlay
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
        const pts = [
            cx, cy - r,
            cx + inner, cy - inner,
            cx + r, cy,
            cx + inner, cy + inner,
            cx, cy + r,
            cx - inner, cy + inner,
            cx - r, cy,
            cx - inner, cy - inner,
        ];
        g.drawPoly(0, 0, pts, fill, OUTLINE, Math.max(1.2, r * 0.14));
        g.drawCircle(cx, cy, r * 0.25, core);
    }

    /** Custom Glossy VFX: directional jelly splash droplets, crisp shock rings, wedge blade glint & 3D confetti! */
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
                // Teardrop tail pointing opposite velocity + glossy bulb head
                g.drawPoly(
                    0,
                    0,
                    [
                        d.x - ux * tailLen,
                        d.y - uy * tailLen,
                        d.x + nx * rad * 0.78,
                        d.y + ny * rad * 0.78,
                        d.x + ux * rad * 0.9,
                        d.y + uy * rad * 0.9,
                        d.x - nx * rad * 0.78,
                        d.y - ny * rad * 0.78,
                    ],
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
                    [
                        p.x + (-hw * cos - -hh * sin),
                        p.y + (-hw * sin + -hh * cos),
                        p.x + (hw * cos - -hh * sin),
                        p.y + (hw * sin + -hh * cos),
                        p.x + (hw * cos - hh * sin),
                        p.y + (hw * sin + hh * cos),
                        p.x + (-hw * cos - hh * sin),
                        p.y + (-hw * sin + hh * cos),
                    ],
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
        opts?: { radius?: number; activeGlow?: string; borderW?: number }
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

    /** Crisp marshmallow toast pills & floating arcade callouts rendered cleanly ABOVE cubes on HUD layer. */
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
                    VfxDraw.drawText(
                        g,
                        f.text,
                        f.x,
                        f.y,
                        `bold ${Math.round(f.size)}px PingFang SC`,
                        f.color,
                        OUTLINE,
                        3.5,
                        'center'
                    );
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
        // 1. Coin Pill (top-left is 100% clear!)
        const coinPulse = this._coinPopTimer > 0 ? Math.sin((this._coinPopTimer / 0.3) * Math.PI) * 0.08 : 0;
        const coinSpr: UiButtonSpring = { hoverT: 0, pressT: 0, popT: coinPulse * 4, shakeT: 0 };
        const coinBox = this._drawCandyPill(g, 18, 22, 152, 56, CREAM, CANDY_LEMON_LIP, coinSpr);
        this._drawIcon(g, 'coin', coinBox.bx + 28, coinBox.cy, 30);
        VfxDraw.drawText(
            g,
            `${this._model.coins}`,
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
                `无尽 · 最高 ${format2048(this._model.endlessBest)}`,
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

        // 3. Three Circular PNG Arcade Buttons (Skin, Endless/Stage, Sound)
        const shopBtn = this._drawCandyCircle(g, 520, 50, 26, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('hud_shop'));
        this._drawIcon(g, 'star', shopBtn.cx, shopBtn.cy, 27);

        const modeBtn = this._drawCandyCircle(
            g,
            586,
            50,
            26,
            this._model.endlessMode ? CANDY_MINT : CANDY_GRAPE,
            this._model.endlessMode ? CANDY_MINT_LIP : CANDY_GRAPE_LIP,
            this._uiState.getSpring('hud_mode')
        );
        this._drawIcon(g, this._model.endlessMode ? 'flag' : 'portal', modeBtn.cx, modeBtn.cy, 26);

        const muteBtn = this._drawCandyCircle(
            g,
            652,
            50,
            26,
            this._model.muted ? '#E2E8F0' : CANDY_SKY,
            this._model.muted ? '#94A3B8' : CANDY_SKY_LIP,
            this._uiState.getSpring('hud_mute')
        );
        this._drawIcon(g, this._model.muted ? 'sound_off' : 'sound_on', muteBtn.cx, muteBtn.cy, 26);

        // 4. Sugar Fever / Combo Decay Timer Pill (right below top center pill!)
        if (this._phase === 'run') {
            if (this._isFever) {
                const ratio = clamp(this._feverTimer / FEVER_DURATION, 0, 1);
                const fCol = RAINBOW_COLS[Math.floor(this._time * 8) % RAINBOW_COLS.length];
                const fBox = this._drawCandyPill(g, 186, 90, 348, 42, fCol, CANDY_PINK_LIP);
                this._drawIcon(g, 'flame', fBox.bx + 26, fBox.cy - 2, 24);
                this._drawIcon(g, 'star', fBox.bx + fBox.sw - 26, fBox.cy - 2, 22);
                VfxDraw.drawText(g, 'SUGAR FEVER ×2', fBox.cx, fBox.by + 6, 'bold 19px PingFang SC', '#FFFFFF', OUTLINE, 2.5, 'center');
                // Fever drain bar
                g.drawPath(fBox.bx + 46, fBox.by + 30, roundRectPath(fBox.sw - 92, 7, 3.5), { fillStyle: OUTLINE });
                g.drawPath(fBox.bx + 47.5, fBox.by + 31.5, roundRectPath(Math.max(4, (fBox.sw - 95) * ratio), 4, 2), { fillStyle: CANDY_LEMON });
            } else if (this._model.mergeChain >= 1 && this._comboTimer > 0) {
                const decayRatio = clamp(this._comboTimer / COMBO_DECAY_MAX, 0, 1);
                const cBox = this._drawCandyPill(g, 228, 90, 264, 38, CREAM, CANDY_ORANGE_LIP);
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
                    const px = cBox.bx + 150 + p * 23;
                    const lit = p < this._model.mergeChain;
                    g.drawCircle(px, cBox.by + 15, 7, lit ? CANDY_PINK : '#E2E8F0', OUTLINE, 1.8);
                }
                // Visible 3.5s combo decay timer strip
                const bw = cBox.sw - 40;
                g.drawPath(cBox.bx + 20, cBox.by + 27, roundRectPath(bw, 6, 3), { fillStyle: '#E2E8F0' });
                g.drawPath(cBox.bx + 20, cBox.by + 27, roundRectPath(Math.max(4, bw * decayRatio), 6, 3), { fillStyle: CANDY_ORANGE });
            }
        }

        // 5. Ready Overlay: Clean Floating Candy Title Emblem + Minimal Visual Swipe-Hint Arrows (ZERO text walls!)
        if (this._phase === 'ready' && !this._shopOpen) {
            const bob = Math.sin(this._time * 3.2) * 7;
            // Glossy Candy Title Emblem
            const emX = 114;
            const emY = 290 + bob;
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
            const hintY = 508;
            this._drawCandyPill(g, W * 0.5 - 124, hintY, 248, 60, CREAM, CANDY_SKY_LIP);
            const slideX = W * 0.5 + Math.sin(this._time * 3.8) * 58;
            // Track groove inside swipe pill
            g.drawPath(W * 0.5 - 78, hintY + 24, roundRectPath(156, 12, 6), { fillStyle: '#E0F2FE' }, { strokeStyle: '#93C5FD', lineWidth: 1.5 });
            // Left & right candy arrows
            g.drawPoly(0, 0, [W * 0.5 - 98, hintY + 30, W * 0.5 - 82, hintY + 19, W * 0.5 - 82, hintY + 41], CANDY_SKY, OUTLINE, 2);
            g.drawPoly(0, 0, [W * 0.5 + 98, hintY + 30, W * 0.5 + 82, hintY + 19, W * 0.5 + 82, hintY + 41], CANDY_SKY, OUTLINE, 2);
            // Animated glossy candy thumb orb
            g.drawCircle(slideX, hintY + 30, 16, CANDY_PINK, OUTLINE, 2.8);
            g.drawCircle(slideX - 5, hintY + 25, 4.5, '#FFFFFF');
        }

        // 6. Finish Ramp Timing Bar & Bottom Thumb-Zone Split/Merge Toy Pill (cleanly right of bottom-left #hub-back!)
        if (this._phase === 'run' && !this._shopOpen) {
            const rem = this._trackLen - this._z;
            const inTimingWindow = !this._model.endlessMode && !this._sprintBoosted && rem < 440 && rem > 0;

            if (inTimingWindow) {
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
                const isSplit = this._splitHeld;
                const fill = isSplit ? CANDY_MINT : CANDY_ORANGE;
                const lip = isSplit ? CANDY_MINT_LIP : CANDY_ORANGE_LIP;
                const btn = this._drawCandyPill(g, 170, 1140, 380, 84, fill, lip, this._uiState.getSpring('split_btn'));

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

    /** Marshmallow Shop Card with LIVE wobbling 3D jelly cube previews inside all 4 skin tiles! */
    private _drawShop(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.52, () => g.drawRect(0, 0, W, H, OUTLINE));
        this._drawCandyCard(g, 46, 174, W - 92, 796, 34, CANDY_SKY);

        // Header
        this._drawIcon(g, 'star', 92, 219, 32);
        VfxDraw.drawText(g, '果冻工坊', 118, 203, 'bold 30px PingFang SC', OUTLINE, 'transparent', 0, 'left');

        // Header coin balance pill
        const bal = this._drawCandyPill(g, 434, 195, 148, 46, '#FEF9C3', CANDY_LEMON_LIP);
        this._drawIcon(g, 'coin', bal.bx + 24, bal.cy, 24);
        VfxDraw.drawText(g, `${this._model.coins}`, bal.bx + 42, bal.cy - 11, 'bold 20px PingFang SC', OUTLINE, 'transparent', 0, 'left');

        // Close button
        const cls = this._drawCandyCircle(g, 634, 219, 25, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('shop_close'));
        this._drawIcon(g, 'close', cls.cx, cls.cy, 24);

        // 2x2 Skin Tiles with LIVE 3D wobbling jelly cubes!
        for (let i = 0; i < JELLY_SKINS.length; i++) {
            const skin = JELLY_SKINS[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = 74 + col * 296;
            const cy = 286 + row * 336;
            const owned = this._model.ownedSkins.includes(skin.id);
            const active = this._model.equippedSkin === skin.id;
            const sp = this._uiState.getSpring(`skin_${i}`);

            const tileFill = active ? '#ECFDF5' : '#FFF8F0';
            const tileLip = active ? CANDY_MINT_LIP : '#E2D4F0';
            const tile = this._drawCandyPill(g, cx, cy, 276, 314, tileFill, tileLip, sp, {
                radius: 26,
                activeGlow: active ? CANDY_MINT : undefined,
            });

            // Soft pastel stage spotlight behind live 3D preview cube
            const stageY = tile.by + 132;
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
                86,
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
            VfxDraw.drawText(g, skin.name, tile.cx, tile.by + 162, 'bold 23px PingFang SC', OUTLINE, 'transparent', 0, 'center');
            VfxDraw.drawText(g, skin.desc, tile.cx, tile.by + 194, 'bold 14px PingFang SC', '#645480', 'transparent', 0, 'center');

            // Action button pill at tile bottom (high-contrast locked price pills!)
            const affordable = this._model.coins >= skin.price;
            const btnFill = active ? CANDY_MINT : owned ? CANDY_SKY : affordable ? '#FEF3C7' : '#EDE9FE';
            const btnLip = active ? CANDY_MINT_LIP : owned ? CANDY_SKY_LIP : affordable ? '#F59E0B' : '#A78BFA';
            const b = this._drawCandyPill(g, tile.bx + 20, tile.by + 236, tile.sw - 40, 54, btnFill, btnLip);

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
    }

    /** Compact Glossy Candy Victory Card (zero 200px empty voids!) */
    private _drawWinOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.48, () => g.drawRect(0, 0, W, H, OUTLINE));
        const pop = easeOutBack(this._modalPopT);
        const dy = (1 - pop) * 40;
        const cardH = this._doubled ? 446 : 514;
        const cardY = 316 + dy;
        this._drawCandyCard(g, 76, cardY, 568, cardH, 36, CANDY_LEMON);

        // 3 Celebratory PNG Stars crowning top rim
        this._drawIcon(g, 'star', W * 0.5 - 66, cardY + 6, 44);
        this._drawIcon(g, 'star', W * 0.5, cardY - 12, 58);
        this._drawIcon(g, 'star', W * 0.5 + 66, cardY + 6, 44);

        VfxDraw.drawText(g, `×${this._targetMult} 完美着陆!`, W * 0.5, cardY + 46, 'bold 40px PingFang SC', CANDY_PINK, OUTLINE, 4, 'center');

        // Compact 2-pill stat strip (Final Cube | Payout)
        const finalVal = this._cubes[0]?.value ?? 2;
        const leftStat = this._drawCandyPill(g, 116, cardY + 120, 224, 96, '#FFF1F2', '#FBCFE8', undefined, { radius: 24 });
        VfxDraw.drawText(g, '最终果冻', leftStat.cx, leftStat.by + 14, 'bold 16px PingFang SC', '#831843', 'transparent', 0, 'center');
        VfxDraw.drawText(g, format2048(finalVal), leftStat.cx, leftStat.by + 42, 'bold 34px PingFang SC', CANDY_PINK, OUTLINE, 2.5, 'center');

        const rightStat = this._drawCandyPill(g, 380, cardY + 120, 224, 96, '#FEFCE8', '#FDE68A', undefined, { radius: 24 });
        VfxDraw.drawText(g, '结算奖励', rightStat.cx, rightStat.by + 14, 'bold 16px PingFang SC', '#854D0E', 'transparent', 0, 'center');
        this._drawIcon(g, 'coin', rightStat.cx - 48, rightStat.by + 60, 30);
        VfxDraw.drawText(g, `+${this._lastPayout}`, rightStat.cx + 16, rightStat.by + 44, 'bold 32px PingFang SC', '#16A34A', OUTLINE, 2.2, 'center');

        // Compact close-call badge strip
        VfxDraw.drawText(
            g,
            `极限擦身 ${this._closeCalls} 次  ·  本局最高 ${format2048(this._runMaxValue)}`,
            W * 0.5,
            cardY + 240,
            'bold 18px PingFang SC',
            '#645480',
            'transparent',
            0,
            'center'
        );

        // Tightly placed action buttons
        if (!this._doubled) {
            const dbl = this._drawCandyPill(g, 120, 628 + dy, 480, 72, CANDY_PINK, CANDY_PINK_LIP, this._uiState.getSpring('win_double'));
            this._drawIcon(g, 'star', dbl.bx + 42, dbl.cy, 30);
            this._drawIcon(g, 'coin', dbl.bx + dbl.sw - 42, dbl.cy, 28);
            VfxDraw.drawText(g, `双倍领取 +${this._lastPayout}`, dbl.cx, dbl.cy - 14, 'bold 26px PingFang SC', '#FFFFFF', OUTLINE, 2.8, 'center');
        }
        const nextY = (this._doubled ? 656 : 716) + dy;
        const nxt = this._drawCandyPill(g, 120, nextY, 392, 74, CANDY_MINT, CANDY_MINT_LIP, this._uiState.getSpring('win_next'));
        this._drawIcon(g, 'play', nxt.bx + 44, nxt.cy, 30);
        VfxDraw.drawText(g, '下一关', nxt.cx + 12, nxt.cy - 15, 'bold 28px PingFang SC', '#FFFFFF', OUTLINE, 2.8, 'center');

        const skBtn = this._drawCandyCircle(g, 560, nextY + 37, 37, CANDY_LEMON, CANDY_LEMON_LIP, this._uiState.getSpring('win_shop'));
        this._drawIcon(g, 'crown', skBtn.cx, skBtn.cy, 34);
    }

    /** Compact Glossy Candy Retry Card (zero empty voids!) */
    private _drawFailOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.48, () => g.drawRect(0, 0, W, H, OUTLINE));
        const pop = easeOutBack(this._modalPopT);
        const dy = (1 - pop) * 40;
        const cardH = this._revived ? 430 : 496;
        const cardY = 322 + dy;
        this._drawCandyCard(g, 76, cardY, 568, cardH, 36, CANDY_ORANGE);

        this._drawIcon(g, 'warning', W * 0.5, cardY - 4, 52);
        VfxDraw.drawText(g, '差一点就过啦!', W * 0.5, cardY + 46, 'bold 38px PingFang SC', CANDY_PINK, OUTLINE, 4, 'center');

        // Compact 2-pill stat strip (This Run | Best)
        const s1 = this._drawCandyPill(g, 116, cardY + 118, 224, 92, '#FFF7ED', '#FED7AA', undefined, { radius: 24 });
        VfxDraw.drawText(g, '本局最高', s1.cx, s1.by + 14, 'bold 16px PingFang SC', '#9A3412', 'transparent', 0, 'center');
        VfxDraw.drawText(g, format2048(this._runMaxValue), s1.cx, s1.by + 40, 'bold 33px PingFang SC', CANDY_ORANGE, OUTLINE, 2.5, 'center');

        const s2 = this._drawCandyPill(g, 380, cardY + 118, 224, 92, '#FEFCE8', '#FDE68A', undefined, { radius: 24 });
        VfxDraw.drawText(g, '历史最高', s2.cx, s2.by + 14, 'bold 16px PingFang SC', '#854D0E', 'transparent', 0, 'center');
        this._drawIcon(g, 'crown', s2.cx - 46, s2.by + 58, 28);
        VfxDraw.drawText(g, format2048(this._model.bestValue), s2.cx + 16, s2.by + 42, 'bold 32px PingFang SC', CANDY_PINK, OUTLINE, 2.5, 'center');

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

        if (!this._revived) {
            const rev = this._drawCandyPill(g, 120, 616 + dy, 480, 72, CANDY_MINT, CANDY_MINT_LIP, this._uiState.getSpring('fail_revive'));
            this._drawIcon(g, 'shield', rev.bx + 42, rev.cy, 30);
            VfxDraw.drawText(
                g,
                `护盾复活 (${format2048(Math.max(4, this._recentRunValue))})`,
                rev.cx + 14,
                rev.cy - 14,
                'bold 25px PingFang SC',
                '#FFFFFF',
                OUTLINE,
                2.8,
                'center'
            );
        }
        const retryY = (this._revived ? 648 : 706) + dy;
        const ret = this._drawCandyPill(g, 120, retryY, 392, 74, CANDY_ORANGE, CANDY_ORANGE_LIP, this._uiState.getSpring('fail_retry'));
        this._drawIcon(g, 'reset', ret.bx + 44, ret.cy, 30);
        VfxDraw.drawText(g, '再来一局', ret.cx + 12, ret.cy - 15, 'bold 28px PingFang SC', '#FFFFFF', OUTLINE, 2.8, 'center');

        const skBtn = this._drawCandyCircle(g, 560, retryY + 37, 37, CANDY_LEMON, CANDY_LEMON_LIP, this._uiState.getSpring('fail_shop'));
        this._drawIcon(g, 'crown', skBtn.cx, skBtn.cy, 34);
    }
}
