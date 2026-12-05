import { EventBus } from '../core/EventBus';
import { IDisposable } from '../interfaces/IDisposable';

export interface ScreenMetrics {
    width: number;
    height: number;
    isPortrait: boolean;
    safeTop: number;
    safeBottom: number;
    hudScale: number;
}

export const SCREEN_RESIZE_EVENT = 'framework:screen_resize';

export class ScreenAdapter implements IDisposable {
    private readonly _events: EventBus;
    private _metrics: ScreenMetrics = {
        width: 1280,
        height: 720,
        isPortrait: false,
        safeTop: 18,
        safeBottom: 24,
        hudScale: 1,
    };
    private _bound = false;

    constructor(events: EventBus) {
        this._events = events;
    }

    public get metrics(): ScreenMetrics {
        return this._metrics;
    }

    public bindStage(): void {
        if (this._bound) return;
        this._bound = true;
        Laya.stage.on(Laya.Event.RESIZE, this, this._onStageResize);
        this._onStageResize();
    }

    private _onStageResize(): void {
        const w = Math.max(320, Laya.stage.width || 1280);
        const h = Math.max(320, Laya.stage.height || 720);
        const isPortrait = h > w * 1.08;
        const minSide = Math.min(w, h);
        this._metrics = {
            width: w,
            height: h,
            isPortrait,
            safeTop: isPortrait ? 32 : 16,
            safeBottom: isPortrait ? 96 : 28,
            hudScale: Math.max(0.78, Math.min(1.18, minSide / 720)),
        };
        this._events.emit<ScreenMetrics>(SCREEN_RESIZE_EVENT, this._metrics);
    }

    public dispose(): void {
        if (this._bound) {
            Laya.stage.off(Laya.Event.RESIZE, this, this._onStageResize);
            this._bound = false;
        }
    }
}
