import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

type MechKind = 'blue' | 'gold' | 'teal';

interface Unit {
    id: string;
    team: 'player' | 'enemy' | 'barrel';
    mechKind?: MechKind;
    r: number;
    c: number;
    drawX: number;
    drawY: number;
    hp: number;
    maxHp: number;
    moved: boolean;
    acted: boolean;
    hitFlash: number;
    // Enemy telegraph direction (dr, dc)
    intentDr: number;
    intentDc: number;
}

interface ActionBeam {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    life: number;
}

const GRID_N = 6;
// Exact isometric tile projection fitted to arena_backdrop_empty_1795840616255.jpg (1280x720)
const ISO_OX = 640;
const ISO_OY = 76;
const ISO_DX = 82.8;
const ISO_DY = 48.0;

const LAVA_TILES = new Set(['0,4', '1,5', '4,0', '5,1']);
const CRACKED_TILES = new Set(['0,5', '5,0', '5,2', '5,3']);

export class GridTacticsGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private _units: Unit[] = [];
    private _beams: ActionBeam[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _selectedId: string | null = 'mech_blue';
    private _mode: 'move' | 'skill' = 'skill';
    private _hoverTile: { r: number; c: number } | null = null;
    private _turn = 1;
    private _stage = 1;
    private _kills = 0;
    private _time = 0;
    private _shake = 0;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('neon');
        this._viewport = new StageViewport(this.root, '#12151F');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        this._setupStage(1);
        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                mech_blue: 'assets/textures/mech_blue.png',
                mech_gold: 'assets/textures/mech_gold.png',
                mech_teal: 'assets/textures/mech_teal.png',
                bug: 'assets/textures/bug.png',
                barrel: 'assets/textures/barrel.png',
                skill_fist: 'assets/textures/skill_fist.png',
                skill_missile: 'assets/textures/skill_missile.png',
                skill_hook: 'assets/textures/skill_hook.png',
            })
            .then(() => {
                const bg = this._atlas.get('backdrop');
                if (bg) {
                    this._bgSprite.graphics.clear();
                    this._bgSprite.graphics.drawTexture(bg, 0, 0, 1280, 720);
                }
            });

        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Default hover on the adjacent bug so the iconic cyan punch arrow appears right away!
        this._hoverTile = { r: 2, c: 2 };
    }

    private _tileToScreen(r: number, c: number): { x: number; y: number } {
        return {
            x: ISO_OX + (r - c) * ISO_DX,
            y: ISO_OY + (r + c) * ISO_DY,
        };
    }

    private _screenToTile(x: number, y: number): { r: number; c: number } | null {
        const dx = (x - ISO_OX) / ISO_DX;
        const dy = (y - ISO_OY) / ISO_DY;
        const r = Math.round((dx + dy) * 0.5);
        const c = Math.round((dy - dx) * 0.5);
        if (r < 0 || r >= GRID_N || c < 0 || c >= GRID_N) return null;
        return { r, c };
    }

    private _isLava(r: number, c: number): boolean {
        return LAVA_TILES.has(`${r},${c}`);
    }

    private _inBounds(r: number, c: number): boolean {
        return r >= 0 && r < GRID_N && c >= 0 && c < GRID_N;
    }

    private _unitAt(r: number, c: number): Unit | undefined {
        return this._units.find((u) => u.hp > 0 && u.r === r && u.c === c);
    }

    private _makeUnit(id: string, team: Unit['team'], r: number, c: number, hp: number, mechKind?: MechKind, intentDr = 0, intentDc = 1): Unit {
        const pos = this._tileToScreen(r, c);
        return { id, team, mechKind, r, c, drawX: pos.x, drawY: pos.y, hp, maxHp: hp, moved: false, acted: false, hitFlash: 0, intentDr, intentDc };
    }

    /** Exact tactical formation matching 04_小棋盘推拉战棋.jpg 1:1! */
    private _setupStage(stage: number): void {
        this._stage = stage;
        this._turn = 1;
        this._units = [
            this._makeUnit('mech_blue', 'player', 2, 3, 5, 'blue'),
            this._makeUnit('mech_gold', 'player', 3, 4, 4, 'gold'),
            this._makeUnit('mech_teal', 'player', 4, 4, 4, 'teal'),
            this._makeUnit('bug_1', 'enemy', 1, 0, 3, undefined, 0, 1),
            this._makeUnit('bug_2', 'enemy', 2, 0, 3, undefined, 0, 1),
            this._makeUnit('bug_3', 'enemy', 2, 2, 3, undefined, 1, 0),
            this._makeUnit('bug_4', 'enemy', 4, 1, 3, undefined, 0, 1),
            this._makeUnit('barrel_1', 'barrel', 3, 2, 1),
            this._makeUnit('barrel_2', 'barrel', 4, 2, 1),
        ];
        if (stage > 1) {
            this._units.push(this._makeUnit('bug_5', 'enemy', 1, 2, 3 + stage, undefined, 0, 1));
        }
        this._selectedId = 'mech_blue';
        this._mode = 'skill';
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
        }
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (e.key === '1') this._selectMech('mech_blue');
        else if (e.key === '2') this._selectMech('mech_gold');
        else if (e.key === '3') this._selectMech('mech_teal');
        else if (e.key === ' ') this._endPlayerTurn();
        else if (e.key.toLowerCase() === 'r') this._setupStage(this._stage);
    };

    private _selectMech(id: string): void {
        const u = this._units.find((x) => x.id === id && x.hp > 0);
        if (!u) return;
        this._selectedId = id;
        this._mode = u.acted ? 'move' : 'skill';
        this.audio.playUiClick();
    }

    private _onPointerMove(): void {
        const p = this._viewport.getPointerVirtual();
        this._hoverTile = this._screenToTile(p.x, p.y);
    }

    private _onPointerDown(): void {
        this.audio.unlock();
        const p = this._viewport.getPointerVirtual();

        // Bottom Skill Dock buttons (matching concept art!)
        if (VfxDraw.hitRect(p.x, p.y, 486, 610, 92, 92)) {
            this._selectMech('mech_blue');
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 594, 610, 92, 92)) {
            this._selectMech('mech_gold');
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 702, 610, 92, 92)) {
            this._selectMech('mech_teal');
            return;
        }
        // End Turn & Mode buttons
        if (VfxDraw.hitRect(p.x, p.y, 1040, 640, 210, 50)) {
            this._endPlayerTurn();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 32, 640, 175, 50)) {
            this._mode = this._mode === 'skill' ? 'move' : 'skill';
            this.audio.playUiClick();
            return;
        }

        const tile = this._screenToTile(p.x, p.y);
        if (!tile) return;

        const clickedUnit = this._unitAt(tile.r, tile.c);
        if (clickedUnit && clickedUnit.team === 'player') {
            this._selectedId = clickedUnit.id;
            this._mode = clickedUnit.acted ? 'move' : 'skill';
            this.audio.playUiClick();
            return;
        }

        const sel = this._units.find((u) => u.id === this._selectedId && u.hp > 0);
        if (!sel) return;

        // Try firing signature push/pull skill first if target is valid
        if (this._mode === 'skill' && !sel.acted && this._trySkill(sel, tile.r, tile.c)) {
            this._checkVictory();
            return;
        }

        // Otherwise allow moving up to 2 tiles onto empty non-lava tiles
        const manhattan = Math.abs(tile.r - sel.r) + Math.abs(tile.c - sel.c);
        if (!sel.moved && !clickedUnit && !this._isLava(tile.r, tile.c) && manhattan >= 1 && manhattan <= 2) {
            sel.r = tile.r;
            sel.c = tile.c;
            sel.moved = true;
            this.audio.playPickup(1);
            return;
        }

        // If clicked an adjacent enemy/barrel while in move mode, auto-cast skill!
        if (!sel.acted && this._trySkill(sel, tile.r, tile.c)) {
            this._checkVictory();
        }
    }

    private _trySkill(mech: Unit, tr: number, tc: number): boolean {
        const dr = tr - mech.r;
        const dc = tc - mech.c;
        const dist = Math.abs(dr) + Math.abs(dc);
        const sPos = this._tileToScreen(mech.r, mech.c);
        const tPos = this._tileToScreen(tr, tc);

        if (mech.mechKind === 'blue') {
            // POWER FIST: Adjacent orthogonal punch -> 2 dmg + push 2 tiles!
            if (dist !== 1) return false;
            const target = this._unitAt(tr, tc);
            if (!target) return false;
            mech.acted = true;
            this._beams.push({ x1: sPos.x, y1: sPos.y - 24, x2: tPos.x, y2: tPos.y - 24, color: '#38BDF8', life: 0.35 });
            this._shake = 10;
            this.audio.playBossBreak();
            VfxDraw.spawnBurst(this._particles, tPos.x, tPos.y - 20, 18, '#38BDF8', 240, 6, 120);
            this._damageUnit(target, 2);
            this._pushUnit(target, dr, dc, 2);
            return true;
        }

        if (mech.mechKind === 'gold') {
            // ROCKET BARRAGE: Range 2..4 -> 2 dmg + pushes all 4 orthogonal neighbors outward!
            if (dist < 2 || dist > 4) return false;
            mech.acted = true;
            this._beams.push({ x1: sPos.x, y1: sPos.y - 34, x2: tPos.x, y2: tPos.y - 18, color: '#FB923C', life: 0.4 });
            this._shake = 11;
            this.audio.playShatter(4, true);
            VfxDraw.spawnBurst(this._particles, tPos.x, tPos.y - 16, 24, '#FB923C', 280, 7, 150);
            const center = this._unitAt(tr, tc);
            if (center) this._damageUnit(center, 2);
            const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (const [nr, nc] of dirs) {
                const nb = this._unitAt(tr + nr, tc + nc);
                if (nb) this._pushUnit(nb, nr, nc, 1);
            }
            return true;
        }

        if (mech.mechKind === 'teal') {
            // GRAPPLE HOOK: Straight line along row or col -> pulls target toward mech!
            if ((dr !== 0 && dc !== 0) || dist < 1) return false;
            const target = this._unitAt(tr, tc);
            if (!target) return false;
            mech.acted = true;
            const stepR = Math.sign(dr);
            const stepC = Math.sign(dc);
            this._beams.push({ x1: sPos.x, y1: sPos.y - 22, x2: tPos.x, y2: tPos.y - 22, color: '#2DD4BF', life: 0.38 });
            this.audio.playBurst();
            this._damageUnit(target, 1);
            this._pushUnit(target, -stepR, -stepC, Math.max(1, dist - 1));
            return true;
        }
        return false;
    }

    private _pushUnit(u: Unit, dr: number, dc: number, steps: number): void {
        if (u.hp <= 0) return;
        for (let s = 0; s < steps; s++) {
            const nr = u.r + dr;
            const nc = u.c + dc;
            if (!this._inBounds(nr, nc)) {
                // Knocked off the floating island into lava/ice abyss = INSTANT KILL!
                const pos = this._tileToScreen(u.r, u.c);
                u.hp = 0;
                this._kills++;
                this.audio.playWeakPointBreak();
                VfxDraw.spawnBurst(this._particles, pos.x, pos.y, 26, '#38BDF8', 260, 7, 150);
                this._floats.push({ x: pos.x, y: pos.y - 45, vy: -60, text: '坠落秒杀!', color: '#38BDF8', size: 26, life: 1.1, maxLife: 1.1 });
                return;
            }
            const blocker = this._unitAt(nr, nc);
            if (blocker) {
                // SLAM COLLISION! Both take bump damage; hitting a barrel triggers chain explosion!
                const bPos = this._tileToScreen(nr, nc);
                this._shake = 12;
                this._floats.push({ x: bPos.x, y: bPos.y - 50, vy: -55, text: '撞击 +2!', color: '#FDE047', size: 24, life: 1.0, maxLife: 1.0 });
                this._damageUnit(u, 2);
                this._damageUnit(blocker, 2);
                return;
            }
            u.r = nr;
            u.c = nc;
            if (this._isLava(nr, nc)) {
                const lPos = this._tileToScreen(nr, nc);
                u.hp = 0;
                this._kills++;
                this.audio.playBossBreak();
                VfxDraw.spawnBurst(this._particles, lPos.x, lPos.y, 28, '#F97316', 280, 8, 120);
                this._floats.push({ x: lPos.x, y: lPos.y - 45, vy: -60, text: '熔岩秒杀!', color: '#FB923C', size: 28, life: 1.2, maxLife: 1.2 });
                return;
            }
        }
    }

    private _damageUnit(u: Unit, dmg: number): void {
        if (u.hp <= 0) return;
        u.hp = Math.max(0, u.hp - dmg);
        u.hitFlash = 1;
        const pos = this._tileToScreen(u.r, u.c);
        this._floats.push({ x: pos.x, y: pos.y - 46, vy: -52, text: `-${dmg}`, color: '#FDE047', size: 24, life: 0.85, maxLife: 0.85 });

        if (u.hp <= 0) {
            if (u.team === 'enemy') this._kills++;
            if (u.team === 'barrel') {
                // CHAIN BARREL EXPLOSION! Damages & pushes all 4 surrounding tiles!
                this._shake = 16;
                this.audio.playBossBreak();
                VfxDraw.spawnBurst(this._particles, pos.x, pos.y - 12, 36, '#FB923C', 340, 9, 140);
                this._floats.push({ x: pos.x, y: pos.y - 64, vy: -65, text: '💥 连锁引爆!', color: '#FB923C', size: 30, life: 1.2, maxLife: 1.2 });
                const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                for (const [dr, dc] of dirs) {
                    const nb = this._unitAt(u.r + dr, u.c + dc);
                    if (nb) {
                        this._damageUnit(nb, 3);
                        this._pushUnit(nb, dr, dc, 1);
                    }
                }
            }
        }
    }

    private _endPlayerTurn(): void {
        this._turn++;
        // Resolve living bugs' telegraphed attacks
        for (const bug of this._units) {
            if (bug.team !== 'enemy' || bug.hp <= 0) continue;
            const tr = bug.r + bug.intentDr;
            const tc = bug.c + bug.intentDc;
            const victim = this._unitAt(tr, tc);
            if (victim) {
                this._damageUnit(victim, 1);
            } else if (this._inBounds(tr, tc) && !this._isLava(tr, tc)) {
                bug.r = tr;
                bug.c = tc;
            }
        }
        // Reset mech actions
        for (const u of this._units) {
            if (u.team === 'player' && u.hp > 0) {
                u.moved = false;
                u.acted = false;
            }
        }
        this.audio.playUiClick();
        this._checkVictory();
    }

    private _checkVictory(): void {
        const aliveBugs = this._units.filter((u) => u.team === 'enemy' && u.hp > 0);
        if (aliveBugs.length === 0) {
            this.audio.playWaveClear();
            this._floats.push({ x: 640, y: 220, vy: -35, text: `第 ${this._stage} 关全歼！进入下一关`, color: '#38BDF8', size: 32, life: 1.8, maxLife: 1.8 });
            this._setupStage(this._stage + 1);
        }
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._viewport.setShake(0, 0);
        }

        for (const u of this._units) {
            const target = this._tileToScreen(u.r, u.c);
            u.drawX += (target.x - u.drawX) * Math.min(1, dt * 14);
            u.drawY += (target.y - u.drawY) * Math.min(1, dt * 14);
            if (u.hitFlash > 0) u.hitFlash -= dt * 4;
        }
        for (let i = this._beams.length - 1; i >= 0; i--) {
            this._beams[i].life -= dt;
            if (this._beams[i].life <= 0) this._beams.splice(i, 1);
        }

        this._render(dt);
    }

    private _drawTileDiamond(g: Laya.Graphics, r: number, c: number, fill: string, stroke: string, alpha = 0.35): void {
        const p = this._tileToScreen(r, c);
        const pts = [
            p.x, p.y - ISO_DY + 4,
            p.x + ISO_DX - 4, p.y,
            p.x, p.y + ISO_DY - 4,
            p.x - ISO_DX + 4, p.y,
        ];
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPoly(0, 0, pts, fill, stroke, 2.5);
        });
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        const sel = this._units.find((u) => u.id === this._selectedId && u.hp > 0);

        // 1. Highlight valid Move or Skill tiles for selected Mech
        if (sel) {
            this._drawTileDiamond(g, sel.r, sel.c, '#38BDF8', '#E0F2FE', 0.35);
            for (let r = 0; r < GRID_N; r++) {
                for (let c = 0; c < GRID_N; c++) {
                    const dist = Math.abs(r - sel.r) + Math.abs(c - sel.c);
                    if (this._mode === 'skill' && !sel.acted) {
                        const validSkill =
                            (sel.mechKind === 'blue' && dist === 1) ||
                            (sel.mechKind === 'gold' && dist >= 2 && dist <= 4) ||
                            (sel.mechKind === 'teal' && dist >= 1 && (r === sel.r || c === sel.c));
                        if (validSkill) {
                            this._drawTileDiamond(g, r, c, '#38BDF8', '#67E8F9', 0.16);
                        }
                    } else if (!sel.moved && dist >= 1 && dist <= 2 && !this._unitAt(r, c) && !this._isLava(r, c)) {
                        this._drawTileDiamond(g, r, c, '#4ADE80', '#BBF7D0', 0.24);
                    }
                }
            }
        }

        // 2. Red Enemy Telegraph Arrows (EXACT signature visual of 04_小棋盘推拉战棋.jpg!)
        for (const bug of this._units) {
            if (bug.team !== 'enemy' || bug.hp <= 0) continue;
            const tr = bug.r + bug.intentDr * 2;
            const tc = bug.c + bug.intentDc * 2;
            const p1 = this._tileToScreen(bug.r, bug.c);
            const p2 = this._tileToScreen(Math.max(0, Math.min(GRID_N - 1, tr)), Math.max(0, Math.min(GRID_N - 1, tc)));
            VfxDraw.drawArrow(g, p1.x, p1.y, p2.x, p2.y, '#EF4444', 7, 20, '#450A0A');
        }

        // 3. Cyan Live Push Preview Arrow when hovering a valid skill target!
        if (sel && !sel.acted && this._hoverTile) {
            const { r, c } = this._hoverTile;
            const dr = r - sel.r;
            const dc = c - sel.c;
            const dist = Math.abs(dr) + Math.abs(dc);
            const valid =
                (sel.mechKind === 'blue' && dist === 1) ||
                (sel.mechKind === 'gold' && dist >= 2 && dist <= 4) ||
                (sel.mechKind === 'teal' && dist >= 1 && (dr === 0 || dc === 0));
            if (valid) {
                this._drawTileDiamond(vfx, r, c, '#38BDF8', '#FFFFFF', 0.35);
                const p1 = this._tileToScreen(sel.r, sel.c);
                const p2 = this._tileToScreen(r, c);
                VfxDraw.drawArrow(vfx, p1.x, p1.y - 18, p2.x, p2.y - 12, '#38BDF8', 14, 28, '#E0F2FE');
            }
        }

        // 4. Y-Sorted Isometric Entities (Mechs, Bugs, Red Barrels)
        const alive = this._units.filter((u) => u.hp > 0).sort((a, b) => a.r + a.c - (b.r + b.c));
        for (const u of alive) {
            const key =
                u.team === 'barrel'
                    ? 'barrel'
                    : u.team === 'enemy'
                    ? 'bug'
                    : u.mechKind === 'blue'
                    ? 'mech_blue'
                    : u.mechKind === 'gold'
                    ? 'mech_gold'
                    : 'mech_teal';
            const bob = u.team === 'barrel' ? 0 : Math.sin(this._time * 4 + u.r * 2) * 2.5;
            const size = u.team === 'barrel' ? 88 : u.team === 'enemy' ? 112 : 124;
            VfxDraw.drawSpriteFit(
                g,
                this._atlas,
                key,
                u.drawX,
                u.drawY - 26 + bob,
                size,
                size,
                0,
                u.acted ? 0.72 : 1,
                false,
                u.hitFlash > 0.2 ? '#FFFFFF' : null
            );
            if (u.team !== 'barrel') {
                VfxDraw.drawHpBar(g, u.drawX, u.drawY - 76, 56, 8, u.hp / u.maxHp, u.team === 'player' ? '#38D44C' : '#EF4444');
            }
        }

        // 5. Active Attack Beams / Kinetic Punches
        for (const bm of this._beams) {
            VfxDraw.withAlpha(vfx, Math.min(1, bm.life * 3), () => {
                VfxDraw.drawArrow(vfx, bm.x1, bm.y1, bm.x2, bm.y2, bm.color, 18, 34, '#FFFFFF');
            });
        }

        // 6. Bottom Center Skill Dock (3 exact skill icons matching 04_小棋盘推拉战棋.jpg!)
        const dockSkills: Array<{ id: string; key: string; x: number; label: string }> = [
            { id: 'mech_blue', key: 'skill_fist', x: 532, label: '1 推拳' },
            { id: 'mech_gold', key: 'skill_missile', x: 640, label: '2 震荡弹' },
            { id: 'mech_teal', key: 'skill_hook', x: 748, label: '3 钩爪拉' },
        ];
        for (const ds of dockSkills) {
            const active = this._selectedId === ds.id;
            if (active) {
                VfxDraw.drawGlowCircle(vfx, ds.x, 656, 54, '#38BDF8', 0.45);
            }
            VfxDraw.drawSpriteFit(vfx, this._atlas, ds.key, ds.x, 656, active ? 92 : 82, active ? 92 : 82);
        }

        // Compact Corner Controls
        VfxDraw.drawButton(vfx, 32, 640, 175, 50, this._mode === 'skill' ? '⚡ 技能模式' : '👣 移动模式', this._mode === 'skill' ? '#0284C7' : '#15803D', '#E0F2FE', '#FFFFFF', 17);
        VfxDraw.drawButton(vfx, 1040, 640, 210, 50, '⏭ 结束回合 (Space)', '#B45309', '#FDE047', '#FFFFFF', 17);
        VfxDraw.drawText(vfx, `STAGE ${this._stage} · TURN ${this._turn} · 击杀 ${this._kills}`, 640, 14, '900 20px system-ui', '#E2E8F0', '#0A0D14', 4, 'center');

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
