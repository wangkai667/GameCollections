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

    public resize(): void {
        const sw = Math.max(320, Laya.stage.width || window.innerWidth || 1280);
        const sh = Math.max(240, Laya.stage.height || window.innerHeight || 720);
        this._scale = Math.min(sw / StageViewport.WIDTH, sh / StageViewport.HEIGHT);
        this._offsetX = (sw - StageViewport.WIDTH * this._scale) * 0.5;
        this._offsetY = (sh - StageViewport.HEIGHT * this._scale) * 0.5;

        this.root.graphics.clear();
        if (this._bgColor && this._bgColor !== 'transparent') {
            this.root.graphics.drawRect(0, 0, sw, sh, this._bgColor);
        }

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
