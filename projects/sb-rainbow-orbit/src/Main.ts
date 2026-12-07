import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { SteamAdapter } from './framework/platform/adapters/SteamAdapter';
import { TapAdapter } from './framework/platform/adapters/TapAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { RainbowOrbitGameEntry } from './game/RainbowOrbitGameEntry';

const { regClass } = Laya;

interface SteamworksBridge {
    unlockAchievement?: (apiName: string) => boolean;
    setRichPresence?: (key: string, value: string) => boolean;
}

interface TapTapBridge {
    unlockAchievement?: (achId: string) => boolean;
    vibrate?: (durationMs: number, intensity?: number) => void;
}

class LiveSteamOrbitAdapter extends SteamAdapter {
    private readonly _bridge: SteamworksBridge;
    constructor(bridge: SteamworksBridge) {
        super();
        this._bridge = bridge;
    }
    public override unlockAchievement(id: string): void {
        super.unlockAchievement(id);
        try {
            this._bridge.unlockAchievement?.(id);
        } catch {
            // ignore IPC failure
        }
    }
}

class LiveTapOrbitAdapter extends TapAdapter {
    public override readonly supportsHaptics = true;
    private readonly _bridge: TapTapBridge;
    constructor(bridge: TapTapBridge) {
        super();
        this._bridge = bridge;
    }
    public override unlockAchievement(id: string): void {
        super.unlockAchievement(id);
        try {
            this._bridge.unlockAchievement?.(id);
        } catch {
            // ignore bridge failure
        }
    }
    public override vibrateShort(type: 'light' | 'medium' | 'heavy' = 'light'): void {
        try {
            const ms = type === 'heavy' ? 36 : type === 'medium' ? 20 : 10;
            const intensity = type === 'heavy' ? 0.85 : type === 'medium' ? 0.55 : 0.3;
            this._bridge.vibrate?.(ms, intensity);
        } catch {
            // ignore bridge failure
        }
    }
}

function resolvePlatformAdapter(): IPlatformAdapter {
    const g = globalThis as {
        wx?: unknown;
        __STEAMWORKS__?: SteamworksBridge;
        __TAPTAP_SDK__?: TapTapBridge;
    };
    if (typeof g.wx !== 'undefined') return new WeChatAdapter();
    if (g.__STEAMWORKS__) return new LiveSteamOrbitAdapter(g.__STEAMWORKS__);
    if (g.__TAPTAP_SDK__) return new LiveTapOrbitAdapter(g.__TAPTAP_SDK__);
    return new WebMockAdapter('minigame-iaa');
}

function hideHubBackIfStandalone(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const g = globalThis as { __STEAMWORKS__?: unknown; __TAPTAP_SDK__?: unknown; wx?: unknown };
    const isStandalone =
        Boolean(g.__STEAMWORKS__ || g.__TAPTAP_SDK__ || g.wx) ||
        (typeof window.location?.search === 'string' && window.location.search.includes('standalone=1'));
    if (isStandalone) {
        const btn = typeof document.getElementById === 'function' ? document.getElementById('hub-back') : null;
        if (btn?.style) btn.style.display = 'none';
    }
}

@regClass()
export class Main extends GameRootComponent {
    protected override createEntry(root: Laya.Sprite): BaseGameEntry {
        hideHubBackIfStandalone();
        return new RainbowOrbitGameEntry(root, resolvePlatformAdapter());
    }
}

export function bootStandaloneWeb(): void {
    hideHubBackIfStandalone();
    const host = new Laya.Sprite();
    host.name = 'RainbowOrbitGameEntryHost';
    Laya.stage.addChild(host);
    const entry = new RainbowOrbitGameEntry(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
