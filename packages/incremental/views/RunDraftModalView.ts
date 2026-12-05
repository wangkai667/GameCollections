import { BaseView } from '../../framework/oop/BaseView';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { RunMutationDef } from '../models/GameplayDepthTypes';
import { IncrementalTheme } from '../models/IncrementalTypes';

/**
 * Mid-Run Roguelite 3-Choice Mutation Draft Modal:
 * Triggers when clearing Wave 1 / Wave 3 in a normal run.
 * Click a card OR press keys 1 / 2 / 3 for instant zero-friction flow!
 */
export class RunDraftModalView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _audio: AudioManager;
    private readonly _onPick: (mutation: RunMutationDef) => void;

    private readonly _bg = new Laya.Sprite();
    private readonly _title = new Laya.Text();
    private readonly _sub = new Laya.Text();
    private readonly _cardsLayer = new Laya.Sprite();

    private readonly _buttons: TactileButton[] = [];
    private readonly _texts: Laya.Text[] = [];

    private _choices: RunMutationDef[] = [];
    private _w = 1280;
    private _h = 720;

    constructor(
        theme: IncrementalTheme,
        audio: AudioManager,
        onPick: (mutation: RunMutationDef) => void
    ) {
        super('RunDraftModalView');
        this._theme = theme;
        this._audio = audio;
        this._onPick = onPick;

        this.root.mouseEnabled = true;
        this._bg.mouseEnabled = true;
        this.root.addChild(this._bg);
        this.root.addChild(this._cardsLayer);

        this._title.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._title.fontSize = 24;
        this._title.bold = true;
        this._title.color = '#FFFFFF';
        this._title.align = 'center';
        this._title.mouseEnabled = false;

        this._sub.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._sub.fontSize = 13;
        this._sub.color = '#CBD5E1';
        this._sub.align = 'center';
        this._sub.mouseEnabled = false;

        this.root.addChild(this._title);
        this.root.addChild(this._sub);
    }

    public openChoices(choices: RunMutationDef[], waveCleared: number): void {
        this._choices = choices;
        this._title.text = `✦ 第 ${waveCleared} 波清场 · 选择局内词条强化`;
        this._sub.text = '点击卡片或按键盘 1 / 2 / 3 立即生效（本局可无限叠加）';
        this.show();
        this.redraw();
    }

    public pickByIndex(idx: number): void {
        if (!this.visible) return;
        const m = this._choices[idx];
        if (!m) return;
        this._audio.playUpgrade(6 + idx * 2);
        this.hide();
        this._onPick(m);
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bg.size(width, height);
        if (this.visible) this.redraw();
    }

    private _clearCards(): void {
        for (const b of this._buttons) {
            b.node.removeSelf();
            b.node.destroy(true);
        }
        this._buttons.length = 0;
        for (const t of this._texts) {
            t.removeSelf();
            t.destroy(true);
        }
        this._texts.length = 0;
        this._cardsLayer.graphics.clear();
    }

    public redraw(): void {
        this._clearCards();
        if (this._choices.length === 0) return;

        const w = this._w;
        const h = this._h;
        const portrait = h > w * 1.05;

        const bg = this._bg.graphics;
        bg.clear();
        bg.drawRect(0, 0, w, h, 'rgba(8, 12, 22, 0.76)');

        this._title.pos(0, portrait ? h * 0.14 : h * 0.18);
        this._title.size(w, 32);
        this._sub.pos(0, (portrait ? h * 0.14 : h * 0.18) + 34);
        this._sub.size(w, 20);

        const cg = this._cardsLayer.graphics;

        if (portrait) {
            const cw = Math.min(340, w - 36);
            const ch = 122;
            const gap = 14;
            const totalH = ch * 3 + gap * 2;
            const startY = Math.max(h * 0.28, (h - totalH) * 0.52);
            const startX = (w - cw) * 0.5;
            this._choices.forEach((m, i) => {
                this._renderCard(cg, m, i, startX, startY + i * (ch + gap), cw, ch, true);
            });
        } else {
            const cw = Math.min(224, (w - 96) / 3);
            const ch = 248;
            const gap = 20;
            const totalW = cw * 3 + gap * 2;
            const startX = (w - totalW) * 0.5;
            const startY = (h - ch) * 0.56;
            this._choices.forEach((m, i) => {
                this._renderCard(cg, m, i, startX + i * (cw + gap), startY, cw, ch, false);
            });
        }
    }

    private _renderCard(
        g: Laya.Graphics,
        m: RunMutationDef,
        idx: number,
        x: number,
        y: number,
        w: number,
        h: number,
        compact: boolean
    ): void {
        const isMythic = m.rarity === 'mythic';
        const isRare = m.rarity === 'rare';
        const rarityTag = isMythic ? '★ 神话 MYTHIC' : isRare ? '◆ 稀有 RARE' : '● 进阶 COMMON';
        const borderW = isMythic ? 3.2 : isRare ? 2.4 : 1.8;

        if (isMythic) {
            g.drawRoundRect(x - 4, y - 4, w + 8, h + 8, 17, 17, 17, 17, 'rgba(250, 204, 21, 0.22)');
        }
        g.drawRoundRect(x, y + 5, w, h, 14, 14, 14, 14, 'rgba(0,0,0,0.36)');
        g.drawRoundRect(x, y, w, h, 14, 14, 14, 14, this._theme.panelBg, m.color, borderW);

        if (compact) {
            g.drawCircle(x + 38, y + h * 0.5, 22, m.color);
            this._addText(m.icon, x + 16, y + h * 0.5 - 16, 44, 32, 22, '#FFFFFF', true, 'center');
            this._addText(rarityTag, x + 72, y + 8, w - 160, 16, 10, m.color, true, 'left');
            this._addText(`[${idx + 1}] ${m.name}`, x + 72, y + 24, w - 160, 24, 15, this._theme.textPrimary, true, 'left');
            this._addText(m.desc, x + 72, y + 50, w - 160, 52, 12, this._theme.textMuted, false, 'left');
            const btn = new TactileButton('选择', () => this.pickByIndex(idx), this._audio);
            btn.layout(x + w - 82, y + h * 0.5 - 18, 68, 36, '选择', {
                fill: m.color,
                hoverFill: this._theme.accentSecondary,
                stroke: '#FFFFFF',
                textColor: '#0F172A',
                fontSize: 13,
                radius: 9,
            });
            this._cardsLayer.addChild(btn.node);
            this._buttons.push(btn);
        } else {
            g.drawRoundRect(x + w * 0.5 - 52, y + 10, 104, 20, 10, 10, 10, 10, m.color);
            this._addText(rarityTag, x + w * 0.5 - 52, y + 11, 104, 18, 10, '#0F172A', true, 'center');
            g.drawCircle(x + w * 0.5, y + 66, 26, m.color);
            this._addText(m.icon, x, y + 50, w, 32, 24, '#FFFFFF', true, 'center');
            this._addText(m.name, x + 12, y + 102, w - 24, 24, 16, this._theme.textPrimary, true, 'center');
            this._addText(m.desc, x + 16, y + 130, w - 32, 58, 12, this._theme.textMuted, false, 'center');
            const btn = new TactileButton(`选择 [${idx + 1}]`, () => this.pickByIndex(idx), this._audio);
            btn.layout(x + 22, y + h - 50, w - 44, 36, `选择 [${idx + 1}]`, {
                fill: m.color,
                hoverFill: this._theme.accentSecondary,
                stroke: '#FFFFFF',
                textColor: '#0F172A',
                fontSize: 14,
                radius: 10,
            });
            this._cardsLayer.addChild(btn.node);
            this._buttons.push(btn);
        }
    }

    private _addText(
        text: string,
        x: number,
        y: number,
        w: number,
        h: number,
        size: number,
        color: string,
        bold: boolean,
        align: 'left' | 'center'
    ): void {
        const t = new Laya.Text();
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = align;
        t.valign = 'middle';
        t.wordWrap = true;
        t.mouseEnabled = false;
        t.pos(x, y);
        t.size(w, h);
        t.text = text;
        this._cardsLayer.addChild(t);
        this._texts.push(t);
    }
}
