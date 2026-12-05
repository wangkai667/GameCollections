import { IDisposable } from '../interfaces/IDisposable';
import { IPlatformAdapter } from '../interfaces/IPlatformAdapter';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { TimeManager } from './TimeManager';
import { PoolManager } from '../pool/PoolManager';
import { AudioManager } from '../resource/AudioManager';
import { PlatformManager } from '../platform/PlatformManager';
import { ScreenAdapter } from '../ui/ScreenAdapter';
import { UIManager } from '../ui/UIManager';

export abstract class BaseGameEntry implements IDisposable {
    public readonly events: EventBus;
    public readonly time: TimeManager;
    public readonly loop: GameLoop;
    public readonly pools: PoolManager;
    public readonly audio: AudioManager;
    public readonly platform: PlatformManager;
    public readonly screen: ScreenAdapter;
    public readonly ui: UIManager;
    public readonly root: Laya.Sprite;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        this.root = stageRoot;
        this.events = new EventBus();
        this.time = new TimeManager();
        this.loop = new GameLoop(this.time);
        this.pools = new PoolManager();
        this.audio = new AudioManager();
        this.platform = new PlatformManager(adapter);
        this.screen = new ScreenAdapter(this.events);
        this.ui = new UIManager(stageRoot, this.screen);
    }

    public start(): void {
        this.screen.bindStage();
        this.onInit();
        this.loop.start();
        this.onStart();
    }

    protected abstract onInit(): void;
    protected abstract onStart(): void;

    protected onDispose(): void {
        // Optional override
    }

    public dispose(): void {
        this.loop.stop();
        this.onDispose();
        this.loop.dispose();
        this.ui.dispose();
        this.screen.dispose();
        this.pools.dispose();
        this.audio.dispose();
        this.events.dispose();
    }
}
