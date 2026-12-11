/**
 * WeChat MiniGame Traffic Master (流量主) Ad Reservation Manager for 《画条路 / Rainbow Orbit Draw》.
 *
 * Design Principles:
 * 1. SINGLE MASTER SWITCH (`ORBIT_AD_CONFIG.enabled = false` by default):
 *    - Before WeChat Traffic Master is approved, `enabled` stays `false`:
 *      ZERO WeChat ad SDK calls, ZERO ad UI badges, Hint & all gameplay remain 100% free & frictionless.
 *    - After WeChat Traffic Master is approved, fill in your real `adUnitIds` below and flip `enabled: true`
 *      (and toggle individual `slots.*` as desired) to activate ads immediately!
 * 2. Pure TypeScript (zero Laya dependency, zero network/cloud API calls) — 100% headless unit-testable.
 * 3. Commercial-grade WeChat ad lifecycle:
 *    - Singleton RewardedVideo / Interstitial / Banner instance reuse with proper listener cleanup
 *    - Automatic `show().catch(() => load().then(() => show()))` recovery
 *    - Re-entrancy lock (`isBusy()`) to prevent overlapping ad dialogs
 *    - Mandatory WeChat review audio pause/resume callbacks around full-screen ads
 *    - Non-annoying interstitial frequency cap (warmup wins + N-win cadence + minimum cooldown seconds)
 *    - Per-stage Hint unlock memory so players never watch an ad twice for the same level's hint!
 */

export type OrbitAdSlot =
    | 'rewardedHint'
    | 'rewardedBonusInk'
    | 'rewardedSkipStage'
    | 'interstitialAfterWin'
    | 'bannerInMenu';

export type RewardedAdSlot = 'rewardedHint' | 'rewardedBonusInk' | 'rewardedSkipStage';

export type RewardedAdStatus = 'completed' | 'cancelled' | 'unavailable' | 'disabled' | 'busy';

export interface RewardedAdOutcome {
    status: RewardedAdStatus;
    rewarded: boolean;
    slot: RewardedAdSlot;
}

export interface OrbitAdConfig {
    /**
     * 流量主总开关（默认 false）：
     * - false：完全关闭所有广告位与广告徽标，参考提示免费直开，绝不调用任何 wx 广告 API。
     * - true：开通流量主并填写下方 adUnitIds 后设为 true 即可开启各已启用广告位。
     */
    enabled: boolean;
    /**
     * 当 enabled === true 但当前不在微信小游戏真机环境（例如 Web 浏览器预览）时的行为：
     * - 'grant'：开发/预览时模拟看完广告直接发放奖励，方便自测流程。
     * - 'block'：非微信环境直接返回 unavailable。
     */
    nonWeChatFallback: 'grant' | 'block';
    /** 微信公众平台 -> 流量主 -> 广告管理中创建的广告位 ID */
    adUnitIds: {
        /** 激励视频广告位 ID（参考提示、失败+35%墨水、卡关跳过） */
        rewardedVideo: string;
        /** 插屏广告位 ID（每通关数关后低频展示，绝不打断游玩） */
        interstitial: string;
        /** Banner 广告位 ID（仅菜单弹窗展示，局内画线自动隐藏，绝不遮挡底栏） */
        banner: string;
    };
    /** 各广告位独立子开关（仅在总开关 enabled === true 时生效） */
    slots: Record<OrbitAdSlot, boolean>;
    /** 新手保护：前 N 次通关绝不弹插屏广告 */
    interstitialWarmupWins: number;
    /** 通关频率：每通关 N 关触发一次插屏广告 */
    interstitialEveryNWins: number;
    /** 冷却保护：两次插屏广告之间最小间隔秒数 */
    interstitialMinIntervalSec: number;
}

/**
 * 【上线开通流量主只需修改这里！】
 * 1. 把下方 `enabled` 改为 `true`
 * 2. 在 `adUnitIds` 填入微信小游戏后台申请到的 `adunit-xxxx`
 * 3. 按需微调 `slots` 中各广告位的开关
 */
export const ORBIT_AD_CONFIG: OrbitAdConfig = {
    enabled: false,
    nonWeChatFallback: 'grant',
    adUnitIds: {
        rewardedVideo: '',
        interstitial: '',
        banner: '',
    },
    slots: {
        rewardedHint: true,
        rewardedBonusInk: true,
        rewardedSkipStage: true,
        interstitialAfterWin: true,
        bannerInMenu: false,
    },
    interstitialWarmupWins: 3,
    interstitialEveryNWins: 4,
    interstitialMinIntervalSec: 90,
};

interface WxRewardedVideoAdLike {
    load(): Promise<void>;
    show(): Promise<void>;
    onClose(cb: (res?: { isEnded?: boolean }) => void): void;
    offClose?(cb: (res?: { isEnded?: boolean }) => void): void;
    onError(cb: (err?: unknown) => void): void;
    offError?(cb: (err?: unknown) => void): void;
}

interface WxInterstitialAdLike {
    load?(): Promise<void>;
    show(): Promise<void>;
    onClose?(cb: () => void): void;
    offClose?(cb: () => void): void;
    onError?(cb: (err?: unknown) => void): void;
    offError?(cb: (err?: unknown) => void): void;
    destroy?(): void;
}

interface WxBannerAdLike {
    show(): Promise<void> | void;
    hide(): void;
    destroy?(): void;
    onError?(cb: (err?: unknown) => void): void;
    onResize?(cb: (res: { width: number; height: number }) => void): void;
    style?: { left?: number; top?: number; width?: number; height?: number };
}

interface WxAdGlobalLike {
    createRewardedVideoAd?: (opts: { adUnitId: string }) => WxRewardedVideoAdLike;
    createInterstitialAd?: (opts: { adUnitId: string }) => WxInterstitialAdLike;
    createBannerAd?: (opts: {
        adUnitId: string;
        adIntervals?: number;
        style: { left: number; top: number; width: number };
    }) => WxBannerAdLike;
    getWindowInfo?: () => { windowWidth?: number; windowHeight?: number };
    getSystemInfoSync?: () => { windowWidth?: number; windowHeight?: number };
}

export interface OrbitAdHooks {
    onPauseAudio?: () => void;
    onResumeAudio?: () => void;
    nowSec?: () => number;
    wxProvider?: () => WxAdGlobalLike | undefined;
}

function defaultWxProvider(): WxAdGlobalLike | undefined {
    const g = globalThis as unknown as { wx?: WxAdGlobalLike };
    return g?.wx;
}

export class OrbitAdManager {
    private _config: OrbitAdConfig;
    private readonly _hooks: OrbitAdHooks;
    private _busy = false;
    private _rewardedAd: WxRewardedVideoAdLike | null = null;
    private _rewardedUnitId = '';
    private _interstitialAd: WxInterstitialAdLike | null = null;
    private _interstitialUnitId = '';
    private _bannerAd: WxBannerAdLike | null = null;
    private _bannerUnitId = '';
    private _bannerVisible = false;

    private readonly _unlockedHintStages = new Set<string>();
    private readonly _claimedBonusInkStages = new Set<string>();
    private _totalSessionWins = 0;
    private _winsSinceInterstitial = 0;
    private _lastInterstitialSec = -9999;

    constructor(config: OrbitAdConfig = ORBIT_AD_CONFIG, hooks: OrbitAdHooks = {}) {
        this._config = this._cloneConfig(config);
        this._hooks = hooks;
    }

    private _cloneConfig(cfg: OrbitAdConfig): OrbitAdConfig {
        return {
            enabled: cfg.enabled,
            nonWeChatFallback: cfg.nonWeChatFallback,
            adUnitIds: { ...cfg.adUnitIds },
            slots: { ...cfg.slots },
            interstitialWarmupWins: cfg.interstitialWarmupWins,
            interstitialEveryNWins: cfg.interstitialEveryNWins,
            interstitialMinIntervalSec: cfg.interstitialMinIntervalSec,
        };
    }

    private _nowSec(): number {
        if (this._hooks.nowSec) return this._hooks.nowSec();
        return Date.now() * 0.001;
    }

    private _getWx(): WxAdGlobalLike | undefined {
        return this._hooks.wxProvider ? this._hooks.wxProvider() : defaultWxProvider();
    }

    /** Runtime override (for unit tests, QA toggle, or showcase UI preview). */
    public setRuntimeOverride(
        patch: Partial<Omit<OrbitAdConfig, 'slots' | 'adUnitIds'>> & {
            slots?: Partial<Record<OrbitAdSlot, boolean>>;
            adUnitIds?: Partial<OrbitAdConfig['adUnitIds']>;
        }
    ): void {
        if (typeof patch.enabled === 'boolean') this._config.enabled = patch.enabled;
        if (patch.nonWeChatFallback) this._config.nonWeChatFallback = patch.nonWeChatFallback;
        if (typeof patch.interstitialWarmupWins === 'number') {
            this._config.interstitialWarmupWins = patch.interstitialWarmupWins;
        }
        if (typeof patch.interstitialEveryNWins === 'number') {
            this._config.interstitialEveryNWins = patch.interstitialEveryNWins;
        }
        if (typeof patch.interstitialMinIntervalSec === 'number') {
            this._config.interstitialMinIntervalSec = patch.interstitialMinIntervalSec;
        }
        if (patch.slots) {
            this._config.slots = { ...this._config.slots, ...patch.slots };
        }
        if (patch.adUnitIds) {
            this._config.adUnitIds = { ...this._config.adUnitIds, ...patch.adUnitIds };
        }
        if (!this._config.enabled) {
            this.syncBannerVisibility(false);
        }
    }

    public getConfig(): Readonly<OrbitAdConfig> {
        return this._config;
    }

    public isEnabled(): boolean {
        return this._config.enabled === true;
    }

    public isSlotActive(slot: OrbitAdSlot): boolean {
        return this._config.enabled === true && this._config.slots[slot] === true;
    }

    public isBusy(): boolean {
        return this._busy;
    }

    public isHintUnlocked(stageKey: string): boolean {
        return this._unlockedHintStages.has(stageKey);
    }

    public markHintUnlocked(stageKey: string): void {
        if (stageKey) this._unlockedHintStages.add(stageKey);
    }

    /** True only when master switch + rewardedHint slot are ON AND this stage's hint has not been unlocked yet. */
    public requiresHintAd(stageKey: string): boolean {
        return this.isSlotActive('rewardedHint') && !this._unlockedHintStages.has(stageKey);
    }

    public hasClaimedBonusInk(stageKey: string): boolean {
        return this._claimedBonusInkStages.has(stageKey);
    }

    public markBonusInkClaimed(stageKey: string): void {
        if (stageKey) this._claimedBonusInkStages.add(stageKey);
    }

    public clearStageBonusInkClaim(stageKey: string): void {
        this._claimedBonusInkStages.delete(stageKey);
    }

    /**
     * Request a Rewarded Video Ad for a specific placement.
     * - When master switch or slot switch is OFF -> returns `{ status: 'disabled', rewarded: true }` immediately with ZERO SDK calls!
     * - In WeChat MiniGame -> creates/reuses singleton `wx.createRewardedVideoAd`, pauses audio, shows ad, and grants reward ONLY if `isEnded !== false`.
     * - Outside WeChat when enabled -> follows `nonWeChatFallback` (`'grant'` for preview testing or `'block'`).
     */
    public async showRewardedVideo(slot: RewardedAdSlot): Promise<RewardedAdOutcome> {
        if (!this.isSlotActive(slot)) {
            return { status: 'disabled', rewarded: true, slot };
        }
        if (this._busy) {
            return { status: 'busy', rewarded: false, slot };
        }

        const wx = this._getWx();
        const unitId = this._config.adUnitIds.rewardedVideo.trim();
        const hasWxRewarded = Boolean(wx && typeof wx.createRewardedVideoAd === 'function');

        if (!hasWxRewarded) {
            if (this._config.nonWeChatFallback === 'grant') {
                return { status: 'completed', rewarded: true, slot };
            }
            return { status: 'unavailable', rewarded: false, slot };
        }

        if (!unitId) {
            // In WeChat environment with enabled=true but adUnitId not filled yet -> safe unavailable fallback
            return { status: 'unavailable', rewarded: false, slot };
        }

        this._busy = true;
        this._hooks.onPauseAudio?.();

        return new Promise<RewardedAdOutcome>((resolve) => {
            let settled = false;
            const finish = (status: RewardedAdStatus, rewarded: boolean): void => {
                if (settled) return;
                settled = true;
                this._busy = false;
                this._hooks.onResumeAudio?.();
                resolve({ status, rewarded, slot });
            };

            try {
                if (!this._rewardedAd || this._rewardedUnitId !== unitId) {
                    this._rewardedAd = wx!.createRewardedVideoAd!({ adUnitId: unitId });
                    this._rewardedUnitId = unitId;
                }
                const ad = this._rewardedAd;

                const onClose = (res?: { isEnded?: boolean }): void => {
                    ad.offClose?.(onClose);
                    ad.offError?.(onError);
                    const completed = !res || res.isEnded !== false;
                    finish(completed ? 'completed' : 'cancelled', completed);
                };
                const onError = (): void => {
                    ad.offClose?.(onClose);
                    ad.offError?.(onError);
                    finish('unavailable', false);
                };

                ad.onClose(onClose);
                ad.onError(onError);

                ad.show().catch(() => {
                    ad.load()
                        .then(() => ad.show())
                        .catch(() => {
                            ad.offClose?.(onClose);
                            ad.offError?.(onError);
                            finish('unavailable', false);
                        });
                });
            } catch {
                finish('unavailable', false);
            }
        });
    }

    /** Record a stage clear so low-frequency win interstitials respect warmup & cadence rules. */
    public recordWin(): void {
        this._totalSessionWins++;
        this._winsSinceInterstitial++;
    }

    /** Check whether the next stage transition qualifies for a low-frequency interstitial ad. */
    public shouldShowWinInterstitial(): boolean {
        if (!this.isSlotActive('interstitialAfterWin')) return false;
        if (this._busy) return false;
        if (this._totalSessionWins <= this._config.interstitialWarmupWins) return false;
        if (this._winsSinceInterstitial < Math.max(1, this._config.interstitialEveryNWins)) return false;
        if (this._nowSec() - this._lastInterstitialSec < this._config.interstitialMinIntervalSec) return false;
        return true;
    }

    /** Fire-and-forget low-frequency interstitial on stage advance (never blocks progression if no fill). */
    public maybeShowWinInterstitial(): boolean {
        if (!this.shouldShowWinInterstitial()) return false;
        const wx = this._getWx();
        const unitId = this._config.adUnitIds.interstitial.trim();
        if (!wx || typeof wx.createInterstitialAd !== 'function' || !unitId) {
            return false;
        }
        try {
            if (!this._interstitialAd || this._interstitialUnitId !== unitId) {
                this._interstitialAd = wx.createInterstitialAd({ adUnitId: unitId });
                this._interstitialUnitId = unitId;
            }
            const ad = this._interstitialAd;
            this._winsSinceInterstitial = 0;
            this._lastInterstitialSec = this._nowSec();
            this._busy = true;
            this._hooks.onPauseAudio?.();

            const cleanup = (): void => {
                ad.offClose?.(cleanup);
                ad.offError?.(cleanup);
                this._busy = false;
                this._hooks.onResumeAudio?.();
            };
            ad.onClose?.(cleanup);
            ad.onError?.(cleanup);
            ad.show().catch(() => {
                cleanup();
            });
            return true;
        } catch {
            this._busy = false;
            this._hooks.onResumeAudio?.();
            return false;
        }
    }

    /** Menu-only Banner Ad controller (automatically hidden during gameplay so bottom dock stays 100% clear). */
    public syncBannerVisibility(wantVisible: boolean): void {
        const shouldShow = wantVisible && this.isSlotActive('bannerInMenu');
        if (!shouldShow) {
            if (this._bannerAd && this._bannerVisible) {
                try {
                    this._bannerAd.hide();
                } catch {
                    // ignore WeChat banner hide errors
                }
            }
            this._bannerVisible = false;
            return;
        }
        if (this._bannerVisible) return;

        const wx = this._getWx();
        const unitId = this._config.adUnitIds.banner.trim();
        if (!wx || typeof wx.createBannerAd !== 'function' || !unitId) return;

        try {
            if (!this._bannerAd || this._bannerUnitId !== unitId) {
                const winInfo = wx.getWindowInfo?.() ?? wx.getSystemInfoSync?.() ?? {};
                const winW = winInfo.windowWidth ?? 844;
                const winH = winInfo.windowHeight ?? 390;
                const bannerW = Math.min(320, Math.max(280, Math.round(winW * 0.42)));
                const banner = wx.createBannerAd({
                    adUnitId: unitId,
                    adIntervals: 30,
                    style: {
                        left: Math.max(0, Math.round((winW - bannerW) * 0.5)),
                        top: Math.max(0, winH - 64),
                        width: bannerW,
                    },
                });
                banner.onResize?.((res) => {
                    if (banner.style) {
                        banner.style.left = Math.max(0, Math.round((winW - res.width) * 0.5));
                        banner.style.top = Math.max(0, Math.round(winH - res.height));
                    }
                });
                banner.onError?.(() => {
                    this._bannerVisible = false;
                });
                this._bannerAd = banner;
                this._bannerUnitId = unitId;
            }
            const res = this._bannerAd.show();
            this._bannerVisible = true;
            if (res && typeof (res as Promise<void>).catch === 'function') {
                (res as Promise<void>).catch(() => {
                    this._bannerVisible = false;
                });
            }
        } catch {
            this._bannerVisible = false;
        }
    }

    public dispose(): void {
        this.syncBannerVisibility(false);
        try {
            this._bannerAd?.destroy?.();
        } catch {
            // ignore
        }
        try {
            this._interstitialAd?.destroy?.();
        } catch {
            // ignore
        }
        this._bannerAd = null;
        this._interstitialAd = null;
        this._rewardedAd = null;
    }
}
