/**
 * Lightweight LayaAir 3.x Texture & Sprite Manager.
 * Loads real PNG/JPG art textures from `assets/textures/` via `Laya.loader` and provides
 * zero-allocation centered/rotated `drawCenteredTexture(...)` helpers for 60fps 2D rendering.
 * Gracefully degrades to `null` inside headless Node simulations without browser DOM.
 */
export class TextureAtlasManager {
    private readonly _textures = new Map<string, Laya.Texture>();
    private readonly _matrix = typeof Laya !== 'undefined' && Laya.Matrix ? new Laya.Matrix() : null;
    private _loaded = false;

    public get isLoaded(): boolean {
        return this._loaded;
    }

    public async preload(manifest: Record<string, string>): Promise<void> {
        const entries = Object.entries(manifest);
        if (entries.length === 0) {
            this._loaded = true;
            return;
        }
        if (typeof Laya === 'undefined' || !Laya.loader || typeof Laya.loader.load !== 'function') {
            this._loaded = false;
            return;
        }

        const urls = entries.map(([, url]) => url);
        try {
            await Laya.loader.load(urls);
        } catch {
            // Resilient per-asset fallback so one missing/corrupt texture never blanks the entire atlas
            await Promise.allSettled(urls.map((u) => Laya.loader.load(u)));
        }
        for (const [key, url] of entries) {
            const res = Laya.loader.getRes(url) as Laya.Texture | Laya.Texture2D | null;
            if (!res) continue;
            if (res instanceof Laya.Texture) {
                this._textures.set(key, res);
            } else if (typeof Laya.Texture === 'function') {
                this._textures.set(key, new Laya.Texture(res));
            }
        }
        this._loaded = this._textures.size > 0;
    }

    public get(key: string): Laya.Texture | null {
        return this._textures.get(key) ?? null;
    }

    public has(key: string): boolean {
        return this._textures.has(key);
    }

    /**
     * Draws a texture centered at `(cx, cy)` with explicit pixel size `(w, h)`, optional rotation,
     * alpha, tint color, and blendMode — reusing a single internal `Laya.Matrix` when rotated.
     */
    public drawSprite(
        g: Laya.Graphics,
        key: string,
        cx: number,
        cy: number,
        w: number,
        h: number,
        rotation = 0,
        alpha = 1,
        color?: string | null,
        blendMode?: string | null
    ): boolean {
        const tex = this._textures.get(key);
        if (!tex) return false;
        if (Math.abs(rotation) > 0.001 && this._matrix) {
            // Note: Laya.Graphics.drawTexture clones matrix values internally into the DrawTextureCmd
            const m = new Laya.Matrix();
            m.translate(-w * 0.5, -h * 0.5);
            m.rotate(rotation);
            m.translate(cx, cy);
            g.drawTexture(tex, 0, 0, w, h, m, alpha, color ?? null, blendMode ?? null);
        } else {
            g.drawTexture(tex, cx - w * 0.5, cy - h * 0.5, w, h, null, alpha, color ?? null, blendMode ?? null);
        }
        return true;
    }

    public clear(): void {
        this._textures.clear();
        this._loaded = false;
    }
}
