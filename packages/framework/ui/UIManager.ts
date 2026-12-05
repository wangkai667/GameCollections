import { IDisposable } from '../interfaces/IDisposable';
import { BaseView } from '../oop/BaseView';
import { ScreenAdapter } from './ScreenAdapter';

export class UIManager implements IDisposable {
    public readonly gameLayer: Laya.Sprite;
    public readonly hudLayer: Laya.Sprite;
    public readonly modalLayer: Laya.Sprite;

    private readonly _views = new Map<string, BaseView>();
    private readonly _screen: ScreenAdapter;

    constructor(root: Laya.Sprite, screen: ScreenAdapter) {
        this._screen = screen;

        this.gameLayer = new Laya.Sprite();
        this.gameLayer.name = 'GameLayer';

        this.hudLayer = new Laya.Sprite();
        this.hudLayer.name = 'HudLayer';
        this.hudLayer.mouseThrough = true;

        this.modalLayer = new Laya.Sprite();
        this.modalLayer.name = 'ModalLayer';
        this.modalLayer.mouseThrough = true;

        root.addChild(this.gameLayer);
        root.addChild(this.hudLayer);
        root.addChild(this.modalLayer);
    }

    public registerView(key: string, view: BaseView, layer: 'game' | 'hud' | 'modal' = 'hud'): void {
        this._views.set(key, view);
        const parent =
            layer === 'game' ? this.gameLayer : layer === 'modal' ? this.modalLayer : this.hudLayer;
        parent.addChild(view.root);
        const { width, height } = this._screen.metrics;
        view.resize(width, height);
    }

    public getView<T extends BaseView>(key: string): T {
        const view = this._views.get(key);
        if (!view) {
            throw new Error(`UIManager: view "${key}" not found`);
        }
        return view as T;
    }

    public resizeAll(width: number, height: number): void {
        for (const view of this._views.values()) {
            view.resize(width, height);
        }
    }

    public dispose(): void {
        for (const view of this._views.values()) {
            view.dispose();
        }
        this._views.clear();
        this.gameLayer.destroy(true);
        this.hudLayer.destroy(true);
        this.modalLayer.destroy(true);
    }
}
