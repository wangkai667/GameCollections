import { BaseGameEntry } from '../../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../../framework/interfaces/IPlatformAdapter';
import { IUpdatable } from '../../framework/interfaces/IUpdatable';
import { SynthProfile } from '../../framework/resource/AudioManager';
import { TextureAtlasManager } from '../../framework/resource/TextureAtlasManager';
import { FloatTextPool } from '../../framework/ui/FloatTextPool';
import { SCREEN_RESIZE_EVENT, ScreenMetrics } from '../../framework/ui/ScreenAdapter';
import { ScreenShake } from '../../framework/ui/ScreenShake';
import {
    ActiveSkillUiState,
    BountyDef,
    rollThreeMutations,
    RunMutationDef,
    STANDARD_BOUNTIES,
    ZoneDef,
} from '../models/GameplayDepthTypes';
import {
    ComputedStats,
    IncrementalTheme,
    RunSummaryData,
    SkillNodeDef,
} from '../models/IncrementalTypes';
import {
    createStandardAchievements,
    MetaProgressModel,
    RelicDef,
} from '../models/MetaProgressModel';
import { SaveModel } from '../models/SaveModel';
import { BaseStatDefaults, SkillTreeModel } from '../models/SkillTreeModel';
import { AchievementToastView } from '../views/AchievementToastView';
import { HudSnapshot, HudView } from '../views/HudView';
import { MetaDrawerModalView, MetaDrawerTab } from '../views/MetaDrawerModalView';
import { PauseOverlayView } from '../views/PauseOverlayView';
import { PrestigeModalView } from '../views/PrestigeModalView';
import { RunDraftModalView } from '../views/RunDraftModalView';
import { RunSummaryModalView } from '../views/RunSummaryModalView';
import { StarMapView } from '../views/StarMapView';

export interface RunFrameOutput {
    timeRemaining: number;
    timeMax: number;
    combo: number;
    comboDecayRatio: number;
    unitBadgeLabel: string;
    bossActive: boolean;
    bossName: string;
    bossHp: number;
    bossMaxHp: number;
    bossShieldRatio: number;
    earnedPrimary: number;
    earnedSecondary: number;
    earnedRare: number;
    targetsBroken: number;
    specialsBroken: number;
    skillsCast: number;
    wavesCleared: number;
    peakCombo: number;
    overdriveActive: boolean;
    overdriveRatio: number;
    focusActive: boolean;
    focusCharge: number;
    skills: ActiveSkillUiState[];
    inResonanceZone: boolean;
    activeBuffs: string[];
    flashColor?: string;
    eventBanner?: string;
    finished: boolean;
    bossDefeated: boolean;
    bossHpRatio: number;
}

export interface IHarvestWorld {
    readonly container: Laya.Sprite;
    resize(width: number, height: number): void;
    onTexturesLoaded?(): void;
    startRun(
        stats: ComputedStats,
        bossMode: boolean,
        bossTier: number,
        zone: ZoneDef,
        startWithOverdrive: boolean,
        runNumber: number
    ): void;
    grantContinueTime(seconds: number): void;
    triggerSkill(slotIndex: number): boolean;
    triggerOverdrive(): boolean;
    applyMutation(mutation: RunMutationDef): void;
    setPointerTarget(x: number, y: number, active: boolean): void;
    setFocusCommand(active: boolean): void;
    releaseFocusBurst(): boolean;
    onPrimaryAction?(x: number, y: number): boolean;
    onSecondaryAction?(x: number, y: number): boolean;
    onPointerSwipe?(x: number, y: number, vx: number, vy: number, speed: number): void;
    update(dt: number): RunFrameOutput;
    dispose(): void;
}

type FlowPhase = 'playing' | 'summary' | 'starmap' | 'prestige';

const COMBO_MILESTONES = [10, 25, 50, 100, 200];

export abstract class ActiveIncrementalEntry extends BaseGameEntry implements IUpdatable {
    public readonly theme: IncrementalTheme;
    public readonly tree: SkillTreeModel;
    public readonly meta: MetaProgressModel;
    public readonly zones: readonly ZoneDef[];
    public readonly save: SaveModel;
    public readonly textures: TextureAtlasManager;
    public readonly floatTexts: FloatTextPool;
    public readonly shake: ScreenShake;

    private _world!: IHarvestWorld;
    private _hud!: HudView;
    private _starMap!: StarMapView;
    private _summaryModal!: RunSummaryModalView;
    private _draftModal!: RunDraftModalView;
    private _prestigeModal!: PrestigeModalView;
    private _metaDrawer!: MetaDrawerModalView;
    private _pauseOverlay!: PauseOverlayView;
    private _toast!: AchievementToastView;

    private _phase: FlowPhase = 'playing';
    private _pointerDown = false;
    private _hasEverDragged = false;
    private _lastBossMode = false;
    private _bossContinuedThisRun = false;
    private _lastSummary: RunSummaryData | null = null;
    private _lastFrame: RunFrameOutput | null = null;

    // Mid-run Roguelite Draft state
    private _lastDraftWave = 0;
    private readonly _pickedMutationIds = new Set<string>();
    private readonly _pickedMutationNames: string[] = [];

    // Keyboard & Focus Command state
    private readonly _keys = new Set<string>();
    private _kbdX = 640;
    private _kbdY = 360;
    private _focusActive = false;
    private _lastMilestoneHit = 0;
    private _lastUrgentSec = -1;

    private _keyDownHandler: ((e: KeyboardEvent) => void) | null = null;
    private _keyUpHandler: ((e: KeyboardEvent) => void) | null = null;
    private _contextMenuHandler: ((e: MouseEvent) => void) | null = null;
    private _visHandler: (() => void) | null = null;
    private _lastPointerX = 640;
    private _lastPointerY = 360;
    private _lastPointerTs = 0;

    constructor(
        stageRoot: Laya.Sprite,
        adapter: IPlatformAdapter,
        theme: IncrementalTheme,
        nodes: readonly SkillNodeDef[],
        baseStats: BaseStatDefaults,
        relics: readonly RelicDef[],
        zones: readonly ZoneDef[],
        audioProfile: SynthProfile
    ) {
        super(stageRoot, adapter);
        this.theme = theme;
        this.zones = zones;
        this.tree = new SkillTreeModel(nodes, baseStats);
        this.meta = new MetaProgressModel(createStandardAchievements(theme.title), relics);
        this.save = new SaveModel(theme.gameId, this.platform);
        this.textures = new TextureAtlasManager();
        this.floatTexts = new FloatTextPool(56);
        this.shake = new ScreenShake();
        this.audio.setProfile(audioProfile);
    }

    protected getTextureManifest(): Record<string, string> {
        return {};
    }

    protected abstract createWorld(): IHarvestWorld;

    protected override onInit(): void {
        this.save.loadInto(this.tree, this.meta);
        this._applySettings();

        this._world = this.createWorld();
        this.ui.gameLayer.addChild(this._world.container);
        this.ui.gameLayer.addChild(this.floatTexts.layer);

        // Preload art-directed PNG/JPG texture atlas asynchronously (gracefully no-ops in headless Node tests)
        this.textures.preload(this.getTextureManifest()).then(() => {
            this._world.onTexturesLoaded?.();
            if (this._starMap && this._starMap.visible) {
                this._starMap.redraw();
            }
        });

        this._hud = new HudView(this.theme, this.platform, this.audio, {
            onOpenStarMap: () => this._enterStarMap(),
            onOpenMetaDrawer: () => this._openMetaDrawer('settings'),
            onTriggerSkill: (idx) => this._triggerSkill(idx),
            onTriggerSecondary: () => this._triggerSecondaryAction(),
            onTriggerOverdrive: () => this._triggerOverdrive(),
            onToggleMode: () => {
                this.platform.togglePreviewMode();
                this._refreshCurrentUI();
            },
            onToggleMute: () => {
                this.meta.settings.sfxEnabled = this.audio.muted;
                this._applySettings();
                this._saveAll();
                this._refreshCurrentUI();
            },
        });

        this._starMap = new StarMapView(this.theme, this.tree, this.audio, this.platform, {
            onStartRun: (bossMode) => this._startRun(bossMode),
            onNodePurchased: () => {
                this.meta.recordUpgradeBought(1);
                this._checkAchievements();
                this._saveAll();
            },
            onOpenPrestige: () => this._openPrestige(),
            onOpenMetaDrawer: () => this._openMetaDrawer('relics'),
            onCycleZone: () => this._cycleZone(),
            onToggleEndless: () => {
                this.meta.endlessMode = !this.meta.endlessMode;
                this._saveAll();
            },
            onToggleMode: () => {
                this.platform.togglePreviewMode();
            },
            onRequestOverdriveTrial: () => {
                this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                    if (ok) {
                        this.tree.overdriveTrialReady = true;
                        this._saveAll();
                        this._starMap.redraw();
                    }
                });
            },
            getZoneInfo: () => ({
                zone: this._getCurrentZone(),
                unlockedMax: this._getMaxUnlockedZoneIndex(),
            }),
            getBountyBanner: () => this._formatBountyBanner(null),
            isEndlessMode: () => this.meta.endlessMode,
        }, this.textures);

        this._summaryModal = new RunSummaryModalView(this.theme, this.platform, this.audio, {
            onContinueUpgrade: () => this._enterStarMap(),
            onQuickRestart: () => this._startRun(this._lastBossMode),
            onWatchDoubleAd: () => this._handleDoubleRewardAd(),
            onWatchBossContinueAd: () => this._handleBossContinueAd(),
        });

        this._draftModal = new RunDraftModalView(this.theme, this.audio, (mutation) => {
            this._pickedMutationIds.add(mutation.id);
            this._pickedMutationNames.push(`${mutation.icon}${mutation.name}`);
            this._world.applyMutation(mutation);
            this.time.paused = false;
            if (mutation.rarity === 'mythic') this.audio.playMythicDraft();
            this._hud.showMilestone(`${mutation.icon} 词条生效：${mutation.name}`, mutation.color);
            this._hud.triggerFlash(mutation.color, 0.22);
        });

        this._prestigeModal = new PrestigeModalView(this.theme, this.audio, {
            onConfirmAscend: () => this._confirmAscend(),
            onCancel: () => {
                this._prestigeModal.hide();
                this._phase = 'starmap';
            },
        });

        this._metaDrawer = new MetaDrawerModalView(this.theme, this.tree, this.meta, this.audio, {
            onClose: () => {
                this._metaDrawer.hide();
                this.time.paused = false;
                this._refreshCurrentUI();
            },
            onSettingsChanged: () => {
                this._applySettings();
                this._saveAll();
            },
            onRelicEquipped: () => {
                this._saveAll();
            },
            onExportSave: () => this.save.exportSaveCode(this.tree, this.meta),
            onImportSave: (code) => {
                const ok = this.save.importSaveCode(code, this.tree, this.meta);
                if (ok) {
                    this._applySettings();
                    this._refreshCurrentUI();
                }
                return ok;
            },
            onResetSave: () => {
                this.save.clear();
                this.tree.resources = { primary: 0, secondary: 0, rare: 0, prestigeCores: 0 };
                this.tree.levels = {};
                this.tree.runCount = 0;
                this.tree.bossTier = 1;
                this.tree.prestigeCount = 0;
                this.tree.totalEarnedPrimary = 0;
                this.tree.overdriveTrialReady = false;
                this.tree.loadSnapshot({ levels: {} });
                this.meta.resetProgress();
                this._metaDrawer.hide();
                this.time.paused = false;
                this._startRun(false);
            },
        }, this.zones);

        this._pauseOverlay = new PauseOverlayView(this.theme, this.audio, () => {
            this._pauseOverlay.hide();
            this.time.paused = false;
            this.audio.setBackgroundPaused(false);
        });

        this._toast = new AchievementToastView(this.theme);

        this.ui.registerView('hud', this._hud, 'hud');
        this.ui.registerView('starmap', this._starMap, 'modal');
        this.ui.registerView('summary', this._summaryModal, 'modal');
        this.ui.registerView('draft', this._draftModal, 'modal');
        this.ui.registerView('prestige', this._prestigeModal, 'modal');
        this.ui.registerView('meta_drawer', this._metaDrawer, 'modal');
        this.ui.registerView('pause_overlay', this._pauseOverlay, 'modal');
        this.ui.registerView('toast', this._toast, 'modal');

        this.events.on<ScreenMetrics>(SCREEN_RESIZE_EVENT, (m) => {
            this._world.resize(m.width, m.height);
            this.ui.resizeAll(m.width, m.height);
        });

        const { width, height } = this.screen.metrics;
        this._kbdX = width * 0.5;
        this._kbdY = height * 0.5;
        this._world.resize(width, height);
        this.ui.resizeAll(width, height);

        this._bindInput();
        this._bindLifecyclePause();
        this.loop.register(this);
    }

    protected override onStart(): void {
        this._startRun(false);
    }

    private _getMaxUnlockedZoneIndex(): number {
        const cleared = Math.max(this.meta.lifetime.highestBossCleared, this.tree.bossTier - 1);
        let maxIdx = 0;
        for (const z of this.zones) {
            if (cleared >= z.unlockBossTier) maxIdx = Math.max(maxIdx, z.index);
        }
        return Math.min(this.zones.length - 1, maxIdx);
    }

    private _getCurrentZone(): ZoneDef {
        const maxIdx = this._getMaxUnlockedZoneIndex();
        const idx = Math.max(0, Math.min(maxIdx, this.meta.selectedZoneIndex));
        this.meta.selectedZoneIndex = idx;
        return this.zones[idx] ?? this.zones[0];
    }

    private _cycleZone(): void {
        const maxIdx = this._getMaxUnlockedZoneIndex();
        if (maxIdx === 0) {
            this.audio.playUiError();
            return;
        }
        this.meta.selectedZoneIndex = (this.meta.selectedZoneIndex + 1) % (maxIdx + 1);
        this._saveAll();
    }

    private _getCurrentBounty(): BountyDef {
        return STANDARD_BOUNTIES[this.meta.bountyIndex % STANDARD_BOUNTIES.length];
    }

    private _getBountyCurrentValue(bounty: BountyDef, frame: RunFrameOutput | null): number {
        if (!frame) return 0;
        switch (bounty.metric) {
            case 'combo':
                return frame.peakCombo;
            case 'specials':
                return frame.specialsBroken;
            case 'skills':
                return frame.skillsCast;
            case 'waves':
                return frame.wavesCleared;
            case 'broken':
            default:
                return frame.targetsBroken;
        }
    }

    private _formatBountyBanner(frame: RunFrameOutput | null): string {
        const b = this._getCurrentBounty();
        const cur = this._getBountyCurrentValue(b, frame);
        const progress = frame ? ` (${Math.min(cur, b.target)}/${b.target})` : '';
        return `🎯 悬赏：${b.title}${progress}  →  +${b.rewardPrimary} / +${b.rewardRare}稀有`;
    }

    private _checkBountyCompletion(frame: RunFrameOutput): void {
        const b = this._getCurrentBounty();
        const cur = this._getBountyCurrentValue(b, frame);
        if (cur >= b.target) {
            const mult = 1 + Math.floor(this.meta.bountiesCompleted / STANDARD_BOUNTIES.length) * 1.5;
            const p = Math.round(b.rewardPrimary * mult);
            const s = Math.round(b.rewardSecondary * mult);
            const r = Math.round(b.rewardRare * mult);
            this.tree.addRunRewards(p, s, r);
            this.meta.bountyIndex += 1;
            this.meta.bountiesCompleted += 1;
            this.audio.playAchievement();
            this._hud.showMilestone(`🎯 悬赏达成！+${p} 主资源 +${r} 稀有`, this.theme.accentSecondary);
            this._hud.triggerFlash(this.theme.accentSecondary, 0.18);
            this._saveAll();
        }
    }

    private _applySettings(): void {
        const s = this.meta.settings;
        this.audio.setMuted(!s.sfxEnabled);
        this.audio.setBgmMuted(!s.bgmEnabled);
        this.floatTexts.reducedMode = s.reducedFloatText;
    }

    private _saveAll(): void {
        this.save.save(this.tree, this.meta);
    }

    private _checkAchievements(): void {
        const newly = this.meta.evaluateAchievements(this.tree.getTotalUpgradeLevels());
        for (const a of newly) {
            this._toast.enqueue(a);
            this.audio.playAchievement();
            this.platform.unlockAchievement(`${this.theme.gameId}_${a.id}`);
        }
    }

    private _openMetaDrawer(tab: MetaDrawerTab): void {
        if (this._phase === 'playing') {
            this.time.paused = true;
            this._focusActive = false;
            this._world.setFocusCommand(false);
        }
        this._metaDrawer.openTab(tab);
    }

    private _bindLifecyclePause(): void {
        if (typeof document !== 'undefined') {
            this._visHandler = () => {
                if (document.hidden) {
                    this.audio.setBackgroundPaused(true);
                    if (this._phase === 'playing' && !this._metaDrawer.visible && !this._draftModal.visible) {
                        this.time.paused = true;
                        this._focusActive = false;
                        this._pointerDown = false;
                        this._world.setFocusCommand(false);
                        this._pauseOverlay.show();
                    }
                } else {
                    if (!this._pauseOverlay.visible) {
                        this.audio.setBackgroundPaused(false);
                    }
                }
            };
            document.addEventListener('visibilitychange', this._visHandler);
        }
    }

    private _triggerSecondaryAction(): void {
        if (this._phase !== 'playing' || this.time.paused || this._draftModal.visible) return;
        this._world.onSecondaryAction?.(this._kbdX, this._kbdY);
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, (e: Laya.Event) => {
            this.audio.unlock();
            if (this._phase !== 'playing' || this.time.paused || this._metaDrawer.visible || this._draftModal.visible) return;
            this._pointerDown = true;
            this._hasEverDragged = true;
            this._focusActive = true;
            const offset = this.screen.metrics.isPortrait ? -44 : 0;
            this._kbdX = e.stageX;
            this._kbdY = e.stageY + offset;
            this._lastPointerX = this._kbdX;
            this._lastPointerY = this._kbdY;
            this._lastPointerTs = Date.now();
            this._world.setPointerTarget(this._kbdX, this._kbdY, true);
            this._world.setFocusCommand(true);
            // Immediate active primary strike / drill slam / circuit detonation on every click!
            this._world.onPrimaryAction?.(this._kbdX, this._kbdY);
        });

        Laya.stage.on(Laya.Event.RIGHT_MOUSE_DOWN, this, (e: Laya.Event) => {
            this.audio.unlock();
            if (this._phase !== 'playing' || this.time.paused || this._metaDrawer.visible || this._draftModal.visible) return;
            this._hasEverDragged = true;
            this._kbdX = e.stageX;
            this._kbdY = e.stageY;
            this._world.setPointerTarget(this._kbdX, this._kbdY, true);
            this._triggerSecondaryAction();
        });

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, (e: Laya.Event) => {
            if (this._phase !== 'playing' || this.time.paused || this._metaDrawer.visible || this._draftModal.visible) return;
            const isMobile = this.screen.metrics.isPortrait;
            if (!isMobile || this._pointerDown) {
                if (this._pointerDown) this._hasEverDragged = true;
                const offset = isMobile ? -44 : 0;
                const nx = e.stageX;
                const ny = e.stageY + offset;
                const now = Date.now();
                const dtSec = Math.max(0.008, (now - this._lastPointerTs) / 1000);
                const dx = nx - this._lastPointerX;
                const dy = ny - this._lastPointerY;
                const dist = Math.hypot(dx, dy);
                if (dist >= 6) {
                    const vx = dx / dtSec;
                    const vy = dy / dtSec;
                    const speed = dist / dtSec;
                    this._world.onPointerSwipe?.(nx, ny, vx, vy, speed);
                    this._lastPointerX = nx;
                    this._lastPointerY = ny;
                    this._lastPointerTs = now;
                }
                this._kbdX = nx;
                this._kbdY = ny;
                this._world.setPointerTarget(this._kbdX, this._kbdY, true);
            }
        });

        const releasePointer = () => {
            if (this._pointerDown && this._phase === 'playing' && !this.time.paused) {
                this._pointerDown = false;
                this._focusActive = false;
                this._world.setFocusCommand(false);
                if (this._world.releaseFocusBurst()) {
                    this.audio.playBurst();
                    this.shake.addTrauma(0.24);
                    this._hud.triggerFlash(this.theme.accentColor, 0.16);
                }
            } else {
                this._pointerDown = false;
                this._focusActive = false;
            }
        };

        Laya.stage.on(Laya.Event.MOUSE_UP, this, releasePointer);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, releasePointer);

        if (typeof window !== 'undefined') {
            this._contextMenuHandler = (ev: MouseEvent) => {
                if (this._phase === 'playing') ev.preventDefault();
            };
            window.addEventListener('contextmenu', this._contextMenuHandler);

            this._keyDownHandler = (ev: KeyboardEvent) => {
                this._keys.add(ev.code);
                if (this._draftModal.visible) {
                    if (ev.code === 'Digit1') this._draftModal.pickByIndex(0);
                    else if (ev.code === 'Digit2') this._draftModal.pickByIndex(1);
                    else if (ev.code === 'Digit3') this._draftModal.pickByIndex(2);
                    return;
                }
                if (this._metaDrawer.visible) {
                    if (ev.code === 'Escape') {
                        this._metaDrawer.hide();
                        this.time.paused = false;
                    }
                    return;
                }
                if (ev.code === 'KeyQ' && this._phase === 'playing' && !this.time.paused) {
                    this._triggerSkill(0);
                } else if (ev.code === 'KeyE' && this._phase === 'playing' && !this.time.paused) {
                    this._triggerSkill(1);
                } else if (ev.code === 'KeyR' && this._phase === 'playing' && !this.time.paused) {
                    this._triggerSkill(2);
                } else if ((ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyF') && this._phase === 'playing' && !this.time.paused) {
                    this._triggerSecondaryAction();
                } else if (ev.code === 'KeyJ') {
                    if (this._phase === 'playing' && !this.time.paused && !this._focusActive) {
                        this._focusActive = true;
                        this._world.setFocusCommand(true);
                    }
                } else if (ev.code === 'Space') {
                    if (this._phase === 'playing' && !this.time.paused) {
                        this._triggerOverdrive();
                    } else if (this._phase === 'summary') {
                        this._enterStarMap();
                    } else if (this._phase === 'starmap') {
                        this._startRun(false);
                    }
                } else if (ev.code === 'KeyR' && (this._phase === 'summary' || this._phase === 'starmap')) {
                    this._startRun(this._lastBossMode);
                } else if (ev.code === 'Escape' && this._phase === 'playing') {
                    this._enterStarMap();
                }
            };
            this._keyUpHandler = (ev: KeyboardEvent) => {
                this._keys.delete(ev.code);
                if (ev.code === 'KeyJ') {
                    if (this._phase === 'playing' && this._focusActive) {
                        this._focusActive = false;
                        this._world.setFocusCommand(false);
                        if (this._world.releaseFocusBurst()) {
                            this.audio.playBurst();
                            this.shake.addTrauma(0.24);
                        }
                    }
                }
            };
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
        }
    }

    private _startRun(bossMode: boolean): void {
        this._phase = 'playing';
        this.time.paused = false;
        this._lastBossMode = bossMode;
        this._bossContinuedThisRun = false;
        this._lastSummary = null;
        this._lastMilestoneHit = 0;
        this._lastUrgentSec = -1;
        this._lastDraftWave = 0;
        this._pickedMutationIds.clear();
        this._pickedMutationNames.length = 0;
        this._focusActive = false;
        this._pointerDown = false;

        this._starMap.hide();
        this._summaryModal.hide();
        this._draftModal.hide();
        this._prestigeModal.hide();
        this._metaDrawer.hide();
        this._pauseOverlay.hide();
        this._hud.show();
        this.floatTexts.clear();
        this.shake.reset();
        this.audio.setBgmIntensity(bossMode ? 2 : 1);

        const stats = this.tree.computeStats(this.meta);
        const baseZone = this._getCurrentZone();
        const modEff = this.meta.getActiveModifierEffect();
        const zone: ZoneDef =
            modEff.count > 0 && !bossMode
                ? {
                      ...baseZone,
                      hpMult: baseZone.hpMult * modEff.hpMult,
                      rewardMult: baseZone.rewardMult * modEff.rewardMult,
                      specialRateBonus: baseZone.specialRateBonus + 0.08 * modEff.count,
                  }
                : baseZone;
        if (modEff.timePenaltySec > 0 && !bossMode) {
            stats.runDurationBonus = Math.max(-10, stats.runDurationBonus - modEff.timePenaltySec);
        }

        const useTrialOverdrive = this.tree.overdriveTrialReady;
        if (useTrialOverdrive) {
            this.tree.overdriveTrialReady = false;
        }

        this.tree.runCount += 1;
        this._kbdX = this.screen.metrics.width * 0.5;
        this._kbdY = this.screen.metrics.height * 0.5;
        this._world.startRun(stats, bossMode, this.tree.bossTier, zone, useTrialOverdrive, this.tree.runCount);
        if (modEff.count > 0 && !bossMode) {
            this._hud.showMilestone(
                `☠ 高难词缀 ×${modEff.count} 生效（收益 ×${modEff.rewardMult.toFixed(1)}）`,
                this.theme.accentSecondary
            );
        }
        this._saveAll();
    }

    private _enterStarMap(): void {
        this._phase = 'starmap';
        this.time.paused = false;
        this._focusActive = false;
        this._world.setFocusCommand(false);
        this._hud.hide();
        this._summaryModal.hide();
        this._draftModal.hide();
        this._prestigeModal.hide();
        this._pauseOverlay.hide();
        this.audio.setBgmIntensity(0);
        this._starMap.show();
    }

    private _openPrestige(): void {
        const gain = this.tree.computePrestigeGain();
        if (gain <= 0) return;
        this._phase = 'prestige';
        const nextTotal = this.tree.resources.prestigeCores + gain;
        this._prestigeModal.openWith({
            gainCores: gain,
            currentCores: this.tree.resources.prestigeCores,
            nextGlobalMultiplier: 1 + nextTotal * 0.35,
        });
    }

    private _confirmAscend(): void {
        const gained = this.tree.ascend();
        if (gained > 0) {
            this.meta.recordPrestige();
            this.meta.selectedZoneIndex = 0;
            this.audio.playPrestige();
            this._checkAchievements();
            this._saveAll();
        }
        this._prestigeModal.hide();
        this._enterStarMap();
    }

    private _triggerSkill(slotIndex: number): void {
        if (this._phase !== 'playing' || this.time.paused || this._draftModal.visible) return;
        if (this._world.triggerSkill(slotIndex)) {
            if (slotIndex === 2) {
                this.audio.playDomainSkill();
                this.shake.addTrauma(0.55);
                this._hud.triggerFlash('#FDE047', 0.28);
            } else {
                this.audio.playBurst();
                this.shake.addTrauma(0.32);
                this._hud.triggerFlash(slotIndex === 0 ? this.theme.accentColor : this.theme.accentSecondary, 0.18);
            }
        }
    }

    private _triggerOverdrive(): void {
        if (this._phase !== 'playing' || this.time.paused || this._draftModal.visible) return;
        const stats = this.tree.computeStats(this.meta);
        const unlocked = this.platform.isSteamMode
            ? stats.flags.has('steam_overdrive') || this.tree.getTotalUpgradeLevels() >= 3
            : stats.flags.has('overdrive');
        if (!unlocked) return;
        if (this._world.triggerOverdrive()) {
            this.audio.playOverdrive();
            this.shake.addTrauma(0.5);
            this._hud.triggerFlash(this.theme.accentSecondary, 0.3);
            this._hud.showMilestone('⚡ 超载爆发 OVERDRIVE!', this.theme.accentSecondary);
        }
    }

    private _finishRun(frame: RunFrameOutput): void {
        this._phase = 'summary';
        this._focusActive = false;
        this._world.setFocusCommand(false);
        this._draftModal.hide();
        this.audio.setBgmIntensity(0);

        this.tree.addRunRewards(frame.earnedPrimary, frame.earnedSecondary, frame.earnedRare);
        const clearedBossTier = frame.bossDefeated ? this.tree.bossTier : 0;
        if (frame.bossDefeated) {
            this.tree.bossTier += 1;
            this.audio.playBossBreak();
            // Auto-select newly unlocked Zone!
            const maxZ = this._getMaxUnlockedZoneIndex();
            if (maxZ > this.meta.selectedZoneIndex) {
                this.meta.selectedZoneIndex = maxZ;
            }
        } else {
            this.audio.playWaveClear();
        }

        this.meta.recordRun(frame.earnedPrimary, frame.targetsBroken, frame.peakCombo, clearedBossTier, frame.wavesCleared);
        this._checkAchievements();
        this._saveAll();

        const canContinue =
            frame.bossActive &&
            !frame.bossDefeated &&
            !this._bossContinuedThisRun &&
            frame.bossHpRatio <= 0.45;

        this._lastSummary = {
            runNumber: this.tree.runCount,
            earnedPrimary: Math.round(frame.earnedPrimary),
            earnedSecondary: Math.round(frame.earnedSecondary),
            earnedRare: Math.round(frame.earnedRare),
            targetsBroken: frame.targetsBroken,
            peakCombo: frame.peakCombo,
            bossAttempted: frame.bossActive,
            bossDefeated: frame.bossDefeated,
            bossHpRatio: frame.bossHpRatio,
            canBossContinue: canContinue,
            doubled: false,
            stageLabel: `${this._getCurrentZone().name} · ${this.tree.getStageLabel()}`,
        };
        this._summaryModal.openWith(this._lastSummary);
    }

    private _handleDoubleRewardAd(): void {
        if (!this._lastSummary || this._lastSummary.doubled) return;
        this.platform.requestRewardAd('run_double').then((ok) => {
            if (!ok || !this._lastSummary) return;
            this.tree.addRunRewards(
                this._lastSummary.earnedPrimary,
                this._lastSummary.earnedSecondary,
                this._lastSummary.earnedRare
            );
            this._lastSummary.earnedPrimary *= 2;
            this._lastSummary.earnedSecondary *= 2;
            this._lastSummary.earnedRare *= 2;
            this._lastSummary.doubled = true;
            this.audio.playUpgrade(8);
            this._saveAll();
            this._summaryModal.redraw();
        });
    }

    private _handleBossContinueAd(): void {
        if (!this._lastSummary || !this._lastSummary.canBossContinue) return;
        this.platform.requestRewardAd('boss_continue').then((ok) => {
            if (!ok) return;
            this._bossContinuedThisRun = true;
            this._summaryModal.hide();
            this._phase = 'playing';
            this.audio.setBgmIntensity(2);
            this._world.grantContinueTime(10);
            this.audio.playOverdrive();
            this._hud.showMilestone('⏱ 绝杀续时 +10s！', this.theme.bossBarFill);
        });
    }

    private _refreshCurrentUI(): void {
        if (this._phase === 'summary') this._summaryModal.redraw();
        if (this._phase === 'starmap') this._starMap.redraw();
        if (this._phase === 'playing' && this._lastFrame) {
            this._renderHud(this._lastFrame, 0.016);
        }
    }

    private _renderHud(frame: RunFrameOutput, dt: number): void {
        const stats = this.tree.computeStats(this.meta);
        const overdriveReady =
            !frame.overdriveActive &&
            (this.platform.isSteamMode
                ? stats.flags.has('steam_overdrive') || this.tree.getTotalUpgradeLevels() >= 3
                : stats.flags.has('overdrive'));

        const relic = this.meta.getEquippedRelic();
        const buffs: string[] = [];
        if (relic) buffs.push(`[${relic.name}]`);
        for (const mName of this._pickedMutationNames) buffs.push(mName);
        for (const b of frame.activeBuffs) buffs.push(b);

        const zone = this._getCurrentZone();

        const snap: HudSnapshot = {
            resources: {
                primary: this.tree.resources.primary + frame.earnedPrimary,
                secondary: this.tree.resources.secondary + frame.earnedSecondary,
                rare: this.tree.resources.rare + frame.earnedRare,
                prestigeCores: this.tree.resources.prestigeCores,
            },
            unitBadgeLabel: frame.unitBadgeLabel,
            timeRemaining: frame.timeRemaining,
            timeMax: frame.timeMax,
            combo: frame.combo,
            comboDecayRatio: frame.comboDecayRatio,
            stageLabel: this.tree.getStageLabel(),
            bossActive: frame.bossActive,
            bossName: frame.bossName,
            bossHp: frame.bossHp,
            bossMaxHp: frame.bossMaxHp,
            bossShieldRatio: frame.bossShieldRatio,
            overdriveReady,
            overdriveActive: frame.overdriveActive,
            overdriveRatio: frame.overdriveRatio,
            focusActive: frame.focusActive,
            focusCharge: frame.focusCharge,
            skills: frame.skills,
            zoneLabel: `${zone.name} (×${zone.rewardMult.toFixed(1)})`,
            bountyLabel: this._formatBountyBanner(frame),
            inResonanceZone: frame.inResonanceZone,
            activeBuffs: buffs,
            showTouchHint: !this._hasEverDragged && this.tree.runCount <= 2,
        };
        this._hud.render(snap, dt);
    }

    private _updateKeyboardFlight(dt: number): void {
        let vx = 0;
        let vy = 0;
        if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) vx -= 1;
        if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) vx += 1;
        if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) vy -= 1;
        if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) vy += 1;
        if (vx === 0 && vy === 0) return;

        this._hasEverDragged = true;
        const inv = vx !== 0 && vy !== 0 ? 0.7071 : 1;
        const speed = 560;
        this._kbdX = Math.max(24, Math.min(this.screen.metrics.width - 24, this._kbdX + vx * inv * speed * dt));
        this._kbdY = Math.max(76, Math.min(this.screen.metrics.height - 24, this._kbdY + vy * inv * speed * dt));
        this._world.setPointerTarget(this._kbdX, this._kbdY, true);
    }

    public update(dt: number, unscaledDt: number): void {
        this._toast.update(unscaledDt);

        if (this._phase === 'playing') {
            if (this.time.paused || this._metaDrawer.visible || this._draftModal.visible) return;
            this._updateKeyboardFlight(unscaledDt);
            const frame = this._world.update(dt);
            this._lastFrame = frame;

            const highIntensity = frame.bossActive || frame.overdriveActive || frame.combo >= 25 || frame.inResonanceZone;
            this.audio.setBgmIntensity(highIntensity ? 2 : 1);

            if (frame.flashColor) this._hud.triggerFlash(frame.flashColor, 0.22);
            if (frame.eventBanner) this._hud.showMilestone(frame.eventBanner, this.theme.accentSecondary);

            this._checkBountyCompletion(frame);

            // Endless Mode wave-clear time extension + Roguelite Draft trigger
            if (!frame.bossActive && !frame.finished && frame.wavesCleared > this._lastDraftWave) {
                if (this.meta.endlessMode) {
                    const addSec = Math.max(3.0, 7.0 - frame.wavesCleared * 0.35);
                    this._world.grantContinueTime(frame.timeRemaining + addSec);
                    this._hud.showMilestone(`∞ 无尽第 ${frame.wavesCleared} 波突破！+${addSec.toFixed(1)}s`, '#C084FC');
                }
                const shouldDraft = this.meta.endlessMode
                    ? frame.wavesCleared === 1 || frame.wavesCleared % 2 === 0
                    : frame.wavesCleared === 1 ||
                      frame.wavesCleared === 2 ||
                      frame.wavesCleared === 4 ||
                      frame.wavesCleared === 6;
                this._lastDraftWave = frame.wavesCleared;
                if (shouldDraft && frame.timeRemaining > 2.5) {
                    this.time.paused = true;
                    this._focusActive = false;
                    this._world.setFocusCommand(false);
                    this._draftModal.openChoices(
                        rollThreeMutations(this._pickedMutationIds, frame.wavesCleared),
                        frame.wavesCleared
                    );
                }
            }

            for (const m of COMBO_MILESTONES) {
                if (frame.combo >= m && this._lastMilestoneHit < m) {
                    this._lastMilestoneHit = m;
                    this.audio.playComboMilestone(m);
                    this._hud.showMilestone(`COMBO x${m} 狂潮爆发！`, this.theme.accentSecondary);
                    this._hud.triggerFlash(this.theme.accentSecondary, 0.14);
                    break;
                }
            }
            if (frame.combo === 0) this._lastMilestoneHit = 0;

            const ceilSec = Math.ceil(frame.timeRemaining);
            if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== this._lastUrgentSec) {
                this._lastUrgentSec = ceilSec;
                this.audio.playTimerTick(ceilSec);
            }

            this.floatTexts.update(unscaledDt);
            if (this.meta.settings.shakeEnabled) {
                this.shake.update(unscaledDt, 13);
                this.ui.gameLayer.pos(this.shake.offsetX, this.shake.offsetY);
            } else {
                this.shake.reset();
                this.ui.gameLayer.pos(0, 0);
            }
            this._renderHud(frame, unscaledDt);

            if (frame.finished) {
                this.ui.gameLayer.pos(0, 0);
                this._finishRun(frame);
            }
        } else if (this._phase === 'summary') {
            this._summaryModal.update(unscaledDt);
        } else if (this._phase === 'starmap') {
            this._starMap.update(unscaledDt);
        } else if (this._phase === 'prestige') {
            this._prestigeModal.update(unscaledDt);
        }
    }

    protected override onDispose(): void {
        this.loop.unregister(this);
        if (typeof window !== 'undefined') {
            if (this._keyDownHandler) window.removeEventListener('keydown', this._keyDownHandler);
            if (this._keyUpHandler) window.removeEventListener('keyup', this._keyUpHandler);
            if (this._contextMenuHandler) window.removeEventListener('contextmenu', this._contextMenuHandler);
        }
        if (typeof document !== 'undefined' && this._visHandler) {
            document.removeEventListener('visibilitychange', this._visHandler);
        }
        Laya.stage.offAllCaller(this);
        this._world.dispose();
        this.floatTexts.dispose();
    }
}
