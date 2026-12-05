import { VfxDraw } from '../mvp/VfxDraw';
import { AudioManager } from '../resource/AudioManager';

export interface TactileButtonStyle {
    fill: string;
    hoverFill?: string;
    stroke: string;
    textColor: string;
    radius?: number;
    fontSize?: number;
    strokeWidth?: number;
    shadowColor?: string;
}

/**
 * Reusable launch-grade tactile Laya.Sprite button with hover highlight, press squash,
 * 2px physical press depression, stopPropagation, and crisp UI click sound.
 */
export class TactileButton {
    public readonly node = new Laya.Sprite();
    public readonly label = new Laya.Text();

    private _w = 120;
    private _h = 40;
    private _x = 0;
    private _y = 0;
    private _hovered = false;
    private _pressed = false;
    private _enabled = true;
    private _style: TactileButtonStyle = {
        fill: '#22252A',
        stroke: '#64748B',
        textColor: '#FFFFFF',
        radius: 10,
        fontSize: 15,
        strokeWidth: 1.5,
    };
    private _onClick: () => void;
    private _audio: AudioManager | null;

    constructor(text: string, onClick: () => void, audio: AudioManager | null = null) {
        this._onClick = onClick;
        this._audio = audio;

        VfxDraw.ensureLayaTextMetricsFix();
        this.node.mouseEnabled = true;
        this.label.font = VfxDraw.getSystemFontFamily();
        this.label.bold = true;
        this.label.align = 'center';
        this.label.valign = 'middle';
        this.label.mouseEnabled = false;
        this.label.text = text;
        this.node.addChild(this.label);

        this.node.on(Laya.Event.MOUSE_OVER, this, () => {
            if (!this._enabled) return;
            this._hovered = true;
            this._applyTransform();
            this._draw();
        });

        this.node.on(Laya.Event.MOUSE_OUT, this, () => {
            this._hovered = false;
            this._pressed = false;
            this._applyTransform();
            this._draw();
        });

        this.node.on(Laya.Event.MOUSE_DOWN, this, (e: Laya.Event) => {
            e.stopPropagation();
            if (!this._enabled) return;
            this._pressed = true;
            this._applyTransform();
            this._draw();
        });

        this.node.on(Laya.Event.MOUSE_UP, this, (e: Laya.Event) => {
            e.stopPropagation();
            const wasPressed = this._pressed;
            this._pressed = false;
            this._applyTransform();
            this._draw();
            if (wasPressed && this._enabled) {
                this._audio?.unlock();
                this._audio?.playUiClick();
                this._onClick();
            }
        });
    }

    public set visible(v: boolean) {
        this.node.visible = v;
    }

    public get visible(): boolean {
        return this.node.visible;
    }

    public setEnabled(enabled: boolean): void {
        this._enabled = enabled;
        this.node.alpha = enabled ? 1 : 0.48;
    }

    public layout(
        x: number,
        y: number,
        w: number,
        h: number,
        text: string,
        style: TactileButtonStyle
    ): void {
        this._x = x;
        this._y = y;
        this._w = w;
        this._h = h;
        this._style = style;

        this.node.size(w, h);
        this.node.pivot(w * 0.5, h * 0.5);
        this.label.pos(0, 0);
        this.label.size(w, h);
        this.label.fontSize = style.fontSize ?? 15;
        this.label.color = style.textColor;
        this.label.text = text;

        this._applyTransform();
        this._draw();
    }

    private _applyTransform(): void {
        const s = this._pressed ? 0.94 : this._hovered ? 1.035 : 1.0;
        const pressOffset = this._pressed ? 2 : 0;
        this.node.pos(this._x + this._w * 0.5, this._y + this._h * 0.5 + pressOffset);
        this.node.scale(s, s);
    }

    private _draw(): void {
        const g = this.node.graphics;
        g.clear();
        const r = this._style.radius ?? 10;
        const sw = this._style.strokeWidth ?? 1.5;

        // Soft drop shadow for physical button depth
        if (!this._pressed) {
            g.drawRoundRect(
                0,
                3,
                this._w,
                this._h,
                r,
                r,
                r,
                r,
                this._style.shadowColor ?? 'rgba(0,0,0,0.22)'
            );
        }

        const fill = this._hovered && this._style.hoverFill ? this._style.hoverFill : this._style.fill;
        g.drawRoundRect(0, 0, this._w, this._h, r, r, r, r, fill, this._style.stroke, sw);

        // Crisp subtle top bevel sheen
        if (this._hovered) {
            g.drawRoundRect(2, 2, this._w - 4, this._h * 0.42, r - 2, r - 2, 2, 2, 'rgba(255,255,255,0.14)');
        } else {
            g.drawRoundRect(2, 2, this._w - 4, this._h * 0.32, r - 2, r - 2, 2, 2, 'rgba(255,255,255,0.07)');
        }
    }
}
