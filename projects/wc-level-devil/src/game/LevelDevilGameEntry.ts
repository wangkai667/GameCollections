import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

interface TrapDef {
    kind: 'collapse_floor' | 'pop_spikes' | 'fall_ceiling';
    x: number;
    w: number;
    triggerX: number;
    triggered: boolean;
    anim: number; // 0..1
}

interface StageDef {
    name: string;
    doorFlees: boolean;
    traps: Array<{ kind: TrapDef['kind']; x: number; w: number; triggerX: number }>;
}

const STAGES: StageDef[] = [
    {
        name: 'STAGE 1 · 信任地板',
        doorFlees: false,
        traps: [{ kind: 'collapse_floor', x: 350, w: 120, triggerX: 310 }],
    },
    {
        name: 'STAGE 2 · 背后暗刺',
        doorFlees: false,
        traps: [
            { kind: 'pop_spikes', x: 210, w: 90, triggerX: 255 },
            { kind: 'collapse_floor', x: 420, w: 110, triggerX: 380 },
        ],
    },
    {
        name: 'STAGE 3 · 门长腿跑了!',
        doorFlees: true,
        traps: [{ kind: 'collapse_floor', x: 280, w: 110, triggerX: 250 }],
    },
    {
        name: 'STAGE 4 · 天花板塌方',
        doorFlees: false,
        traps: [
            { kind: 'fall_ceiling', x: 230, w: 96, triggerX: 195 },
            { kind: 'fall_ceiling', x: 430, w: 96, triggerX: 395 },
            { kind: 'pop_spikes', x: 325, w: 80, triggerX: 295 },
        ],
    },
    {
        name: 'STAGE 5 · 终极整蛊地狱',
        doorFlees: true,
        traps: [
            { kind: 'pop_spikes', x: 160, w: 95, triggerX: 145 },
            { kind: 'collapse_floor', x: 315, w: 125, triggerX: 275 },
            { kind: 'fall_ceiling', x: 455, w: 95, triggerX: 415 },
        ],
    },
];

const FLOOR_Y = 856;
const CEIL_Y = 335;

export class LevelDevilGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;

    private _stageIdx = 0;
    private _deaths = 0;
    private _traps: TrapDef[] = [];
    private _px = 92;
    private _py = FLOOR_Y - 38;
    private _vx = 0;
    private _vy = 0;
    private _grounded = true;
    private _deadTimer = 0;
    private _winTimer = 0;
    private _xrayTimer = 0;
    private _doorX = 615;
    private _doorFled = false;

    private _keys = new Set<string>();
    private _btnLeft = false;
    private _btnRight = false;
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('neon');
        this._vp = new VerticalViewport(this.root, '#170A06');
        this._layer = new Laya.Sprite();
        this._vp.content.addChild(this._layer);

        this._loadStage(0);
        this._bindInput();
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    private _loadStage(idx: number): void {
        this._stageIdx = idx % STAGES.length;
        const st = STAGES[this._stageIdx];
        this._traps = st.traps.map((t) => ({ ...t, triggered: false, anim: 0 }));
        this._px = 86;
        this._py = FLOOR_Y - 38;
        this._vx = 0;
        this._vy = 0;
        this._grounded = true;
        this._deadTimer = 0;
        this._winTimer = 0;
        this._doorX = 615;
        this._doorFled = false;
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
        }
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        const k = e.key.toLowerCase();
        this._keys.add(k);
        if (k === 'w' || k === 'arrowup' || e.key === ' ') this._jump();
        else if (k === 'r') this._loadStage(this._stageIdx);
    };

    private readonly _onKeyUp = (e: KeyboardEvent): void => {
        this._keys.delete(e.key.toLowerCase());
    };

    private _onPointerDown(): void {
        this.audio.unlock();
        const p = this._vp.getPointerVirtual();

        // Top-right glowing yellow X-Ray Traps lightbulb button!
        if (Math.hypot(p.x - 634, p.y - 78) < 58) {
            this._xrayTimer = 5.0;
            this.audio.playUpgrade(2);
            this._floats.push({ x: 360, y: 265, vy: -35, text: '💡 透视开启 5 秒！全部暗坑现形', color: '#FDE047', size: 22, life: 1.4, maxLife: 1.4 });
            return;
        }

        // Bottom oversized touch controls (Left / Right / Jump) matching S3 concept!
        if (VfxDraw.hitRect(p.x, p.y, 32, 1085, 148, 148)) {
            this._btnLeft = true;
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 198, 1085, 148, 148)) {
            this._btnRight = true;
            return;
        }
        if (Math.hypot(p.x - 606, p.y - 1158) < 82) {
            this._jump();
            return;
        }
    }

    private _onPointerUp(): void {
        this._btnLeft = false;
        this._btnRight = false;
    }

    private _jump(): void {
        if (this._deadTimer > 0 || this._winTimer > 0) return;
        if (this._grounded) {
            this._vy = -660;
            this._grounded = false;
            this.audio.playHit(4, false);
            VfxDraw.spawnBurst(this._particles, this._px, FLOOR_Y, 6, '#FDE047', 120, 4, 240);
        }
    }

    private _killPlayer(reason: string): void {
        if (this._deadTimer > 0) return;
        this._deaths++;
        this._deadTimer = 0.42; // Super fast 0.4s Level Devil respawn!
        this._shake = 12;
        this.audio.playDamageTaken();
        VfxDraw.spawnBurst(this._particles, this._px, this._py, 22, '#EF4444', 280, 7, 260);
        this._floats.push({ x: this._px, y: this._py - 50, vy: -60, text: reason, color: '#FCA5A5', size: 24, life: 0.9, maxLife: 0.9 });
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._xrayTimer > 0) this._xrayTimer = Math.max(0, this._xrayTimer - dt);
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._vp.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._vp.setShake(0, 0);
        }

        if (this._deadTimer > 0) {
            this._deadTimer -= dt;
            if (this._deadTimer <= 0) this._loadStage(this._stageIdx);
            this._render(dt);
            return;
        }
        if (this._winTimer > 0) {
            this._winTimer -= dt;
            if (this._winTimer <= 0) this._loadStage(this._stageIdx + 1);
            this._render(dt);
            return;
        }

        // Player movement
        let move = 0;
        if (this._keys.has('a') || this._keys.has('arrowleft') || this._btnLeft) move -= 1;
        if (this._keys.has('d') || this._keys.has('arrowright') || this._btnRight) move += 1;
        this._vx = move * 295;
        this._vy += 1750 * dt;
        this._px = Math.max(36, Math.min(684, this._px + this._vx * dt));
        this._py += this._vy * dt;

        // Trigger sneaky troll traps!
        for (const t of this._traps) {
            if (!t.triggered && this._px >= t.triggerX) {
                t.triggered = true;
                this.audio.playBurst();
                this._shake = 5;
            }
            if (t.triggered) t.anim = Math.min(1, t.anim + dt * 6.5);
        }

        // Check floor support (unless standing over collapsed floor gap!)
        let overHole = false;
        for (const t of this._traps) {
            if (t.kind === 'collapse_floor' && t.triggered && this._px > t.x + 10 && this._px < t.x + t.w - 10) {
                overHole = true;
            }
        }
        if (!overHole && this._py >= FLOOR_Y - 38 && this._vy >= 0 && this._py < FLOOR_Y + 20) {
            this._py = FLOOR_Y - 38;
            this._vy = 0;
            this._grounded = true;
        } else {
            this._grounded = false;
        }

        // Check pitfall death
        if (this._py > FLOOR_Y + 130) {
            this._killPlayer('地板塌啦! 😂');
        }

        // Check spike & falling ceiling collision
        for (const t of this._traps) {
            if (t.kind === 'pop_spikes' && t.triggered && t.anim > 0.35) {
                if (this._px + 18 > t.x && this._px - 18 < t.x + t.w && this._py + 34 > FLOOR_Y - 52 * t.anim) {
                    this._killPlayer('暗刺偷袭! 💀');
                }
            } else if (t.kind === 'fall_ceiling' && t.triggered) {
                const blockY = CEIL_Y + (FLOOR_Y - CEIL_Y - 82) * t.anim;
                if (this._px + 18 > t.x && this._px - 18 < t.x + t.w && this._py - 32 < blockY + 76 && this._py + 32 > blockY) {
                    this._killPlayer('头顶塌方! 💥');
                }
            }
        }

        // Hilarious fleeing golden exit door gag (Stage 3 & 5!)
        const st = STAGES[this._stageIdx];
        if (st.doorFlees && !this._doorFled && this._px > 475) {
            this._doorFled = true;
            this.audio.playComboMilestone(15);
            this._floats.push({ x: this._doorX, y: FLOOR_Y - 120, vy: -45, text: '🚪 门长腿跑了! 快追!', color: '#FDE047', size: 22, life: 1.3, maxLife: 1.3 });
        }
        if (this._doorFled && this._doorX > 110) {
            this._doorX = Math.max(110, this._doorX - 420 * dt);
        }

        // Reached golden exit door -> WIN!
        if (Math.hypot(this._px - this._doorX, this._py - (FLOOR_Y - 46)) < 54) {
            this._winTimer = 1.0;
            this.audio.playWaveClear();
            VfxDraw.spawnBurst(this._particles, this._doorX, FLOOR_Y - 50, 28, '#FDE047', 260, 7, 120);
            this._floats.push({ x: 360, y: 480, vy: -40, text: `🎉 通过第 ${this._stageIdx + 1} 关!`, color: '#FEF08A', size: 32, life: 1.1, maxLife: 1.1 });
        }

        this._render(dt);
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Deep espresso cavern + warm amber-terracotta stage frame matching S3_反套路整蛊跳台_LevelDevil.jpg!
        g.drawRect(0, 0, 720, 1280, '#26120B');
        g.drawRect(0, CEIL_Y, 720, FLOOR_Y - CEIL_Y, '#C45B26');
        g.drawRect(44, CEIL_Y + 18, 632, FLOOR_Y - CEIL_Y - 18, '#DF7F36');

        // 2. Top HUD: Skull death counter + Stage pill + Glowing X-Ray Lightbulb!
        VfxDraw.drawButton(g, 32, 36, 162, 66, `💀 ${this._deaths}`, '#1A0D08', '#4A2618', '#F8FAFC', 28);
        VfxDraw.drawButton(g, 240, 36, 224, 66, `STAGE ${this._stageIdx + 1}`, '#1A0D08', '#4A2618', '#FEF3C7', 26);
        VfxDraw.drawGlowCircle(g, 634, 72, 54, '#FACC15', 0.45);
        g.drawCircle(634, 72, 42, '#FACC15', '#FEF08A', 4);
        VfxDraw.drawText(g, '💡', 634, 52, '900 38px system-ui', '#FFFFFF', '#78350F', 2, 'center');
        VfxDraw.drawText(g, 'X-Ray Traps', 634, 122, '800 16px system-ui', '#FEF3C7', '#1A0D08', 3, 'center');
        VfxDraw.drawText(g, STAGES[this._stageIdx].name, 360, 210, '900 24px system-ui', '#FDE68A', '#1A0D08', 4, 'center');

        // 3. Floor line + Collapsing brick holes + Crimson popping spikes + Falling ceiling traps
        g.drawLine(0, FLOOR_Y, 720, FLOOR_Y, '#FF9E57', 4);
        for (const t of this._traps) {
            if (t.kind === 'collapse_floor') {
                if (t.triggered) {
                    g.drawRect(t.x, FLOOR_Y - 2, t.w, 160, '#C45B26');
                    // Falling brick chunks
                    for (let b = 0; b < 4; b++) {
                        const by = FLOOR_Y + 20 + b * 28 + t.anim * 90;
                        g.drawRect(t.x + 12 + (b % 2) * 46, by, 44, 18, '#26120B');
                    }
                } else if (this._xrayTimer > 0) {
                    g.drawRect(t.x, FLOOR_Y, t.w, 24, undefined, '#FDE047', 4);
                }
            } else if (t.kind === 'pop_spikes') {
                if (t.triggered) {
                    const sh = 58 * t.anim;
                    const count = 4;
                    const sw = t.w / count;
                    for (let s = 0; s < count; s++) {
                        const sx = t.x + s * sw;
                        g.drawPoly(0, 0, [sx, FLOOR_Y, sx + sw * 0.5, FLOOR_Y - sh, sx + sw, FLOOR_Y], '#26120B', '#EF4444', 3.5);
                    }
                } else if (this._xrayTimer > 0) {
                    g.drawRect(t.x, FLOOR_Y - 48, t.w, 48, undefined, '#EF4444', 3.5);
                }
            } else if (t.kind === 'fall_ceiling') {
                if (t.triggered) {
                    const by = CEIL_Y + (FLOOR_Y - CEIL_Y - 82) * t.anim;
                    g.drawRect(t.x, by, t.w, 76, '#26120B', '#FDE047', 3);
                } else if (this._xrayTimer > 0) {
                    g.drawRect(t.x, CEIL_Y - 4, t.w, 54, undefined, '#FDE047', 3.5);
                }
            }
        }

        // 4. Glowing Golden Exit Door (with sprinting stickman legs when fleeing!)
        VfxDraw.drawGlowCircle(g, this._doorX, FLOOR_Y - 52, 68, '#FACC15', 0.45);
        g.drawRect(this._doorX - 36, FLOOR_Y - 94, 72, 92, '#F59E0B', '#78350F', 4);
        g.drawRect(this._doorX - 26, FLOOR_Y - 82, 52, 72, '#FDE047', '#B45309', 2);
        g.drawCircle(this._doorX, FLOOR_Y - 48, 8, '#26120B');
        g.drawRect(this._doorX - 4, FLOOR_Y - 46, 8, 18, '#26120B');
        if (this._doorFled) {
            const leg = Math.sin(this._time * 24) * 14;
            g.drawLine(this._doorX - 14, FLOOR_Y - 2, this._doorX - 22 + leg, FLOOR_Y + 12, '#1A0D08', 6);
            g.drawLine(this._doorX + 14, FLOOR_Y - 2, this._doorX + 22 - leg, FLOOR_Y + 12, '#1A0D08', 6);
        }

        // 5. Shocked Dark-Cube Stickman Runner!
        if (this._deadTimer <= 0) {
            const run = Math.abs(this._vx) > 10 ? Math.sin(this._time * 20) * 14 : 0;
            // Stickman legs & arms
            g.drawLine(this._px - 8, this._py + 12, this._px - 14 - run, this._py + 36, '#1C0D08', 6);
            g.drawLine(this._px + 8, this._py + 12, this._px + 14 + run, this._py + 36, '#1C0D08', 6);
            g.drawLine(this._px - 18, this._py - 4, this._px - 34, this._py - 14, '#1C0D08', 5);
            g.drawLine(this._px + 18, this._py - 4, this._px + 34, this._py - 14, '#1C0D08', 5);
            // Cube head + wide shocked cartoon eyes!
            g.drawRect(this._px - 24, this._py - 34, 48, 44, '#3E1F14', '#140804', 4);
            g.drawCircle(this._px - 8, this._py - 16, 10, '#FFFFFF', '#140804', 2);
            g.drawCircle(this._px + 10, this._py - 16, 10, '#FFFFFF', '#140804', 2);
            g.drawCircle(this._px - 7, this._py - 16, 4, '#000000');
            g.drawCircle(this._px + 11, this._py - 16, 4, '#000000');
            g.drawCircle(this._px + 1, this._py + 1, 7, '#DC2626', '#140804', 2);
        }

        // 6. Bottom Oversized Thumb Controls (Left / Right / Jump) matching S3 concept!
        VfxDraw.drawButton(g, 32, 1085, 148, 148, '⬅', this._btnLeft ? '#57362A' : '#3A231B', '#7A5446', '#D6C3BA', 56);
        VfxDraw.drawButton(g, 198, 1085, 148, 148, '➡', this._btnRight ? '#57362A' : '#3A231B', '#7A5446', '#D6C3BA', 56);
        g.drawCircle(606, 1158, 76, '#3A231B', '#7A5446', 4);
        VfxDraw.drawText(g, '⬆', 606, 1126, '900 56px system-ui', '#D6C3BA', '#1A0D08', 3, 'center');

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
        }
        this._vp.dispose();
    }
}
