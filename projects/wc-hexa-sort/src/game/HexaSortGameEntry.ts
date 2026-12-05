import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

interface HexColorDef {
    top: string;
    side: string;
    rim: string;
}

const HEX_COLORS: HexColorDef[] = [
    { top: '#FF7B89', side: '#D94D60', rim: '#FFB8C0' }, // Coral Pink
    { top: '#FFD84D', side: '#D9A514', rim: '#FFF0A8' }, // Sunny Yellow
    { top: '#4BE3C1', side: '#1EA68B', rim: '#B4F8E9' }, // Mint Turquoise
    { top: '#9B6BFF', side: '#6939D6', rim: '#D3BEFF' }, // Royal Purple
    { top: '#5CA9FF', side: '#2D73C9', rim: '#B8DBFF' }, // Sky Blue
];

interface HexCell {
    q: number;
    r: number;
    x: number;
    y: number;
    stack: number[]; // bottom -> top color indices
}

interface FlyingTile {
    colorIdx: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    progress: number;
    delay: number;
    targetCellIdx: number;
}

export class HexaSortGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;

    private _cells: HexCell[] = [];
    private _tray: Array<number[] | null> = [];
    private _flying: FlyingTile[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _score = 2480;
    private _goal = 4000;
    private _draggingTrayIdx = -1;
    private _hammerMode = false;
    private _time = 0;
    private _shake = 0;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('guofeng');
        this._vp = new VerticalViewport(this.root, '#102422');
        this._layer = new Laya.Sprite();
        this._vp.content.addChild(this._layer);

        this._buildBoard();
        this._seedStarterStacks();
        this._refillTray();
        this._bindInput();
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately!
    }

    private _buildBoard(): void {
        this._cells = [];
        const R = 2; // 19-cell classic honeycomb matching S2_六边形翻牌消除_HexaSort.jpg!
        const cx = 360;
        const cy = 625;
        const hexR = 66;
        for (let q = -R; q <= R; q++) {
            const r1 = Math.max(-R, -q - R);
            const r2 = Math.min(R, -q + R);
            for (let r = r1; r <= r2; r++) {
                const x = cx + hexR * 1.56 * q;
                const y = cy + hexR * 0.96 * (r + q * 0.5) * 1.15;
                this._cells.push({ q, r, x, y, stack: [] });
            }
        }
        // Sort back-to-front by Y for crisp 2.5D prism overlap!
        this._cells.sort((a, b) => a.y - b.y);
    }

    private _seedStarterStacks(): void {
        const byQR = (q: number, r: number) => this._cells.find((c) => c.q === q && c.r === r);
        const put = (q: number, r: number, arr: number[]) => {
            const cell = byQR(q, r);
            if (cell) cell.stack = [...arr];
        };
        put(-2, 0, [0, 0, 0, 0]);
        put(-1, -1, [1, 1, 1, 1]);
        put(0, -2, [0, 0, 0]);
        put(1, -2, [3, 3, 3, 3]);
        put(2, -2, [4, 4, 4, 4]);
        put(-1, 0, [2, 2, 2, 2, 2]);
        put(1, 0, [2, 2, 2]);
        put(-2, 2, [0, 0, 0]);
        put(0, 2, [3, 3, 3]);
        put(2, 0, [4, 4, 4]);
    }

    private _makeRandomStack(): number[] {
        const c1 = Math.floor(Math.random() * HEX_COLORS.length);
        const c2 = (c1 + 1 + Math.floor(Math.random() * (HEX_COLORS.length - 1))) % HEX_COLORS.length;
        const n1 = 2 + Math.floor(Math.random() * 2);
        const n2 = 2 + Math.floor(Math.random() * 3);
        return [...Array(n1).fill(c1), ...Array(n2).fill(c2)];
    }

    private _refillTray(): void {
        this._tray = [this._makeRandomStack(), this._makeRandomStack(), this._makeRandomStack()];
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
    }

    private _onPointerDown(): void {
        this.audio.unlock();
        if (this._flying.length > 0) return;
        const p = this._vp.getPointerVirtual();

        // Bottom 3 circular boosters: Hammer / Shuffle / Swap
        if (Math.hypot(p.x - 252, p.y - 1196) < 42) {
            this._hammerMode = !this._hammerMode;
            this.audio.playUiClick();
            this._floats.push({ x: 360, y: 940, vy: -35, text: this._hammerMode ? '🔨 点击任意叠块敲碎!' : '已取消敲碎', color: '#38BDF8', size: 22, life: 1.0, maxLife: 1.0 });
            return;
        }
        if (Math.hypot(p.x - 360, p.y - 1196) < 42) {
            this._refillTray();
            this.audio.playBurst();
            this._floats.push({ x: 360, y: 960, vy: -35, text: '🔀 已刷新待选叠块!', color: '#FB7185', size: 22, life: 1.0, maxLife: 1.0 });
            return;
        }
        if (Math.hypot(p.x - 468, p.y - 1196) < 42) {
            // Auto-clear highest stack as helper!
            const tallest = [...this._cells].filter((c) => c.stack.length > 0).sort((a, b) => b.stack.length - a.stack.length)[0];
            if (tallest) {
                tallest.stack = [];
                this._score += 150;
                this.audio.playWaveClear();
                VfxDraw.spawnBurst(this._particles, tallest.x, tallest.y, 20, '#4BE3C1', 220, 7, 100);
            }
            return;
        }

        // Hammer mode click on board cell
        if (this._hammerMode) {
            const hit = this._nearestCell(p.x, p.y, 64);
            if (hit && hit.stack.length > 0) {
                hit.stack = [];
                this._hammerMode = false;
                this._shake = 8;
                this.audio.playShatter(4, true);
                VfxDraw.spawnBurst(this._particles, hit.x, hit.y, 22, '#FDE047', 240, 7, 140);
            }
            return;
        }

        // Pick up one of the 3 bottom tray stacks
        const trayXs = [180, 360, 540];
        for (let i = 0; i < 3; i++) {
            if (!this._tray[i]) continue;
            if (Math.hypot(p.x - trayXs[i], p.y - 1068) < 76) {
                this._draggingTrayIdx = i;
                this.audio.playUiClick();
                return;
            }
        }
    }

    private _onPointerUp(): void {
        if (this._draggingTrayIdx < 0) return;
        const idx = this._draggingTrayIdx;
        this._draggingTrayIdx = -1;
        const stack = this._tray[idx];
        if (!stack) return;

        const p = this._vp.getPointerVirtual();
        const cell = this._nearestCell(p.x, p.y, 68);
        if (cell && cell.stack.length === 0) {
            cell.stack = [...stack];
            this._tray[idx] = null;
            this.audio.playPickup(2);
            if (this._tray.every((t) => t === null)) {
                this._refillTray();
            }
            this._triggerChainStep();
        } else {
            this.audio.playUiError();
        }
    }

    private _nearestCell(x: number, y: number, maxDist: number): HexCell | null {
        let best: HexCell | null = null;
        let bestD = maxDist;
        for (const c of this._cells) {
            const d = Math.hypot(c.x - x, c.y - y);
            if (d < bestD) {
                bestD = d;
                best = c;
            }
        }
        return best;
    }

    private _neighbors(cell: HexCell): HexCell[] {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
        const out: HexCell[] = [];
        for (const [dq, dr] of dirs) {
            const nb = this._cells.find((c) => c.q === cell.q + dq && c.r === cell.r + dr);
            if (nb) out.push(nb);
        }
        return out;
    }

    private _topRunCount(stack: number[]): number {
        if (stack.length === 0) return 0;
        const col = stack[stack.length - 1];
        let cnt = 0;
        for (let i = stack.length - 1; i >= 0 && stack[i] === col; i--) cnt++;
        return cnt;
    }

    /** Finds adjacent matching top-color stacks and launches domino-flipping airborne tiles! */
    private _triggerChainStep(): void {
        // First check if any stack has >= 10 identical top tiles -> SATISFYING POP!
        for (const c of this._cells) {
            const run = this._topRunCount(c.stack);
            if (run >= 10) {
                const col = c.stack[c.stack.length - 1];
                c.stack.splice(c.stack.length - run, run);
                const pts = run * 12;
                this._score += pts;
                this._shake = 7;
                this.audio.playComboMilestone(run * 3);
                VfxDraw.spawnBurst(this._particles, c.x, c.y - 45, 24, HEX_COLORS[col].top, 240, 7, 110);
                this._floats.push({ x: c.x, y: c.y - 60, vy: -55, text: `+${pts}`, color: HEX_COLORS[col].top, size: 34, life: 1.15, maxLife: 1.15 });
                if (this._score >= this._goal) {
                    this._goal += 2500;
                    this.audio.playWaveClear();
                }
            }
        }

        // Next look for any pair of neighboring cells sharing the same top color
        for (let i = 0; i < this._cells.length; i++) {
            const src = this._cells[i];
            if (src.stack.length === 0) continue;
            const topCol = src.stack[src.stack.length - 1];
            const matchingNbs = this._neighbors(src).filter((n) => n.stack.length > 0 && n.stack[n.stack.length - 1] === topCol);
            if (matchingNbs.length === 0) continue;
            // Pick destination with taller matching run (or more pure stack)
            const dst = matchingNbs.sort((a, b) => this._topRunCount(b.stack) - this._topRunCount(a.stack))[0];
            const dstIdx = this._cells.indexOf(dst);
            const run = this._topRunCount(src.stack);
            const startY = src.y - src.stack.length * 10;
            const endY = dst.y - dst.stack.length * 10;
            src.stack.splice(src.stack.length - run, run);

            for (let k = 0; k < run; k++) {
                this._flying.push({
                    colorIdx: topCol,
                    x1: src.x,
                    y1: startY + k * 8,
                    x2: dst.x,
                    y2: endY - k * 10,
                    progress: 0,
                    delay: k * 0.065,
                    targetCellIdx: dstIdx,
                });
            }
            return;
        }
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._vp.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._vp.setShake(0, 0);
        }

        // Step mid-air flipping domino tiles!
        let landedAny = false;
        for (let i = this._flying.length - 1; i >= 0; i--) {
            const ft = this._flying[i];
            if (ft.delay > 0) {
                ft.delay -= dt;
                continue;
            }
            ft.progress += dt * 3.4;
            if (ft.progress >= 1) {
                this._cells[ft.targetCellIdx].stack.push(ft.colorIdx);
                this.audio.playHit(this._cells[ft.targetCellIdx].stack.length, false);
                this._flying.splice(i, 1);
                landedAny = true;
            }
        }
        if (landedAny && this._flying.length === 0) {
            this._triggerChainStep();
        }

        this._render(dt);
    }

    private _drawHexPrism(g: Laya.Graphics, cx: number, cy: number, r: number, col: HexColorDef, thickness = 11): void {
        const topPts: number[] = [];
        const botPts: number[] = [];
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r * 0.62;
            topPts.push(px, py);
            botPts.push(px, py + thickness);
        }
        g.drawPoly(0, 0, botPts, col.side, col.side, 1);
        g.drawPoly(0, 0, topPts, col.top, col.rim, 2);
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Cream-to-mint pastel gradient matching S2_六边形翻牌消除_HexaSort.jpg!
        g.drawRect(0, 0, 720, 640, '#FAF7EA');
        g.drawRect(0, 640, 720, 640, '#C7F5E6');
        VfxDraw.withAlpha(g, 0.55, () => g.drawRect(0, 420, 720, 420, '#E6FAF2'));

        // 2. Top Rainbow Progress Bar + Trophy + Crisp Score ("2,480")
        VfxDraw.drawButton(g, 60, 56, 600, 78, '', '#FFFDF7', '#E6DEC8', '#FFFFFF', 14);
        const ratio = Math.min(1, (this._score % 2500) / 2500);
        g.drawRect(92, 78, 460, 34, '#E8E2D2', '#D4CCB8', 2);
        g.drawRect(94, 80, Math.max(12, 456 * ratio), 30, '#5EEAD4');
        VfxDraw.drawText(g, '💎', 612, 74, '900 38px system-ui', '#38BDF8', '#FFFFFF', 2, 'center');
        g.drawCircle(104, 206, 42, '#FFFDF7', '#E6DEC8', 3);
        VfxDraw.drawText(g, '🏆', 104, 184, '900 40px system-ui', '#FACC15', '#92400E', 2, 'center');
        VfxDraw.drawText(g, `${this._score.toLocaleString()}`, 360, 174, '900 58px system-ui', '#334155', '#FFFFFF', 4, 'center');

        // 3. Elevated Cream Honeycomb Tray & All Placed 3D Hex Stacks
        for (const c of this._cells) {
            // Cream hexagonal recess slot
            this._drawHexPrism(g, c.x, c.y + 8, 56, { top: '#EFEADF', side: '#D8D1C0', rim: '#FFFDF7' }, 14);
            this._drawHexPrism(g, c.x, c.y + 6, 44, { top: '#DFD8C8', side: '#CFC7B4', rim: '#E8E2D2' }, 6);
            // Stacked colored hex tiles
            for (let k = 0; k < c.stack.length; k++) {
                this._drawHexPrism(g, c.x, c.y - k * 11, 44, HEX_COLORS[c.stack[k]], 12);
            }
        }

        // 4. Mid-Air Parabolic Flipping Domino Tiles (exact visual highlight of S2!)
        for (const ft of this._flying) {
            if (ft.delay > 0) continue;
            const t = Math.min(1, ft.progress);
            const x = ft.x1 + (ft.x2 - ft.x1) * t;
            const arc = Math.sin(t * Math.PI) * 140;
            const y = ft.y1 + (ft.y2 - ft.y1) * t - arc;
            this._drawHexPrism(g, x, y, 44, HEX_COLORS[ft.colorIdx], 12);
        }

        // 5. Bottom Rounded Tray (3 Draggable Stacks + 3 Circular Booster Buttons)
        VfxDraw.drawButton(g, 54, 985, 612, 185, '', '#FFFDF7', '#E6DEC8', '#FFFFFF', 14);
        const trayXs = [180, 360, 540];
        for (let i = 0; i < 3; i++) {
            const st = this._tray[i];
            if (!st || i === this._draggingTrayIdx) continue;
            for (let k = 0; k < st.length; k++) {
                this._drawHexPrism(g, trayXs[i], 1105 - k * 10, 38, HEX_COLORS[st[k]], 10);
            }
        }

        // Dragging stack preview
        if (this._draggingTrayIdx >= 0 && this._tray[this._draggingTrayIdx]) {
            const st = this._tray[this._draggingTrayIdx]!;
            const p = this._vp.getPointerVirtual();
            const snap = this._nearestCell(p.x, p.y, 68);
            if (snap && snap.stack.length === 0) {
                VfxDraw.drawGlowCircle(g, snap.x, snap.y, 52, '#4BE3C1', 0.45);
            }
            for (let k = 0; k < st.length; k++) {
                this._drawHexPrism(g, p.x, p.y - 30 - k * 11, 44, HEX_COLORS[st[k]], 11);
            }
        }

        // 3 Circular Booster Buttons (Hammer / Shuffle / Clear)
        g.drawCircle(252, 1196, 40, this._hammerMode ? '#0284C7' : '#93C5FD', '#FFFFFF', 4);
        VfxDraw.drawText(g, '🔨', 252, 1178, '900 32px system-ui', '#FFFFFF', '#0F172A', 2, 'center');
        g.drawCircle(360, 1196, 40, '#FDA4AF', '#FFFFFF', 4);
        VfxDraw.drawText(g, '🔀', 360, 1178, '900 32px system-ui', '#FFFFFF', '#0F172A', 2, 'center');
        g.drawCircle(468, 1196, 40, '#6EE7B7', '#FFFFFF', 4);
        VfxDraw.drawText(g, '✨', 468, 1178, '900 32px system-ui', '#FFFFFF', '#0F172A', 2, 'center');

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        this._vp.dispose();
    }
}
