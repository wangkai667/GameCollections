import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

type TileType = 'sand' | 'grass' | 'soil' | 'wall';
type ObjType = 'none' | 'crate' | 'cactus' | 'coin' | 'tnt' | 'villager';

interface CellState {
    tile: TileType;
    obj: ObjType;
}

interface LevelDef {
    name: string;
    size: number;
    moves: number;
    startR: number;
    startC: number;
    // 'S'=sand, 'G'=grass, 'D'=soil, 'W'=wood wall
    tiles: string[];
    // '.'=none, 'B'=crate, 'C'=cactus, '$'=coin, 'T'=tnt, 'V'=villager
    objs: string[];
}

interface Snapshot {
    mr: number;
    mc: number;
    movesLeft: number;
    grid: CellState[][];
}

const LEVELS: LevelDef[] = [
    {
        name: '绿洲初体验',
        size: 5,
        moves: 14,
        startR: 2,
        startC: 2,
        tiles: ['GGGGG', 'SDDDG', 'SDDDG', 'SSDDG', 'SSGGG'],
        objs: ['V..V.', '.B$..', '.T.C.', '..B$.', '.....'],
    },
    {
        name: '炸药开路',
        size: 5,
        moves: 16,
        startR: 4,
        startC: 2,
        tiles: ['GGGGG', 'GDDDG', 'GDDDG', 'SDDDS', 'SSSSS'],
        objs: ['V.V.V', '.BTB.', '.C$C.', '.B$B.', '.....'],
    },
    {
        name: '村口大作战',
        size: 5,
        moves: 18,
        startR: 2,
        startC: 0,
        tiles: ['GSSSG', 'SDDDS', 'SDDDS', 'SDDDS', 'GSSSG'],
        objs: ['V.$.V', '.B.B.', '..T.C', '.C.B.', 'V.$.V'],
    },
    {
        name: '沙漠藏宝图',
        size: 5,
        moves: 20,
        startR: 0,
        startC: 2,
        tiles: ['SSSSS', 'SDDDS', 'GDWDG', 'SDDDS', 'GGGGG'],
        objs: ['.$..$', 'BC.CB', 'V.W.V', '.$T$.', '.B.B.'],
    },
    {
        name: '贪吃终极阵',
        size: 5,
        moves: 22,
        startR: 2,
        startC: 2,
        tiles: ['GGGGG', 'GDDDG', 'GDDDG', 'GDDDG', 'GGGGG'],
        objs: ['V$C$V', '$BTB$', 'C...C', '$BTB$', 'V$C$V'],
    },
];

export class GobbleGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;

    private _levelIdx = 0;
    private _grid: CellState[][] = [];
    private _size = 5;
    private _mr = 2;
    private _mc = 2;
    private _drawX = 360;
    private _drawY = 590;
    private _movesLeft = 14;
    private _coins = 320;
    private _chompAnim = 0;
    private _hintTimer = 0;
    private _history: Snapshot[] = [];
    private _status: 'play' | 'win' | 'fail' = 'play';
    private _statusTimer = 0;
    private _dragStart: { x: number; y: number } | null = null;
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    // Isometric board projection fitted to 720x1280 matching S1 concept mockup!
    private readonly _isoOx = 360;
    private readonly _isoOy = 395;
    private readonly _isoDx = 62;
    private readonly _isoDy = 36;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('mining');
        this._vp = new VerticalViewport(this.root, '#0B1324');
        this._layer = new Laya.Sprite();
        this._vp.content.addChild(this._layer);

        this._loadLevel(0);
        this._bindInput();
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    private _tileToIso(r: number, c: number): { x: number; y: number } {
        return {
            x: this._isoOx + (c - r) * this._isoDx,
            y: this._isoOy + (c + r) * this._isoDy,
        };
    }

    private _loadLevel(idx: number): void {
        this._levelIdx = idx % LEVELS.length;
        const lv = LEVELS[this._levelIdx];
        this._size = lv.size;
        this._movesLeft = lv.moves;
        this._mr = lv.startR;
        this._mc = lv.startC;
        const pos = this._tileToIso(this._mr, this._mc);
        this._drawX = pos.x;
        this._drawY = pos.y;
        this._history = [];
        this._status = 'play';
        this._hintTimer = 0;

        this._grid = [];
        for (let r = 0; r < lv.size; r++) {
            const row: CellState[] = [];
            for (let c = 0; c < lv.size; c++) {
                const tc = lv.tiles[r][c];
                const oc = lv.objs[r][c];
                const tile: TileType = tc === 'G' ? 'grass' : tc === 'D' ? 'soil' : tc === 'W' ? 'wall' : 'sand';
                const obj: ObjType =
                    oc === 'B' ? 'crate' : oc === 'C' ? 'cactus' : oc === '$' ? 'coin' : oc === 'T' ? 'tnt' : oc === 'V' ? 'villager' : 'none';
                row.push({ tile, obj });
            }
            this._grid.push(row);
        }
    }

    private _cloneGrid(): CellState[][] {
        return this._grid.map((row) => row.map((cell) => ({ ...cell })));
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKeyDown);
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (this._status !== 'play') return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') this._tryMove(-1, 0);
        else if (k === 's' || k === 'arrowdown') this._tryMove(1, 0);
        else if (k === 'a' || k === 'arrowleft') this._tryMove(0, -1);
        else if (k === 'd' || k === 'arrowright') this._tryMove(0, 1);
        else if (k === 'z') this._undo();
        else if (k === 'r') this._loadLevel(this._levelIdx);
    };

    private _onPointerDown(): void {
        this.audio.unlock();
        const p = this._vp.getPointerVirtual();

        // Bottom 3 glossy booster buttons matching S1 mockup!
        if (VfxDraw.hitRect(p.x, p.y, 122, 1094, 134, 124)) {
            this._undo();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 293, 1094, 134, 124)) {
            this._hintTimer = 3.5;
            this.audio.playUiClick();
            this._floats.push({ x: 360, y: 270, vy: -35, text: '👁 已标出全部吞噬目标!', color: '#FEF08A', size: 22, life: 1.2, maxLife: 1.2 });
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 464, 1094, 134, 124)) {
            this._magnetBurst();
            return;
        }

        if (this._status === 'fail' || this._status === 'win') {
            this._loadLevel(this._status === 'win' ? this._levelIdx + 1 : this._levelIdx);
            return;
        }
        this._dragStart = p;
    }

    private _onPointerUp(): void {
        if (!this._dragStart || this._status !== 'play') {
            this._dragStart = null;
            return;
        }
        const p = this._vp.getPointerVirtual();
        const dx = p.x - this._dragStart.x;
        const dy = p.y - this._dragStart.y;
        this._dragStart = null;
        if (Math.hypot(dx, dy) < 22) {
            // Tap relative to mouth position moves 1 isometric step toward tap!
            const rx = p.x - this._drawX;
            const ry = p.y - this._drawY;
            this._moveByScreenVector(rx, ry);
            return;
        }
        this._moveByScreenVector(dx, dy);
    }

    private _moveByScreenVector(dx: number, dy: number): void {
        // Convert screen swipe into isometric (dr, dc) basis: +c = (+dx, +dy), +r = (-dx, +dy)
        const isoC = dx / this._isoDx + dy / this._isoDy;
        const isoR = -dx / this._isoDx + dy / this._isoDy;
        if (Math.abs(isoC) > Math.abs(isoR)) {
            this._tryMove(0, isoC > 0 ? 1 : -1);
        } else {
            this._tryMove(isoR > 0 ? 1 : -1, 0);
        }
    }

    private _tryMove(dr: number, dc: number): void {
        const nr = this._mr + dr;
        const nc = this._mc + dc;
        if (nr < 0 || nr >= this._size || nc < 0 || nc >= this._size) {
            this.audio.playUiError();
            return;
        }
        if (this._grid[nr][nc].tile === 'wall') {
            this.audio.playUiError();
            return;
        }

        this._history.push({ mr: this._mr, mc: this._mc, movesLeft: this._movesLeft, grid: this._cloneGrid() });
        this._mr = nr;
        this._mc = nc;
        this._movesLeft--;
        this._chompAnim = 1;
        this._grid[nr][nc].tile = 'soil';
        const pos = this._tileToIso(nr, nc);
        const eaten = this._grid[nr][nc].obj;

        if (eaten === 'villager') {
            this._grid[nr][nc].obj = 'none';
            this._status = 'fail';
            this._statusTimer = 1.6;
            this._shake = 12;
            this.audio.playDamageTaken();
            VfxDraw.spawnBurst(this._particles, pos.x, pos.y, 20, '#EF4444', 220, 7, 180);
            this._floats.push({ x: pos.x, y: pos.y - 45, vy: -55, text: '😱 吃掉村民啦！点撤回或重来', color: '#FCA5A5', size: 24, life: 1.6, maxLife: 1.6 });
            return;
        }

        if (eaten !== 'none') {
            this._grid[nr][nc].obj = 'none';
            if (eaten === 'coin') {
                this._coins += 15;
                this.audio.playPickup(4);
                this._floats.push({ x: pos.x, y: pos.y - 30, vy: -50, text: '+15🪙', color: '#FDE047', size: 22, life: 0.9, maxLife: 0.9 });
            } else if (eaten === 'tnt') {
                this._shake = 14;
                this.audio.playBossBreak();
                VfxDraw.spawnBurst(this._particles, pos.x, pos.y, 28, '#FB923C', 280, 8, 150);
                this._floats.push({ x: pos.x, y: pos.y - 40, vy: -60, text: '💥 炸药连爆!', color: '#FB923C', size: 26, life: 1.0, maxLife: 1.0 });
                for (const [ar, ac] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const rr = nr + ar, cc = nc + ac;
                    if (rr >= 0 && rr < this._size && cc >= 0 && cc < this._size) {
                        const o = this._grid[rr][cc].obj;
                        if (o === 'crate' || o === 'cactus' || o === 'coin') {
                            this._grid[rr][cc].obj = 'none';
                            this._grid[rr][cc].tile = 'soil';
                            this._coins += 10;
                        }
                    }
                }
            } else {
                this._coins += 10;
                this.audio.playShatter(2, false);
                VfxDraw.spawnBurst(this._particles, pos.x, pos.y, 12, eaten === 'cactus' ? '#4ADE80' : '#D97706', 180, 6, 200);
                this._floats.push({ x: pos.x, y: pos.y - 32, vy: -48, text: '嚼碎! +10', color: '#FEF08A', size: 20, life: 0.85, maxLife: 0.85 });
            }
        } else {
            this.audio.playHit(1, false);
        }

        if (this._remainingEdibles() === 0) {
            this._status = 'win';
            this._statusTimer = 1.6;
            this._coins += 50;
            this.audio.playWaveClear();
            VfxDraw.spawnBurst(this._particles, 360, 560, 32, '#FDE047', 300, 8, 120);
            this._floats.push({ x: 360, y: 420, vy: -35, text: '🎉 全部吃光！完美过关 +50🪙', color: '#FDE047', size: 28, life: 1.8, maxLife: 1.8 });
        } else if (this._movesLeft <= 0) {
            this._status = 'fail';
            this._statusTimer = 1.6;
            this.audio.playDamageTaken();
            this._floats.push({ x: 360, y: 420, vy: -35, text: '步数用尽！点击撤回或重来', color: '#FCA5A5', size: 26, life: 1.6, maxLife: 1.6 });
        }
    }

    private _remainingEdibles(): number {
        let cnt = 0;
        for (const row of this._grid) {
            for (const c of row) {
                if (c.obj === 'crate' || c.obj === 'cactus' || c.obj === 'coin' || c.obj === 'tnt') cnt++;
            }
        }
        return cnt;
    }

    private _undo(): void {
        const snap = this._history.pop();
        if (!snap) {
            this.audio.playUiError();
            return;
        }
        this._mr = snap.mr;
        this._mc = snap.mc;
        this._movesLeft = snap.movesLeft;
        this._grid = snap.grid;
        this._status = 'play';
        this.audio.playUiClick();
    }

    private _magnetBurst(): void {
        let pulled = 0;
        for (let r = 0; r < this._size; r++) {
            for (let c = 0; c < this._size; c++) {
                const o = this._grid[r][c].obj;
                if (o === 'coin' || o === 'crate') {
                    this._grid[r][c].obj = 'none';
                    const pos = this._tileToIso(r, c);
                    VfxDraw.spawnBurst(this._particles, pos.x, pos.y, 10, '#FACC15', 180, 5, 100);
                    pulled++;
                    if (pulled >= 2) break;
                }
            }
            if (pulled >= 2) break;
        }
        if (pulled > 0) {
            this._coins += pulled * 10;
            this.audio.playUpgrade(3);
            this._floats.push({ x: 360, y: 360, vy: -45, text: `🧲 磁铁吸入 ${pulled} 个物体!`, color: '#FDE047', size: 24, life: 1.0, maxLife: 1.0 });
            if (this._remainingEdibles() === 0) {
                this._status = 'win';
                this.audio.playWaveClear();
            }
        }
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._chompAnim > 0) this._chompAnim = Math.max(0, this._chompAnim - dt * 4);
        if (this._hintTimer > 0) this._hintTimer = Math.max(0, this._hintTimer - dt);
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._vp.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._vp.setShake(0, 0);
        }
        const tgt = this._tileToIso(this._mr, this._mc);
        this._drawX += (tgt.x - this._drawX) * Math.min(1, dt * 16);
        this._drawY += (tgt.y - this._drawY) * Math.min(1, dt * 16);

        if (this._status === 'win') {
            this._statusTimer -= dt;
            if (this._statusTimer <= 0) this._loadLevel(this._levelIdx + 1);
        }

        this._render(dt);
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Sunny sky-blue to warm sand-cream vertical gradient matching S1 mockup!
        g.drawRect(0, 0, 720, 520, '#7FD8FF');
        VfxDraw.withAlpha(g, 0.45, () => g.drawRect(0, 260, 720, 320, '#CCF0FF'));
        g.drawRect(0, 520, 720, 760, '#FFF4D8');

        // 2. Top glossy pill HUD (`LV.12`, `步数`, `金币`)
        this._drawPill(g, 24, 38, 178, 72, '#34A9B8', '#FFFFFF', `LV.${this._levelIdx + 1}`, '#FFFFFF');
        this._drawPill(g, 264, 38, 192, 72, '#F0FAFF', '#FFFFFF', `👣 ${this._movesLeft}`, '#334155');
        this._drawPill(g, 498, 38, 198, 72, '#FFF9E6', '#FFFFFF', `🪙 ${this._coins}`, '#B45309');

        VfxDraw.withAlpha(g, 0.78, () => {
            g.drawRect(108, 128, 504, 42, '#FFFFFF');
        });
        VfxDraw.drawText(
            g,
            `${LEVELS[this._levelIdx].name} · 吞光物品 切勿吃掉村民!`,
            360,
            138,
            'bold 22px PingFang SC',
            '#0F172A',
            '',
            0,
            'center'
        );

        // 3. Elevated 5x5 Isometric Wooden-Framed Desert-Oasis Board
        for (let r = 0; r < this._size; r++) {
            for (let c = 0; c < this._size; c++) {
                const cell = this._grid[r][c];
                const p = this._tileToIso(r, c);
                this._drawIsoTile(g, p.x, p.y, cell.tile);
            }
        }

        // 4. Glowing Cyan Swipe Arrow Hint on bottom-right tiles (matching concept art!)
        const a1 = this._tileToIso(4, 2);
        const a2 = this._tileToIso(4, 4);
        VfxDraw.withAlpha(g, 0.55 + Math.sin(this._time * 4) * 0.2, () => {
            VfxDraw.drawArrow(g, a1.x, a1.y, a2.x, a2.y, '#38F8FF', 14, 28, '#FFFFFF');
        });

        // 5. Underground Chomping Mouth with Big Googly Eyes & Glossy White Teeth!
        const chompScale = 1 + Math.sin(this._chompAnim * Math.PI) * 0.22;
        const rx = 56 * chompScale;
        const ry = 36 * chompScale;
        // Dark rim & pit
        g.drawCircle(this._drawX, this._drawY + 2, rx * 0.9, '#2A1D19', '#4A3127', 6);
        g.drawCircle(this._drawX, this._drawY + 4, rx * 0.72, '#0B090A');
        // Glossy white top teeth
        for (let t = -2; t <= 2; t++) {
            g.drawCircle(this._drawX + t * 14, this._drawY - ry * 0.45, 9, '#FFFFFF', '#CBD5E1', 1.5);
        }
        // Expressive googly cartoon eyes peeking over top rim!
        const eyeY = this._drawY - ry * 0.95;
        g.drawCircle(this._drawX - 18, eyeY, 17, '#FFFFFF', '#1E293B', 2.5);
        g.drawCircle(this._drawX + 18, eyeY, 17, '#FFFFFF', '#1E293B', 2.5);
        const lookX = Math.sin(this._time * 2.5) * 4;
        g.drawCircle(this._drawX - 18 + lookX, eyeY + 2, 7.5, '#0F172A');
        g.drawCircle(this._drawX + 18 + lookX, eyeY + 2, 7.5, '#0F172A');

        // 6. Objects on Tiles (Y-sorted: Crates, Cacti, Coins, TNT, Panicking Villagers!)
        for (let r = 0; r < this._size; r++) {
            for (let c = 0; c < this._size; c++) {
                const obj = this._grid[r][c].obj;
                if (obj === 'none') continue;
                const p = this._tileToIso(r, c);
                if (this._hintTimer > 0 && obj !== 'villager') {
                    VfxDraw.drawGlowCircle(g, p.x, p.y - 10, 38, '#FDE047', 0.55);
                }
                this._drawBoardObj(g, p.x, p.y - 12, obj);
            }
        }

        // 7. Bottom White Rounded Booster Dock (Undo Blue / Eye Yellow / Magnet Red)
        VfxDraw.drawButton(g, 92, 1072, 536, 166, '', '#FFFFFF', '#E2E8F0', '#FFFFFF', 14);
        VfxDraw.drawButton(g, 122, 1094, 134, 122, '↩️ 撤回', '#1DA1F2', '#7DD3FC', '#FFFFFF', 22);
        VfxDraw.drawButton(g, 293, 1094, 134, 122, '👁 提示', '#F59E0B', '#FDE047', '#FFFFFF', 22);
        VfxDraw.drawButton(g, 464, 1094, 134, 122, '🧲 磁铁', '#F43F5E', '#FDA4AF', '#FFFFFF', 22);

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);
    }

    private _drawPill(g: Laya.Graphics, x: number, y: number, w: number, h: number, fill: string, border: string, label: string, textCol: string): void {
        VfxDraw.drawButton(g, x, y, w, h, label, fill, border, textCol, 28);
    }

    private _drawIsoTile(g: Laya.Graphics, x: number, y: number, tile: TileType): void {
        const dx = this._isoDx - 2;
        const dy = this._isoDy - 2;
        const depth = tile === 'wall' ? 42 : 26;
        const topCol = tile === 'grass' ? '#7AD626' : tile === 'soil' ? '#70442B' : tile === 'wall' ? '#C77A3A' : '#FAD67C';
        const leftCol = tile === 'grass' ? '#58A818' : tile === 'soil' ? '#52301E' : tile === 'wall' ? '#9C5624' : '#D9A752';
        const rightCol = tile === 'grass' ? '#438412' : tile === 'soil' ? '#3E2315' : tile === 'wall' ? '#7C4118' : '#B88438';
        const yOff = tile === 'wall' ? -16 : 0;

        // Left side face
        g.drawPoly(0, 0, [x - dx, y + yOff, x, y + dy + yOff, x, y + dy + depth + yOff, x - dx, y + depth + yOff], leftCol, '#5C3A21', 1.5);
        // Right side face
        g.drawPoly(0, 0, [x + dx, y + yOff, x, y + dy + yOff, x, y + dy + depth + yOff, x + dx, y + depth + yOff], rightCol, '#5C3A21', 1.5);
        // Top diamond face
        g.drawPoly(0, 0, [x, y - dy + yOff, x + dx, y + yOff, x, y + dy + yOff, x - dx, y + yOff], topCol, '#FFFBEB', 1.5);
    }

    private _drawBoardObj(g: Laya.Graphics, x: number, y: number, obj: ObjType): void {
        const bob = Math.sin(this._time * 5 + x * 0.05) * 3;
        if (obj === 'crate') {
            g.drawRect(x - 22, y - 24, 44, 42, '#C27834', '#5C3310', 3);
            g.drawLine(x - 20, y - 22, x + 20, y + 16, '#7C4316', 3);
            g.drawLine(x + 20, y - 22, x - 20, y + 16, '#7C4316', 3);
        } else if (obj === 'cactus') {
            g.drawCircle(x, y - 4, 21, '#36B83A', '#166534', 3);
            g.drawCircle(x - 7, y - 10, 4, '#BBF7D0');
            g.drawCircle(x + 8, y - 4, 3.5, '#BBF7D0');
        } else if (obj === 'coin') {
            g.drawCircle(x, y - 4 + bob, 19, '#FACC15', '#B45309', 3);
            g.drawCircle(x, y - 4 + bob, 12, '#FEF08A');
        } else if (obj === 'tnt') {
            g.drawRect(x - 16, y - 24, 32, 40, '#EF4444', '#7F1D1D', 3);
            g.drawRect(x - 16, y - 8, 32, 10, '#1E293B');
            VfxDraw.drawGlowCircle(g, x, y - 32, 14, '#FDE047', 0.85);
        } else if (obj === 'villager') {
            // Panicking blocky villager with waving arms & "!" speech bubble!
            const panic = Math.sin(this._time * 14 + x) * 4;
            g.drawRect(x - 14, y - 8 + panic * 0.4, 28, 24, '#EF4444', '#7F1D1D', 2.5);
            g.drawRect(x - 16, y - 34 + panic * 0.4, 32, 26, '#FDBA74', '#78350F', 2.5);
            g.drawCircle(x - 6, y - 22 + panic * 0.4, 3.5, '#0F172A');
            g.drawCircle(x + 6, y - 22 + panic * 0.4, 3.5, '#0F172A');
            // White "!" speech bubble above head
            g.drawCircle(x, y - 62 + bob, 20, '#FFFFFF', '#E2E8F0', 2);
            VfxDraw.drawText(g, '!', x, y - 78 + bob, '900 28px system-ui', '#EF4444', '#FFFFFF', 2, 'center');
        }
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKeyDown);
        this._vp.dispose();
    }
}
