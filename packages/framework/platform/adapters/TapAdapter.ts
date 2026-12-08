import { WebMockAdapter } from './WebMockAdapter';
import { PlatformKind, RewardAdPlacement } from '../../interfaces/IPlatformAdapter';

interface TapSdkRuntimeHook {
    showRewardAd?: (placement: string) => Promise<boolean> | boolean;
    unlockAchievement?: (id: string) => boolean;
    vibrate?: (durationMs: number, intensity?: number) => void;
}

function getTapSdk(): TapSdkRuntimeHook | undefined {
    return (globalThis as { __TAPTAP_SDK__?: TapSdkRuntimeHook }).__TAPTAP_SDK__;
}

export class TapAdapter extends WebMockAdapter {
    public override readonly kind: PlatformKind = 'tap';

    constructor() {
        super('minigame-iaa');
    }

    public override async showRewardAd(placement: RewardAdPlacement): Promise<boolean> {
        const sdk = getTapSdk();
        if (sdk && typeof sdk.showRewardAd === 'function') {
            try {
                const res = await sdk.showRewardAd(placement);
                return Boolean(res);
            } catch {
                return false;
            }
        }
        return super.showRewardAd(placement);
    }

    public override unlockAchievement(id: string): void {
        try {
            getTapSdk()?.unlockAchievement?.(id);
        } catch {
            // ignore native bridge failures
        }
        super.unlockAchievement(id);
    }

    public override vibrateShort(style: 'light' | 'medium' | 'heavy' = 'light'): void {
        const sdk = getTapSdk();
        if (sdk && typeof sdk.vibrate === 'function') {
            const ms = style === 'heavy' ? 45 : style === 'medium' ? 28 : 16;
            const intensity = style === 'heavy' ? 0.9 : style === 'medium' ? 0.65 : 0.4;
            try {
                sdk.vibrate(ms, intensity);
                return;
            } catch {
                // fall through
            }
        }
        super.vibrateShort(style);
    }
}
