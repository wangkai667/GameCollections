/**
 * Dual-Orientation Responsive Viewport for 《星穹魔塔 / Arcane Spire》.
 * - Mobile Primary: 9:16 Portrait (720×1280 virtual) for ergonomic single-hand thumb gameplay
 *   (TapTap Android + WeChat/Douyin MiniGame) with WeChat capsule & notch safe-area insets.
 * - Desktop / Tablet: 16:9 Landscape (1280×720 virtual) with full-bleed edge extension.
 * - Supports `?orient=portrait` or `?orient=landscape` query override for instant QA testing.
 */
export class MageTowerViewport {
    public readonly root: Laya.Sprite;
    public readonly content: Laya.Sprite;

    public isPortrait = true;
    public width = 720;
    public height = 1280;
    public safeTop = 16;
    public safeBottom = 18;
    public capsuleRightInset = 0;

    private _scale = 1;
    private _offsetX = 0;
    private _offsetY = 0;
    private _shakeX = 0;
    private _shakeY = 0;
    private _stageW = 720;
    private _stageH = 1280;
    private readonly _virtualBounds = { minX: 0, minY: 0, maxX: 720, maxY: 1280, width: 720, height: 1280 };
    private readonly _projOut = new Laya.Vector4();
    private readonly _projIn = new Laya.Vector3();

    constructor(parent: Laya.Sprite) {
        this.root = new Laya.Sprite();
        this.root.name = 'MageTowerViewportRoot';
        parent.addChild(this.root);

        this.content = new Laya.Sprite();
        this.content.name = 'MageTowerViewportContent';
        this.root.addChild(this.content);

        this.resize();
        Laya.stage.on(Laya.Event.RESIZE, this, this.resize);
    }

    public get virtualBounds(): Readonly<{ minX: number; minY: number; maxX: number; maxY: number; width: number; height: number }> {
        return this._virtualBounds;
    }

    private _resolveOrientOverride(): 'portrait' | 'landscape' | null {
        if (typeof window === 'undefined' || !window.location?.search) return null;
        const q = window.location.search;
        if (q.includes('orient=portrait')) return 'portrait';
        if (q.includes('orient=landscape')) return 'landscape';
        return null;
    }

    public resize(): void {
        const sw = Math.max(240, Laya.stage.width || (typeof window !== 'undefined' ? window.innerWidth : 720));
        const sh = Math.max(240, Laya.stage.height || (typeof window !== 'undefined' ? window.innerHeight : 1280));
        this._stageW = sw;
        this._stageH = sh;

        const override = this._resolveOrientOverride();
        this.isPortrait = override ? override === 'portrait' : sh > sw * 1.02;
        this.width = this.isPortrait ? 720 : 1280;
        this.height = this.isPortrait ? 1280 : 720;

        this._scale = Math.min(sw / this.width, sh / this.height);
        this._offsetX = (sw - this.width * this._scale) * 0.5;
        this._offsetY = (sh - this.height * this._scale) * 0.5;

        const invS = 1 / Math.max(0.0001, this._scale);
        this._virtualBounds.minX = -this._offsetX * invS;
        this._virtualBounds.minY = -this._offsetY * invS;
        this._virtualBounds.maxX = (sw - this._offsetX) * invS;
        this._virtualBounds.maxY = (sh - this._offsetY) * invS;
        this._virtualBounds.width = sw * invS;
        this._virtualBounds.height = sh * invS;

        // Compute safe-area insets for notches & WeChat/Douyin MiniGame top-right capsule button
        this.safeTop = this.isPortrait ? 18 : 8;
        this.safeBottom = this.isPortrait ? 20 : 8;
        this.capsuleRightInset = 0;
        try {
            const mini = (globalThis as {
                wx?: { getMenuButtonBoundingClientRect?: () => { bottom: number; left: number; width: number }; getWindowInfo?: () => { statusBarHeight?: number; safeArea?: { top: number; bottom: number }; screenHeight?: number; windowWidth?: number } };
                tt?: { getMenuButtonBoundingClientRect?: () => { bottom: number; left: number; width: number }; getSystemInfoSync?: () => { statusBarHeight?: number } };
            });
            const api = mini.wx || mini.tt;
            if (api?.getMenuButtonBoundingClientRect) {
                const rect = api.getMenuButtonBoundingClientRect();
                if (rect && rect.bottom > 0) {
                    const topVirtual = (rect.bottom + 6) * invS;
                    this.safeTop = Math.max(this.safeTop, Math.min(110, Math.round(topVirtual)));
                    this.capsuleRightInset = Math.round((rect.width + 18) * invS);
                }
            }
            if (mini.wx?.getWindowInfo) {
                const wi = mini.wx.getWindowInfo();
                if (wi?.safeArea && wi.screenHeight && wi.screenHeight > wi.safeArea.bottom) {
                    const botPx = wi.screenHeight - wi.safeArea.bottom;
                    this.safeBottom = Math.max(this.safeBottom, Math.min(64, Math.round(botPx * invS)));
                }
            }
        } catch {
            // Fallback safe defaults
        }

        this.content.size(this.width, this.height);
        this.content.scale(this._scale, this._scale);
        this._applyPos();
    }

    public setShake(x: number, y: number): void {
        this._shakeX = x;
        this._shakeY = y;
        this._applyPos();
    }

    private _applyPos(): void {
        this.content.pos(
            this._offsetX + this._shakeX * this._scale,
            this._offsetY + this._shakeY * this._scale
        );
    }

    public stageToVirtualInto(stageX: number, stageY: number, out: { x: number; y: number }): { x: number; y: number } {
        const s = Math.max(0.0001, this._scale);
        out.x = (stageX - this._offsetX) / s;
        out.y = (stageY - this._offsetY) / s;
        return out;
    }

    public stageToVirtual(stageX: number, stageY: number): { x: number; y: number } {
        return this.stageToVirtualInto(stageX, stageY, { x: 0, y: 0 });
    }

    /** Zero-allocation 3D world point projection into current virtual HUD coordinates. */
    public projectWorldToVirtualInto(
        camera: Laya.Camera,
        wx: number,
        wy: number,
        wz: number,
        out: { x: number; y: number; visible: boolean }
    ): { x: number; y: number; visible: boolean } {
        this._projIn.setValue(wx, wy, wz);
        camera.worldToViewportPoint(this._projIn, this._projOut);
        const z = this._projOut.z;
        out.visible = z >= 0 && z <= 1;
        this.stageToVirtualInto(this._projOut.x, this._projOut.y, out);
        return out;
    }

    public dispose(): void {
        Laya.stage.off(Laya.Event.RESIZE, this, this.resize);
        this.root.destroy(true);
    }
}
