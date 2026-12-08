/**
 * Fixed 1280x720 16:9 Stage Viewport with automatic responsive fit & exact coordinate projection.
 * Supports `bgColor = 'transparent'` so a real LayaAir 3.4 Scene3D renders seamlessly behind the 2D HUD!
 */
export class StageViewport {
    public static readonly WIDTH = 1280;
    public static readonly HEIGHT = 720;

    public readonly root: Laya.Sprite;
    public readonly content: Laya.Sprite;
    private _scale = 1;
    private _offsetX = 0;
    private _offsetY = 0;
    private _shakeX = 0;
    private _shakeY = 0;
    private _stageW = 1280;
    private _stageH = 720;
    private _skyStops: readonly string[] | null = null;
    private readonly _virtualBounds = { minX: 0, minY: 0, maxX: StageViewport.WIDTH, maxY: StageViewport.HEIGHT, width: StageViewport.WIDTH, height: StageViewport.HEIGHT };

    constructor(parent: Laya.Sprite, bgColor = '#0A0D14') {
        this.root = new Laya.Sprite();
        this.root.name = 'StageViewportRoot';
        parent.addChild(this.root);

        this.content = new Laya.Sprite();
        this.content.name = 'StageViewportContent';
        this.content.size(StageViewport.WIDTH, StageViewport.HEIGHT);
        this.root.addChild(this.content);

        this._bgColor = bgColor;
        this.resize();
        Laya.stage.on(Laya.Event.RESIZE, this, this.resize);
    }

    private readonly _bgColor: string;

    /** Full-bleed viewport bounds expressed in virtual 1280x720 coordinates (extends smoothly on 20:9 phones and 4:3 tablets). */
    public get virtualBounds(): Readonly<{ minX: number; minY: number; maxX: number; maxY: number; width: number; height: number }> {
        return this._virtualBounds;
    }

    /** Optional full-bleed vertical gradient background so ultra-wide 20:9 smartphones render zero letterbox seams! */
    public setSkyGradient(stops: readonly string[] | null): void {
        this._skyStops = stops && stops.length >= 2 ? stops : null;
        this._paintRootBackground();
    }

    private static _lerpHex(a: string, b: string, t: number): string {
        const ar = parseInt(a.slice(1, 3), 16);
        const ag = parseInt(a.slice(3, 5), 16);
        const ab = parseInt(a.slice(5, 7), 16);
        const br = parseInt(b.slice(1, 3), 16);
        const bg = parseInt(b.slice(3, 5), 16);
        const bb = parseInt(b.slice(5, 7), 16);
        const r = Math.round(ar + (br - ar) * t);
        const gg = Math.round(ag + (bg - ag) * t);
        const bl = Math.round(ab + (bb - ab) * t);
        return `#${r.toString(16).padStart(2, '0')}${gg.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
    }

    private _paintRootBackground(): void {
        const sw = this._stageW;
        const sh = this._stageH;
        const g = this.root.graphics;
        g.clear();
        if (this._skyStops && this._skyStops.length >= 2) {
            const stops = this._skyStops;
            const strips = 24;
            const contentH = StageViewport.HEIGHT * this._scale;
            const topY = this._offsetY;
            if (topY > 0.5) {
                g.drawRect(0, 0, sw, topY + 1.5, stops[0]);
            }
            const stripH = contentH / strips;
            for (let i = 0; i < strips; i++) {
                const u = (i / (strips - 1)) * (stops.length - 1);
                const idx = Math.min(stops.length - 2, Math.floor(u));
                const col = StageViewport._lerpHex(stops[idx], stops[idx + 1], u - idx);
                g.drawRect(0, topY + i * stripH, sw, stripH + 1.6, col);
            }
            const botY = topY + contentH;
            if (botY < sh - 0.5) {
                g.drawRect(0, botY - 1, sw, sh - botY + 2, stops[stops.length - 1]);
            }
            // Subtle soft atmospheric edge haze on ultra-wide 20:9 side wings for painterly cohesion
            if (this._offsetX > 12) {
                const wingW = this._offsetX;
                g.save();
                g.alpha(0.14);
                g.drawCircle(wingW * 0.45, sh * 0.88, Math.max(wingW * 1.15, sh * 0.24), '#FFFFFF');
                g.drawCircle(sw - wingW * 0.45, sh * 0.86, Math.max(wingW * 1.15, sh * 0.26), '#FFFFFF');
                g.restore();
            }
            return;
        }
        if (this._bgColor && this._bgColor !== 'transparent') {
            g.drawRect(0, 0, sw, sh, this._bgColor);
        }
    }

    public resize(): void {
        const sw = Math.max(320, Laya.stage.width || window.innerWidth || 1280);
        const sh = Math.max(240, Laya.stage.height || window.innerHeight || 720);
        this._stageW = sw;
        this._stageH = sh;
        this._scale = Math.min(sw / StageViewport.WIDTH, sh / StageViewport.HEIGHT);
        this._offsetX = (sw - StageViewport.WIDTH * this._scale) * 0.5;
        this._offsetY = (sh - StageViewport.HEIGHT * this._scale) * 0.5;

        const invS = 1 / Math.max(0.0001, this._scale);
        this._virtualBounds.minX = -this._offsetX * invS;
        this._virtualBounds.minY = -this._offsetY * invS;
        this._virtualBounds.maxX = (sw - this._offsetX) * invS;
        this._virtualBounds.maxY = (sh - this._offsetY) * invS;
        this._virtualBounds.width = sw * invS;
        this._virtualBounds.height = sh * invS;

        this._paintRootBackground();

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

    /** Zero-allocation conversion from global Laya.stage coordinates into virtual 1280x720 coordinates. */
    public stageToVirtualInto(stageX: number, stageY: number, out: { x: number; y: number }): { x: number; y: number } {
        const s = Math.max(0.0001, this._scale);
        out.x = (stageX - this._offsetX) / s;
        out.y = (stageY - this._offsetY) / s;
        return out;
    }

    /** Convert global Laya.stage pointer coordinates into virtual 1280x720 coordinates. */
    public stageToVirtual(stageX: number, stageY: number): { x: number; y: number } {
        return this.stageToVirtualInto(stageX, stageY, { x: 0, y: 0 });
    }

    public getPointerVirtual(): { x: number; y: number } {
        return this.stageToVirtual(Laya.stage.mouseX, Laya.stage.mouseY);
    }

    public dispose(): void {
        Laya.stage.off(Laya.Event.RESIZE, this, this.resize);
        this.root.destroy(true);
    }
}
