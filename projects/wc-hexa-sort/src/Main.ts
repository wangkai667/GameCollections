import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { HexaSortGameEntry } from './game/HexaSortGameEntry';

const { regClass } = Laya;

function resolvePlatformAdapter(): IPlatformAdapter {
    const g = globalThis as { wx?: unknown };
    if (typeof g.wx !== 'undefined') return new WeChatAdapter();
    return new WebMockAdapter('minigame-iaa');
}

@regClass()
export class Main extends GameRootComponent {
    protected override createEntry(root: Laya.Sprite): BaseGameEntry {
        return new HexaSortGameEntry(root, resolvePlatformAdapter());
    }
}

export function bootStandaloneWeb(): void {
    const host = new Laya.Sprite();
    host.name = 'HexaSortGameEntryHost';
    Laya.stage.addChild(host);
    const entry = new HexaSortGameEntry(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
