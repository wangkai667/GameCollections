import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

interface PieceShape {
    cells: Array<[number, number]>;
    color: string;
    rim: string;
}

interface StackedBlock {
    x: number; // local offset relative to tower pedestal center
    y: number; // height above pedestal (0 = bottom)
    rot: number;
    shape: PieceShape;
    frozen: boolean;
}

const SHAPES: PieceShape[] = [
    { cells: [[-1, 0], [0, 0], [1, 0], [0, -1]], color: '#38D9F5', rim: '#BAE6FD' }, // Cyan T
    { cells: [[-1, 0], [0, 0], [1, 0], [1, -1]], color: '#FF785A', rim: '#FED7AA' }, // Coral L
    { cells: [[0, 0], [1, 0], [0, -1], [1, -1]], color: '#FFD43B', rim: '#FEF08A' }, // Yellow O
    { cells: [[-1, 0], [0, 0], [0, -1], [1, -1]], color: '#82E04A', rim: '#D9F99D' }, // Lime S
    { cells: [[-1, -1], [0, -1], [0, 0], [1, 0]], color: '#B15CFF', rim: '#E9D5FF' }, // Purple Z
];

const FRIENDS = [
    { name: '阿强', meters: 8, color: '#38BDF8' },
    { name: 'Mia', meters: 14, color: '#F472B6' },
    { name: 'Alex', meters: 20, color: '#4ADE80' },
];

const CELL_SZ = 42;
const PEDESTAL_Y = 1000;

export class StacktrisGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;

    private _blocks: StackedBlock[] = [];
    private _curShape: PieceShape = SHAPES[0];
    private _curAngle = 0;
    private _curX = 360;
    private _dropping = false;
    private _dropY = 300;
    private _dropVy = 0;

    private _towerTilt = 0; // radians wobble!
    private _towerAngVel = 0;
    private _comBias = 0;
    private _heightMeters = 0;
    private _bestMeters = 18.6;
    private _cameraY = 0;
    private _slowTimer = 0;
    private _parachuteReady = true;
    private _collapsed = false;
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('guofeng');
        this._vp = new VerticalViewport(this.root, '#16255C');
        this._layer = new Laya.Sprite();
        this._vp.content.addChild(this._layer);

        this._resetRun();
        this._bindInput();
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    private _resetRun(): void {
        this._blocks = [
            { x: -34, y: 24, rot: 0, shape: SHAPES[2], frozen: true },
            { x: 48, y: 24, rot: 0, shape: SHAPES[2], frozen: true },
        ];
        this._towerTilt = 0;
        this._towerAngVel = 0;
        this._comBias = 0;
        this._heightMeters = 2.4;
        this._cameraY = 0;
        this._slowTimer = 0;
        this._parachuteReady = true;
        this._collapsed = false;
        this._spawnNext();
    }

    private _spawnNext(): void {
        this._curShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        this._curAngle = 0;
        this._curX = 360;
        this._dropping = false;
        this._dropY = 270;
        this._dropVy = 0;
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKeyDown);
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (e.key === ' ' || e.key === 'ArrowDown') this._dropCurrent();
        else if (e.key.toLowerCase() === 'r') this._resetRun();
    };

    private _onPointerMove(): void {
        if (this._dropping || this._collapsed) return;
        const p = this._vp.getPointerVirtual();
        if (p.y < 1050) {
            this._curX = Math.max(175, Math.min(545, p.x));
        }
    }

    private _onPointerDown(): void {
        this.audio.unlock();
        const p = this._vp.getPointerVirtual();

        // Bottom 3 glossy circular boosters: Ice Freeze / Slow-Mo / Rescue Parachute
        if (Math.hypot(p.x - 196, p.y - 1168) < 54) {
            for (const b of this._blocks) b.frozen = true;
            this._comBias *= 0.2;
            this._towerTilt *= 0.25;
            this._towerAngVel = 0;
            this.audio.playUpgrade(3);
            VfxDraw.spawnBurst(this._particles, 360, 760, 22, '#67E8F9', 220, 6, 80);
            this._floats.push({ x: 360, y: 520, vy: -45, text: '❄️ 塔身已冰冻固化!', color: '#BAE6FD', size: 26, life: 1.1, maxLife: 1.1 });
            return;
        }
        if (Math.hypot(p.x - 360, p.y - 1168) < 54) {
            this._slowTimer = 7.0;
            this.audio.playUiClick();
            this._floats.push({ x: 360, y: 520, vy: -45, text: '⏱ 慢动作开启 7秒!', color: '#FDE047', size: 26, life: 1.1, maxLife: 1.1 });
            return;
        }
        if (Math.hypot(p.x - 524, p.y - 1168) < 54) {
            if (this._collapsed) {
                // Rescue & stabilize!
                this._blocks.pop();
                this._collapsed = false;
                this._towerTilt = 0;
                this._towerAngVel = 0;
                this._comBias *= 0.35;
                this._spawnNext();
                this.audio.playWaveClear();
                this._floats.push({ x: 360, y: 520, vy: -45, text: '🪂 降落伞救回塔身!', color: '#4ADE80', size: 26, life: 1.2, maxLife: 1.2 });
            } else {
                this._parachuteReady = true;
                this.audio.playUiClick();
            }
            return;
        }

        if (this._collapsed) {
            this._resetRun();
            return;
        }
        this._onPointerMove();
        this._dropCurrent();
    }

    private _dropCurrent(): void {
        if (this._dropping || this._collapsed) return;
        this._dropping = true;
        this._dropVy = 320;
        this.audio.playBurst();
    }

    private _towerTopY(): number {
        let maxY = 48;
        for (const b of this._blocks) {
            if (b.y + CELL_SZ > maxY) maxY = b.y + CELL_SZ;
        }
        return maxY;
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._slowTimer > 0) this._slowTimer = Math.max(0, this._slowTimer - dt);
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._vp.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._vp.setShake(0, 0);
        }

        // Spin overhead block faster as tower grows!
        const spinSpeed = (1.6 + this._blocks.length * 0.14) * (this._slowTimer > 0 ? 0.35 : 1);
        if (!this._dropping && !this._collapsed) {
            this._curAngle += spinSpeed * dt;
        }

        // Smooth wobble spring physics driven by center-of-mass bias!
        if (!this._collapsed) {
            const targetTilt = this._comBias * 0.0038;
            const spring = (targetTilt - this._towerTilt) * 18;
            this._towerAngVel = (this._towerAngVel + spring * dt) * Math.pow(0.28, dt);
            this._towerTilt += this._towerAngVel * dt;
            if (Math.abs(this._towerTilt) > 0.42) {
                this._collapsed = true;
                this._shake = 14;
                this.audio.playDamageTaken();
                this._floats.push({ x: 360, y: 460, vy: -35, text: '😱 高塔重心失衡倒塌！点降落伞救回或点击重来', color: '#FCA5A5', size: 22, life: 2.0, maxLife: 2.0 });
            }
        } else {
            this._towerTilt += Math.sign(this._towerTilt || 1) * 1.6 * dt;
        }

        // Falling piece landing
        if (this._dropping && !this._collapsed) {
            this._dropVy += 1550 * dt;
            this._dropY += this._dropVy * dt;
            const topHeight = this._towerTopY();
            const landScreenY = PEDESTAL_Y - topHeight + this._cameraY;
            if (this._dropY >= landScreenY) {
                const relX = this._curX - 360;
                // Check if completely missed pedestal/tower
                if (Math.abs(relX) > 165) {
                    this._collapsed = true;
                    this.audio.playDamageTaken();
                    this._floats.push({ x: this._curX, y: landScreenY, vy: -45, text: '落空啦！点击重来', color: '#FCA5A5', size: 26, life: 1.5, maxLife: 1.5 });
                } else {
                    const snappedRot = Math.round(this._curAngle / (Math.PI * 0.5)) * (Math.PI * 0.5);
                    this._blocks.push({ x: relX, y: topHeight + 18, rot: snappedRot, shape: this._curShape, frozen: false });
                    this._comBias += relX * 0.55;
                    this._towerAngVel += relX * 0.006;
                    this._heightMeters = Number(((topHeight + 56) * 0.042).toFixed(1));
                    if (this._heightMeters > this._bestMeters) this._bestMeters = this._heightMeters;
                    this._shake = 5;
                    this.audio.playHit(this._blocks.length, Math.abs(relX) < 28);
                    VfxDraw.spawnBurst(this._particles, this._curX, landScreenY, 12, this._curShape.color, 180, 5, 160);
                    this._floats.push({
                        x: this._curX,
                        y: landScreenY - 40,
                        vy: -55,
                        text: Math.abs(relX) < 24 ? '✨ 完美居中!' : `${this._heightMeters}m`,
                        color: '#FEF08A',
                        size: 24,
                        life: 0.9,
                        maxLife: 0.9,
                    });
                    this._spawnNext();
                }
            }
        }

        // Smooth camera climb
        const targetCam = Math.max(0, this._towerTopY() - 320);
        this._cameraY += (targetCam - this._cameraY) * Math.min(1, dt * 4);

        this._render(dt);
    }

    private _drawPiece(g: Laya.Graphics, cx: number, cy: number, rot: number, shape: PieceShape, frozen = false): void {
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        for (const [gx, gy] of shape.cells) {
            const lx = gx * CELL_SZ;
            const ly = gy * CELL_SZ;
            const px = cx + lx * cos - ly * sin;
            const py = cy + lx * sin + ly * cos;
            const fill = frozen ? '#7DD3FC' : shape.color;
            const rim = frozen ? '#E0F2FE' : shape.rim;
            g.drawRect(px - 20, py - 20, 40, 40, fill, '#1E293B', 2.5);
            VfxDraw.withAlpha(g, 0.35, () => g.drawRect(px - 15, py - 16, 30, 10, rim));
        }
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Twilight-blue to sky-blue gradient + soft white clouds matching S4_物理摇晃俄罗斯叠塔_Stacktris.jpg!
        g.drawRect(0, 0, 720, 520, '#3B59B6');
        g.drawRect(0, 520, 720, 420, '#6394E8');
        g.drawRect(0, 940, 720, 340, '#B8E5FF');
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawCircle(90, 320, 58, '#FFFFFF');
            g.drawCircle(145, 335, 44, '#FFFFFF');
            g.drawCircle(640, 140, 62, '#FFFFFF');
            g.drawCircle(110, 760, 66, '#FFFFFF');
            g.drawCircle(640, 1050, 120, '#FFFFFF');
            g.drawCircle(80, 1060, 115, '#FFFFFF');
        });

        // 2. Top HUD: Golden Crown Best Badge + Bold Height Meter (`18.6m`)
        VfxDraw.drawButton(g, 28, 46, 182, 58, `👑 ${this._bestMeters.toFixed(1)}m`, '#B45309', '#FDE047', '#FFFFFF', 24);
        VfxDraw.drawText(g, `${this._heightMeters.toFixed(1)}m`, 360, 40, '900 66px system-ui', '#FFFFFF', '#1E3A8A', 6, 'center');

        // 3. Right-Side Height Ruler & Friend Avatar Pins (Alex 20m, Mia 14m, 阿强 8m)!
        for (let m = 5; m <= 35; m += 5) {
            const ry = PEDESTAL_Y - m / 0.042 + this._cameraY;
            if (ry > 130 && ry < 1030) {
                g.drawLine(690, ry, 720, ry, '#FFFFFF', 3);
                VfxDraw.drawText(g, `${m}m`, 682, ry - 12, '800 18px system-ui', '#FFFFFF', '#1E3A8A', 3, 'right');
            }
        }
        for (const f of FRIENDS) {
            const fy = PEDESTAL_Y - f.meters / 0.042 + this._cameraY;
            if (fy > 140 && fy < 1020) {
                g.drawLine(650, fy, 720, fy, '#FFFFFF', 2);
                g.drawCircle(618, fy, 32, f.color, '#FFFFFF', 4);
                VfxDraw.drawText(g, f.name, 618, fy + 36, '800 16px system-ui', '#FFFFFF', '#1E3A8A', 3, 'center');
                VfxDraw.drawText(g, `${f.meters}m`, 575, fy - 10, '800 16px system-ui', '#FEF08A', '#1E3A8A', 3, 'right');
            }
        }

        // 4. Floating Stone-and-Gold Pedestal + Wobbling Candy-Glossy Tetromino Tower!
        const pedY = PEDESTAL_Y + this._cameraY;
        g.drawRect(216, pedY, 288, 16, '#FACC15', '#92400E', 3);
        g.drawPoly(0, 0, [224, pedY + 16, 496, pedY + 16, 474, pedY + 66, 246, pedY + 66], '#94A3B8', '#475569', 3);

        const cosT = Math.cos(this._towerTilt);
        const sinT = Math.sin(this._towerTilt);
        for (const b of this._blocks) {
            const bx = 360 + b.x * cosT + b.y * sinT;
            const by = pedY - b.y * cosT + b.x * sinT;
            this._drawPiece(g, bx, by, b.rot + this._towerTilt, b.shape, b.frozen);
        }

        // 5. Overhead Rotating Tetromino + Dotted Drop Guide Line!
        if (!this._collapsed) {
            const py = this._dropping ? this._dropY : 270;
            if (!this._dropping) {
                for (let y = 335; y < 560; y += 22) {
                    VfxDraw.withAlpha(g, 0.7, () => g.drawCircle(this._curX, y, 4.5, '#FFFFFF'));
                }
                VfxDraw.withAlpha(g, 0.85, () => g.drawCircle(this._curX, py, 74, undefined, '#FFFFFF', 3.5));
            }
            this._drawPiece(g, this._curX, py, this._curAngle, this._curShape, false);
        }

        // 6. Bottom 3 Glossy Blue Circular Powerup Buttons (Ice Freeze / Slow-Mo / Rescue Parachute)
        VfxDraw.drawButton(g, 118, 1106, 484, 126, '', '#E0F2FE', '#FFFFFF', '#FFFFFF', 14);
        g.drawCircle(196, 1168, 52, '#38BDF8', '#FFFFFF', 5);
        VfxDraw.drawText(g, '❄️', 196, 1142, '900 42px system-ui', '#FFFFFF', '#0369A1', 2, 'center');
        g.drawCircle(360, 1168, 52, '#38BDF8', '#FFFFFF', 5);
        VfxDraw.drawText(g, '⏱', 360, 1142, '900 42px system-ui', '#FFFFFF', '#0369A1', 2, 'center');
        g.drawCircle(524, 1168, 52, this._parachuteReady ? '#38BDF8' : '#94A3B8', '#FFFFFF', 5);
        VfxDraw.drawText(g, '🪂', 524, 1142, '900 42px system-ui', '#FFFFFF', '#0369A1', 2, 'center');

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKeyDown);
        this._vp.dispose();
    }
}
