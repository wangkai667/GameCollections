import { IDisposable } from '../interfaces/IDisposable';
import { VfxDraw } from '../mvp/VfxDraw';

interface FloatTextItem {
    node: Laya.Text;
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    baseScale: number;
}

/**
 * Fixed-capacity pooled floating damage/resource text layer.
 * Zero runtime allocations during active combat.
 */
export class FloatTextPool implements IDisposable {
    public readonly layer: Laya.Sprite;
    public reducedMode = false;
    private readonly _items: FloatTextItem[] = [];
    private _cursor = 0;

    constructor(capacity = 48) {
        this.layer = new Laya.Sprite();
        this.layer.name = 'FloatTextLayer';
        this.layer.mouseEnabled = false;
        this.layer.mouseThrough = true;

        VfxDraw.ensureLayaTextMetricsFix();
        const uiFont = VfxDraw.getSystemFontFamily();
        for (let i = 0; i < capacity; i++) {
            const txt = new Laya.Text();
            txt.font = uiFont;
            txt.bold = true;
            txt.align = 'center';
            txt.valign = 'middle';
            txt.width = 160;
            txt.height = 36;
            txt.pivot(80, 18);
            txt.visible = false;
            this.layer.addChild(txt);
            this._items.push({
                node: txt,
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                life: 0,
                maxLife: 0.65,
                baseScale: 1,
            });
        }
    }

    public spawn(
        text: string,
        x: number,
        y: number,
        color: string,
        fontSize = 20,
        isCrit = false,
        strokeColor = ''
    ): void {
        if (this.reducedMode && !isCrit) return;
        let slot: FloatTextItem | null = null;
        for (let i = 0; i < this._items.length; i++) {
            const idx = (this._cursor + i) % this._items.length;
            if (!this._items[idx].active) {
                slot = this._items[idx];
                this._cursor = (idx + 1) % this._items.length;
                break;
            }
        }
        if (!slot) {
            slot = this._items[this._cursor];
            this._cursor = (this._cursor + 1) % this._items.length;
        }

        slot.active = true;
        slot.x = x + (Math.random() - 0.5) * 18;
        slot.y = y + (Math.random() - 0.5) * 10;
        slot.vx = (Math.random() - 0.5) * 28;
        slot.vy = isCrit ? -96 : -68;
        slot.life = 0;
        slot.maxLife = isCrit ? 0.78 : 0.58;
        slot.baseScale = isCrit ? 1.25 : 1.0;

        const n = slot.node;
        n.text = text;
        n.fontSize = fontSize;
        n.color = color;
        if (strokeColor) {
            n.stroke = 2;
            n.strokeColor = strokeColor;
        } else {
            n.stroke = 0;
        }
        n.pos(slot.x, slot.y);
        n.alpha = 1;
        n.scale(slot.baseScale * 0.6, slot.baseScale * 0.6);
        n.visible = true;
    }

    public update(dt: number): void {
        for (let i = 0; i < this._items.length; i++) {
            const it = this._items[i];
            if (!it.active) continue;
            it.life += dt;
            if (it.life >= it.maxLife) {
                it.active = false;
                it.node.visible = false;
                continue;
            }
            const t = it.life / it.maxLife;
            it.x += it.vx * dt;
            it.y += it.vy * dt;
            it.vy *= Math.pow(0.2, dt);

            const pop = t < 0.16 ? 0.65 + (t / 0.16) * 0.55 : Math.max(0.92, 1.2 - (t - 0.16) * 0.35);
            const alpha = t > 0.62 ? 1 - (t - 0.62) / 0.38 : 1;
            it.node.pos(it.x, it.y);
            it.node.scale(it.baseScale * pop, it.baseScale * pop);
            it.node.alpha = Math.max(0, alpha);
        }
    }

    public clear(): void {
        for (let i = 0; i < this._items.length; i++) {
            this._items[i].active = false;
            this._items[i].node.visible = false;
        }
    }

    public dispose(): void {
        this.layer.removeSelf();
        this.layer.destroy(true);
        this._items.length = 0;
    }
}
