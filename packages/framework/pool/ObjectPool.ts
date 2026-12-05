import { IDisposable } from '../interfaces/IDisposable';
import { IPoolable } from '../interfaces/IPoolable';

export class ObjectPool<T extends IPoolable> implements IDisposable {
    private readonly _factory: () => T;
    private readonly _free: T[] = [];
    private readonly _maxSize: number;

    constructor(factory: () => T, prewarm = 0, maxSize = 1024) {
        this._factory = factory;
        this._maxSize = maxSize;
        for (let i = 0; i < prewarm; i++) {
            const item = this._factory();
            item.onDespawn();
            this._free.push(item);
        }
    }

    public get freeCount(): number {
        return this._free.length;
    }

    public acquire(): T {
        const item = this._free.length > 0 ? (this._free.pop() as T) : this._factory();
        item.onSpawn();
        return item;
    }

    public release(item: T): void {
        item.onDespawn();
        if (this._free.length < this._maxSize) {
            this._free.push(item);
        }
    }

    public clear(): void {
        this._free.length = 0;
    }

    public dispose(): void {
        this.clear();
    }
}
