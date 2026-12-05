import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';

interface SurfaceBox {
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'toaster' | 'shelf' | 'jelly';
    moveAmp?: number;
    moveSpeed?: number;
    baseX?: number;
}

interface SawHazard {
    cx: number;
    cy: number;
    r: number;
    orbitAmp: number;
    orbitSpeed: number;
    vertical: boolean;
}

interface FlameHazard {
    x: number;
    y: number;
    w: number;
}

interface KitchenStage {
    name: string;
    startX: number;
    startY: number;
    forkX: number;
    forkY: number;
    surfaces: SurfaceBox[];
    saws: SawHazard[];
    flames: FlameHazard[];
    coins: Array<{ x: number; y: number; taken: boolean }>;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

export class SausageFlipGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private _atlas = new TextureAtlasManager();

    private _stageIdx = 0;
    private _stage!: KitchenStage;
    private _coins = 0;
    private _flips = 0;
    private _superAim = false;

    // Sausage physics
    private _sx = 155;
    private _sy = 900;
    private _vx = 0;
    private _vy = 0;
    private _angle = -0.3;
    private _angVel = 0;
    private _stuck = true;
    private _safeX = 155;
    private _safeY = 900;
    private _squash = 1;
    private _wonTimer = 0;
    private _deadTimer = 0;

    // Slingshot drag
    private _dragging = false;
    private _dragStartX = 0;
    private _dragStartY = 0;
    private _dragCurX = 0;
    private _dragCurY = 0;

    // Juice
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new VerticalViewport(this.root, '#1F130B');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        void this._atlas.preload({ backdrop: 'assets/textures/backdrop.jpg' });

        this._loadStage(0);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        this._atlas.clear();
        this._vp.dispose();
    }

    private _buildStages(): KitchenStage[] {
        return [
            {
                name: '阳光吐司机首秀',
                startX: 165,
                startY: 940,
                forkX: 575,
                forkY: 325,
                surfaces: [
                    { x: 95, y: 970, w: 150, h: 120, kind: 'toaster' },
                    { x: 355, y: 780, w: 170, h: 34, kind: 'jelly' },
                    { x: 115, y: 545, w: 190, h: 30, kind: 'shelf' },
                ],
                saws: [],
                flames: [],
                coins: [
                    { x: 300, y: 740, taken: false },
                    { x: 440, y: 590, taken: false },
                    { x: 485, y: 425, taken: false },
                ],
            },
            {
                name: '披萨切刀惊魂',
                startX: 150,
                startY: 945,
                forkX: 565,
                forkY: 295,
                surfaces: [
                    { x: 80, y: 975, w: 145, h: 115, kind: 'toaster' },
                    { x: 465, y: 810, w: 170, h: 34, kind: 'jelly' },
                    { x: 105, y: 585, w: 185, h: 30, kind: 'shelf' },
                    { x: 390, y: 495, w: 140, h: 30, kind: 'jelly' },
                ],
                saws: [{ cx: 360, cy: 650, r: 44, orbitAmp: 120, orbitSpeed: 2.1, vertical: false }],
                flames: [],
                coins: [
                    { x: 345, y: 820, taken: false },
                    { x: 205, y: 515, taken: false },
                    { x: 465, y: 380, taken: false },
                ],
            },
            {
                name: '煎锅烈焰弹跳',
                startX: 150,
                startY: 940,
                forkX: 585,
                forkY: 300,
                surfaces: [
                    { x: 80, y: 970, w: 145, h: 115, kind: 'toaster' },
                    { x: 255, y: 765, w: 155, h: 34, kind: 'jelly' },
                    { x: 500, y: 635, w: 155, h: 34, kind: 'jelly' },
                    { x: 135, y: 430, w: 175, h: 30, kind: 'shelf' },
                ],
                saws: [{ cx: 365, cy: 485, r: 42, orbitAmp: 95, orbitSpeed: 2.5, vertical: true }],
                flames: [{ x: 280, y: 1030, w: 260 }],
                coins: [
                    { x: 330, y: 675, taken: false },
                    { x: 575, y: 535, taken: false },
                    { x: 360, y: 340, taken: false },
                ],
            },
            {
                name: '滑轨木架飞跃',
                startX: 165,
                startY: 940,
                forkX: 560,
                forkY: 285,
                surfaces: [
                    { x: 95, y: 970, w: 145, h: 115, kind: 'toaster' },
                    { x: 330, y: 775, w: 165, h: 32, kind: 'shelf', moveAmp: 120, moveSpeed: 1.7, baseX: 330 },
                    { x: 115, y: 540, w: 160, h: 34, kind: 'jelly' },
                    { x: 410, y: 525, w: 160, h: 32, kind: 'shelf', moveAmp: 85, moveSpeed: 2.2, baseX: 410 },
                ],
                saws: [{ cx: 330, cy: 380, r: 40, orbitAmp: 110, orbitSpeed: 2.6, vertical: false }],
                flames: [{ x: 290, y: 1030, w: 320 }],
                coins: [
                    { x: 400, y: 690, taken: false },
                    { x: 195, y: 465, taken: false },
                    { x: 450, y: 365, taken: false },
                ],
            },
            {
                name: '厨神金叉终极战',
                startX: 145,
                startY: 945,
                forkX: 575,
                forkY: 275,
                surfaces: [
                    { x: 75, y: 975, w: 140, h: 110, kind: 'toaster' },
                    { x: 470, y: 840, w: 160, h: 34, kind: 'jelly' },
                    { x: 140, y: 660, w: 150, h: 34, kind: 'jelly' },
                    { x: 350, y: 500, w: 160, h: 32, kind: 'shelf', moveAmp: 100, moveSpeed: 2.3, baseX: 350 },
                ],
                saws: [
                    { cx: 345, cy: 760, r: 40, orbitAmp: 95, orbitSpeed: 2.7, vertical: true },
                    { cx: 310, cy: 360, r: 42, orbitAmp: 125, orbitSpeed: 2.9, vertical: false },
                ],
                flames: [{ x: 245, y: 1030, w: 400 }],
                coins: [
                    { x: 545, y: 745, taken: false },
                    { x: 215, y: 575, taken: false },
                    { x: 430, y: 390, taken: false },
                ],
            },
        ];
    }

    private _loadStage(idx: number): void {
        const list = this._buildStages();
        this._stageIdx = ((idx % list.length) + list.length) % list.length;
        this._stage = list[this._stageIdx];
        this._sx = this._stage.startX;
        this._sy = this._stage.startY;
        this._safeX = this._sx;
        this._safeY = this._sy;
        this._vx = 0;
        this._vy = 0;
        this._angle = -0.35;
        this._angVel = 0;
        this._stuck = true;
        this._wonTimer = 0;
        this._deadTimer = 0;
        this._dragging = false;
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();

        // Bottom controls
        if (VfxDraw.hitRect(pt.x, pt.y, 34, 1170, 210, 76)) {
            this._loadStage(this._stageIdx);
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 260, 1170, 250, 76)) {
            if (!this._superAim) {
                void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                    if (ok) {
                        this._superAim = true;
                        this._floats.push({
                            x: W * 0.5,
                            y: 520,
                            vy: -55,
                            text: '🎯 超级弹道辅助已开启!',
                            color: '#FDE047',
                            size: 28,
                            life: 1.2,
                            maxLife: 1.2,
                        });
                    }
                });
            }
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 526, 1170, 160, 76)) {
            this._loadStage(this._stageIdx + 1);
            return;
        }

        if (!this._stuck || this._wonTimer > 0 || this._deadTimer > 0) return;
        this._dragging = true;
        this._dragStartX = pt.x;
        this._dragStartY = pt.y;
        this._dragCurX = pt.x;
        this._dragCurY = pt.y;
    }

    private _onMove(): void {
        if (!this._dragging) return;
        const pt = this._vp.getPointerVirtual();
        this._dragCurX = pt.x;
        this._dragCurY = pt.y;
    }

    private _onUp(): void {
        if (!this._dragging) return;
        this._dragging = false;
        const vel = this._computeLaunchVelocity();
        if (Math.hypot(vel.vx, vel.vy) < 120) return;

        this._stuck = false;
        this._vx = vel.vx;
        this._vy = vel.vy;
        this._angVel = (vel.vx >= 0 ? 1 : -1) * (6 + Math.min(8, Math.hypot(vel.vx, vel.vy) * 0.008));
        this._squash = 1.38;
        this._flips++;
        VfxDraw.spawnBurst(this._particles, this._sx, this._sy, 10, '#FDE68A', 150, 5, 180, true);
    }

    private _computeLaunchVelocity(): { vx: number; vy: number } {
        const dx = this._dragStartX - this._dragCurX;
        const dy = this._dragStartY - this._dragCurY;
        const dist = Math.hypot(dx, dy);
        const maxPull = 260;
        const scale = dist > maxPull ? maxPull / dist : 1;
        return {
            vx: dx * scale * 4.5,
            vy: dy * scale * 5.1,
        };
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.04);
        this._time += clamped;
        this._squash += (1 - this._squash) * Math.min(1, clamped * 12);

        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 28);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        // Update moving shelves
        for (const s of this._stage.surfaces) {
            if (s.moveAmp && s.moveSpeed && s.baseX !== undefined) {
                const prevX = s.x;
                s.x = s.baseX + Math.sin(this._time * s.moveSpeed) * s.moveAmp;
                if (this._stuck && Math.abs(this._sy - (s.y - 24)) < 16 && this._sx >= prevX - 10 && this._sx <= prevX + s.w + 10) {
                    this._sx += s.x - prevX;
                    this._safeX = this._sx;
                }
            }
        }

        if (this._wonTimer > 0) {
            this._wonTimer -= clamped;
            if (this._wonTimer <= 0) {
                this._loadStage(this._stageIdx + 1);
            }
        } else if (this._deadTimer > 0) {
            this._deadTimer -= clamped;
            if (this._deadTimer <= 0) {
                this._sx = this._safeX;
                this._sy = this._safeY;
                this._vx = 0;
                this._vy = 0;
                this._stuck = true;
            }
        } else if (!this._stuck) {
            this._stepSausage(clamped);
        }

        this._render(clamped);
    }

    private _stepSausage(dt: number): void {
        const prevY = this._sy;
        this._vy += 1280 * dt;
        this._sx += this._vx * dt;
        this._sy += this._vy * dt;
        this._angle += this._angVel * dt;

        // Wall rebounds
        if (this._sx < 36) {
            this._sx = 36;
            this._vx = Math.abs(this._vx) * 0.72;
            this._squash = 0.72;
        } else if (this._sx > W - 36) {
            this._sx = W - 36;
            this._vx = -Math.abs(this._vx) * 0.72;
            this._squash = 0.72;
        }
        if (this._sy < 120) {
            this._sy = 120;
            this._vy = Math.abs(this._vy) * 0.5;
        }

        // Coin collection
        for (const c of this._stage.coins) {
            if (!c.taken && Math.hypot(this._sx - c.x, this._sy - c.y) < 48) {
                c.taken = true;
                this._coins += 10;
                VfxDraw.spawnBurst(this._particles, c.x, c.y, 12, '#FACC15', 180, 6, 150, true);
                this._floats.push({ x: c.x, y: c.y - 18, vy: -60, text: '+10 🪙', color: '#FDE047', size: 24, life: 0.8, maxLife: 0.8 });
            }
        }

        // Check Golden Fork victory!
        if (Math.hypot(this._sx - this._stage.forkX, this._sy - this._stage.forkY) < 58) {
            this._sx = this._stage.forkX;
            this._sy = this._stage.forkY;
            this._vx = 0;
            this._vy = 0;
            this._stuck = true;
            this._wonTimer = 1.35;
            this._coins += 50;
            this._shake = 10;
            VfxDraw.spawnBurst(this._particles, this._sx, this._sy, 28, '#FACC15', 260, 8, 220, true);
            VfxDraw.spawnBurst(this._particles, this._sx, this._sy, 18, '#F472B6', 230, 7, 220, true);
            this._floats.push({
                x: W * 0.5,
                y: 420,
                vy: -50,
                text: '🍴 完美叉中! +50 🪙',
                color: '#FDE047',
                size: 38,
                life: 1.3,
                maxLife: 1.3,
            });
            return;
        }

        // Check Spinning Pizza Cutters
        for (const saw of this._stage.saws) {
            const ox = saw.vertical ? saw.cx : saw.cx + Math.sin(this._time * saw.orbitSpeed) * saw.orbitAmp;
            const oy = saw.vertical ? saw.cy + Math.sin(this._time * saw.orbitSpeed) * saw.orbitAmp : saw.cy;
            if (Math.hypot(this._sx - ox, this._sy - oy) < saw.r + 24) {
                this._triggerSizzle('🔪 被披萨刀切中!');
                return;
            }
        }

        // Check Flames or falling off bottom
        for (const f of this._stage.flames) {
            if (this._sx >= f.x && this._sx <= f.x + f.w && this._sy >= f.y - 36) {
                this._triggerSizzle('🔥 烤糊啦!');
                return;
            }
        }
        if (this._sy > 1150) {
            this._triggerSizzle('💨 掉出灶台!');
            return;
        }

        // Check surface landing / bounce
        for (const s of this._stage.surfaces) {
            const withinX = this._sx >= s.x - 16 && this._sx <= s.x + s.w + 16;
            const crossedTop = prevY <= s.y + 8 && this._sy >= s.y - 26 && this._vy > 0;
            if (withinX && crossedTop) {
                this._sy = s.y - 24;
                if (s.kind === 'jelly') {
                    // Super bouncy pink jelly pad!
                    this._vy = -Math.max(760, Math.abs(this._vy) * 1.12);
                    this._vx = this._vx * 0.92 + (this._stage.forkX > this._sx ? 90 : -90);
                    this._squash = 1.45;
                    this._shake = 7;
                    VfxDraw.spawnBurst(this._particles, this._sx, s.y, 16, '#F472B6', 210, 7, 220, true);
                    this._floats.push({ x: this._sx, y: s.y - 40, vy: -70, text: 'BOING!', color: '#F9A8D4', size: 28, life: 0.7, maxLife: 0.7 });
                } else {
                    // Stick cleanly to toaster or shelf!
                    this._vx = 0;
                    this._vy = 0;
                    this._angVel = 0;
                    this._angle = 0;
                    this._stuck = true;
                    this._safeX = this._sx;
                    this._safeY = this._sy;
                    this._squash = 0.74;
                    VfxDraw.spawnBurst(this._particles, this._sx, s.y, 8, '#FFFFFF', 110, 5, 180, false);
                }
                return;
            }
        }
    }

    private _triggerSizzle(msg: string): void {
        this._deadTimer = 0.65;
        this._shake = 14;
        VfxDraw.spawnBurst(this._particles, this._sx, this._sy, 22, '#FB923C', 240, 8, 260, true);
        this._floats.push({ x: this._sx, y: this._sy - 30, vy: -70, text: msg, color: '#FCA5A5', size: 30, life: 0.9, maxLife: 0.9 });
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Clean Pixar-style sunlit kitchen backdrop
        if (!this._atlas.drawSprite(g, 'backdrop', W * 0.5, H * 0.5, W, H)) {
            g.drawRect(0, 0, W, H, '#FEF3C7');
            g.drawRect(0, 960, W, 320, '#D97706');
        }

        // Subtle warm readability vignette at top & bottom
        VfxDraw.withAlpha(g, 0.28, () => {
            g.drawRect(0, 0, W, 128, '#1C1917');
            g.drawRect(0, 1145, W, 135, '#1C1917');
        });

        // 2. Surfaces (Toaster, Wooden Shelves, Bouncy Pink Jelly Pads)
        for (const s of this._stage.surfaces) {
            if (s.kind === 'toaster') {
                // Glossy chrome retro toaster!
                g.drawRect(s.x, s.y, s.w, s.h, '#94A3B8', '#1E293B', 4);
                g.drawRect(s.x + 12, s.y + 12, s.w - 24, s.h - 24, '#CBD5E1');
                g.drawRect(s.x + 22, s.y - 6, s.w - 44, 12, '#0F172A');
                g.drawCircle(s.x + s.w - 22, s.y + 44, 10, '#EF4444', '#7F1D1D', 2);
            } else if (s.kind === 'jelly') {
                // Glowing bouncy pink jelly pad
                VfxDraw.drawGlowCircle(g, s.x + s.w * 0.5, s.y + 12, s.w * 0.45, '#F472B6', 0.35);
                g.drawRect(s.x, s.y, s.w, s.h, '#EC4899', '#831843', 3.5);
                VfxDraw.withAlpha(g, 0.45, () => {
                    g.drawRect(s.x + 12, s.y + 5, s.w - 24, 9, '#FFFFFF');
                });
                VfxDraw.drawText(g, '果冻弹垫', s.x + s.w * 0.5, s.y + 7, '900 16px system-ui, sans-serif', '#FFFFFF', '#831843', 3, 'center');
            } else {
                // Warm wooden kitchen wall shelf
                g.drawRect(s.x, s.y, s.w, s.h, '#B45309', '#451A03', 3.5);
                g.drawRect(s.x + 6, s.y + 4, s.w - 12, 8, '#F59E0B');
            }
        }

        // 3. Sizzling Pan Flames
        for (const f of this._stage.flames) {
            g.drawRect(f.x - 10, f.y + 14, f.w + 20, 26, '#1E293B', '#090D16', 3);
            for (let fx = f.x + 14; fx < f.x + f.w; fx += 34) {
                const flick = Math.sin(this._time * 16 + fx) * 10;
                const poly = [fx - 14, f.y + 14, fx, f.y - 34 + flick, fx + 14, f.y + 14];
                g.drawPoly(0, 0, poly, '#F97316', '#DC2626', 2);
                const inner = [fx - 7, f.y + 14, fx, f.y - 16 + flick * 0.6, fx + 7, f.y + 14];
                g.drawPoly(0, 0, inner, '#FDE047');
            }
        }

        // 4. Spinning Pizza Cutter Sawblades
        for (const saw of this._stage.saws) {
            const ox = saw.vertical ? saw.cx : saw.cx + Math.sin(this._time * saw.orbitSpeed) * saw.orbitAmp;
            const oy = saw.vertical ? saw.cy + Math.sin(this._time * saw.orbitSpeed) * saw.orbitAmp : saw.cy;
            const spin = this._time * 9;
            // Rail guide
            VfxDraw.withAlpha(g, 0.35, () => {
                if (saw.vertical) {
                    g.drawLine(saw.cx, saw.cy - saw.orbitAmp, saw.cx, saw.cy + saw.orbitAmp, '#1E293B', 8);
                } else {
                    g.drawLine(saw.cx - saw.orbitAmp, saw.cy, saw.cx + saw.orbitAmp, saw.cy, '#1E293B', 8);
                }
            });
            // Metallic blade with teeth
            const teeth: number[] = [];
            for (let i = 0; i < 16; i++) {
                const a = spin + (i / 16) * Math.PI * 2;
                const r = i % 2 === 0 ? saw.r : saw.r * 0.78;
                teeth.push(ox + Math.cos(a) * r, oy + Math.sin(a) * r);
            }
            g.drawPoly(0, 0, teeth, '#E2E8F0', '#334155', 3);
            g.drawCircle(ox, oy, 14, '#EF4444', '#7F1D1D', 3);
        }

        // 5. Golden Fork Target with checkered ribbon!
        const fx = this._stage.forkX;
        const fy = this._stage.forkY;
        const bob = Math.sin(this._time * 4) * 5;
        VfxDraw.drawGlowCircle(g, fx, fy + bob, 66, '#FACC15', 0.55);
        // Handle & prongs
        g.drawRect(fx + 14, fy + bob - 8, 95, 16, '#F59E0B', '#78350F', 3);
        g.drawRect(fx - 26, fy + bob - 22, 42, 44, '#FACC15', '#78350F', 3);
        for (const ty of [-18, -6, 6, 18]) {
            g.drawLine(fx - 24, fy + bob + ty, fx - 54, fy + bob + ty, '#FDE047', 6);
        }
        // Checkered flag badge above fork
        g.drawRect(fx - 34, fy + bob - 64, 68, 28, '#FFFFFF', '#0F172A', 2.5);
        VfxDraw.drawText(g, '🏁 GOAL', fx, fy + bob - 59, '900 16px system-ui, sans-serif', '#DC2626', '#FFFFFF', 2, 'center');

        // 6. Floating Coins
        for (const c of this._stage.coins) {
            if (c.taken) continue;
            const cy = c.y + Math.sin(this._time * 5 + c.x) * 5;
            g.drawCircle(c.x, cy, 18, '#FACC15', '#B45309', 3);
            VfxDraw.drawText(g, '$', c.x, cy - 10, '900 18px system-ui, sans-serif', '#92400E', '#FEF08A', 2, 'center');
        }

        // 7. Dotted Parabolic Trajectory Preview while aiming
        if (this._dragging) {
            const vel = this._computeLaunchVelocity();
            const dots = this._superAim ? 26 : 13;
            for (let i = 1; i <= dots; i++) {
                const t = i * 0.055;
                const px = this._sx + vel.vx * t;
                const py = this._sy + vel.vy * t + 0.5 * 1280 * t * t;
                if (px < 20 || px > W - 20 || py > 1130) break;
                const alpha = 1 - i / (dots + 3);
                VfxDraw.withAlpha(g, alpha, () => {
                    g.drawCircle(px, py, Math.max(4, 10 - i * 0.25), '#FFFFFF', '#0F172A', 2);
                });
            }
            // Pull elastic line
            VfxDraw.withAlpha(g, 0.65, () => {
                g.drawLine(this._dragStartX, this._dragStartY, this._dragCurX, this._dragCurY, '#FDE047', 5);
                g.drawCircle(this._dragStartX, this._dragStartY, 12, '#FFFFFF', '#0F172A', 2);
            });
        }

        // 8. Glossy Curved Cartoon Sausage with googly eyes!
        if (this._deadTimer <= 0) {
            this._drawSausage(g);
        }

        // 9. Particles & floats
        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        // 10. Top Pink Level Progress Pill & Coin Pill
        g.drawRect(22, 24, 418, 66, '#EC4899', '#FFFFFF', 3.5);
        const progRatio = (this._stageIdx + (this._wonTimer > 0 ? 1 : 0.25)) / 5;
        g.drawRect(34, 62, 394, 16, '#831843');
        g.drawRect(34, 62, 394 * progRatio, 16, '#FDE047');
        VfxDraw.drawText(
            g,
            `LV.${this._stageIdx + 1}/5  ${this._stage.name}`,
            231,
            32,
            '900 22px system-ui, sans-serif',
            '#FFFFFF',
            '#831843',
            3.5,
            'center'
        );

        g.drawRect(458, 24, 240, 66, '#0F172A', '#FACC15', 3);
        VfxDraw.drawText(g, `🪙 ${this._coins}  |  翻${this._flips}`, 578, 42, '900 24px system-ui, sans-serif', '#FDE047', '#0F172A', 4, 'center');

        if (this._stuck && this._flips === 0 && !this._dragging) {
            VfxDraw.drawText(
                g,
                '👆 屏幕任意处向后拖拽蓄力，松手弹射香肠叉中金叉!',
                W * 0.5,
                112,
                '900 20px system-ui, sans-serif',
                '#FFFFFF',
                '#7C2D12',
                4,
                'center'
            );
        }

        // Bottom controls
        VfxDraw.drawButton(g, 34, 1170, 210, 76, '↺ 重置本关', '#F59E0B', '#FEF3C7', '#FFFFFF', 24);
        VfxDraw.drawButton(
            g,
            260,
            1170,
            250,
            76,
            this._superAim ? '🎯 满弹道已开' : '🎬 延长瞄准线',
            this._superAim ? '#16A34A' : '#EC4899',
            '#FBCFE8',
            '#FFFFFF',
            22
        );
        VfxDraw.drawButton(g, 526, 1170, 160, 76, '下一关 ⏭', '#0284C7', '#BAE6FD', '#FFFFFF', 22);
    }

    private _drawSausage(g: Laya.Graphics): void {
        const cos = Math.cos(this._angle);
        const sin = Math.sin(this._angle);
        const sx = this._sx;
        const sy = this._sy;
        const stretch = this._squash;
        const inv = 1 / Math.sqrt(stretch);

        const pt = (lx: number, ly: number): [number, number] => {
            const x = lx * stretch;
            const y = ly * inv;
            return [sx + x * cos - y * sin, sy + x * sin + y * cos];
        };

        // Curved sausage body built from overlapping plump segments
        const spine: Array<[number, number]> = [
            [-36, 8],
            [-18, -4],
            [0, -8],
            [18, -4],
            [36, 8],
        ];
        // Dark brown outline pass
        for (const [lx, ly] of spine) {
            const [wx, wy] = pt(lx, ly);
            g.drawCircle(wx, wy, 20, '#7C2D12');
        }
        // Juicy grilled sausage fill
        for (const [lx, ly] of spine) {
            const [wx, wy] = pt(lx, ly);
            g.drawCircle(wx, wy, 16, '#EA580C');
        }
        // Gloss highlight & grill marks
        for (const [lx, ly] of [[-18, -9], [0, -13], [18, -9]] as Array<[number, number]>) {
            const [wx, wy] = pt(lx, ly);
            g.drawCircle(wx, wy, 5, '#FED7AA');
        }
        for (const gx of [-14, 2, 16]) {
            const [x1, y1] = pt(gx, -16);
            const [x2, y2] = pt(gx - 4, 2);
            g.drawLine(x1, y1, x2, y2, '#7C2D12', 3);
        }

        // Big expressive googly eyes!
        const [e1x, e1y] = pt(10, -10);
        const [e2x, e2y] = pt(26, -6);
        g.drawCircle(e1x, e1y, 9, '#FFFFFF', '#0F172A', 2.5);
        g.drawCircle(e2x, e2y, 9, '#FFFFFF', '#0F172A', 2.5);
        g.drawCircle(e1x + 2, e1y, 3.8, '#0F172A');
        g.drawCircle(e2x + 2, e2y, 3.8, '#0F172A');

        // Flying sweat drop when airborne
        if (!this._stuck) {
            g.drawCircle(sx - 34, sy - 26, 6, '#38BDF8', '#FFFFFF', 2);
        }
    }
}
