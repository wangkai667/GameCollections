/**
 * 《解开耳机线》 (Tangle Master 2.5D Commercial IAA Edition) — Main Controller (Business Layer).
 * Connects BaseGameEntry with Verlet Soft-Body UntangleModel, 2.5D UntangleRenderer,
 * Procedural ASMR UntangleAudio, Soft-Currency UntangleMetaStore & Switch-Controlled UntangleAdManager.
 */
import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { SCREEN_RESIZE_EVENT } from '../framework/ui/ScreenAdapter';
import {
    AchievementId,
    ACHIEVEMENTS,
    BoardShape,
    CORD_SKINS,
    CordSkinId,
    DESIGN_H,
    DESIGN_W,
    ECONOMY_CONFIG,
    getStreakFlameTier,
    getTodayDateKey,
    LAYOUT,
    resolveEffectiveSkin,
    ROPE_COLOR_MAP,
    ROPE_COLORS,
    ROPE_FEEL,
    RopeColorId,
    SCENE_THEME_UNLOCKS,
    SKIN_CYCLE_ORDER,
    SkinThemeId,
    THEME_PALETTES,
    UNTANGLE_AD_CONFIG,
} from './UntangleConfig';
import { UntangleAdManager } from './UntangleAdManager';
import { UntangleAudio } from './UntangleAudio';
import { UntangleMetaStore } from './UntangleMetaStore';
import { CustomKnotKind, UntangleModel, Vec2 } from './UntangleModel';
import {
    BadgeToastState,
    CareerStatsSnapshot,
    ComboBannerState,
    DrawerTab,
    FloatBubbleVfx,
    ParticleVfx,
    RenderContextState,
    RingShardVfx,
    SocketRippleVfx,
    UiHitRect,
    UntangleRenderer,
} from './UntangleRenderer';

const SAVE_KEY = 'wc_untangle_rope_v2';

interface WxLaunchOptions {
    query?: Record<string, string>;
}

interface WxLifecycleRuntime {
    getLaunchOptionsSync?: () => WxLaunchOptions;
    getMenuButtonBoundingClientRect?: () => { left: number; top: number; right: number; bottom: number; width: number; height: number };
    getWindowInfo?: () => { windowWidth: number; windowHeight: number; safeArea?: { top: number; bottom: number } };
    getSystemInfoSync?: () => { windowWidth: number; windowHeight: number; safeArea?: { top: number; bottom: number } };
    shareAppMessage?: (opts: { title: string; imageUrl?: string; query?: string }) => void;
    onHide?: (cb: () => void) => void;
    offHide?: (cb: () => void) => void;
    onShow?: (cb: (res?: WxLaunchOptions) => void) => void;
    offShow?: (cb: (res?: WxLaunchOptions) => void) => void;
    onAudioInterruptionBegin?: (cb: () => void) => void;
    offAudioInterruptionBegin?: (cb: () => void) => void;
    onAudioInterruptionEnd?: (cb: () => void) => void;
    offAudioInterruptionEnd?: (cb: () => void) => void;
    onMemoryWarning?: (cb: () => void) => void;
    offMemoryWarning?: (cb: () => void) => void;
    onWindowResize?: (cb: () => void) => void;
    offWindowResize?: (cb: () => void) => void;
}

const CREATOR_SHAPES: readonly BoardShape[] = ['studio_grid', 'double_ring', 'dual_rail'];

export class UntangleGameEntry extends BaseGameEntry {
    private _model!: UntangleModel;
    private _renderer!: UntangleRenderer;
    private _audio!: UntangleAudio;
    private _meta = new UntangleMetaStore();
    private _ads!: UntangleAdManager;
    private _overscanSprite!: Laya.Sprite;
    private _overscanColor = '';
    private _overscanW = 0;
    private _overscanH = 0;
    private _stageWrap!: Laya.Sprite;

    private _scale = 1;
    private _offsetX = 0;
    private _offsetY = 0;
    private _safeTopOffset = 0;
    private _capsuleSafeRight = 515;
    /** Damped micro screen-shake state (px) */
    private _shakeMag = 0;
    private _shakePhase = 0;
    /** 2-tap safety window for top-bar quick restart when progress exists */
    private _restartConfirmTimer = 0;
    /** Clear-board beat-drop radial shockwave timer (0.45 -> 0) */
    private _dropPulseTimer = 0;
    /** Creator studio active deck cycle index */
    private _creatorShapeIdx = 0;
    /** Pre-allocated RenderContextState reused in-place every frame (zero hot-loop object churn!) */
    private _renderCtx: RenderContextState | null = null;

    // Pre-allocated zero-GC VFX pools
    private _particles: ParticleVfx[] = [];
    private _floatBubbles: FloatBubbleVfx[] = [];
    private _ripples: SocketRippleVfx[] = [];
    private _ringShards: RingShardVfx[] = [];
    private _hitRects: UiHitRect[] = [];
    private _comboBanner: ComboBannerState = { active: false, combo: 0, text: '', t: 0, dur: 1.15 };
    private _badgeToast: BadgeToastState = { active: false, icon: '🏅', titleZh: '', color: '#F59E0B', t: 0, dur: 2.4 };
    private _badgeToastQueue: AchievementId[] = [];
    private _careerStatsScratch: CareerStatsSnapshot = { totalClears: 0, total3Stars: 0, maxCombo: 1, maxStreak: 0 };

    // Modal & navigation overlays
    private _drawerTab: DrawerTab = 'none';
    private _showSettings = false;
    private _showCheckIn = false;
    private _showTitle = true;
    private _titleAlpha = 1;
    private _modalAlpha = 0;

    private _time = 0;
    /** Fixed 60Hz simulation accumulator (prevents 60Hz vs 120Hz/144Hz Verlet drift!) */
    private _simAccum = 0;
    private _levelPop = 1;
    private _victoryDelayTimer = 0;
    private _victoryRevealSec = 0;
    private _starsPoppedCount = 0;
    private _victoryCoinClinked = false;
    private _winStreak = 0;
    private _streakAtRisk = 0;
    private _idleSec = 0;
    private _consecutiveUndos = 0;
    private _pressId: string | null = null;
    private _crossingsAtDragStart = 0;
    private _dragStartMs = 0;
    private _dragStartPt: Vec2 = { x: 0, y: 0 };
    private _dragUncrossStreak = 0;
    private _lastTensionNotch = 0;
    private _wasSelectedBeforeDown: { ropeId: number; end: 'A' | 'B' | 'C' } | null = null;
    private _lastHapticMs = 0;
    private _lastUncrossAudioMs = 0;
    private _lastCordBrushMs = 0;
    private _lastDragSparkMs = 0;
    private _heartbeatAccum = 0;
    private _todayKey: string = getTodayDateKey();

    /** Pre-allocated zero-GC scratch arrays for live 6-stem multi-track synth & EQ bars */
    private readonly _stemMask: boolean[] = [false, false, false, false, false, false];
    private readonly _stemColors: Array<RopeColorId | null> = [null, null, null, null, null, null];

    /** Silent DDA counter: consecutive fails on the SAME level (grants +1 grace move on 2nd+ fail, capped +2) */
    private _consecutiveFailsOnLevel = 0;
    private _lastFailedLevel = -1;
    /** Monotonic board epoch so async rewarded ad callbacks never mutate a switched level */
    private _boardSessionId = 0;
    private _pendingVictoryAds = false;
    private _isShowcaseMode = false;
    /** Tracks last applied WeChat/Web deep-link query so wx.onShow foreground resume never wipes in-progress boards! */
    private _lastAppliedQueryKey = '';

    private _keyHandler: ((e: KeyboardEvent) => void) | null = null;
    private _visHandler: (() => void) | null = null;
    private _wxHideHandler: (() => void) | null = null;
    private _wxShowHandler: ((res?: WxLaunchOptions) => void) | null = null;
    private _wxAudioIntBeginHandler: (() => void) | null = null;
    private _wxAudioIntEndHandler: (() => void) | null = null;
    private _wxMemWarnHandler: (() => void) | null = null;
    private _wxResizeHandler: (() => void) | null = null;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this._audio = new UntangleAudio();
        this._meta.loadFromJson(this.platform.getStorage(SAVE_KEY));
        this._winStreak = this._meta.currentStreak;
        this._audio.setSfxMuted(!this._meta.sfxEnabled);
        this._audio.setMusicMuted(!this._meta.musicEnabled);

        this._ads = new UntangleAdManager(UNTANGLE_AD_CONFIG, {
            onAdWillShow: () => this._audio.pauseForAdOrBackground(),
            onAdDidClose: () => this._audio.resumeAfterAdOrForeground(),
        });
        this._ads.preload();

        // Resume seamlessly at player's highest unlocked endless level (overridden cleanly by ?showcase=lvX!)
        this._model = new UntangleModel(this._meta.bestLevel);
        this._syncModelHelpersFromMeta();

        // Pre-allocate fixed VFX pools once at startup (zero hot-loop GC)
        for (let i = 0; i < ROPE_FEEL.MAX_PARTICLES; i++) {
            this._particles.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                r: 5,
                color: '#FACC15',
                t: 0,
                dur: 0.55,
                isStar: false,
            });
        }
        for (let i = 0; i < ROPE_FEEL.MAX_FLOAT_TEXTS; i++) {
            this._floatBubbles.push({
                active: false,
                x: 0,
                y: 0,
                text: '',
                bg: '#FEF08A',
                fg: '#0F172A',
                t: 0,
                dur: 0.95,
            });
        }
        for (let i = 0; i < ROPE_FEEL.MAX_RIPPLES; i++) {
            this._ripples.push({
                active: false,
                x: 0,
                y: 0,
                color: '#10B981',
                t: 0,
                dur: ROPE_FEEL.RIPPLE_DUR_SEC,
            });
        }
        for (let i = 0; i < ROPE_FEEL.MAX_RING_SHARDS; i++) {
            this._ringShards.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                angle: 0,
                vAngle: 0,
                platinum: false,
                t: 0,
                dur: ROPE_FEEL.RING_SHARD_DUR_SEC,
            });
        }

        this._overscanSprite = new Laya.Sprite();
        this._overscanSprite.name = 'UntangleOverscanFill';
        this.root.addChild(this._overscanSprite);

        this._stageWrap = new Laya.Sprite();
        this._stageWrap.name = 'UntangleStage750x1334';
        this.root.addChild(this._stageWrap);
        this._renderer = new UntangleRenderer(this._stageWrap);

        this._applyResponsiveLayout();
        this.events.on(SCREEN_RESIZE_EVENT, this._onResize);

        // Unified touch/mouse drag events on Laya.stage
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onPointerOut);

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            this._keyHandler = (e: KeyboardEvent) => this._onKeyDown(e);
            window.addEventListener('keydown', this._keyHandler);
        }

        // Clean background/foreground audio suspend for Web + WeChat Mini-Game compliance
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            this._visHandler = () => {
                if (document.hidden) {
                    this._audio.pauseForAdOrBackground();
                } else {
                    this._todayKey = getTodayDateKey();
                    this._audio.resumeAfterAdOrForeground();
                }
            };
            document.addEventListener('visibilitychange', this._visHandler);
        }
        const wxRt = (globalThis as { wx?: WxLifecycleRuntime }).wx;
        if (wxRt?.onHide && wxRt?.onShow) {
            this._wxHideHandler = () => this._audio.pauseForAdOrBackground();
            this._wxShowHandler = (res?: WxLaunchOptions) => {
                this._todayKey = getTodayDateKey();
                this._audio.resumeAfterAdOrForeground();
                if (!this._isShowcaseMode && res?.query) {
                    this._applyLaunchQuery(res.query);
                }
            };
            wxRt.onHide(this._wxHideHandler);
            wxRt.onShow(this._wxShowHandler);
        }
        if (wxRt?.onAudioInterruptionBegin && wxRt?.onAudioInterruptionEnd) {
            this._wxAudioIntBeginHandler = () => this._audio.pauseForAdOrBackground();
            this._wxAudioIntEndHandler = () => this._audio.resumeAfterAdOrForeground();
            wxRt.onAudioInterruptionBegin(this._wxAudioIntBeginHandler);
            wxRt.onAudioInterruptionEnd(this._wxAudioIntEndHandler);
        }
        if (wxRt?.onMemoryWarning) {
            this._wxMemWarnHandler = () => {
                this._renderer?.onMemoryWarning();
            };
            wxRt.onMemoryWarning(this._wxMemWarnHandler);
        }
        if (wxRt?.onWindowResize) {
            this._wxResizeHandler = () => {
                this._applyResponsiveLayout();
            };
            wxRt.onWindowResize(this._wxResizeHandler);
        }

        this._applyShowcaseModeIfPresent();
        if (!this._isShowcaseMode) {
            this._applyWebUrlKnotIfPresent();
            if (wxRt?.getLaunchOptionsSync) {
                try {
                    const opts = wxRt.getLaunchOptionsSync();
                    if (opts?.query) this._applyLaunchQuery(opts.query);
                } catch {
                    // Ignore launch option errors on restricted runtimes
                }
            }
        }
        this._publishShareContext();
        if (this._showTitle) this._ads.showBanner();
        this._renderFrame();
    }

    protected override onStart(): void {
        this.loop.register(this._onTick);
    }

    protected override onDispose(): void {
        this.loop.unregister(this._onTick);
        this.events.off(SCREEN_RESIZE_EVENT, this._onResize);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onPointerOut);
        if (this._keyHandler && typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyHandler);
            this._keyHandler = null;
        }
        if (this._visHandler && typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this._visHandler);
            this._visHandler = null;
        }
        const wxRt = (globalThis as { wx?: WxLifecycleRuntime }).wx;
        if (this._wxHideHandler && wxRt?.offHide) wxRt.offHide(this._wxHideHandler);
        if (this._wxShowHandler && wxRt?.offShow) wxRt.offShow(this._wxShowHandler);
        if (this._wxAudioIntBeginHandler && wxRt?.offAudioInterruptionBegin) {
            wxRt.offAudioInterruptionBegin(this._wxAudioIntBeginHandler);
        }
        if (this._wxAudioIntEndHandler && wxRt?.offAudioInterruptionEnd) {
            wxRt.offAudioInterruptionEnd(this._wxAudioIntEndHandler);
        }
        if (this._wxMemWarnHandler && wxRt?.offMemoryWarning) {
            wxRt.offMemoryWarning(this._wxMemWarnHandler);
        }
        if (this._wxResizeHandler && wxRt?.offWindowResize) {
            wxRt.offWindowResize(this._wxResizeHandler);
        }
        this._wxHideHandler = null;
        this._wxShowHandler = null;
        this._wxAudioIntBeginHandler = null;
        this._wxAudioIntEndHandler = null;
        this._wxMemWarnHandler = null;
        this._wxResizeHandler = null;
        this._audio?.dispose();
        this._ads?.dispose();
    }

    private _onResize = (): void => {
        this._applyResponsiveLayout();
    };

    private _applyResponsiveLayout(): void {
        const sw = Math.max(1, Laya.stage.width || DESIGN_W);
        const sh = Math.max(1, Laya.stage.height || DESIGN_H);
        const scale = Math.min(sw / DESIGN_W, sh / DESIGN_H);
        this._scale = scale;
        this._offsetX = Math.round((sw - DESIGN_W * scale) * 0.5);
        this._offsetY = Math.round((sh - DESIGN_H * scale) * 0.5);
        this._stageWrap.scale(this._scale, this._scale);
        this._stageWrap.pos(this._offsetX, this._offsetY);

        // Dynamically query WeChat hardware capsule & notch safeArea to keep TopBar unobstructed
        this._safeTopOffset = 0;
        this._capsuleSafeRight = 515;
        const wxRt = (globalThis as { wx?: WxLifecycleRuntime }).wx;
        if (wxRt) {
            try {
                const win = wxRt.getWindowInfo?.() ?? wxRt.getSystemInfoSync?.();
                const cap = wxRt.getMenuButtonBoundingClientRect?.();
                if (win && win.windowWidth > 0 && win.windowHeight > 0) {
                    const ratioX = sw / win.windowWidth;
                    const ratioY = sh / win.windowHeight;
                    if (cap && cap.left > 0) {
                        const capLeftDesign = (cap.left * ratioX - this._offsetX) / Math.max(0.01, scale);
                        this._capsuleSafeRight = Math.max(468, Math.min(515, Math.floor(capLeftDesign - 10)));
                    }
                    const safeTopPx = win.safeArea?.top ?? 0;
                    if (safeTopPx > 0) {
                        const safeTopDesign = (safeTopPx * ratioY - this._offsetY) / Math.max(0.01, scale);
                        this._safeTopOffset = Math.max(0, Math.min(28, Math.round(safeTopDesign - LAYOUT.topBarY + 6)));
                    }
                }
            } catch {
                // Keep safe defaults
            }
        }
        this._overscanW = 0; // Force overscan redraw on next frame
    }

    private _stageToDesign(stageX: number, stageY: number): Vec2 {
        return {
            x: (stageX - this._offsetX) / Math.max(0.01, this._scale),
            y: (stageY - this._offsetY) / Math.max(0.01, this._scale),
        };
    }

    // ========================================================================
    // Strict Fixed 60Hz Accumulator Soft-Body Physics & Render Loop
    // ========================================================================

    private _onTick = {
        update: (rawDt: number): void => {
            const frameDt = Math.min(ROPE_FEEL.MAX_DT_SEC, Math.max(0.001, rawDt));
            this._time += frameDt;

            if (this._levelPop < 1) {
                this._levelPop = Math.min(1, this._levelPop + frameDt / ROPE_FEEL.LEVEL_POP_SEC);
            }
            if (this._shakeMag > 0.05) {
                this._shakePhase += frameDt * 58;
                this._shakeMag *= Math.pow(0.0018, frameDt);
                if (this._shakeMag < 0.08) this._shakeMag = 0;
            }
            if (this._restartConfirmTimer > 0) {
                this._restartConfirmTimer = Math.max(0, this._restartConfirmTimer - frameDt);
            }
            if (this._dropPulseTimer > 0) {
                this._dropPulseTimer = Math.max(0, this._dropPulseTimer - frameDt);
            }

            if (this._showTitle) {
                this._titleAlpha = Math.min(1, this._titleAlpha + frameDt * 5);
            } else if (this._titleAlpha > 0) {
                this._titleAlpha = Math.max(0, this._titleAlpha - frameDt * 6);
            }

            if (this._model.status !== 'playing') {
                if (this._model.status === 'won' && this._victoryDelayTimer > 0) {
                    this._victoryDelayTimer = Math.max(0, this._victoryDelayTimer - frameDt);
                } else {
                    if (this._model.status === 'won' && this._pendingVictoryAds) {
                        this._pendingVictoryAds = false;
                        // Never let a Lv1 newcomer arriving via friend knot link bypass interstitialMinLevel!
                        const pacingLevel = this._model.isCustomKnotMode
                            ? this._meta.bestLevel
                            : this._model.config.level;
                        this._ads.maybeShowInterstitialOnVictory(pacingLevel);
                        this._ads.showBanner();
                    }
                    if (!this._ads.isBusy) {
                        this._modalAlpha = Math.min(1, this._modalAlpha + frameDt * 4.5);
                        if (this._model.status === 'won' && this._modalAlpha > 0.35) {
                            this._victoryRevealSec += frameDt;
                            const earned = this._model.getStarsEarned();
                            while (
                                this._starsPoppedCount < earned &&
                                this._victoryRevealSec >= this._starsPoppedCount * ROPE_FEEL.STAR_STAGGER_SEC
                            ) {
                                this._audio.playStarPop(this._starsPoppedCount);
                                this._vibrateThrottled('light');
                                this._starsPoppedCount++;
                            }
                            if (
                                !this._victoryCoinClinked &&
                                this._starsPoppedCount >= earned &&
                                this._victoryRevealSec >= earned * ROPE_FEEL.STAR_STAGGER_SEC + 0.1
                            ) {
                                this._victoryCoinClinked = true;
                                this._audio.playCoinClink(earned);
                            }
                        }
                    }
                }
            } else if (this._modalAlpha > 0) {
                this._modalAlpha = Math.max(0, this._modalAlpha - frameDt * 6);
            }

            // Pause board simulation cleanly while Settings / Check-In / Drawer overlay is open
            const pausePhysics = this._showSettings || this._showCheckIn || this._drawerTab !== 'none';
            if (!pausePhysics) {
                // Fixed 60Hz Verlet accumulator (identical feel on 60Hz, 90Hz, 120Hz & 144Hz displays!)
                this._simAccum += frameDt;
                let steps = 0;
                while (this._simAccum >= ROPE_FEEL.FIXED_DT_SEC && steps < ROPE_FEEL.MAX_FIXED_SUBSTEPS) {
                    this._simAccum -= ROPE_FEEL.FIXED_DT_SEC;
                    steps++;
                    this._consumePhysicsEvents(this._model.stepPhysics(ROPE_FEEL.FIXED_DT_SEC));
                }
                if (steps === ROPE_FEEL.MAX_FIXED_SUBSTEPS && this._simAccum > ROPE_FEEL.FIXED_DT_SEC) {
                    this._simAccum = 0;
                }
            } else {
                this._simAccum = 0;
            }

            // Live 6-stem procedural music groove + scene-tuned EQ visualizer envelopes (zero GC!)
            const effectiveSkin = resolveEffectiveSkin(
                this._meta.skinPref,
                this._model.config.tier,
                this._model.isDailyMode
            );
            const inActivePlay =
                !this._showTitle &&
                !this._showSettings &&
                !this._showCheckIn &&
                this._drawerTab === 'none' &&
                this._model.status === 'playing';
            if (inActivePlay && !this._model.drag) {
                this._idleSec += frameDt;
            } else if (!inActivePlay) {
                this._idleSec = 0;
            }
            this._model.fillActiveStemMask(this._stemMask, this._stemColors);
            const activeRopes = this._model.getActiveRopeCount();
            this._audio.setTangleRatio(this._computeTangleRatio());
            this._audio.stepMusicLoop(
                frameDt,
                this._stemMask,
                inActivePlay,
                activeRopes > 0 && activeRopes <= 2,
                effectiveSkin,
                this._model.isDailyMode || this._model.isCreatorMode ? 0 : this._winStreak
            );

            // Subtle warm double-tap sub-bass tension heartbeat on final move (zero harsh alarm!)
            if (
                inActivePlay &&
                !this._model.isCreatorMode &&
                this._model.getRemainingMoves() === 1 &&
                this._model.crossings.length > 0 &&
                !this._model.drag
            ) {
                this._heartbeatAccum += frameDt;
                if (this._heartbeatAccum >= ROPE_FEEL.TENSION_HEARTBEAT_SEC) {
                    this._heartbeatAccum -= ROPE_FEEL.TENSION_HEARTBEAT_SEC;
                    this._audio.playTensionHeartbeat();
                }
            } else {
                this._heartbeatAccum = 0;
            }

            // Update pooled particles, socket ripples, brass ring shards, combo banner & bubbles (zero GC)
            for (let i = 0; i < this._particles.length; i++) {
                const p = this._particles[i];
                if (!p.active) continue;
                p.t += frameDt;
                p.x += p.vx * frameDt;
                p.y += p.vy * frameDt;
                p.vy += 420 * frameDt;
                if (p.t >= p.dur) p.active = false;
            }
            for (let i = 0; i < this._ripples.length; i++) {
                const rp = this._ripples[i];
                if (!rp.active) continue;
                rp.t += frameDt;
                if (rp.t >= rp.dur) rp.active = false;
            }
            for (let i = 0; i < this._ringShards.length; i++) {
                const sh = this._ringShards[i];
                if (!sh.active) continue;
                sh.t += frameDt;
                sh.x += sh.vx * frameDt;
                sh.y += sh.vy * frameDt;
                sh.vy += 520 * frameDt;
                sh.angle += sh.vAngle * frameDt;
                if (sh.t >= sh.dur) sh.active = false;
            }
            if (this._comboBanner.active) {
                this._comboBanner.t += frameDt;
                if (this._comboBanner.t >= this._comboBanner.dur) this._comboBanner.active = false;
            }
            if (this._badgeToast.active) {
                this._badgeToast.t += frameDt;
                if (this._badgeToast.t >= this._badgeToast.dur) {
                    this._badgeToast.active = false;
                    this._dequeueNextBadgeToast();
                }
            } else if (this._badgeToastQueue.length > 0) {
                this._dequeueNextBadgeToast();
            }
            for (let i = 0; i < this._floatBubbles.length; i++) {
                const b = this._floatBubbles[i];
                if (!b.active) continue;
                b.t += frameDt;
                if (b.t >= b.dur) b.active = false;
            }

            this._renderFrame();
        },
    };

    private _consumePhysicsEvents(ev: ReturnType<UntangleModel['stepPhysics']>): void {
        let shatteredRingKey = '';
        for (const sn of ev.snappedRopes) {
            if (sn.ringBroken) {
                const rKey = `${Math.round(sn.ringX)}_${Math.round(sn.ringY)}`;
                if (rKey !== shatteredRingKey) {
                    shatteredRingKey = rKey;
                    this._audio.playRingBreak();
                    this._vibrateThrottled('heavy');
                    this._triggerShake(4.2);
                    this._spawnRingShatter(sn.ringX, sn.ringY, sn.ringPlatinum);
                    this._spawnBurst(sn.ringX, sn.ringY, sn.ringPlatinum ? '#38BDF8' : '#FACC15', 18, true);
                    this._unlockBadge('ring_breaker');
                }
            } else {
                this._audio.playRopeTwangClear(
                    sn.combo,
                    sn.kind === 'y_earphone',
                    this._meta.getEffectiveCordSkin(),
                    this._model.isDailyMode || this._model.isCreatorMode ? 0 : this._winStreak
                );
                this._vibrateThrottled(sn.combo >= 2 ? 'medium' : 'light');
                if (sn.combo >= 3) this._triggerShake(3.2);
            }
            if (sn.combo > this._meta.maxCombo) {
                this._meta.maxCombo = sn.combo;
            }
            if (sn.combo >= 3) this._unlockBadge('combo_3');
            if (sn.combo >= 2 && this._model.lastMoveWasDial) this._unlockBadge('dial_wizard');
            const activeSkin = this._meta.getEffectiveCordSkin();
            const col = ROPE_COLOR_MAP[sn.color].base;
            this._spawnBurst(sn.midX, sn.midY, col, sn.combo >= 2 ? 16 : 12, true);
            if (activeSkin === 'rainbow') {
                this._spawnBurst(sn.midX, sn.midY, '#FDE047', 6, true);
                this._spawnBurst(sn.midX, sn.midY, '#67E8F9', 6, true);
            } else if (activeSkin === 'neon') {
                this._spawnBurst(sn.midX, sn.midY, '#22D3EE', 8, true);
            } else if (activeSkin === 'pearl') {
                this._spawnBurst(sn.midX, sn.midY, '#F5D0FE', 8, false);
            } else if (activeSkin === 'metallic') {
                this._spawnBurst(sn.midX, sn.midY, '#E2E8F0', 8, true);
            }
            if (sn.combo >= 2) {
                // Elevate to sleek top Combo Banner & clear older local pills so board stays ultra-clean!
                for (let bi = 0; bi < this._floatBubbles.length; bi++) this._floatBubbles[bi].active = false;
                this._comboBanner.active = true;
                this._comboBanner.combo = sn.combo;
                this._comboBanner.text =
                    sn.combo >= 4
                        ? `🏆 宗师清屏连爆 ×${sn.combo}!!`
                        : sn.combo === 3
                          ? '⚡ 三连清屏 ×3!!'
                          : sn.ringBroken
                            ? '💍 束线环同步双爆 ×2!'
                            : '🔥 双连弹走 ×2!';
                this._comboBanner.t = 0;
                this._comboBanner.dur = 1.15;
            } else {
                const text = sn.ringBroken
                    ? '💍 束线环爆开!'
                    : sn.kind === 'y_earphone'
                      ? '🎧 整副耳机丝滑解开!'
                      : '✨ 丝滑解开!';
                this._spawnBubble(
                    sn.midX,
                    sn.midY - 24,
                    text,
                    sn.ringBroken ? '#FEF08A' : '#ECFDF5',
                    '#0F172A'
                );
            }
        }
        for (const zp of ev.zippedRopes) {
            const col = ROPE_COLOR_MAP[zp.color].highlight;
            this._spawnBurst(zp.midX, zp.midY, col, 10, false);
        }
        for (const u of ev.unlockedSockets) {
            this._audio.playDustCapPop();
            this._vibrateThrottled('medium');
            this._spawnRipple(u.x, u.y, '#38BDF8');
            this._spawnBurst(u.x, u.y, '#38BDF8', 14, true);
            this._spawnBubble(u.x, Math.max(270, u.y - 44), '🔓 防尘盖弹开！空孔解锁', '#E0F2FE', '#0369A1');
        }
        if (ev.won) this._onVictory();
        if (ev.outOfMoves) this._onFail();
    }

    private _colorIndexOf(color: RopeColorId): number {
        for (let i = 0; i < ROPE_COLORS.length; i++) {
            if (ROPE_COLORS[i].id === color) return i;
        }
        return 0;
    }

    private _renderFrame(): void {
        const effectiveSkin = resolveEffectiveSkin(
            this._meta.skinPref,
            this._model.config.tier,
            this._model.isDailyMode
        );
        const dailyDoneToday = this._meta.dailyDoneDate === this._todayKey;
        const dragCrossingDelta = this._model.drag ? this._model.crossings.length - this._crossingsAtDragStart : 0;

        this._careerStatsScratch.totalClears = this._meta.totalClears;
        this._careerStatsScratch.total3Stars = this._meta.total3Stars;
        this._careerStatsScratch.maxCombo = this._meta.maxCombo;
        this._careerStatsScratch.maxStreak = this._meta.maxStreak;

        const stuckPulse =
            !this._showTitle &&
            !this._showSettings &&
            !this._showCheckIn &&
            this._drawerTab === 'none' &&
            this._model.status === 'playing' &&
            !this._model.drag &&
            (this._idleSec >= 14 ||
                this._consecutiveUndos >= 2 ||
                (this._model.getRemainingMoves() <= 2 && this._model.crossings.length > 0));

        const sw = Math.max(1, Laya.stage.width || DESIGN_W);
        const sh = Math.max(1, Laya.stage.height || DESIGN_H);
        const overscanCol = THEME_PALETTES[effectiveSkin].bgTop;
        if (this._overscanColor !== overscanCol || this._overscanW !== sw || this._overscanH !== sh) {
            this._overscanColor = overscanCol;
            this._overscanW = sw;
            this._overscanH = sh;
            this._overscanSprite.graphics.clear();
            this._overscanSprite.graphics.drawRect(0, 0, sw, sh, overscanCol);
        }

        const shakeX = this._shakeMag > 0 ? Math.sin(this._shakePhase) * this._shakeMag : 0;
        const shakeY = this._shakeMag > 0 ? Math.cos(this._shakePhase * 1.3) * this._shakeMag * 0.7 : 0;
        const canAddMoves =
            !this._model.isCreatorMode &&
            this._model.status === 'playing' &&
            this._model.canAddBonusMoves() &&
            this._model.getRemainingMoves() <= 2;
        const canSkipLevel =
            !this._model.isDailyMode &&
            !this._model.isCustomKnotMode &&
            (!this._model.canRevive() || this._consecutiveFailsOnLevel >= 2);
        const tangleRatio = this._computeTangleRatio();

        const invScale = 1 / Math.max(0.01, this._scale);
        const overscanX = -this._offsetX * invScale - 2;
        const overscanY = -this._offsetY * invScale - 2;
        const overscanW = sw * invScale + 4;
        const overscanH = sh * invScale + 4;
        const bannerSafeBottom = this._ads.isEnabled && UNTANGLE_AD_CONFIG.bannerEnabled;

        if (!this._renderCtx) {
            this._renderCtx = {
                time: this._time,
                skin: effectiveSkin,
                skinPref: this._meta.skinPref,
                unlockedSceneThemes: this._meta.unlockedSceneThemes,
                cordSkin: this._meta.getEffectiveCordSkin(),
                ownedCordSkins: this._meta.ownedCordSkins,
                skinAdProgress: this._meta.skinAdProgress,
                trialCordSkin: this._meta.trialCordSkin,
                coins: this._meta.coins,
                lastVictoryCoins: this._meta.lastVictoryCoinsAwarded,
                victoryDoubleClaimed: this._meta.victoryDoubleClaimed,
                victoryMultiplier: this._meta.lastVictoryMultiplier,
                adsEnabled: this._ads.isRewardedActive,
                sfxEnabled: this._meta.sfxEnabled,
                musicEnabled: this._meta.musicEnabled,
                hapticsEnabled: this._meta.hapticsEnabled,
                showTitle: this._showTitle,
                showSettings: this._showSettings,
                showCheckIn: this._showCheckIn,
                canCheckInToday: this._meta.canCheckInToday(this._todayKey),
                checkInCount: this._meta.checkInCount,
                titleAlpha: this._titleAlpha,
                modalAlpha: this._modalAlpha,
                levelPop: this._levelPop,
                bestLevel: this._meta.bestLevel,
                winStreak: this._winStreak,
                streakAtRisk: this._streakAtRisk,
                stuckPulse,
                victoryRevealSec: this._victoryRevealSec,
                dragCrossingDelta,
                pressId: this._pressId,
                eqLevels: this._audio.eqLevels,
                stemMask: this._stemMask,
                stemColors: this._stemColors,
                dailyDateKey: this._todayKey,
                dailyDoneToday,
                dailyBestMoves: dailyDoneToday ? this._meta.dailyBestMoves : null,
                drawerTab: this._drawerTab,
                unlockedBadges: this._meta.unlockedBadges,
                claimedBadges: this._meta.claimedBadges,
                unclaimedBadgeCount: this._meta.getUnclaimedBadgeCount(),
                careerStats: this._careerStatsScratch,
                badgeToast: this._badgeToast,
                comboBanner: this._comboBanner,
                particles: this._particles,
                floatBubbles: this._floatBubbles,
                ripples: this._ripples,
                ringShards: this._ringShards,
                hitRects: this._hitRects,
                safeTopOffset: this._safeTopOffset,
                capsuleSafeRight: this._capsuleSafeRight,
                overscanX,
                overscanY,
                overscanW,
                overscanH,
                bannerSafeBottom,
                shakeX,
                shakeY,
                restartConfirmArmed: this._restartConfirmTimer > 0,
                canAddMoves,
                canSkipLevel,
                tangleRatio,
                dropPulseTimer: this._dropPulseTimer,
            };
        } else {
            const c = this._renderCtx;
            c.time = this._time;
            c.skin = effectiveSkin;
            c.skinPref = this._meta.skinPref;
            c.unlockedSceneThemes = this._meta.unlockedSceneThemes;
            c.cordSkin = this._meta.getEffectiveCordSkin();
            c.trialCordSkin = this._meta.trialCordSkin;
            c.coins = this._meta.coins;
            c.lastVictoryCoins = this._meta.lastVictoryCoinsAwarded;
            c.victoryDoubleClaimed = this._meta.victoryDoubleClaimed;
            c.victoryMultiplier = this._meta.lastVictoryMultiplier;
            c.adsEnabled = this._ads.isRewardedActive;
            c.sfxEnabled = this._meta.sfxEnabled;
            c.musicEnabled = this._meta.musicEnabled;
            c.hapticsEnabled = this._meta.hapticsEnabled;
            c.showTitle = this._showTitle;
            c.showSettings = this._showSettings;
            c.showCheckIn = this._showCheckIn;
            c.canCheckInToday = this._meta.canCheckInToday(this._todayKey);
            c.checkInCount = this._meta.checkInCount;
            c.titleAlpha = this._titleAlpha;
            c.modalAlpha = this._modalAlpha;
            c.levelPop = this._levelPop;
            c.bestLevel = this._meta.bestLevel;
            c.winStreak = this._winStreak;
            c.streakAtRisk = this._streakAtRisk;
            c.stuckPulse = stuckPulse;
            c.victoryRevealSec = this._victoryRevealSec;
            c.dragCrossingDelta = dragCrossingDelta;
            c.pressId = this._pressId;
            c.dailyDateKey = this._todayKey;
            c.dailyDoneToday = dailyDoneToday;
            c.dailyBestMoves = dailyDoneToday ? this._meta.dailyBestMoves : null;
            c.drawerTab = this._drawerTab;
            c.unlockedBadges = this._meta.unlockedBadges;
            c.claimedBadges = this._meta.claimedBadges;
            c.unclaimedBadgeCount = this._meta.getUnclaimedBadgeCount();
            c.safeTopOffset = this._safeTopOffset;
            c.capsuleSafeRight = this._capsuleSafeRight;
            c.overscanX = overscanX;
            c.overscanY = overscanY;
            c.overscanW = overscanW;
            c.overscanH = overscanH;
            c.bannerSafeBottom = bannerSafeBottom;
            c.shakeX = shakeX;
            c.shakeY = shakeY;
            c.restartConfirmArmed = this._restartConfirmTimer > 0;
            c.canAddMoves = canAddMoves;
            c.canSkipLevel = canSkipLevel;
            c.tangleRatio = tangleRatio;
            c.dropPulseTimer = this._dropPulseTimer;
        }
        this._renderer.render(this._model, this._renderCtx);
    }

    // ========================================================================
    // Smooth Touch/Mouse Drag-and-Drop Input
    // ========================================================================

    private _hitTestUi(pt: Vec2): UiHitRect | null {
        for (let i = this._hitRects.length - 1; i >= 0; i--) {
            const r = this._hitRects[i];
            if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
                return r;
            }
        }
        return null;
    }

    private _onPointerDown(): void {
        if (this._ads.isBusy) return;
        this._audio.unlock();
        this._idleSec = 0;
        const pt = this._stageToDesign(Laya.stage.mouseX, Laya.stage.mouseY);
        const hit = this._hitTestUi(pt);
        if (hit) {
            this._pressId = hit.id;
            return;
        }
        this._pressId = null;

        if (
            this._showSettings ||
            this._showCheckIn ||
            this._drawerTab !== 'none' ||
            this._showTitle ||
            this._model.status !== 'playing'
        ) {
            return;
        }

        // 1. One-handed Tap-to-Select: if a plug is already lifted & player taps an empty socket, snap smoothly!
        if (this._model.selectedPlug && !this._model.snipMode) {
            const tapMove = this._model.tryTapEmptySocketForSelected(pt.x, pt.y);
            if (tapMove.kind === 'moved') {
                this._consecutiveUndos = 0;
                const improved = tapMove.crossingsAfter < tapMove.crossingsBefore;
                const dst = this._model.getSocketPos(tapMove.toSocket);
                const cIdx = this._colorIndexOf(tapMove.color);
                if (tapMove.jackPoweredNow) {
                    this._audio.playJackPowered();
                    this._vibrateThrottled('medium');
                    this._spawnRipple(dst.x, dst.y, '#FACC15');
                    this._spawnBurst(dst.x, dst.y, '#FACC15', 14, true);
                    this._spawnBubble(dst.x, Math.max(280, dst.y - 44), '⚡🎵 声道通电 · +1 音轨激活!', '#FEF08A', '#0F172A');
                } else {
                    this._audio.playPlugSnap(improved, cIdx, this._meta.getEffectiveCordSkin());
                    this._vibrateThrottled('light');
                    this._spawnRipple(dst.x, dst.y, improved ? '#10B981' : '#94A3B8');
                    this._spawnBurst(dst.x, dst.y, improved ? '#10B981' : '#94A3B8', improved ? 10 : 6, false);
                }
                return;
            }
            if (tapMove.kind === 'out_of_reach') {
                this._audio.playStretchLimit();
                this._vibrateThrottled('light');
                this._spawnRipple(tapMove.x, tapMove.y, '#EF4444');
                this._spawnBubble(tapMove.x, Math.max(280, tapMove.y - 44), '🔌 短线够不着！先选更近空孔', '#FEE2E2', '#991B1B');
                return;
            }
            if (tapMove.kind === 'capped') {
                this._audio.playPinnedClink();
                this._vibrateThrottled('light');
                this._spawnRipple(tapMove.x, tapMove.y, '#38BDF8');
                this._spawnBubble(
                    tapMove.x,
                    Math.max(280, tapMove.y - 44),
                    `🔐 防尘盖封孔中！先解开 ${tapMove.remaining} 根线自动弹开`,
                    '#E0F2FE',
                    '#0369A1'
                );
                return;
            }
        }

        // Remember prior tap-selected plug so tapping the exact same plug twice cleanly deselects it
        this._wasSelectedBeforeDown = this._model.selectedPlug
            ? { ropeId: this._model.selectedPlug.ropeId, end: this._model.selectedPlug.end }
            : null;
        this._model.clearSelectedPlug();

        this._crossingsAtDragStart = this._model.crossings.length;
        this._dragStartMs = Date.now();
        this._dragStartPt = { x: pt.x, y: pt.y };
        this._dragUncrossStreak = 0;
        this._lastTensionNotch = 0;

        const pick = this._model.beginDrag(pt.x, pt.y);
        if (pick.kind === 'picked') {
            const r = this._model.getRopeById(pick.ropeId);
            this._audio.playPlugPick(r ? this._colorIndexOf(r.color) : 0, this._meta.getEffectiveCordSkin());
            this._vibrateThrottled('light');
        } else if (pick.kind === 'pinned') {
            this._audio.playPinnedClink();
            this._vibrateThrottled('light');
            this._spawnBubble(pick.x, Math.max(280, pick.y - 44), '🔩 金属铆钉固定端，请拖另一头', '#E2E8F0', '#1E293B');
        } else if (pick.kind === 'snipped') {
            this._syncMetaHelpersFromModel();
            this._audio.playSnip();
            this._vibrateThrottled('heavy');
            this._triggerShake(2.8);
            this._spawnBurst(pick.midX, pick.midY, ROPE_COLOR_MAP[pick.color].base, 18, true);
            this._spawnBubble(pick.midX, pick.midY - 24, '✂ 咔嚓剪断!', '#FEF08A', '#0F172A');
        } else {
            const capHit = this._model.tryTapCappedSocket(pt.x, pt.y);
            if (capHit) {
                this._audio.playPinnedClink();
                this._vibrateThrottled('light');
                this._spawnRipple(capHit.x, capHit.y, '#38BDF8');
                this._spawnBubble(
                    capHit.x,
                    Math.max(280, capHit.y - 44),
                    `🔐 防尘盖封孔中！先解开 ${capHit.remaining} 根线自动弹开`,
                    '#E0F2FE',
                    '#0369A1'
                );
            }
        }
    }

    private _onPointerMove(): void {
        if (!this._model.drag) return;
        const pt = this._stageToDesign(Laya.stage.mouseX, Laya.stage.mouseY);
        const upd = this._model.updateDrag(pt.x, pt.y);
        // Live rubber-tension DSP pitch bend while stretching any cable!
        const bendTension =
            upd.stretchRatio > 0
                ? Math.min(1, upd.stretchRatio)
                : Math.min(1, Math.hypot(pt.x - this._dragStartPt.x, pt.y - this._dragStartPt.y) / 260) * 0.55;
        this._audio.setDragBend(bendTension);
        if (upd.hoverChanged && upd.hoverSocket !== null) {
            this._audio.playSocketHover(upd.hoverClearCount, upd.hoverRingBreak);
            if (upd.hoverClearCount >= 1) this._vibrateThrottled('light');
        }
        // Visually pop emerald-white sparkles right where red crossing knots just dissolved while dragging!
        if (upd.dissolvedCrossings.length > 0) {
            for (let i = 0; i < upd.dissolvedCrossings.length; i++) {
                const cp = upd.dissolvedCrossings[i];
                this._spawnBurst(cp.x, cp.y, '#34D399', 6, false);
            }
            const now = Date.now();
            if (now - this._lastUncrossAudioMs >= ROPE_FEEL.UNCROSS_AUDIO_THROTTLE_MS) {
                this._lastUncrossAudioMs = now;
                this._audio.playCrossingPop(this._dragUncrossStreak++);
            }
        }
        // Material-authentic ASMR cord brush when sweeping across another active cable
        if (upd.brushedNewCord) {
            const now = Date.now();
            if (now - this._lastCordBrushMs >= ROPE_FEEL.CORD_BRUSH_THROTTLE_MS) {
                this._lastCordBrushMs = now;
                this._audio.playCordBrush(this._meta.getEffectiveCordSkin());
            }
        }
        // Subtle zero-GC premium cord drag trail sparkle (neon / rainbow / pearl / metallic / braided)
        const dragSkin = this._meta.getEffectiveCordSkin();
        if (dragSkin !== 'silicone') {
            const nowMs = Date.now();
            if (nowMs - this._lastDragSparkMs >= ROPE_FEEL.DRAG_MATERIAL_SPARK_MS) {
                this._lastDragSparkMs = nowMs;
                const sparkCol =
                    dragSkin === 'rainbow'
                        ? ['#FDE047', '#67E8F9', '#F0ABFC'][Math.floor(this._time * 8) % 3]
                        : dragSkin === 'neon'
                          ? '#67E8F9'
                          : dragSkin === 'pearl'
                            ? '#F5D0FE'
                            : dragSkin === 'metallic'
                              ? '#E2E8F0'
                              : '#FEF08A';
                this._spawnBurst(pt.x, pt.y - 16, sparkCol, 2, dragSkin === 'rainbow' || dragSkin === 'neon');
            }
        }
        // Subtle coiled-spring tension foley ticks as a Short Coiled Cable stretches taut (72%..100%)
        if (upd.stretchRatio >= 0.72 && !this._model.drag.overstretched) {
            const notch = Math.floor((upd.stretchRatio - 0.7) / 0.08);
            if (notch > this._lastTensionNotch) {
                this._lastTensionNotch = notch;
                this._audio.playDragTensionTick(upd.stretchRatio);
            }
        } else if (upd.stretchRatio < 0.65) {
            this._lastTensionNotch = 0;
        }
        if (upd.newlyOverstretched) {
            this._audio.playStretchLimit();
            this._vibrateThrottled('light');
        }
    }

    private _onPointerOut(): void {
        // Leaving the Web canvas cancels pending UI button press without firing an accidental click,
        // while still releasing any active cord drag cleanly!
        this._pressId = null;
        if (this._model.drag) {
            this._onPointerUp();
        }
    }

    private _onPointerUp(): void {
        if (this._ads.isBusy) {
            this._pressId = null;
            return;
        }
        this._audio.unlock();
        const pt = this._stageToDesign(Laya.stage.mouseX, Laya.stage.mouseY);

        if (this._pressId) {
            const hit = this._hitTestUi(pt);
            const pressed = this._pressId;
            this._pressId = null;
            if (hit && hit.id === pressed) {
                this._handleUiAction(hit.id);
            }
            return;
        }

        if (!this._model.drag) return;
        this._audio.setDragBend(0);
        const dSnap = this._model.drag;
        const heldMs = Date.now() - this._dragStartMs;
        const moveDist = Math.hypot(pt.x - this._dragStartPt.x, pt.y - this._dragStartPt.y);
        const isQuickTapOnPlug =
            heldMs <= ROPE_FEEL.TAP_SELECT_MAX_MS &&
            moveDist <= ROPE_FEEL.TAP_SELECT_MAX_DIST &&
            dSnap.hoverSocket === null;

        const res = this._model.endDrag();
        if (isQuickTapOnPlug && res.kind === 'returned') {
            const tappedSameAgain =
                this._wasSelectedBeforeDown !== null &&
                this._wasSelectedBeforeDown.ropeId === dSnap.ropeId &&
                this._wasSelectedBeforeDown.end === dSnap.end;
            if (!tappedSameAgain) {
                this._model.selectPlug(dSnap.ropeId, dSnap.end);
                this._spawnRipple(this._dragStartPt.x, this._dragStartPt.y, '#34D399');
            } else {
                this._audio.playPlugSnap(false, 0, this._meta.getEffectiveCordSkin());
            }
            return;
        }

        if (res.kind === 'moved') {
            this._consecutiveUndos = 0;
            const improved = res.crossingsAfter < this._crossingsAtDragStart;
            const dst = this._model.getSocketPos(res.toSocket);
            const rope = this._model.getRopeById(res.ropeId);
            const cIdx = rope ? this._colorIndexOf(rope.color) : 0;
            if (res.jackPoweredNow) {
                this._audio.playJackPowered();
                this._vibrateThrottled('medium');
                this._spawnRipple(dst.x, dst.y, '#FACC15');
                this._spawnBurst(dst.x, dst.y, '#FACC15', 14, true);
                this._spawnBubble(dst.x, Math.max(280, dst.y - 44), '⚡🎵 声道通电 · +1 音轨激活!', '#FEF08A', '#0F172A');
            } else {
                this._audio.playPlugSnap(improved, cIdx, this._meta.getEffectiveCordSkin());
                this._vibrateThrottled('light');
                this._spawnRipple(dst.x, dst.y, improved ? '#10B981' : '#94A3B8');
                this._spawnBurst(dst.x, dst.y, improved ? '#10B981' : '#94A3B8', improved ? 10 : 6, false);
            }
        } else if (res.kind === 'returned') {
            const src = this._model.getSocketPos(res.socketId);
            if (res.overstretched) {
                this._spawnRipple(src.x, src.y, '#EF4444');
                this._audio.playStretchLimit();
                this._spawnBubble(src.x, Math.max(280, src.y - 44), '🔌 短线拉到极限！借中间孔接力', '#FEE2E2', '#991B1B');
            } else {
                const capDrop = this._model.tryTapCappedSocket(pt.x, pt.y);
                if (capDrop) {
                    this._audio.playPinnedClink();
                    this._vibrateThrottled('light');
                    this._spawnRipple(capDrop.x, capDrop.y, '#38BDF8');
                    this._spawnBubble(
                        capDrop.x,
                        Math.max(280, capDrop.y - 44),
                        `🔐 防尘盖封孔中！先解开 ${capDrop.remaining} 根线自动弹开`,
                        '#E0F2FE',
                        '#0369A1'
                    );
                } else {
                    this._spawnRipple(src.x, src.y, '#94A3B8');
                    this._audio.playPlugSnap(false, 0, this._meta.getEffectiveCordSkin());
                }
            }
        }
    }

    private _onKeyDown(e: KeyboardEvent): void {
        this._audio.unlock();
        if (this._ads.isBusy) return;
        if (e.code === 'Escape') {
            if (this._showSettings) this._handleUiAction('btn_close_settings');
            else if (this._showCheckIn) this._handleUiAction('btn_close_checkin');
            else if (this._drawerTab !== 'none') this._handleUiAction('btn_close_drawer');
            return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
            if (this._showSettings) this._handleUiAction('btn_close_settings');
            else if (this._showCheckIn) this._handleUiAction('btn_claim_checkin');
            else if (this._showTitle && this._drawerTab === 'none') this._handleUiAction('btn_start');
            else if (!this._showTitle && this._drawerTab === 'none' && this._model.status === 'won' && this._modalAlpha >= 0.45) {
                this._handleUiAction(
                    this._model.isCustomKnotMode
                        ? 'btn_exit_custom'
                        : this._model.isDailyMode
                          ? 'btn_exit_daily'
                          : 'btn_next'
                );
            } else if (!this._showTitle && this._drawerTab === 'none' && this._model.status === 'failed' && this._modalAlpha >= 0.82) {
                this._handleUiAction('btn_retry');
            }
            return;
        }
        const inActivePlay =
            !this._showTitle &&
            !this._showSettings &&
            !this._showCheckIn &&
            this._drawerTab === 'none' &&
            this._model.status === 'playing';
        if (!inActivePlay) return;
        if (e.code === 'KeyR') {
            if (this._model.isCreatorMode) this._startCreatorMode(CREATOR_SHAPES[this._creatorShapeIdx]);
            else if (this._model.isCustomKnotMode && this._model.customKnotCode) {
                this._startCustomKnot(this._model.customKnotCode, this._model.customKnotKind ?? 'friend');
            } else if (this._model.isDailyMode) this._startDailyKnot();
            else this._restartLevel(this._model.config.level);
        } else if (e.code === 'KeyZ') {
            this._handleUiAction('btn_undo');
        } else if (e.code === 'KeyH') {
            this._handleUiAction('btn_hint');
        } else if (e.code === 'KeyT') {
            this._handleUiAction('btn_rotate_dial');
        }
    }

    // ========================================================================
    // Commercial UI Actions, Meta Economy & Switch-Controlled IAA Flows
    // ========================================================================

    private _handleUiAction(id: string): void {
        if (id === 'btn_modal_noop') return;
        if (id === 'btn_scrim_close') {
            if (this._showSettings) this._handleUiAction('btn_close_settings');
            else if (this._showCheckIn) this._handleUiAction('btn_close_checkin');
            else if (this._drawerTab !== 'none') this._handleUiAction('btn_close_drawer');
            return;
        }
        if (id === 'btn_start') {
            this._drawerTab = 'none';
            this._showCheckIn = false;
            this._showSettings = false;
            this._showTitle = false;
            this._ads.hideBanner();
            this._audio.playUiClick(1.1);
            return;
        }

        // Pause / Settings Sheet
        if (id === 'btn_settings') {
            this._showSettings = true;
            this._ads.showBanner();
            this._audio.playUiClick(1.05);
            return;
        }
        if (id === 'btn_close_settings' || id === 'btn_resume_settings') {
            this._showSettings = false;
            if (!this._showTitle && this._model.status === 'playing') this._ads.hideBanner();
            this._audio.playUiClick(1.0);
            return;
        }
        if (id === 'btn_back_title') {
            this._todayKey = getTodayDateKey();
            this._showSettings = false;
            this._showCheckIn = false;
            this._drawerTab = 'none';
            // Returning from Creator / Daily / Custom back to Lobby restores Endless level so Title CTA stays 100% honest!
            if (this._model.isCreatorMode || this._model.isDailyMode || this._model.isCustomKnotMode) {
                this._restartLevel(this._meta.bestLevel);
            }
            this._showTitle = true;
            this._titleAlpha = 1;
            this._ads.showBanner();
            this._audio.playUiClick(0.95);
            return;
        }
        if (id === 'btn_toggle_sfx') {
            this._meta.sfxEnabled = !this._meta.sfxEnabled;
            this._audio.setSfxMuted(!this._meta.sfxEnabled);
            this._saveState();
            if (this._meta.sfxEnabled) {
                this._audio.unlock();
                this._audio.playUiClick(1.15);
            }
            return;
        }
        if (id === 'btn_toggle_music') {
            this._meta.musicEnabled = !this._meta.musicEnabled;
            this._audio.setMusicMuted(!this._meta.musicEnabled);
            this._saveState();
            if (this._meta.musicEnabled) {
                this._audio.unlock();
            }
            this._audio.playUiClick(1.1);
            return;
        }
        if (id === 'btn_toggle_haptics') {
            this._meta.hapticsEnabled = !this._meta.hapticsEnabled;
            this._saveState();
            this._audio.playUiClick(1.1);
            if (this._meta.hapticsEnabled) this._vibrateThrottled('light');
            return;
        }
        if (id === 'btn_settings_workshop') {
            this._showSettings = false;
            this._drawerTab = 'workshop';
            this._audio.playUiClick(1.15);
            return;
        }

        // 7-Day Offline Check-In Modal
        if (id === 'btn_open_checkin') {
            this._todayKey = getTodayDateKey();
            this._showCheckIn = true;
            this._audio.playUiClick(1.15);
            return;
        }
        if (id === 'btn_close_checkin') {
            this._showCheckIn = false;
            if (!this._showTitle && this._model.status === 'playing') this._ads.hideBanner();
            this._audio.playUiClick(0.95);
            return;
        }
        if (id === 'btn_claim_checkin') {
            this._executeCheckInClaim(1);
            return;
        }

        // Board Reserve Extra Socket (🔓 +1 空孔)
        if (id === 'btn_unlock_extra_socket') {
            if (!this._model.canUnlockExtraSocket()) return;
            const sid = this._boardSessionId;
            if (this._ads.isRewardedActive) {
                this._ads.requestRewarded('extra_socket').then((adRes) => {
                    if (this._boardSessionId !== sid || this._model.status !== 'playing') return;
                    if (adRes.granted) {
                        const livePos = this._model.extraSocketPos;
                        const newId = this._model.unlockExtraSocket();
                        if (newId !== null && livePos) {
                            this._audio.playJackPowered();
                            this._vibrateThrottled('heavy');
                            this._spawnRipple(livePos.x, livePos.y, '#FACC15');
                            this._spawnBurst(livePos.x, livePos.y, '#FACC15', 20, true);
                            this._spawnBubble(375, 290, '🎬 已加开 1 个金色临时空插孔！', '#FEF08A', '#0F172A');
                        }
                    } else if (adRes.messageZh) {
                        this._spawnBubble(375, 290, adRes.messageZh, '#FEE2E2', '#991B1B');
                    }
                });
            } else {
                const pos = this._model.extraSocketPos!;
                const buy = this._meta.spendCoinsForHelper('extra_socket');
                if (buy.ok) {
                    this._saveState();
                    this._model.unlockExtraSocket();
                    this._audio.playJackPowered();
                    this._audio.playCoinClink(2);
                    this._vibrateThrottled('medium');
                    this._spawnRipple(pos.x, pos.y, '#FACC15');
                    this._spawnBurst(pos.x, pos.y, '#FACC15', 20, true);
                    this._spawnBubble(375, 290, `🔓 已消耗 ${buy.cost} 金币加开 1 个临时空孔！`, '#FEF08A', '#0F172A');
                } else {
                    this._audio.playPinnedClink();
                    this._spawnBubble(375, 290, `金币不足（需 ${buy.cost}），通关或签到可领！`, '#FEF3C7', '#92400E');
                }
            }
            return;
        }

        // 3-Tab Studio Drawer: Cord Workshop | Badges | Tiers
        if (
            id === 'btn_open_workshop' ||
            id === 'btn_open_workshop_coin' ||
            id === 'btn_tab_workshop' ||
            id === 'btn_victory_workshop'
        ) {
            this._drawerTab = 'workshop';
            this._audio.playUiClick(1.15);
            return;
        }
        if (id === 'btn_open_badges' || id === 'btn_open_badges_top' || id === 'btn_tab_badges') {
            this._drawerTab = 'badges';
            this._audio.playUiClick(1.15);
            return;
        }
        if (id === 'btn_open_tiers' || id === 'btn_tab_tiers') {
            this._drawerTab = 'tiers';
            this._audio.playUiClick(1.15);
            return;
        }
        if (id === 'btn_close_drawer') {
            this._drawerTab = 'none';
            if (!this._showTitle && this._model.status === 'playing') this._ads.hideBanner();
            this._audio.playUiClick(0.95);
            return;
        }

        // Achievement Gold Coin Bounty Claim (Single Medallion & 1-Click Claim-All!)
        if (id === 'btn_claim_all_badges') {
            const res = this._meta.claimAllBadgeRewards();
            if (res.count > 0) {
                this._saveState();
                this._audio.playCoinClink(4);
                this._audio.playCheckInClaim();
                this._vibrateThrottled('heavy');
                this._spawnBurst(375, 440, '#FACC15', 24, true);
                this._spawnBurst(240, 480, '#10B981', 12, true);
                this._spawnBurst(510, 480, '#F59E0B', 12, true);
                this._spawnBubble(
                    375,
                    310,
                    `🎉 领取 ${res.count} 枚勋章赏金 +${res.totalCoins} 金币！`,
                    '#FEF08A',
                    '#0F172A'
                );
            }
            return;
        }
        if (id.startsWith('btn_claim_badge_')) {
            const badgeId = id.slice('btn_claim_badge_'.length) as AchievementId;
            const coins = this._meta.claimBadgeReward(badgeId);
            if (coins > 0) {
                this._saveState();
                this._audio.playCoinClink(3);
                this._vibrateThrottled('medium');
                this._spawnBurst(375, 520, '#FACC15', 18, true);
                this._spawnBubble(375, 310, `🎉 领取勋章赏金 +${coins} 金币！`, '#FEF08A', '#0F172A');
            }
            return;
        }

        // Cord Material Workshop Cumulative Rewarded Video Unlock (`🎬 k/N` + Instant 1-Level Trial!)
        if (id.startsWith('btn_cord_skin_ad_')) {
            const skinId = id.slice('btn_cord_skin_ad_'.length) as CordSkinId;
            const sk = CORD_SKINS.find((s) => s.id === skinId);
            if (!sk || !sk.adUnlockable) return;
            this._ads.requestRewarded('skin_unlock').then((adRes) => {
                if (adRes.granted) {
                    const prog = this._meta.recordSkinAdWatch(skinId);
                    this._saveState();
                    this._audio.playShopEquip();
                    this._vibrateThrottled('medium');
                    this._spawnBurst(375, 520, sk.accent, 22, true);
                    if (prog.unlocked) {
                        this._spawnBubble(375, 300, `🎉 已集齐解锁并装备「${sk.nameZh}」!`, '#FEF08A', '#0F172A');
                    } else {
                        this._spawnBubble(
                            375,
                            300,
                            `🎬 进度 ${prog.progress}/${prog.required} · 并激活本局试玩！`,
                            '#EDE9FE',
                            '#5B21B6'
                        );
                    }
                } else if (adRes.messageZh) {
                    this._spawnBubble(375, 300, adRes.messageZh, '#FEE2E2', '#991B1B');
                }
            });
            return;
        }

        // Cord Material Workshop Purchase / Equip / Rewarded Video Unlock
        if (id.startsWith('btn_cord_skin_')) {
            const skinId = id.slice('btn_cord_skin_'.length) as CordSkinId;
            const sk = CORD_SKINS.find((s) => s.id === skinId);
            if (!sk) return;
            const res = this._meta.buyOrEquipCordSkin(skinId);
            if (res.status === 'equipped') {
                this._saveState();
                this._audio.playShopEquip();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 300, `🎨 已装备「${sk.nameZh}」`, '#ECFDF5', '#047857');
                return;
            }
            if (res.status === 'bought_and_equipped') {
                this._saveState();
                this._audio.playShopEquip();
                this._audio.playCoinClink(2);
                this._vibrateThrottled('medium');
                this._spawnBurst(375, 520, sk.accent, 20, true);
                this._spawnBubble(375, 300, `✨ 解锁并装备「${sk.nameZh}」!`, '#FEF08A', '#0F172A');
                return;
            }
            // Cosmetic skins are earned strictly via coins / check-in (never nag players with skin video ads!)
            this._audio.playPinnedClink();
            this._spawnBubble(
                375,
                300,
                `🪙 还差 ${Math.max(1, sk.costCoins - this._meta.coins)} 金币，通关即可赢取！`,
                '#FEF3C7',
                '#92400E'
            );
            return;
        }

        // Workshop Real-Life Tabletop Scene Theme Purchase / Select (Coin Early-Unlock or Tier-Unlocked!)
        if (id.startsWith('btn_scene_theme_')) {
            const themeId = id.slice('btn_scene_theme_'.length) as SkinThemeId;
            const def = SCENE_THEME_UNLOCKS.find((u) => u.id === themeId);
            if (!def) return;
            const res = this._meta.buyOrSelectSceneTheme(themeId);
            if (res.status === 'selected') {
                this._saveState();
                this._audio.playShopEquip();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 300, `🎨 已切换桌面「${THEME_PALETTES[themeId].nameZh}」`, '#ECFDF5', '#047857');
            } else if (res.status === 'bought_and_selected') {
                this._saveState();
                this._audio.playShopEquip();
                this._audio.playCoinClink(2);
                this._vibrateThrottled('medium');
                this._spawnBurst(375, 860, THEME_PALETTES[themeId].accent, 20, true);
                this._spawnBubble(375, 300, `✨ 抢先解锁「${THEME_PALETTES[themeId].nameZh}」!`, '#FEF08A', '#0F172A');
            } else {
                this._audio.playPinnedClink();
                this._spawnBubble(
                    375,
                    300,
                    `🪙 需 ${def.earlyCostCoins} 金币抢先解锁，或闯至 Lv${def.unlockLv} 免费解锁！`,
                    '#FEF3C7',
                    '#92400E'
                );
            }
            return;
        }

        if (id.startsWith('btn_jump_lv_')) {
            const targetLv = parseInt(id.slice('btn_jump_lv_'.length), 10);
            if (Number.isFinite(targetLv) && targetLv >= 1 && targetLv <= this._meta.bestLevel) {
                this._drawerTab = 'none';
                this._showTitle = false;
                this._titleAlpha = 0;
                this._ads.hideBanner();
                this._audio.playUiClick(1.2);
                this._restartLevel(targetLv);
            }
            return;
        }
        if (id === 'btn_daily') {
            this._drawerTab = 'none';
            this._showTitle = false;
            this._titleAlpha = 0;
            this._ads.hideBanner();
            this._audio.playUiClick(1.2);
            this._startDailyKnot();
            return;
        }
        if (id === 'btn_exit_daily' || id === 'btn_exit_custom') {
            this._ads.hideBanner();
            this._audio.playUiClick(1.05);
            this._restartLevel(Math.max(1, this._meta.bestLevel));
            return;
        }

        // Zero-Server UGC Knot Creator Studio ("亲手拧结出题") & Friend Rescue Share ("喊好友帮解")
        if (id === 'btn_open_creator') {
            this._creatorShapeIdx = 0;
            this._drawerTab = 'none';
            this._showSettings = false;
            this._showCheckIn = false;
            this._showTitle = false;
            this._titleAlpha = 0;
            this._ads.hideBanner();
            this._audio.playUiClick(1.15);
            this._startCreatorMode(CREATOR_SHAPES[this._creatorShapeIdx]);
            this._spawnBubble(375, 290, '✋ 拖动插头把线拧乱，点「发好友」出题！', '#F5F3FF', '#6D28D9');
            return;
        }
        if (id === 'btn_exit_creator') {
            this._audio.playUiClick(0.95);
            this._restartLevel(Math.max(1, this._meta.bestLevel));
            this._showTitle = true;
            this._titleAlpha = 1;
            this._ads.showBanner();
            return;
        }
        if (id === 'btn_creator_shape') {
            this._creatorShapeIdx = (this._creatorShapeIdx + 1) % CREATOR_SHAPES.length;
            const nextShape = CREATOR_SHAPES[this._creatorShapeIdx];
            this._audio.playUiClick(1.1);
            this._startCreatorMode(nextShape);
            const label =
                nextShape === 'double_ring'
                    ? '🎛 已切换：双环 DJ 旋盘'
                    : nextShape === 'dual_rail'
                      ? '🎛 已切换：经典双排板'
                      : '🎛 已切换：调音矩阵板';
            this._spawnBubble(375, 290, label, '#EFF6FF', '#1D4ED8');
            return;
        }
        if (id === 'btn_creator_play') {
            const res = this._model.verifyAndExportCreatorKnot();
            if (!res.ok) {
                this._audio.playPinnedClink();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 290, res.reasonZh, '#FEF3C7', '#92400E');
                return;
            }
            this._audio.playUiClick(1.2);
            this._startCustomKnot(res.code, 'friend', true);
            this._spawnBubble(375, 290, `🎮 试玩开始（AI 实测最优 ${res.minMoves} 步）`, '#ECFDF5', '#047857');
            return;
        }
        if (id === 'btn_creator_share') {
            const res = this._model.verifyAndExportCreatorKnot();
            if (!res.ok) {
                this._audio.playPinnedClink();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 290, res.reasonZh, '#FEF3C7', '#92400E');
                return;
            }
            this._triggerShareKnot(
                res.code,
                `😈 我亲手拧了个 ${res.minMoves} 步耳机死结，敢来解开吗？`,
                'friend'
            );
            return;
        }
        if (id === 'btn_share_help') {
            this._showSettings = false;
            if (!this._showTitle && this._model.status === 'playing') this._ads.hideBanner();
            const code = this._model.encodeCurrentBoardAsKnot();
            this._triggerShareKnot(code, '🆘 这团耳机线我卡死了！点开帮我解开！', 'help');
            return;
        }
        if (id === 'btn_rotate_dial' || id === 'btn_rotate_dial_corner') {
            this._idleSec = 0;
            const crossBefore = this._model.crossings.length;
            const res = this._model.rotateInnerDial(1);
            if (res.kind === 'rotated') {
                this._consecutiveUndos = 0;
                const reduced = crossBefore - res.crossingsAfter;
                this._audio.playDialClick();
                this._vibrateThrottled('medium');
                this._spawnRipple(LAYOUT.boardCenterX, LAYOUT.boardCenterY, '#F59E0B');
                this._spawnBurst(LAYOUT.boardCenterX, LAYOUT.boardCenterY, '#FACC15', 14, true);
                const msg =
                    reduced >= 2
                        ? `🔄 旋盘立减 ${reduced} 处交叉!`
                        : reduced === 1
                          ? '🔄 旋盘解开 1 处交叉!'
                          : '🔄 内盘顺时针旋转 +1 格!';
                this._spawnBubble(
                    LAYOUT.boardCenterX,
                    LAYOUT.boardCenterY - 86,
                    msg,
                    '#FEF08A',
                    '#0F172A'
                );
            } else if (res.kind === 'empty') {
                this._audio.playPinnedClink();
                this._spawnBubble(
                    LAYOUT.boardCenterX,
                    LAYOUT.boardCenterY - 86,
                    '🔄 内盘空着，先插上插头再旋盘',
                    '#E2E8F0',
                    '#1E293B'
                );
            } else if (res.kind === 'blocked_short') {
                this._audio.playStretchLimit();
                this._vibrateThrottled('light');
                this._spawnBubble(
                    LAYOUT.boardCenterX,
                    LAYOUT.boardCenterY - 86,
                    '🔌 卷曲短线拉紧卡住了内盘！',
                    '#FEE2E2',
                    '#991B1B'
                );
            }
            return;
        }
        if (id === 'btn_skin') {
            // Cycle strictly across 'auto' + unlocked real-life scene themes (prevents Lv1 tier spoilers!)
            const unlockedPool = SKIN_CYCLE_ORDER.filter(
                (pref) => pref === 'auto' || this._meta.isSceneThemeUnlocked(pref)
            );
            if (unlockedPool.length <= 2) {
                const nextPref = this._meta.skinPref === 'auto' ? 'toy' : 'auto';
                this._meta.skinPref = nextPref;
                this._saveState();
                this._audio.playUiClick(1.1);
                this._spawnBubble(
                    375,
                    290,
                    '场景：陶瓷板（闯至 Lv10 或在工坊用金币提前解锁更多实景！）',
                    '#FFFFFF',
                    '#0F172A'
                );
                return;
            }
            const curIdx = Math.max(0, unlockedPool.indexOf(this._meta.skinPref));
            this._meta.skinPref = unlockedPool[(curIdx + 1) % unlockedPool.length];
            this._saveState();
            this._audio.playUiClick(1.15);
            const label =
                this._meta.skinPref === 'auto'
                    ? '场景：自动（随大阶切换实景）'
                    : `场景：${THEME_PALETTES[this._meta.skinPref].nameZh}`;
            this._spawnBubble(375, 290, label, '#FFFFFF', '#0F172A');
            return;
        }
        if (id === 'btn_quick_restart') {
            if (this._model.isCreatorMode) {
                this._restartConfirmTimer = 0;
                this._audio.playUiClick(0.95);
                this._startCreatorMode(CREATOR_SHAPES[this._creatorShapeIdx]);
                return;
            }
            // 2-tap guard when player already made progress or unlocked an Extra Reserve Socket!
            const hasProgress = this._model.movesUsed > 0 || this._model.extraSocketUnlocked;
            if (hasProgress && this._restartConfirmTimer <= 0) {
                this._restartConfirmTimer = 2.4;
                this._audio.playUiClick(1.05);
                this._vibrateThrottled('light');
                this._spawnBubble(375, 290, '↻ 再次点击右上重开按钮，确认重置本关', '#FEF3C7', '#92400E');
                return;
            }
            this._restartConfirmTimer = 0;
            this._audio.playUiClick(0.95);
            if (this._model.isCustomKnotMode && this._model.customKnotCode) {
                this._startCustomKnot(this._model.customKnotCode, this._model.customKnotKind ?? 'friend');
            } else if (this._model.isDailyMode) this._startDailyKnot();
            else this._restartLevel(this._model.config.level);
            return;
        }
        if (id === 'btn_undo') {
            if (this._model.useUndo()) {
                this._consecutiveUndos++;
                this._idleSec = 0;
                this._audio.playUndoWhoosh();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 1085, '↩ 已退回上一步', '#ECFDF5', '#047857');
            }
            return;
        }

        // Smart Hint: Persistent owned charges first -> IAA Video Refill (when enabled) or Coin Refill (offline F2P!)
        if (id === 'btn_hint') {
            if (this._model.status !== 'playing') return;
            if (this._model.helpersRemaining.hint > 0 || this._model.activeHint) {
                const h = this._model.useHint();
                if (h) {
                    this._syncMetaHelpersFromModel();
                    this._audio.playUiClick(1.25);
                    this._vibrateThrottled('light');
                    const tip = this._model.getActiveHintCopyZh() || '💡 跟着绿色箭头拖动插头!';
                    this._spawnBubble(375, 290, tip, '#DBEAFE', '#1D4ED8');
                }
                return;
            }
            const sid = this._boardSessionId;
            if (this._ads.isRewardedActive) {
                this._ads.requestRewarded('hint_refill').then((adRes) => {
                    if (adRes.granted) {
                        this._meta.hintStock += ECONOMY_CONFIG.HINT_REFILL_AMOUNT;
                        if (this._boardSessionId === sid && this._model.status === 'playing') {
                            this._syncModelHelpersFromMeta();
                            const h = this._model.useHint();
                            this._syncMetaHelpersFromModel();
                            const tip = h
                                ? this._model.getActiveHintCopyZh()
                                : `🎬 已补充 +${ECONOMY_CONFIG.HINT_REFILL_AMOUNT} 提示!`;
                            this._spawnBubble(375, 290, tip || '💡 提示已补充！', '#DBEAFE', '#1D4ED8');
                        } else {
                            this._saveState();
                        }
                        this._audio.playCoinClink(1);
                        this._vibrateThrottled('medium');
                    } else if (adRes.messageZh) {
                        this._spawnBubble(375, 290, adRes.messageZh, '#FEE2E2', '#991B1B');
                    }
                });
            } else {
                const buy = this._meta.spendCoinsForHelper('hint');
                if (buy.ok) {
                    this._meta.hintStock += buy.granted;
                    this._syncModelHelpersFromMeta();
                    this._model.useHint();
                    this._syncMetaHelpersFromModel();
                    this._audio.playCoinClink(1);
                    this._vibrateThrottled('light');
                    this._spawnBubble(375, 290, `🪙 消耗 ${buy.cost} 金币补充 +${buy.granted} 提示!`, '#DBEAFE', '#1D4ED8');
                } else {
                    this._audio.playPinnedClink();
                    this._spawnBubble(375, 290, `🪙 金币不足（需 ${buy.cost}），通关即可赢取！`, '#FEF3C7', '#92400E');
                }
            }
            return;
        }

        // Snip Scissors: Toggle off if armed -> Owned charge first -> IAA Video Refill or Coin Refill
        if (id === 'btn_snip') {
            if (this._model.status !== 'playing') return;
            if (this._model.snipMode) {
                this._model.toggleSnipMode();
                this._audio.playUiClick(0.9);
                return;
            }
            if (this._model.movesUsed >= this._model.moveBudget) return;
            if (this._model.helpersRemaining.snip > 0) {
                if (this._model.toggleSnipMode()) {
                    this._audio.playUiClick(1.2);
                    this._vibrateThrottled('light');
                }
                return;
            }
            const sid = this._boardSessionId;
            if (this._ads.isRewardedActive) {
                this._ads.requestRewarded('snip_refill').then((adRes) => {
                    if (adRes.granted) {
                        this._meta.snipStock += ECONOMY_CONFIG.SNIP_REFILL_AMOUNT;
                        if (this._boardSessionId === sid && this._model.status === 'playing') {
                            this._syncModelHelpersFromMeta();
                            this._model.toggleSnipMode();
                            this._spawnBubble(375, 290, '🎬 已补充剪刀！点击任意软绳剪断', '#FEF08A', '#0F172A');
                        }
                        this._saveState();
                        this._audio.playCoinClink(2);
                        this._vibrateThrottled('medium');
                    } else if (adRes.messageZh) {
                        this._spawnBubble(375, 290, adRes.messageZh, '#FEE2E2', '#991B1B');
                    }
                });
            } else {
                const buy = this._meta.spendCoinsForHelper('snip');
                if (buy.ok) {
                    this._meta.snipStock += buy.granted;
                    this._syncModelHelpersFromMeta();
                    this._saveState();
                    this._model.toggleSnipMode();
                    this._audio.playCoinClink(2);
                    this._vibrateThrottled('light');
                    this._spawnBubble(375, 290, `🪙 消耗 ${buy.cost} 金币补充剪刀！`, '#FEF08A', '#0F172A');
                } else {
                    this._audio.playPinnedClink();
                    this._spawnBubble(375, 290, `🪙 金币不足（需 ${buy.cost}），通关即可赢取！`, '#FEF3C7', '#92400E');
                }
            }
            return;
        }

        // Victory Optional 2× Double Coins Claim (shown cleanly ONLY when adsEnabled === true!)
        if (id === 'btn_double_coins') {
            if (this._meta.victoryDoubleClaimed || this._meta.lastVictoryCoinsAwarded <= 0) return;
            const sid = this._boardSessionId;
            this._ads.requestRewarded('victory_double_coins').then((adRes) => {
                if (this._boardSessionId !== sid) return;
                if (adRes.granted) {
                    const extra = this._meta.claimVictoryDoubleCoins();
                    if (extra > 0) {
                        this._saveState();
                        this._audio.playCoinClink(3);
                        this._vibrateThrottled('medium');
                        this._spawnBurst(375, 620, '#FACC15', 22, true);
                        this._spawnBubble(
                            375,
                            460,
                            `🎉 双倍金币到手！额外 +${extra} 金币`,
                            '#FEF08A',
                            '#0F172A'
                        );
                    }
                } else if (adRes.messageZh) {
                    this._spawnBubble(375, 480, adRes.messageZh, '#FEE2E2', '#991B1B');
                }
            });
            return;
        }

        if (id === 'btn_next') {
            this._ads.hideBanner();
            this._audio.playUiClick(1.2);
            this._restartLevel(this._model.config.level + 1);
            return;
        }
        if (id === 'btn_retry') {
            this._ads.hideBanner();
            this._audio.playUiClick(0.95);
            if (this._model.isCustomKnotMode && this._model.customKnotCode) {
                this._startCustomKnot(this._model.customKnotCode, this._model.customKnotKind ?? 'friend');
            } else if (this._model.isDailyMode) this._startDailyKnot();
            else this._restartLevel(this._model.config.level);
            return;
        }
        // Mid-Game Low-Moves Lifeline: +3 Moves (triggers strictly when <= 2 moves remain, 1x/level!)
        if (id === 'btn_add_moves') {
            if (!this._model.canAddBonusMoves()) return;
            const sid = this._boardSessionId;
            if (this._ads.isRewardedActive) {
                this._ads.requestRewarded('add_moves').then((adRes) => {
                    if (this._boardSessionId !== sid || this._model.status !== 'playing') return;
                    if (adRes.granted) {
                        if (this._model.useAddBonusMoves(ROPE_FEEL.ADD_MOVES_BONUS)) {
                            this._audio.playJackPowered();
                            this._vibrateThrottled('medium');
                            this._spawnBurst(240, 86, '#10B981', 16, true);
                            this._spawnBubble(375, 290, `🎬 已补充 +${ROPE_FEEL.ADD_MOVES_BONUS} 步，继续解结！`, '#ECFDF5', '#047857');
                        }
                    } else if (adRes.messageZh) {
                        this._spawnBubble(375, 290, adRes.messageZh, '#FEE2E2', '#991B1B');
                    }
                });
            } else {
                const buy = this._meta.spendCoinsForHelper('add_moves');
                if (buy.ok) {
                    this._saveState();
                    this._model.useAddBonusMoves(ROPE_FEEL.ADD_MOVES_BONUS);
                    this._audio.playJackPowered();
                    this._vibrateThrottled('medium');
                    this._spawnBurst(240, 86, '#10B981', 16, true);
                    this._spawnBubble(375, 290, `✨ 已补充 +${ROPE_FEEL.ADD_MOVES_BONUS} 步！`, '#ECFDF5', '#047857');
                } else {
                    this._audio.playPinnedClink();
                    this._spawnBubble(375, 290, `金币不足（需 ${buy.cost}），先试试撤销或提示`, '#FEF3C7', '#92400E');
                }
            }
            return;
        }

        // Fail-Screen Hard-Stuck Lifeline: Skip Current Level Directly to Next Level!
        if (id === 'btn_skip_level') {
            if (this._model.isDailyMode || this._model.isCustomKnotMode || this._model.status !== 'failed') return;
            const sid = this._boardSessionId;
            const nextLv = this._model.config.level + 1;
            this._ads.requestRewarded('skip_level').then((adRes) => {
                if (this._boardSessionId !== sid || this._model.status !== 'failed') return;
                if (adRes.granted) {
                    if (nextLv > this._meta.bestLevel) {
                        this._meta.bestLevel = nextLv;
                        this._meta.syncTierSceneUnlocks();
                    }
                    this._consecutiveFailsOnLevel = 0;
                    this._lastFailedLevel = -1;
                    this._saveState();
                    this._ads.hideBanner();
                    this._audio.playUiClick(1.2);
                    this._vibrateThrottled('medium');
                    this._restartLevel(nextLv);
                    this._spawnBubble(375, 290, `⏭ 已跳过卡关，直接进入第 ${nextLv} 关！`, '#ECFDF5', '#047857');
                } else if (adRes.messageZh) {
                    this._spawnBubble(375, 500, adRes.messageZh, '#FEE2E2', '#991B1B');
                }
            });
            return;
        }

        if (id === 'btn_revive') {
            if (!this._model.canRevive()) return;
            const sid = this._boardSessionId;
            const applyRevive = (spentCoins: number): void => {
                if (this._boardSessionId !== sid || this._model.status !== 'failed') return;
                if (this._model.useRevive()) {
                    this._syncMetaHelpersFromModel();
                    const rescuedStreak = this._streakAtRisk;
                    if (rescuedStreak > 0) {
                        this._winStreak = rescuedStreak;
                        this._meta.currentStreak = rescuedStreak;
                        this._streakAtRisk = 0;
                    }
                    this._saveState();
                    this._modalAlpha = 0;
                    this._idleSec = 0;
                    this._consecutiveUndos = 0;
                    this._ads.hideBanner();
                    this._audio.playVictory(2);
                    this._vibrateThrottled('medium');
                    const costTag = spentCoins > 0 ? `消耗 ${spentCoins} 金币 · ` : '';
                    const msg =
                        rescuedStreak >= 2
                            ? `🔥 ${costTag}保住 ${rescuedStreak} 连胜！+5步 +1提示已指路！`
                            : `✨ ${costTag}已补 +5 步 + 1 次提示！跟着绿色箭头走！`;
                    this._spawnBubble(375, 420, msg, '#FEF08A', '#0F172A');
                }
            };
            if (this._ads.isRewardedActive) {
                this._ads.requestRewarded('revive_moves').then((adRes) => {
                    if (this._boardSessionId !== sid || this._model.status !== 'failed') return;
                    if (adRes.granted) {
                        applyRevive(0);
                    } else if (adRes.messageZh) {
                        this._spawnBubble(375, 500, adRes.messageZh, '#FEE2E2', '#991B1B');
                    }
                });
            } else {
                // Offline balance: spend coins if affordable (matches mid-game +3 move cost), else 100% free mercy rescue!
                const buy = this._meta.spendCoinsForHelper('add_moves');
                applyRevive(buy.ok ? buy.cost : 0);
            }
        }
    }

    private _executeCheckInClaim(multiplier: 1 | 2): void {
        this._todayKey = getTodayDateKey();
        const rw = this._meta.claimDailyCheckIn(this._todayKey, multiplier);
        if (!rw) return;
        this._syncModelHelpersFromMeta();
        this._saveState();
        this._audio.playCheckInClaim();
        this._vibrateThrottled(multiplier === 2 ? 'heavy' : 'medium');
        this._spawnBurst(375, 560, '#FACC15', multiplier === 2 ? 26 : 20, true);
        this._spawnBurst(240, 580, '#10B981', 12, true);
        this._spawnBurst(510, 580, '#F43F5E', 12, true);
        const msg =
            multiplier === 2
                ? `🎁 双倍签到成功！获得 ${rw.grantedCoins} 金币${rw.unlockSkin ? ' + 限定线材' : ''}！`
                : `🎁 签到成功！+${rw.grantedCoins} 金币 · ${rw.labelZh}`;
        this._spawnBubble(375, 360, msg, '#FEF08A', '#0F172A');
    }

    private _syncModelHelpersFromMeta(): void {
        this._model.helpersRemaining.hint = this._meta.hintStock;
        this._model.helpersRemaining.snip = this._meta.snipStock;
    }

    private _syncMetaHelpersFromModel(): void {
        this._meta.hintStock = Math.max(0, this._model.helpersRemaining.hint);
        this._meta.snipStock = Math.max(0, this._model.helpersRemaining.snip);
        this._saveState();
    }

    private _computeTangleRatio(): number {
        if (this._model.status !== 'playing' || this._model.getActiveRopeCount() === 0) return 0;
        return Math.min(1, this._model.crossings.length / Math.max(2, this._model.totalRopes));
    }

    private _applyWebUrlKnotIfPresent(): void {
        if (typeof window === 'undefined' || !window.location) return;
        const params = new URLSearchParams(window.location.search);
        const knot = params.get('knot') ?? (params.get('mode') === 'knot' ? params.get('code') : null);
        if (!knot) return;
        const kind: CustomKnotKind = params.get('kind') === 'help' ? 'help' : 'friend';
        this._startCustomKnot(knot, kind);
    }

    private _applyLaunchQuery(query?: Record<string, string>): void {
        if (!query || typeof query !== 'object') return;
        const knotCode =
            query.mode === 'knot' && typeof query.code === 'string'
                ? query.code
                : typeof query.knot === 'string'
                  ? query.knot
                  : null;
        const querySig = knotCode
            ? `knot:${query.kind === 'help' ? 'help' : 'friend'}:${knotCode}`
            : query.mode === 'daily'
              ? `daily:${typeof query.date === 'string' ? query.date : ''}`
              : typeof query.lv === 'string'
                ? `lv:${query.lv}`
                : '';
        // Ignore empty or duplicate launch query re-delivered by WeChat wx.onShow on foreground resume!
        if (!querySig || querySig === this._lastAppliedQueryKey) return;
        this._lastAppliedQueryKey = querySig;

        if (knotCode) {
            const kind: CustomKnotKind = query.kind === 'help' ? 'help' : 'friend';
            if (this._startCustomKnot(knotCode, kind)) return;
        }
        if (query.mode === 'daily') {
            const rawDate = typeof query.date === 'string' && /^\d{8}$/.test(query.date) ? query.date : getTodayDateKey();
            this._drawerTab = 'none';
            this._showSettings = false;
            this._showCheckIn = false;
            this._showTitle = false;
            this._titleAlpha = 0;
            this._ads.hideBanner();
            this._startDailyKnot(rawDate);
            return;
        }
        if (typeof query.lv === 'string') {
            const parsed = parseInt(query.lv, 10);
            if (Number.isFinite(parsed) && parsed >= 1) {
                const clamped = Math.min(parsed, this._meta.bestLevel);
                this._drawerTab = 'none';
                this._showSettings = false;
                this._showCheckIn = false;
                this._showTitle = false;
                this._titleAlpha = 0;
                this._ads.hideBanner();
                this._restartLevel(clamped);
                if (parsed > this._meta.bestLevel) {
                    this._spawnBubble(375, 290, `🎧 好友已闯到第 ${parsed} 关，冲刺追上ta！`, '#FEF08A', '#0F172A');
                }
            }
        }
    }

    private _restartLevel(level: number): void {
        this._boardSessionId++;
        this._meta.clearSkinTrial();
        const ddaBonus =
            level === this._lastFailedLevel && this._consecutiveFailsOnLevel >= ROPE_FEEL.DDA_FAIL_THRESHOLD
                ? Math.min(ROPE_FEEL.DDA_MAX_BONUS_MOVES, this._consecutiveFailsOnLevel - ROPE_FEEL.DDA_FAIL_THRESHOLD + 1)
                : 0;
        if (level !== this._lastFailedLevel) {
            this._consecutiveFailsOnLevel = 0;
            this._lastFailedLevel = -1;
        }
        this._model.loadLevel(level, undefined, ddaBonus);
        this._syncModelHelpersFromMeta();
        this._resetBoardVfx();
        this._publishShareContext();
    }

    private _startDailyKnot(dateKey?: string): void {
        this._boardSessionId++;
        this._meta.clearSkinTrial();
        this._todayKey = getTodayDateKey();
        const key = dateKey ?? this._todayKey;
        this._model.loadDailyKnot(key, 0);
        this._syncModelHelpersFromMeta();
        this._resetBoardVfx();
        this._publishShareContext();
    }

    private _startCreatorMode(shape: BoardShape): void {
        this._boardSessionId++;
        this._meta.clearSkinTrial();
        this._model.loadCreatorCanvas(shape);
        this._syncModelHelpersFromMeta();
        this._resetBoardVfx();
        this._publishShareContext();
    }

    private _startCustomKnot(code: string, kind: CustomKnotKind, silentToast = false): boolean {
        if (!this._model.loadCustomKnot(code, kind)) return false;
        this._boardSessionId++;
        this._meta.clearSkinTrial();
        this._syncModelHelpersFromMeta();
        this._resetBoardVfx();
        this._publishShareContext();
        this._drawerTab = 'none';
        this._showSettings = false;
        this._showCheckIn = false;
        this._showTitle = false;
        this._titleAlpha = 0;
        this._ads.hideBanner();
        if (!silentToast) {
            const msg =
                kind === 'help'
                    ? '🤝 好友发来求助残局，帮ta解开吧！'
                    : '😈 好友亲手拧的死结，看看几步解开！';
            this._spawnBubble(375, 290, msg, '#F5F3FF', '#6D28D9');
        }
        return true;
    }

    private _triggerShareKnot(code: string, title: string, kind: CustomKnotKind): void {
        const query = `mode=knot&kind=${kind}&code=${code}`;
        const g = globalThis as { __UNTANGLE_SHARE_CONTEXT__?: { title: string; query: string } };
        g.__UNTANGLE_SHARE_CONTEXT__ = { title, query };

        const wxRt = (globalThis as { wx?: WxLifecycleRuntime }).wx;
        if (wxRt?.shareAppMessage) {
            try {
                wxRt.shareAppMessage({ title, imageUrl: 'assets/share_card.jpg', query });
                this._audio.playUiClick(1.2);
                return;
            } catch {
                // Fall back to clipboard toast below
            }
        }

        if (typeof window !== 'undefined' && window.location) {
            const shareUrl = `${window.location.origin}${window.location.pathname}?knot=${encodeURIComponent(code)}&kind=${kind}`;
            const nav = (globalThis as { navigator?: { clipboard?: { writeText?: (s: string) => Promise<void> } } })
                .navigator;
            if (nav?.clipboard?.writeText) {
                nav.clipboard.writeText(shareUrl).catch(() => {});
            }
        }
        this._audio.playCoinClink(2);
        this._vibrateThrottled('medium');
        const toast =
            kind === 'help'
                ? '🤝 已复制求助残局链接，发给好友帮你解！'
                : '🔗 已复制死结挑战链接，发给朋友来破解！';
        this._spawnBubble(375, 310, toast, '#F5F3FF', '#6D28D9');
    }

    private _resetBoardVfx(): void {
        this._audio.setDragBend(0);
        this._dropPulseTimer = 0;
        this._modalAlpha = 0;
        this._pendingVictoryAds = false;
        this._restartConfirmTimer = 0;
        this._shakeMag = 0;
        this._streakAtRisk = 0;
        this._idleSec = 0;
        this._consecutiveUndos = 0;
        this._victoryDelayTimer = 0;
        this._victoryRevealSec = 0;
        this._starsPoppedCount = 0;
        this._victoryCoinClinked = false;
        this._heartbeatAccum = 0;
        this._comboBanner.active = false;
        this._levelPop = 0;
        this._simAccum = 0;
        for (const p of this._particles) p.active = false;
        for (const b of this._floatBubbles) b.active = false;
        for (const r of this._ripples) r.active = false;
        for (const sh of this._ringShards) sh.active = false;
    }

    private _onVictory(): void {
        this._consecutiveFailsOnLevel = 0;
        this._lastFailedLevel = -1;
        this._victoryDelayTimer = ROPE_FEEL.VICTORY_DELAY_SEC;
        this._victoryRevealSec = 0;
        this._starsPoppedCount = 0;
        this._victoryCoinClinked = false;

        const stars = this._model.getStarsEarned();
        this._meta.totalClears++;
        if (stars >= 3) this._meta.total3Stars++;
        if (this._model.maxCascadeCombo > this._meta.maxCombo) {
            this._meta.maxCombo = this._model.maxCascadeCombo;
        }

        // Award commercial soft-currency coins with full breakdown
        this._meta.awardVictoryCoins(
            stars,
            this._model.maxCascadeCombo,
            this._model.config.isBoss,
            this._model.isDailyMode
        );

        if (this._model.isCustomKnotMode) {
            // Custom friend / rescue knot clears reward coins without distorting endless level or streak!
            this._unlockBadge('first_clear');
        } else if (this._model.isDailyMode) {
            const key = this._model.dailyDateKey ?? this._todayKey;
            if (
                this._meta.dailyDoneDate !== key ||
                this._meta.dailyBestMoves === null ||
                this._model.movesUsed < this._meta.dailyBestMoves
            ) {
                this._meta.dailyDoneDate = key;
                this._meta.dailyBestMoves = this._model.movesUsed;
            }
            this._unlockBadge('daily_master');
        } else {
            const prevStreakTier = getStreakFlameTier(this._winStreak);
            this._winStreak++;
            const nextStreakTier = getStreakFlameTier(this._winStreak);
            if (nextStreakTier > prevStreakTier) {
                this._audio.playStreakIgnite(nextStreakTier as 1 | 2 | 3);
            }
            this._meta.currentStreak = this._winStreak;
            if (this._winStreak > this._meta.maxStreak) {
                this._meta.maxStreak = this._winStreak;
            }
            const isFirstProgressClear = this._model.config.level + 1 > this._meta.bestLevel;
            if (isFirstProgressClear) {
                this._meta.bestLevel = this._model.config.level + 1;
                const unlockedScenes = this._meta.syncTierSceneUnlocks();
                if (this._model.config.isBoss) {
                    const chest = this._meta.awardBossSupplyChest(this._model.config.tier);
                    this._syncModelHelpersFromMeta();
                    const chestMsg =
                        chest.snips > 0
                            ? `🎁 阶顶补给箱：提示 +${chest.hints} · 剪刀 +${chest.snips}!`
                            : `🎁 阶顶补给箱：提示 +${chest.hints}!`;
                    this._spawnBubble(375, 310, chestMsg, '#FEF08A', '#0F172A');
                }
                if (unlockedScenes.length > 0) {
                    const thName = THEME_PALETTES[unlockedScenes[0]].nameZh;
                    this._spawnBubble(375, 360, `🎨 解锁新实景桌面「${thName}」!`, '#ECFDF5', '#047857');
                }
            }
            this._unlockBadge('first_clear');
            if (this._meta.bestLevel >= 10) this._unlockBadge('tier_denim');
            if (this._winStreak >= 5) this._unlockBadge('streak_5');
        }
        if (this._meta.total3Stars >= 5) this._unlockBadge('star_collector');
        this._saveState();
        this._publishShareContext();

        this._dropPulseTimer = 0.45;
        this._audio.playDropClimax();
        this._audio.playVictory(stars);
        this._vibrateThrottled('heavy');
        this._spawnBurst(375, 420, '#FACC15', 24, true);
        this._spawnBurst(210, 480, '#10B981', 16, true);
        this._spawnBurst(540, 480, '#F43F5E', 16, true);

        // Defer interstitial & modal banner until after the 0.36s celebratory board-clear beat
        this._pendingVictoryAds = true;
    }

    private _unlockBadge(id: AchievementId): void {
        if (this._meta.unlockedBadges.has(id)) return;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        this._meta.unlockedBadges.add(id);
        this._saveState();
        if (this._badgeToast.active) {
            if (!this._badgeToastQueue.includes(id)) this._badgeToastQueue.push(id);
            return;
        }
        this._showBadgeToastNow(id);
    }

    private _showBadgeToastNow(id: AchievementId): void {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        this._badgeToast.active = true;
        this._badgeToast.icon = def.icon;
        this._badgeToast.titleZh = def.titleZh;
        this._badgeToast.color = def.color;
        this._badgeToast.t = 0;
        this._badgeToast.dur = 2.4;
        this._audio.playBadgeUnlock();
    }

    private _dequeueNextBadgeToast(): void {
        const nextId = this._badgeToastQueue.shift();
        if (nextId) this._showBadgeToastNow(nextId);
    }

    private _onFail(): void {
        if (this._model.isCustomKnotMode || this._model.isDailyMode) {
            // Failing a friend's custom knot OR Daily Master Knot never wipes the player's endless win streak or DDA counter!
            this._streakAtRisk = 0;
        } else {
            this._streakAtRisk = this._winStreak;
            this._winStreak = 0;
            this._meta.currentStreak = 0;
            this._saveState();
            const lv = this._model.config.level;
            if (this._lastFailedLevel === lv) {
                this._consecutiveFailsOnLevel++;
            } else {
                this._lastFailedLevel = lv;
                this._consecutiveFailsOnLevel = 1;
            }
        }
        this._audio.playFail();
        this._vibrateThrottled('heavy');
        this._ads.showBanner();
    }

    private _publishShareContext(): void {
        const g = globalThis as { __UNTANGLE_SHARE_CONTEXT__?: { title: string; query: string } };
        if (this._model.isCustomKnotMode && this._model.customKnotCode) {
            const kind = this._model.customKnotKind ?? 'friend';
            g.__UNTANGLE_SHARE_CONTEXT__ = {
                title:
                    kind === 'help'
                        ? '🆘 这团耳机线我卡死了！点开帮我解开！'
                        : '😈 好友亲手拧了个耳机死结，敢来解开吗？',
                query: `mode=knot&kind=${kind}&code=${this._model.customKnotCode}`,
            };
        } else if (this._model.isDailyMode) {
            const dailyKey = this._model.dailyDateKey ?? this._todayKey;
            const dailySolved = this._meta.dailyDoneDate === dailyKey && this._meta.dailyBestMoves !== null;
            g.__UNTANGLE_SHARE_CONTEXT__ = {
                title: dailySolved
                    ? `🎧 今日一结我仅用 ${this._meta.dailyBestMoves} 步解开！敢来破纪录吗？`
                    : '🎧 今日一结大师局太烧脑了！快来一起解开耳机线！',
                query: `mode=daily&date=${dailyKey}`,
            };
        } else if (this._meta.bestLevel >= 9) {
            g.__UNTANGLE_SHARE_CONTEXT__ = {
                title: `🎧 《解开耳机线》我已闯到第 ${this._meta.bestLevel} 关（${this._meta.total3Stars} 三星），来挑战 DJ 旋盘双耳机局！`,
                query: `lv=${this._meta.bestLevel}`,
            };
        } else {
            g.__UNTANGLE_SHARE_CONTEXT__ = {
                title: '🎧 超解压 2.5D 物理软绳《解开耳机线》！插头通电瞬间变多轨神曲！',
                query: 'lv=1',
            };
        }
    }

    // ========================================================================
    // Pooled VFX & Haptics
    // ========================================================================

    private _triggerShake(mag: number): void {
        if (mag > this._shakeMag) {
            this._shakeMag = mag;
            this._shakePhase = 0;
        }
    }

    private _vibrateThrottled(style: 'light' | 'medium' | 'heavy'): void {
        if (!this._meta.hapticsEnabled) return;
        const now = Date.now();
        if (now - this._lastHapticMs < ROPE_FEEL.HAPTIC_THROTTLE_MS) return;
        this._lastHapticMs = now;
        this.platform.vibrate(style);
    }

    private _spawnBurst(x: number, y: number, color: string, count: number, stars: boolean): void {
        let spawned = 0;
        for (let i = 0; i < this._particles.length && spawned < count; i++) {
            const p = this._particles[i];
            if (p.active) continue;
            const ang = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.4;
            const spd = 120 + Math.random() * 240;
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd - 95;
            p.r = stars ? 6.5 : 5 + Math.random() * 4;
            p.color = color;
            p.t = 0;
            p.dur = 0.45 + Math.random() * 0.25;
            p.isStar = stars && spawned % 2 === 0;
            spawned++;
        }
    }

    private _spawnRipple(x: number, y: number, color: string): void {
        let slot: SocketRippleVfx | null = null;
        let oldest = this._ripples[0];
        for (let i = 0; i < this._ripples.length; i++) {
            const rp = this._ripples[i];
            if (!rp.active) {
                slot = rp;
                break;
            }
            if (rp.t > oldest.t) oldest = rp;
        }
        const target = slot ?? oldest;
        target.active = true;
        target.x = x;
        target.y = y;
        target.color = color;
        target.t = 0;
        target.dur = ROPE_FEEL.RIPPLE_DUR_SEC;
    }

    private _spawnRingShatter(x: number, y: number, platinum: boolean): void {
        for (let half = 0; half < 2; half++) {
            let slot: RingShardVfx | null = null;
            for (let i = 0; i < this._ringShards.length; i++) {
                if (!this._ringShards[i].active) {
                    slot = this._ringShards[i];
                    break;
                }
            }
            const target = slot ?? this._ringShards[half];
            const dir = half === 0 ? -1 : 1;
            target.active = true;
            target.x = x + dir * 6;
            target.y = y;
            target.vx = dir * (165 + Math.random() * 55);
            target.vy = -170 - Math.random() * 65;
            target.angle = half === 0 ? Math.PI : 0;
            target.vAngle = dir * (6.5 + Math.random() * 3.0);
            target.platinum = platinum;
            target.t = 0;
            target.dur = ROPE_FEEL.RING_SHARD_DUR_SEC;
        }
    }

    private _spawnBubble(x: number, y: number, text: string, bg: string, fg: string): void {
        let slot: FloatBubbleVfx | null = null;
        let oldest = this._floatBubbles[0];
        let targetY = y;
        const clampedX = Math.max(150, Math.min(DESIGN_W - 150, x));
        for (let i = 0; i < this._floatBubbles.length; i++) {
            const b = this._floatBubbles[i];
            if (!b.active) {
                if (!slot) slot = b;
            } else {
                if (b.t > oldest.t) oldest = b;
                // Automatically stagger simultaneous bubbles so two messages NEVER stack illegibly!
                if (b.t < 0.45 && Math.abs(b.x - clampedX) < 220 && Math.abs(b.y - targetY) < 48) {
                    targetY = Math.min(LAYOUT.boardY + LAYOUT.boardH - 90, targetY + 52);
                }
            }
        }
        const target = slot ?? oldest;
        target.active = true;
        target.x = clampedX;
        target.y = targetY;
        target.text = text;
        target.bg = bg;
        target.fg = fg;
        target.t = 0;
        // Scale dwell duration gently by message length so 18-24 char Chinese hints remain comfortably readable!
        target.dur = text.length > 14 ? 1.38 : 1.0;
    }

    // ========================================================================
    // Local Persistence & QA Showcase Hooks
    // ========================================================================

    private _saveState(): void {
        if (this._isShowcaseMode) return;
        try {
            this.platform.setStorage(SAVE_KEY, this._meta.serialize());
        } catch {
            // Ignore storage quota errors
        }
    }

    private _applyShowcaseModeIfPresent(): void {
        if (typeof window === 'undefined' || !window.location) return;
        const mode = new URLSearchParams(window.location.search).get('showcase');
        if (!mode) return;
        this._isShowcaseMode = true;

        if (mode === 'title') {
            this._model.loadLevel(1);
            this._meta.coins = 280;
            this._meta.total3Stars = 7;
            this._showTitle = true;
            this._titleAlpha = 1;
            return;
        }
        this._showTitle = false;
        this._titleAlpha = 0;

        if (mode.startsWith('lv')) {
            const parsed = parseInt(mode.slice(2), 10);
            this._model.loadLevel(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1);
        } else if (mode === 'checkin') {
            this._model.loadLevel(1);
            this._meta.coins = 240;
            this._meta.checkInCount = 2;
            this._meta.lastCheckInDate = null;
            this._showTitle = true;
            this._titleAlpha = 1;
            this._showCheckIn = true;
        } else if (mode === 'checkin_ads') {
            this._ads.setEnabled(true);
            this._model.loadLevel(1);
            this._meta.coins = 240;
            this._meta.checkInCount = 2;
            this._meta.lastCheckInDate = null;
            this._showTitle = true;
            this._titleAlpha = 1;
            this._showCheckIn = true;
        } else if (mode === 'workshop') {
            this._model.loadLevel(1);
            this._meta.coins = 360;
            this._meta.ownedCordSkins.add('braided');
            this._meta.cordSkin = 'braided';
            this._showTitle = true;
            this._titleAlpha = 1;
            this._drawerTab = 'workshop';
        } else if (mode === 'workshop_ads') {
            this._ads.setEnabled(true);
            this._model.loadLevel(1);
            this._meta.coins = 300;
            this._meta.ownedCordSkins.add('braided');
            this._meta.cordSkin = 'braided';
            this._meta.skinAdProgress = { neon: 1, pearl: 1, rainbow: 2 };
            this._meta.trialCordSkin = 'pearl';
            this._showTitle = true;
            this._titleAlpha = 1;
            this._drawerTab = 'workshop';
        } else if (mode === 'extra_socket_unlocked') {
            this._ads.setEnabled(true);
            this._meta.skinPref = 'toy';
            this._model.loadLevel(9);
            this._model.unlockExtraSocket();
            this._meta.startSkinTrial('neon');
        } else if (mode === 'settings') {
            this._model.loadLevel(7);
            this._meta.coins = 420;
            this._showSettings = true;
        } else if (mode === 'ads_on') {
            this._ads.setEnabled(true);
            this._meta.skinPref = 'toy';
            this._model.loadLevel(7);
            this._model.helpersRemaining.hint = 0;
            this._model.helpersRemaining.snip = 0;
        } else if (mode === 'ads_win') {
            this._ads.setEnabled(true);
            this._model.loadLevel(7);
            this._solveCurrentModelForShowcase();
            this._meta.awardVictoryCoins(3, 2, false, false);
            this._winStreak = 4;
            this._victoryDelayTimer = 0;
            this._victoryRevealSec = 1.6;
            this._starsPoppedCount = 3;
            this._modalAlpha = 1;
        } else if (mode === 'ads_fail') {
            this._ads.setEnabled(true);
            this._model.loadLevel(9);
            this._model.movesUsed = this._model.moveBudget;
            this._model.status = 'failed';
            this._streakAtRisk = 5;
            this._modalAlpha = 1;
        } else if (mode === 'win_trial_upsell') {
            this._ads.setEnabled(true);
            this._model.loadLevel(7);
            this._meta.startSkinTrial('neon');
            this._solveCurrentModelForShowcase();
            this._meta.awardVictoryCoins(3, 2, false, false);
            this._winStreak = 4;
            this._victoryDelayTimer = 0;
            this._victoryRevealSec = 1.6;
            this._starsPoppedCount = 3;
            this._modalAlpha = 1;
        } else if (mode === 'stuck_cue') {
            this._ads.setEnabled(true);
            this._model.loadLevel(7);
            this._idleSec = 20;
        } else if (mode === 'streak_t1') {
            this._meta.skinPref = 'toy';
            this._winStreak = 3;
            this._model.loadLevel(7);
        } else if (mode === 'streak_t2') {
            this._meta.skinPref = 'denim';
            this._winStreak = 5;
            this._model.loadLevel(10);
        } else if (mode === 'streak_t3') {
            this._meta.skinPref = 'djdeck';
            this._winStreak = 8;
            this._meta.grantAndEquipCordSkin('rainbow');
            this._model.loadLevel(26);
        } else if (mode.startsWith('skin_')) {
            const sid = mode.slice('skin_'.length) as CordSkinId;
            if (CORD_SKINS.some((s) => s.id === sid)) {
                this._meta.grantAndEquipCordSkin(sid);
            }
            this._meta.skinPref = sid === 'neon' || sid === 'rainbow' ? 'djdeck' : 'toy';
            this._winStreak = sid === 'neon' ? 5 : sid === 'rainbow' ? 8 : 0;
            this._model.loadLevel(9);
        } else if (mode === 'rotary') {
            this._meta.skinPref = 'toy';
            this._model.loadLevel(7);
        } else if (mode === 'rotary_after') {
            this._meta.skinPref = 'toy';
            this._model.loadLevel(7);
            this._model.rotateInnerDial(1);
            for (let k = 0; k < 48; k++) this._model.stepPhysics(1 / 60);
        } else if (mode === 'denim') {
            this._meta.skinPref = 'denim';
            this._model.loadLevel(10);
        } else if (mode === 'wood') {
            this._meta.skinPref = 'wood';
            this._model.loadLevel(15);
        } else if (mode === 'powerstrip') {
            this._meta.skinPref = 'powerstrip';
            this._model.loadLevel(20);
        } else if (mode === 'djdeck') {
            this._meta.skinPref = 'djdeck';
            this._model.loadLevel(26);
        } else if (mode === 'daily') {
            this._meta.skinPref = 'auto';
            this._startDailyKnot('20261210');
        } else if (mode === 'daily_win') {
            this._meta.skinPref = 'auto';
            this._startDailyKnot('20261210');
            this._solveCurrentModelForShowcase();
            this._meta.dailyDoneDate = '20261210';
            this._meta.dailyBestMoves = this._model.movesUsed;
            this._meta.awardVictoryCoins(3, 2, false, true);
            this._victoryDelayTimer = 0;
            this._victoryRevealSec = 1.6;
            this._starsPoppedCount = 3;
            this._modalAlpha = 1;
        } else if (mode === 'win') {
            this._model.loadLevel(7);
            this._solveCurrentModelForShowcase();
            this._meta.awardVictoryCoins(3, 2, false, false);
            this._winStreak = 3;
            this._victoryDelayTimer = 0;
            this._victoryRevealSec = 1.6;
            this._starsPoppedCount = 3;
            this._modalAlpha = 1;
        } else if (mode === 'tap_select') {
            this._model.loadLevel(3);
            this._model.selectPlug(1, 'A');
            for (let k = 0; k < 25; k++) this._model.stepPhysics(1 / 60);
        } else if (mode === 'drawer_badges') {
            this._meta.bestLevel = 16;
            this._meta.unlockedBadges = new Set<AchievementId>(['first_clear', 'combo_3', 'dial_wizard', 'tier_denim']);
            this._meta.claimedBadges = new Set<AchievementId>(['first_clear']);
            this._meta.totalClears = 15;
            this._meta.total3Stars = 11;
            this._meta.maxCombo = 3;
            this._meta.maxStreak = 6;
            this._showTitle = true;
            this._titleAlpha = 1;
            this._drawerTab = 'badges';
        } else if (mode === 'drawer_tiers') {
            this._model.loadLevel(15);
            this._meta.bestLevel = 20;
            this._showTitle = true;
            this._titleAlpha = 1;
            this._drawerTab = 'tiers';
        } else if (mode === 'badge_toast') {
            this._meta.skinPref = 'toy';
            this._model.loadLevel(7);
            this._badgeToast = {
                active: true,
                icon: '🔄',
                titleZh: '搓盘魔术师',
                color: '#2563EB',
                t: 0.45,
                dur: 2.4,
            };
        } else if (mode === 'creator') {
            this._meta.skinPref = 'toy';
            this._model.loadCreatorCanvas('studio_grid');
        } else if (mode === 'fail') {
            this._model.loadLevel(2);
            this._model.movesUsed = this._model.moveBudget;
            this._model.status = 'failed';
            this._modalAlpha = 1;
        }
    }

    private _solveCurrentModelForShowcase(): void {
        for (let step = 0; step < 14 && this._model.status === 'playing'; step++) {
            const mv = this._model.computeBestHintMove();
            if (!mv) break;
            if (mv.kind === 'rotate_dial') this._model.rotateInnerDial(mv.dir);
            else this._model.movePlugToSocket(mv.ropeId, mv.end, mv.toSocket);
            for (let f = 0; f < 90 && this._model.status === 'playing'; f++) this._model.stepPhysics(1 / 60);
        }
    }
}
