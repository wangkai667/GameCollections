import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { SteamAdapter } from './framework/platform/adapters/SteamAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { InkSwordGameEntry } from './game/InkSwordGameEntry';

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
        return new InkSwordGameEntry(root, resolvePlatformAdapter());
    }
}

/** Standalone web preview boot helper used by scripts/build-web.mjs */
export function bootStandaloneWeb(): void {
    const host = new Laya.Sprite();
    host.name = 'InkSwordStageHost';
    Laya.stage.addChild(host);
    const entry = new InkSwordGameEntry(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
