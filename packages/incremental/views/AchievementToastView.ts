import { BaseView } from '../../framework/oop/BaseView';
import { IncrementalTheme } from '../models/IncrementalTypes';
import { AchievementDef } from '../models/MetaProgressModel';

/**
 * Animated top-center Achievement Unlocked Toast notification.
 */
export class AchievementToastView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _card = new Laya.Sprite();
    private readonly _title = new Laya.Text();
    private readonly _sub = new Laya.Text();

    private readonly _queue: AchievementDef[] = [];
    private _current: AchievementDef | null = null;
    private _timer = 0;
    private _w = 1280;

    private static readonly DURATION = 3.2;

    constructor(theme: IncrementalTheme) {
        super('AchievementToastView');
        this._theme = theme;

        this.root.mouseEnabled = false;
        this.root.mouseThrough = true;
        this._card.mouseEnabled = false;
        this.root.addChild(this._card);

        this._title.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._title.fontSize = 15;
        this._title.bold = true;
        this._title.color = theme.accentSecondary;
        this._title.align = 'left';
        this._title.valign = 'middle';

        this._sub.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._sub.fontSize = 12;
        this._sub.color = theme.textPrimary;
        this._sub.align = 'left';
        this._sub.valign = 'middle';

        this._card.addChild(this._title);
        this._card.addChild(this._sub);
        this.show();
        this._card.visible = false;
    }

    public enqueue(achievement: AchievementDef): void {
        this._queue.push(achievement);
    }

    protected override onResize(width: number, _height: number): void {
        this._w = width;
    }

    public update(dt: number): void {
        if (!this._current) {
            const next = this._queue.shift();
            if (!next) {
                this._card.visible = false;
                return;
            }
            this._current = next;
            this._timer = 0;
            this._card.visible = true;
            this._drawCard(next);
        }

        this._timer += dt;
        const d = AchievementToastView.DURATION;
        if (this._timer >= d) {
            this._current = null;
            this._card.visible = false;
            return;
        }

        const cardW = 310;
        let slideY = 66;
        if (this._timer < 0.25) {
            const t = this._timer / 0.25;
            slideY = -60 + (1 - Math.pow(1 - t, 3)) * 126;
        } else if (this._timer > d - 0.35) {
            const t = (this._timer - (d - 0.35)) / 0.35;
            slideY = 66 - t * 120;
        }
        this._card.pos((this._w - cardW) * 0.5, slideY);
    }

    private _drawCard(a: AchievementDef): void {
        const w = 310;
        const h = 58;
        const g = this._card.graphics;
        g.clear();
        g.drawRoundRect(0, 4, w, h, 12, 12, 12, 12, 'rgba(0,0,0,0.3)');
        g.drawRoundRect(0, 0, w, h, 12, 12, 12, 12, this._theme.panelBg, this._theme.accentSecondary, 2);
        g.drawCircle(28, h * 0.5, 16, this._theme.accentSecondary);

        this._title.pos(54, 8);
        this._title.size(w - 64, 22);
        this._title.text = `${a.icon} 成就解锁：${a.title}`;

        this._sub.pos(54, 30);
        this._sub.size(w - 64, 20);
        this._sub.text = `${a.desc}  (+3% 永久加成)`;
    }
}
