export class AssetManager {
    public async load<T = unknown>(url: string): Promise<T> {
        return (await Laya.loader.load(url)) as T;
    }

    public getRes<T = unknown>(url: string): T | null {
        const res = Laya.loader.getRes(url) as T | undefined;
        return res ?? null;
    }

    public release(url: string): void {
        Laya.loader.clearRes(url);
    }
}
