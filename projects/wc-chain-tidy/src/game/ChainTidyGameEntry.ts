/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial v2.0 Main Game Entry Controller.
 * Connects ChainTidyModel v2.0, ChainTidyRenderer (Studio AI Art), ChainTidyAudio (ASMR + Lo-Fi BGM),
 * ChainTidyAdManager (Ethical IAA), Cozy Room Decor, Clutter Codex, Daily Challenge & Pointer Capture.
 */

import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { ChainTidyAudio } from './ChainTidyAudio';
import { CATEGORY_MAP, DESIGN_H, DESIGN_W, LAYOUT, PROP_CATALOG, PropKind, TIDY_RULES } from './ChainTidyConfig';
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
    ChainTidyRenderer,
    ComboBannerVfx,
    MagnetArcVfx,
    RoomShopTab,
    TapeRipVfx,
    TidyFloatText,
    TidyHitRect,
    TidyOverlayModal,
    TidyParticle,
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
    private readonly _hitRects: TidyHitRect[] = [];
    private readonly _comboBanner: ComboBannerVfx = { active: false, label: '', color: '#FACC15', combo: 0, t: 0, dur: 1.05 };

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
    private _pressedId: string | null = null;
    private _safeTop = 0;
    private _safeBottom = 0;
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

        this._vp = new VerticalViewport(this.root, '#24150C');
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
        if (this._model.phase === 'victory') this._victoryRevealSec += frameDt;

        // Cozy Lo-Fi Kalimba BGM pulse (tightens gently when Hold Bar is at 5/6 danger or <=10s!)
        const inDanger =
            this._model.phase === 'play' &&
            (this._model.isHoldBarDanger() || this._model.timeLeftSec <= TIDY_RULES.urgentThresholdSec);
        this._audio.stepBgm(frameDt, this._model.phase === 'play', this._model.isFeverActive(), inDanger);

        // Fixed 60Hz deterministic simulation
        this._simAccum += frameDt;
        let steps = 0;
        while (this._simAccum >= FIXED_DT && steps < 4) {
            this._simAccum -= FIXED_DT;
            this._model.step(FIXED_DT);
            this._processModelEvents();
            steps++;
        }

        // Coalesced Fever Vacuum score popup flusher (zero overlapping "+150" clumps!)
        if (this._feverPopupFlushTimer > 0) {
            this._feverPopupFlushTimer -= frameDt;
            if (this._feverPopupFlushTimer <= 0 && this._feverPopupAccumCount > 0) {
                const lbl =
                    this._feverPopupAccumCount >= 2
                        ? `+${this._feverPopupAccumScore} 吸尘×${this._feverPopupAccumCount}!`
                        : `+${this._feverPopupAccumScore}`;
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
                this._audio.playPickup(false);
                this._activeModal = m;
                if (m === 'quests') ensureDailyQuests(this._model.profile);
            },
            onSetRoomTab: (tab) => {
                this._audio.playPickup(false);
                this._roomTab = tab;
                this._roomPage = 0;
            },
            onSetRoomPage: (page) => {
                this._audio.playPickup(false);
                this._roomPage = page;
            },
            onSetCodexPage: (page) => {
                this._audio.playPickup(false);
                this._codexPage = page;
            },
            onSelectLoadoutSlot: (slot) => {
                this._audio.playPickup(false);
                this._selectedLoadoutSlot = slot;
            },
            onEquipLoadoutProp: (prop) => this._handleEquipLoadoutProp(prop),
            onReturnTitle: () => {
                this._audio.setVacuumLoop(false);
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
                this._model.declineClutchRevive();
                this._processModelEvents();
            },
            onClaimDoubleCoins: () => this._handleDoubleCoinsAd(),
            onSelectTheme: (id) => this._handleSelectTheme(id),
            onToggleAutoRotate: () => {
                this._model.profile.autoRotateThemes = !this._model.profile.autoRotateThemes;
                this._audio.playPickup(false);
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
            this._model.onPointerDown(x, y);
            this._processModelEvents();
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
                this._model.startLevel(this._model.profile.currentLevel, undefined, { mode: 'campaign', startFeverBuff: true });
                this._showToast('开局 60% 狂热冲刺已就绪！点一串即满吸尘！');
            });
            return;
        }
        this._audio.playPickup(true);
        this._activeModal = 'none';
        this._victoryRevealSec = 0;
        this._model.startLevel(this._model.profile.currentLevel, undefined, { mode: 'campaign' });
        if (this._model.ddaAssistLevel >= 2) {
            this._showToast('暖心护航已触发：+6秒倒计时 & +15% 狂热助力，一定能过！');
        } else if (this._model.ddaAssistLevel === 1) {
            this._showToast('暖心护航：本关已加时 +3秒并优化关键件层级，稳住必胜！');
        } else if (this._model.blueprint.isFiesta) {
            this._showToast('超级杂物节！开局 +35% 狂热 & 1.5× 金币！');
        } else if (this._model.level === 3) {
            this._showToast('新机制：点击「木托盘」抽走底座，上方杂物雪崩散开！');
        } else if (this._model.level === 4) {
            this._showToast('策略困难关：优先清空顶部「急单筐」奖 +5s，享 1.25× 金币！');
        } else if (this._model.level === 9) {
            this._showToast('高能精英关：连点撕开 X 型重胶带，享 1.4× 金币！');
        }
    }

    private _startDailyChallenge(): void {
        this._audio.playPickup(true);
        this._activeModal = 'none';
        this._victoryRevealSec = 0;
        this._model.startLevel(5, undefined, { mode: 'daily' });
        this._showToast('每日同图限时挑战！通关享 1.6× 金币！');
    }

    private _togglePause(): void {
        if (this._model.phase !== 'play' && this._model.phase !== 'paused') return;
        this._model.togglePause();
        this._audio.setVacuumLoop(this._model.phase === 'play' && this._model.isFeverActive());
    }

    private _toggleMute(): void {
        this._model.profile.muted = !this._model.profile.muted;
        this._audio.setMuted(this._model.profile.muted);
        this._saveProfile();
    }

    private _toggleBgm(): void {
        this._model.profile.bgmEnabled = !this._model.profile.bgmEnabled;
        this._audio.setBgmEnabled(this._model.profile.bgmEnabled);
        this._saveProfile();
    }

    private _toggleHaptics(): void {
        this._model.profile.hapticsEnabled = !this._model.profile.hapticsEnabled;
        if (this._model.profile.hapticsEnabled) {
            this._platform.vibrateShort('light');
        }
        this._saveProfile();
    }

    private _vibrate(type: 'light' | 'medium' | 'heavy'): void {
        if (!this._model.profile.hapticsEnabled) return;
        this._platform.vibrateShort(type);
    }

    private _restartCurrentLevel(): void {
        this._audio.setVacuumLoop(false);
        this._audio.playPickup(false);
        this._victoryRevealSec = 0;
        this._model.startLevel(this._model.level, undefined, { mode: this._model.mode });
        if (this._model.ddaAssistLevel >= 2) {
            this._showToast('暖心护航：已加时 +6秒 & +15% 狂热助力，一鼓作气过关！');
        } else if (this._model.ddaAssistLevel === 1) {
            this._showToast('暖心护航：已加时 +3秒并抬升关键件，再试一次！');
        }
    }

    private _startNextLevel(): void {
        this._audio.setVacuumLoop(false);
        this._audio.playPickup(true);
        this._victoryRevealSec = 0;
        this._model.startLevel(this._model.level + 1, undefined, { mode: 'campaign' });
        this._saveProfile();
    }

    private _handlePropButton(kind: PropKind): void {
        if (this._model.phase !== 'play' || this._activeModal !== 'none') return;
        if (this._model.props[kind] > 0) {
            const ok = this._model.useProp(kind);
            if (!ok && kind === 'vacuum' && this._model.isFeverActive()) {
                this._showToast('狂热吸尘进行中，稍后再使用！');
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
                this._showToast('救援成功！+15秒 + 狂热吸尘开启！');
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
            this._saveProfile();
            this._showToast(`图鉴宝箱已领取 +${reward} 金币！`);
        }
    }

    private _handleClaimDailyGift(): void {
        const reward = claimDailyFreeGift(this._model.profile);
        if (reward > 0) {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast(`每日免费福利 +${reward} 金币已到账！`);
        }
    }

    private _handleEquipLoadoutProp(prop: PropKind): void {
        const changed = equipPropToLoadout(this._model.profile, prop, this._selectedLoadoutSlot);
        if (changed) {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast(`已将「${PROP_CATALOG[prop].labelZh}」装备至槽位 ${this._selectedLoadoutSlot + 1}！`);
        } else {
            this._audio.playPickup(false);
            this._showToast(`「${PROP_CATALOG[prop].labelZh}」已在当前道具栏中！`);
        }
    }

    private _handleClaimDailyQuest(questId: string): void {
        const reward = claimDailyQuest(this._model.profile, questId);
        if (reward > 0) {
            this._audio.playUnlockChime();
            this._saveProfile();
            this._showToast(`任务赏金已领取 +${reward} 金币！`);
        } else {
            this._audio.playWrong();
        }
    }

    private _handleClaimDailyAllBonus(): void {
        const reward = claimDailyAllQuestBonus(this._model.profile);
        if (reward > 0) {
            this._audio.playVictoryFanfare();
            this._saveProfile();
            this._showToast(`黄金大宝箱开启！+${reward} 金币已到账！`);
        } else {
            this._audio.playWrong();
            this._showToast('先完成并领取全部 3 项日常任务即可开启！');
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
        for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            switch (ev.type) {
                case 'pickup':
                    this._audio.playPickup(ev.isAnchor);
                    this._vibrate('light');
                    if (ev.isAnchor) {
                        this._spawnParticles(ev.x, ev.y + 8, '#FDE68A', 5, false);
                    }
                    if (ev.isAnchor && ev.chainSize > 1) {
                        this._spawnFloat(ev.x, ev.y - 38, `连锁 ×${ev.chainSize}!`, '#FEF08A', '#78350F', 24);
                    }
                    break;
                case 'item_blocked':
                    this._audio.playUnbind();
                    this._vibrate('light');
                    this._spawnFloat(ev.x, ev.y - 26, '先移开上方杂物!', '#FCA5A5', '#7F1D1D', 19);
                    break;
                case 'hold_park':
                    this._audio.playUnbind();
                    break;
                case 'hold_danger':
                    this._audio.playUrgentTick();
                    this._vibrate('medium');
                    this._shakeMag = Math.max(this._shakeMag, 5);
                    break;
                case 'hold_flush':
                    this._audio.playFlickWhoosh();
                    this._vibrate(ev.clutchSave ? 'heavy' : 'light');
                    this._spawnFloat(
                        DESIGN_W * 0.5,
                        LAYOUT.holdBarY - 26,
                        ev.clutchSave ? `绝境清槽 ×${ev.count}!` : `暂存槽自动装箱 ×${ev.count}!`,
                        '#FEF08A',
                        ev.clutchSave ? '#991B1B' : '#065F46',
                        ev.clutchSave ? 27 : 22
                    );
                    break;
                case 'hold_clear':
                    this._audio.playFlickWhoosh();
                    this._spawnFloat(
                        DESIGN_W * 0.5,
                        LAYOUT.holdBarY - 26,
                        ev.reason === 'fever' ? `狂热清槽 ×${ev.count}!` : `一键清槽 ×${ev.count}!`,
                        '#FEF08A',
                        '#78350F',
                        25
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
                    if (ev.isCross) {
                        this._spawnFloat(ev.x, ev.y - 22, '撕开一层! 再点破封!', '#FEF08A', '#991B1B', 20);
                    }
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
                        ev.isCross ? '重胶带破封! +120 +10%狂热!' : '胶带撕开! +80',
                        '#FEF08A',
                        ev.isCross ? '#991B1B' : '#92400E',
                        ev.isCross ? 24 : 22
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
                        LAYOUT.deskTop + 56,
                        `急单达成! +${ev.bonusSec}s · +20%狂热!`,
                        '#FEF08A',
                        '#991B1B',
                        27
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
                    this._audio.playPop(ev.combo);
                    const catCol = CATEGORY_MAP[ev.category].accentHex;
                    this._spawnParticles(ev.x, ev.y, catCol, 7, ev.combo >= 4);
                    if (this._model.isFeverActive()) {
                        // Coalesce ultra-rapid Fever vacuum score bursts into clean escalating golden callouts!
                        this._feverPopupAccumScore += ev.score;
                        this._feverPopupAccumCount++;
                        this._feverPopupLastX = ev.x;
                        this._feverPopupLastY = ev.y;
                        this._feverPopupFlushTimer = 0.16;
                    } else {
                        this._spawnFloat(ev.x, ev.y - 18, `+${ev.score}`, '#FFFFFF', '#2B1B12', ev.combo >= 6 ? 25 : 20);
                    }
                    break;
                }
                case 'combo_tier':
                    this._comboBanner.active = true;
                    this._comboBanner.label = ev.label;
                    this._comboBanner.color = ev.color;
                    this._comboBanner.combo = ev.combo;
                    this._comboBanner.t = 0;
                    this._comboBanner.dur = 1.05;
                    break;
                case 'bin_land': {
                    const col = CATEGORY_MAP[ev.category].primaryHex;
                    this._spawnParticles(ev.x, ev.y - 10, col, 6, true);
                    break;
                }
                case 'bin_cleared': {
                    this._audio.playBinClearedChord();
                    this._vibrate('medium');
                    const spec = CATEGORY_MAP[ev.category];
                    this._spawnParticles(ev.x, ev.y - 8, '#FACC15', 16, true);
                    this._spawnParticles(ev.x, ev.y - 8, spec.accentHex, 10, true);
                    const coinTag = ev.bonusCoins > 0 ? ` +${ev.bonusCoins}金` : '';
                    this._spawnFloat(ev.x, ev.y + 44, `${spec.shortZh}箱满封! +${ev.bonusScore}${coinTag}`, '#FEF08A', '#78350F', 22);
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
                    this._audio.setVacuumLoop(true);
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 10);
                    this._spawnFloat(DESIGN_W * 0.5, LAYOUT.deskTop + 95, '狂热吸尘开启！', '#FEF08A', '#92400E', 32);
                    break;
                case 'fever_end':
                    this._audio.setVacuumLoop(false);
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
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 10);
                    const spec = CATEGORY_MAP[ev.category];
                    this._spawnParticles(DESIGN_W * 0.5, 620, spec.accentHex, 24, true);
                    this._spawnFloat(DESIGN_W * 0.5, 580, `分类风暴! 吸入 ${ev.count} 件!`, '#FEF08A', '#581C87', 28);
                    break;
                }
                case 'magnet_surge': {
                    this._audio.playRainbowStorm();
                    this._audio.playMagnetClink();
                    this._vibrate('heavy');
                    this._shakeMag = Math.max(this._shakeMag, 12);
                    const bin = this._model.getBin('daily');
                    for (let k = 0; k < ev.targets.length; k++) {
                        this._spawnMagnetArc(bin.centerX, bin.centerY, ev.targets[k].x, ev.targets[k].y);
                    }
                    this._spawnFloat(DESIGN_W * 0.5, 580, `超级磁暴! 横扫 ${ev.count} 件金属!`, '#FEF08A', '#78350F', 28);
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
                    this._audio.setVacuumLoop(false);
                    this._audio.playVictoryFanfare();
                    this._vibrate('heavy');
                    this._victoryRevealSec = 0;
                    this._saveProfile();
                    for (let k = 0; k < 3; k++) {
                        this._spawnParticles(180 + k * 180, 420, k === 1 ? '#FACC15' : '#34D399', 14, true);
                    }
                    break;
                case 'clutch_revive':
                    this._audio.setVacuumLoop(false);
                    this._audio.playWrong();
                    break;
                case 'fail':
                    this._audio.setVacuumLoop(false);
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

    private _updateVfx(dt: number): void {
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
            this._model.combo = 7;
            this._model.comboTimerSec = 2.8;
            this._model.score = 1490;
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
            this._model.pointerDown = true;
            this._model.pointerX = 360;
            this._model.pointerY = 660;
            this._spawnFloat(360, 560, '+450 吸尘×3!', '#FEF08A', '#2B1B12', 27);
            this._model.phase = 'play';
        } else if (q.includes('showcase=hold_danger')) {
            this._model.profile.equippedTheme = 'cafe';
            this._model.profile.equippedCompanion = 'desk_cat';
            this._model.startLevel(4, 7777);
            this._model.combo = 5;
            this._model.comboTimerSec = 2.6;
            this._model.score = 920;
            // Populate 5/6 Hold Bar slots (1 slot left -> crimson danger alert!)
            const inactiveCat = (['tech', 'clothing', 'daily'] as const).find(
                (c) => this._model.findActiveBoxSlotForCategory(c) < 0
            ) ?? 'daily';
            const picks = this._model.items.filter((it) => it.category === inactiveCat && !it.isAnchor && it.chainId === null).slice(0, 5);
            for (const p of picks) {
                const idx = this._model.items.indexOf(p);
                if (idx >= 0) this._model.items.splice(idx, 1);
                this._model.holdSlots.push({ uid: p.id + 9000, item: p, category: p.category, arrived: true, popAnim: 0 });
            }
            if (this._model.activeBoxes[0]) {
                this._model.activeBoxes[0].landedCount = Math.max(1, this._model.activeBoxes[0].capacity - 2);
                this._model.activeBoxes[0].assignedCount = this._model.activeBoxes[0].landedCount;
            }
            this._model.phase = 'play';
        } else if (q.includes('showcase=revive_hold')) {
            this._model.profile.equippedTheme = 'warm_oak';
            this._model.startLevel(4, 7777);
            const picks = this._model.items.filter((it) => !it.isAnchor && it.chainId === null).slice(0, 6);
            for (const p of picks) {
                const idx = this._model.items.indexOf(p);
                if (idx >= 0) this._model.items.splice(idx, 1);
                this._model.holdSlots.push({ uid: p.id + 9000, item: p, category: p.category, arrived: true, popAnim: 0 });
            }
            this._model.failReason = 'hold_full';
            this._model.phase = 'revive';
        } else if (q.includes('showcase=victory')) {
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
            this._model.phase = 'victory';
        } else {
            this._model.startLevel(4, 7777);
            this._model.levelIntroTimer = 0;
            if (this._model.activeBoxes[0]) {
                this._model.activeBoxes[0].landedCount = 2;
                this._model.activeBoxes[0].assignedCount = 2;
                this._model.activeBoxes[0].recentItems = [
                    { type: 'usb_cable', colorPrimary: '#38BDF8' },
                    { type: 'mouse', colorPrimary: '#E0F2FE' },
                ];
            }
            if (this._model.activeBoxes[1]) {
                this._model.activeBoxes[1].landedCount = 1;
                this._model.activeBoxes[1].assignedCount = 1;
                this._model.activeBoxes[1].recentItems = [{ type: 'sock', colorPrimary: '#FB7185' }];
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
