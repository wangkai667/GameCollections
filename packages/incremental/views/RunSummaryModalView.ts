import { BaseView } from '../../framework/oop/BaseView';
import { PlatformManager } from '../../framework/platform/PlatformManager';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import {
    formatCompactNumber,
    IncrementalTheme,
    RunSummaryData,
} from '../models/IncrementalTypes';
import { drawVectorIcon } from './VectorIconHelper';

export interface RunSummaryCallbacks {
    onContinueUpgrade: () => void;
    onQuickRestart: () => void;
    onWatchDoubleAd: () => void;
    onWatchBossContinueAd: () => void;
}

/**
 * Launch-grade Run Summary Popup with animated resource tally count-up, smooth pop-in,
 * tactile buttons, and strict IAA vs Steam decoupling.
 */
export class RunSummaryModalView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _platform: PlatformManager;
    private readonly _callbacks: RunSummaryCallbacks;

    private readonly _bg = new Laya.Sprite();
    private readonly _card = new Laya.Sprite();
    private readonly _title = new Laya.Text();
    private readonly _sub = new Laya.Text();
    private readonly _line1 = new Laya.Text();
    private readonly _line2 = new Laya.Text();
    private readonly _line3 = new Laya.Text();
    private readonly _metaText = new Laya.Text();

    private readonly _btnPrimary: TactileButton;
    private readonly _btnSecondary: TactileButton;
    private readonly _btnBossCont: TactileButton;

    private _w = 1280;
    private _h = 720;
    private _data: RunSummaryData | null = null;
    private _animT = 0;

    constructor(
        theme: IncrementalTheme,
        platform: PlatformManager,
        audio: AudioManager,
        callbacks: RunSummaryCallbacks
    ) {
        super('RunSummaryModalView');
        this._theme = theme;
        this._platform = platform;
        this._callbacks = callbacks;

        this.root.mouseEnabled = true;
        this._bg.mouseEnabled = true;
        this.root.addChild(this._bg);
        this.root.addChild(this._card);

        this._cfgText(this._title, 24, true, theme.textPrimary, 'center');
        this._cfgText(this._sub, 14, false, theme.textMuted, 'center');
        this._cfgText(this._line1, 22, true, theme.textPrimary, 'left');
        this._cfgText(this._line2, 20, true, theme.textPrimary, 'left');
        this._cfgText(this._line3, 18, true, theme.textPrimary, 'left');
        this._cfgText(this._metaText, 13, false, theme.textMuted, 'center');

        this._card.addChild(this._title);
        this._card.addChild(this._sub);
        this._card.addChild(this._line1);
        this._card.addChild(this._line2);
        this._card.addChild(this._line3);
        this._card.addChild(this._metaText);

        this._btnPrimary = new TactileButton('进入星图 UPGRADE', () => this._callbacks.onContinueUpgrade(), audio);
        this._btnSecondary = new TactileButton('▶ 收益 ×2', () => {
            if (this._platform.isIaaMode && this._data && !this._data.doubled) {
                this._callbacks.onWatchDoubleAd();
            } else {
                this._callbacks.onQuickRestart();
            }
        }, audio);
        this._btnBossCont = new TactileButton('▶ 续时 +10s', () => this._callbacks.onWatchBossContinueAd(), audio);

        this._card.addChild(this._btnPrimary.node);
        this._card.addChild(this._btnSecondary.node);
        this._card.addChild(this._btnBossCont.node);
    }

    private _cfgText(
        t: Laya.Text,
        size: number,
        bold: boolean,
        color: string,
        align: 'left' | 'center' | 'right'
    ): void {
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = align;
        t.valign = 'middle';
        t.mouseEnabled = false;
    }

    public openWith(data: RunSummaryData): void {
        this._data = data;
        this._animT = 0;
        this.show();
        this.redraw();
    }

    public update(dt: number): void {
        if (!this.visible || !this._data) return;
        if (this._animT < 1) {
            this._animT = Math.min(1, this._animT + dt * 2.4);
            this._updateAnimatedCard();
        }
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bg.size(width, height);
        if (this.visible) this.redraw();
    }

    private _updateAnimatedCard(): void {
        if (!this._data) return;
        const ease = 1 - Math.pow(1 - this._animT, 3);
        const popScale = 0.86 + ease * 0.14;
        this._card.scale(popScale, popScale);
        this._card.alpha = Math.min(1, this._animT * 2.2);

        const d = this._data;
        const p = Math.round(d.earnedPrimary * ease);
        const s = Math.round(d.earnedSecondary * ease);
        const r = Math.round(d.earnedRare * ease);
        this._line1.text = `${this._theme.resources.primary.name}   +${formatCompactNumber(p)}`;
        this._line2.text = `${this._theme.resources.secondary.name}   +${formatCompactNumber(s)}`;
        this._line3.text = `${this._theme.resources.rare.name}   +${formatCompactNumber(r)}`;
    }

    public redraw(): void {
        if (!this._data) return;
        const d = this._data;
        const w = this._w;
        const h = this._h;
        const cardW = Math.min(444, w - 32);
        const hasBossCont = this._platform.isIaaMode && d.canBossContinue;
        const cardH = hasBossCont ? 396 : 338;

        const g = this._bg.graphics;
        g.clear();
        g.drawRect(0, 0, w, h, this._theme.isLightBg ? 'rgba(26,22,18,0.56)' : 'rgba(6,10,18,0.74)');

        this._card.size(cardW, cardH);
        this._card.pivot(cardW * 0.5, cardH * 0.5);
        this._card.pos(w * 0.5, h * 0.5);

        const cg = this._card.graphics;
        cg.clear();
        cg.drawRoundRect(0, 6, cardW, cardH, 18, 18, 18, 18, 'rgba(0,0,0,0.35)');
        cg.drawRoundRect(0, 0, cardW, cardH, 18, 18, 18, 18, this._theme.panelBg, this._theme.panelBorder, 2);

        this._title.pos(0, 22);
        this._title.size(cardW, 30);
        this._title.text = d.bossDefeated
            ? '✦ 破核胜利 · BOSS SHATTERED'
            : d.bossAttempted
            ? '破核超时 · CORE INTACT'
            : `收割结算 · RUN #${d.runNumber}`;

        this._sub.pos(0, 54);
        this._sub.size(cardW, 20);
        this._sub.text = `${d.stageLabel}${d.doubled ? '  ·  已双倍领取 x2!' : ''}`;

        const rowX = 48;
        const r1Y = 96;
        drawVectorIcon(cg, this._theme.resources.primary.shape, rowX, r1Y + 12, 22, this._theme.resources.primary.color);
        this._line1.pos(rowX + 28, r1Y);
        this._line1.size(cardW - 96, 26);

        const r2Y = 134;
        drawVectorIcon(cg, this._theme.resources.secondary.shape, rowX, r2Y + 12, 20, this._theme.resources.secondary.color);
        this._line2.pos(rowX + 28, r2Y);
        this._line2.size(cardW - 96, 26);

        const r3Y = 170;
        drawVectorIcon(cg, this._theme.resources.rare.shape, rowX, r3Y + 12, 18, this._theme.resources.rare.color);
        this._line3.pos(rowX + 28, r3Y);
        this._line3.size(cardW - 96, 24);

        this._metaText.pos(16, 212);
        this._metaText.size(cardW - 32, 22);
        this._metaText.text = `击碎目标 ${d.targetsBroken}   ·   最高连击 COMBO x${d.peakCombo}`;

        if (hasBossCont) {
            this._btnBossCont.visible = true;
            this._btnBossCont.layout(
                24,
                246,
                cardW - 48,
                44,
                `▶ 激励续时 +10s 绝杀 Boss (剩余 ${Math.ceil(d.bossHpRatio * 100)}%)`,
                {
                    fill: this._theme.bossBarFill,
                    hoverFill: '#F43F5E',
                    stroke: '#FFFFFF',
                    textColor: '#FFFFFF',
                    fontSize: 14,
                    radius: 10,
                }
            );
        } else {
            this._btnBossCont.visible = false;
        }

        const btnY = cardH - 72;
        const gap = 14;
        const btnW = (cardW - 48 - gap) * 0.5;

        this._btnPrimary.layout(24, btnY, btnW, 48, '进入星图 (Space)', {
            fill: this._theme.isLightBg ? '#E5DEC9' : '#2C3442',
            hoverFill: this._theme.isLightBg ? '#DDD3B8' : '#3C4759',
            stroke: this._theme.panelBorder,
            textColor: this._theme.textPrimary,
            fontSize: 15,
            radius: 10,
        });

        const showAdDouble = this._platform.isIaaMode && !d.doubled;
        this._btnSecondary.layout(
            24 + btnW + gap,
            btnY,
            btnW,
            48,
            showAdDouble ? '▶ 收益 ×2 REWARDS' : '再来一局 (R)',
            {
                fill: showAdDouble ? this._theme.accentColor : this._theme.startButtonBg,
                hoverFill: this._theme.accentColor,
                stroke: '#FFFFFF',
                textColor: showAdDouble || this._theme.isLightBg ? '#FFFFFF' : this._theme.startButtonText,
                fontSize: 15,
                radius: 10,
            }
        );

        this._updateAnimatedCard();
    }
}
