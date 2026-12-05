import { IDisposable } from '../interfaces/IDisposable';
import { IPoolable } from '../interfaces/IPoolable';
import { ObjectPool } from './ObjectPool';

export class PoolManager implements IDisposable {
    private readonly _pools = new Map<string, ObjectPool<IPoolable>>();

    public register<T extends IPoolable>(
        key: string,
        factory: () => T,
        prewarm = 0,
        maxSize = 1024
    ): ObjectPool<T> {
        const pool = new ObjectPool<T>(factory, prewarm, maxSize);
        this._pools.set(key, pool as unknown as ObjectPool<IPoolable>);
        return pool;
    }

    public get<T extends IPoolable>(key: string): ObjectPool<T> {
        const pool = this._pools.get(key);
        if (!pool) {
            throw new Error(`PoolManager: pool "${key}" not registered`);
        }
        return pool as unknown as ObjectPool<T>;
    }

    public dispose(): void {
        for (const pool of this._pools.values()) {
            pool.dispose();
        }
        this._pools.clear();
    }
}
