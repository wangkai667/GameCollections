import {
    DistributionMode,
    IPlatformAdapter,
    PlatformKind,
    RewardAdPlacement,
} from '../../interfaces/IPlatformAdapter';

interface MiniGameRewardAd {
    show: () => Promise<void>;
    load: () => Promise<void>;
    onClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
    offClose?: (cb: (res?: { isEnded?: boolean }) => void) => void;
    onError?: (cb: (err?: unknown) => void) => void;
    offError?: (cb: (err?: unknown) => void) => void;
}

interface MiniGameRuntimeApi {
    getStorageSync?: (key: string) => string;
    setStorageSync?: (key: string, value: string) => void;
    removeStorageSync?: (key: string) => void;
    vibrateShort?: (opts: { type?: 'light' | 'medium' | 'heavy' }) => void;
    createRewardedVideoAd?: (opts: { adUnitId: string }) => MiniGameRewardAd;
}

function getMiniGameRuntime(): MiniGameRuntimeApi | undefined {
    const g = globalThis as { wx?: MiniGameRuntimeApi; tt?: MiniGameRuntimeApi };
    return g.wx ?? g.tt;
}

export class WeChatAdapter implements IPlatformAdapter {
    public readonly kind: PlatformKind = 'wechat';
    public readonly defaultMode: DistributionMode = 'minigame-iaa';
    public readonly supportsRewardAd = true;
    public readonly supportsHaptics = true;

    private readonly _adUnitIds: Partial<Record<RewardAdPlacement, string>>;
    private readonly _adCache = new Map<string, MiniGameRewardAd>();

    constructor(adUnitIds: Partial<Record<RewardAdPlacement, string>> = {}) {
        this._adUnitIds = adUnitIds;
    }

    public getStorage(key: string): string | null {
        try {
            const rt = getMiniGameRuntime();
            if (rt && rt.getStorageSync) {
                const raw = rt.getStorageSync(key);
                return raw ? String(raw) : null;
            }
        } catch {
            // ignore
        }
        return null;
    }

    public setStorage(key: string, value: string): void {
        try {
            const rt = getMiniGameRuntime();
            if (rt && rt.setStorageSync) {
                rt.setStorageSync(key, value);
            }
        } catch {
            // ignore
        }
    }

    public removeStorage(key: string): void {
        try {
            const rt = getMiniGameRuntime();
            if (rt && rt.removeStorageSync) {
                rt.removeStorageSync(key);
            }
        } catch {
            // ignore
        }
    }

    public async showRewardAd(placement: RewardAdPlacement): Promise<boolean> {
        const adUnitId = this._adUnitIds[placement];
        const rt = getMiniGameRuntime();
        // Dev preview / staging fallback when no real ad unit is bound yet
        if (!rt || !rt.createRewardedVideoAd || !adUnitId || adUnitId.startsWith('PLACEHOLDER')) {
            return true;
        }
        let ad = this._adCache.get(adUnitId);
        if (!ad) {
            ad = rt.createRewardedVideoAd({ adUnitId });
            this._adCache.set(adUnitId, ad);
        }
        return new Promise<boolean>((resolve) => {
            let settled = false;
            let retryingLoad = false;
            const finish = (rewarded: boolean) => {
                if (settled) return;
                settled = true;
                try {
                    ad!.offClose?.(onClose);
                    ad!.offError?.(onError);
                } catch {
                    // ignore
                }
                resolve(rewarded);
            };
            const onClose = (res?: { isEnded?: boolean }) => {
                // WeChat/Douyin return { isEnded: true } only when user finishes full rewarded video
                finish(res ? Boolean(res.isEnded) : false);
            };
            const onError = () => {
                if (retryingLoad) return;
                finish(false);
            };
            ad!.onClose(onClose);
            ad!.onError?.(onError);
            retryingLoad = true;
            ad!.show()
                .then(() => {
                    retryingLoad = false;
                })
                .catch(() => {
                    ad!.load()
                        .then(() => {
                            retryingLoad = false;
                            return ad!.show();
                        })
                        .catch(() => {
                            retryingLoad = false;
                            finish(false);
                        });
                });
        });
    }

    public vibrateShort(style: 'light' | 'medium' | 'heavy' = 'light'): void {
        try {
            const rt = getMiniGameRuntime();
            if (rt && rt.vibrateShort) {
                rt.vibrateShort({ type: style });
            }
        } catch {
            // ignore
        }
    }

    public unlockAchievement(_id: string): void {
        // Optional WeChat/Douyin OpenData achievement hook
    }
}
