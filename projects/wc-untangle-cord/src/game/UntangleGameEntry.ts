/**
 * 《解开耳机线》 (Tangle Master 2.5D Edition) — Main Controller (Business Layer).
 * Connects BaseGameEntry with Verlet Soft-Body UntangleModel, 2.5D UntangleRenderer & ASMR UntangleAudio.
 * Smooth pointer/touch drag-and-drop plug manipulation, magnetic socket snap, cascading auto-clear juice!
 */
import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter, RewardAdPlacement } from '../framework/interfaces/IPlatformAdapter';
import {
    DESIGN_H,
    DESIGN_W,
    getTodayDateKey,
    LAYOUT,
    resolveEffectiveSkin,
    ROPE_COLOR_MAP,
    ROPE_FEEL,
    RopeColorId,
    SKIN_CYCLE_ORDER,
    SkinPreference,
    THEME_PALETTES,
    UNTANGLE_AD_CONFIG,
} from './UntangleConfig';
import { UntangleModel, Vec2 } from './UntangleModel';
import {
    FloatBubbleVfx,
    ParticleVfx,
    RenderContextState,
    SocketRippleVfx,
    UiHitRect,
    UntangleRenderer,
} from './UntangleRenderer';
import { UntangleAudio } from './UntangleAudio';

const SAVE_KEY = 'wc_untangle_rope_v2';

interface LocalSaveData {
    bestLevel: number;
    skinPref?: SkinPreference;
    skin?: string;
    muted: boolean;
    dailyDoneDate?: string | null;
    dailyBestMoves?: number | null;
}

export class UntangleGameEntry extends BaseGameEntry {
    private _model!: UntangleModel;
    private _renderer!: UntangleRenderer;
    private _audio!: UntangleAudio;
    private _stageWrap!: Laya.Sprite;

    private _scale = 1;
    private _offsetX = 0;
    private _offsetY = 0;

    // Pre-allocated zero-GC VFX pools
    private _particles: ParticleVfx[] = [];
    private _floatBubbles: FloatBubbleVfx[] = [];
    private _ripples: SocketRippleVfx[] = [];
    private _hitRects: UiHitRect[] = [];

    private _time = 0;
    /** Fixed 60Hz simulation accumulator (prevents 60Hz vs 120Hz/144Hz Verlet drift!) */
    private _simAccum = 0;
    private _levelPop = 1;
    private _showTitle = true;
    private _titleAlpha = 1;
    private _modalAlpha = 0;
    private _pressId: string | null = null;
    private _crossingsAtDragStart = 0;
    private _lastHapticMs = 0;
    private _lastUncrossAudioMs = 0;
    private _skinPref: SkinPreference = 'auto';
    private _bestLevel = 1;
    private _todayKey: string = getTodayDateKey();
    private _dailyDoneDate: string | null = null;
    private _dailyBestMoves: number | null = null;
    /** Pre-allocated zero-GC scratch arrays for live 6-stem multi-track synth & EQ bars */
    private readonly _stemMask: boolean[] = [false, false, false, false, false, false];
    private readonly _stemColors: Array<RopeColorId | null> = [null, null, null, null, null, null];
    /** Silent DDA counter: consecutive fails on the SAME level (grants +1 grace move on 2nd+ fail, capped +2) */
    private _consecutiveFailsOnLevel = 0;
    private _lastFailedLevel = -1;
    private _adBusy = false;

    private _keyHandler: ((e: KeyboardEvent) => void) | null = null;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this._audio = new UntangleAudio();
        this._loadSave();
        // Resume seamlessly at player's highest unlocked endless level (overridden cleanly by ?showcase=lvX!)
        this._model = new UntangleModel(this._bestLevel);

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

        this._stageWrap = new Laya.Sprite();
        this._stageWrap.name = 'UntangleStage750x1334';
        this.root.addChild(this._stageWrap);
        this._renderer = new UntangleRenderer(this._stageWrap);

        this._applyResponsiveLayout();
        this.events.on('screen:resize', this._onResize);

        // Unified touch/mouse drag events on Laya.stage
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onPointerUp);

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            this._keyHandler = (e: KeyboardEvent) => this._onKeyDown(e);
            window.addEventListener('keydown', this._keyHandler);
        }

        this._applyShowcaseModeIfPresent();
        this._renderFrame();
    }

    protected override onStart(): void {
        this.loop.register(this._onTick);
    }

    protected override onDispose(): void {
        this.loop.unregister(this._onTick);
        this.events.off('screen:resize', this._onResize);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onPointerUp);
        if (this._keyHandler && typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyHandler);
            this._keyHandler = null;
        }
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

            if (this._showTitle) {
                this._titleAlpha = Math.min(1, this._titleAlpha + frameDt * 5);
            } else if (this._titleAlpha > 0) {
                this._titleAlpha = Math.max(0, this._titleAlpha - frameDt * 6);
            }

            if (this._model.status !== 'playing') {
                this._modalAlpha = Math.min(1, this._modalAlpha + frameDt * 4.5);
            } else if (this._modalAlpha > 0) {
                this._modalAlpha = Math.max(0, this._modalAlpha - frameDt * 6);
            }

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

            // Live 6-stem procedural music groove + real-time EQ visualizer envelopes (zero GC!)
            this._model.fillActiveStemMask(this._stemMask, this._stemColors);
            this._audio.stepMusicLoop(frameDt, this._stemMask, !this._showTitle && this._model.status === 'playing');

            // Update pooled particles, socket ripples & floating bubbles (zero GC)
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
        for (const sn of ev.snappedRopes) {
            if (sn.ringBroken) {
                this._audio.playRingBreak();
                this._vibrateThrottled('heavy');
                this._spawnBurst(sn.midX, sn.midY, '#FACC15', 18, true);
            } else {
                this._audio.playRopeTwangClear(sn.combo);
                this._vibrateThrottled(sn.combo >= 2 ? 'medium' : 'light');
            }
            const col = ROPE_COLOR_MAP[sn.color].base;
            this._spawnBurst(sn.midX, sn.midY, col, 14, true);
            const text = sn.ringBroken
                ? `💍 束线环双爆 ×${sn.combo}!`
                : sn.combo >= 2
                  ? `🔥 连环弹走 ×${sn.combo}!`
                  : sn.kind === 'y_earphone'
                    ? '🎧 整副耳机丝滑解开!'
                    : '✨ 丝滑解开!';
            this._spawnBubble(
                sn.midX,
                sn.midY - 24,
                text,
                sn.ringBroken || sn.combo >= 2 ? '#FEF08A' : '#ECFDF5',
                '#0F172A'
            );
        }
        for (const zp of ev.zippedRopes) {
            const col = ROPE_COLOR_MAP[zp.color].highlight;
            this._spawnBurst(zp.midX, zp.midY, col, 10, false);
        }
        if (ev.won) this._onVictory();
        if (ev.outOfMoves) this._onFail();
    }

    private _renderFrame(): void {
        const effectiveSkin = resolveEffectiveSkin(
            this._skinPref,
            this._model.config.tier,
            this._model.isDailyMode
        );
        const dailyDoneToday = this._dailyDoneDate === this._todayKey;
        const ctx: RenderContextState = {
            time: this._time,
            skin: effectiveSkin,
            skinPref: this._skinPref,
            muted: this._audio.muted,
            showTitle: this._showTitle,
            titleAlpha: this._titleAlpha,
            modalAlpha: this._modalAlpha,
            levelPop: this._levelPop,
            bestLevel: this._bestLevel,
            pressId: this._pressId,
            eqLevels: this._audio.eqLevels,
            stemMask: this._stemMask,
            stemColors: this._stemColors,
            dailyDateKey: this._todayKey,
            dailyDoneToday,
            dailyBestMoves: dailyDoneToday ? this._dailyBestMoves : null,
            particles: this._particles,
            floatBubbles: this._floatBubbles,
            ripples: this._ripples,
            hitRects: this._hitRects,
        };
        this._renderer.render(this._model, ctx);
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
        this._audio.unlock();
        const pt = this._stageToDesign(Laya.stage.mouseX, Laya.stage.mouseY);
        const hit = this._hitTestUi(pt);
        if (hit) {
            this._pressId = hit.id;
            return;
        }
        this._pressId = null;

        if (this._showTitle || this._model.status !== 'playing') return;

        this._crossingsAtDragStart = this._model.crossings.length;
        const pick = this._model.beginDrag(pt.x, pt.y);
        if (pick.kind === 'picked') {
            this._audio.playPlugPick();
            this._vibrateThrottled('light');
        } else if (pick.kind === 'pinned') {
            this._audio.playPinnedClink();
            this._vibrateThrottled('light');
            this._spawnBubble(pick.x, Math.max(280, pick.y - 44), '🔩 金属铆钉固定端，请拖另一头', '#E2E8F0', '#1E293B');
        } else if (pick.kind === 'snipped') {
            this._audio.playSnip();
            this._vibrateThrottled('heavy');
            this._spawnBurst(pick.midX, pick.midY, ROPE_COLOR_MAP[pick.color].base, 18, true);
            this._spawnBubble(pick.midX, pick.midY - 24, '✂ 咔嚓剪断!', '#FEF08A', '#0F172A');
        }
    }

    private _onPointerMove(): void {
        if (!this._model.drag) return;
        const pt = this._stageToDesign(Laya.stage.mouseX, Laya.stage.mouseY);
        const upd = this._model.updateDrag(pt.x, pt.y);
        if (upd.hoverChanged && upd.hoverSocket !== null) {
            this._audio.playSocketHover(upd.hoverClearCount);
            if (upd.hoverClearCount >= 1) this._vibrateThrottled('light');
        }
        if (upd.crossingDelta < 0) {
            const now = Date.now();
            if (now - this._lastUncrossAudioMs >= ROPE_FEEL.UNCROSS_AUDIO_THROTTLE_MS) {
                this._lastUncrossAudioMs = now;
                this._audio.playCrossingPop();
            }
        }
        if (upd.newlyOverstretched) {
            this._audio.playStretchLimit();
            this._vibrateThrottled('light');
        }
    }

    private _onPointerUp(): void {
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
        const res = this._model.endDrag();
        if (res.kind === 'moved') {
            const improved = res.crossingsAfter < this._crossingsAtDragStart;
            const dst = this._model.getSocketPos(res.toSocket);
            if (res.jackPoweredNow) {
                this._audio.playJackPowered();
                this._vibrateThrottled('medium');
                this._spawnRipple(dst.x, dst.y, '#FACC15');
                this._spawnBurst(dst.x, dst.y, '#FACC15', 14, true);
                this._spawnBubble(dst.x, Math.max(280, dst.y - 44), '⚡ 同色音频孔已通电!', '#FEF08A', '#0F172A');
            } else {
                this._audio.playPlugSnap(improved);
                this._vibrateThrottled('light');
                this._spawnRipple(dst.x, dst.y, improved ? '#10B981' : '#94A3B8');
                this._spawnBurst(dst.x, dst.y, improved ? '#10B981' : '#94A3B8', improved ? 10 : 6, false);
            }
        } else if (res.kind === 'returned') {
            const src = this._model.getSocketPos(res.socketId);
            this._spawnRipple(src.x, src.y, res.overstretched ? '#EF4444' : '#94A3B8');
            if (res.overstretched) {
                this._audio.playStretchLimit();
                this._spawnBubble(src.x, Math.max(280, src.y - 44), '🔌 短线拉到极限！借中间孔接力', '#FEE2E2', '#991B1B');
            } else {
                this._audio.playPlugSnap(false);
            }
        }
    }

    private _onKeyDown(e: KeyboardEvent): void {
        this._audio.unlock();
        if (e.code === 'Space' || e.code === 'Enter') {
            if (this._showTitle) this._handleUiAction('btn_start');
            else if (this._model.status === 'won') this._handleUiAction('btn_next');
            else if (this._model.status === 'failed') this._handleUiAction('btn_retry');
        } else if (e.code === 'KeyR') {
            if (this._model.isDailyMode) this._startDailyKnot();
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
    // UI Actions & Helpers
    // ========================================================================

    private _handleUiAction(id: string): void {
        if (id === 'btn_start') {
            this._showTitle = false;
            this._audio.playUiClick(1.1);
            return;
        }
        if (id === 'btn_daily') {
            this._showTitle = false;
            this._titleAlpha = 0;
            this._audio.playUiClick(1.2);
            this._startDailyKnot();
            return;
        }
        if (id === 'btn_exit_daily') {
            this._audio.playUiClick(1.05);
            this._restartLevel(Math.max(1, this._bestLevel));
            return;
        }
        if (id === 'btn_rotate_dial' || id === 'btn_rotate_dial_corner') {
            const res = this._model.rotateInnerDial(1);
            if (res.kind === 'rotated') {
                this._audio.playDialClick();
                this._vibrateThrottled('medium');
                this._spawnRipple(LAYOUT.boardCenterX, LAYOUT.boardCenterY, '#F59E0B');
                this._spawnBurst(LAYOUT.boardCenterX, LAYOUT.boardCenterY, '#FACC15', 12, true);
                this._spawnBubble(
                    LAYOUT.boardCenterX,
                    LAYOUT.boardCenterY - 86,
                    '🔄 内盘顺时针旋转 +1 格!',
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
            const curIdx = SKIN_CYCLE_ORDER.indexOf(this._skinPref);
            this._skinPref = SKIN_CYCLE_ORDER[(curIdx + 1) % SKIN_CYCLE_ORDER.length];
            this._saveState();
            this._audio.playUiClick(1.15);
            const label =
                this._skinPref === 'auto'
                    ? '场景：自动（随大阶切换实景）'
                    : `场景：${THEME_PALETTES[this._skinPref].nameZh}`;
            this._spawnBubble(375, 290, label, '#FFFFFF', '#0F172A');
            return;
        }
        if (id === 'btn_quick_restart') {
            this._audio.playUiClick(0.95);
            if (this._model.isDailyMode) this._startDailyKnot();
            else this._restartLevel(this._model.config.level);
            return;
        }
        if (id === 'btn_mute') {
            this._audio.setMuted(!this._audio.muted);
            this._saveState();
            if (!this._audio.muted) this._audio.playUiClick(1.0);
            return;
        }
        if (id === 'btn_undo') {
            if (this._model.useUndo()) {
                this._audio.playUndoWhoosh();
                this._vibrateThrottled('light');
                this._spawnBubble(375, 1085, '↩ 已退回上一步', '#ECFDF5', '#047857');
            }
            return;
        }
        if (id === 'btn_hint') {
            if (this._model.helpersRemaining.hint <= 0 && !this._model.activeHint) return;
            this._requestRewardHelper('run_double', () => {
                const h = this._model.useHint();
                if (h) {
                    this._audio.playUiClick(1.25);
                    this._vibrateThrottled('light');
                    const tip =
                        h.kind === 'rotate_dial'
                            ? '💡 点击中央 DJ 旋钮顺时针转动内盘!'
                            : '💡 跟着绿色箭头拖动插头!';
                    this._spawnBubble(375, 290, tip, '#DBEAFE', '#1D4ED8');
                }
            });
            return;
        }
        if (id === 'btn_snip') {
            if (this._model.snipMode) {
                this._model.toggleSnipMode();
                this._audio.playUiClick(0.9);
                return;
            }
            if (this._model.helpersRemaining.snip <= 0) return;
            this._requestRewardHelper('overdrive_trial', () => {
                if (this._model.toggleSnipMode()) {
                    this._audio.playUiClick(1.2);
                    this._vibrateThrottled('light');
                }
            });
            return;
        }
        if (id === 'btn_next') {
            this._audio.playUiClick(1.2);
            this._restartLevel(this._model.config.level + 1);
            return;
        }
        if (id === 'btn_retry') {
            this._audio.playUiClick(0.95);
            if (this._model.isDailyMode) this._startDailyKnot();
            else this._restartLevel(this._model.config.level);
            return;
        }
        if (id === 'btn_revive') {
            if (!this._model.canRevive()) return;
            this._requestRewardHelper('boss_continue', () => {
                if (this._model.useRevive()) {
                    this._modalAlpha = 0;
                    this._audio.playVictory();
                    this._vibrateThrottled('medium');
                    this._spawnBubble(375, 420, '✨ 已补充 +5 步！继续解开吧！', '#FEF08A', '#0F172A');
                }
            });
        }
    }

    private _requestRewardHelper(placement: RewardAdPlacement, onGranted: () => void): void {
        if (!UNTANGLE_AD_CONFIG.enabled) {
            onGranted();
            return;
        }
        if (this._adBusy) return;
        this._adBusy = true;
        this.platform
            .requestRewardAd(placement)
            .then((ok: boolean) => {
                this._adBusy = false;
                if (ok) onGranted();
            })
            .catch(() => {
                this._adBusy = false;
            });
    }

    private _restartLevel(level: number): void {
        const ddaBonus =
            level === this._lastFailedLevel && this._consecutiveFailsOnLevel >= ROPE_FEEL.DDA_FAIL_THRESHOLD
                ? Math.min(ROPE_FEEL.DDA_MAX_BONUS_MOVES, this._consecutiveFailsOnLevel - ROPE_FEEL.DDA_FAIL_THRESHOLD + 1)
                : 0;
        if (level !== this._lastFailedLevel) {
            this._consecutiveFailsOnLevel = 0;
            this._lastFailedLevel = -1;
        }
        this._model.loadLevel(level, undefined, ddaBonus);
        this._modalAlpha = 0;
        this._levelPop = 0;
        this._simAccum = 0;
        for (const p of this._particles) p.active = false;
        for (const b of this._floatBubbles) b.active = false;
        for (const r of this._ripples) r.active = false;
    }

    private _startDailyKnot(dateKey?: string): void {
        const key = dateKey ?? getTodayDateKey();
        this._todayKey = key;
        this._model.loadDailyKnot(key, 0);
        this._modalAlpha = 0;
        this._levelPop = 0;
        this._simAccum = 0;
        for (const p of this._particles) p.active = false;
        for (const b of this._floatBubbles) b.active = false;
        for (const r of this._ripples) r.active = false;
    }

    private _onVictory(): void {
        this._consecutiveFailsOnLevel = 0;
        this._lastFailedLevel = -1;
        if (this._model.isDailyMode) {
            const key = this._model.dailyDateKey ?? this._todayKey;
            if (this._dailyDoneDate !== key || this._dailyBestMoves === null || this._model.movesUsed < this._dailyBestMoves) {
                this._dailyDoneDate = key;
                this._dailyBestMoves = this._model.movesUsed;
            }
            this._saveState();
        } else if (this._model.config.level + 1 > this._bestLevel) {
            this._bestLevel = this._model.config.level + 1;
            this._saveState();
        }
        this._audio.playVictory();
        this._vibrateThrottled('heavy');
        this._spawnBurst(375, 420, '#FACC15', 24, true);
        this._spawnBurst(210, 480, '#10B981', 16, true);
        this._spawnBurst(540, 480, '#F43F5E', 16, true);
    }

    private _onFail(): void {
        const lv = this._model.config.level;
        if (this._lastFailedLevel === lv) {
            this._consecutiveFailsOnLevel++;
        } else {
            this._lastFailedLevel = lv;
            this._consecutiveFailsOnLevel = 1;
        }
        this._audio.playFail();
        this._vibrateThrottled('heavy');
    }

    // ========================================================================
    // Pooled VFX & Haptics
    // ========================================================================

    private _vibrateThrottled(style: 'light' | 'medium' | 'heavy'): void {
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

    private _spawnBubble(x: number, y: number, text: string, bg: string, fg: string): void {
        let slot = this._floatBubbles.find((b) => !b.active);
        if (!slot) slot = this._floatBubbles[0];
        slot.active = true;
        slot.x = Math.max(150, Math.min(DESIGN_W - 150, x));
        slot.y = y;
        slot.text = text;
        slot.bg = bg;
        slot.fg = fg;
        slot.t = 0;
        slot.dur = 0.95;
    }

    // ========================================================================
    // Local Persistence & QA Showcase Hooks
    // ========================================================================

    private _loadSave(): void {
        try {
            const raw = this.platform.getStorage(SAVE_KEY);
            if (!raw) return;
            const data = JSON.parse(raw) as Partial<LocalSaveData>;
            if (typeof data.bestLevel === 'number' && data.bestLevel >= 1) this._bestLevel = data.bestLevel;
            if (data.skinPref && SKIN_CYCLE_ORDER.includes(data.skinPref)) {
                this._skinPref = data.skinPref;
            } else if (data.skin === 'toy' || data.skin === 'wood') {
                this._skinPref = data.skin;
            }
            if (typeof data.muted === 'boolean') this._audio.setMuted(data.muted);
            if (typeof data.dailyDoneDate === 'string') this._dailyDoneDate = data.dailyDoneDate;
            if (typeof data.dailyBestMoves === 'number' && data.dailyBestMoves >= 1) {
                this._dailyBestMoves = data.dailyBestMoves;
            }
        } catch {
            // Ignore malformed save
        }
    }

    private _saveState(): void {
        try {
            const payload: LocalSaveData = {
                bestLevel: this._bestLevel,
                skinPref: this._skinPref,
                muted: this._audio.muted,
                dailyDoneDate: this._dailyDoneDate,
                dailyBestMoves: this._dailyBestMoves,
            };
            this.platform.setStorage(SAVE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore storage quota errors
        }
    }

    private _applyShowcaseModeIfPresent(): void {
        if (typeof window === 'undefined' || !window.location) return;
        const mode = new URLSearchParams(window.location.search).get('showcase');
        if (!mode) return;

        if (mode === 'title') {
            this._model.loadLevel(1);
            this._showTitle = true;
            this._titleAlpha = 1;
            return;
        }
        this._showTitle = false;
        this._titleAlpha = 0;

        if (mode.startsWith('lv')) {
            const parsed = parseInt(mode.slice(2), 10);
            this._model.loadLevel(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1);
        } else if (mode === 'rotary') {
            this._skinPref = 'toy';
            this._model.loadLevel(7);
        } else if (mode === 'rotary_after') {
            this._skinPref = 'toy';
            this._model.loadLevel(7);
            this._model.rotateInnerDial(1);
            for (let k = 0; k < 48; k++) this._model.stepPhysics(1 / 60);
        } else if (mode === 'denim') {
            this._skinPref = 'denim';
            this._model.loadLevel(10);
        } else if (mode === 'wood') {
            this._skinPref = 'wood';
            this._model.loadLevel(15);
        } else if (mode === 'powerstrip') {
            this._skinPref = 'powerstrip';
            this._model.loadLevel(20);
        } else if (mode === 'djdeck') {
            this._skinPref = 'djdeck';
            this._model.loadLevel(26);
        } else if (mode === 'daily') {
            this._skinPref = 'auto';
            this._startDailyKnot('20261210');
        } else if (mode === 'daily_win') {
            this._skinPref = 'auto';
            this._startDailyKnot('20261210');
            for (let step = 0; step < 14 && this._model.status === 'playing'; step++) {
                const mv = this._model.computeBestHintMove();
                if (!mv) break;
                if (mv.kind === 'rotate_dial') this._model.rotateInnerDial(mv.dir);
                else this._model.movePlugToSocket(mv.ropeId, mv.end, mv.toSocket);
                for (let f = 0; f < 90 && this._model.status === 'playing'; f++) this._model.stepPhysics(1 / 60);
            }
            this._dailyDoneDate = '20261210';
            this._dailyBestMoves = this._model.movesUsed;
            this._modalAlpha = 1;
        } else if (mode === 'win') {
            this._model.loadLevel(1);
            this._model.movePlugToSocket(3, 'B', 4);
            for (let k = 0; k < 80; k++) this._model.stepPhysics(1 / 60);
            this._modalAlpha = 1;
        } else if (mode === 'fail') {
            this._model.loadLevel(2);
            this._model.movesUsed = this._model.moveBudget;
            this._model.status = 'failed';
            this._modalAlpha = 1;
        }
    }
}
