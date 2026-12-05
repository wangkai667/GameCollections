import { BaseView } from '../../framework/oop/BaseView';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { IncrementalTheme } from '../models/IncrementalTypes';

export interface PrestigePreviewData {
    gainCores: number;
    currentCores: number;
    nextGlobalMultiplier: number;
}

export interface PrestigeCallbacks {
    onConfirmAscend: () => void;
    onCancel: () => void;
}

/**
 * Launch-grade Singularity Collapse & Ascend Prestige Screen (Section 4.4 C-4).
 */
export class PrestigeModalView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _callbacks: PrestigeCallbacks;

    private readonly _bg = new Laya.Sprite();
    private readonly _title = new Laya.Text();
    private readonly _gainText = new Laya.Text();
    private readonly _multText = new Laya.Text();
    private readonly _warnText = new Laya.Text();
    private readonly _btnAscend: TactileButton;
    private readonly _btnCancel: TactileButton;

    private _w = 1280;
    private _h = 720;
    private _t = 0;
    private _data: PrestigePreviewData | null = null;

    constructor(theme: IncrementalTheme, audio: AudioManager, callbacks: PrestigeCallbacks) {
        super('PrestigeModalView');
        this._theme = theme;
        this._callbacks = callbacks;

        this.root.mouseEnabled = true;
        this._bg.mouseEnabled = true;
        this.root.addChild(this._bg);

        this._cfg(this._title, 26, true, '#FFFFFF');
        this._cfg(this._gainText, 26, true, theme.accentSecondary);
        this._cfg(this._multText, 16, true, '#E2E8F0');
        this._cfg(this._warnText, 13, false, '#94A3B8');

        this.root.addChild(this._title);
        this.root.addChild(this._gainText);
        this.root.addChild(this._multText);
        this.root.addChild(this._warnText);

        this._btnAscend = new TactileButton(theme.prestigeButtonLabel, () => this._callbacks.onConfirmAscend(), audio);
        this._btnCancel = new TactileButton('返回', () => this._callbacks.onCancel(), audio);
        this.root.addChild(this._btnAscend.node);
        this.root.addChild(this._btnCancel.node);
    }

    private _cfg(t: Laya.Text, size: number, bold: boolean, color: string): void {
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = 'center';
        t.valign = 'middle';
        t.mouseEnabled = false;
    }

    public openWith(data: PrestigePreviewData): void {
        this._data = data;
        this.show();
        this._redraw();
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bg.size(width, height);
        if (this.visible) this._redraw();
    }

    public update(dt: number): void {
        if (!this.visible) return;
        this._t += dt;
        this._redraw();
    }

    private _redraw(): void {
        if (!this._data) return;
        const w = this._w;
        const h = this._h;
        const cx = w * 0.5;
        const cy = h * 0.44;

        const g = this._bg.graphics;
        g.clear();
        g.drawRect(0, 0, w, h, 'rgba(7,11,20,0.94)');

        // Swirling collapsing skill-tree spiral vortex
        const maxR = Math.min(w, h) * 0.34;
        for (let i = 0; i < 48; i++) {
            const phase = ((i / 48) + this._t * 0.38) % 1;
            const r = (1 - phase) * maxR + 12;
            const angle = i * 0.65 + this._t * 1.9 + phase * 5.2;
            const px = cx + Math.cos(angle) * r;
            const py = cy + Math.sin(angle) * r;
            const nextR = Math.max(8, r - 30);
            const nx = cx + Math.cos(angle + 0.38) * nextR;
            const ny = cy + Math.sin(angle + 0.38) * nextR;
            g.drawLine(px, py, nx, ny, i % 3 === 0 ? this._theme.accentColor : this._theme.accentSecondary, 1.5);
            g.drawCircle(px, py, 2.2 + (1 - phase) * 3.2, '#FFFFFF');
        }
        g.drawCircle(cx, cy, 56 + Math.sin(this._t * 6) * 5, 'rgba(56,248,255,0.12)', this._theme.accentSecondary, 2);
        g.drawCircle(cx, cy, 38 + Math.cos(this._t * 5) * 3, null, '#FFFFFF', 2);
        g.drawCircle(cx, cy, 24, '#FFFFFF', this._theme.accentSecondary, 3);

        this._title.pos(0, Math.max(24, cy - maxR - 54));
        this._title.size(w, 34);
        this._title.text = this._theme.prestigeTitle;

        const infoY = cy + maxR * 0.5;
        this._gainText.pos(0, infoY);
        this._gainText.size(w, 34);
        this._gainText.text = `+${this._data.gainCores} ${this._theme.prestigeCoreName}`;

        this._multText.pos(0, infoY + 38);
        this._multText.size(w, 24);
        this._multText.text = `永久全局倍率 PERMANENT GLOBAL DAMAGE x${this._data.nextGlobalMultiplier.toFixed(2)}`;

        this._warnText.pos(0, infoY + 66);
        this._warnText.size(w, 20);
        this._warnText.text = '将重置本轮星图节点与常规资源，永久保留转生核心倍率';

        const btnY = Math.min(h - 74, infoY + 102);
        this._btnAscend.layout(cx - 148, btnY, 212, 48, this._theme.prestigeButtonLabel, {
            fill: this._theme.accentSecondary,
            hoverFill: '#FEF08A',
            stroke: '#FFFFFF',
            textColor: '#0F172A',
            fontSize: 15,
            radius: 12,
        });
        this._btnCancel.layout(cx + 76, btnY, 96, 48, '返回', {
            fill: '#1E293B',
            hoverFill: '#334155',
            stroke: '#475569',
            textColor: '#E2E8F0',
            fontSize: 15,
            radius: 12,
        });
    }
}
