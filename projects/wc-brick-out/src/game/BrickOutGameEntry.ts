/**
 * 《块块滑出去：Brick Out》 — Commercial v2.9 Main Game Entry Controller.
 * Connects:
 * - Fixed 60Hz Simulation + High-Refresh Render Interpolation (`120Hz/144Hz` micro-stutter free)
 * - Zero-GC Pre-Allocated Particle, FloatText, GateFlare, FlyingKey, FlyingCoin & TapRipple Pools
 * - 3-Tier Adaptive FPS Quality Guard (`high` / `medium` / `low`)
 * - Title-Screen Progressive Texture Warmup
 * - Dual-End Decoupled IAA (`minigame-iaa`) vs Steam/PC (`steam-premium`) Flows & Keyboard Shortcuts
 */

import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { ParticleSpriteKind } from './BrickOutArtCache';
import { BrickOutAudio } from './BrickOutAudio';
import {
    BOOSTER_CATALOG,
    BoosterKind,
    BRICK_FEEL,
    BRICK_PALETTE,
    BRICK_RULES,
    BrickColor,
    BrickDir,
    DESIGN_H,
    DESIGN_W,
    DIR_TO_SIDE,
    DIR_VECTORS,
    GridCoord,
} from './BrickOutConfig';
import {
    BrickFinishId,
    BrickOutAdManager,
    buyOrEquipBrickFinish,
    buyOrEquipWorkshopTheme,
    claimCodexMilestone,
    claimDailyAllQuestsBonus,
    claimDailyFreeGift,
    claimDailyQuestReward,
    DailyQuestId,
    ensureDailyQuestsFresh,
    getTodayDateKey,
    migrateBrickProfile,
    WorkshopThemeId,
} from './BrickOutMeta';
import { BrickOutModel, CRUSHER_CAPACITY } from './BrickOutModel';
import {
    BrickFloatText,
    BrickHitRegion,
    BrickOutRenderer,
    BrickOverlayModal,
    BrickParticle,
    BrickRenderContext,
    BrickUiJuice,
    ComboStampVfx,
    FlyingCoinVfx,
    FlyingKeyVfx,
    GateFlareVfx,
    LaserWakeVfx,
    ShredCubeVfx,
    WakeSparkVfx,
    WorkshopTab,
} from './BrickOutRenderer';

type MotionSample = { x: number; y: number; z: number };
interface MotionApi {
    onAccelerometerChange(callback: (v: MotionSample) => void): void;
    offAccelerometerChange(callback: (v: MotionSample) => void): void;
    startAccelerometer(options: { interval: 'game'; fail: () => void }): void;
    stopAccelerometer(): void;
}

const SAVE_KEY = 'wc_brick_out_save_v1';

export class BrickOutGameEntry extends BaseGameEntry {
    private readonly _adapter: IPlatformAdapter;
    private readonly _model = new BrickOutModel();
    private readonly _renderer = new BrickOutRenderer();
    private readonly _audio = new BrickOutAudio();
    private _ads!: BrickOutAdManager;

    private _vp!: VerticalViewport;
    private _lobbySprite!: Laya.Sprite;
    private _canvasSprite!: Laya.Sprite;
    private _vfxAddSprite!: Laya.Sprite;

    // Pre-allocated Zero-GC GPU Particle & VFX Pools (ZERO 2D circle rings!)
    private readonly _particles: BrickParticle[] = [];
    private readonly _floatTexts: BrickFloatText[] = [];
    private readonly _gateFlares: GateFlareVfx[] = [];
    private readonly _pickups = Array.from({length: 8}, () => ({
        x: 0, y: 0, slot: 0, color: 'RED' as BrickColor, matched: false, chain: 0, held: 0, t: 1,
    }));
    private _pickupCursor = 0;
    private _trayCheer = 0;
    private readonly _flyingKeys: FlyingKeyVfx[] = [];
    private readonly _flyingCoins: FlyingCoinVfx[] = [];
    private readonly _shredCubes: ShredCubeVfx[] = [];
    private readonly _laserWakes: LaserWakeVfx[] = [];
    private readonly _wakeSparks: WakeSparkVfx[] = [];
    private readonly _comboStamps: ComboStampVfx[] = [];
    private readonly _hitRegions: BrickHitRegion[] = [];

    private _particleCursor = 0;
    private _floatCursor = 0;
    private _flareCursor = 0;
    private _keyCursor = 0;
    private _coinCursor = 0;
    private _shredCubeCursor = 0;
    private _laserWakeCursor = 0;
    private _wakeSparkCursor = 0;
    private _comboStampCursor = 0;
    private _shredSprayAccum = 0;
    private _comboEmberAccum = 0;

    private readonly _uiJuice: BrickUiJuice = {
        modalAnimT: 1,
        displayCoins: 120,
        coinPopT: 0,
        movesPopT: 0,
        trailFlowPct: 0,
        comboBannerLabel: '',
        comboBannerColor: '#FACC15',
        comboBannerT: 0,
        comboBadgePopT: 0,
        boardRimFlashT: 0,
        boardRimColor: '#FFE054',
        speedLinesT: 0,
        speedLinesColor: '#FFE054',
    };

    private _richVfxEnabled = true;
    private _kickX = 0;
    private _kickY = 0;

    private _activeModal: BrickOverlayModal = 'none';
    private _workshopTab: WorkshopTab = 'themes';
    private _codexPage = 0;
    private _lastOverlayKey = 'none|title';
    private _lastMovesLeft = -1;

    private _time = 0;
    private _simAccum = 0;
    private _shakeMag = 0;
    private _toastText = '';
    private _toastTimer = 0;
    private _victoryRevealSec = 0;
    private _victoryStarsChimed = 0;
    private _pressedId: string | null = null;
    private _safeTop = 0;
    private _safeBottom = 0;

    // 3-Tier Adaptive FPS Quality Guard
    private _qualityTier: 'high' | 'medium' | 'low' = 'high';
    private _qualityManualLocked = false;
    private _fpsSampleFrames = 0;
    private _fpsSampleTime = 0;
    private _fpsLowStreak = 0;
    private _fpsGuardCooldown = 0;

    private _onKeyDown?: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, adapter: IPlatformAdapter) {
        super(root, adapter);
        this._adapter = adapter;
    }

    protected override onInit(): void {
        this._initPools();
        this._loadProfile();
        ensureDailyQuestsFresh(this._model.profile);

        this._audio.setMuted(this._model.profile.muted);
        this._audio.setBgmEnabled(this._model.profile.bgmEnabled);
        this._ads = new BrickOutAdManager(
            this._adapter,
            () => this._audio.setAdPaused(true),
            () => this._audio.setAdPaused(false)
        );

        this._detectSafeArea();
        this._vp = new VerticalViewport(this.root, '#ADD6EB');
        // Outside the 9:16 board clip so the title can fill tall phones.
        this._lobbySprite = new Laya.Sprite();
        this._lobbySprite.mouseEnabled = false;
        this._vp.root.addChild(this._lobbySprite);
        this._canvasSprite = new Laya.Sprite();
        this._canvasSprite.name = 'BrickOutCanvas';
        this._canvasSprite.size(DESIGN_W, DESIGN_H);
        this._vp.content.addChild(this._canvasSprite);

        // Dedicated Crisp Top Particle Layer (normal crisp compositing — ZERO milky additive glow washout!)
        this._vfxAddSprite = new Laya.Sprite();
        this._vfxAddSprite.name = 'BrickOutAdditiveVfx';
        this._vfxAddSprite.size(DESIGN_W, DESIGN_H);
        this._vfxAddSprite.mouseEnabled = false;
        this._vp.content.addChild(this._vfxAddSprite);

        this._renderer.warmup(this._model.profile.equippedTheme);
        if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                this._renderer.invalidateFonts();
            }).catch(() => {});
        }
        this._bindPointerEvents();
        this._bindKeyboardShortcuts();
        this._bindMiniGameAudioLifecycle();

        if (!this._applyUrlQueryBoot()) {
            this._model.startLevel(this._model.profile.currentLevel);
            this._model.phase = 'title';
        }

        this._uiJuice.displayCoins = this._model.profile.coins;
        this._uiJuice.trailFlowPct = this._model.flow;
        this._lastOverlayKey = `${this._activeModal}|${this._model.phase}`;
        this._lastMovesLeft = this._model.movesLeft;
        this._syncShareContext();
    }

    protected override onStart(): void {
        this.loop.register({
            update: (dt: number) => this._onUpdate(dt),
        });
    }

    private readonly motion = (globalThis as {wx?: Partial<MotionApi>}).wx;
    private motionActive = false;
    private motionFailed = false;
    private lastPeak = 0;
    private readonly onMotion = ({x, y, z}: MotionSample) => {
        if (!this.motionActive || this._model.phase !== 'play' || this._pressedId || this._model.hammerArmed) return;
        if (x*x + y*y + z*z < 2.1*2.1) return;
        const now = Date.now();
        const gap = now - this.lastPeak;
        if (gap < 120) return;
        this.lastPeak = now;
        if (gap < 550) {
            this.lastPeak = now + 1200;
            this._handleShuffle();
        }
    };

    private setMotion(active: boolean): void {
        const wx = this.motion;
        if (!wx?.onAccelerometerChange || !wx.offAccelerometerChange || !wx.startAccelerometer ||
            !wx.stopAccelerometer || this.motionFailed || this.motionActive === active) return;
        this.motionActive = active;
        this.lastPeak = 0;
        if (active) {
            wx.onAccelerometerChange(this.onMotion);
            wx.startAccelerometer({interval:'game', fail: () => {
                this.setMotion(false);
                this.motionFailed = true;
            }});
        } else {
            wx.offAccelerometerChange(this.onMotion);
            wx.stopAccelerometer();
        }
    }

    protected override onDispose(): void {
        this.setMotion(false);
        if (this._onKeyDown && typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
        }
        this._vp?.dispose();
    }

    private _onUpdate(rawDt: number): void {
        const frameDt = Math.min(BRICK_FEEL.MAX_DT_SEC, Math.max(0.001, rawDt));
        this._time += frameDt;
        this.setMotion(this._model.mode === 'daily' && this._model.phase === 'play' &&
            !this._model.shuffleUsed && this._model.bricks.length > 1);

        // Progressive 1-task-per-frame GPU texture warmup
        this._renderer.stepWarmup();
        this._stepFpsQualityGuard(frameDt);

        if (this._toastTimer > 0) {
            this._toastTimer = Math.max(0, this._toastTimer - frameDt);
        }

        // Staggered 3-star victory chime reveal
        if (this._model.phase === 'victory') {
            this._victoryRevealSec += frameDt;
            while (
                this._victoryStarsChimed < this._model.lastStars &&
                this._victoryRevealSec >= 0.14 + this._victoryStarsChimed * 0.16
            ) {
                this._audio.playStarPop(this._victoryStarsChimed);
                this._victoryStarsChimed++;
            }
        }

        // 5-Layer Adaptive Woodshop BGM
        const lowMovesDanger =
            this._model.phase === 'play' && (this._model.mode === 'daily' ? this._model.slots.length >= CRUSHER_CAPACITY - 1 : this._model.movesLeft <= 2) && this._model.bricks.length > 1;
        this._audio.stepBgm(
            frameDt,
            this._model.phase === 'play',
            this._model.isFlowActive(),
            lowMovesDanger,
            this._model.combo,
            this._model.getClearProgress()
        );

        // Fixed 60Hz deterministic simulation + domain event consumption
        this._simAccum += frameDt;
        let substeps = 0;
        while (this._simAccum >= BRICK_FEEL.FIXED_DT_SEC && substeps < BRICK_FEEL.MAX_SUBSTEPS) {
            this._simAccum -= BRICK_FEEL.FIXED_DT_SEC;
            this._model.step(BRICK_FEEL.FIXED_DT_SEC);
            this._consumeModelEvents();
            substeps++;
        }
        if (substeps === BRICK_FEEL.MAX_SUBSTEPS && this._simAccum > BRICK_FEEL.FIXED_DT_SEC) {
            this._simAccum = 0;
        }

        const interpAlpha = Math.max(0, Math.min(1, this._simAccum / BRICK_FEEL.FIXED_DT_SEC));
        this._stepContinuousShredderSpray(frameDt);
        this._stepAmbientComboEmbers(frameDt);
        this._stepVfxPools(frameDt);
        this._stepUiJuice(frameDt);

        // Damped directional kinetic recoil kick + micro-shake (pure visual momentum — ZERO phone vibration!)
        const kickDecay = Math.exp(-BRICK_FEEL.BOARD_KICK_DECAY * frameDt);
        this._kickX = Math.abs(this._kickX) > 0.08 ? this._kickX * kickDecay : 0;
        this._kickY = Math.abs(this._kickY) > 0.08 ? this._kickY * kickDecay : 0;

        let jitterX = 0;
        let jitterY = 0;
        if (this._shakeMag > 0.12) {
            this._shakeMag *= Math.exp(-18 * frameDt);
            jitterX = (Math.random() - 0.5) * 2 * this._shakeMag;
            jitterY = (Math.random() - 0.5) * 2 * this._shakeMag;
        } else {
            this._shakeMag = 0;
        }
        this._vp.setShake(this._kickX + jitterX, this._kickY + jitterY);

        // Render complete frame into Main Canvas + Hardware WebGL Additive Particle Layer!
        this._hitRegions.length = 0;
        const title = this._model.phase === 'title';
        this._lobbySprite.visible = title;
        this._vp.content.visible = !title;
        const scale = this._vp.content.scaleX;
        const titleInset = title ? Math.max(0,(Laya.stage.height/scale - DESIGN_H)/2) : 0;
        if (title) {
            this._lobbySprite.scale(scale,scale);
            this._lobbySprite.pos((Laya.stage.width-DESIGN_W*scale)/2,(Laya.stage.height-DESIGN_H*scale)/2);
        }
        const renderCtx: BrickRenderContext = {
            titleInset,
            model: this._model,
            interpAlpha,
            isSteamPremium: this._ads.isSteamPremium,
            qualityTier: this._qualityTier,
            richVfxEnabled: this._richVfxEnabled,
            activeModal: this._activeModal,
            workshopTab: this._workshopTab,
            codexPage: this._codexPage,
            time: this._time,
            safeTop: this._safeTop,
            safeBottom: this._safeBottom,
            pressedId: this._pressedId,
            uiJuice: this._uiJuice,
            toastText: this._toastText,
            toastTimer: this._toastTimer,
            victoryRevealSec: this._victoryRevealSec,
            particles: this._particles,
            floatTexts: this._floatTexts,
            gateFlares: this._gateFlares,
            pickups: this._pickups,
            trayCheer: this._trayCheer,
            flyingKeys: this._flyingKeys,
            flyingCoins: this._flyingCoins,
            shredCubes: this._shredCubes,
            laserWakes: this._laserWakes,
            wakeSparks: this._wakeSparks,
            comboStamps: this._comboStamps,
            registerHit: (id, x, y, w, h, onClick) => {
                this._hitRegions.push({ id, x, y, w, h, onClick });
            },
            onStartCampaign: (headstart) => void this._handleStartCampaign(headstart),
            onStartDaily: () => this._handleStartDaily(),
            onOpenModal: (m) => {
                this._audio.playUiClick(m !== 'none');
                this._activeModal = m;
            },
            onSetWorkshopTab: (tab) => {
                this._audio.playUiClick(true);
                this._workshopTab = tab;
            },
            onSetCodexPage: (pg) => {
                this._audio.playUiClick(true);
                this._codexPage = pg;
            },
            onSelectTheme: (id) => this._handleSelectTheme(id),
            onSelectFinish: (id) => this._handleSelectFinish(id),
            onClaimCodexMilestone: (id) => this._handleClaimMilestone(id),
            onClaimDailyQuest: (id) => this._handleClaimQuest(id),
            onClaimDailyAllBonus: () => this._handleClaimAllQuestsBonus(),
            onClaimDailyGift: () => this._handleClaimDailyGift(),
            onTogglePause: () => this._handleTogglePause(),
            onUndoMove: () => this._handleUndo(),
            onShuffle: () => this._handleShuffle(),
            onUseBooster: (kind) => void this._handleUseBooster(kind),
            onToggleMute: () => {
                this._model.profile.muted = !this._model.profile.muted;
                this._audio.setMuted(this._model.profile.muted);
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onToggleBgm: () => {
                this._model.profile.bgmEnabled = !this._model.profile.bgmEnabled;
                this._audio.setBgmEnabled(this._model.profile.bgmEnabled);
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onToggleHaptics: () => {
                this._richVfxEnabled = !this._richVfxEnabled;
                this._audio.playUiClick(true);
            },
            onCycleQuality: () => {
                this._qualityManualLocked = true;
                this._qualityTier =
                    this._qualityTier === 'high' ? 'medium' : this._qualityTier === 'medium' ? 'low' : 'high';
                this._audio.playUiClick(true);
            },
            onRestartLevel: () => {
                this._audio.playUiClick(true);
                this._clearBoardVfx();
                this._model.startLevel(this._model.levelConfig.levelId, {
                    mode: this._model.mode,
                    dailyDateKey: this._model.dailyDateKey,
                });
            },
            onReturnTitle: () => {
                this._audio.playUiClick(false);
                this._clearBoardVfx();
                this._activeModal = 'none';
                this._model.startLevel(this._model.profile.currentLevel);
                this._model.phase = 'title';
                this._syncShareContext();
                this._saveProfile();
            },
            onNextLevel: () => {
                this._audio.playUiClick(true);
                this._clearBoardVfx();
                if (this._model.mode === 'daily') {
                    this._model.startLevel(this._model.profile.currentLevel);
                    this._model.phase = 'title';
                } else {
                    this._model.startLevel(this._model.levelConfig.levelId + 1);
                }
                this._syncShareContext();
                this._saveProfile();
            },
            onConfirmRevive: () => void this._handleConfirmRevive(),
            onDeclineRevive: () => {
                this._audio.playUiClick(false);
                this._model.declineReviveAndFail();
                this._saveProfile();
            },
            onClaimDoubleCoins: () => void this._handleClaimDoubleCoins(),
        };
        this._renderer.render((title ? this._lobbySprite : this._canvasSprite).graphics, renderCtx);
        this._renderer.renderAdditiveVfx(this._vfxAddSprite.graphics, renderCtx);
    }

    // =========================================================================
    // DOMAIN EVENT DISPATCH -> SYNCHRONIZED AUDIO, VFX, SHAKE & HAPTICS
    // =========================================================================

    private _consumeModelEvents(): void {
        const events = this._model.drainEvents();
        if (events.length === 0) return;

        let milestoneStampedThisTick = false;
        for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            switch (ev.type) {
                case 'brick_press': {
                    this._audio.playBrickPress();
                    const pal = BRICK_PALETTE[ev.color];
                    this._emitTapSparks(ev.cx, ev.cy, pal.cubeLight, 5);
                    break;
                }
                case 'brick_exit': {
                    const pal = BRICK_PALETTE[ev.color];
                    const { dr, dc } = DIR_VECTORS[ev.dir];
                    this._audio.playBrickSlideOut(ev.combo, ev.originCells.length, ev.rapidChain);

                    // Directional kinetic board punch along slide direction (pure momentum — ZERO phone buzz!)
                    const kickAmp = this._richVfxEnabled
                        ? Math.min(7.5, 3.0 + ev.combo * 0.45 + (ev.rapidChain >= 2 ? 1.5 : 0))
                        : 2.0;
                    this._kickX = Math.max(-10, Math.min(10, this._kickX + dc * kickAmp));
                    this._kickY = Math.max(-10, Math.min(10, this._kickY + dr * kickAmp));

                    this._spawnLaserWakeAndStardust(ev.color, ev.dir, ev.originCells, ev.gateIndices);
                    // Multi-Layer GPU Additive Launch Particles (directional streaks + star flares + soft puff — ZERO rings!)
                    this._emitLaunchParticles(ev.color, ev.dir, ev.originCells, ev.cx, ev.cy, ev.combo, ev.rapidChain);

                    // Elastic Combo Fuse Badge Pop + Board Rim Energy Timer
                    this._uiJuice.comboBadgePopT = 1;
                    if (ev.combo >= 2 || ev.rapidChain >= 2) {
                        this._uiJuice.boardRimFlashT = BRICK_FEEL.BOARD_RIM_FLASH_SEC;
                        this._uiJuice.boardRimColor =
                            ev.combo >= 7
                                ? '#E879F9'
                                : ev.combo >= 5
                                  ? '#FF4769'
                                  : ev.combo >= 3 || ev.rapidChain >= 3
                                    ? '#FFD43B'
                                    : pal.gateGlow;
                    }

                    // Keep board crystal-clear like the original videos (ZERO per-tap score sticker clutter blocking bricks!)
                    // Escalate crisp sky-margin flourish only on Timed Rapid-Chain (<0.95s) & Combo Milestones!
                    if (this._richVfxEnabled && ev.rapidChain >= 2) {
                        this._emitCelebrationParticles(ev.cx, ev.cy, '#FFE054', 8 + ev.rapidChain * 2);
                    }
                    if (this._model.mode !== 'daily' && this._richVfxEnabled && ev.rapidChain >= 3) {
                        this._uiJuice.speedLinesT = BRICK_FEEL.SPEED_LINES_SEC;
                        this._uiJuice.speedLinesColor = ev.rapidChain >= 5 ? '#FF6B81' : '#FFE054';
                        if (!milestoneStampedThisTick && ev.combo !== 3 && ev.combo !== 5 && ev.combo !== 7 && ev.combo !== 10) {
                            const stampY = 76;
                            const label = ev.rapidChain >= 5 ? `光速 ×${ev.rapidChain}!` : `极速 ×${ev.rapidChain}!`;
                            this._spawnComboStamp(
                                DESIGN_W * 0.5,
                                stampY,
                                label,
                                '',
                                '#FFFFFF',
                                ev.rapidChain >= 5 ? '#FF758F' : '#FFE054',
                                ev.rapidChain >= 5 ? '#7A0A22' : '#783600',
                                0.96
                            );
                            this._emitCelebrationParticles(DESIGN_W * 0.5 - 94, stampY, ev.rapidChain >= 5 ? '#FF758F' : '#FFE054', 10);
                            this._emitCelebrationParticles(DESIGN_W * 0.5 + 94, stampY, '#FFE054', 10);
                        }
                    }

                    const side = DIR_TO_SIDE[ev.dir];
                    for (let k = 0; k < ev.gateIndices.length; k++) {
                        this._spawnGateFlare(side, ev.gateIndices[k], ev.color);
                    }
                    break;
                }
                case 'shred_stud_tick': {
                    const { dr, dc } = DIR_VECTORS[ev.dir];
                    this._audio.playShredStudCrunch(ev.studIndex, ev.totalStuds, ev.combo);
                    // Crisp directional shredder gate kick + micro-shake (ZERO phone buzz!)
                    const shredKick = this._richVfxEnabled ? Math.min(5.2, 2.4 + ev.combo * 0.3) : 1.5;
                    this._kickX = Math.max(-10, Math.min(10, this._kickX + dc * shredKick));
                    this._kickY = Math.max(-10, Math.min(10, this._kickY + dr * shredKick));
                    this._shakeMag = Math.max(this._shakeMag, this._richVfxEnabled ? 2.8 + Math.min(2.2, ev.combo * 0.25) : 1.5);

                    const side = DIR_TO_SIDE[ev.dir];
                    for (let k = 0; k < ev.gateIndices.length; k++) {
                        this._spawnGateFlare(side, ev.gateIndices[k], ev.color);
                    }
                    // Crisp outward shredder spray: lush multi-size 3D LEGO cubelets + subtle high-combo faceted shards!
                    const cubeCount = 14 + Math.min(10, ev.combo);
                    this._emitShredderCubes(ev.color, ev.dir, ev.gateIndices, cubeCount);
                    if (ev.combo >= 2) {
                        this._emitGateImpactParticles(ev.color, ev.dir, ev.gateIndices, ev.combo, false);
                    }
                    break;
                }
                case 'shred_complete': {
                    const comboBoost = Math.min(12, this._model.combo);
                    this._emitShredderCubes(ev.color, ev.dir, ev.gateIndices, 18 + comboBoost);
                    this._emitGateImpactParticles(ev.color, ev.dir, ev.gateIndices, this._model.combo, true);
                    break;
                }
                case 'brick_slide_stop': {
                    const pal = BRICK_PALETTE[ev.color];
                    this._audio.playSlideStopDock(ev.advanceSteps);
                    this._spawnParticleBurst(ev.cx, ev.cy, 12, pal.particleHex, 180, true);
                    break;
                }
                case 'brick_blocked': {
                    this._audio.playBlockedBump(ev.hitObstacle, ev.hitClosedGate);
                    const { dr, dc } = DIR_VECTORS[ev.dir];
                    this._kickX -= dc * 4.5;
                    this._kickY -= dr * 4.5;
                    this._shakeMag = Math.max(this._shakeMag, 4.5);
                    this._spawnParticleBurst(ev.impactX, ev.impactY, 14, '#FB7185', 220, true);
                    if (!ev.mercyFree) {
                        this._spawnFloatText(ev.impactX, ev.impactY - 14, '-1', '#FECDD3', 22);
                    }
                    break;
                }
                case 'brick_locked_rattle': {
                    this._audio.playLockedRattle(ev.reason);
                    this._spawnParticleBurst(ev.cx, ev.cy, 7, ev.reason === 'ice' ? '#BAE6FD' : '#FFE054', 130, true);
                    break;
                }
                case 'brick_smashed': {
                    const pal = BRICK_PALETTE[ev.color];
                    this._audio.playHammerSmash();
                    this._shakeMag = Math.max(this._shakeMag, 8.5);
                    this._emitCelebrationParticles(ev.cx, ev.cy, pal.particleHex, 34);
                    this._spawnParticleBurst(ev.cx, ev.cy, 16, '#FFFFFF', 320, false);
                    break;
                }
                case 'chokepoint_burst': {
                    this._audio.playChokepointBurst(ev.unlockBurst);
                    this._shakeMag = Math.max(this._shakeMag, 5.5);
                    this._uiJuice.boardRimFlashT = BRICK_FEEL.BOARD_RIM_FLASH_SEC;
                    this._uiJuice.boardRimColor = '#FFE054';
                    if (this._richVfxEnabled) {
                        this._uiJuice.speedLinesT = BRICK_FEEL.SPEED_LINES_SEC;
                        this._uiJuice.speedLinesColor = '#FFE054';
                    }
                    this._emitCelebrationParticles(ev.cx, ev.cy, '#FFE054', 32);
                    this._spawnComboStamp(
                        ev.cx,
                        Math.max(220, ev.cy - 28),
                        '破局!',
                        `+${ev.unlockBurst} 解锁`,
                        '#FFFFFF',
                        '#FFE054',
                        '#783600',
                        0.96
                    );
                    break;
                }
                case 'ice_shatter': {
                    this._audio.playIceShatter();
                    this._emitCelebrationParticles(ev.cx, ev.cy, '#BAE6FD', 20);
                    break;
                }
                case 'key_launch': {
                    this._audio.playKeyUnlock();
                    this._emitTapSparks(ev.fromX, ev.fromY, '#FFE054', 10);
                    this._spawnFlyingKey(ev.fromX, ev.fromY, ev.toX, ev.toY);
                    break;
                }
                case 'flow_activated': {
                    this._audio.playFlowActivated();
                    this._uiJuice.movesPopT = 1;
                    this._uiJuice.boardRimFlashT = BRICK_FEEL.BOARD_RIM_FLASH_SEC * 1.4;
                    this._uiJuice.boardRimColor = '#FFD84D';
                    if (this._richVfxEnabled) {
                        this._uiJuice.speedLinesT = BRICK_FEEL.SPEED_LINES_SEC * 1.3;
                        this._uiJuice.speedLinesColor = '#FFD84D';
                    }
                    const bl = this._model.boardLayout;
                    this._emitCelebrationParticles(DESIGN_W * 0.5, bl.gridTop + bl.gridH * 0.5, '#FFD84D', 42);
                    this._spawnComboStamp(
                        DESIGN_W * 0.5,
                        this._model.mode === 'daily' ? 1000 : 76,
                        '暴走 2×!',
                        ev.bonusMoves > 0 ? `+${ev.bonusMoves} 步` : '',
                        '#FFFFFF',
                        '#FFD84D',
                        '#783600',
                        1.08
                    );
                    if (ev.bonusMoves > 0) this._spawnFloatText(DESIGN_W * 0.5, Math.max(96, this._safeTop + 82), `+${ev.bonusMoves}`, '#FFE054', 28);
                    break;
                }
                case 'combo_tier': {
                    if (this._model.mode === 'daily') break;
                    milestoneStampedThisTick = true;
                    this._audio.playComboMilestone(ev.combo, this._model.rapidChain);
                    this._uiJuice.comboBadgePopT = 1;
                    this._uiJuice.boardRimFlashT = BRICK_FEEL.BOARD_RIM_FLASH_SEC;
                    this._uiJuice.boardRimColor = ev.color;
                    if (this._richVfxEnabled) {
                        this._uiJuice.speedLinesT = BRICK_FEEL.SPEED_LINES_SEC;
                        this._uiJuice.speedLinesColor = ev.color;
                    }
                    const stampY = 76;
                    const strokeC = ev.combo >= 10 ? '#4C1D95' : ev.combo >= 7 ? '#7A0A22' : '#783600';
                    const sub = this._model.rapidChain >= 3 ? `极速连滑!` : '';
                    this._spawnComboStamp(
                        DESIGN_W * 0.5,
                        stampY,
                        ev.label,
                        sub,
                        '#FFFFFF',
                        ev.color,
                        strokeC,
                        ev.combo >= 7 ? 1.12 : 1.0
                    );
                    this._emitCelebrationParticles(DESIGN_W * 0.5 - 92, stampY, ev.color, 14);
                    this._emitCelebrationParticles(DESIGN_W * 0.5 + 92, stampY, '#FFE054', 14);
                    break;
                }
                case 'hint_highlighted': {
                    this._audio.playUiClick(true);
                    this._spawnParticleBurst(ev.cx, ev.cy, 8, '#FACC15', 140, true);
                    break;
                }
                case 'deadlock_detected': {
                    this._audio.playBlockedBump(true, false);
                    this._saveProfile();
                    break;
                }
                case 'pickup': {
                    const flight = this._pickups[this._pickupCursor++ % this._pickups.length];
                    Object.assign(flight, ev, {t: 0});
                    break;
                }
                case 'crusher_full': {
                    this._audio.playLockedRattle('lock');
                    this._saveProfile();
                    break;
                }
                case 'level_out_of_moves': {
                    this._audio.playLockedRattle('lock');
                    this._saveProfile();
                    break;
                }
                case 'level_victory': {
                    this._victoryRevealSec = 0;
                    this._victoryStarsChimed = 0;
                    this._audio.playVictoryFanfare();
                    this._spawnCoinArc(DESIGN_W * 0.5, DESIGN_H * 0.52, 8);
                    this._saveProfile();
                    this._syncShareContext();
                    break;
                }
            }
        }
    }

    // =========================================================================
    // USER ACTIONS & DUAL-END COMMERCIAL FLOWS
    // =========================================================================

    private async _handleStartCampaign(withHeadstart: boolean): Promise<void> {
        this._audio.unlock();
        this._audio.playUiClick(true);
        let buff = false;
        if (withHeadstart && !this._ads.isSteamPremium) {
            const res = await this._ads.requestRewardAd('headstart_flow', this._model.profile);
            if (res === 'rewarded') {
                buff = true;
                this._showToast('◆ 流光先机已激活：+2 步 & 40% 初始流光！');
            } else if (res === 'capped') {
                this._showToast('今日激励次数已达健康上限');
                return;
            } else {
                return;
            }
        }
        this._clearBoardVfx();
        this._activeModal = 'none';
        this._model.startLevel(this._model.profile.currentLevel, { mode: 'campaign', headstartBuff: buff });
        this._saveProfile();
        this._syncShareContext();
    }

    private _handleStartDaily(): void {
        this._audio.unlock();
        this._audio.playUiClick(true);
        this._clearBoardVfx();
        this._activeModal = 'none';
        const today = getTodayDateKey();
        this._model.startLevel(1, { mode: 'daily', dailyDateKey: today });
        this._syncShareContext();
    }

    private _handleTogglePause(): void {
        this._audio.playUiClick(true);
        if (this._model.phase === 'play') {
            this._model.phase = 'paused';
        } else if (this._model.phase === 'paused') {
            this._model.phase = 'play';
        }
    }

    private _handleShuffle(): void {
        const result = this._model.shuffleDaily();
        if (result === 'ok') {
            this._audio.playFlowActivated();
            if (this._richVfxEnabled) this._shakeMag = 9;
            this._showToast('已重排颜色，方向不变');
        } else {
            this._showToast(result === 'undo' ? '先撤回一步，再重排' : '当前无需重排');
        }
    }

    private _handleUndo(): void {
        if (this._model.undoLastMove()) {
            if (this._model.mode === 'daily') this._clearBoardVfx();
            this._audio.playUiClick(true);
            this._showToast('↩ 已撤回上一步');
        }
    }

    private async _handleUseBooster(kind: BoosterKind): Promise<void> {
        const res = this._model.useBooster(kind);
        if (res === 'activated' || res === 'armed') {
            this._audio.playUiClick(true);
            this._saveProfile();
            return;
        }
        if (res === 'disarmed') {
            this._audio.playUiClick(false);
            return;
        }
        if (res === 'no_target') {
            this._showToast('当前盘面暂无适用目标');
            return;
        }
        if (res === 'empty') {
            // Refill via Coins (or Rewarded Ad in minigame-iaa)
            const cost = BRICK_RULES.boosterCoinCost[kind];
            const name = BOOSTER_CATALOG[kind].nameZh;
            if (this._ads.isSteamPremium || this._model.profile.coins >= cost) {
                if (this._model.profile.coins >= cost) {
                    this._model.profile.coins -= cost;
                    this._model.profile.boosters[kind]++;
                    this._saveProfile();
                    this._showToast(`已使用 ${cost} 金币补充 ${name} ×1`);
                    this._model.useBooster(kind);
                    return;
                }
                this._showToast(`金币不足（需 ${cost} 金币）`);
                return;
            }
            const adRes = await this._ads.requestRewardAd('booster_refill', this._model.profile);
            if (adRes === 'rewarded') {
                this._model.profile.boosters[kind]++;
                this._saveProfile();
                this._showToast(`◆ 免费获得 ${name} ×1`);
                this._model.useBooster(kind);
            } else if (adRes === 'capped') {
                this._showToast('今日视频补给已达上限');
            }
        }
    }

    private async _handleConfirmRevive(): Promise<void> {
        if (this._ads.isSteamPremium) {
            if (this._model.profile.coins >= BRICK_RULES.steamContinueCoinCost) {
                this._model.profile.coins -= BRICK_RULES.steamContinueCoinCost;
            }
            this._model.applyClutchRevive();
            this._audio.playFlowActivated();
            this._showToast('✦ 匠心续步生效：+3 步并消融 1 层寒晶！');
            this._saveProfile();
            return;
        }

        const res = await this._ads.requestRewardAd('revive_plus3', this._model.profile);
        if (res === 'rewarded') {
            this._model.applyClutchRevive();
            this._audio.playFlowActivated();
            this._showToast('◆ 救援成功：+3 步并消融 1 层寒晶！');
            this._saveProfile();
        } else if (res === 'capped') {
            this._showToast('今日激励次数已达健康上限');
        }
    }

    private async _handleClaimDoubleCoins(): Promise<void> {
        if (this._ads.isSteamPremium || this._model.doubleCoinsClaimedThisRun) return;
        const res = await this._ads.requestRewardAd('double_coins', this._model.profile);
        if (res === 'rewarded') {
            const extra = this._model.claimDoubleVictoryCoins();
            if (extra > 0) {
                this._audio.playFlowActivated();
                this._spawnCoinArc(DESIGN_W * 0.5, DESIGN_H * 0.62, 10);
                this._showToast(`🪙 赏金翻倍！额外入账 +${extra} 金币`);
                this._saveProfile();
            }
        }
    }

    private _handleSelectTheme(id: WorkshopThemeId): void {
        const res = buyOrEquipWorkshopTheme(this._model.profile, id);
        if (res === 'bought' || res === 'equipped') {
            this._audio.playUiClick(true);
            this._renderer.art.getBackdrop(id);
            this._saveProfile();
            this._showToast(res === 'bought' ? '✨ 新棋匣已解锁并装备！' : '✓ 已切换棋匣主题');
        } else {
            this._audio.playUiClick(false);
            this._showToast('金币不足，继续闯关收集赏金吧');
        }
    }

    private _handleSelectFinish(id: BrickFinishId): void {
        const res = buyOrEquipBrickFinish(this._model.profile, id);
        if (res === 'bought' || res === 'equipped') {
            this._audio.playUiClick(true);
            this._saveProfile();
            this._showToast(res === 'bought' ? '🎨 新彩木釉面已解锁！' : '✓ 已切换彩木涂装');
        } else {
            this._audio.playUiClick(false);
            this._showToast('金币不足，完成每日委托可快速获取');
        }
    }

    private _handleClaimMilestone(id: string): void {
        const coins = claimCodexMilestone(this._model.profile, id);
        if (coins > 0) {
            this._audio.playFlowActivated();
            this._spawnCoinArc(DESIGN_W * 0.5, 360, 8);
            this._showToast(`🏆 图鉴里程碑达成：+${coins} 金币！`);
            this._saveProfile();
        }
    }

    private _handleClaimQuest(id: DailyQuestId): void {
        const coins = claimDailyQuestReward(this._model.profile, id);
        if (coins > 0) {
            this._audio.playFlowActivated();
            this._spawnCoinArc(DESIGN_W * 0.5, 520, 6);
            this._showToast(`📜 委托完成：+${coins} 金币！`);
            this._saveProfile();
        }
    }

    private _handleClaimAllQuestsBonus(): void {
        const coins = claimDailyAllQuestsBonus(this._model.profile);
        if (coins > 0) {
            this._audio.playVictoryFanfare();
            this._spawnCoinArc(DESIGN_W * 0.5, 820, 10);
            this._showToast(`🎉 全勤宝箱开启：+${coins} 金币！`);
            this._saveProfile();
        }
    }

    private _handleClaimDailyGift(): void {
        const coins = claimDailyFreeGift(this._model.profile);
        if (coins > 0) {
            this._audio.playFlowActivated();
            this._spawnCoinArc(540, 720, 7);
            this._showToast(`🎁 每日木匣礼盒：+${coins} 金币！`);
            this._saveProfile();
        }
    }

    // =========================================================================
    // POINTER, KEYBOARD, POOLS & ADAPTIVE FPS QUALITY GUARD
    // =========================================================================

    private _bindPointerEvents(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, () => {
            this._audio.unlock();
            const pt = this._vp.getPointerVirtual();
            this._emitTapSparks(pt.x, pt.y, '#FFF8D6', 4);

            // 1. Check registered UI buttons in reverse painter order (top-most first!)
            for (let i = this._hitRegions.length - 1; i >= 0; i--) {
                const hr = this._hitRegions[i];
                if (pt.x >= hr.x && pt.x <= hr.x + hr.w && pt.y >= hr.y && pt.y <= hr.y + hr.h) {
                    this._pressedId = hr.id;
                    return;
                }
            }

            // 2. Tactile press-down + spring drag-flick on LEGO bricks!
            if (this._activeModal === 'none' && this._model.phase === 'play') {
                this._model.beginBrickPress(pt.x, pt.y);
            }
        });

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, () => {
            const pt = this._vp.getPointerVirtual();
            if (this._activeModal === 'none' && this._model.phase === 'play') {
                this._model.updateBrickDrag(pt.x, pt.y);
                this._model.updateHoverAtVirtualPos(pt.x, pt.y);
            }
        });

        const onRelease = (): void => {
            this._audio.unlock();
            if (this._pressedId) {
                const pid = this._pressedId;
                this._pressedId = null;
                const pt = this._vp.getPointerVirtual();
                for (let i = this._hitRegions.length - 1; i >= 0; i--) {
                    const hr = this._hitRegions[i];
                    if (
                        hr.id === pid &&
                        pt.x >= hr.x - 12 &&
                        pt.x <= hr.x + hr.w + 12 &&
                        pt.y >= hr.y - 12 &&
                        pt.y <= hr.y + hr.h + 12
                    ) {
                        hr.onClick();
                        break;
                    }
                }
                return;
            }
            if (this._activeModal === 'none' && this._model.phase === 'play') {
                this._model.endBrickPress();
            }
        };

        Laya.stage.on(Laya.Event.MOUSE_UP, this, onRelease);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, onRelease);
    }

    /** Bind native WeChat/Douyin touch gesture & foreground/audio-interruption hooks for 100% real-device audio */
    private _bindMiniGameAudioLifecycle(): void {
        const g = globalThis as {
            wx?: {
                onTouchStart?: (cb: () => void) => void;
                onShow?: (cb: () => void) => void;
                onHide?: (cb: () => void) => void;
                onAudioInterruptionBegin?: (cb: () => void) => void;
                onAudioInterruptionEnd?: (cb: () => void) => void;
            };
        };
        const wx = g.wx;
        if (!wx) return;
        try {
            wx.onTouchStart?.(() => this._audio.unlock());
            wx.onShow?.(() => this._audio.resumeForLifecycle());
            wx.onHide?.(() => this._audio.pauseForLifecycle());
            wx.onAudioInterruptionBegin?.(() => this._audio.pauseForLifecycle());
            wx.onAudioInterruptionEnd?.(() => this._audio.resumeForLifecycle());
        } catch {
            // ignore
        }
    }

    private _bindKeyboardShortcuts(): void {
        if (typeof window === 'undefined') return;
        this._onKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key === 'escape' || key === 'p') {
                if (this._activeModal !== 'none') {
                    this._activeModal = 'none';
                } else if (this._model.phase === 'play' || this._model.phase === 'paused') {
                    this._handleTogglePause();
                }
            } else if (key === 'z' && this._model.phase === 'play') {
                this._handleUndo();
            } else if ((key === 'h' || key === '1') && this._model.phase === 'play') {
                void this._handleUseBooster('hint');
            } else if ((key === 'b' || key === '2') && this._model.phase === 'play') {
                void this._handleUseBooster('hammer');
            } else if ((key === 's' || key === '3') && this._model.phase === 'play') {
                void this._handleUseBooster('sweep');
            } else if (key === 'r' && (this._model.phase === 'play' || this._model.phase === 'fail')) {
                this._clearBoardVfx();
                this._model.startLevel(this._model.levelConfig.levelId, {
                    mode: this._model.mode,
                    dailyDateKey: this._model.dailyDateKey,
                });
            } else if (key === ' ' || key === 'enter') {
                if (this._model.phase === 'title' && this._activeModal === 'none') {
                    void this._handleStartCampaign(false);
                } else if (this._model.phase === 'victory') {
                    this._clearBoardVfx();
                    if (this._model.mode === 'daily') {
                        this._model.startLevel(this._model.profile.currentLevel);
                        this._model.phase = 'title';
                    } else {
                        this._model.startLevel(this._model.levelConfig.levelId + 1);
                    }
                    this._syncShareContext();
                }
            }
        };
        window.addEventListener('keydown', this._onKeyDown);
    }

    private _stepUiJuice(dt: number): void {
        const overlayKey = `${this._activeModal}|${this._model.phase}`;
        if (overlayKey !== this._lastOverlayKey) {
            this._lastOverlayKey = overlayKey;
            this._uiJuice.modalAnimT = 0;
        }
        if (this._uiJuice.modalAnimT < 1) {
            this._uiJuice.modalAnimT = Math.min(1, this._uiJuice.modalAnimT + dt / BRICK_FEEL.MODAL_SPRING_SEC);
        }

        // Smooth rolling coin display counter
        const targetCoins = this._model.profile.coins;
        if (Math.abs(this._uiJuice.displayCoins - targetCoins) > 0.4) {
            const prev = Math.round(this._uiJuice.displayCoins);
            this._uiJuice.displayCoins +=
                (targetCoins - this._uiJuice.displayCoins) * Math.min(1, dt * BRICK_FEEL.COIN_ROLL_RATE);
            if (Math.round(this._uiJuice.displayCoins) !== prev) {
                this._uiJuice.coinPopT = 1;
            }
        } else {
            this._uiJuice.displayCoins = targetCoins;
        }

        if (this._uiJuice.coinPopT > 0) this._uiJuice.coinPopT = Math.max(0, this._uiJuice.coinPopT - dt * 4.5);

        if (this._model.movesLeft !== this._lastMovesLeft) {
            this._lastMovesLeft = this._model.movesLeft;
            this._uiJuice.movesPopT = 1;
        }
        if (this._uiJuice.movesPopT > 0) this._uiJuice.movesPopT = Math.max(0, this._uiJuice.movesPopT - dt * 5);

        // Lagged metallic flow trail
        if (this._model.flow >= this._uiJuice.trailFlowPct) {
            this._uiJuice.trailFlowPct = this._model.flow;
        } else {
            this._uiJuice.trailFlowPct = Math.max(this._model.flow, this._uiJuice.trailFlowPct - dt * 42);
        }

        if (this._uiJuice.comboBannerT > 0) {
            this._uiJuice.comboBannerT = Math.max(0, this._uiJuice.comboBannerT - dt);
        }
        if (this._uiJuice.comboBadgePopT > 0) {
            this._uiJuice.comboBadgePopT = Math.max(0, this._uiJuice.comboBadgePopT - dt * 5.2);
        }
        if (this._uiJuice.boardRimFlashT > 0) {
            this._uiJuice.boardRimFlashT = Math.max(0, this._uiJuice.boardRimFlashT - dt);
        }
        if (this._uiJuice.speedLinesT > 0) {
            this._uiJuice.speedLinesT = Math.max(0, this._uiJuice.speedLinesT - dt);
        }
    }

    private _stepFpsQualityGuard(dt: number): void {
        if (this._qualityManualLocked) return;
        if (this._fpsGuardCooldown > 0) {
            this._fpsGuardCooldown -= dt;
        }
        this._fpsSampleFrames++;
        this._fpsSampleTime += dt;
        if (this._fpsSampleTime >= 2.0) {
            const avgFps = this._fpsSampleFrames / this._fpsSampleTime;
            this._fpsSampleFrames = 0;
            this._fpsSampleTime = 0;

            const threshold = this._qualityTier === 'high' ? 45 : 36;
            if (avgFps < threshold) {
                this._fpsLowStreak++;
                if (this._fpsLowStreak >= 2 && this._fpsGuardCooldown <= 0) {
                    this._fpsLowStreak = 0;
                    this._fpsGuardCooldown = 12;
                    if (this._qualityTier === 'high') this._qualityTier = 'medium';
                    else if (this._qualityTier === 'medium') this._qualityTier = 'low';
                }
            } else {
                this._fpsLowStreak = 0;
            }
        }
    }

    private _initPools(): void {
        for (let i = 0; i < BRICK_FEEL.MAX_PARTICLES; i++) {
            this._particles.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 8,
                endScale: 0.25,
                color: '#FFFFFF',
                t: 0,
                dur: 0.4,
                gravity: 280,
                drag: 3.0,
                angle: 0,
                spin: 0,
                phase: 0,
                kind: 'spark',
                additive: true,
            });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_FLOAT_TEXTS; i++) {
            this._floatTexts.push({ active: false, x: 0, y: 0, text: '', color: '#FFF', size: 18, t: 0, dur: 0.7 });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_GATE_FLARES; i++) {
            this._gateFlares.push({ active: false, side: 'top', cellIndex: 0, color: 'RED', t: 0, dur: 0.28 });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_FLYING_KEYS; i++) {
            this._flyingKeys.push({ active: false, sx: 0, sy: 0, tx: 0, ty: 0, t: 0, dur: BRICK_FEEL.KEY_FLIGHT_SEC });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_FLYING_COINS; i++) {
            this._flyingCoins.push({ active: false, sx: 0, sy: 0, cx: 0, cy: 0, tx: 106, ty: 52, delay: 0, t: 0, dur: 0.55 });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_SHRED_CUBES; i++) {
            this._shredCubes.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 8,
                angle: 0,
                spin: 0,
                faceHex: '#FFF',
                darkHex: '#000',
                lightHex: '#FFF',
                t: 0,
                dur: 0.5,
            });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_LASER_WAKES; i++) {
            this._laserWakes.push({
                active: false,
                color: 'RED',
                dir: 0,
                originCells: [],
                gateIndices: [],
                t: 0,
                dur: BRICK_FEEL.LASER_WAKE_SEC,
            });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_WAKE_SPARKS; i++) {
            this._wakeSparks.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 3.5,
                color: '#FFF',
                phase: 0,
                t: 0,
                dur: 0.36,
            });
        }
        for (let i = 0; i < BRICK_FEEL.MAX_COMBO_STAMPS; i++) {
            this._comboStamps.push({
                active: false,
                x: DESIGN_W * 0.5,
                y: 220,
                text: '',
                subText: '',
                fillTop: '#FFFFFF',
                fillBot: '#FFE054',
                strokeHex: '#783600',
                scaleMul: 1,
                t: 0,
                dur: 0.9,
            });
        }
    }

    private _stepVfxPools(dt: number): void {
        this._trayCheer = Math.max(0, this._trayCheer - dt);
        for (const f of this._pickups) {
            if (f.t >= 1) continue;
            f.t += dt / BRICK_FEEL.DAILY_FLIGHT_SEC;
            if (f.t < 1 || this._model.phase !== 'play') continue;
            if (f.matched) {
                this._audio.playTrayMatch(f.chain);
                if (f.chain === this._model.matchChain) this._trayCheer = BRICK_FEEL.DAILY_CHEER_SEC;
                if (this._richVfxEnabled) {
                    this._emitCelebrationParticles(150 + f.slot * 70, 197, BRICK_PALETTE[f.color].faceTop, 14);
                    if (f.chain >= 2) this._emitCelebrationParticles(220 + f.slot * 70, 197, '#FFCF4B', 8);
                }
            } else if (f.held === CRUSHER_CAPACITY - 1 && this._model.slots.length === f.held) {
                this._audio.playTrayWarning();
            }
        }
        for (let i = 0; i < this._particles.length; i++) {
            const p = this._particles[i];
            if (!p.active) continue;
            p.t += dt;
            if (p.t >= p.dur) {
                p.active = false;
                continue;
            }
            const damp = p.drag > 0 ? Math.exp(-p.drag * dt) : 1;
            p.vx *= damp;
            p.vy = p.vy * damp + p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.angle += p.spin * dt;
        }
        for (let i = 0; i < this._floatTexts.length; i++) {
            const f = this._floatTexts[i];
            if (!f.active) continue;
            f.t += dt;
            if (f.t >= f.dur) {
                f.active = false;
                continue;
            }
            f.y -= 48 * dt;
        }
        for (let i = 0; i < this._gateFlares.length; i++) {
            const fl = this._gateFlares[i];
            if (!fl.active) continue;
            fl.t += dt;
            if (fl.t >= fl.dur) fl.active = false;
        }
        for (let i = 0; i < this._flyingKeys.length; i++) {
            const fk = this._flyingKeys[i];
            if (!fk.active) continue;
            fk.t += dt;
            if (fk.t >= fk.dur) {
                fk.active = false;
                this._emitCelebrationParticles(fk.tx, fk.ty, '#FFE054', 14);
            }
        }
        for (let i = 0; i < this._flyingCoins.length; i++) {
            const fc = this._flyingCoins[i];
            if (!fc.active) continue;
            fc.t += dt;
            if (fc.t >= fc.delay + fc.dur) fc.active = false;
        }
        const drag = Math.exp(-3.4 * dt);
        for (let i = 0; i < this._shredCubes.length; i++) {
            const c = this._shredCubes[i];
            if (!c.active) continue;
            c.t += dt;
            if (c.t >= c.dur) {
                c.active = false;
                continue;
            }
            c.vx *= drag;
            c.vy = c.vy * drag + 280 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.angle += c.spin * dt;
        }
        for (let i = 0; i < this._laserWakes.length; i++) {
            const wk = this._laserWakes[i];
            if (!wk.active) continue;
            wk.t += dt;
            if (wk.t >= wk.dur) wk.active = false;
        }
        for (let i = 0; i < this._wakeSparks.length; i++) {
            const sp = this._wakeSparks[i];
            if (!sp.active) continue;
            sp.t += dt;
            if (sp.t >= sp.dur) {
                sp.active = false;
                continue;
            }
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
        }
        for (let i = 0; i < this._comboStamps.length; i++) {
            const st = this._comboStamps[i];
            if (!st.active) continue;
            st.t += dt;
            if (st.t >= st.dur) st.active = false;
        }
    }

    /** Ambient Rising Glowing Particle Embers around Puzzle Board Perimeter during Combo >= 3 or Fever! */
    private _stepAmbientComboEmbers(dt: number): void {
        if (
            this._model.phase !== 'play' ||
            !this._richVfxEnabled ||
            this._qualityTier === 'low' ||
            (!this._model.isFlowActive() && this._model.combo < 3)
        ) {
            this._comboEmberAccum = 0;
            return;
        }
        const interval = this._model.isFlowActive() ? 0.045 : this._model.combo >= 6 ? 0.055 : 0.085;
        this._comboEmberAccum += dt;
        while (this._comboEmberAccum >= interval) {
            this._comboEmberAccum -= interval;
            const bl = this._model.boardLayout;
            const edge = Math.floor(Math.random() * 4);
            let ex = bl.frameLeft;
            let ey = bl.frameTop;
            if (edge === 0) {
                ex = bl.frameLeft + Math.random() * bl.frameW;
                ey = bl.frameTop - 4;
            } else if (edge === 1) {
                ex = bl.frameLeft + bl.frameW + 4;
                ey = bl.frameTop + Math.random() * bl.frameH;
            } else if (edge === 2) {
                ex = bl.frameLeft + Math.random() * bl.frameW;
                ey = bl.frameTop + bl.frameH + 4;
            } else {
                ex = bl.frameLeft - 4;
                ey = bl.frameTop + Math.random() * bl.frameH;
            }
            const col = this._model.isFlowActive()
                ? '#FFD84D'
                : this._model.combo >= 7
                  ? Math.random() < 0.5
                      ? '#E879F9'
                      : '#FFE054'
                  : this._model.combo >= 5
                    ? '#FF6B81'
                    : '#FFE054';
            this._emitParticle({
                x: ex,
                y: ey,
                vx: (Math.random() - 0.5) * 42,
                vy: -(55 + Math.random() * 85),
                size: 7 + Math.random() * 6,
                endScale: 0.15,
                color: col,
                dur: 0.45 + Math.random() * 0.3,
                gravity: -20,
                drag: 1.4,
                spin: (Math.random() - 0.5) * 6,
                kind: Math.random() < 0.65 ? 'spark' : 'shard',
                additive: true,
            });
        }
    }

    private _stepContinuousShredderSpray(dt: number): void {
        if (this._model.exitingBricks.length === 0) {
            this._shredSprayAccum = 0;
            return;
        }
        this._shredSprayAccum += dt;
        while (this._shredSprayAccum >= BRICK_FEEL.SHRED_EMIT_INTERVAL_SEC) {
            this._shredSprayAccum -= BRICK_FEEL.SHRED_EMIT_INTERVAL_SEC;
            for (let i = 0; i < this._model.exitingBricks.length; i++) {
                const eb = this._model.exitingBricks[i];
                if (eb.shredActive) {
                    this._emitShredderCubes(eb.color, eb.dir, eb.shredGateIndices, 6);
                }
            }
        }
    }

    /** 1:1 Original Abundant 3-Tier Multi-Size 3D Plastic LEGO Cubelet Fountain Spraying Outward from Shredder Gate! */
    private _emitShredderCubes(
        color: BrickColor,
        dir: BrickDir,
        gateIndices: readonly number[],
        perLaneCount: number
    ): void {
        if (gateIndices.length === 0) return;
        const pal = BRICK_PALETTE[color];
        const bl = this._model.boardLayout;
        const cs = bl.cellSize;
        const { dr, dc } = DIR_VECTORS[dir];
        const mult = this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.65 : 0.35;
        const count = Math.max(3, Math.round(perLaneCount * mult));
        const baseOutAngle = Math.atan2(dr, dc);

        for (let gIdx = 0; gIdx < gateIndices.length; gIdx++) {
            const lane = gateIndices[gIdx];
            for (let k = 0; k < count; k++) {
                const slot = this._shredCubes[this._shredCubeCursor];
                this._shredCubeCursor = (this._shredCubeCursor + 1) % this._shredCubes.length;

                const jitterAlongSlot = (Math.random() - 0.5) * (cs - 6);
                let sx = 0;
                let sy = 0;
                if (dir === 0) {
                    sx = bl.gridLeft + (lane + 0.5) * cs + jitterAlongSlot;
                    sy = bl.gridTop - 22;
                } else if (dir === 2) {
                    sx = bl.gridLeft + (lane + 0.5) * cs + jitterAlongSlot;
                    sy = bl.gridTop + bl.gridH + 22;
                } else if (dir === 3) {
                    sx = bl.gridLeft - 22;
                    sy = bl.gridTop + (lane + 0.5) * cs + jitterAlongSlot;
                } else {
                    sx = bl.gridLeft + bl.gridW + 22;
                    sy = bl.gridTop + (lane + 0.5) * cs + jitterAlongSlot;
                }

                // 3-tier physical size mix matching exact original videos (micro-crumbs + medium chips + plump 3D cubelets!)
                const tierRoll = Math.random();
                const isMicroCrumb = tierRoll < 0.36;
                const isPlumpCube = tierRoll > 0.74;
                const spread = (Math.random() - 0.5) * (isMicroCrumb ? 1.65 : 1.38);
                const ang = baseOutAngle + spread;
                const speed = isMicroCrumb
                    ? 240 + Math.random() * 320
                    : isPlumpCube
                      ? 145 + Math.random() * 250
                      : 175 + Math.random() * 310;

                slot.active = true;
                slot.x = sx;
                slot.y = sy;
                slot.vx = Math.cos(ang) * speed;
                slot.vy = Math.sin(ang) * speed;
                slot.size = isMicroCrumb
                    ? 3.2 + Math.random() * 2.0
                    : isPlumpCube
                      ? 8.4 + Math.random() * 3.2
                      : 5.4 + Math.random() * 2.8;
                slot.angle = Math.random() * Math.PI * 2;
                slot.spin = (Math.random() - 0.5) * (isMicroCrumb ? 24 : 16);
                slot.faceHex = k % 5 === 0 ? '#FFFFFF' : k % 3 === 0 ? pal.cubeLight : pal.cubeMid;
                slot.darkHex = k % 5 === 0 ? pal.cubeLight : pal.cubeDark;
                slot.lightHex = '#FFFFFF';
                slot.t = 0;
                slot.dur = (isMicroCrumb ? 0.36 : 0.44) + Math.random() * 0.28;
            }
        }
    }

    private _spawnLaserWakeAndStardust(
        color: BrickColor,
        dir: BrickDir,
        originCells: readonly GridCoord[],
        gateIndices: readonly number[]
    ): void {
        const wk = this._laserWakes[this._laserWakeCursor];
        this._laserWakeCursor = (this._laserWakeCursor + 1) % this._laserWakes.length;
        wk.active = true;
        wk.color = color;
        wk.dir = dir;
        wk.originCells = originCells.map((c) => ({ r: c.r, c: c.c }));
        wk.gateIndices = gateIndices.slice();
        wk.t = 0;
        wk.dur = BRICK_FEEL.LASER_WAKE_SEC;

        // 1:1 Original Signature Dense Fine Glittering Stardust Pinpricks lingering across swept corridor!
        const pal = BRICK_PALETTE[color];
        const bl = this._model.boardLayout;
        const cs = bl.cellSize;
        const { dr, dc } = DIR_VECTORS[dir];
        const sparkCount = this._qualityTier === 'low' ? 10 : Math.min(44, 20 + gateIndices.length * 10);

        for (let i = 0; i < sparkCount; i++) {
            const cell = originCells[i % originCells.length];
            const u = Math.random();
            let sx = bl.gridLeft + (cell.c + 0.08 + Math.random() * 0.84) * cs;
            let sy = bl.gridTop + (cell.r + 0.08 + Math.random() * 0.84) * cs;
            if (dir === 0) sy = bl.gridTop + u * (cell.r + 0.65) * cs;
            else if (dir === 2) {
                const startY = bl.gridTop + (cell.r + 0.35) * cs;
                sy = startY + u * (bl.gridTop + bl.gridH - startY);
            } else if (dir === 1) {
                const startX = bl.gridLeft + (cell.c + 0.35) * cs;
                sx = startX + u * (bl.gridLeft + bl.gridW - startX);
            } else {
                sx = bl.gridLeft + u * (cell.c + 0.65) * cs;
            }

            const sp = this._wakeSparks[this._wakeSparkCursor];
            this._wakeSparkCursor = (this._wakeSparkCursor + 1) % this._wakeSparks.length;
            sp.active = true;
            sp.x = sx;
            sp.y = sy;
            sp.vx = dc * (18 + Math.random() * 24) + (Math.random() - 0.5) * 18;
            sp.vy = dr * (18 + Math.random() * 24) + (Math.random() - 0.5) * 18;
            sp.size = i % 4 === 0 ? 2.6 + Math.random() * 1.1 : 1.5 + Math.random() * 0.8;
            sp.color = i % 2 === 0 ? '#FFFFFF' : pal.cubeLight;
            sp.phase = Math.random() * Math.PI * 2;
            sp.t = 0;
            sp.dur = 0.42 + Math.random() * 0.32;
        }
    }

    private _clearBoardVfx(): void {
        this._trayCheer = 0;
        for (const f of this._pickups) f.t = 1;
        for (const p of this._particles) p.active = false;
        for (const f of this._floatTexts) f.active = false;
        for (const fl of this._gateFlares) fl.active = false;
        for (const fk of this._flyingKeys) fk.active = false;
        for (const sc of this._shredCubes) sc.active = false;
        for (const lw of this._laserWakes) lw.active = false;
        for (const ws of this._wakeSparks) ws.active = false;
        for (const st of this._comboStamps) st.active = false;
        this._kickX = 0;
        this._kickY = 0;
        this._uiJuice.boardRimFlashT = 0;
        this._uiJuice.speedLinesT = 0;
    }

    private _getGateLaneCenter(dir: BrickDir, lane: number): { x: number; y: number } {
        const bl = this._model.boardLayout;
        const cs = bl.cellSize;
        if (dir === 0) return { x: bl.gridLeft + (lane + 0.5) * cs, y: bl.gridTop - 16 };
        if (dir === 2) return { x: bl.gridLeft + (lane + 0.5) * cs, y: bl.gridTop + bl.gridH + 16 };
        if (dir === 3) return { x: bl.gridLeft - 16, y: bl.gridTop + (lane + 0.5) * cs };
        return { x: bl.gridLeft + bl.gridW + 16, y: bl.gridTop + (lane + 0.5) * cs };
    }

    private _emitParticle(opts: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        size: number;
        endScale?: number;
        color: string;
        dur: number;
        gravity?: number;
        drag?: number;
        angle?: number;
        spin?: number;
        kind: ParticleSpriteKind;
        additive: boolean;
    }): void {
        const slot = this._particles[this._particleCursor];
        this._particleCursor = (this._particleCursor + 1) % this._particles.length;
        slot.active = true;
        slot.x = opts.x;
        slot.y = opts.y;
        slot.vx = opts.vx;
        slot.vy = opts.vy;
        slot.size = opts.size;
        slot.endScale = opts.endScale ?? 0.2;
        slot.color = opts.color;
        slot.t = 0;
        slot.dur = opts.dur;
        slot.gravity = opts.gravity ?? 260;
        slot.drag = opts.drag ?? 3.2;
        slot.angle = opts.angle ?? Math.random() * Math.PI * 2;
        slot.spin = opts.spin ?? (Math.random() - 0.5) * 10;
        slot.phase = Math.random() * Math.PI * 2;
        slot.kind = opts.kind;
        slot.additive = opts.additive;
    }

    private _emitTapSparks(x: number, y: number, color: string, baseCount: number): void {
        const mult = this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.65 : 0.4;
        const count = Math.max(2, Math.round(baseCount * mult));
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
            const spd = 70 + Math.random() * 110;
            this._emitParticle({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 6 + Math.random() * 4,
                endScale: 0.1,
                color: i % 2 === 0 ? '#FFFFFF' : color,
                dur: 0.22 + Math.random() * 0.12,
                gravity: 0,
                drag: 5.5,
                kind: 'spark',
                additive: true,
            });
        }
    }

    /** Multi-Layer Directional GPU Additive Particle Burst on Brick Launch (ZERO 2D rings!) */
    private _emitLaunchParticles(
        color: BrickColor,
        dir: BrickDir,
        originCells: readonly GridCoord[],
        cx: number,
        cy: number,
        combo: number,
        rapidChain: number
    ): void {
        const pal = BRICK_PALETTE[color];
        const bl = this._model.boardLayout;
        const cs = bl.cellSize;
        const { dr, dc } = DIR_VECTORS[dir];
        const mult = (this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.65 : 0.35) * (this._richVfxEnabled ? 1 : 0.6);

        // 1. Sleek Directional Tapered Speed Needles along slide vector (clean on Lv.1 tap, escalates with Combo!)
        const streakCount = Math.max(3, Math.round((combo >= 2 ? 6 + Math.min(8, combo * 1.5) : 3) * mult));
        const forwardAng = Math.atan2(dr, dc);
        for (let i = 0; i < streakCount; i++) {
            const cell = originCells[i % originCells.length];
            const px = bl.gridLeft + (cell.c + 0.25 + Math.random() * 0.5) * cs;
            const py = bl.gridTop + (cell.r + 0.25 + Math.random() * 0.5) * cs;
            const spread = (Math.random() - 0.5) * 0.36;
            const ang = forwardAng + spread;
            const spd = 340 + Math.random() * 240 + combo * 16;
            this._emitParticle({
                x: px,
                y: py,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 6.5 + Math.random() * 3.5,
                endScale: 0.16,
                color: i % 3 === 0 ? '#FFFFFF' : combo >= 5 ? '#FFE054' : pal.cubeLight,
                dur: 0.18 + Math.random() * 0.12,
                gravity: 20,
                drag: 4.0,
                kind: 'streak',
                additive: true,
            });
        }

        // 2. Upgraded Combo Flourish: Crisp Faceted Diamond Stars & Shards emerge cleanly on Combo >= 2 / Rapid-Chain!
        if (combo >= 2 || rapidChain >= 2) {
            const sparkCount = Math.max(3, Math.round((4 + Math.min(8, combo + rapidChain)) * mult));
            for (let i = 0; i < sparkCount; i++) {
                const cell = originCells[i % originCells.length];
                const px = bl.gridLeft + (cell.c + 0.15 + Math.random() * 0.7) * cs;
                const py = bl.gridTop + (cell.r + 0.15 + Math.random() * 0.7) * cs;
                const isShard = i % 3 === 0;
                this._emitParticle({
                    x: px,
                    y: py,
                    vx: dc * (85 + Math.random() * 130) + (Math.random() - 0.5) * 120,
                    vy: dr * (85 + Math.random() * 130) + (Math.random() - 0.5) * 120 - 30,
                    size: isShard ? 5.5 + Math.random() * 3.8 : 6 + Math.random() * 4,
                    endScale: 0.15,
                    color: i % 3 === 1 ? '#FFFFFF' : rapidChain >= 2 ? '#FFE054' : pal.particleHex,
                    dur: 0.25 + Math.random() * 0.18,
                    gravity: isShard ? 260 : 80,
                    drag: 3.8,
                    kind: isShard ? 'shard' : 'spark',
                    additive: !isShard,
                });
            }
        }
        void cx;
        void cy;
    }

    /** Crisp Directional Speed Needles, Faceted Stars & Glossy Shards blasting out of Shredder Gate Mouth! */
    private _emitGateImpactParticles(
        color: BrickColor,
        dir: BrickDir,
        gateIndices: readonly number[],
        combo: number,
        isFinale: boolean
    ): void {
        if (gateIndices.length === 0) return;
        const pal = BRICK_PALETTE[color];
        const { dr, dc } = DIR_VECTORS[dir];
        const baseOutAng = Math.atan2(dr, dc);
        const mult = (this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.65 : 0.35) * (this._richVfxEnabled ? 1 : 0.6);
        const perLane = Math.max(4, Math.round(((isFinale ? 10 : 6) + Math.min(7, combo)) * mult));

        for (let gIdx = 0; gIdx < gateIndices.length; gIdx++) {
            const gp = this._getGateLaneCenter(dir, gateIndices[gIdx]);

            for (let k = 0; k < perLane; k++) {
                const spread = (Math.random() - 0.5) * 1.45;
                const ang = baseOutAng + spread;
                const spd = (isFinale ? 280 : 200) + Math.random() * 340 + combo * 16;
                const isStreak = k % 3 === 0;
                const isShard = k % 3 === 1;
                this._emitParticle({
                    x: gp.x + (Math.random() - 0.5) * 16,
                    y: gp.y + (Math.random() - 0.5) * 16,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    size: isStreak ? 8 + Math.random() * 4.5 : 6.5 + Math.random() * 4.5,
                    endScale: 0.15,
                    color: k % 4 === 0 ? '#FFFFFF' : combo >= 5 && k % 2 === 0 ? '#FFE054' : pal.cubeLight,
                    dur: (isFinale ? 0.32 : 0.22) + Math.random() * 0.18,
                    gravity: isShard ? 380 : 90,
                    drag: 3.6,
                    kind: isStreak ? 'streak' : isShard ? 'shard' : 'spark',
                    additive: !isShard,
                });
            }
        }
    }

    /** Crisp Multi-Layer Fireworks Celebration Burst (Tapered Blades + Faceted Stars + Glossy Confetti Shards) */
    private _emitCelebrationParticles(x: number, y: number, primaryColor: string, baseCount: number): void {
        const mult = (this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.65 : 0.4) * (this._richVfxEnabled ? 1 : 0.55);
        const count = Math.max(8, Math.round((baseCount + 4) * mult));
        const palette = ['#FFFFFF', primaryColor, '#FFE054', '#5CD0FF', '#FF758F'];

        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
            const spd = 170 + Math.random() * 340;
            const kind: ParticleSpriteKind = i % 3 === 0 ? 'streak' : i % 3 === 1 ? 'spark' : 'shard';
            this._emitParticle({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 65,
                size: kind === 'streak' ? 9 + Math.random() * 4.5 : 7.5 + Math.random() * 5,
                endScale: 0.15,
                color: palette[i % palette.length],
                dur: 0.34 + Math.random() * 0.26,
                gravity: kind === 'shard' ? 380 : 120,
                drag: 3.1,
                kind,
                additive: kind !== 'shard',
            });
        }
    }

    private _spawnComboStamp(
        x: number,
        y: number,
        text: string,
        subText: string,
        fillTop: string,
        fillBot: string,
        strokeHex: string,
        scaleMul = 1.0
    ): void {
        // Retire older overlapping center stamps cleanly so rapid chains stay super crisp!
        for (let i = 0; i < this._comboStamps.length; i++) {
            const existing = this._comboStamps[i];
            if (existing.active && Math.abs(existing.x - x) < 120 && Math.abs(existing.y - y) < 80) {
                existing.active = false;
            }
        }
        const slot = this._comboStamps[this._comboStampCursor];
        this._comboStampCursor = (this._comboStampCursor + 1) % this._comboStamps.length;
        slot.active = true;
        slot.x = Math.max(150, Math.min(DESIGN_W - 150, x));
        slot.y = y;
        slot.text = text;
        slot.subText = subText;
        slot.fillTop = fillTop;
        slot.fillBot = fillBot;
        slot.strokeHex = strokeHex;
        slot.scaleMul = scaleMul;
        slot.t = 0;
        slot.dur = 0.92;
    }

    private _spawnParticleBurst(
        x: number,
        y: number,
        baseCount: number,
        color: string,
        speed: number,
        diamondMix: boolean
    ): void {
        const mult = this._qualityTier === 'high' ? 1 : this._qualityTier === 'medium' ? 0.6 : 0.35;
        const count = Math.max(4, Math.round(baseCount * mult));
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const sp = speed * (0.45 + Math.random() * 0.8);
            const isStreak = diamondMix && i % 3 === 0;
            const kind: ParticleSpriteKind = isStreak ? 'streak' : i % 2 === 0 ? 'spark' : 'shard';
            this._emitParticle({
                x,
                y,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 45,
                size: 7 + Math.random() * 4.5,
                endScale: 0.15,
                color: i % 4 === 0 ? '#FFFFFF' : color,
                dur: 0.28 + Math.random() * 0.22,
                gravity: kind === 'shard' ? 320 : 110,
                drag: 3.2,
                kind,
                additive: kind === 'streak' || kind === 'spark',
            });
        }
    }

    private _spawnFloatText(x: number, y: number, text: string, color: string, size: number): void {
        const slot = this._floatTexts[this._floatCursor];
        this._floatCursor = (this._floatCursor + 1) % this._floatTexts.length;
        slot.active = true;
        slot.x = Math.max(88, Math.min(DESIGN_W - 88, x));
        slot.y = y;
        slot.text = text;
        slot.color = color;
        slot.size = size;
        slot.t = 0;
        slot.dur = 0.76;
    }

    private _spawnGateFlare(side: GateFlareVfx['side'], cellIndex: number, color: BrickColor): void {
        const slot = this._gateFlares[this._flareCursor];
        this._flareCursor = (this._flareCursor + 1) % this._gateFlares.length;
        slot.active = true;
        slot.side = side;
        slot.cellIndex = cellIndex;
        slot.color = color;
        slot.t = 0;
        slot.dur = 0.28;
    }

    private _spawnFlyingKey(sx: number, sy: number, tx: number, ty: number): void {
        const slot = this._flyingKeys[this._keyCursor];
        this._keyCursor = (this._keyCursor + 1) % this._flyingKeys.length;
        slot.active = true;
        slot.sx = sx;
        slot.sy = sy;
        slot.tx = tx;
        slot.ty = ty;
        slot.t = 0;
        slot.dur = BRICK_FEEL.KEY_FLIGHT_SEC;
    }

    private _spawnCoinArc(sx: number, sy: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const slot = this._flyingCoins[this._coinCursor];
            this._coinCursor = (this._coinCursor + 1) % this._flyingCoins.length;
            slot.active = true;
            slot.sx = sx + (Math.random() - 0.5) * 44;
            slot.sy = sy + (Math.random() - 0.5) * 28;
            slot.cx = sx + (i % 2 === 0 ? -90 : 90);
            slot.cy = Math.min(sy, 260);
            slot.tx = 104;
            slot.ty = Math.max(46, this._safeTop + 34);
            slot.delay = i * 0.045;
            slot.t = 0;
            slot.dur = 0.52;
        }
    }

    private _showToast(msg: string): void {
        this._toastText = msg;
        this._toastTimer = 1.9;
    }

    private _detectSafeArea(): void {
        try {
            const g = globalThis as { wx?: { getWindowInfo?: () => { safeArea?: { top?: number; bottom?: number }; screenHeight?: number } } };
            if (g.wx?.getWindowInfo) {
                const info = g.wx.getWindowInfo();
                if (info?.safeArea) {
                    this._safeTop = Math.min(54, Math.max(0, Math.round((info.safeArea.top ?? 0) * 1.4)));
                    const sh = info.screenHeight ?? 0;
                    const sb = info.safeArea.bottom ?? sh;
                    this._safeBottom = Math.min(44, Math.max(0, Math.round((sh - sb) * 1.2)));
                }
            }
        } catch {
            this._safeTop = 0;
            this._safeBottom = 0;
        }
    }

    private _applyUrlQueryBoot(): boolean {
        const wx = (globalThis as {wx?: {getLaunchOptionsSync?: () => {query?: {daily?: string}}}}).wx;
        if (wx?.getLaunchOptionsSync?.().query?.daily === '1') {
            this._model.startLevel(1, {mode:'daily', dailyDateKey:getTodayDateKey()});
            return true;
        }
        if (typeof window === 'undefined' || !window.location?.search) return false;
        const params = new URLSearchParams(window.location.search);
        const lvStr = params.get('level');
        const daily = params.get('daily');
        const modal = params.get('modal');
        const phase = params.get('phase');
        const tab = params.get('tab');
        const themeParam = params.get('theme');
        if (
            themeParam &&
            ['lego_midnight', 'walnut_brass', 'nordic_oak', 'emerald_atelier', 'obsidian_star', 'sakura_hinoki'].includes(
                themeParam
            )
        ) {
            this._model.profile.equippedTheme = themeParam as WorkshopThemeId;
        }
        if (tab === 'finishes') {
            this._workshopTab = 'finishes';
        }

        if (daily === '1') {
            this._model.startLevel(1, { mode: 'daily', dailyDateKey: getTodayDateKey() });
            return true;
        }
        if (lvStr) {
            const lv = Math.max(1, parseInt(lvStr, 10) || 1);
            this._model.startLevel(lv, { mode: 'campaign' });
            if (phase === 'paused') {
                this._model.phase = 'paused';
            } else if (phase === 'revive') {
                this._model.movesLeft = 0;
                this._model.phase = 'revive';
            } else if (phase === 'fail') {
                this._model.bricks = this._model.bricks.slice(0, Math.max(1, Math.floor(this._model.bricks.length * 0.35)));
                this._model.movesLeft = 0;
                this._model.phase = 'fail';
            } else if (phase === 'victory') {
                this._model.score = 1860;
                this._model.maxCombo = 5;
                this._model.movesUsed = 14;
                this._model.profile.winStreak = 6;
                this._model.lastStars = 3;
                this._model.lastBaseCoinsEarned = 42;
                this._model.lastStreakBonusCoins = 10;
                this._model.lastTotalCoinsEarned = 52;
                this._model.phase = 'victory';
                this._victoryRevealSec = 1.0;
                this._victoryStarsChimed = 3;
            }
            return true;
        }
        if (modal === 'workshop' || modal === 'codex' || modal === 'quests') {
            this._model.startLevel(this._model.profile.currentLevel);
            this._model.phase = 'title';
            this._activeModal = modal;
            return true;
        }
        return false;
    }

    private _loadProfile(): void {
        try {
            const raw = this._adapter.getStorage(SAVE_KEY);
            if (raw) {
                this._model.profile = migrateBrickProfile(JSON.parse(raw));
            }
        } catch {
            // Keep clean default profile
        }
    }

    private _saveProfile(): void {
        try {
            this._adapter.setStorage(SAVE_KEY, JSON.stringify(this._model.profile));
        } catch {
            // Ignore quota errors in private browsing
        }
    }

    private _syncShareContext(): void {
        const g = globalThis as { __BRICK_OUT_SHARE_CONTEXT__?: { title: string; query: string } };
        g.__BRICK_OUT_SHARE_CONTEXT__ = this._model.mode === 'daily' ? {
            title: '七个空位，三块同色就能消！来挑战今天的《块块滑出去》',
            query: 'daily=1',
        } : {
            title: `我在《块块滑出去》已闯到第 ${this._model.profile.currentLevel} 关！单指滑出连消超解压！`,
            query: `level=${this._model.profile.currentLevel}`,
        };
    }
}
