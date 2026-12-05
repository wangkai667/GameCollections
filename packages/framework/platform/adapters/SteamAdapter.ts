import {
    DistributionMode,
    IPlatformAdapter,
    PlatformKind,
    RewardAdPlacement,
} from '../../interfaces/IPlatformAdapter';
import { WebMockAdapter } from './WebMockAdapter';

export class SteamAdapter extends WebMockAdapter implements IPlatformAdapter {
    public override readonly kind: PlatformKind = 'steam';
    public override readonly defaultMode: DistributionMode = 'steam-premium';
    public override readonly supportsRewardAd = false;

    private readonly _unlocked = new Set<string>();

    constructor() {
        super('steam-premium');
    }

    public override async showRewardAd(_placement: RewardAdPlacement): Promise<boolean> {
        return false;
    }

    public override unlockAchievement(id: string): void {
        this._unlocked.add(id);
    }

    public hasAchievement(id: string): boolean {
        return this._unlocked.has(id);
    }
}
