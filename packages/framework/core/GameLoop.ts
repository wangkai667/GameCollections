import { IDisposable } from '../interfaces/IDisposable';
import { IUpdatable } from '../interfaces/IUpdatable';
import { TimeManager } from './TimeManager';

export class GameLoop implements IDisposable {
    private readonly _updatables = new Set<IUpdatable>();
    private readonly _time: TimeManager;
    private _running = false;

    constructor(time: TimeManager) {
        this._time = time;
    }

    public register(target: IUpdatable): void {
        this._updatables.add(target);
    }

    public unregister(target: IUpdatable): void {
        this._updatables.delete(target);
    }

    public start(): void {
        if (this._running) return;
        this._running = true;
        Laya.timer.frameLoop(1, this, this._onTick);
    }

    public stop(): void {
        if (!this._running) return;
        this._running = false;
        Laya.timer.clear(this, this._onTick);
    }

    private _onTick(): void {
        const rawSec = Laya.timer.delta / 1000;
        const { dt, unscaledDt } = this._time.step(rawSec);
        for (const item of this._updatables) {
            item.update(dt, unscaledDt);
        }
    }

    public dispose(): void {
        this.stop();
        this._updatables.clear();
    }
}
