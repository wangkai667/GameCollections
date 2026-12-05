import {
    DistributionMode,
    IPlatformAdapter,
    PlatformKind,
    RewardAdPlacement,
} from '../../interfaces/IPlatformAdapter';

export class WebMockAdapter implements IPlatformAdapter {
    public readonly kind: PlatformKind = 'web';
    public readonly defaultMode: DistributionMode;
    public readonly supportsRewardAd: boolean = true;
    public readonly supportsHaptics: boolean = false;

    constructor(defaultMode: DistributionMode = 'minigame-iaa') {
        this.defaultMode = defaultMode;
    }

    public getStorage(key: string): string | null {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage.getItem(key);
            }
        } catch {
            // Fallback to Laya.LocalStorage
        }
        if (typeof Laya !== 'undefined' && Laya.LocalStorage) {
            return Laya.LocalStorage.getItem(key);
        }
        return null;
    }

    public setStorage(key: string, value: string): void {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem(key, value);
                return;
            }
        } catch {
            // Fallback
        }
        if (typeof Laya !== 'undefined' && Laya.LocalStorage) {
            Laya.LocalStorage.setItem(key, value);
        }
    }

    public removeStorage(key: string): void {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.removeItem(key);
                return;
            }
        } catch {
            // Fallback
        }
        if (typeof Laya !== 'undefined' && Laya.LocalStorage) {
            Laya.LocalStorage.removeItem(key);
        }
    }

    public async showRewardAd(_placement: RewardAdPlacement): Promise<boolean> {
        return new Promise<boolean>((resolve) => {
            setTimeout(() => resolve(true), 240);
        });
    }

    public vibrateShort(_style?: 'light' | 'medium' | 'heavy'): void {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
        }
    }

    public unlockAchievement(_id: string): void {
        // No-op in web preview
    }
}
