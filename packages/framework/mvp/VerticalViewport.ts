/**
 * Fixed 720x1280 (9:16 Portrait) WeChat MiniGame Stage Viewport with responsive fit,
 * subtle phone bezel framing on wide desktop screens, exact pointer projection, and screen shake.
 */
export class VerticalViewport {
    public static readonly WIDTH = 720;
    public static readonly HEIGHT = 1280;

    public readonly root: Laya.Sprite;
    public readonly content: Laya.Sprite;
    private readonly _outerBg: string;
    private _scale = 1;
    private _offsetX = 0;
    private _offsetY = 0;
    private _shakeX = 0;
    private _shakeY = 0;

    constructor(parent: Laya.Sprite, outerBg = '#0C111D') {
        this._outerBg = outerBg;
        this.root = new Laya.Sprite();
        this.root.name = 'VerticalViewportRoot';
        parent.addChild(this.root);

        this.content = new Laya.Sprite();
        this.content.name = 'VerticalViewportContent';
        this.content.size(VerticalViewport.WIDTH, VerticalViewport.HEIGHT);
        this.content.scrollRect = new Laya.Rectangle(0, 0, VerticalViewport.WIDTH, VerticalViewport.HEIGHT);
        this.root.addChild(this.content);

        this.resize();
        Laya.stage.on(Laya.Event.RESIZE, this, this.resize);
    }

    public resize(): void {
        const sw = Math.max(240, Laya.stage.width || window.innerWidth || 720);
        const sh = Math.max(320, Laya.stage.height || window.innerHeight || 1280);
        this._scale = Math.min(sw / VerticalViewport.WIDTH, sh / VerticalViewport.HEIGHT);
        this._offsetX = (sw - VerticalViewport.WIDTH * this._scale) * 0.5;
        this._offsetY = (sh - VerticalViewport.HEIGHT * this._scale) * 0.5;

        this.root.graphics.clear();
        this.root.graphics.drawRect(0, 0, sw, sh, this._outerBg);
        // Subtle clean frame border on desktop wide screens
        if (this._offsetX > 6) {
            this.root.graphics.drawRect(
                this._offsetX - 3,
                this._offsetY - 3,
                VerticalViewport.WIDTH * this._scale + 6,
                VerticalViewport.HEIGHT * this._scale + 6,
                undefined,
                '#334155',
                3
            );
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

    public stageToVirtual(stageX: number, stageY: number): { x: number; y: number } {
        const s = Math.max(0.0001, this._scale);
        return {
            x: (stageX - this._offsetX) / s,
            y: (stageY - this._offsetY) / s,
        };
    }

    public getPointerVirtual(): { x: number; y: number } {
        return this.stageToVirtual(Laya.stage.mouseX, Laya.stage.mouseY);
    }

    public dispose(): void {
        Laya.stage.off(Laya.Event.RESIZE, this, this.resize);
        this.root.destroy(true);
    }
}
