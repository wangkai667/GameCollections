import {
    DistributionMode,
    IPlatformAdapter,
    RewardAdPlacement,
} from '../interfaces/IPlatformAdapter';

export class PlatformManager {
    private readonly _adapter: IPlatformAdapter;
    private _mode: DistributionMode;

    constructor(adapter: IPlatformAdapter) {
        this._adapter = adapter;
        this._mode = adapter.defaultMode;
    }

    public get adapter(): IPlatformAdapter {
        return this._adapter;
    }

    public get mode(): DistributionMode {
        return this._mode;
    }

    public get isSteamMode(): boolean {
        return this._mode === 'steam-premium';
    }

    public get isIaaMode(): boolean {
        return this._mode === 'minigame-iaa';
    }

    public setMode(mode: DistributionMode): void {
        this._mode = mode;
    }

    public togglePreviewMode(): DistributionMode {
        this._mode = this._mode === 'minigame-iaa' ? 'steam-premium' : 'minigame-iaa';
        return this._mode;
    }

    public async requestRewardAd(placement: RewardAdPlacement): Promise<boolean> {
        if (this.isSteamMode) return false;
        return this._adapter.showRewardAd(placement);
    }

    public getStorage(key: string): string | null {
        return this._adapter.getStorage(key);
    }

    public setStorage(key: string, value: string): void {
        this._adapter.setStorage(key, value);
    }

    public removeStorage(key: string): void {
        this._adapter.removeStorage(key);
    }

    public vibrate(style: 'light' | 'medium' | 'heavy' = 'light'): void {
        this._adapter.vibrateShort(style);
    }

    public unlockAchievement(id: string): void {
        this._adapter.unlockAchievement(id);
    }
}
