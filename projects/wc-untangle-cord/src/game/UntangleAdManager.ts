/**
 * 《解开耳机线》 Commercial WeChat Traffic-Owner IAA Ad Manager.
 *
 * Supports all 4 WeChat Mini-Game traffic-owner ad formats behind a clean master switch
 * (`UNTANGLE_AD_CONFIG.enabled`, default `false` for 100% offline/review-safe builds):
 *  1. Rewarded Video (`wx.createRewardedVideoAd`) — hint/snip refill, +5 moves revive, 2× coins, skin unlock
 *  2. Interstitial (`wx.createInterstitialAd`) — anti-churn paced (min Lv4, >= 90s cooldown, every 3 clears)
 *  3. Banner (`wx.createBannerAd`) — safe bottom-anchored slot, shown ONLY on Title / Modals (never during play)
 *  4. Native Custom Grid Ad (`wx.createCustomAd`) — reserved lifecycle hooks for WeChat 格子广告
 *
 * Pure TypeScript (zero Laya dependency) so the full state machine & mock `wx` SDK run headlessly in Node tests!
 */
import { UNTANGLE_AD_CONFIG, UntangleAdConfig, UntangleRewardSlot } from './UntangleConfig';

export interface WxRewardedVideoAd {
    load: () => Promise<void>;
    show: () => Promise<void>;
    onClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
    offClose?: (cb: (res?: { isEnded?: boolean }) => void) => void;
    onError?: (cb: (err?: unknown) => void) => void;
    offError?: (cb: (err?: unknown) => void) => void;
}

export interface WxInterstitialAd {
    load?: () => Promise<void>;
    show: () => Promise<void>;
    onError?: (cb: (err?: unknown) => void) => void;
    onClose?: (cb: () => void) => void;
    offClose?: (cb: () => void) => void;
}

export interface WxBannerAd {
    show: () => Promise<void>;
    hide: () => void;
    destroy?: () => void;
    onError?: (cb: (err?: unknown) => void) => void;
    onResize?: (cb: (size: { width: number; height: number }) => void) => void;
    style?: { top: number; left: number; width: number; height?: number };
}

export interface WxCustomAd {
    show: () => Promise<void>;
    hide: () => void;
    destroy?: () => void;
    onError?: (cb: (err?: unknown) => void) => void;
}

export interface WxAdRuntime {
    createRewardedVideoAd?: (opts: { adUnitId: string }) => WxRewardedVideoAd;
    createInterstitialAd?: (opts: { adUnitId: string }) => WxInterstitialAd;
    createBannerAd?: (opts: {
        adUnitId: string;
        adIntervals?: number;
        style: { left: number; top: number; width: number };
    }) => WxBannerAd;
    createCustomAd?: (opts: {
        adUnitId: string;
        adIntervals?: number;
        style: { left: number; top: number; fixed?: boolean };
    }) => WxCustomAd;
    getWindowInfo?: () => { windowWidth: number; windowHeight: number; safeArea?: { bottom?: number } };
    getSystemInfoSync?: () => { windowWidth: number; windowHeight: number; safeArea?: { bottom?: number } };
}

export interface RewardAdResult {
    granted: boolean;
    status: 'offline_bypass' | 'rewarded' | 'cancelled' | 'error' | 'busy';
    messageZh?: string;
}

export interface AdLifecycleHooks {
    onAdWillShow?: () => void;
    onAdDidClose?: () => void;
}

export class UntangleAdManager {
    private _cfg: UntangleAdConfig;
    private _runtimeProvider: () => WxAdRuntime | undefined;
    private _hooks: AdLifecycleHooks;

    private _rewardedCache = new Map<string, WxRewardedVideoAd>();
    private _interstitialAd: WxInterstitialAd | null = null;
    private _bannerAd: WxBannerAd | null = null;
    private _customAd: WxCustomAd | null = null;

    private _busy = false;
    private _bannerVisible = false;
    private _lastInterstitialMs = 0;
    private _clearsSinceInterstitial = 0;
    private _pendingAdWatchdog: ReturnType<typeof setTimeout> | null = null;
    private _loadTimeoutMs: number;

    /** Session telemetry counters (for local debug / QA verification) */
    public stats = {
        rewardedShown: 0,
        rewardedGranted: 0,
        interstitialShown: 0,
        bannerToggles: 0,
    };

    constructor(
        cfg: UntangleAdConfig = UNTANGLE_AD_CONFIG,
        hooks: AdLifecycleHooks = {},
        runtimeProvider?: () => WxAdRuntime | undefined,
        loadTimeoutMs = 15000
    ) {
        // Clone config so runtime toggles (e.g. setEnabled) NEVER mutate the shared UNTANGLE_AD_CONFIG singleton!
        this._cfg = {
            ...cfg,
            rewardedSlotUnitIds: { ...cfg.rewardedSlotUnitIds },
        };
        this._hooks = hooks;
        this._loadTimeoutMs = Math.max(50, loadTimeoutMs);
        this._runtimeProvider =
            runtimeProvider ??
            (() => {
                const g = globalThis as { wx?: WxAdRuntime; tt?: WxAdRuntime };
                return g.wx ?? g.tt;
            });
    }

    public get isEnabled(): boolean {
        return this._cfg.enabled;
    }

    public get isRewardedActive(): boolean {
        return this._cfg.enabled && this._cfg.rewardedEnabled;
    }

    public get isBusy(): boolean {
        return this._busy;
    }

    /** Runtime override toggle (useful for QA `?showcase=ads_on` or remote kill-switch!) */
    public setEnabled(enabled: boolean): void {
        this._cfg.enabled = enabled;
        if (!enabled) {
            this.hideBanner();
            this.hideCustomAd();
        }
    }

    /** Pre-warms rewarded & interstitial instances cleanly once at startup when traffic-owner is active */
    public preload(): void {
        if (!this._cfg.enabled) return;
        const rt = this._runtimeProvider();
        if (!rt) return;

        if (this._cfg.rewardedEnabled) {
            const defId = this._resolveRewardedUnitId('revive_moves');
            if (defId && rt.createRewardedVideoAd) {
                try {
                    const ad = this._getOrCreateRewarded(rt, defId);
                    ad.load().catch(() => {});
                } catch {
                    // Ignore preload failure
                }
            }
        }
        if (this._cfg.interstitialEnabled && this._isValidUnitId(this._cfg.interstitialUnitId) && rt.createInterstitialAd) {
            try {
                this._interstitialAd = rt.createInterstitialAd({ adUnitId: this._cfg.interstitialUnitId });
                this._interstitialAd.onError?.(() => {});
                this._interstitialAd.load?.().catch(() => {});
            } catch {
                this._interstitialAd = null;
            }
        }
    }

    /**
     * Requests a Rewarded Video Ad for a specific commercial value slot.
     * - When master switch `enabled === false`: grants immediately (`offline_bypass`), zero network calls!
     * - When `enabled === true` with real WeChat `adUnitId`: shows full video, pauses game audio,
     *   and ONLY grants if `res.isEnded === true` (strict anti-cheat WeChat compliance!).
     */
    public async requestRewarded(slot: UntangleRewardSlot): Promise<RewardAdResult> {
        if (!this._cfg.enabled || !this._cfg.rewardedEnabled) {
            return { granted: true, status: 'offline_bypass' };
        }
        if (this._busy) {
            return { granted: false, status: 'busy' };
        }

        const rt = this._runtimeProvider();
        const unitId = this._resolveRewardedUnitId(slot);
        // Web preview / staging fallback when `enabled=true` is previewed on browser without wx SDK
        if (!rt || !rt.createRewardedVideoAd || !unitId) {
            this.stats.rewardedShown++;
            this.stats.rewardedGranted++;
            return { granted: true, status: 'rewarded' };
        }

        this._busy = true;
        this._hooks.onAdWillShow?.();
        const ad = this._getOrCreateRewarded(rt, unitId);

        return new Promise<RewardAdResult>((resolve) => {
            let settled = false;
            let retryingLoad = false;
            const clearWatchdog = () => {
                if (this._pendingAdWatchdog !== null) {
                    clearTimeout(this._pendingAdWatchdog);
                    this._pendingAdWatchdog = null;
                }
            };
            const finish = (res: RewardAdResult) => {
                if (settled) return;
                settled = true;
                clearWatchdog();
                this._busy = false;
                try {
                    ad.offClose?.(onClose);
                    ad.offError?.(onError);
                } catch {
                    // ignore cleanup error
                }
                this._hooks.onAdDidClose?.();
                resolve(res);
            };

            const onClose = (closeRes?: { isEnded?: boolean }) => {
                const ended = closeRes ? Boolean(closeRes.isEnded) : false;
                if (ended) {
                    this.stats.rewardedGranted++;
                    finish({ granted: true, status: 'rewarded' });
                } else {
                    finish({
                        granted: false,
                        status: 'cancelled',
                        messageZh: '完整观看视频才能领取奖励哦',
                    });
                }
            };

            const failError = () => {
                finish({
                    granted: false,
                    status: 'error',
                    messageZh: '广告加载中，请稍后再试',
                });
            };

            const onError = () => {
                // WeChat may fire onError synchronously when an uncached ad.show() rejects right before load()->show() retry!
                if (retryingLoad) return;
                failError();
            };

            // Network hang watchdog: only fires while loading/showing hasn't opened yet so player is never soft-locked!
            clearWatchdog();
            this._pendingAdWatchdog = setTimeout(() => {
                if (!settled) failError();
            }, this._loadTimeoutMs);

            ad.onClose(onClose);
            ad.onError?.(onError);
            this.stats.rewardedShown++;

            retryingLoad = true;
            ad.show()
                .then(() => {
                    retryingLoad = false;
                    clearWatchdog();
                })
                .catch(() => {
                    ad.load()
                        .then(() => {
                            retryingLoad = false;
                            return ad.show();
                        })
                        .then(() => {
                            clearWatchdog();
                        })
                        .catch(() => {
                            retryingLoad = false;
                            failError();
                        });
                });
        });
    }

    /**
     * Anti-churn Interstitial pacing hook called right after level victory.
     * Respects `minLevel`, `everyNLevels`, and `cooldownSec` so casual players never feel spammed!
     */
    public maybeShowInterstitialOnVictory(level: number, nowMs: number = Date.now()): boolean {
        if (!this._cfg.enabled || !this._cfg.interstitialEnabled) return false;
        if (this._busy || level < this._cfg.interstitialMinLevel) return false;

        this._clearsSinceInterstitial++;
        if (this._clearsSinceInterstitial < this._cfg.interstitialEveryNLevels) return false;
        if (nowMs - this._lastInterstitialMs < this._cfg.interstitialCooldownSec * 1000) return false;

        const rt = this._runtimeProvider();
        if (!rt || !rt.createInterstitialAd || !this._isValidUnitId(this._cfg.interstitialUnitId)) {
            return false;
        }

        try {
            if (!this._interstitialAd) {
                this._interstitialAd = rt.createInterstitialAd({ adUnitId: this._cfg.interstitialUnitId });
                this._interstitialAd.onError?.(() => {});
            }
            this._clearsSinceInterstitial = 0;
            this._lastInterstitialMs = nowMs;
            this.stats.interstitialShown++;
            const ad = this._interstitialAd;
            if (typeof ad.onClose === 'function') {
                let closed = false;
                this._busy = true;
                const finishInterstitial = () => {
                    if (closed) return;
                    closed = true;
                    this._busy = false;
                    try {
                        ad.offClose?.(finishInterstitial);
                    } catch {
                        // ignore
                    }
                    this._hooks.onAdDidClose?.();
                };
                ad.onClose(finishInterstitial);
                this._hooks.onAdWillShow?.();
                ad.show().catch(() => finishInterstitial());
            } else {
                ad.show().catch(() => {});
            }
            return true;
        } catch {
            return false;
        }
    }

    /** Shows bottom-safe Banner Ad (strictly for Title / Modals when `bannerEnabled === true`) */
    public showBanner(): void {
        if (!this._cfg.enabled || !this._cfg.bannerEnabled || this._bannerVisible) return;
        const rt = this._runtimeProvider();
        if (!rt || !rt.createBannerAd || !this._isValidUnitId(this._cfg.bannerUnitId)) return;

        try {
            if (!this._bannerAd) {
                const win = rt.getWindowInfo?.() ?? rt.getSystemInfoSync?.() ?? { windowWidth: 375, windowHeight: 667 };
                const bottomEdge =
                    typeof win.safeArea?.bottom === 'number' && win.safeArea.bottom > 0
                        ? Math.min(win.windowHeight, win.safeArea.bottom)
                        : win.windowHeight;
                const width = Math.min(340, Math.max(300, win.windowWidth - 24));
                const left = Math.round((win.windowWidth - width) * 0.5);
                const top = Math.max(0, bottomEdge - 96);
                const b = rt.createBannerAd({
                    adUnitId: this._cfg.bannerUnitId,
                    adIntervals: 30,
                    style: { left, top, width },
                });
                b.onResize?.((sz) => {
                    if (b.style) b.style.top = Math.max(0, bottomEdge - sz.height);
                });
                b.onError?.(() => {});
                this._bannerAd = b;
            }
            this._bannerVisible = true;
            this.stats.bannerToggles++;
            this._bannerAd.show().catch(() => {});
        } catch {
            // ignore
        }
    }

    public hideBanner(): void {
        if (!this._bannerVisible && !this._bannerAd) return;
        this._bannerVisible = false;
        try {
            this._bannerAd?.hide();
        } catch {
            // ignore
        }
    }

    /** Optional Native Template / Custom Grid Ad hook (格子广告) */
    public showCustomAd(left = 12, top = 120): void {
        if (!this._cfg.enabled || !this._cfg.customAdEnabled) return;
        const rt = this._runtimeProvider();
        if (!rt || !rt.createCustomAd || !this._isValidUnitId(this._cfg.customAdUnitId)) return;
        try {
            if (!this._customAd) {
                this._customAd = rt.createCustomAd({
                    adUnitId: this._cfg.customAdUnitId,
                    adIntervals: 30,
                    style: { left, top, fixed: true },
                });
                this._customAd.onError?.(() => {});
            }
            this._customAd.show().catch(() => {});
        } catch {
            // ignore
        }
    }

    public hideCustomAd(): void {
        try {
            this._customAd?.hide();
        } catch {
            // ignore
        }
    }

    public dispose(): void {
        if (this._pendingAdWatchdog !== null) {
            clearTimeout(this._pendingAdWatchdog);
            this._pendingAdWatchdog = null;
        }
        this._busy = false;
        this.hideBanner();
        this.hideCustomAd();
        try {
            this._bannerAd?.destroy?.();
            this._customAd?.destroy?.();
        } catch {
            // ignore
        }
        this._bannerAd = null;
        this._customAd = null;
        this._interstitialAd = null;
        this._rewardedCache.clear();
    }

    private _resolveRewardedUnitId(slot: UntangleRewardSlot): string | null {
        const override = this._cfg.rewardedSlotUnitIds[slot];
        if (this._isValidUnitId(override)) return override!;
        if (this._isValidUnitId(this._cfg.rewardedVideoUnitId)) return this._cfg.rewardedVideoUnitId;
        return null;
    }

    private _isValidUnitId(id?: string): boolean {
        return typeof id === 'string' && id.trim().length > 0 && !id.startsWith('PLACEHOLDER');
    }

    private _getOrCreateRewarded(rt: WxAdRuntime, unitId: string): WxRewardedVideoAd {
        let ad = this._rewardedCache.get(unitId);
        if (!ad) {
            ad = rt.createRewardedVideoAd!({ adUnitId: unitId });
            this._rewardedCache.set(unitId, ad);
        }
        return ad;
    }
}
