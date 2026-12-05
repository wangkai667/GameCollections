import { BaseView } from '../../framework/oop/BaseView';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TextureAtlasManager } from '../../framework/resource/TextureAtlasManager';
import { PlatformManager } from '../../framework/platform/PlatformManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { ZoneDef } from '../models/GameplayDepthTypes';
import {
    formatCompactNumber,
    IncrementalTheme,
    SkillNodeDef,
    SkillNodeVisualState,
} from '../models/IncrementalTypes';
import { SkillTreeModel } from '../models/SkillTreeModel';
import { drawVectorIcon } from './VectorIconHelper';

export interface StarMapCallbacks {
    onStartRun: (bossMode: boolean) => void;
    onNodePurchased: (node: SkillNodeDef) => void;
    onOpenPrestige: () => void;
    onOpenMetaDrawer: () => void;
    onCycleZone: () => void;
    onToggleEndless: () => void;
    onToggleMode: () => void;
    onRequestOverdriveTrial: () => void;
    getZoneInfo: () => { zone: ZoneDef; unlockedMax: number };
    getBountyBanner: () => string;
    isEndlessMode: () => boolean;
}

interface StarBurstParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
    size: number;
}

interface StarBurstRing {
    x: number;
    y: number;
    life: number;
    maxLife: number;
    color: string;
}

/**
 * Launch-grade Radial 4-Quadrant Star-Map Tech Tree View:
 * - 4-color zero-text recognition + clear legend + affordability counter
 * - Hover highlight + tactile node purchase burst particles & shockwave ring
 * - Error shake + sound when clicking unaffordable/locked node
 * - Cursor-centered wheel zoom + smooth pan + hold-to-buy rapid upgrade
 */
export class StarMapView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _tree: SkillTreeModel;
    private readonly _audio: AudioManager;
    private readonly _platform: PlatformManager;
    private readonly _callbacks: StarMapCallbacks;
    private readonly _textures: TextureAtlasManager | null;

    private readonly _bgLayer = new Laya.Sprite();
    private readonly _graphLayer = new Laya.Sprite();
    private readonly _vfxLayer = new Laya.Sprite();
    private readonly _tooltipLayer = new Laya.Sprite();
    private readonly _uiLayer = new Laya.Sprite();

    private readonly _titleText = new Laya.Text();
    private readonly _subtitleText = new Laya.Text();
    private readonly _resText = new Laya.Text();
    private readonly _legendText = new Laya.Text();
    private readonly _quadTexts: Laya.Text[] = [];
    private readonly _nodeLabels = new Map<string, { icon: Laya.Text; lvl: Laya.Text }>();

    private readonly _tipTitle = new Laya.Text();
    private readonly _tipDesc = new Laya.Text();
    private readonly _tipCost = new Laya.Text();

    private readonly _btnStart: TactileButton;
    private readonly _btnEndless: TactileButton;
    private readonly _btnBoss: TactileButton;
    private readonly _btnPrestige: TactileButton;
    private readonly _btnTrial: TactileButton;
    private readonly _btnBuyAll: TactileButton;
    private readonly _btnZone: TactileButton;
    private readonly _btnMeta: TactileButton;
    private readonly _btnMode: TactileButton;
    private readonly _btnRecenter: TactileButton;
    private readonly _bountyText = new Laya.Text();
    private readonly _onboardText = new Laya.Text();

    private readonly _burstParticles: StarBurstParticle[] = [];
    private readonly _burstRings: StarBurstRing[] = [];
    private readonly _nodeShake = new Map<string, number>();

    private _w = 1280;
    private _h = 720;
    private _panX = 0;
    private _panY = 0;
    private _zoom = 1;
    private _targetZoom = 1;
    private _pulseTime = 0;

    private _dragging = false;
    private _dragStartX = 0;
    private _dragStartY = 0;
    private _dragMoved = false;
    private _hoveredNodeId: string | null = null;
    private _selectedNodeId: string | null = null;
    private _holdNodeId: string | null = null;
    private _holdTimer = 0;
    private _holdRepeat = 0;

    private static readonly GRID_STEP = 114;
    private static readonly NODE_RADIUS = 29;

    constructor(
        theme: IncrementalTheme,
        tree: SkillTreeModel,
        audio: AudioManager,
        platform: PlatformManager,
        callbacks: StarMapCallbacks,
        textures?: TextureAtlasManager
    ) {
        super('StarMapView');
        this._theme = theme;
        this._tree = tree;
        this._audio = audio;
        this._platform = platform;
        this._callbacks = callbacks;
        this._textures = textures ?? null;

        this.root.mouseEnabled = true;
        this._bgLayer.mouseEnabled = true;
        this._graphLayer.mouseEnabled = false;
        this._vfxLayer.mouseEnabled = false;
        this._tooltipLayer.mouseEnabled = false;
        this._uiLayer.mouseThrough = true;

        this.root.addChild(this._bgLayer);
        this.root.addChild(this._graphLayer);
        this.root.addChild(this._vfxLayer);
        this.root.addChild(this._tooltipLayer);
        this.root.addChild(this._uiLayer);

        this._btnStart = new TactileButton(theme.startButtonLabel, () => this._callbacks.onStartRun(false), audio);
        this._btnEndless = new TactileButton('∞ 无尽', () => {
            this._callbacks.onToggleEndless();
            this.redraw();
        }, audio);
        this._btnBoss = new TactileButton(theme.bossButtonLabel, () => this._callbacks.onStartRun(true), audio);
        this._btnPrestige = new TactileButton('✦ 飞升', () => this._callbacks.onOpenPrestige(), audio);
        this._btnTrial = new TactileButton('▶ 试用超载(1局)', () => this._callbacks.onRequestOverdriveTrial(), audio);
        this._btnBuyAll = new TactileButton('一键连升', () => this._buyAll(), audio);
        this._btnZone = new TactileButton('阵域 1', () => {
            this._callbacks.onCycleZone();
            this.redraw();
        }, audio);
        this._btnMeta = new TactileButton('圣物/成就/⚙', () => this._callbacks.onOpenMetaDrawer(), audio);
        this._btnMode = new TactileButton('IAA', () => {
            this._callbacks.onToggleMode();
            this.redraw();
        }, audio);
        this._btnRecenter = new TactileButton('居中', () => {
            this._panX = 0;
            this._panY = 0;
            this._targetZoom = this._defaultZoom();
        }, audio);

        this._uiLayer.addChild(this._btnStart.node);
        this._uiLayer.addChild(this._btnEndless.node);
        this._uiLayer.addChild(this._btnBoss.node);
        this._uiLayer.addChild(this._btnPrestige.node);
        this._uiLayer.addChild(this._btnTrial.node);
        this._uiLayer.addChild(this._btnBuyAll.node);
        this._uiLayer.addChild(this._btnZone.node);
        this._uiLayer.addChild(this._btnMeta.node);
        this._uiLayer.addChild(this._btnMode.node);
        this._uiLayer.addChild(this._btnRecenter.node);

        this._bountyText.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._bountyText.fontSize = 13;
        this._bountyText.bold = true;
        this._bountyText.color = theme.accentSecondary;
        this._bountyText.align = 'left';
        this._bountyText.mouseEnabled = false;
        this._uiLayer.addChild(this._bountyText);

        this._onboardText.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._onboardText.fontSize = 14;
        this._onboardText.bold = true;
        this._onboardText.color = theme.accentColor;
        this._onboardText.align = 'center';
        this._onboardText.mouseEnabled = false;
        this._onboardText.visible = false;
        this._vfxLayer.addChild(this._onboardText);

        this._initTexts();
        this._bindPointer();
    }

    private _makeText(
        size: number,
        bold: boolean,
        color: string,
        align: 'left' | 'center' | 'right' = 'center'
    ): Laya.Text {
        const t = new Laya.Text();
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = align;
        t.valign = 'middle';
        t.mouseEnabled = false;
        return t;
    }

    private _initTexts(): void {
        Object.assign(this._titleText, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 24,
            bold: true,
            color: this._theme.textPrimary,
            align: 'left',
            mouseEnabled: false,
        });
        Object.assign(this._subtitleText, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 13,
            color: this._theme.textMuted,
            align: 'left',
            mouseEnabled: false,
        });
        Object.assign(this._resText, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 16,
            bold: true,
            color: this._theme.textPrimary,
            align: 'left',
            mouseEnabled: false,
        });
        Object.assign(this._legendText, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 12,
            color: this._theme.textMuted,
            align: 'right',
            mouseEnabled: false,
        });
        this._uiLayer.addChild(this._titleText);
        this._uiLayer.addChild(this._subtitleText);
        this._uiLayer.addChild(this._resText);
        this._uiLayer.addChild(this._legendText);

        for (let i = 0; i < 4; i++) {
            const qt = this._makeText(13, true, this._theme.textMuted, 'center');
            this._quadTexts.push(qt);
            this._graphLayer.addChild(qt);
        }

        for (const node of this._tree.nodes) {
            const icon = this._makeText(18, true, this._theme.textPrimary, 'center');
            icon.text = node.icon;
            icon.size(56, 30);
            icon.pivot(28, 15);

            const lvl = this._makeText(11, true, this._theme.textPrimary, 'center');
            lvl.size(56, 18);
            lvl.pivot(28, 9);

            this._graphLayer.addChild(icon);
            this._graphLayer.addChild(lvl);
            this._nodeLabels.set(node.id, { icon, lvl });
        }

        Object.assign(this._tipTitle, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 16,
            bold: true,
            color: this._theme.textPrimary,
            align: 'left',
            mouseEnabled: false,
        });
        Object.assign(this._tipDesc, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 13,
            color: this._theme.textMuted,
            align: 'left',
            wordWrap: true,
            mouseEnabled: false,
        });
        Object.assign(this._tipCost, {
            font: 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif',
            fontSize: 14,
            bold: true,
            color: this._theme.accentColor,
            align: 'left',
            mouseEnabled: false,
        });
        this._tooltipLayer.addChild(this._tipTitle);
        this._tooltipLayer.addChild(this._tipDesc);
        this._tooltipLayer.addChild(this._tipCost);
    }

    private _bindPointer(): void {
        this._bgLayer.on(Laya.Event.MOUSE_DOWN, this, (e: Laya.Event) => {
            this._audio.unlock();
            const sx = e.stageX;
            const sy = e.stageY;
            const hit = this._hitTestNode(sx, sy);
            if (hit) {
                this._selectedNodeId = hit.id;
                const bought = this._tryBuy(hit.id);
                if (!bought) {
                    const st = this._tree.getVisualState(hit.id);
                    if (st !== 'maxed') {
                        this._nodeShake.set(hit.id, 0.28);
                        this._audio.playUiError();
                    }
                }
                this._holdNodeId = hit.id;
                this._holdTimer = 0.32;
                this._holdRepeat = 0;
                this.redraw();
                return;
            }
            this._dragging = true;
            this._dragMoved = false;
            this._dragStartX = sx;
            this._dragStartY = sy;
        });

        this.root.on(Laya.Event.MOUSE_MOVE, this, (e: Laya.Event) => {
            const sx = e.stageX;
            const sy = e.stageY;
            if (this._dragging) {
                const dx = sx - this._dragStartX;
                const dy = sy - this._dragStartY;
                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                    this._dragMoved = true;
                }
                this._panX += dx;
                this._panY += dy;
                this._dragStartX = sx;
                this._dragStartY = sy;
                return;
            }
            const hover = this._hitTestNode(sx, sy);
            this._hoveredNodeId = hover ? hover.id : null;
            if (hover) {
                this._selectedNodeId = hover.id;
            }
        });

        const endPointer = () => {
            if (this._dragging && !this._dragMoved) {
                this._selectedNodeId = null;
            }
            this._dragging = false;
            this._holdNodeId = null;
        };
        this.root.on(Laya.Event.MOUSE_UP, this, endPointer);
        this.root.on(Laya.Event.MOUSE_OUT, this, endPointer);

        this.root.on(Laya.Event.MOUSE_WHEEL, this, (e: Laya.Event) => {
            const delta = e.delta > 0 ? 1.1 : 0.91;
            this._targetZoom = Math.max(0.55, Math.min(1.65, this._targetZoom * delta));
        });
    }

    private _defaultZoom(): number {
        const minDim = Math.min(this._w, this._h);
        return Math.max(0.48, Math.min(0.84, minDim / 940));
    }

    private _buyAll(): void {
        const bought = this._tree.buyAllAffordable();
        if (bought.length === 0) {
            this._audio.playUiError();
            return;
        }
        const unique = new Set<SkillNodeDef>();
        for (const n of bought) unique.add(n);
        let idx = 0;
        for (const n of unique) {
            this._spawnPurchaseVfx(n);
            if (idx === 0) this._callbacks.onNodePurchased(n);
            idx++;
        }
        this._audio.playUpgrade(this._tree.getTotalUpgradeLevels() + bought.length);
        this._platform.vibrate('medium');
        this.redraw();
    }

    protected override onShow(): void {
        this._panX = 0;
        this._panY = 0;
        this._zoom = this._defaultZoom() * 0.92;
        this._targetZoom = this._defaultZoom();
        this._selectedNodeId = null;
        this._hoveredNodeId = null;
        this._holdNodeId = null;
        this._burstParticles.length = 0;
        this._burstRings.length = 0;
        this.redraw();
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bgLayer.size(width, height);
        this._targetZoom = this._defaultZoom();
        this._zoom = this._targetZoom;
        if (this.visible) this.redraw();
    }

    private _nodeScreenPos(node: SkillNodeDef): { x: number; y: number } {
        const cx = this._w * 0.5 + this._panX;
        const cy = this._h * 0.5 + this._panY;
        const shakeT = this._nodeShake.get(node.id) ?? 0;
        const shakeX = shakeT > 0 ? Math.sin(shakeT * 65) * 6 * (shakeT / 0.28) : 0;
        return {
            x: cx + node.gx * StarMapView.GRID_STEP * this._zoom + shakeX,
            y: cy + node.gy * StarMapView.GRID_STEP * this._zoom,
        };
    }

    private _hitTestNode(sx: number, sy: number): SkillNodeDef | null {
        const hitR = (StarMapView.NODE_RADIUS + 10) * this._zoom;
        const hitR2 = hitR * hitR;
        for (const node of this._tree.nodes) {
            if (!this._tree.isParentVisible(node)) continue;
            const p = this._nodeScreenPos(node);
            const dx = sx - p.x;
            const dy = sy - p.y;
            if (dx * dx + dy * dy <= hitR2) return node;
        }
        return null;
    }

    private _spawnPurchaseVfx(node: SkillNodeDef): void {
        const p = this._nodeScreenPos(node);
        this._burstRings.push({
            x: p.x,
            y: p.y,
            life: 0,
            maxLife: 0.42,
            color: this._theme.nodeUnlockedLine,
        });
        for (let i = 0; i < 16; i++) {
            const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
            const spd = 85 + Math.random() * 145;
            this._burstParticles.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.2,
                color: i % 2 === 0 ? this._theme.nodeUnlockedLine : this._theme.nodeAffordableStroke,
                size: 3 + Math.random() * 3,
            });
        }
    }

    private _tryBuy(nodeId: string): boolean {
        if (!this._tree.canBuy(nodeId)) return false;
        const node = this._tree.getNode(nodeId);
        if (!node) return false;
        if (this._tree.buy(nodeId)) {
            this._audio.playUpgrade(this._tree.getLevel(nodeId) + this._tree.getTotalUpgradeLevels());
            this._platform.vibrate('light');
            this._spawnPurchaseVfx(node);
            this._callbacks.onNodePurchased(node);
            return true;
        }
        return false;
    }

    public update(dt: number): void {
        if (!this.visible) return;
        this._pulseTime += dt;
        this._zoom += (this._targetZoom - this._zoom) * Math.min(1, dt * 14);

        for (const [id, t] of Array.from(this._nodeShake.entries())) {
            const next = t - dt;
            if (next <= 0) this._nodeShake.delete(id);
            else this._nodeShake.set(id, next);
        }

        for (let i = this._burstRings.length - 1; i >= 0; i--) {
            this._burstRings[i].life += dt;
            if (this._burstRings[i].life >= this._burstRings[i].maxLife) {
                this._burstRings.splice(i, 1);
            }
        }
        for (let i = this._burstParticles.length - 1; i >= 0; i--) {
            const pt = this._burstParticles[i];
            pt.life += dt;
            if (pt.life >= pt.maxLife) {
                this._burstParticles.splice(i, 1);
                continue;
            }
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= Math.pow(0.08, dt);
            pt.vy *= Math.pow(0.08, dt);
        }

        if (this._holdNodeId) {
            if (this._holdTimer > 0) {
                this._holdTimer -= dt;
            } else {
                this._holdRepeat -= dt;
                if (this._holdRepeat <= 0) {
                    this._holdRepeat = 0.1;
                    if (!this._tryBuy(this._holdNodeId)) {
                        this._holdNodeId = null;
                    }
                }
            }
        }

        this.redraw();
    }

    public redraw(): void {
        const w = this._w;
        const h = this._h;
        const portrait = h > w * 1.05;

        const bg = this._bgLayer.graphics;
        bg.clear();
        bg.drawRect(0, 0, w, h, this._theme.starBg);
        const starTex = this._textures?.get('bg_starmap');
        if (starTex) {
            const side = Math.max(w, h);
            bg.drawTexture(starTex, (w - side) * 0.5, (h - side) * 0.5, side, side, null, this._theme.isLightBg ? 0.92 : 0.85);
        }

        const cx = w * 0.5 + this._panX;
        const cy = h * 0.5 + this._panY;
        const step = StarMapView.GRID_STEP * this._zoom;
        for (let ring = 1; ring <= 6; ring++) {
            bg.drawCircle(cx, cy, ring * step, null, this._theme.starCompassColor, ring === 6 ? 1.4 : 1.1);
        }
        bg.drawLine(cx - step * 6.2, cy, cx + step * 6.2, cy, this._theme.starCompassColor, 1);
        bg.drawLine(cx, cy - step * 6.2, cx, cy + step * 6.2, this._theme.starCompassColor, 1);

        const gg = this._graphLayer.graphics;
        gg.clear();

        const qPos = [
            { x: cx, y: cy - step * 4.55, text: this._theme.quadrantLabels.up },
            { x: cx, y: cy + step * 4.55, text: this._theme.quadrantLabels.down },
            { x: cx - step * 4.65, y: cy - 22, text: this._theme.quadrantLabels.left },
            { x: cx + step * 4.65, y: cy - 22, text: this._theme.quadrantLabels.right },
        ];
        for (let i = 0; i < 4; i++) {
            const qt = this._quadTexts[i];
            qt.text = qPos[i].text;
            qt.size(170, 22);
            qt.pos(qPos[i].x - 85, qPos[i].y - 11);
        }

        let affordableCount = 0;
        for (const node of this._tree.nodes) {
            if (!this._tree.isParentVisible(node)) continue;
            const p2 = this._nodeScreenPos(node);
            const st = this._tree.getVisualState(node.id);
            if (st === 'affordable') affordableCount++;

            for (const pid of node.parents) {
                const parent = this._tree.getNode(pid);
                if (!parent) continue;
                const p1 = this._nodeScreenPos(parent);

                if (st === 'maxed' || st === 'unlocked') {
                    gg.drawLine(p1.x, p1.y, p2.x, p2.y, this._theme.nodeUnlockedLine, 3.6 * this._zoom);
                } else if (st === 'affordable') {
                    gg.drawLine(p1.x, p1.y, p2.x, p2.y, this._theme.nodeAffordableStroke, 2.8 * this._zoom);
                } else if (st === 'locked_cost') {
                    gg.drawLine(p1.x, p1.y, p2.x, p2.y, this._theme.nodeLockedStroke, 1.8 * this._zoom);
                } else {
                    const segs = 7;
                    for (let s = 0; s < segs; s += 2) {
                        const t0 = s / segs;
                        const t1 = Math.min(1, (s + 1) / segs);
                        gg.drawLine(
                            p1.x + (p2.x - p1.x) * t0,
                            p1.y + (p2.y - p1.y) * t0,
                            p1.x + (p2.x - p1.x) * t1,
                            p1.y + (p2.y - p1.y) * t1,
                            this._theme.nodeFogStroke,
                            1.3 * this._zoom
                        );
                    }
                }
            }
        }

        const pulse = 0.5 + 0.5 * Math.sin(this._pulseTime * 5.6);

        for (const node of this._tree.nodes) {
            const labels = this._nodeLabels.get(node.id);
            const visible = this._tree.isParentVisible(node);
            if (!visible) {
                if (labels) {
                    labels.icon.visible = false;
                    labels.lvl.visible = false;
                }
                continue;
            }

            const p = this._nodeScreenPos(node);
            const st: SkillNodeVisualState = this._tree.getVisualState(node.id);
            const lvl = this._tree.getLevel(node.id);
            const isHovered = this._hoveredNodeId === node.id;
            const isSelected = this._selectedNodeId === node.id;
            const r = StarMapView.NODE_RADIUS * this._zoom * (isHovered ? 1.1 : 1);

            let fill = this._theme.nodeLockedFill;
            let stroke = this._theme.nodeLockedStroke;
            let strokeW = 2;

            if (st === 'maxed' || st === 'unlocked') {
                fill = this._theme.nodeUnlockedFill;
                stroke = this._theme.nodeUnlockedLine;
                strokeW = 3;
            } else if (st === 'affordable') {
                fill = this._theme.nodeAffordableFill;
                stroke = this._theme.nodeAffordableStroke;
                strokeW = 2.8;
                gg.drawCircle(p.x, p.y, r + (4 + pulse * 7) * this._zoom, null, this._theme.nodeAffordableStroke, 2.2);
            } else if (st === 'fog') {
                fill = this._theme.starBg;
                stroke = this._theme.nodeFogStroke;
                strokeW = 1.2;
            }

            if (isSelected || isHovered) {
                gg.drawCircle(p.x, p.y, r + 9 * this._zoom, null, this._theme.accentColor, 2.2);
            }

            if (this._theme.isLightBg) {
                const box = r * 1.82;
                gg.drawRoundRect(
                    p.x - box * 0.5,
                    p.y - box * 0.5 + 2,
                    box,
                    box,
                    6 * this._zoom,
                    6 * this._zoom,
                    6 * this._zoom,
                    6 * this._zoom,
                    'rgba(34,37,42,0.12)'
                );
                gg.drawRoundRect(
                    p.x - box * 0.5,
                    p.y - box * 0.5,
                    box,
                    box,
                    6 * this._zoom,
                    6 * this._zoom,
                    6 * this._zoom,
                    6 * this._zoom,
                    fill,
                    stroke,
                    strokeW
                );
            } else {
                gg.drawCircle(p.x, p.y, r, fill, stroke, strokeW);
            }

            if (labels) {
                labels.icon.visible = true;
                labels.lvl.visible = st !== 'fog';
                labels.icon.pos(p.x, p.y - 2 * this._zoom);
                labels.icon.fontSize = Math.max(12, Math.round(18 * this._zoom));
                labels.icon.color =
                    st === 'fog'
                        ? this._theme.nodeFogStroke
                        : st === 'maxed' || st === 'unlocked' || st === 'affordable'
                        ? '#FFFFFF'
                        : this._theme.textPrimary;
                labels.icon.text = st === 'fog' ? '?' : node.icon;

                labels.lvl.pos(p.x, p.y + (r + 12 * this._zoom));
                labels.lvl.fontSize = Math.max(10, Math.round(11 * this._zoom));
                labels.lvl.color = st === 'affordable' ? this._theme.nodeAffordableStroke : this._theme.textMuted;
                labels.lvl.text = st === 'maxed' ? 'MAX' : `${lvl}/${node.maxLevel}`;
            }
        }

        // Purchase Burst VFX Layer
        const vg = this._vfxLayer.graphics;
        vg.clear();
        for (const ring of this._burstRings) {
            const t = ring.life / ring.maxLife;
            vg.drawCircle(ring.x, ring.y, (26 + t * 58) * this._zoom, null, ring.color, Math.max(1, (1 - t) * 4));
        }
        for (const pt of this._burstParticles) {
            const t = 1 - pt.life / pt.maxLife;
            vg.drawCircle(pt.x, pt.y, Math.max(1, pt.size * t), pt.color);
        }

        // First-run gentle onboarding spotlight on first affordable Tier-1 node
        if (this._tree.getTotalUpgradeLevels() <= 1 && affordableCount > 0) {
            const firstAff = this._tree.nodes.find((n) => !n.permanent && this._tree.canBuy(n.id));
            if (firstAff) {
                const fp = this._nodeScreenPos(firstAff);
                const ringR = (38 + pulse * 12) * this._zoom;
                vg.drawCircle(fp.x, fp.y, ringR, null, this._theme.accentColor, 3);
                this._onboardText.visible = true;
                this._onboardText.pos(fp.x - 130, fp.y - ringR - 28);
                this._onboardText.size(260, 22);
                this._onboardText.text = '▼ 点击点亮你的首个质变节点！';
            } else {
                this._onboardText.visible = false;
            }
        } else {
            this._onboardText.visible = false;
        }

        // Header & Legend
        const topY = portrait ? 22 : 16;
        this._titleText.pos(20, topY);
        this._titleText.size(360, 30);
        this._titleText.text = `${this._theme.starMapTitle}${affordableCount > 0 ? `  · 可升 ${affordableCount} 项` : ''}`;

        this._subtitleText.pos(20, topY + 30);
        this._subtitleText.size(440, 20);
        this._subtitleText.text = `${this._tree.getStageLabel()} · 拖拽平移 / 滚轮缩放 · 点击或长按连升`;

        const r1 = `${this._theme.resources.primary.name}: ${formatCompactNumber(this._tree.resources.primary)}`;
        const r2 = `${this._theme.resources.secondary.name}: ${formatCompactNumber(this._tree.resources.secondary)}`;
        const r3 = `${this._theme.resources.rare.name}: ${formatCompactNumber(this._tree.resources.rare)}`;
        const pInfo =
            this._tree.resources.prestigeCores > 0
                ? `  |  ${this._theme.prestigeCoreName}: ${this._tree.resources.prestigeCores} (x${(1 + this._tree.resources.prestigeCores * 0.35).toFixed(2)})`
                : '';
        this._resText.pos(20, topY + 54);
        this._resText.size(w - 40, 24);
        this._resText.text = `${r1}   ${r2}   ${r3}${pInfo}`;

        this._bountyText.pos(20, topY + 80);
        this._bountyText.size(w - 40, 20);
        this._bountyText.text = this._callbacks.getBountyBanner();

        const zInfo = this._callbacks.getZoneInfo();
        const zoneLabel = `🗺 ${zInfo.zone.name} (×${zInfo.zone.rewardMult.toFixed(1)}) [${zInfo.zone.index + 1}/${zInfo.unlockedMax + 1}]`;
        const compactTop = w < 960;
        const btnRowY = compactTop ? topY + 104 : topY;

        if (compactTop) {
            this._btnZone.layout(20, btnRowY, Math.min(180, Math.floor((w - 52) * 0.52)), 30, zoneLabel, {
                fill: this._theme.panelBg,
                hoverFill: this._theme.accentColor,
                stroke: this._theme.accentColor,
                textColor: this._theme.textPrimary,
                fontSize: 11,
                radius: 8,
            });
            const metaX = 20 + Math.min(180, Math.floor((w - 52) * 0.52)) + 6;
            this._btnMeta.layout(metaX, btnRowY, 84, 30, '圣物/⚙', {
                fill: this._theme.panelBg,
                hoverFill: this._theme.accentSecondary,
                stroke: this._theme.accentSecondary,
                textColor: this._theme.textPrimary,
                fontSize: 11,
                radius: 8,
            });
            this._btnMode.layout(metaX + 90, btnRowY, 64, 30, this._platform.isSteamMode ? 'STEAM' : 'IAA', {
                fill: this._platform.isSteamMode ? this._theme.accentSecondary : this._theme.panelBg,
                hoverFill: this._theme.accentSecondary,
                stroke: this._theme.panelBorder,
                textColor: this._platform.isSteamMode ? '#0F172A' : this._theme.textPrimary,
                fontSize: 11,
                radius: 8,
            });
            this._btnRecenter.layout(w - 68, topY, 52, 28, '居中', {
                fill: this._theme.panelBg,
                hoverFill: this._theme.isLightBg ? '#EFE7D4' : '#334155',
                stroke: this._theme.panelBorder,
                textColor: this._theme.textPrimary,
                fontSize: 11,
                radius: 8,
            });
            this._btnBuyAll.visible = affordableCount > 0;
            if (affordableCount > 0) {
                this._btnBuyAll.layout(20, btnRowY + 36, 112, 28, `一键连升(${affordableCount})`, {
                    fill: this._theme.nodeAffordableFill,
                    hoverFill: this._theme.nodeAffordableStroke,
                    stroke: '#FFFFFF',
                    textColor: '#FFFFFF',
                    fontSize: 11,
                    radius: 8,
                });
            }
            this._legendText.visible = false;
        } else {
            this._legendText.visible = true;
            this._btnZone.layout(w - 574, btnRowY, 180, 32, zoneLabel, {
                fill: this._theme.panelBg,
                hoverFill: this._theme.accentColor,
                stroke: this._theme.accentColor,
                textColor: this._theme.textPrimary,
                fontSize: 12,
                radius: 8,
            });
            this._legendText.pos(w - 380, topY + 42);
            this._legendText.size(360, 18);
            this._legendText.text = '● 已解锁   ◎ 脉冲可升   ○ 资源不足   ◌ 迷雾';

            this._btnMeta.layout(w - 386, btnRowY, 98, 32, '圣物/成就/⚙', {
                fill: this._theme.panelBg,
                hoverFill: this._theme.accentSecondary,
                stroke: this._theme.accentSecondary,
                textColor: this._theme.textPrimary,
                fontSize: 12,
                radius: 8,
            });
            this._btnMode.layout(w - 280, btnRowY, 84, 32, this._platform.isSteamMode ? 'STEAM' : 'IAA模式', {
                fill: this._platform.isSteamMode ? this._theme.accentSecondary : this._theme.panelBg,
                hoverFill: this._theme.accentSecondary,
                stroke: this._theme.panelBorder,
                textColor: this._platform.isSteamMode ? '#0F172A' : this._theme.textPrimary,
                fontSize: 13,
                radius: 8,
            });
            this._btnBuyAll.visible = affordableCount > 0;
            if (affordableCount > 0) {
                this._btnBuyAll.layout(w - 188, btnRowY, 92, 32, `一键连升(${affordableCount})`, {
                    fill: this._theme.nodeAffordableFill,
                    hoverFill: this._theme.nodeAffordableStroke,
                    stroke: '#FFFFFF',
                    textColor: '#FFFFFF',
                    fontSize: 12,
                    radius: 8,
                });
            }
            this._btnRecenter.layout(w - 88, btnRowY, 72, 32, '居中', {
                fill: this._theme.panelBg,
                hoverFill: this._theme.isLightBg ? '#EFE7D4' : '#334155',
                stroke: this._theme.panelBorder,
                textColor: this._theme.textPrimary,
                fontSize: 13,
                radius: 8,
            });
        }

        // Bottom Action Bar
        const bottomY = h - (portrait ? 78 : 68);
        const startW = portrait ? 128 : 158;
        const startH = 48;
        const endlessOn = this._callbacks.isEndlessMode();
        this._btnStart.layout(
            w - startW - 20,
            bottomY,
            startW,
            startH,
            endlessOn ? '∞ 无尽出击' : this._theme.startButtonLabel,
            {
                fill: endlessOn ? '#7C3AED' : this._theme.startButtonBg,
                hoverFill: this._theme.accentColor,
                stroke: '#FFFFFF',
                textColor: endlessOn ? '#FFFFFF' : this._theme.startButtonText,
                fontSize: 16,
                radius: 12,
            }
        );

        const endW = portrait ? 84 : 108;
        const endX = w - startW - endW - 30;
        this._btnEndless.layout(endX, bottomY + 4, endW, 40, endlessOn ? '∞ 无尽:开' : '∞ 无尽试炼', {
            fill: endlessOn ? '#A855F7' : this._theme.panelBg,
            hoverFill: '#9333EA',
            stroke: endlessOn ? '#FFFFFF' : this._theme.panelBorder,
            textColor: endlessOn ? '#FFFFFF' : this._theme.textPrimary,
            fontSize: portrait ? 11 : 12,
            radius: 10,
        });

        if (this._tree.isBossReady()) {
            this._btnBoss.visible = true;
            const bw = portrait ? 112 : 148;
            this._btnBoss.layout(
                endX - bw - 10,
                bottomY,
                bw,
                startH,
                `${this._theme.bossButtonLabel} T${this._tree.bossTier}`,
                {
                    fill: this._theme.bossBarFill,
                    hoverFill: '#F43F5E',
                    stroke: '#FFFFFF',
                    textColor: '#FFFFFF',
                    fontSize: portrait ? 12 : 14,
                    radius: 12,
                }
            );
        } else {
            this._btnBoss.visible = false;
        }

        if (this._tree.canPrestige()) {
            this._btnPrestige.visible = true;
            const gain = this._tree.computePrestigeGain();
            this._btnPrestige.layout(20, bottomY, 174, startH, `✦ 飞升 (+${gain})`, {
                fill: this._theme.accentSecondary,
                hoverFill: '#FEF08A',
                stroke: '#FFFFFF',
                textColor: '#0F172A',
                fontSize: 14,
                radius: 12,
            });
        } else {
            this._btnPrestige.visible = false;
        }

        if (this._platform.isIaaMode && !this._tree.overdriveTrialReady && this._tree.runCount >= 1) {
            this._btnTrial.visible = true;
            const tx = this._btnPrestige.visible ? 204 : 20;
            this._btnTrial.layout(tx, bottomY + 4, 170, 40, '▶ 试用超载形态(1局)', {
                fill: this._theme.panelBg,
                hoverFill: this._theme.accentColor,
                stroke: this._theme.accentColor,
                textColor: this._theme.accentColor,
                fontSize: 13,
                radius: 10,
            });
        } else {
            this._btnTrial.visible = false;
        }

        this._drawTooltip();
    }

    private _drawTooltip(): void {
        const tg = this._tooltipLayer.graphics;
        tg.clear();
        if (!this._selectedNodeId) {
            this._tipTitle.visible = false;
            this._tipDesc.visible = false;
            this._tipCost.visible = false;
            return;
        }
        const node = this._tree.getNode(this._selectedNodeId);
        if (!node) return;

        const lvl = this._tree.getLevel(node.id);
        const st = this._tree.getVisualState(node.id);
        const cost = this._tree.getCost(node.id);
        const currMeta =
            node.currency === 'prestigeCores'
                ? { name: this._theme.prestigeCoreName, color: this._theme.accentSecondary, shape: 'star' as const }
                : this._theme.resources[node.currency];

        const cardW = Math.min(340, this._w - 32);
        const cardH = 112;
        const x = 20;
        const y = this._h - 198;

        tg.drawRoundRect(x, y + 3, cardW, cardH, 12, 12, 12, 12, 'rgba(0,0,0,0.22)');
        tg.drawRoundRect(x, y, cardW, cardH, 12, 12, 12, 12, this._theme.panelBg, node.permanent ? this._theme.accentSecondary : this._theme.panelBorder, node.permanent ? 2.2 : 1.6);
        drawVectorIcon(tg, currMeta.shape, x + 22, y + 86, 14, currMeta.color);

        this._tipTitle.visible = true;
        this._tipDesc.visible = true;
        this._tipCost.visible = true;

        this._tipTitle.pos(x + 14, y + 10);
        this._tipTitle.size(cardW - 28, 22);
        this._tipTitle.text = `${node.permanent ? '✦[永久] ' : ''}${node.icon} ${node.name} (Lv.${lvl}/${node.maxLevel})`;

        this._tipDesc.pos(x + 14, y + 36);
        this._tipDesc.size(cardW - 28, 36);
        this._tipDesc.text = st === 'fog' ? '需先点亮相邻前置节点解锁此分支' : node.shortDesc;

        this._tipCost.pos(x + 36, y + 74);
        this._tipCost.size(cardW - 48, 22);
        if (st === 'maxed') {
            this._tipCost.color = this._theme.nodeUnlockedLine;
            this._tipCost.text = '已满级 MAX';
        } else if (st === 'fog') {
            this._tipCost.color = this._theme.textMuted;
            this._tipCost.text = '未解锁 LOCKED';
        } else {
            this._tipCost.color = st === 'affordable' ? this._theme.nodeAffordableStroke : this._theme.accentColor;
            this._tipCost.text = `消耗 ${formatCompactNumber(cost)} ${currMeta.name} ${st === 'affordable' ? '· 点击/长按连升' : '· 资源不足'}`;
        }
    }
}
