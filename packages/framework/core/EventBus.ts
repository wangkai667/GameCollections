import { IDisposable } from '../interfaces/IDisposable';

type EventHandler<T = unknown> = (payload: T) => void;

export class EventBus implements IDisposable {
    private readonly _listeners = new Map<string, Set<EventHandler<unknown>>>();

    public on<T>(event: string, handler: EventHandler<T>): () => void {
        let bucket = this._listeners.get(event);
        if (!bucket) {
            bucket = new Set();
            this._listeners.set(event, bucket);
        }
        const wrapped = handler as EventHandler<unknown>;
        bucket.add(wrapped);
        return () => this.off(event, handler);
    }

    public once<T>(event: string, handler: EventHandler<T>): () => void {
        const off = this.on<T>(event, (payload) => {
            off();
            handler(payload);
        });
        return off;
    }

    public off<T>(event: string, handler: EventHandler<T>): void {
        const bucket = this._listeners.get(event);
        if (!bucket) return;
        bucket.delete(handler as EventHandler<unknown>);
        if (bucket.size === 0) {
            this._listeners.delete(event);
        }
    }

    public emit<T>(event: string, payload: T): void {
        const bucket = this._listeners.get(event);
        if (!bucket || bucket.size === 0) return;
        for (const fn of Array.from(bucket)) {
            fn(payload);
        }
    }

    public clear(): void {
        this._listeners.clear();
    }

    public dispose(): void {
        this.clear();
    }
}
