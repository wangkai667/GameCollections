import { BaseGameEntry } from '../core/BaseGameEntry';

/**
 * Thin Laya.Script lifecycle bridge. Sub-games extend or instantiate their BaseGameEntry here.
 */
export abstract class GameRootComponent extends Laya.Script {
    private _entry: BaseGameEntry | null = null;

    protected abstract createEntry(root: Laya.Sprite): BaseGameEntry;

    public override onStart(): void {
        const host = this.owner instanceof Laya.Sprite ? this.owner : Laya.stage;
        const root = new Laya.Sprite();
        root.name = 'GameEntryRoot';
        host.addChild(root);
        this._entry = this.createEntry(root);
        this._entry.start();
    }

    public override onDestroy(): void {
        if (this._entry) {
            this._entry.dispose();
            this._entry = null;
        }
    }
}
