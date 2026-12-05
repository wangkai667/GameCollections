import { IDisposable } from '../interfaces/IDisposable';

export abstract class BaseView implements IDisposable {
    public readonly root: Laya.Sprite;
    private _visible = false;

    constructor(name: string) {
        this.root = new Laya.Sprite();
        this.root.name = name;
        this.root.visible = false;
    }

    public get visible(): boolean {
        return this._visible;
    }

    public show(): void {
        this._visible = true;
        this.root.visible = true;
        this.onShow();
    }

    public hide(): void {
        this._visible = false;
        this.root.visible = false;
        this.onHide();
    }

    public resize(width: number, height: number): void {
        this.root.size(width, height);
        this.onResize(width, height);
    }

    protected onShow(): void {
        // Optional override
    }

    protected onHide(): void {
        // Optional override
    }

    protected onResize(_width: number, _height: number): void {
        // Optional override
    }

    public dispose(): void {
        this.root.offAll();
        this.root.removeSelf();
        this.root.destroy(true);
    }
}
