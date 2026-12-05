import {
    DistributionMode,
    IPlatformAdapter,
    PlatformKind,
    RewardAdPlacement,
} from '../../interfaces/IPlatformAdapter';

interface WxMiniGameApi {
    getStorageSync?: (key: string) => string;
    setStorageSync?: (key: string, value: string) => void;
    removeStorageSync?: (key: string) => void;
    vibrateShort?: (opts: { type?: 'light' | 'medium' | 'heavy' }) => void;
    createRewardedVideoAd?: (opts: { adUnitId: string }) => {
        show: () => Promise<void>;
        load: () => Promise<void>;
        onClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
        offClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
    };
}

declare const wx: WxMiniGameApi | undefined;

export class WeChatAdapter implements IPlatformAdapter {
    public readonly kind: PlatformKind = 'wechat';
    public readonly defaultMode: DistributionMode = 'minigame-iaa';
    public readonly supportsRewardAd = true;
    public readonly supportsHaptics = true;

    private readonly _adUnitIds: Partial<Record<RewardAdPlacement, string>>;

    constructor(adUnitIds: Partial<Record<RewardAdPlacement, string>> = {}) {
        this._adUnitIds = adUnitIds;
    }

    public getStorage(key: string): string | null {
        try {
            if (typeof wx !== 'undefined' && wx.getStorageSync) {
                const raw = wx.getStorageSync(key);
                return raw ? String(raw) : null;
            }
        } catch {
            // ignore
        }
        return null;
    }

    public setStorage(key: string, value: string): void {
        try {
            if (typeof wx !== 'undefined' && wx.setStorageSync) {
                wx.setStorageSync(key, value);
            }
        } catch {
            // ignore
        }
    }

    public removeStorage(key: string): void {
        try {
            if (typeof wx !== 'undefined' && wx.removeStorageSync) {
                wx.removeStorageSync(key);
            }
        } catch {
            // ignore
        }
    }

    public async showRewardAd(placement: RewardAdPlacement): Promise<boolean> {
        const adUnitId = this._adUnitIds[placement];
        if (typeof wx === 'undefined' || !wx.createRewardedVideoAd || !adUnitId) {
            return true;
        }
        const ad = wx.createRewardedVideoAd({ adUnitId });
        return new Promise<boolean>((resolve) => {
            const onClose = (res?: { isEnded?: boolean }) => {
                ad.offClose(onClose);
                resolve(res ? Boolean(res.isEnded) : true);
            };
            ad.onClose(onClose);
            ad.show().catch(() => {
                ad.load()
                    .then(() => ad.show())
                    .catch(() => {
                        ad.offClose(onClose);
                        resolve(false);
                    });
            });
        });
    }

    public vibrateShort(style: 'light' | 'medium' | 'heavy' = 'light'): void {
        if (typeof wx !== 'undefined' && wx.vibrateShort) {
            wx.vibrateShort({ type: style });
        }
    }

    public unlockAchievement(_id: string): void {
        // Optional WeChat openData achievement hook
    }
}
