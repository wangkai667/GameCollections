export interface IStorageLike {
    getStorage(key: string): string | null;
    setStorage(key: string, value: string): void;
    removeStorage(key: string): void;
}

interface StoredEnvelope<T> {
    v: number;
    data: T;
}

/**
 * Shared schema-versioned local persistence & roguelite draft utilities.
 * Automatically delegates storage to PlatformManager / IPlatformAdapter (Web localStorage / WeChat wx.setStorageSync)
 * with graceful corruption fallback and zero runtime allocations during combat.
 */
export class ProfileStore {
    public static load<T extends object>(
        platform: IStorageLike | null | undefined,
        key: string,
        schemaVersion: number,
        createDefaults: () => T
    ): T {
        const defaults = createDefaults();
        if (!platform) return defaults;
        const raw = platform.getStorage(key);
        if (!raw) return defaults;
        try {
            const parsed = JSON.parse(raw) as Partial<StoredEnvelope<Partial<T>>>;
            if (!parsed || parsed.v !== schemaVersion || !parsed.data || typeof parsed.data !== 'object') {
                return defaults;
            }
            return this._mergeShallowAndNested(defaults, parsed.data);
        } catch {
            return defaults;
        }
    }

    public static save<T extends object>(
        platform: IStorageLike | null | undefined,
        key: string,
        schemaVersion: number,
        data: T
    ): void {
        if (!platform) return;
        try {
            const envelope: StoredEnvelope<T> = { v: schemaVersion, data };
            platform.setStorage(key, JSON.stringify(envelope));
        } catch {
            // Storage quota / private mode errors fail silently
        }
    }

    public static reset(platform: IStorageLike | null | undefined, key: string): void {
        if (!platform) return;
        platform.removeStorage(key);
    }

    private static _mergeShallowAndNested<T extends object>(defaults: T, incoming: Partial<T>): T {
        const out = { ...defaults };
        const keys = Object.keys(defaults) as Array<keyof T>;
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const val = incoming[k];
            if (val === undefined) continue;
            const defVal = defaults[k];
            if (Array.isArray(defVal)) {
                if (Array.isArray(val)) {
                    out[k] = val.slice() as T[keyof T];
                }
            } else if (defVal !== null && typeof defVal === 'object') {
                if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
                    out[k] = { ...defVal, ...val } as T[keyof T];
                }
            } else if (typeof val === typeof defVal || defVal === null) {
                out[k] = val as T[keyof T];
            }
        }
        return out;
    }
}

/** Deterministic Park-Miller PRNG for reproducible tests & daily seeds. */
export function createSeededRng(seed: number): () => number {
    let s = Math.abs(Math.floor(seed)) % 2147483647;
    if (s <= 0) s = 1337;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

/** Pick `count` unique items from `pool` (excluding any IDs in `excludeIds`) without mutating the source array. */
export function pickUniqueDraft<T extends { id: string }>(
    pool: readonly T[],
    count: number,
    rng: () => number = Math.random,
    excludeIds?: ReadonlySet<string>
): T[] {
    const candidates: T[] = [];
    for (let i = 0; i < pool.length; i++) {
        const item = pool[i];
        if (!excludeIds || !excludeIds.has(item.id)) {
            candidates.push(item);
        }
    }
    const result: T[] = [];
    const target = Math.min(count, candidates.length);
    for (let i = 0; i < target; i++) {
        const idx = Math.floor(rng() * candidates.length);
        result.push(candidates[idx]);
        candidates.splice(idx, 1);
    }
    return result;
}
