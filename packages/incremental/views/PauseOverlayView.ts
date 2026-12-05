import { BaseView } from '../../framework/oop/BaseView';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { IncrementalTheme } from '../models/IncrementalTypes';

/**
 * Clean auto-pause overlay triggered when browser tab/app goes into background.
 */
export class PauseOverlayView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _bg = new Laya.Sprite();
    private readonly _title = new Laya.Text();
    private readonly _sub = new Laya.Text();
    private readonly _btnResume: TactileButton;
    private _w = 1280;
    private _h = 720;

    constructor(theme: IncrementalTheme, audio: AudioManager, onResume: () => void) {
        super('PauseOverlayView');
        this._theme = theme;

        this.root.mouseEnabled = true;
        this._bg.mouseEnabled = true;
        this.root.addChild(this._bg);

        this._title.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._title.fontSize = 26;
        this._title.bold = true;
        this._title.color = '#FFFFFF';
        this._title.align = 'center';
        this._title.valign = 'middle';
        this._title.text = '已暂停 · PAUSED';
        this._title.mouseEnabled = false;

        this._sub.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._sub.fontSize = 14;
        this._sub.color = '#CBD5E1';
        this._sub.align = 'center';
        this._sub.valign = 'middle';
        this._sub.text = '切回前台后可随时继续本局倒计时';
        this._sub.mouseEnabled = false;

        this.root.addChild(this._title);
        this.root.addChild(this._sub);

        this._btnResume = new TactileButton('继续游戏 RESUME', onResume, audio);
        this.root.addChild(this._btnResume.node);
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bg.size(width, height);
        if (this.visible) this.redraw();
    }

    protected override onShow(): void {
        this.redraw();
    }

    public redraw(): void {
        const g = this._bg.graphics;
        g.clear();
        g.drawRect(0, 0, this._w, this._h, 'rgba(10,14,22,0.72)');
        this._title.pos(0, this._h * 0.5 - 66);
        this._title.size(this._w, 34);
        this._sub.pos(0, this._h * 0.5 - 28);
        this._sub.size(this._w, 22);
        this._btnResume.layout(this._w * 0.5 - 104, this._h * 0.5 + 14, 208, 48, '继续游戏 RESUME', {
            fill: this._theme.accentColor,
            hoverFill: this._theme.accentSecondary,
            stroke: '#FFFFFF',
            textColor: '#FFFFFF',
            fontSize: 16,
            radius: 12,
        });
    }
}
