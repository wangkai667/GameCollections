export type PlatformKind = 'web' | 'wechat' | 'tap' | 'steam';

export type DistributionMode = 'minigame-iaa' | 'steam-premium';

export type RewardAdPlacement = 'run_double' | 'boss_continue' | 'overdrive_trial';

export interface IPlatformAdapter {
    readonly kind: PlatformKind;
    readonly defaultMode: DistributionMode;
    readonly supportsRewardAd: boolean;
    readonly supportsHaptics: boolean;

    getStorage(key: string): string | null;
    setStorage(key: string, value: string): void;
    removeStorage(key: string): void;

    showRewardAd(placement: RewardAdPlacement): Promise<boolean>;
    vibrateShort(style?: 'light' | 'medium' | 'heavy'): void;
    unlockAchievement(id: string): void;
}
