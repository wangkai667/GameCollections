/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》 — Modular Commercial Release Orchestrator (v2.0).
 *
 * Targets: TapTap Android (Pure IAA) & WeChat / Douyin MiniGame (Pure IAA, 9:16 Portrait Primary + 16:9 Landscape).
 * Coordinates:
 * - Deterministic pure-TS combat & meta engine (`MageTowerModel`)
 * - ID-bound per-kind 3D scene & true 3D skins (`MageTowerScene3D`)
 * - Dual-orientation responsive viewport (`MageTowerViewport`)
 * - Touch-safe unified input (`MageTowerInput`)
 * - Background-safe dynamic audio (`MageTowerAudio`)
 * - Privacy-gated commercial telemetry (`MageTowerTelemetry`)
 * - Commercial HUD & Modals (`MageTowerHudRenderer`, `MageTowerModalsRenderer`)
 */

import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter, RewardAdPlacement } from '../framework/interfaces/IPlatformAdapter';
import { ProfileStore } from '../framework/mvp/ProfileStore';
import { createCommercialBridge, ISteamTapTapBridge } from '../framework/mvp/Stage6Commercial';
import { chamferPath } from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { MageTowerAudio } from './MageTowerAudio';
import {
    consumeAdQuota,
    createDefaultMtProfile,
    formatCompactNumber,
    getAdRemainingToday,
    getTodayDayKey,
    isWorldUnlocked,
    MT_BOON_MAP,
    MT_CHECKPOINT_KEY,
    MT_LABS,
    MT_LEGACY_PROFILE_KEY,
    MT_PRIVACY_VERSION,
    MT_PROFILE_KEY,
    MT_PROFILE_VERSION,
    MT_WORLDS,
    MtAchievementId,
    MtAdSlotId,
    MtGameMode,
    MtProfileData,
    MtRunCheckpoint,
    MtUpgradeId,
    normalizeMtProfile,
} from './MageTowerConfig';
import { MageTowerHudRenderer, MtHudContext, MtLobbyModal, MtPhase, SmiteBolt2D } from './MageTowerHudRenderer';
import { MageTowerInput } from './MageTowerInput';
import { MageTowerModalsRenderer, MtModalContext } from './MageTowerModalsRenderer';
import {
    buyOrEquipSkin,
    buyOrEquipSpireSkin,
    claimDailyQuest,
    claimSeasonTier,
    computeOfflineSouls,
    MageTowerModel,
    mergeProfilesSafely,
    MT_FIXED_DT,
    MT_MAX_FRAME_DT,
    MtEnemy,
    MtRunePullItem,
    MtTargetPriority,
    pullRunesGacha,
    speedUpLabJob,
    startLabResearch,
    switchRunePreset,
    tickLabQueue,
    toggleEquipRune,
    unlockLabAssistant,
    unlockNextRuneSlot,
    upgradeSkillTreeNode,
    upgradeWorkshopNode,
} from './MageTowerModel';
import { MageTowerScene3D } from './MageTowerScene3D';
import { MageTowerTelemetry } from './MageTowerTelemetry';
import { MT_THEME, MtUiDraw, UiFeedbackState, UiHitRegion } from './MageTowerUiKit';
import { MageTowerViewport } from './MageTowerViewport';

export class MageTowerGameEntry extends BaseGameEntry {
    private _scene3d!: MageTowerScene3D;
    private _vp!: MageTowerViewport;
    private _hud!: Laya.Sprite;
    private _input!: MageTowerInput;

    private readonly _model = new MageTowerModel();
    private readonly _audio = new MageTowerAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _telemetry = new MageTowerTelemetry();
    private readonly _hudRenderer = new MageTowerHudRenderer();
    private readonly _modalsRenderer = new MageTowerModalsRenderer();
    private readonly _bridge: ISteamTapTapBridge = createCommercialBridge();

    private _profile: MtProfileData = createDefaultMtProfile();
    private _pendingCheckpoint: MtRunCheckpoint | null = null;
    private _offlinePending: { elapsedMin: number; souls: number } = { elapsedMin: 0, souls: 0 };

    private _phase: MtPhase = 'title';
    private _selectedMode: MtGameMode = 'campaign';
    private _lobbyModal: MtLobbyModal = 'none';
    private _settingsOpenInBattle = false;
    private _showTelemetry = false;
    private _paused = false;
    private _modalAnim = 0;
    private _time = 0;
    private _accum = 0;
    private _lastLabTickSec = 0;

    private _bufMeteorTimer = 0;
    private _bufFrostTimer = 0;
    private _holdRegionId: string | null = null;
    private _holdElapsed = 0;
    private _holdTickAccum = 0;
    private _pointerX = -100;
    private _pointerY = -100;
    private _hoveredId: string | null = null;
    private _hoveredTooltip = '';
    private readonly _hitRegions: UiHitRegion[] = [];

    private _waveBannerText = '';
    private _waveBannerSub = '';
    private _waveBannerTimer = 0;
    private _waveBannerColor = '#FACC15';
    private _toastText = '';
    private _toastColor = '#FACC15';
    private _toastTimer = 0;
    private _pullFlashTimer = 0;
    private _lastPullResults: MtRunePullItem[] = [];
    private _resetConfirmArmed = false;

    private _runePage = 0;
    private _journeyTab: 'pass' | 'ranks' = 'pass';
    private _wardrobeTab: 'mage' | 'spire' = 'mage';
    private _seasonPage = 0;

    private readonly _smiteBolts: SmiteBolt2D[] = [];
    private _smiteBoltCursor = 0;
    private readonly _projScratch = { x: 0, y: 0, visible: false };

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
        for (let i = 0; i < 10; i++) {
            this._smiteBolts.push({ wx: 0, wz: 0, life: 0, maxLife: 0.24, seed: 0, color: '#38BDF8', thickness: 5.2 });
        }
    }

    protected override onInit(): void {
        VfxDraw.ensureLayaTextMetricsFix();
        this._audio.prefetch();
        this._loadProfileAndCheckpoint();

        this._scene3d = new MageTowerScene3D(this._profile.qualityPref, () => {
            this._telemetry.track('webgl_context_lost');
            this._showToast('图形上下文恢复中，请稍候…', '#F59E0B');
        });
        this._scene3d.applyWorldBiome(this._profile.selectedWorld, true);
        this._scene3d.applyMageSkinVisuals(this._profile.equippedSkin);
        this._scene3d.applySpireSkinVisuals(this._profile.equippedSpireSkin);

        this._vp = new MageTowerViewport(this.root);
        this._hud = new Laya.Sprite();
        this._vp.content.addChild(this._hud);

        this._input = new MageTowerInput(this._vp, {
            onPointerDown: (vx, vy, rawX, rawY) => this._handlePointerDown(vx, vy, rawX, rawY),
            onPointerMove: (vx, vy) => this._updateHover(vx, vy),
            onPointerUp: () => this._handlePointerUp(),
            onKeyDown: (code, preventDefault) => this._handleKeyDown(code, preventDefault),
            onHardwareBack: () => this._handleHardwareBack(),
        });

        // Register WeChat/Douyin subpackage hot-reload hook so models & audio seamlessly appear once subpackages finish!
        (globalThis as { __MT_ON_SUBPACKAGE_READY__?: (kind: 'models' | 'audio') => void }).__MT_ON_SUBPACKAGE_READY__ = (kind) => {
            if (kind === 'models') this._scene3d.loadTripoGlbModelsAsync(true);
            else if (kind === 'audio') this._audio.reloadSubpackageBank();
        };

        const isShowcase = this._handleShowcaseParams();

        // Mandatory China/TapTap/WeChat first-launch Privacy Policy Consent Gate before SDK init!
        if (!isShowcase && (!this._profile.privacyAccepted || this._profile.privacyVersion < MT_PRIVACY_VERSION)) {
            this._lobbyModal = 'privacy';
            this._modalAnim = 1;
        } else {
            this._telemetry.setPrivacyConsent(true);
            this._telemetry.track('app_launch', { portrait: this._vp.isPortrait, channel: this._bridge.sdkChannel });
        }

        this._sync3D(0);
        this._scene3d.loadTripoGlbModelsAsync();
    }

    private _loadProfileAndCheckpoint(): void {
        let local = ProfileStore.load<MtProfileData>(this.platform, MT_PROFILE_KEY, MT_PROFILE_VERSION, () => createDefaultMtProfile());
        // Seamless v1 -> v2 profile migration if existing player had v1 save
        if (local.totalRuns === 0 && local.profileRevision === 1) {
            const legacyRaw = this.platform.getStorage(MT_LEGACY_PROFILE_KEY);
            if (legacyRaw) {
                try {
                    const parsed = JSON.parse(legacyRaw) as { data?: Partial<MtProfileData> };
                    if (parsed?.data) local = normalizeMtProfile(parsed.data);
                } catch {
                    // ignore malformed legacy save
                }
            }
        }
        let merged = normalizeMtProfile(local);

        // Safe cloud save merge (P0 FIX: never overwrites local spending!)
        const cloudRaw = this._bridge.pullCloudSave(MT_PROFILE_KEY);
        if (cloudRaw) {
            try {
                const cloudParsed = normalizeMtProfile(JSON.parse(cloudRaw) as Partial<MtProfileData>);
                merged = mergeProfilesSafely(merged, cloudParsed);
            } catch {
                // ignore malformed cloud cache
            }
        }

        const nativeName = this._bridge.getPlayerDisplayName();
        if (nativeName) merged.playerTag = nativeName;

        this._offlinePending = computeOfflineSouls(merged);
        tickLabQueue(merged);
        this._profile = merged;
        this._audio.setMuted(Boolean(merged.audioMuted));
        this._audio.setVolumes(merged.audioBgmVol, merged.audioSfxVol);

        // Load any interrupted mid-run wave checkpoint
        const cpRaw = this.platform.getStorage(MT_CHECKPOINT_KEY);
        if (cpRaw) {
            try {
                const cp = JSON.parse(cpRaw) as MtRunCheckpoint;
                if (cp && cp.version === 1 && cp.wave >= 1) {
                    this._pendingCheckpoint = cp;
                }
            } catch {
                this.platform.removeStorage(MT_CHECKPOINT_KEY);
            }
        }
        this._saveProfile();
    }

    private _saveProfile(): void {
        const now = Date.now();
        this._profile.lastActiveMs = now;
        this._profile.lastMonotonicWallMs = Math.max(this._profile.lastMonotonicWallMs || 0, now);
        ProfileStore.save(this.platform, MT_PROFILE_KEY, MT_PROFILE_VERSION, this._profile);
        if (this._profile.privacyAccepted) {
            this._bridge.syncCloudSave(MT_PROFILE_KEY, JSON.stringify(this._profile));
            if (this._profile.totalBossKills > 0) {
                const tapRaw = (globalThis as { __TAPTAP_SDK__?: { submitLeaderboard?: (b: string, s: number) => void } }).__TAPTAP_SDK__;
                tapRaw?.submitLeaderboard?.('mt_boss_kills', this._profile.totalBossKills);
            }
        }
        this._updateShareContext();
    }

    private _saveWaveCheckpoint(): void {
        const cp = this._model.exportCheckpoint();
        if (cp) {
            this.platform.setStorage(MT_CHECKPOINT_KEY, JSON.stringify(cp));
            this._pendingCheckpoint = cp;
        }
    }

    private _clearCheckpoint(): void {
        this.platform.removeStorage(MT_CHECKPOINT_KEY);
        this._pendingCheckpoint = null;
    }

    private _updateShareContext(): void {
        const bestWave = Math.max(1, ...this._profile.bestWaveByWorld);
        (globalThis as { __SPIRE_SHARE_CONTEXT__?: { world: number; wave: number; bosses: number } }).__SPIRE_SHARE_CONTEXT__ = {
            world: this._profile.selectedWorld + 1,
            wave: this._phase === 'play' ? this._model.wave : bestWave,
            bosses: this._profile.totalBossKills,
        };
    }

    private _reportUnlockedAchievements(ids: readonly MtAchievementId[]): void {
        if (!ids || ids.length === 0) return;
        for (const id of ids) {
            this.platform.unlockAchievement(id);
            if (this._profile.privacyAccepted) {
                this._bridge.unlockPlatformAchievement(id);
            }
        }
    }

    private _requestRewardedAd(slot: MtAdSlotId, placement: RewardAdPlacement, onSuccess: () => void): void {
        if (getAdRemainingToday(this._profile, slot) <= 0) {
            this._showToast('今日该激励点位次数已达上限，明天再来吧！', '#94A3B8');
            return;
        }
        this._telemetry.track('ad_offer', { slot, placement });
        void this.platform.requestRewardAd(placement).then((ok: boolean) => {
            if (!ok) {
                this._telemetry.track('ad_fail', { slot, placement });
                this._showToast('激励视频未完整播放，暂未发放奖励', '#F87171');
                return;
            }
            consumeAdQuota(this._profile, slot);
            this._telemetry.track('ad_reward', { slot, placement });
            onSuccess();
            this._saveProfile();
        });
    }

    private _showToast(text: string, color = '#FACC15'): void {
        this._toastText = text;
        this._toastColor = color;
        this._toastTimer = 2.0;
    }

    // =========================================================================
    // Main Loop & Combat Event Dispatch
    // =========================================================================

    protected override onStart(): void {
        this.loop.register({
            update: (dt: number) => this._onFrame(dt),
        });
    }

    private _onFrame(dt: number): void {
        const clamped = Math.min(Math.max(0, dt), MT_MAX_FRAME_DT);
        this._time += clamped;

        // Tick real-time Lab Research once per second
        this._lastLabTickSec += clamped;
        if (this._lastLabTickSec >= 1.0) {
            this._lastLabTickSec = 0;
            const done = tickLabQueue(this._profile);
            if (done.length > 0) {
                this._model.markStatsDirty();
                this._saveProfile();
                this._showToast(`炼金研究完成：${MT_LABS.find((l) => l.id === done[0])?.nameZh ?? ''}!`, '#34D399');
                this._audio.playUpgrade();
            }
        }

        if (this._toastTimer > 0) this._toastTimer = Math.max(0, this._toastTimer - clamped);
        if (this._waveBannerTimer > 0) this._waveBannerTimer = Math.max(0, this._waveBannerTimer - clamped);
        if (this._pullFlashTimer > 0) this._pullFlashTimer = Math.max(0, this._pullFlashTimer - clamped);
        if (this._modalAnim < 1) this._modalAnim = Math.min(1, this._modalAnim + clamped * 4.8);

        for (let i = 0; i < this._smiteBolts.length; i++) {
            if (this._smiteBolts[i].life > 0) {
                this._smiteBolts[i].life = Math.max(0, this._smiteBolts[i].life - clamped);
            }
        }

        // Long-press rapid upgrade repeat
        if (this._holdRegionId && this._phase === 'play' && !this._paused) {
            this._holdElapsed += clamped;
            if (this._holdElapsed >= 0.28) {
                this._holdTickAccum += clamped;
                while (this._holdTickAccum >= 0.11) {
                    this._holdTickAccum -= 0.11;
                    const reg = this._hitRegions.find((r) => r.id === this._holdRegionId);
                    if (reg?.onHold) reg.onHold();
                }
            }
        }

        // Fixed-step deterministic combat tick
        if (this._phase === 'play' && !this._paused) {
            if (this._bufMeteorTimer > 0) {
                this._bufMeteorTimer = Math.max(0, this._bufMeteorTimer - clamped);
                if (this._model.castUltMeteor()) {
                    this._bufMeteorTimer = 0;
                    this._processCombatEvents();
                }
            }
            if (this._bufFrostTimer > 0) {
                this._bufFrostTimer = Math.max(0, this._bufFrostTimer - clamped);
                if (this._model.castUltFrost()) {
                    this._bufFrostTimer = 0;
                    this._processCombatEvents();
                }
            }

            this._accum = Math.min(0.12, this._accum + clamped);
            while (this._accum >= MT_FIXED_DT) {
                this._model.step(MT_FIXED_DT, this._profile);
                this._processCombatEvents();
                this._accum -= MT_FIXED_DT;
            }
            if (this._model.pendingBoons.length > 0 && this._phase === 'play') {
                this._phase = 'boon';
                this._modalAnim = 0;
                this._audio.playUpgrade();
            } else if (this._model.awaitingRevive && this._phase === 'play') {
                this._phase = 'revive';
                this._modalAnim = 0;
                this._saveProfile();
            } else if (this._model.runOver && this._phase === 'play') {
                this._enterSummary();
            }
        } else if (this._phase === 'revive') {
            this._model.step(clamped, this._profile);
            if (this._model.runOver) {
                this._enterSummary();
            }
        }

        this._ui.hoveredId = this._hoveredId;
        this._ui.update(
            clamped,
            this._phase === 'title' ? 0 : this._model.gold,
            this._phase === 'title' ? this._profile.souls : this._model.soulsEarned,
            this._phase === 'title' ? this._profile.gems : this._model.gemsEarned
        );
        const curHpRatio = this._model.hp / Math.max(1, this._model.maxHp);
        const hypeActive = this._model.overdriveTimer > 0 || this._model.killStreak >= 10;
        const activeWorldIdx = this._phase === 'title' ? this._profile.selectedWorld : this._model.worldSpec.index;
        this._audio.updateBgm(clamped, this._phase === 'play' && !this._paused, Boolean(this._model.getActiveBoss()), curHpRatio, hypeActive, activeWorldIdx);

        this._sync3D(clamped);
        this._renderAllHud();
    }

    private _enterSummary(): void {
        this._phase = 'summary';
        this._modalAnim = 0;
        this._clearCheckpoint();
        this._saveProfile();
        const s = this._model.summary;
        if (s) {
            this._telemetry.track('run_end', {
                mode: s.mode,
                world: s.worldIndex + 1,
                wave: s.waveReached,
                souls: s.soulsEarned,
                bosses: s.bossesSlain,
                victory: s.victory,
            });
        }
    }

    private _sync3D(dt: number): void {
        const activeWorldIdx = this._phase === 'title' ? this._profile.selectedWorld : this._model.worldSpec.index;
        this._scene3d.applyWorldBiome(activeWorldIdx);
        this._scene3d.sync(
            dt,
            this._time,
            this._phase === 'title',
            this._vp.isPortrait,
            this._paused,
            this._accum,
            this._profile.shakeEnabled,
            activeWorldIdx,
            this._profile.equippedSkin,
            this._model
        );
    }

    private _spawnSmiteBolt(wx: number, wz: number, color = '#38BDF8', thickness = 5.2): void {
        const slot = this._smiteBolts[this._smiteBoltCursor];
        this._smiteBoltCursor = (this._smiteBoltCursor + 1) % this._smiteBolts.length;
        slot.wx = wx;
        slot.wz = wz;
        slot.maxLife = 0.24;
        slot.life = slot.maxLife;
        slot.seed = this._time * 43 + this._smiteBoltCursor * 17.3;
        slot.color = color;
        slot.thickness = thickness;
    }

    private _processCombatEvents(): void {
        for (let i = 0; i < this._model.events.length; i++) {
            const ev = this._model.events[i];
            switch (ev.type) {
                case 'shoot': {
                    this._audio.playShoot();
                    this._scene3d.triggerMageCast(0.55);
                    const yaw = this._scene3d.mageVisualYawRad;
                    this._scene3d.vfx.triggerMuzzleFlash(Math.sin(yaw) * 0.72, 3.68, Math.cos(yaw) * 0.72);
                    break;
                }
                case 'crit':
                    this._audio.playCritCrack();
                    if (ev.x !== undefined && ev.z !== undefined) {
                        const isPyro = ev.label === 'pyro_blast';
                        this._scene3d.spawnSparks(ev.x, 1.1, ev.z, isPyro ? 8 : 3, 'gold');
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.25, ev.z, isPyro ? 1.75 : 1.05);
                        this._scene3d.vfx.spawnHitImpact(ev.x, 1.15, ev.z, isPyro ? 'fire' : 'crit', isPyro ? 1.45 : 1.05);
                        if (isPyro) this._scene3d.vfx.spawnScorchDecal(ev.x, ev.z, 2.8);
                    }
                    break;
                case 'kill':
                    this._audio.playKill(ev.streak ?? 1);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._scene3d.spawnSparks(ev.x, 0.9, ev.z, 5, ev.enemyKind === 'treasure' ? 'gold' : 'purple');
                        this._scene3d.spawnDeathBurst(ev.x, ev.z, ev.enemyKind, ev.knockX, ev.knockZ);
                        this._scene3d.vfx.spawnLootArc(ev.x, ev.z, 'gold');
                        if (Math.random() < 0.35) this._scene3d.vfx.spawnLootArc(ev.x + 0.3, ev.z, 'soul');
                    }
                    break;
                case 'boss_spawn':
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.45);
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, 2.2);
                    this._scene3d.bossTrail = 1;
                    this._audio.playBossAlert();
                    this._waveBannerText = ev.label ?? '世界首领降临！';
                    this._waveBannerSub = this._model.worldSpec.bossTipZh;
                    this._waveBannerColor = '#F43F5E';
                    this._waveBannerTimer = 2.8;
                    break;
                case 'boss_kill':
                    this._scene3d.trauma = 0.85;
                    this._scene3d.fovPunch = 3.6;
                    this._audio.playMeteor();
                    this._bridge.vibrateNative(90, 0.9);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._scene3d.spawnSparks(ev.x, 1.5, ev.z, 18, 'gold');
                        this._scene3d.spawnDeathBurst(ev.x, ev.z, 'boss', ev.knockX, ev.knockZ);
                        this._scene3d.triggerCombatLightFlash(ev.x, 2.2, ev.z, '#FACC15', 3.4, 0.36);
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.8, ev.z, 2.3);
                        this._scene3d.vfx.spawnHitImpact(ev.x, 1.6, ev.z, 'crit', 2.2);
                        this._scene3d.vfx.spawnLootArc(ev.x, ev.z, 'gem');
                        this._scene3d.vfx.spawnLootArc(ev.x + 0.6, ev.z - 0.4, 'soul');
                    }
                    this._waveBannerText = `首领讨伐成功！+${ev.value ?? 16} 绿宝石`;
                    this._waveBannerSub = '已计入首领讨伐榜与季票积分';
                    this._waveBannerColor = '#34D399';
                    this._waveBannerTimer = 2.4;
                    this._telemetry.track('boss_kill', { world: this._model.worldIndex + 1, wave: this._model.wave });
                    this._saveProfile();
                    break;
                case 'flame_ring':
                    this._audio.playFlameRing();
                    this._scene3d.triggerMageCast(0.6, 0.55, 'meteor');
                    this._scene3d.vfx.spawnFlameCrescents(6, this._model.stats.range * 0.8);
                    break;
                case 'meteor':
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.38);
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, 2.6);
                    this._audio.playMeteor();
                    this._bridge.vibrateNative(45, 0.7);
                    this._scene3d.triggerMageCast(1.1, 1.0, 'meteor');
                    for (let bi = 0; bi < this._model.beams.length; bi++) {
                        const b = this._model.beams[bi];
                        if (b.colorHex === '#FBBF24' && b.timer >= b.maxTimer - MT_FIXED_DT * 2) {
                            this._scene3d.vfx.spawnSolarMeteor(b.x, b.z, b.radius);
                            this._scene3d.triggerCombatLightFlash(b.x, 2.0, b.z, '#FB923C', 3.2, 0.32);
                        }
                    }
                    break;
                case 'frost_dome':
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.28);
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, 1.8);
                    this._audio.playFrostDome();
                    this._scene3d.triggerMageCast(0.9, 1.0, 'frost');
                    this._scene3d.triggerCombatLightFlash(0, 2.6, 0, '#38BDF8', 2.8, 0.36);
                    this._scene3d.vfx.spawnFrostShardBurst(16);
                    break;
                case 'shatter':
                    if (ev.label && ev.label.includes('破招')) {
                        this._audio.playGuardBreak();
                    } else {
                        this._audio.playShatter();
                    }
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + (ev.label?.includes('破招') ? 0.42 : 0.24));
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, ev.label?.includes('破招') ? 2.6 : 1.6);
                    this._bridge.vibrateNative(35, 0.72);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._scene3d.spawnSparks(ev.x, 1.25, ev.z, 8, 'cyan');
                        this._scene3d.spawnSparks(ev.x, 1.35, ev.z, 7, 'gold');
                        this._scene3d.triggerCombatLightFlash(ev.x, 1.8, ev.z, '#67E8F9', 3.0, 0.26);
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.45, ev.z, 1.9);
                        this._scene3d.vfx.spawnHitImpact(ev.x, 1.35, ev.z, 'frost', 1.6);
                        this._scene3d.vfx.spawnFrostShardBurst(10, ev.x, ev.z);
                    }
                    break;
                case 'chain':
                    this._audio.playLightning();
                    if (ev.label === 'chain_blast' && ev.x !== undefined && ev.z !== undefined) {
                        this._scene3d.spawnSparks(ev.x, 1.2, ev.z, 8, 'cyan');
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.3, ev.z, 1.65);
                        this._scene3d.vfx.spawnHitImpact(ev.x, 1.25, ev.z, 'frost', 1.4);
                    }
                    break;
                case 'tower_hit':
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.25);
                    this._audio.playTowerHit();
                    this._bridge.vibrateNative(35, 0.6);
                    break;
                case 'guts':
                    this._scene3d.trauma = 0.75;
                    this._scene3d.fovPunch = 3.2;
                    this._audio.playGutsSave();
                    this._scene3d.vfx.spawnFrostShardBurst(18);
                    this._showToast(ev.label ?? '极限锁血！', '#67E8F9');
                    break;
                case 'wave_skip':
                case 'wave_clear':
                    this._saveWaveCheckpoint();
                    if (!this._profile.onboardingDone && this._model.wave >= 3) {
                        this._profile.onboardingDone = true;
                        this._saveProfile();
                    }
                    if (ev.type === 'wave_skip') {
                        this._waveBannerText = ev.label ?? '时空跃迁！';
                        this._waveBannerSub = '直接跳过波次并获得双倍波次赏金';
                        this._waveBannerColor = '#38BDF8';
                        this._waveBannerTimer = 2.0;
                    } else if ((ev.value ?? 0) >= 2 && (ev.value ?? 0) % 5 !== 0) {
                        this._waveBannerText = `第 ${ev.value} 波防守成功`;
                        this._waveBannerSub = this._model.activeSynergyTags[0] ? `共鸣生效：${this._model.activeSynergyTags[0]}` : '波次金币与复利已入账 · 进度已自动保存';
                        this._waveBannerColor = '#FACC15';
                        this._waveBannerTimer = 1.55;
                    }
                    break;
                case 'evolution':
                    this._audio.playEvolutionFanfare();
                    this._scene3d.trauma = 0.65;
                    this._scene3d.fovPunch = 2.8;
                    this._waveBannerText = `✦ ${ev.label ?? '超武觉醒！'}`;
                    this._waveBannerSub = '流派质变达成，伤害与特效全面升维！';
                    this._waveBannerColor = '#FACC15';
                    this._waveBannerTimer = 3.0;
                    this._telemetry.track('evolution_unlock', { label: ev.label ?? '' });
                    break;
                case 'hazard_start':
                case 'hazard_clear':
                case 'treasure_spawn':
                    this._showToast(ev.label ?? '', ev.type === 'treasure_spawn' ? '#FACC15' : '#38BDF8');
                    break;
                case 'achievement':
                    if (ev.achievementIds) this._reportUnlockedAchievements(ev.achievementIds);
                    break;
                case 'upgrade':
                    this._audio.playUpgrade();
                    break;
                case 'smite':
                    this._audio.playLightning();
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.14);
                    this._scene3d.triggerMageCast(0.45);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSmiteBolt(ev.x, ev.z, '#38BDF8', 5.2);
                        this._scene3d.spawnSparks(ev.x, 1.1, ev.z, 7, 'cyan');
                        this._scene3d.triggerCombatLightFlash(ev.x, 1.8, ev.z, '#67E8F9', 2.4, 0.22);
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.25, ev.z, 1.45);
                    }
                    break;
                case 'crystal_spawn':
                    if (ev.x !== undefined && ev.z !== undefined) this._scene3d.spawnSparks(ev.x, 1.3, ev.z, 8, 'cyan');
                    break;
                case 'crystal_shatter':
                    this._audio.playShatter();
                    this._scene3d.trauma = Math.min(1, this._scene3d.trauma + 0.42);
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, 2.4);
                    this._bridge.vibrateNative(50, 0.75);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSmiteBolt(ev.x, ev.z, '#FACC15', 5.8);
                        this._scene3d.spawnSparks(ev.x, 1.4, ev.z, 16, 'gold');
                        this._scene3d.triggerCombatLightFlash(ev.x, 2.0, ev.z, '#FACC15', 2.8, 0.28);
                        this._scene3d.vfx.spawnCritStarburst(ev.x, 1.6, ev.z, 2.1);
                        this._scene3d.vfx.spawnFrostShardBurst(10, ev.x, ev.z);
                        this._scene3d.vfx.spawnLootArc(ev.x, ev.z, 'gold');
                        this._scene3d.vfx.spawnLootArc(ev.x + 0.4, ev.z, 'soul');
                    }
                    this._showToast(ev.label ?? '魔晶破阵！', '#38BDF8');
                    break;
                case 'overdrive':
                    this._audio.playOverdrive();
                    this._scene3d.fovPunch = Math.max(this._scene3d.fovPunch, 2.0);
                    this._scene3d.triggerMageCast(0.7, 0.9, 'meteor');
                    this._waveBannerText = '⚡ 星穹超载触发！';
                    this._waveBannerSub = '攻速 ×1.65 · 暴击率 +25% · 击杀金币 +20%';
                    this._waveBannerColor = '#FACC15';
                    this._waveBannerTimer = 2.0;
                    break;
            }
        }
        this._model.events.length = 0;
    }

    // =========================================================================
    // Rendering Coordinator
    // =========================================================================

    private _registerHit = (
        id: string,
        x: number,
        y: number,
        w: number,
        h: number,
        onClick: () => void,
        opts?: { onHold?: () => void; tooltip?: string }
    ): boolean => {
        this._hitRegions.push({ id, x, y, w, h, onClick, onHold: opts?.onHold, tooltip: opts?.tooltip });
        return this._hoveredId === id;
    };

    private _renderAllHud(): void {
        const g = this._hud.graphics;
        g.clear();
        this._hitRegions.length = 0;

        const W = this._vp.width;
        const H = this._vp.height;

        const hudCtx: MtHudContext = {
            vp: this._vp,
            scene3d: this._scene3d,
            model: this._model,
            profile: this._profile,
            ui: this._ui,
            phase: this._phase,
            selectedMode: this._selectedMode,
            lobbyModal: this._lobbyModal,
            paused: this._paused,
            time: this._time,
            isIaaMode: this.platform.isIaaMode,
            channelLabel: this._bridge.sdkChannel === 'taptap' ? 'TapTap 云存档' : typeof (globalThis as { wx?: unknown }).wx !== 'undefined' ? '微信云存档' : '',
            offlinePending: this._offlinePending,
            pendingCheckpoint: this._pendingCheckpoint,
            smiteBolts: this._smiteBolts,
            registerHit: this._registerHit,
            onSelectMode: (mode) => {
                this._selectedMode = mode;
                this._audio.playUiClick(true);
            },
            onSwitchWorld: (delta) => {
                this._profile.selectedWorld = (this._profile.selectedWorld + MT_WORLDS.length + delta) % MT_WORLDS.length;
                this._scene3d.applyWorldBiome(this._profile.selectedWorld);
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onSwitchAscension: (delta) => {
                const maxA = this._profile.maxAscensionUnlocked;
                if (maxA <= 0) return;
                this._profile.selectedAscension = (this._profile.selectedAscension + maxA + 1 + delta) % (maxA + 1);
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onStartRun: () => this._startBattleRun(),
            onResumeCheckpoint: () => this._resumePendingCheckpoint(),
            onDiscardCheckpoint: () => {
                this._clearCheckpoint();
                this._audio.playUiClick(true);
                this._showToast('已清除中断战局', '#94A3B8');
            },
            onOpenModal: (m) => {
                this._lobbyModal = m;
                this._modalAnim = 0;
                this._resetConfirmArmed = false;
                this._audio.playUiClick(true);
            },
            onToggleMute: () => {
                this._profile.audioMuted = !this._profile.audioMuted;
                this._audio.setMuted(this._profile.audioMuted);
                this._saveProfile();
            },
            onClaimOffline: (doubled) => {
                const baseAmt = this._offlinePending.souls;
                if (baseAmt <= 0) return;
                if (doubled) {
                    this._requestRewardedAd('offline_double', 'run_double', () => {
                        this._profile.souls += baseAmt * 2;
                        this._offlinePending = { elapsedMin: 0, souls: 0 };
                        this._audio.playUpgrade();
                        this._showToast(`激励双倍！领取离线收益 +${baseAmt * 2} 灵魂！`, '#FACC15');
                    });
                } else {
                    this._profile.souls += baseAmt;
                    this._offlinePending = { elapsedMin: 0, souls: 0 };
                    this._audio.playUpgrade();
                    this._showToast(`已领取离线收益 +${baseAmt} 灵魂！`, '#C084FC');
                    this._saveProfile();
                }
            },
            onCastUltMeteor: () => {
                if (this._model.castUltMeteor()) {
                    this._ui.triggerPop('ult_meteor');
                    this._processCombatEvents();
                } else {
                    this._bufMeteorTimer = 0.14;
                    this._ui.triggerWiggle('ult_meteor');
                    this._audio.playUiClick(false);
                }
            },
            onCastUltFrost: () => {
                if (this._model.castUltFrost()) {
                    this._ui.triggerPop('ult_frost');
                    this._processCombatEvents();
                } else {
                    this._bufFrostTimer = 0.14;
                    this._ui.triggerWiggle('ult_frost');
                    this._audio.playUiClick(false);
                }
            },
            onBuyUpgrade: (id: MtUpgradeId, hitId: string) => {
                const bought = this._model.buyUpgrade(id, this._profile);
                if (bought > 0) {
                    this._ui.triggerPop(hitId);
                    this._audio.playUpgrade();
                } else {
                    this._ui.triggerWiggle(hitId);
                    this._audio.playUiClick(false);
                }
            },
            onCycleSpeed: () => {
                const maxSpd = (this._profile.skillLevels.chrono_clock ?? 0) > 0 ? 3 : 2;
                this._model.speedMode = (this._model.speedMode >= maxSpd ? 1 : this._model.speedMode + 1) as 1 | 2 | 3;
                this._audio.playUiClick(true);
            },
            onTogglePause: () => {
                this._paused = !this._paused;
                this._audio.playUiClick(true);
            },
            onToggleAutoBuy: () => {
                this._profile.autoBuyEnabled = !this._profile.autoBuyEnabled;
                this._audio.playUiClick(true);
                this._showToast(this._profile.autoBuyEnabled ? '智能自动升阶：已开启' : '智能自动升阶：已关闭', '#4ADE80');
                this._saveProfile();
            },
            onCycleTargetPrio: () => {
                const next = this._model.cycleTargetPriority();
                const names: Record<MtTargetPriority, string> = { closest: '最近威胁', strongest: '最高生命', boss: '首领精英优先', low_hp: '残血收割' };
                this._audio.playUiClick(true);
                this._showToast(`锁敌策略：${names[next]}`, '#FACC15');
            },
            onSwitchTab: (tab) => {
                this._model.activeTab = tab;
                this._audio.playUiClick(true);
            },
            onSwitchBulk: (bulk) => {
                this._model.bulkMode = bulk;
                this._audio.playUiClick(true);
            },
            onToast: (t, c) => this._showToast(t, c),
        };

        const modalCtx: MtModalContext = {
            vp: this._vp,
            model: this._model,
            profile: this._profile,
            ui: this._ui,
            modalAnim: this._modalAnim,
            time: this._time,
            isIaaMode: this.platform.isIaaMode,
            showTelemetry: this._showTelemetry,
            lastPullResults: this._lastPullResults,
            pullFlashTimer: this._pullFlashTimer,
            runePage: this._runePage,
            journeyTab: this._journeyTab,
            wardrobeTab: this._wardrobeTab,
            seasonPage: this._seasonPage,
            registerHit: this._registerHit,
            onCloseModal: () => {
                if (this._settingsOpenInBattle) this._settingsOpenInBattle = false;
                else this._lobbyModal = 'none';
                this._audio.playUiClick(true);
            },
            onAcceptPrivacy: () => {
                this._profile.privacyAccepted = true;
                this._profile.privacyVersion = MT_PRIVACY_VERSION;
                this._lobbyModal = 'none';
                this._telemetry.setPrivacyConsent(true);
                this._telemetry.track('privacy_accepted', { version: MT_PRIVACY_VERSION });
                this._audio.playUpgrade();
                this._saveProfile();
            },
            onUpgradeWorkshop: (id) => {
                const res = upgradeWorkshopNode(this._profile, id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#FACC15' : '#F87171');
                if (res.ok) {
                    this._telemetry.track('meta_upgrade', { kind: 'workshop', id, lv: res.newLevel });
                    this._saveProfile();
                }
            },
            onUpgradeSkill: (id) => {
                const res = upgradeSkillTreeNode(this._profile, id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.ok ? `升至 Lv.${res.newLevel}!` : res.reasonZh, res.ok ? '#FB923C' : '#F87171');
                if (res.ok) {
                    this._reportUnlockedAchievements(res.newlyUnlocked);
                    this._telemetry.track('meta_upgrade', { kind: 'skill', id, lv: res.newLevel });
                    this._saveProfile();
                }
            },
            onToggleRune: (id) => {
                const res = toggleEquipRune(this._profile, id);
                this._audio.playUiClick(res.ok);
                if (!res.ok) this._showToast(res.reasonZh, '#F87171');
                else this._saveProfile();
            },
            onUnlockRuneSlot: () => {
                const res = unlockNextRuneSlot(this._profile);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                if (res.ok) this._saveProfile();
            },
            onSwitchRunePreset: (idx) => {
                switchRunePreset(this._profile, idx);
                this._audio.playUiClick(true);
                this._showToast(`已切换至符文方案 ${idx + 1}`, '#FACC15');
                this._saveProfile();
            },
            onSetRunePage: (p) => {
                this._runePage = p;
                this._audio.playUiClick(true);
            },
            onPullRune: (count, iaaFree) => {
                if (iaaFree) {
                    if (this._profile.dailySupplyDay === getTodayDayKey()) return;
                    this._requestRewardedAd('daily_supply', 'overdrive_trial', () => {
                        this._profile.dailySupplyDay = getTodayDayKey();
                        const res = pullRunesGacha(this._profile, 5, Math.random, true);
                        this._lastPullResults = res.results;
                        this._pullFlashTimer = 1.2;
                        this._reportUnlockedAchievements(res.newlyUnlocked);
                        this._audio.playUpgrade();
                        this._showToast('已领取每日视频补给 · 免费 5 连符文！', '#FACC15');
                    });
                    return;
                }
                const res = pullRunesGacha(this._profile, count);
                if (res.ok) {
                    this._lastPullResults = res.results;
                    this._pullFlashTimer = 1.2;
                    this._reportUnlockedAchievements(res.newlyUnlocked);
                    this._telemetry.track('rune_pull', { count });
                    this._audio.playUpgrade();
                    this._saveProfile();
                } else {
                    this._audio.playUiClick(false);
                    this._showToast(res.reasonZh, '#F87171');
                }
            },
            onStartLab: (id) => {
                const res = startLabResearch(this._profile, id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#38BDF8' : '#F87171');
                if (res.ok) this._saveProfile();
            },
            onUnlockLabAssistant: () => {
                const res = unlockLabAssistant(this._profile);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                if (res.ok) this._saveProfile();
            },
            onSpeedUpLab: (slotIdx) => {
                this._requestRewardedAd('lab_speedup', 'overdrive_trial', () => {
                    const res = speedUpLabJob(this._profile, slotIdx);
                    if (res.ok) {
                        this._model.markStatsDirty();
                        this._audio.playUpgrade();
                        this._showToast(res.completed.length > 0 ? '加速完成！研究已立即生效！' : '研究进度已加速 2 小时！', '#34D399');
                    }
                });
            },
            onSetJourneyTab: (t) => {
                this._journeyTab = t;
                this._audio.playUiClick(true);
            },
            onSetSeasonPage: (p) => {
                this._seasonPage = p;
                this._audio.playUiClick(true);
            },
            onClaimQuest: (id) => {
                const res = claimDailyQuest(this._profile, id);
                if (res.ok) {
                    this._audio.playUpgrade();
                    this._showToast(`悬赏已领：+${res.gems} 钻 +${res.souls} 魂 +35 季票XP！`, '#34D399');
                    this._saveProfile();
                }
            },
            onClaimSeasonTier: (tier) => {
                const res = claimSeasonTier(this._profile, tier);
                this._audio.playUiClick(res.ok);
                this._showToast(res.labelZh, res.ok ? '#FACC15' : '#F87171');
                if (res.ok) this._saveProfile();
            },
            onSetWardrobeTab: (t) => {
                this._wardrobeTab = t;
                this._audio.playUiClick(true);
            },
            onSelectMageSkin: (id) => {
                const res = buyOrEquipSkin(this._profile, id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                if (res.ok) {
                    this._scene3d.applyMageSkinVisuals(this._profile.equippedSkin);
                    this._saveProfile();
                }
            },
            onSelectSpireSkin: (id) => {
                const res = buyOrEquipSpireSkin(this._profile, id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                if (res.ok) {
                    this._scene3d.applySpireSkinVisuals(this._profile.equippedSpireSkin);
                    this._saveProfile();
                }
            },
            onChooseBoon: (id) => {
                if (this._model.chooseBoon(id)) {
                    this._phase = 'play';
                    this._audio.playUpgrade();
                    this._processCombatEvents();
                    this._telemetry.track('boon_pick', { id, wave: this._model.wave });
                    this._saveWaveCheckpoint();
                }
            },
            onRerollBoons: (viaAd) => {
                if (!viaAd) {
                    if (this._model.rerollPendingBoons()) {
                        this._audio.playUiClick(true);
                        this._showToast('已免费刷新本轮祝福！', '#38BDF8');
                    }
                    return;
                }
                this._requestRewardedAd('boon_reroll', 'overdrive_trial', () => {
                    if (this._model.rerollPendingBoons()) {
                        this._audio.playUpgrade();
                        this._showToast('已通过激励视频刷新祝福！', '#FACC15');
                    }
                });
            },
            onRevive: () => {
                const doRevive = () => {
                    if (this._model.reviveWithShield()) {
                        this._phase = 'play';
                        this._processCombatEvents();
                        this._showToast('圣盾满血复活！继续守塔！', '#38BDF8');
                    }
                };
                if (this.platform.isIaaMode) {
                    this._requestRewardedAd('revive', 'boss_continue', doRevive);
                } else {
                    doRevive();
                }
            },
            onDeclineRevive: () => {
                this._model.declineRevive(this._profile);
                this._enterSummary();
            },
            onDoubleSoulsAd: () => {
                const s = this._model.summary;
                if (!s || s.doubledByAd) return;
                this._requestRewardedAd('run_double', 'run_double', () => {
                    const extra = this._model.applyAdDoubleSouls(this._profile);
                    if (extra > 0) {
                        this._audio.playUpgrade();
                        this._showToast(`灵魂收益已翻倍！额外 +${formatCompactNumber(extra)} 灵魂`, '#C084FC');
                    }
                });
            },
            onCopyRecordCode: (code) => {
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(`星穹魔塔战绩码 ${code}`).catch(() => {});
                }
                this._showToast(`已复制战绩码：${code}`, '#FACC15');
                this._audio.playUiClick(true);
            },
            onSummaryHome: () => {
                this._phase = 'title';
                this._lobbyModal = 'workshop';
                this._modalAnim = 0;
                this._audio.playUiClick(true);
            },
            onSummaryRetry: () => this._startBattleRun(),
            onResumePause: () => {
                this._paused = false;
                this._audio.playUiClick(true);
            },
            onOpenBattleSettings: () => {
                this._settingsOpenInBattle = true;
                this._modalAnim = 0;
                this._audio.playUiClick(true);
            },
            onRetreatRun: () => {
                this._paused = false;
                this._model.finishRun(this._profile, false);
                this._enterSummary();
            },
            onSetBgmVol: (v) => {
                this._profile.audioBgmVol = v;
                this._profile.audioMuted = false;
                this._audio.setMuted(false);
                this._audio.setVolumes(this._profile.audioBgmVol, this._profile.audioSfxVol);
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onSetSfxVol: (v) => {
                this._profile.audioSfxVol = v;
                this._profile.audioMuted = false;
                this._audio.setMuted(false);
                this._audio.setVolumes(this._profile.audioBgmVol, this._profile.audioSfxVol);
                this._audio.playUpgrade();
                this._saveProfile();
            },
            onToggleShake: () => {
                this._profile.shakeEnabled = !this._profile.shakeEnabled;
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onSetQuality: (q) => {
                this._profile.qualityPref = q;
                this._scene3d.vfx.qualityMode = q;
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onCycleAutoBuyPreset: (preset) => {
                this._profile.autoBuyPreset = preset;
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onToggleLocale: () => {
                this._profile.locale = this._profile.locale === 'zh' ? 'en' : 'zh';
                this._audio.playUiClick(true);
                this._saveProfile();
            },
            onSyncCloudNow: () => {
                this._saveProfile();
                this._showToast('云存档与战绩已安全同步！', '#34D399');
                this._audio.playUpgrade();
            },
            onToggleTelemetry: () => {
                this._showTelemetry = !this._showTelemetry;
                this._audio.playUiClick(true);
            },
            onOpenPrivacyViewer: () => {
                this._settingsOpenInBattle = false;
                this._phase = 'title';
                this._lobbyModal = 'privacy';
                this._modalAnim = 0;
            },
            onExportSaveCode: () => {
                const payload = btoa(unescape(encodeURIComponent(JSON.stringify(this._profile))));
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(payload).catch(() => {});
                }
                this._showToast('已复制本地存档备份码至剪贴板！', '#34D399');
                this._audio.playUpgrade();
            },
            onResetProfile: () => {
                if (!this._resetConfirmArmed) {
                    this._resetConfirmArmed = true;
                    this._showToast('再次点击「清空本地存档」将永久重置进度！', '#EF4444');
                    this._audio.playUiClick(false);
                    return;
                }
                this._resetConfirmArmed = false;
                this._clearCheckpoint();
                ProfileStore.reset(this.platform, MT_PROFILE_KEY);
                this._profile = createDefaultMtProfile();
                this._profile.privacyAccepted = true;
                this._profile.privacyVersion = MT_PRIVACY_VERSION;
                this._saveProfile();
                this._lobbyModal = 'none';
                this._showToast('本地存档已清空重置', '#94A3B8');
            },
        };

        if (this._phase === 'title') {
            this._hudRenderer.renderLobby(g, hudCtx);
            if (this._lobbyModal !== 'none') {
                this._modalsRenderer.renderLobbyModal(g, this._lobbyModal, modalCtx);
            }
        } else {
            this._hudRenderer.renderBattleOverlay3DTo2D(g, hudCtx);
            this._hudRenderer.renderBattleHud(g, hudCtx);
            if (this._phase === 'boon') this._modalsRenderer.renderBoonModal(g, modalCtx);
            else if (this._phase === 'revive') this._modalsRenderer.renderReviveModal(g, modalCtx);
            else if (this._phase === 'summary') this._modalsRenderer.renderSummaryModal(g, modalCtx);
            else if (this._settingsOpenInBattle) this._modalsRenderer.renderSettingsModal(g, modalCtx);
            else if (this._paused) this._modalsRenderer.renderPauseModal(g, modalCtx);
        }

        // Dynamic Top Clearance Y so Wave Banner, Toast & Telemetry NEVER collide with Boss HP or Slam Bar!
        const activeBoss = this._phase === 'play' ? this._model.getActiveBoss() : null;
        let topClearY = this._vp.isPortrait ? Math.max(8, this._vp.safeTop) + 96 : 62;
        if (activeBoss) {
            topClearY += 56;
            if (activeBoss.bossSlamWindup > 0 || (activeBoss.bossArchetype === 'void_weaver' && this._model.hasActiveVoidObelisk()) || (activeBoss.bossCryoArmor ?? 0) > 0) {
                topClearY += 32;
            }
        } else if (this._phase === 'play' && this._model.hazardActiveLabel) {
            topClearY += 34;
        }
        if (this._phase === 'play') topClearY += 32; // clear active boon badges / streak row

        // Non-blocking Wave / Evolution Celebration Banner
        if (this._waveBannerTimer > 0 && this._waveBannerText && this._phase === 'play') {
            const a = Math.min(1, this._waveBannerTimer * 2.2);
            const bw = Math.min(440, W - 48);
            const by = topClearY;
            VfxDraw.withAlpha(g, a, () => {
                MtUiDraw.drawGlassCard(g, (W - bw) * 0.5, by, bw, 46, { cut: 10, fill: '#0C1426', border: this._waveBannerColor, borderW: 1.6, alpha: 0.94 });
                VfxDraw.drawText(g, this._waveBannerText, W * 0.5, by + 6, 'bold 14.5px', this._waveBannerColor, '#070B14', 1.4, 'center');
                if (this._waveBannerSub) {
                    VfxDraw.drawCrispText(g, this._waveBannerSub, W * 0.5, by + 26, '11px', MT_THEME.ivoryText, 'center', 0.65);
                }
            });
            topClearY += 54;
        }

        // Non-blocking Toast
        if (this._toastTimer > 0 && this._toastText) {
            const a = Math.min(1, this._toastTimer * 2.5);
            const tw = Math.min(W - 40, Math.max(220, MtUiDraw.measureTextWidth(this._toastText, 'bold 13px') + 42));
            const ty = this._phase === 'title' ? (this._vp.isPortrait ? Math.max(8, this._vp.safeTop) + 148 : 172) : topClearY;
            VfxDraw.withAlpha(g, a, () => {
                MtUiDraw.drawGlassCard(g, (W - tw) * 0.5, ty, tw, 34, { cut: 8, fill: '#0B1222', border: this._toastColor, borderW: 1.4, alpha: 0.95 });
                VfxDraw.drawText(g, this._toastText, W * 0.5, ty + 9, 'bold 13px', this._toastColor, 'transparent', 0, 'center');
            });
        }

        // Optional Telemetry Strip (docked cleanly at bottom-left above Deck or safe corner)
        if (this._showTelemetry) {
            const fps = this._scene3d.vfx.getEstimatedFps();
            const qLabel = this._scene3d.vfx.qualityTier === 'high' ? '高' : this._scene3d.vfx.qualityTier === 'medium' ? '中' : '低';
            const info = `FPS ${fps} · 画质:${qLabel} · 敌:${this._model.getAliveEnemyCount()} · ${this._vp.isPortrait ? '9:16' : '16:9'}`;
            const telY = this._vp.isPortrait ? H - (318 + this._vp.safeBottom) - 104 : 94;
            g.drawPath(12, telY, chamferPath(268, 22, 5), { fillStyle: 'rgba(8,13,24,0.86)' }, { strokeStyle: 'rgba(214,182,114,0.40)', lineWidth: 1 });
            VfxDraw.drawCrispText(g, info, 146, telY + 4.5, 'bold 10.5px', '#93C5FD', 'center', 0.65);
        }

        // Desktop Hover Tooltip (disabled on narrow portrait screens so touch never leaves sticky tooltips!)
        if (!this._vp.isPortrait && this._hoveredTooltip && this._pointerX > 0) {
            MtUiDraw.drawTooltip(g, this._pointerX, this._pointerY, this._hoveredTooltip, W, H);
        }

        this._ui.renderRipples(g);
    }

    // =========================================================================
    // Run Start / Resume & Input Handling
    // =========================================================================

    private _startBattleRun(): void {
        if (this._selectedMode === 'campaign' && !isWorldUnlocked(this._profile, this._profile.selectedWorld)) {
            const ws = MT_WORLDS[this._profile.selectedWorld];
            this._showToast(`请先通关世界 ${ws.index} 第 ${ws.unlockPrevWave} 波！`, '#F87171');
            this._audio.playUiClick(false);
            return;
        }
        this._audio.unlock();
        this._audio.playUpgrade();
        this._lobbyModal = 'none';
        this._paused = false;
        this._phase = 'play';
        this._clearCheckpoint();
        this._model.startRun(this._profile, this._profile.selectedWorld, Math.random, {
            mode: this._selectedMode,
            ascensionTier: this._profile.selectedAscension,
        });
        this._scene3d.applyWorldBiome(this._model.worldSpec.index);
        this._scene3d.applyMageSkinVisuals(this._profile.equippedSkin);
        this._scene3d.applySpireSkinVisuals(this._profile.equippedSpireSkin);
        this._telemetry.track('run_start', { mode: this._selectedMode, world: this._model.worldIndex + 1, ascension: this._model.ascensionTier });
        this._sync3D(0);
    }

    private _resumePendingCheckpoint(): void {
        const cp = this._pendingCheckpoint;
        if (!cp) return;
        this._audio.unlock();
        this._audio.playUpgrade();
        if (this._model.restoreCheckpoint(cp, this._profile)) {
            this._lobbyModal = 'none';
            this._paused = false;
            this._phase = 'play';
            this._scene3d.applyWorldBiome(this._model.worldSpec.index);
            this._telemetry.track('run_resumed', { world: cp.worldIndex + 1, wave: cp.wave });
            this._showToast(`已恢复战局：第 ${cp.wave} 波！`, '#34D399');
            this._sync3D(0);
        }
    }

    private _handlePointerDown(vx: number, vy: number, rawX: number, rawY: number): void {
        this._audio.unlock();
        this._ui.spawnRipple(vx, vy, '#F6E0A6');
        for (let i = this._hitRegions.length - 1; i >= 0; i--) {
            const r = this._hitRegions[i];
            if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
                this._ui.pressedId = r.id;
                this._holdRegionId = r.onHold ? r.id : null;
                this._holdElapsed = 0;
                this._holdTickAccum = 0;
                r.onClick();
                return;
            }
        }

        // Direct 3D Battlefield Tap-Smite, Shrine/Obelisk Shatter & Focus Lock!
        const arenaTop = this._vp.isPortrait ? Math.max(8, this._vp.safeTop) + 86 : 54;
        const arenaBot = this._vp.isPortrait ? this._vp.height - (318 + this._vp.safeBottom) - 76 : this._vp.height - 200;
        if (this._phase === 'play' && !this._paused && !this._settingsOpenInBattle && vy > arenaTop && vy < arenaBot) {
            this._handleBattlefieldTap(vx, vy, rawX, rawY);
        }
    }

    private _handleBattlefieldTap(vx: number, vy: number, rawX: number, rawY: number): void {
        // 1. Shrines & Void Obelisks
        for (let i = 0; i < this._model.crystals.length; i++) {
            const c = this._model.crystals[i];
            if (!c.alive) continue;
            this._vp.projectWorldToVirtualInto(this._scene3d.camera, c.x, 1.35, c.z, this._projScratch);
            if (this._projScratch.visible && Math.hypot(this._projScratch.x - vx, this._projScratch.y - vy) <= 68) {
                this._model.castManualSmiteAt(c.x, c.z, this._profile);
                this._processCombatEvents();
                return;
            }
        }
        // 2. Forgiving Enemy Screen-Space Pick
        let bestEnemy: MtEnemy | null = null;
        let bestDistPx = 54;
        for (let i = 0; i < this._model.enemies.length; i++) {
            const e = this._model.enemies[i];
            if (!e.alive) continue;
            const pickY = e.kind === 'boss' ? 1.5 : 0.95;
            this._vp.projectWorldToVirtualInto(this._scene3d.camera, e.x, pickY, e.z, this._projScratch);
            if (!this._projScratch.visible) continue;
            const dPx = Math.hypot(this._projScratch.x - vx, this._projScratch.y - vy);
            const bonus = e.kind === 'boss' ? 30 : e.kind === 'golem' || e.kind === 'treasure' ? 16 : 0;
            if (dPx < bestDistPx + bonus) {
                bestDistPx = dPx;
                bestEnemy = e;
            }
        }
        if (bestEnemy) {
            this._model.castManualSmiteAt(bestEnemy.x, bestEnemy.z, this._profile, Math.random, bestEnemy.id);
            this._processCombatEvents();
            return;
        }
        // 3. 3D Ground Raycast Tap-Smite
        const hit = this._scene3d.raycastGround(rawX, rawY);
        if (hit) {
            this._model.castManualSmiteAt(hit.x, hit.z, this._profile);
            this._processCombatEvents();
        }
    }

    private _handlePointerUp(): void {
        this._ui.pressedId = null;
        this._holdRegionId = null;
        this._holdElapsed = 0;
        this._holdTickAccum = 0;
    }

    private _updateHover(vx: number, vy: number): void {
        this._pointerX = vx;
        this._pointerY = vy;
        let hit: string | null = null;
        let tip = '';
        for (let i = this._hitRegions.length - 1; i >= 0; i--) {
            const r = this._hitRegions[i];
            if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
                hit = r.id;
                tip = r.tooltip ?? '';
                break;
            }
        }
        if (hit && hit !== this._hoveredId && !this._vp.isPortrait) {
            this._audio.playUiHover();
        }
        this._hoveredId = hit;
        this._hoveredTooltip = tip;
        if (typeof document !== 'undefined' && document.body) {
            document.body.style.cursor = hit ? 'pointer' : 'default';
        }
    }

    private _handleHardwareBack(): void {
        if (this._lobbyModal === 'privacy' && !this._profile.privacyAccepted) return;
        if (this._settingsOpenInBattle) {
            this._settingsOpenInBattle = false;
            this._audio.playUiClick(true);
        } else if (this._phase === 'title' && this._lobbyModal !== 'none') {
            this._lobbyModal = 'none';
            this._audio.playUiClick(true);
        } else if (this._phase === 'play') {
            this._paused = !this._paused;
            this._audio.playUiClick(true);
        }
    }

    private _handleKeyDown(code: string, preventDefault: () => void): void {
        if (code === 'Tab') {
            preventDefault();
            this._showTelemetry = !this._showTelemetry;
            return;
        }
        if (code === 'Escape') {
            this._handleHardwareBack();
            return;
        }
        if (this._phase === 'boon') {
            const idx = code === 'Digit1' ? 0 : code === 'Digit2' ? 1 : code === 'Digit3' ? 2 : -1;
            if (idx >= 0 && this._model.pendingBoons[idx]) {
                if (this._model.chooseBoon(this._model.pendingBoons[idx].id)) {
                    this._phase = 'play';
                    this._audio.playUpgrade();
                    this._processCombatEvents();
                }
            }
            return;
        }
        if (this._phase === 'play' && !this._paused) {
            if (code === 'Digit1') this._model.activeTab = 'attack';
            else if (code === 'Digit2') this._model.activeTab = 'defense';
            else if (code === 'Digit3') this._model.activeTab = 'utility';
            else if (code === 'KeyQ') {
                if (this._model.castUltMeteor()) {
                    this._ui.triggerPop('ult_meteor');
                    this._processCombatEvents();
                } else this._bufMeteorTimer = 0.14;
            } else if (code === 'KeyE') {
                if (this._model.castUltFrost()) {
                    this._ui.triggerPop('ult_frost');
                    this._processCombatEvents();
                } else this._bufFrostTimer = 0.14;
            } else if (code === 'KeyF') {
                const next = this._model.cycleTargetPriority();
                const names: Record<MtTargetPriority, string> = { closest: '最近威胁', strongest: '最高生命', boss: '首领精英优先', low_hp: '残血收割' };
                this._showToast(`锁敌策略：${names[next]}`, '#FACC15');
            } else if (code === 'Space') {
                const maxSpd = (this._profile.skillLevels.chrono_clock ?? 0) > 0 ? 3 : 2;
                this._model.speedMode = (this._model.speedMode >= maxSpd ? 1 : this._model.speedMode + 1) as 1 | 2 | 3;
            }
        }
    }

    /** QA Showcase query hooks (`?showcase=title|play|boss|workshop|skills|runes|lab|journey|skins|boon|revive|summary|privacy`). */
    private _handleShowcaseParams(): boolean {
        if (typeof window === 'undefined' || !window.location?.search) return false;
        const q = window.location.search;
        if (!q.includes('showcase=')) return false;

        this._profile.privacyAccepted = true;
        this._profile.privacyVersion = MT_PRIVACY_VERSION;
        this._profile.souls = 480;
        this._profile.gems = 420;
        this._profile.seasonXp = 320;
        this._profile.totalBossKills = 12;
        this._profile.bestWaveByWorld = [14, 10, 6, 0];
        this._profile.workshopLevels.ws_damage = 6;
        this._profile.workshopLevels.ws_maxHp = 5;
        this._profile.skillLevels.flame_ring = 3;
        this._profile.skillLevels.sky_meteor = 2;
        this._profile.skillLevels.arcane_orbs = 2;
        this._profile.skillLevels.frost_dome = 2;
        this._profile.skillLevels.gold_fountain = 2;
        this._profile.runeLevels.rune_damage = 2;
        this._profile.runeLevels.rune_enemy_balance = 1;
        this._profile.runeLevels.rune_boss_hunter = 1;
        this._profile.equippedRunes = ['rune_damage', 'rune_enemy_balance', 'rune_boss_hunter'];
        this._profile.labLevels.lab_auto_buy = 1;
        this._modalAnim = 1;

        if (q.includes('showcase=privacy')) {
            this._profile.privacyAccepted = false;
            this._phase = 'title';
            this._lobbyModal = 'privacy';
        } else if (q.includes('showcase=title')) {
            this._phase = 'title';
            this._lobbyModal = 'none';
        } else if (q.includes('showcase=workshop')) {
            this._phase = 'title';
            this._lobbyModal = 'workshop';
        } else if (q.includes('showcase=skills')) {
            this._phase = 'title';
            this._lobbyModal = 'skills';
        } else if (q.includes('showcase=runes')) {
            this._phase = 'title';
            this._lobbyModal = 'runes';
        } else if (q.includes('showcase=lab')) {
            startLabResearch(this._profile, 'lab_compound');
            this._phase = 'title';
            this._lobbyModal = 'lab';
        } else if (q.includes('showcase=journey')) {
            this._profile.dailyQuests[0].progress = 60;
            this._phase = 'title';
            this._lobbyModal = 'journey';
        } else if (q.includes('showcase=skins')) {
            this._phase = 'title';
            this._lobbyModal = 'skins';
        } else if (q.includes('showcase=settings')) {
            this._phase = 'title';
            this._lobbyModal = 'settings';
        } else if (q.includes('showcase=boon')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 5;
            this._model.pendingBoons = [MT_BOON_MAP.boon_meteor_cascade, MT_BOON_MAP.boon_glacier_dome, MT_BOON_MAP.boon_prism_split];
            this._phase = 'boon';
        } else if (q.includes('showcase=revive')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 7;
            this._model.awaitingRevive = true;
            this._model.reviveCountdown = 6.5;
            this._phase = 'revive';
        } else if (q.includes('showcase=summary')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 14;
            this._model.enemiesSlain = 246;
            this._model.bossesSlain = 2;
            this._model.soulsEarned = 186;
            this._model.gemsEarned = 58;
            this._model.dmgFromPrimary = 52000;
            this._model.dmgFromSpells = 34000;
            this._model.dmgFromOrbsThorns = 14000;
            this._model.runTimeSec = 248;
            this._model.finishRun(this._profile, false);
            this._phase = 'summary';
        } else if (q.includes('showcase=combat')) {
            const worldMatch = q.match(/world=(\d)/);
            const wIdx = worldMatch ? Math.max(0, Math.min(MT_WORLDS.length - 1, parseInt(worldMatch[1], 10))) : 0;
            this._profile.selectedWorld = wIdx;
            this._scene3d.applyWorldBiome(wIdx, true);
            this._model.startRun(this._profile, wIdx);
            this._model.wave = 8;
            this._model.gold = 540;
            this._model.upgradesBoughtRun = 42;
            this._model.upgradeLevels.damage = 8;
            this._model.upgradeLevels.atkSpeed = 6;
            this._model.upgradeLevels.multiBounce = 2;
            this._model.boonStacks.boon_inferno_ring = 2;
            this._model.boonStacks.boon_meteor_cascade = 1;
            this._model.boonStacks.boon_prism_split = 2;
            this._model.boonStacks.boon_glacier_dome = 1;
            this._model.killStreak = 14;
            this._model.overdriveTimer = 4.8;
            for (let i = 0; i < 360; i++) {
                this._model.step(MT_FIXED_DT, this._profile);
                if (this._model.events.length > 0) this._model.events.length = 0;
            }
            this._model.killStreak = 14;
            this._model.overdriveTimer = 4.2;
            this._model.crystals.push({ id: 9902, x: 5.4, z: 3.4, life: 12, maxLife: 14, alive: true, kind: 'gold' });
            this._spawnSmiteBolt(-4.2, 4.1, '#38BDF8', 5.2);
            this._phase = 'play';
        } else if (q.includes('showcase=play') || q.includes('showcase=boss')) {
            const worldMatch = q.match(/world=(\d)/);
            const wIdx = worldMatch ? Math.max(0, Math.min(MT_WORLDS.length - 1, parseInt(worldMatch[1], 10))) : q.includes('showcase=boss') ? 1 : 0;
            this._profile.selectedWorld = wIdx;
            this._scene3d.applyWorldBiome(wIdx, true);
            this._model.startRun(this._profile, wIdx);
            this._model.gold = 280;
            this._model.upgradesBoughtRun = 22;
            if (q.includes('showcase=boss')) {
                this._model.wave = 5;
                this._model.bossSpawnedThisWave = false;
                this._model.waveTimer = 2.1;
            }
            for (let i = 0; i < 180; i++) this._model.step(MT_FIXED_DT, this._profile);
            const boss = this._model.getActiveBoss();
            if (boss) {
                boss.x = -5.2;
                boss.z = 3.6;
                boss.prevX = boss.x;
                boss.prevZ = boss.z;
                boss.yawRad = Math.atan2(-boss.x, -boss.z);
                boss.hp = boss.maxHp * 0.44;
                boss.phase2 = true;
            }
            this._model.castUltMeteor();
            this._model.castUltFrost();
            for (const b of this._model.beams) this._scene3d.vfx.spawnSolarMeteor(b.x, b.z, b.radius);
            this._scene3d.vfx.spawnFrostShardBurst(16);
            this._scene3d.vfx.spawnFlameCrescents(6, 7.5);
            this._model.crystals.push({ id: 9901, x: 4.8, z: 3.6, life: 12, maxLife: 14, alive: true, kind: 'mana' });
            this._phase = 'play';
        }
        return true;
    }

    protected override onDispose(): void {
        this._input?.dispose();
        this._audio.dispose();
        this._vp?.dispose();
        this._scene3d?.dispose();
    }
}
