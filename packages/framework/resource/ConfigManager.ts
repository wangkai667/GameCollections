export class ConfigManager {
    private readonly _tables = new Map<string, unknown>();

    public register<T>(key: string, data: T): void {
        this._tables.set(key, data);
    }

    public get<T>(key: string): T {
        if (!this._tables.has(key)) {
            throw new Error(`ConfigManager: missing config "${key}"`);
        }
        return this._tables.get(key) as T;
    }

    public has(key: string): boolean {
        return this._tables.has(key);
    }
}
