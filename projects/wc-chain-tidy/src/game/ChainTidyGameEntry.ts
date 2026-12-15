/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial v2.0 Main Game Entry Controller.
 * Connects ChainTidyModel v2.0, ChainTidyRenderer (Studio AI Art), ChainTidyAudio (ASMR + Lo-Fi BGM),
 * ChainTidyAdManager (Ethical IAA), Cozy Room Decor, Clutter Codex, Daily Challenge & Pointer Capture.
 */

import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { ChainTidyAudio } from './ChainTidyAudio';
import { CATEGORY_MAP, DESIGN_H, DESIGN_W, LAYOUT, PROP_CATALOG, PropKind, TIDY_RULES, TidyCategory } from './ChainTidyConfig';
import {
    buyOrEquipCompanion,
    buyOrEquipTheme,
    ChainTidyAdManager,
    claimCodexMilestone,
    claimDailyAllQuestBonus,
    claimDailyFreeGift,
    claimDailyQuest,
    createDefaultProfileV2,
    DeskCompanionId,
    DeskThemeId,
    ensureDailyQuests,
    equipPropToLoadout,
    migrateProfileV2,
    TidyAdPlacement,
} from './ChainTidyMeta';
import { ChainTidyModel } from './ChainTidyModel';
import {
    BoxSealVfx,
    ChainTidyRenderer,
    ComboBannerVfx,
    FlyingCoinVfx,
    MagnetArcVfx,
    RoomShopTab,
    TapBurstVfx,
    TapeRipVfx,
    TidyFloatText,
    TidyHitRect,
    TidyOverlayModal,
    TidyParticle,
    TidyUiJuice,
} from './ChainTidyRenderer';

const SAVE_KEY = 'wc_chain_tidy_save_v2';
const LEGACY_SAVE_KEY = 'wc_chain_tidy_save_v1';
const FIXED_DT = 1 / 60;

export class ChainTidyGameEntry extends BaseGameEntry {
    private readonly _platform: IPlatformAdapter;
    private readonly _model = new ChainTidyModel();
    private readonly _renderer = new ChainTidyRenderer();
    private readonly _audio = new ChainTidyAudio();
    private _ads!: ChainTidyAdManager;

    private _vp!: VerticalViewport;
    private _canvasSprite!: Laya.Sprite;

    // Zero-GC VFX Pools
    private readonly _particles: TidyParticle[] = [];
    private readonly _floatTexts: TidyFloatText[] = [];
    private readonly _magnetArcs: MagnetArcVfx[] = [];
    private readonly _tapeRips: TapeRipVfx[] = [];
    private readonly _tapBursts: TapBurstVfx[] = [];
    private readonly _flyingCoins: FlyingCoinVfx[] = [];
    private readonly _boxSeals: BoxSealVfx[] = [];
    private readonly _hitRects: TidyHitRect[] = [];
    private readonly _comboBanner: ComboBannerVfx = { active: false, label: '', color: '#FACC15', combo: 0, t: 0, dur: 1.05 };
    private readonly _uiJuice: TidyUiJuice = {
        modalAnimT: 1,
        displayCoins: 0,
        coinPopAnim: 0,
        remPopAnim: 0,
        displayFever: 0,
        feverFlashAnim: 0,
        comboPopAnim: 0,
    };
    private _lastOverlayKey = 'none|title';
    private _lastRemCount = -1;
    private _lastCombo = 0;
    private _lastFever = 0;

    private _activeModal: TidyOverlayModal = 'none';
    private _roomTab: RoomShopTab = 'themes';
    private _roomPage = 0;
    private _codexPage = 0;
    private _selectedLoadoutSlot: 0 | 1 | 2 = 2;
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
    private _hasUserGesture = false;
    private _feverPopupAccumScore = 0;
    private _feverPopupAccumCount = 0;
    private _feverPopupFlushTimer = 0;
    private _feverPopupLastX = DESIGN_W * 0.5;
    private _feverPopupLastY = 580;

    private _onWindowRelease?: () => void;
    private _onKeyDown?: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
        this._platform = platform;
    }

    protected override onInit(): void {
        this._initPools();
        this._loadSave();
        this._audio.setMuted(this._model.profile.muted);
        this._audio.setBgmEnabled(this._model.profile.bgmEnabled);
        this._ads = new ChainTidyAdManager(
            this._platform,
            () => this._audio.setAdPaused(true),
            () => this._audio.setAdPaused(false)
        );
        this._detectSafeArea();

        this._vp = new VerticalViewport(this.root, '#F6E6CF');
        this._canvasSprite = new Laya.Sprite();
        this._canvasSprite.name = 'ChainTidyCanvas';
        this._canvasSprite.size(DESIGN_W, DESIGN_H);
        this._vp.content.addChild(this._canvasSprite);

        this._renderer.preloadAssets();
        this._bindPointerInput();
        this._bindKeyboard();

        if (!this._applyShowcaseQuery()) {
            this._model.startLevel(this._model.profile.currentLevel);
            this._model.phase = 'title';
        }
        this._uiJuice.displayCoins = this._model.profile.coins;
        this._uiJuice.displayFever = this._model.fever;
        this._lastOverlayKey = `${this._activeModal}|${this._model.phase}`;
        this._lastRemCount = this._model.getRemainingCount();
        this._lastCombo = this._model.combo;
        this._lastFever = this._model.fever;
    }

    protected override onStart(): void {
        this.loop.register({
            update: (dt: number) => this._onUpdate(dt),
        });
    }

    private _onUpdate(dt: number): void {
        const frameDt = Math.min(0.05, Math.max(0.001, dt));
        this._time += frameDt;
        if (this._toastTimer > 0) this._toastTimer = Math.max(0, this._toastTimer - frameDt);
        if (this._model.phase === 'victory') {
            this._victoryRevealSec += frameDt;
            while (
                this._victoryStarsChimed < this._model.lastStars &&
                this._victoryRevealSec >= 0.14 + this._victoryStarsChimed * 0.18
            ) {
                this._audio.playStarPop(this._victoryStarsChimed);
                this._vibrate('light');
                this._victoryStarsChimed++;
            }
        }

        // 5-Layer Rhythmic Escalating Cozy Studio BGM (tempo ramps smoothly with clearProgress & combo; percussion, kick, sparkle & lub-dub heartbeat layers!)
        const inDanger =
            this._model.phase === 'play' &&
            (this._model.isHoldBarDanger() || this._model.timeLeftSec <= TIDY_RULES.urgentThresholdSec);
        this._audio.stepBgm(
            frameDt,
            this._model.phase === 'play',
            this._model.isFeverActive(),
            inDanger,
            this._model.combo,
            this._model.getClearProgress()
        );

        // Fixed 60Hz deterministic simulation
        this._simAccum += frameDt;
        let steps = 0;
        while (this._simAccum >= FIXED_DT && steps < 4) {
            this._simAccum -= FIXED_DT;
            this._model.step(FIXED_DT);
            this._processModelEvents();
            steps++;
        }

        // Coalesced Golden Flow 2x score popup flusher (zero overlapping "+150" clumps!)
        if (this._feverPopupFlushTimer > 0) {
            this._feverPopupFlushTimer -= frameDt;
            if (this._feverPopupFlushTimer <= 0 && this._feverPopupAccumCount > 0) {
                const lbl =
                    this._feverPopupAccumCount >= 2
                        ? `黄金 +${this._feverPopupAccumScore} ×${this._feverPopupAccumCount}`
                        : `+${this._feverPopupAccumScore} 2×`;
                this._spawnFloat(
                    this._feverPopupLastX,
                    this._feverPopupLastY - 26,
                    lbl,
                    this._feverPopupAccumCount >= 3 ? '#FEF08A' : '#FFFFFF',
                    '#2B1B12',
                    this._feverPopupAccumCount >= 3 ? 27 : 22
                );
                this._feverPopupAccumScore = 0;
                this._feverPopupAccumCount = 0;
            }
        }

        this._updateVfx(frameDt);
        this._updateUiJuice(frameDt);
        if (this._shakeMag > 0.1) {
            this._shakeMag *= Math.exp(-16 * frameDt);
            this._vp.setShake(
                (Math.random() - 0.5) * 2 * this._shakeMag,
                (Math.random() - 0.5) * 2 * this._shakeMag
            );
        } else {
            this._shakeMag = 0;
            this._vp.setShake(0, 0);
        }

        this._hitRects.length = 0;
        this._renderer.render(this._canvasSprite.graphics, {
            model: this._model,
            activeModal: this._activeModal,
            roomTab: this._roomTab,
            roomPage: this._roomPage,
            codexPage: this._codexPage,
            selectedLoadoutSlot: this._selectedLoadoutSlot,
            time: this._time,
            safeTop: this._safeTop,
            safeBottom: this._safeBottom,
            particles: this._particles,
            floatTexts: this._floatTexts,
            magnetArcs: this._magnetArcs,
            tapeRips: this._tapeRips,
            tapBursts: this._tapBursts,
            flyingCoins: this._flyingCoins,
            boxSeals: this._boxSeals,
            uiJuice: this._uiJuice,
            comboBanner: this._comboBanner,
            toastText: this._toastText,
            toastTimer: this._toastTimer,
            victoryRevealSec: this._victoryRevealSec,
            pressedId: this._pressedId,
            registerHit: (id, x, y, w, h, onClick) => {
                this._hitRects.push({ id, x, y, w, h, onClick });
            },
            onStartCampaign: (withHeadstart) => this._startCampaign(withHeadstart),
            onStartDaily: () => this._startDailyChallenge(),
            onOpenModal: (m) => {
                this._audio.playUiClick();
                this._activeModal = m;
                if (m === 'quests') ensureDailyQuests(this._model.profile);
            },
            onSetRoomTab: (tab) => {
                this._audio.playUiTab();
                this._roomTab = tab;
                this._roomPage = 0;
            },
            onSetRoomPage: (page) => {
                this._audio.playUiTab();
                this._roomPage = page;
            },
            onSetCodexPage: (page) => {
                this._audio.playUiTab();
                this._codexPage = page;
            },
            onSelectLoadoutSlot: (slot) => {
                this._audio.playUiTab();
                this._selectedLoadoutSlot = slot;
            },
            onEquipLoadoutProp: (prop) => this._handleEquipLoadoutProp(prop),
            onReturnTitle: () => {
                this._audio.playUiClick();
                this._activeModal = 'none';
                this._model.startLevel(this._model.profile.currentLevel);
                this._model.phase = 'title';
            },
            onTogglePause: () => this._togglePause(),
            onToggleMute: () => this._toggleMute(),
            onToggleBgm: () => this._toggleBgm(),
            onToggleHaptics: () => this._toggleHaptics(),
            onRestartLevel: () => this._restartCurrentLevel(),
            onNextLevel: () => this._startNextLevel(),
            onUseProp: (kind) => this._handlePropButton(kind),
            onWatchReviveAd: () => this._handleClutchReviveAd(),
            onDeclineRevive: () => {
                this._audio.playUiClick();
                this._model.declineClutchRevive();
                this._processModelEvents();
            },
            onClaimDoubleCoins: () => this._handleDoubleCoinsAd(),
            onSelectTheme: (id) => this._handleSelectTheme(id),
            onToggleAutoRotate: () => {
                this._model.profile.autoRotateThemes = !this._model.profile.autoRotateThemes;
                this._audio.playUiToggle(this._model.profile.autoRotateThemes);
                this._saveProfile();
            },
            onSelectCompanion: (id) => this._handleSelectCompanion(id),
            onClaimMilestone: (id) => this._handleClaimMilestone(id),
            onClaimDailyGift: () => this._handleClaimDailyGift(),
            onClaimDailyQuest: (id) => this._handleClaimDailyQuest(id),
            onClaimDailyAllBonus: () => this._handleClaimDailyAllBonus(),
        });
    }

    private _initPools(): void {
        for (let i = 0; i < 110; i++) {
            this._particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 6, color: '#FACC15', t: 0, dur: 0.4, star: false });
        }
        for (let i = 0; i < 32; i++) {
            this._floatTexts.push({ active: false, x: 0, y: 0, text: '', color: '#FEF08A', stroke: '#2B1B12', size: 22, t: 0, dur: 0.85 });
        }
        for (let i = 0; i < 16; i++) {
            this._magnetArcs.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, t: 0, dur: 0.24, seed: 1 });
        }
        for (let i = 0; i < 8; i++) {
            this._tapeRips.push({ active: false, x: 0, y: 0, angle: 0, t: 0, dur: 0.42 });
        }
        for (let i = 0; i < 24; i++) {
            this._tapBursts.push({ active: false, x: 0, y: 0, color: '#FACC15', t: 0, dur: 0.22, kind: 'normal', seed: 0 });
        }
        for (let i = 0; i < 24; i++) {
            this._flyingCoins.push({ active: false, sx: 0, sy: 0, cx: 0, cy: 0, tx: 618, ty: 34, t: 0, dur: 0.48, delay: 0, index: 0 });
        }
        for (let i = 0; i < 6; i++) {
            this._boxSeals.push({ active: false, x: 0, y: 0, category: 'tech', color: '#34D399', t: 0, dur: 0.62 });
        }
    }

    private _detectSafeArea(): void {
        try {
            const g = globalThis as {
                wx?: {
                    getWindowInfo?: () => { windowHeight: number; safeArea?: { top: number; bottom: number } };
                    getSystemInfoSync?: () => { windowHeight: number; safeArea?: { top: number; bottom: number } };
                };
            };
            const info = g.wx?.getWindowInfo?.() ?? g.wx?.getSystemInfoSync?.();
            if (info?.safeArea && info.windowHeight > 0) {
                const scale = DESIGN_H / info.windowHeight;
                this._safeTop = Math.max(0, info.safeArea.top * scale);
                this._safeBottom = Math.max(0, (info.windowHeight - info.safeArea.bottom) * scale);
            }
        } catch {
            // Browser default
        }
    }

    private _bindPointerInput(): void {
        // Unified Laya.stage pointer events work consistently across Web retina canvas, mobile touch & WeChat MiniGame!
        // (Note: Laya.Browser.canvas is an offscreen 2D text-measure canvas, NOT the interactive WebGL stage canvas.)
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onLayaMouseDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onLayaMouseMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onLayaMouseUp);

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            this._onWindowRelease = () => {
                if (this._pressedId || this._model.pointerDown || this._model.draggingItemId !== null) {
                    const pt = this._vp.getPointerVirtual();
                    this._handlePointerUp(pt.x, pt.y);
                }
            };
            window.addEventListener('pointerup', this._onWindowRelease);
            window.addEventListener('pointercancel', this._onWindowRelease);
            window.addEventListener('blur', this._onWindowRelease);
        }
    }

    private _onLayaMouseDown(): void {
        this._hasUserGesture = true;
        const pt = this._vp.getPointerVirtual();
        this._handlePointerDown(pt.x, pt.y);
    }

    private _onLayaMouseMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._handlePointerMove(pt.x, pt.y);
    }

    private _onLayaMouseUp(): void {
        const pt = this._vp.getPointerVirtual();
        this._handlePointerUp(pt.x, pt.y);
    }

    private _bindKeyboard(): void {
        if (typeof window === 'undefined') return;
        this._onKeyDown = (e: KeyboardEvent) => {
            if ((e.code === 'Space' || e.code === 'Enter') && this._model.phase === 'title' && this._activeModal === 'none') {
                this._startCampaign(false);
                return;
            }
            const loadout = this._model.profile.propLoadout;
            if (e.code === 'Digit1') this._handlePropButton(loadout[0]);
            else if (e.code === 'Digit2') this._handlePropButton(loadout[1]);
            else if (e.code === 'Digit3') this._handlePropButton(loadout[2]);
            else if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this._activeModal !== 'none') this._activeModal = 'none';
                else this._togglePause();
            } else if (e.code === 'KeyM') this._toggleMute();
            else if (e.code === 'KeyR' && this._model.phase === 'play') this._restartCurrentLevel();
        };
        window.addEventListener('keydown', this._onKeyDown);
    }

    private _findTopHit(x: number, y: number): TidyHitRect | null {
        for (let i = this._hitRects.length - 1; i >= 0; i--) {
            const r = this._hitRects[i];
            if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
        }
        return null;
    }

    private _handlePointerDown(x: number, y: number): void {
        this._audio.unlock();
        const hit = this._findTopHit(x, y);
        if (hit) {
            this._pressedId = hit.id;
            return;
        }
        this._pressedId = null;

        if (this._activeModal === 'none' && this._model.phase === 'play' && y >= LAYOUT.playTop && y <= LAYOUT.deskBottom + 8) {
            const handled = this._model.onPointerDown(x, y);
            this._processModelEvents();
            // Cozy Easter egg: tapping the resting desk companion (only when no clutter item is tapped!) makes it hop & chirp!
            if (!handled && Math.hypot(x - (DESIGN_W - 68), y - (LAYOUT.deskBottom - 54)) <= 58) {
                if (this._model.petCompanion()) {
                    this._audio.playCompanionChirp();
                    this._vibrate('light');
                    this._spawnParticles(DESIGN_W - 68, LAYOUT.deskBottom - 76, '#FB7185', 6, true);
                }
            }
        }
    }

    private _handlePointerMove(x: number, y: number): void {
        if (this._activeModal === 'none' && this._model.phase === 'play') {
            this._model.onPointerMove(x, y);
            this._processModelEvents();
        }
        this._syncCursorStyle(x, y);
    }

    private _syncCursorStyle(x: number, y: number): void {
        if (typeof document === 'undefined' || !document.body) return;
        if (this._findTopHit(x, y)) {
            document.body.style.cursor = 'pointer';
            return;
        }
        if (this._activeModal === 'none' && this._model.phase === 'play' && this._model.hoveredItemId !== null) {
            document.body.style.cursor = 'pointer';
            return;
        }
        document.body.style.cursor = 'default';
    }

    private _handlePointerUp(x: number, y: number): void {
        if (this._pressedId) {
            const hit = this._findTopHit(x, y);
            const targetId = this._pressedId;
            this._pressedId = null;
            if (hit && hit.id === targetId) hit.onClick();
            return;
        }
        if (this._activeModal === 'none' && this._model.phase === 'play') {
            this._model.onPointerUp();
            this._processModelEvents();
        }
    }

    private _startCampaign(withHeadstart: boolean): void {
        if (withHeadstart) {
            this._requestAd('fever_headstart', () => {
                this._audio.playFeverFanfare();
                this._activeModal = 'none';
                this._victoryRevealSec = 0;
                this._victoryStarsChimed = 0;
                this._model.startLevel(this._model.profile.currentLevel, undefined, { mode: 'campaign', startFeverBuff: true });
                this._showToast('开局 +8秒与黄金蓄力已就绪！');
            });
            return;
        }
        this._audio.playPickup(true);
        this._activeModal = 'none';
        this._victoryRevealSec = 0;
        this._victoryStarsChimed = 0;
        this._model.startLevel(this._model.profile.currentLevel, undefined, { mode: 'campaign' });
        if (this._model.ddaAssistLevel >= 2) {
            this._showToast('护航开启：+6s 与 +15% 蓄力');
        } else if (this._model.ddaAssistLevel === 1) {
            this._showToast('护航开启：+3s 与关键件上浮');
        } else if (this._model.blueprint.isFiesta) {
            this._showToast('杂物节：+35% 蓄力 · 1.5×金币');
        }
    }

    private _startDailyChallenge(): void {
        this._audio.playPickup(true);
        this._activeModal = 'none';
        this._victoryRevealSec = 0;
        this._victoryStarsChimed = 0;
        this._model.startLevel(5, undefined, { mode: 'daily' });
        this._showToast('每日同图限时挑战！通关享 1.6× 金币！');
    }

    private _togglePause(): void {
        if (this._model.phase !== 'play' && this._model.phase !== 'paused') return;
        this._audio.playUiClick();
        this._model.togglePause();
    }

    private _toggleMute(): void {
        this._model.profile.muted = !this._model.profile.muted;
        this._audio.setMuted(this._model.profile.muted);
        if (!this._model.profile.muted) this._audio.playUiToggle(true);
        this._saveProfile();
    }

    private _toggleBgm(): void {
        this._model.profile.bgmEnabled = !this._model.profile.bgmEnabled;
        this._audio.setBgmEnabled(this._model.profile.bgmEnabled);
        this._audio.playUiToggle(this._model.profile.bgmEnabled);
        this._saveProfile();
    }

    private _toggleHaptics(): void {
        this._model.profile.hapticsEnabled = !this._model.profile.hapticsEnabled;
        this._audio.playUiToggle(this._model.profile.hapticsEnabled);
        if (this._model.profile.hapticsEnabled) {
            this._vibrate('light');
        }
        this._saveProfile();
    }

    private _vibrate(type: 'light' | 'medium' | 'heavy'): void {
        if (!this._model.profile.hapticsEnabled || !this._hasUserGesture) return;
        this._platform.vibrateShort(type);
    }

    private _restartCurrentLevel(): void {
        this._audio.playPickup(false);
        this._victoryRevealSec = 0;
        this._victoryStarsChimed = 0;
        this._model.startLevel(this._model.level, undefined, { mode: this._model.mode });
        if (this._model.ddaAssistLevel >= 2) {
            this._showToast('暖心护航：已加时 +6秒 & +15% 蓄力，一鼓作气过关！');
        } else if (this._model.ddaAssistLevel === 1) {
            this._showToast('暖心护航：已加时 +3秒并抬升关键件，再试一次！');
        }
    }

    private _startNextLevel(): void {
        this._audio.playPickup(true);
        this._victoryRevealSec = 0;
        this._victoryStarsChimed = 0;
        this._model.startLevel(this._model.level + 1, undefined, { mode: 'campaign' });
        this._saveProfile();
    }

    private _handlePropButton(kind: PropKind): void {
        if (this._model.phase !== 'play' || this._activeModal !== 'none') return;
        if (this._model.props[kind] > 0) {
            const ok = this._model.useProp(kind);
            if (!ok) {
                this._showToast('当前暂无需使用该道具！');
                this._audio.playWrong();
            }
            this._processModelEvents();
            return;
        }
        this._requestAd('prop_refill', () => {
            this._model.grantPropFromAd(kind);
            this._model.useProp(kind);
            this._processModelEvents();
            this._showToast('道具已补给并立刻生效！');
        });
    }

    private _handleClutchReviveAd(): void {
        this._requestAd('clutch_revive', () => {
            if (this._model.applyClutchRevive()) {
                this._processModelEvents();
                this._showToast('救援成功！已恢复整理状态，继续冲刺！');
            }
        });
    }

    private _handleDoubleCoinsAd(): void {
        if (this._model.doubleClaimedThisLevel) return;
        this._requestAd('double_coins', () => {
            const extra = this._model.claimDoubleVictoryCoins();
            if (extra > 0) {
                this._audio.playVictoryFanfare();
                this._saveProfile();
                this._showToast(`双倍金币已到账 +${extra}！`);
            }
        });
    }

    private _handleSelectTheme(id: DeskThemeId): void {
        const res = buyOrEquipTheme(this._model.profile, id);
        if (res === 'bought') {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast('新房间桌面已解锁并铺好啦！');
        } else if (res === 'equipped') {
            this._audio.playPickup(true);
            this._saveProfile();
            this._showToast('已切换桌面主题！');
        } else {
            this._audio.playWrong();
            this._showToast('金币不足，通关或领取图鉴宝箱可快速攒金币！');
        }
    }

    private _handleSelectCompanion(id: Exclude<DeskCompanionId, 'none'>): void {
        const res = buyOrEquipCompanion(this._model.profile, id);
        if (res === 'bought') {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast('治愈桌宠已入住你的书桌！');
        } else if (res === 'equipped') {
            this._audio.playPickup(true);
            this._saveProfile();
            this._showToast('已放上桌面！');
        } else if (res === 'unequipped') {
            this._audio.playUnbind();
            this._saveProfile();
            this._showToast('已收起桌面摆件');
        } else {
            this._audio.playWrong();
            this._showToast('金币不足，先去整理一局攒金币吧！');
        }
    }

    private _handleClaimMilestone(id: string): void {
        const reward = claimCodexMilestone(this._model.profile, id);
        if (reward > 0) {
            this._audio.playUnlockChime();
            this._spawnFlyingCoins(DESIGN_W * 0.5, DESIGN_H * 0.72, 5);
            this._saveProfile();
            this._showToast(`领取 +${reward} 金币`);
        }
    }

    private _handleClaimDailyGift(): void {
        const reward = claimDailyFreeGift(this._model.profile);
        if (reward > 0) {
            this._audio.playUnlockChime();
            this._spawnFlyingCoins(DESIGN_W * 0.55, DESIGN_H * 0.22, 4);
            this._saveProfile();
            this._showToast(`每日免费 +${reward} 金币`);
        }
    }

    private _handleEquipLoadoutProp(prop: PropKind): void {
        const changed = equipPropToLoadout(this._model.profile, prop, this._selectedLoadoutSlot);
        if (changed) {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast(`已装备「${PROP_CATALOG[prop].labelZh}」至槽位 ${this._selectedLoadoutSlot + 1}`);
        } else {
            this._audio.playUiClick();
            this._showToast(`「${PROP_CATALOG[prop].labelZh}」已在道具栏中`);
        }
    }

    private _handleClaimDailyQuest(questId: string): void {
        const reward = claimDailyQuest(this._model.profile, questId);
        if (reward > 0) {
            this._audio.playUnlockChime();
            this._spawnFlyingCoins(DESIGN_W * 0.65, DESIGN_H * 0.52, 4);
            this._saveProfile();
            this._showToast(`任务奖励 +${reward} 金币`);
        } else {
            this._audio.playWrong();
        }
    }

    private _handleClaimDailyAllBonus(): void {
        const reward = claimDailyAllQuestBonus(this._model.profile);
        if (reward > 0) {
            this._audio.playVictoryFanfare();
            this._spawnFlyingCoins(DESIGN_W * 0.5, DESIGN_H * 0.34, 7);
            this._saveProfile();
            this._showToast(`宝箱开启 +${reward} 金币`);
        } else {
            this._audio.playWrong();
            this._showToast('完成全部 3 项任务即可开启');
        }
    }

    private _requestAd(placement: TidyAdPlacement, onGrant: () => void): void {
        this._ads.requestReward(placement, this._model.profile).then((status) => {
            if (status === 'rewarded') {
                this._saveProfile();
                onGrant();
            } else if (status === 'capped') {
                this._showToast('今日激励次数已达上限，明天再来领取吧！');
            } else if (status === 'cancelled') {
                this._showToast('未完整观看视频，奖励未发放');
            }
        });
    }

    private _processModelEvents(): void {
        const events = this._model.drainEvents();
        let unburySoundPlayed = false;
        for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            switch (ev.type) {
                case 'pickup':
                    this._audio.playPickup(ev.isAnchor, ev.chainSize);
                    this._vibrate('light');
                    this._spawnTapBurst(ev.x, ev.y, ev.isAnchor ? '#FBA424' : '#38BDF8', ev.isAnchor ? 'anchor' : 'normal');
                    if (ev.isAnchor) {
                        this._spawnParticles(ev.x, ev.y + 8, '#FDE68A', 7, true);
                    }
                    if (ev.isAnchor && ev.chainSize > 1) {
                        this._spawnFloat(ev.x, ev.y - 38, `连锁 ×${ev.chainSize}!`, '#FEF08A', '#78350F', 24);
                    }
                    break;
                case 'item_blocked':
                    this._audio.playBlockedThud();
                    this._audio.duckBgmLowpass(0.20, 920);
                    this._vibrate('light');
                    this._spawnTapBurst(ev.x, ev.y, '#F43F5E', 'blocked');
                    this._spawnFloat(ev.x, ev.y - 24, '被压住了', '#FCA5A5', '#7F1D1D', 18);
                    break;
                case 'item_unburied':
                    if (!unburySoundPlayed) {
                        this._audio.playUnburyPop();
                        unburySoundPlayed = true;
                    }
                    this._spawnParticles(ev.x, ev.y, CATEGORY_MAP[ev.category].accentHex, 4, true);
                    break;
                case 'hold_park':
                    this._audio.playHoldPark(ev.count, ev.max);
                    break;
                case 'hold_danger':
                    this._audio.playUrgentTick();
                    this._audio.duckBgmLowpass(0.30, 620);
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 5);
                    break;
                case 'hold_flush':
                    this._audio.playHoldFlush(ev.count, ev.clutchSave);
                    this._vibrate(ev.clutchSave ? 'heavy' : 'light');
                    this._spawnParticles(DESIGN_W * 0.5, LAYOUT.holdBarY + 24, '#FACC15', ev.clutchSave ? 18 : 10, true);
                    this._spawnFloat(
                        DESIGN_W * 0.5,
                        LAYOUT.holdBarY - 26,
                        ev.clutchSave ? `绝境清槽 ×${ev.count}` : `自动装箱 ×${ev.count}`,
                        '#FEF08A',
                        ev.clutchSave ? '#991B1B' : '#065F46',
                        ev.clutchSave ? 25 : 21
                    );
                    break;
                case 'hold_clear':
                    this._audio.playFlickWhoosh();
                    this._spawnFloat(
                        DESIGN_W * 0.5,
                        LAYOUT.holdBarY - 26,
                        `清槽 ×${ev.count}`,
                        '#FEF08A',
                        '#78350F',
                        24
                    );
                    break;
                case 'box_sealed':
                    // Visual/audio handled cleanly by paired bin_cleared event
                    break;
                case 'unbind':
                    this._audio.playUnbind();
                    this._spawnParticles(ev.x, ev.y, '#F8FAFC', 6, false);
                    break;
                case 'magnet_snap':
                    this._audio.playMagnetClink();
                    this._vibrate('light');
                    this._spawnMagnetArc(ev.ax, ev.ay, ev.ix, ev.iy);
                    this._spawnParticles(ev.ix, ev.iy, '#FACC15', 8, true);
                    this._spawnFloat(ev.ix, ev.iy - 22, `磁吸 ×${ev.chainSize}!`, '#FEF08A', '#92400E', 20);
                    break;
                case 'tray_avalanche':
                    this._audio.playTrayAvalanche();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 12);
                    this._spawnParticles(ev.x, ev.y, '#FDE68A', 16, true);
                    this._spawnFloat(ev.x, ev.y - 26, `抽底雪崩 ×${ev.count}! +100`, '#FEF08A', '#78350F', 26);
                    break;
                case 'tape_damage':
                    this._audio.playUnbind();
                    this._spawnParticles(ev.x, ev.y, ev.isCross ? '#FCA5A5' : '#FDE68A', ev.isCross ? 8 : 5, false);
                    break;
                case 'tape_rip':
                    this._audio.playTapeRip();
                    this._vibrate(ev.isCross ? 'heavy' : 'medium');
                    this._spawnTapeRip(ev.x, ev.y, ev.angle);
                    if (ev.isCross) this._spawnTapeRip(ev.x, ev.y, ev.angle + 1.08);
                    this._spawnParticles(ev.x, ev.y, ev.isCross ? '#FACC15' : '#FDE68A', ev.isCross ? 16 : 10, true);
                    this._spawnFloat(
                        ev.x,
                        ev.y - 24,
                        ev.isCross ? '破封 +120' : '+80',
                        '#FEF08A',
                        ev.isCross ? '#991B1B' : '#92400E',
                        ev.isCross ? 23 : 20
                    );
                    break;
                case 'frost_damage':
                    this._audio.playIceShatter();
                    this._spawnParticles(ev.x, ev.y, '#BAE6FD', 7, false);
                    break;
                case 'frost_shatter':
                    this._audio.playIceShatter();
                    this._vibrate('medium');
                    this._spawnParticles(ev.x, ev.y, '#7DD3FC', 14, true);
                    this._spawnFloat(ev.x, ev.y - 24, '碎冰成功! +90', '#E0F2FE', '#0C4A6E', 22);
                    break;
                case 'piggy_catch':
                    this._audio.playPiggyCoinBurst();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 9);
                    this._spawnParticles(ev.x, ev.y, '#FACC15', 20, true);
                    this._spawnFlyingCoins(ev.x, ev.y, 6);
                    this._spawnFloat(ev.x, ev.y - 28, `财神猪 +${ev.coins}金!`, '#FEF08A', '#78350F', 27);
                    this._saveProfile();
                    break;
                case 'alarm_bonus':
                    this._audio.playAlarmBonus();
                    this._vibrate('medium');
                    this._spawnParticles(ev.x, ev.y, '#FB7185', 14, true);
                    this._spawnFloat(ev.x, ev.y - 28, `闹钟加时 +${ev.bonusSec}s!`, '#FEF08A', '#881337', 26);
                    break;
                case 'rush_order_complete': {
                    this._audio.playAlarmBonus();
                    this._audio.playBinClearedChord();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 9);
                    this._spawnParticles(ev.x, ev.y, '#FACC15', 22, true);
                    this._spawnFloat(
                        DESIGN_W * 0.5,
                        LAYOUT.deskTop + 50,
                        `急单 +${ev.bonusSec}s!`,
                        '#FEF08A',
                        '#991B1B',
                        25
                    );
                    break;
                }
                case 'flow_time_bonus':
                    this._audio.playAlarmBonus();
                    this._spawnParticles(ev.x, ev.y, '#34D399', 12, true);
                    this._spawnFloat(
                        ev.x,
                        ev.y + 52,
                        ev.reason === 'mega_magnet'
                            ? `磁吸狂潮! +${ev.bonusSec}s!`
                            : `爽清回时 +${ev.bonusSec}s!`,
                        '#A7F3D0',
                        '#065F46',
                        23
                    );
                    break;
                case 'flick_assist':
                    this._audio.playFlickWhoosh();
                    this._spawnParticles(ev.x, ev.y, CATEGORY_MAP[ev.category].accentHex, 6, false);
                    break;
                case 'collect_pop': {
                    this._audio.playPop(ev.combo, ev.category);
                    const catCol = CATEGORY_MAP[ev.category].accentHex;
                    const pCount = ev.combo >= 10 ? 11 : ev.combo >= 6 ? 9 : 7;
                    this._spawnParticles(ev.x, ev.y, catCol, pCount, ev.combo >= 4);
                    if (ev.combo >= 10) {
                        this._spawnParticles(ev.x, ev.y, '#FEF08A', 4, true);
                    }
                    if (this._model.isFeverActive()) {
                        // Coalesce rapid Golden Flow 2x score bursts into clean golden callouts!
                        this._feverPopupAccumScore += ev.score;
                        this._feverPopupAccumCount++;
                        this._feverPopupLastX = ev.x;
                        this._feverPopupLastY = ev.y;
                        this._feverPopupFlushTimer = 0.16;
                    } else if (ev.combo >= 15) {
                        this._spawnFloat(ev.x, ev.y - 20, `+${ev.score} ★`, '#FDE047', '#881337', 29);
                    } else if (ev.combo >= 10) {
                        this._spawnFloat(ev.x, ev.y - 20, `+${ev.score}!`, '#FEF08A', '#92400E', 26);
                    } else if (ev.combo >= 6) {
                        this._spawnFloat(ev.x, ev.y - 18, `+${ev.score}`, '#E0F2FE', '#075985', 24);
                    } else {
                        this._spawnFloat(ev.x, ev.y - 18, `+${ev.score}`, '#FFFFFF', '#2B1B12', 20);
                    }
                    break;
                }
                case 'combo_tier': {
                    this._audio.playComboTierStinger(ev.combo);
                    this._model.celebrateComboMilestone();
                    this._vibrate(ev.combo >= 10 ? 'medium' : 'light');
                    if (ev.combo >= 10) {
                        this._shakeMag = Math.max(this._shakeMag, ev.combo >= 15 ? 7 : 4.5);
                    }
                    const sideCount = ev.combo >= 15 ? 11 : ev.combo >= 10 ? 8 : 5;
                    this._spawnParticles(DESIGN_W * 0.5 - 138, LAYOUT.deskTop + 34, ev.color, sideCount, true);
                    this._spawnParticles(DESIGN_W * 0.5 + 138, LAYOUT.deskTop + 34, '#FEF08A', sideCount, true);
                    this._comboBanner.active = true;
                    this._comboBanner.label = ev.label;
                    this._comboBanner.color = ev.color;
                    this._comboBanner.combo = ev.combo;
                    this._comboBanner.t = 0;
                    this._comboBanner.dur = ev.combo >= 10 ? 1.25 : 1.05;
                    break;
                }
                case 'bin_land': {
                    this._audio.playBoxLand(ev.fillRatio, ev.category);
                    const col = CATEGORY_MAP[ev.category].accentHex;
                    this._spawnParticles(ev.x, ev.y - 16, col, 7, true);
                    this._spawnParticles(ev.x, ev.y - 16, '#FFFDF5', 3, true);
                    break;
                }
                case 'bin_cleared': {
                    // Crisp 42ms micro-hitstop + 3-stage parcel seal/tape-zip/ship VFX + flying coins to HUD!
                    this._model.hitstopTimer = Math.max(this._model.hitstopTimer, 0.042);
                    this._audio.playBoxSealZip();
                    this._audio.playBinClearedChord();
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 6);
                    const spec = CATEGORY_MAP[ev.category];
                    this._spawnBoxSeal(ev.x, ev.y, ev.category, spec.primaryHex);
                    this._spawnParticles(ev.x, ev.y - 8, '#FACC15', 16, true);
                    this._spawnParticles(ev.x, ev.y - 8, spec.accentHex, 12, true);
                    if (ev.bonusCoins > 0) {
                        this._spawnFlyingCoins(ev.x, ev.y, 4);
                    }
                    const coinTag = ev.bonusCoins > 0 ? ` +${ev.bonusCoins}金` : '';
                    // Spawn in open desk zone below the box card so upward float NEVER crosses the box progress bar!
                    this._spawnFloat(ev.x, LAYOUT.deskTop + 38, `满封 +${ev.bonusScore}${coinTag}`, '#FEF08A', '#78350F', 21);
                    break;
                }
                case 'wrong_bin':
                    this._audio.playWrong();
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 9);
                    this._spawnFloat(ev.x, ev.y + 18, '分类错误!', '#FCA5A5', '#7F1D1D', 22);
                    break;
                case 'fever_start':
                    this._audio.playFeverFanfare();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 8);
                    this._spawnFloat(DESIGN_W * 0.5, LAYOUT.deskTop + 95, '黄金时刻！2×得分 · 暂停计时', '#FEF08A', '#92400E', 27);
                    break;
                case 'fever_end':
                    break;
                case 'xray_start':
                    this._audio.playXrayPing();
                    this._showToast('透视开启：已高亮全部连锁关键件 (5s)');
                    break;
                case 'freeze_start':
                    this._audio.playTimeFreeze();
                    this._vibrate('medium');
                    this._spawnParticles(DESIGN_W * 0.5, LAYOUT.deskTop + 80, '#7DD3FC', 18, true);
                    this._showToast('时间冻结！8 秒内倒计时暂停且连击缓衰减！');
                    break;
                case 'sort_storm': {
                    this._audio.playRainbowStorm();
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 7);
                    const spec = CATEGORY_MAP[ev.category];
                    this._spawnParticles(DESIGN_W * 0.5, 620, spec.accentHex, 18, true);
                    this._spawnFloat(DESIGN_W * 0.5, 580, `凑箱 ×${ev.count}!`, '#FEF08A', '#581C87', 26);
                    break;
                }
                case 'magnet_surge': {
                    this._audio.playRainbowStorm();
                    this._audio.playMagnetClink();
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 8);
                    const bin = this._model.getBin('daily');
                    for (let k = 0; k < ev.targets.length; k++) {
                        this._spawnMagnetArc(bin.centerX, bin.centerY, ev.targets[k].x, ev.targets[k].y);
                    }
                    this._spawnFloat(DESIGN_W * 0.5, 580, `磁吸 ×${ev.count}!`, '#FEF08A', '#78350F', 26);
                    break;
                }
                case 'scatter':
                    this._audio.playScatterBoom();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 14);
                    this._spawnParticles(DESIGN_W * 0.5, (LAYOUT.deskTop + LAYOUT.deskBottom) * 0.5, '#FEF08A', 24, true);
                    this._showToast('震散完成！胶带已破除，全部关键件置顶！');
                    break;
                case 'urgent_tick':
                    this._audio.playUrgentTick();
                    break;
                case 'victory':
                    this._audio.playVictoryFanfare();
                    this._vibrate('heavy');
                    this._victoryRevealSec = 0;
                    this._victoryStarsChimed = 0;
                    this._saveProfile();
                    for (let k = 0; k < 3; k++) {
                        this._spawnParticles(180 + k * 180, 420, k === 1 ? '#FACC15' : '#34D399', 14, true);
                    }
                    break;
                case 'clutch_revive':
                    this._audio.playWrong();
                    break;
                case 'fail':
                    this._audio.playFail();
                    this._saveProfile();
                    break;
            }
        }
    }

    private _spawnParticles(x: number, y: number, color: string, count: number, star: boolean): void {
        let spawned = 0;
        for (let i = 0; i < this._particles.length && spawned < count; i++) {
            const p = this._particles[i];
            if (p.active) continue;
            const a = Math.random() * Math.PI * 2;
            const spd = 95 + Math.random() * 240;
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 60;
            p.r = star ? 8 + Math.random() * 6 : 5 + Math.random() * 5;
            p.color = color;
            p.t = 0;
            p.dur = 0.35 + Math.random() * 0.25;
            p.star = star;
            spawned++;
        }
    }

    private _spawnFloat(x: number, y: number, text: string, color: string, stroke: string, size: number): void {
        // Smart de-crowding: nudge away from any recently spawned active popup within 44px so texts never clump!
        let fx = Math.max(88, Math.min(DESIGN_W - 88, x));
        let fy = Math.max(LAYOUT.binsY + 34, y);
        for (let attempt = 0; attempt < 4; attempt++) {
            let crowded = false;
            for (let j = 0; j < this._floatTexts.length; j++) {
                const other = this._floatTexts[j];
                if (!other.active || other.t > 0.35) continue;
                const oy = other.y - (other.t / other.dur) * 46;
                if (Math.abs(fx - other.x) < 76 && Math.abs(fy - oy) < 34) {
                    crowded = true;
                    break;
                }
            }
            if (!crowded) break;
            fy -= 34;
            fx += attempt % 2 === 0 ? 32 : -32;
            fx = Math.max(88, Math.min(DESIGN_W - 88, fx));
        }

        for (let i = 0; i < this._floatTexts.length; i++) {
            const f = this._floatTexts[i];
            if (!f.active) {
                f.active = true;
                f.x = fx;
                f.y = fy;
                f.text = text;
                f.color = color;
                f.stroke = stroke;
                f.size = size;
                f.t = 0;
                f.dur = 0.84;
                return;
            }
        }
    }

    private _spawnMagnetArc(x1: number, y1: number, x2: number, y2: number): void {
        for (let i = 0; i < this._magnetArcs.length; i++) {
            const a = this._magnetArcs[i];
            if (!a.active) {
                a.active = true;
                a.x1 = x1;
                a.y1 = y1;
                a.x2 = x2;
                a.y2 = y2;
                a.t = 0;
                a.dur = 0.26;
                a.seed = this._time * 31 + i * 17;
                return;
            }
        }
    }

    private _spawnTapeRip(x: number, y: number, angle: number): void {
        for (let i = 0; i < this._tapeRips.length; i++) {
            const r = this._tapeRips[i];
            if (!r.active) {
                r.active = true;
                r.x = x;
                r.y = y;
                r.angle = angle;
                r.t = 0;
                r.dur = 0.42;
                return;
            }
        }
    }

    private _spawnTapBurst(x: number, y: number, color: string, kind: 'normal' | 'anchor' | 'blocked'): void {
        for (let i = 0; i < this._tapBursts.length; i++) {
            const b = this._tapBursts[i];
            if (!b.active) {
                b.active = true;
                b.x = x;
                b.y = y;
                b.color = color;
                b.kind = kind;
                b.t = 0;
                b.dur = kind === 'anchor' ? 0.28 : 0.21;
                b.seed = Math.random() * Math.PI * 2;
                return;
            }
        }
    }

    private _spawnFlyingCoins(sx: number, sy: number, count: number): void {
        let spawned = 0;
        const targetX = 618;
        const targetY = 34;
        for (let i = 0; i < this._flyingCoins.length && spawned < count; i++) {
            const c = this._flyingCoins[i];
            if (c.active) continue;
            c.active = true;
            c.sx = sx + (Math.random() - 0.5) * 44;
            c.sy = sy + (Math.random() - 0.5) * 30;
            c.cx = (c.sx + targetX) * 0.5 + (Math.random() - 0.5) * 140;
            c.cy = Math.min(c.sy, targetY) - 40 - Math.random() * 80;
            c.tx = targetX;
            c.ty = targetY;
            c.t = 0;
            c.dur = 0.46 + Math.random() * 0.14;
            c.delay = spawned * 0.055;
            c.index = spawned;
            spawned++;
        }
    }

    private _spawnBoxSeal(x: number, y: number, category: TidyCategory, color: string): void {
        for (let i = 0; i < this._boxSeals.length; i++) {
            const s = this._boxSeals[i];
            if (!s.active) {
                s.active = true;
                s.x = x;
                s.y = y;
                s.category = category;
                s.color = color;
                s.t = 0;
                s.dur = 0.62;
                return;
            }
        }
    }

    private _updateUiJuice(dt: number): void {
        // Elastic modal spring entrance on modal/phase transition
        const key = `${this._activeModal}|${this._model.phase}`;
        if (key !== this._lastOverlayKey) {
            this._lastOverlayKey = key;
            const isPopup =
                this._activeModal !== 'none' ||
                this._model.phase === 'paused' ||
                this._model.phase === 'revive' ||
                this._model.phase === 'victory' ||
                this._model.phase === 'fail';
            this._uiJuice.modalAnimT = isPopup ? 0 : 1;
        }
        if (this._uiJuice.modalAnimT < 1) {
            this._uiJuice.modalAnimT = Math.min(1, this._uiJuice.modalAnimT + dt / 0.24);
        }

        // Smooth rolling coin counter
        const targetCoins = this._model.profile.coins;
        if (Math.abs(targetCoins - this._uiJuice.displayCoins) < 0.8) {
            this._uiJuice.displayCoins = targetCoins;
        } else {
            this._uiJuice.displayCoins += (targetCoins - this._uiJuice.displayCoins) * Math.min(1, dt * 12);
        }

        // Smooth easing Fever Bar + surge leading flash
        const targetFever = this._model.fever;
        if (targetFever > this._lastFever + 2.5) {
            this._uiJuice.feverFlashAnim = 1.0;
        }
        this._lastFever = targetFever;
        this._uiJuice.displayFever += (targetFever - this._uiJuice.displayFever) * Math.min(1, dt * 14);
        if (Math.abs(targetFever - this._uiJuice.displayFever) < 0.25) {
            this._uiJuice.displayFever = targetFever;
        }

        // Remaining count drop pop
        const rem = this._model.getRemainingCount();
        if (this._lastRemCount > 0 && rem < this._lastRemCount && this._model.phase === 'play') {
            this._uiJuice.remPopAnim = 1.0;
        }
        this._lastRemCount = rem;

        // Combo increment elastic pop
        if (this._model.combo > this._lastCombo && this._model.combo >= 2) {
            this._uiJuice.comboPopAnim = 1.0;
        }
        this._lastCombo = this._model.combo;

        // Exponential spring decay on micro-pop animations
        const decay = Math.exp(-10 * dt);
        this._uiJuice.coinPopAnim = this._uiJuice.coinPopAnim > 0.01 ? this._uiJuice.coinPopAnim * decay : 0;
        this._uiJuice.remPopAnim = this._uiJuice.remPopAnim > 0.01 ? this._uiJuice.remPopAnim * decay : 0;
        this._uiJuice.feverFlashAnim = this._uiJuice.feverFlashAnim > 0.01 ? this._uiJuice.feverFlashAnim * Math.exp(-6 * dt) : 0;
        this._uiJuice.comboPopAnim = this._uiJuice.comboPopAnim > 0.01 ? this._uiJuice.comboPopAnim * decay : 0;
    }

    private _updateVfx(dt: number): void {
        for (let i = 0; i < this._tapBursts.length; i++) {
            const b = this._tapBursts[i];
            if (!b.active) continue;
            b.t += dt;
            if (b.t >= b.dur) b.active = false;
        }
        for (let i = 0; i < this._boxSeals.length; i++) {
            const s = this._boxSeals[i];
            if (!s.active) continue;
            s.t += dt;
            if (s.t >= s.dur) s.active = false;
        }
        for (let i = 0; i < this._flyingCoins.length; i++) {
            const c = this._flyingCoins[i];
            if (!c.active) continue;
            if (c.delay > 0) {
                c.delay -= dt;
                continue;
            }
            c.t += dt;
            if (c.t >= c.dur) {
                c.active = false;
                this._uiJuice.coinPopAnim = 1.0;
                this._audio.playCoinTick(c.index);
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
            p.vy += 420 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }
        for (let i = 0; i < this._floatTexts.length; i++) {
            const f = this._floatTexts[i];
            if (!f.active) continue;
            f.t += dt;
            if (f.t >= f.dur) f.active = false;
        }
        for (let i = 0; i < this._magnetArcs.length; i++) {
            const a = this._magnetArcs[i];
            if (!a.active) continue;
            a.t += dt;
            if (a.t >= a.dur) a.active = false;
        }
        for (let i = 0; i < this._tapeRips.length; i++) {
            const r = this._tapeRips[i];
            if (!r.active) continue;
            r.t += dt;
            if (r.t >= r.dur) r.active = false;
        }
        if (this._comboBanner.active) {
            this._comboBanner.t += dt;
            if (this._comboBanner.t >= this._comboBanner.dur) this._comboBanner.active = false;
        }
    }

    private _showToast(msg: string): void {
        this._toastText = msg;
        this._toastTimer = 2.5;
    }

    private _loadSave(): void {
        try {
            const raw = this._platform.getStorage(SAVE_KEY) ?? this._platform.getStorage(LEGACY_SAVE_KEY);
            if (!raw) {
                this._model.profile = createDefaultProfileV2();
                return;
            }
            this._model.profile = migrateProfileV2(JSON.parse(raw));
        } catch {
            this._model.profile = createDefaultProfileV2();
        }
    }

    private _saveProfile(): void {
        try {
            this._platform.setStorage(SAVE_KEY, JSON.stringify(this._model.profile));
        } catch {
            // ignore
        }
    }

    /** QA showcase query hooks (`?showcase=title|play|kitchen|vanity|nordic|fever|codex|room|revive|victory`). */
    private _applyShowcaseQuery(): boolean {
        if (typeof window === 'undefined' || !window.location?.search) return false;
        const q = window.location.search;
        if (!q.includes('showcase=')) return false;

        this._model.profile.currentLevel = 5;
        this._model.profile.coins = 520;
        this._model.profile.totalStars = 12;
        this._model.profile.bestCombo = 16;
        this._model.profile.winStreak = 4;
        this._model.profile.bestWinStreak = 4;
        this._model.profile.tutorialDone = true;
        this._model.profile.unlockedThemes = [
            'warm_oak',
            'nordic',
            'kitchen',
            'vanity',
            'sakura',
            'cafe',
            'studio',
            'attic',
        ];
        this._model.profile.unlockedCompanions = ['desk_cat', 'desk_succulent', 'desk_shiba', 'desk_bunny'];
        this._model.profile.equippedCompanion = 'desk_cat';
        this._model.profile.codexCounts = {
            power_strip: 8,
            clothesline: 7,
            magnet: 6,
            wooden_tray: 4,
            ribbon_bundle: 5,
            usb_cable: 24,
            adapter: 18,
            mouse: 11,
            headphones: 9,
            camera_mini: 6,
            earbuds_case: 8,
            sock: 28,
            tshirt: 10,
            beanie: 7,
            slipper_plush: 5,
            key: 14,
            coin: 22,
            scissors: 8,
            watch_metal: 6,
            alarm_clock: 3,
            mug: 12,
            sunglasses: 4,
        };
        const qs = ensureDailyQuests(this._model.profile);
        qs[0].progress = qs[0].target;
        qs[1].progress = Math.max(1, qs[1].target - 1);
        qs[2].progress = qs[2].target;
        qs[2].claimed = true;

        if (q.includes('showcase=sakura')) {
            this._model.profile.equippedTheme = 'sakura';
            this._model.profile.equippedCompanion = 'desk_shiba';
            this._model.profile.propLoadout = ['freeze', 'sort_storm', 'magnet_surge'];
            this._model.startLevel(6, 6666);
            this._model.combo = 8;
            this._model.comboTimerSec = 2.9;
            this._model.fever = 74;
            this._model.score = 1620;
            this._model.companionHappyTimer = 1.4;
            this._model.companionEmote = '♥';
            this._model.phase = 'play';
        } else if (q.includes('showcase=attic')) {
            this._model.profile.equippedTheme = 'attic';
            this._model.profile.equippedCompanion = 'desk_bunny';
            this._model.profile.propLoadout = ['freeze', 'sort_storm', 'magnet_surge'];
            this._model.startLevel(7, 7771);
            this._model.freezeTimerSec = 6.4;
            this._model.combo = 9;
            this._model.comboTimerSec = 3.2;
            this._model.score = 2140;
            this._model.phase = 'play';
        } else if (q.includes('showcase=cafe')) {
            this._model.profile.equippedTheme = 'cafe';
            this._model.profile.equippedCompanion = 'desk_musicbox';
            this._model.startLevel(8, 8881);
            this._model.combo = 6;
            this._model.comboTimerSec = 2.8;
            this._model.score = 1380;
            this._model.phase = 'play';
        } else if (q.includes('showcase=studio')) {
            this._model.profile.equippedTheme = 'studio';
            this._model.profile.equippedCompanion = 'desk_maneki';
            this._model.startLevel(9, 9991);
            this._model.combo = 15;
            this._model.comboTimerSec = 2.9;
            this._model.fever = 84;
            this._model.score = 2490;
            this._comboBanner.active = true;
            this._comboBanner.label = '收纳之神!';
            this._comboBanner.color = '#F43F5E';
            this._comboBanner.combo = 15;
            this._comboBanner.t = 0.32;
            this._comboBanner.dur = 1.25;
            this._model.companionHappyTimer = 1.4;
            this._model.companionEmote = '♪';
            this._model.phase = 'play';
        } else if (q.includes('showcase=quests')) {
            this._model.startLevel(5, 7777);
            this._model.phase = 'title';
            this._activeModal = 'quests';
        } else if (q.includes('showcase=loadout')) {
            this._model.startLevel(5, 7777);
            this._model.phase = 'title';
            this._activeModal = 'room';
            this._roomTab = 'loadout';
        } else if (q.includes('showcase=pets2')) {
            this._model.startLevel(5, 7777);
            this._model.phase = 'title';
            this._activeModal = 'room';
            this._roomTab = 'companions';
            this._roomPage = 1;
        } else if (q.includes('showcase=rooms2')) {
            this._model.startLevel(5, 7777);
            this._model.phase = 'title';
            this._activeModal = 'room';
            this._roomTab = 'themes';
            this._roomPage = 1;
        } else if (q.includes('showcase=kitchen')) {
            this._model.profile.equippedTheme = 'kitchen';
            this._model.startLevel(4, 7777);
            this._model.combo = 6;
            this._model.comboTimerSec = 2.8;
            this._model.fever = 72;
            this._model.score = 1140;
            this._model.phase = 'play';
        } else if (q.includes('showcase=vanity')) {
            this._model.profile.equippedTheme = 'vanity';
            this._model.profile.equippedCompanion = 'desk_succulent';
            this._model.startLevel(5, 8888);
            this._model.combo = 10;
            this._model.comboTimerSec = 2.7;
            this._model.score = 1860;
            this._comboBanner.active = true;
            this._comboBanner.label = '强迫症狂喜!';
            this._comboBanner.color = '#FACC15';
            this._comboBanner.combo = 10;
            this._comboBanner.t = 0.25;
            this._model.phase = 'play';
        } else if (q.includes('showcase=nordic')) {
            this._model.profile.equippedTheme = 'nordic';
            this._model.startLevel(1, 1001);
            this._model.profile.tutorialDone = false;
            this._model.phase = 'play';
        } else if (q.includes('showcase=codex2')) {
            this._model.startLevel(6, 6666);
            this._model.phase = 'title';
            this._activeModal = 'codex';
            this._codexPage = 1;
        } else if (q.includes('showcase=pause')) {
            this._model.profile.equippedTheme = 'cafe';
            this._model.startLevel(8, 8881);
            this._model.phase = 'paused';
        } else if (q.includes('showcase=codex')) {
            this._model.startLevel(4, 7777);
            this._model.phase = 'title';
            this._activeModal = 'codex';
        } else if (q.includes('showcase=room')) {
            this._model.startLevel(4, 7777);
            this._model.phase = 'title';
            this._activeModal = 'room';
        } else if (q.includes('showcase=elite9')) {
            this._model.profile.equippedTheme = 'cafe';
            this._model.profile.equippedCompanion = 'desk_cat';
            this._model.startLevel(9, 9009);
            this._model.timeLeftSec = 24;
            this._model.score = 1240;
            this._model.combo = 6;
            this._model.comboTimerSec = 2.6;
            this._model.timeSinceLastCollectSec = 5.0; // also displays subtle anti-stuck idle hint ring!
            this._model.phase = 'play';
        } else if (q.includes('showcase=fail')) {
            this._model.profile.equippedTheme = 'warm_oak';
            this._model.startLevel(9, 9009);
            this._model.items = this._model.items.slice(0, 8);
            this._model.score = 2160;
            this._model.maxComboRun = 11;
            this._model.timeLeftSec = 0;
            this._model.profile.lastFailedLevel = 9;
            this._model.profile.consecutiveFailsOnLevel = 1;
            this._model.phase = 'fail';
        } else if (q.includes('showcase=win8_elite')) {
            this._model.profile.equippedTheme = 'studio';
            this._model.startLevel(8, 8008);
            this._model.items.length = 0;
            this._model.chains.length = 0;
            for (const b of this._model.bins) b.collectedCount = b.totalCount;
            this._model.score = 2940;
            this._model.maxComboRun = 12;
            this._model.timeLeftSec = 13;
            this._model.lastStars = 2;
            this._model.lastCoinsEarned = 238;
            this._model.lastStreakBonusCoins = 10;
            this._victoryRevealSec = 1.2;
            this._model.phase = 'victory';
        } else if (q.includes('showcase=title_elite')) {
            this._model.profile.currentLevel = 9;
            this._model.startLevel(9, 9991);
            this._model.phase = 'title';
        } else if (q.includes('showcase=islands')) {
            this._model.profile.equippedTheme = 'nordic';
            this._model.profile.equippedCompanion = 'desk_shiba';
            this._model.startLevel(2, 2022);
            this._model.levelIntroTimer = 1.4;
            this._model.phase = 'play';
        } else if (q.includes('showcase=ring')) {
            this._model.profile.equippedTheme = 'warm_oak';
            this._model.profile.equippedCompanion = 'desk_cat';
            this._model.startLevel(4, 4044);
            this._model.levelIntroTimer = 1.4;
            this._model.phase = 'play';
        } else if (q.includes('showcase=sprint')) {
            this._model.profile.equippedTheme = 'sakura';
            this._model.profile.equippedCompanion = 'desk_bunny';
            this._model.startLevel(6, 6666);
            this._model.items = this._model.items.slice(0, 4);
            this._model.chains = [];
            this._model.score = 2480;
            this._model.combo = 11;
            this._model.comboTimerSec = 2.8;
            this._model.phase = 'play';
        } else if (q.includes('showcase=title')) {
            this._model.startLevel(5, 7777);
            this._model.phase = 'title';
        } else if (q.includes('showcase=fever')) {
            this._model.startLevel(4, 7777);
            this._model.fever = 100;
            this._model.feverTimerSec = 4.2;
            this._model.feverDurationSec = 5.0;
            this._model.combo = 12;
            this._model.comboTimerSec = 3.0;
            this._model.score = 1920;
            this._spawnFloat(360, 560, '黄金时刻 · 2×得分!', '#FEF08A', '#78350F', 27);
            this._model.phase = 'play';
        } else if (q.includes('showcase=hold_danger')) {
            this._model.profile.equippedTheme = 'cafe';
            this._model.profile.equippedCompanion = 'desk_cat';
            this._model.startLevel(4, 7777);
            this._model.combo = 5;
            this._model.comboTimerSec = 2.6;
            this._model.score = 920;
            // Populate 6/7 Hold Bar slots (1 slot left -> crimson danger alert + bouncing next-box chevrons!)
            const nextCat = this._model.getNextQueuedBox()?.category;
            const inactiveCat =
                nextCat && this._model.findActiveBoxSlotForCategory(nextCat) < 0
                    ? nextCat
                    : (['snack', 'study', 'clothing', 'daily', 'tech'] as const).find(
                          (c) => this._model.findActiveBoxSlotForCategory(c) < 0
                      ) ?? 'snack';
            const picks = this._model.items.filter((it) => it.category === inactiveCat && !it.isAnchor).slice(0, 6);
            for (const p of picks) {
                const idx = this._model.items.indexOf(p);
                if (idx >= 0) this._model.items.splice(idx, 1);
                this._model.holdSlots.push({ uid: p.id + 9000, item: p, category: p.category, arrived: true, popAnim: 0 });
            }
            if (this._model.activeBoxes[0]) {
                const b0 = this._model.activeBoxes[0];
                b0.landedCount = Math.max(1, b0.capacity - 2);
                b0.assignedCount = b0.landedCount;
                const sample0 = this._model.items.filter((it) => it.category === b0.category).slice(0, b0.landedCount);
                b0.recentItems = sample0.map((it) => ({ type: it.type, colorPrimary: it.colorPrimary }));
            }
            this._model.phase = 'play';
        } else if (q.includes('showcase=revive_hold')) {
            this._model.profile.equippedTheme = 'warm_oak';
            this._model.startLevel(4, 7777);
            const picks = this._model.items.filter((it) => !it.isAnchor && it.chainId === null).slice(0, 7);
            for (const p of picks) {
                const idx = this._model.items.indexOf(p);
                if (idx >= 0) this._model.items.splice(idx, 1);
                this._model.holdSlots.push({ uid: p.id + 9000, item: p, category: p.category, arrived: true, popAnim: 0 });
            }
            this._model.failReason = 'hold_full';
            this._model.phase = 'revive';
        } else if (q.includes('showcase=revive')) {
            this._model.profile.equippedTheme = 'warm_oak';
            this._model.startLevel(4, 7777);
            this._model.items = this._model.items.slice(0, 4);
            this._model.timeLeftSec = 0;
            this._model.failReason = 'timeout';
            this._model.phase = 'revive';
        } else if (q.includes('showcase=victory')) {
            this._model.profile.winStreak = 3;
            this._model.startLevel(5, 7777);
            this._model.levelIntroTimer = 0;
            this._model.items.length = 0;
            this._model.chains.length = 0;
            this._model.holdSlots.length = 0;
            this._model.activeBoxes = [null, null];
            this._model.boxQueue = [];
            for (const b of this._model.bins) b.collectedCount = b.totalCount;
            this._model.score = 3180;
            this._model.maxComboRun = 15;
            this._model.timeLeftSec = 24;
            this._model.lastStars = 3;
            this._model.lastCoinsEarned = 264;
            this._model.lastStreakBonusCoins = 15;
            this._victoryRevealSec = 1.2;
            this._victoryStarsChimed = 3;
            this._model.phase = 'victory';
        } else {
            this._model.startLevel(4, 7777);
            this._model.levelIntroTimer = 0;
            for (let s = 0; s < 2; s++) {
                const bx = this._model.activeBoxes[s];
                if (!bx) continue;
                const fillN = s === 0 ? 3 : 1;
                bx.landedCount = fillN;
                bx.assignedCount = fillN;
                bx.recentItems = this._model.items
                    .filter((it) => it.category === bx.category)
                    .slice(0, fillN)
                    .map((it) => ({ type: it.type, colorPrimary: it.colorPrimary }));
            }
            this._model.combo = 5;
            this._model.comboTimerSec = 2.6;
            this._model.fever = 64;
            this._model.score = 840;
            this._model.phase = 'play';
        }
        // Hide intro banner cleanly in non-intro QA showcases so full desk is visible
        if (!q.includes('showcase=intro')) {
            this._model.levelIntroTimer = 0;
        }
        return true;
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onLayaMouseDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onLayaMouseMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onLayaMouseUp);
        if (this._onWindowRelease && typeof window !== 'undefined') {
            window.removeEventListener('pointerup', this._onWindowRelease);
            window.removeEventListener('pointercancel', this._onWindowRelease);
            window.removeEventListener('blur', this._onWindowRelease);
        }
        if (this._onKeyDown && typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
        }
        this._audio.dispose();
        this._renderer.dispose();
        this._vp?.dispose();
    }
}
