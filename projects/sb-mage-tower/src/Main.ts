import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { SteamAdapter } from './framework/platform/adapters/SteamAdapter';
import { TapAdapter } from './framework/platform/adapters/TapAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { MageTowerGameEntry } from './game/MageTowerGameEntry';

const { regClass } = Laya;

function resolvePlatformAdapter(): IPlatformAdapter {
    const g = globalThis as {
        wx?: unknown;
        tt?: unknown;
        __TAPTAP_SDK__?: unknown;
        __STEAMWORKS__?: unknown;
        __WX_AD_UNITS__?: Partial<Record<'run_double' | 'boss_continue' | 'overdrive_trial', string>>;
    };
    if (typeof g.__STEAMWORKS__ !== 'undefined') return new SteamAdapter();
    if (typeof g.__TAPTAP_SDK__ !== 'undefined') return new TapAdapter();
    if (typeof g.wx !== 'undefined' || typeof g.tt !== 'undefined') {
        return new WeChatAdapter(g.__WX_AD_UNITS__ ?? {});
    }
    return new WebMockAdapter('minigame-iaa');
}

@regClass()
export class Main extends GameRootComponent {
    protected override createEntry(root: Laya.Sprite): BaseGameEntry {
        return new MageTowerGameEntry(root, resolvePlatformAdapter());
    }
}

export function bootStandaloneWeb(): void {
    const host = new Laya.Sprite();
    host.name = 'MageTowerGameEntryHost';
    Laya.stage.addChild(host);
    const entry = new MageTowerGameEntry(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
