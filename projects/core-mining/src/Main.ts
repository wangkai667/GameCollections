import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { SteamAdapter } from './framework/platform/adapters/SteamAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { CoreMiningGameEntry } from './game/CoreMiningGameEntry';

const { regClass } = Laya;

function resolvePlatformAdapter(): IPlatformAdapter {
    const g = globalThis as { wx?: unknown; __THREE_IN_ONE_MODE__?: string };
    if (typeof g.wx !== 'undefined') {
        return new WeChatAdapter();
    }
    if (g.__THREE_IN_ONE_MODE__ === 'steam-premium') {
        return new SteamAdapter();
    }
    return new WebMockAdapter('minigame-iaa');
}

@regClass()
export class Main extends GameRootComponent {
    protected override createEntry(root: Laya.Sprite): BaseGameEntry {
        return new CoreMiningGameEntry(root, resolvePlatformAdapter());
    }
}

export function bootStandaloneWeb(): void {
    const host = new Laya.Sprite();
    host.name = 'CoreMiningStageHost';
    Laya.stage.addChild(host);
    const entry = new CoreMiningGameEntry(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
