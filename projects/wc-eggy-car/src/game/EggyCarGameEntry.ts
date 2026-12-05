import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

interface PickupItem {
    wx: number;
    wyOffset: number;
    kind: 'coin' | 'freeze';
    collected: boolean;
}

interface BridgeSpan {
    startX: number;
    endX: number;
    y: number;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

export class EggyCarGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;

    // Car physics in world coords
    private _carX = 160;
    private _carY = 640;
    private _carVx = 0;
    private _carVy = 0;
    private _carAngle = 0;
    private _carAngVel = 0;
    private _grounded = true;
    private _wheelRot = 0;
    private _suspBounce = 0;

    // Egg physics in cargo cradle
    private _eggOff = 0;       // local offset along truck bed (-28..+28 safe)
    private _eggVel = 0;
    private _eggTilt = 0;
    private _eggAir = false;
    private _eggWx = 160;
    private _eggWy = 590;
    private _eggVx = 0;
    private _eggVy = 0;
    private _eggCracked = false;

    // World & progression
    private _camX = 0;
    private _camY = 0;
    private _meters = 0;
    private _bestMeters = 128;
    private _coins = 0;
    private _freezeTimer = 0;
    private _freeFreezeLeft = 1;
    private _revivedUsed = false;
    private _pickups: PickupItem[] = [];
    private _bridges: BridgeSpan[] = [];
    private _spawnCursorX = 380;

    // Input
    private _gasHeld = false;
    private _brakeHeld = false;
    private _keyGas = false;
    private _keyBrake = false;
    private _pointerDown = false;
    private _pointerX = 0;
    private _pointerY = 0;

    // Visual juice
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new VerticalViewport(this.root, '#0B1324');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        this._resetRun();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyGas = true;
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyBrake = true;
            if (e.code === 'Space') this._tryActivateFreeze();
            if (e.code === 'KeyR' && this._eggCracked) this._resetRun();
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyGas = false;
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyBrake = false;
        };
        window.addEventListener('keydown', this._keyDownHandler);
        window.addEventListener('keyup', this._keyUpHandler);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        window.removeEventListener('keydown', this._keyDownHandler);
        window.removeEventListener('keyup', this._keyUpHandler);
        this._vp.dispose();
    }

    private _resetRun(): void {
        this._carX = 160;
        this._carY = this._getGroundY(160) - 34;
        this._carVx = 0;
        this._carVy = 0;
        this._carAngle = this._getTerrainAngle(160);
        this._carAngVel = 0;
        this._grounded = true;
        this._wheelRot = 0;
        this._suspBounce = 0;

        this._eggOff = 0;
        this._eggVel = 0;
        this._eggTilt = 0;
        this._eggAir = false;
        this._eggCracked = false;

        this._camX = this._carX - 240;
        this._camY = this._carY - 620;
        this._meters = 0;
        this._freezeTimer = 0;
        this._freeFreezeLeft = 1;
        this._revivedUsed = false;
        this._pickups = [];
        this._bridges = [];
        this._spawnCursorX = 360;
        this._ensureWorldAhead(this._carX + 1600);
    }

    private _getRawHillY(wx: number): number {
        const dist = Math.max(0, wx - 160);
        const ramp = Math.min(1, dist / 420);
        const difficulty = 1 + Math.min(1.45, dist / 5200);
        const y1 = Math.sin(wx * 0.0046) * 110 * difficulty;
        const y2 = Math.sin(wx * 0.0112 + 1.3) * 44 * difficulty;
        const y3 = Math.cos(wx * 0.0021) * 75;
        return 760 + (y1 + y2 + y3) * ramp;
    }

    private _getGroundY(wx: number): number {
        for (const b of this._bridges) {
            if (wx >= b.startX && wx <= b.endX) {
                const hillY = this._getRawHillY(wx);
                return Math.min(b.y, hillY);
            }
        }
        return this._getRawHillY(wx);
    }

    private _getTerrainAngle(wx: number): number {
        const yL = this._getGroundY(wx - 28);
        const yR = this._getGroundY(wx + 28);
        return Math.atan2(yR - yL, 56);
    }

    private _ensureWorldAhead(targetX: number): void {
        while (this._spawnCursorX < targetX) {
            const x = this._spawnCursorX;
            // Occasional wooden plank bridge across valleys
            if (x > 950 && Math.floor(x / 1100) !== Math.floor((x - 160) / 1100)) {
                const startX = x;
                const endX = x + 280;
                const y = Math.min(this._getRawHillY(startX), this._getRawHillY(endX)) + 4;
                this._bridges.push({ startX, endX, y });
            }

            // Spawn arc of 4 coins
            for (let i = 0; i < 4; i++) {
                const cx = x + i * 54;
                this._pickups.push({
                    wx: cx,
                    wyOffset: -58 - Math.sin((i / 3) * Math.PI) * 32,
                    kind: 'coin',
                    collected: false,
                });
            }

            // Every ~760px spawn an icy Freeze-Egg magnet orb
            if (Math.floor(x / 760) !== Math.floor((x - 360) / 760)) {
                this._pickups.push({
                    wx: x + 260,
                    wyOffset: -92,
                    kind: 'freeze',
                    collected: false,
                });
            }

            this._spawnCursorX += 360;
        }
    }

    private _tryActivateFreeze(): void {
        if (this._eggCracked || this._freezeTimer > 0.5) return;
        if (this._freeFreezeLeft > 0) {
            this._freeFreezeLeft--;
            this._freezeTimer = 8;
            this._eggOff *= 0.25;
            this._eggVel = 0;
            this._floats.push({
                x: W * 0.5,
                y: 440,
                vy: -60,
                text: '❄️ 冰冻锁蛋 8秒!',
                color: '#38BDF8',
                size: 32,
                life: 1.1,
                maxLife: 1.1,
            });
            VfxDraw.spawnBurst(this._particles, this._carX - this._camX, this._carY - this._camY - 30, 18, '#38BDF8', 220, 7, 40, true);
        } else {
            void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                if (ok) {
                    this._freezeTimer = 10;
                    this._floats.push({
                        x: W * 0.5,
                        y: 440,
                        vy: -60,
                        text: '❄️ 广告护蛋锁定 10秒!',
                        color: '#7DD3FC',
                        size: 30,
                        life: 1.2,
                        maxLife: 1.2,
                    });
                }
            });
        }
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();
        this._pointerDown = true;
        this._pointerX = pt.x;
        this._pointerY = pt.y;

        if (this._eggCracked) {
            // Revive button
            if (!this._revivedUsed && VfxDraw.hitRect(pt.x, pt.y, 120, 725, 480, 82)) {
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._revivedUsed = true;
                        this._eggCracked = false;
                        this._eggAir = false;
                        this._eggOff = 0;
                        this._eggVel = 0;
                        this._carVx = 0;
                        this._carVy = 0;
                        this._carY = this._getGroundY(this._carX) - 36;
                        this._carAngle = this._getTerrainAngle(this._carX);
                        this._freezeTimer = 5;
                        this._floats.push({
                            x: W * 0.5,
                            y: 460,
                            vy: -55,
                            text: '🥚 蛋蛋复活! +5秒冰冻保护',
                            color: '#4ADE80',
                            size: 28,
                            life: 1.3,
                            maxLife: 1.3,
                        });
                    }
                });
                return;
            }
            // Retry button
            if (VfxDraw.hitRect(pt.x, pt.y, 160, 830, 400, 78)) {
                this._resetRun();
                return;
            }
            return;
        }

        // Freeze booster center button
        if (VfxDraw.hitRect(pt.x, pt.y, 304, 1110, 112, 112)) {
            this._tryActivateFreeze();
            return;
        }

        this._updateTouchPedals(pt.x, pt.y);
    }

    private _onMove(): void {
        if (!this._pointerDown || this._eggCracked) return;
        const pt = this._vp.getPointerVirtual();
        this._pointerX = pt.x;
        this._pointerY = pt.y;
        this._updateTouchPedals(pt.x, pt.y);
    }

    private _onUp(): void {
        this._pointerDown = false;
        this._gasHeld = false;
        this._brakeHeld = false;
    }

    private _updateTouchPedals(px: number, py: number): void {
        if (py < 200) {
            this._gasHeld = false;
            this._brakeHeld = false;
            return;
        }
        if (px < W * 0.44) {
            this._brakeHeld = true;
            this._gasHeld = false;
        } else if (px > W * 0.56) {
            this._gasHeld = true;
            this._brakeHeld = false;
        } else {
            this._gasHeld = false;
            this._brakeHeld = false;
        }
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.04);
        this._time += clamped;
        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 28);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (this._freezeTimer > 0) {
            this._freezeTimer = Math.max(0, this._freezeTimer - clamped);
        }

        const gas = !this._eggCracked && (this._gasHeld || this._keyGas);
        const brake = !this._eggCracked && (this._brakeHeld || this._keyBrake);

        this._stepPhysics(clamped, gas, brake);
        this._render(clamped, gas, brake);
    }

    private _stepPhysics(dt: number, gas: boolean, brake: boolean): void {
        const prevVx = this._carVx;
        const gravity = 820;

        // Horizontal engine & braking force
        let accelX = 0;
        if (gas) {
            accelX += this._grounded ? 520 : 110;
            if (!this._grounded) this._carAngVel -= 2.4 * dt; // pitch nose slightly up in air
        }
        if (brake) {
            accelX -= this._grounded ? 560 : 110;
            if (!this._grounded) this._carAngVel += 2.4 * dt;
        }

        const wheelHalf = 46;
        const rearX = this._carX - Math.cos(this._carAngle) * wheelHalf;
        const frontX = this._carX + Math.cos(this._carAngle) * wheelHalf;
        const rearGy = this._getGroundY(rearX);
        const frontGy = this._getGroundY(frontX);
        const avgGy = (rearGy + frontGy) * 0.5 - 32;
        const slopeAngle = Math.atan2(frontGy - rearGy, wheelHalf * 2);

        if (this._grounded) {
            accelX += Math.sin(slopeAngle) * 340;
            this._carVx += accelX * dt;
            this._carVx *= Math.pow(0.45, dt); // rolling resistance
            this._carVx = Math.max(-280, Math.min(540, this._carVx));
            this._carX = Math.max(90, this._carX + this._carVx * dt);

            const nextGy = (this._getGroundY(this._carX - wheelHalf) + this._getGroundY(this._carX + wheelHalf)) * 0.5 - 32;
            const prevY = this._carY;
            const targetVy = (nextGy - prevY) / Math.max(0.008, dt);

            // Launch airborne if cresting hill fast!
            if (targetVy > 220 && this._carVx > 240) {
                this._grounded = false;
                this._carVy = Math.min(-140, this._carVy);
            } else {
                this._carY = nextGy;
                this._carVy = Math.max(-300, Math.min(300, targetVy));
                const angleDiff = slopeAngle - this._carAngle;
                this._carAngle += angleDiff * Math.min(1, dt * 14);
                this._carAngVel = 0;
            }
        } else {
            this._carVx += accelX * dt;
            this._carVx = Math.max(-260, Math.min(540, this._carVx));
            this._carVy += gravity * dt;
            this._carX = Math.max(90, this._carX + this._carVx * dt);
            this._carY += this._carVy * dt;
            this._carAngle += this._carAngVel * dt;
            this._carAngVel *= 0.96;

            if (this._carY >= avgGy) {
                const impact = Math.max(0, this._carVy);
                this._carY = avgGy;
                this._grounded = true;
                this._carVy = 0;
                this._suspBounce = Math.min(12, impact * 0.025);
                if (impact > 210 && this._freezeTimer <= 0 && !this._eggAir) {
                    // Hard landing jolts the egg!
                    this._eggVel += (Math.sin(this._carAngle) * 140 + (Math.random() - 0.5) * 90);
                    this._shake = Math.min(10, impact * 0.02);
                }
            }
        }

        this._suspBounce *= Math.pow(0.04, dt);
        this._wheelRot += (this._carVx * dt) / 22;

        // Exhaust smoke when gassing
        if (gas && Math.random() < 0.35) {
            const sx = this._carX - this._camX - Math.cos(this._carAngle) * 68;
            const sy = this._carY - this._camY - Math.sin(this._carAngle) * 68 + 6;
            this._particles.push({
                x: sx,
                y: sy,
                vx: -40 - Math.random() * 40,
                vy: -20 - Math.random() * 25,
                life: 0.45,
                maxLife: 0.45,
                size: 8 + Math.random() * 6,
                color: '#E2E8F0',
                gravity: -30,
                glow: false,
            });
        }

        // Egg physics!
        const realAccelX = (this._carVx - prevVx) / Math.max(0.008, dt);
        const cradleCenterX = this._carX - Math.cos(this._carAngle) * 24 + Math.sin(this._carAngle) * 28;
        const cradleCenterY = this._carY - Math.sin(this._carAngle) * 24 - Math.cos(this._carAngle) * 28;

        if (!this._eggCracked) {
            if (!this._eggAir) {
                if (this._freezeTimer > 0) {
                    // Frozen safely into the cradle!
                    this._eggOff += (0 - this._eggOff) * Math.min(1, dt * 10);
                    this._eggVel = 0;
                    this._eggTilt *= 0.85;
                } else {
                    // Tangential acceleration along tilted cradle
                    const slopePush = Math.sin(this._carAngle) * 440;
                    const inertialPush = -realAccelX * 0.24;
                    // Gentle bowl-shaped cradle centering near center
                    const bowlPull = -this._eggOff * 3.8;
                    this._eggVel += (slopePush + inertialPush + bowlPull) * dt;
                    this._eggVel *= Math.pow(0.18, dt);
                    this._eggOff += this._eggVel * dt;
                    this._eggTilt = this._carAngle + this._eggOff * 0.018;

                    // Pop out of cradle if slipped past rim or car flipped too far!
                    if (Math.abs(this._eggOff) > 35 || Math.abs(this._carAngle) > 1.18) {
                        this._eggAir = true;
                        this._eggWx = cradleCenterX + Math.cos(this._carAngle) * this._eggOff;
                        this._eggWy = cradleCenterY + Math.sin(this._carAngle) * this._eggOff - 12;
                        this._eggVx = this._carVx + Math.cos(this._carAngle) * this._eggVel;
                        this._eggVy = this._carVy - 130;
                    }
                }
                if (!this._eggAir) {
                    this._eggWx = cradleCenterX + Math.cos(this._carAngle) * this._eggOff;
                    this._eggWy = cradleCenterY + Math.sin(this._carAngle) * this._eggOff - 10;
                }
            } else {
                // Free-falling egg!
                this._eggVy += 880 * dt;
                this._eggWx += this._eggVx * dt;
                this._eggWy += this._eggVy * dt;
                this._eggTilt += (this._eggVx >= 0 ? 5.5 : -5.5) * dt;

                const gy = this._getGroundY(this._eggWx);
                if (this._eggWy + 22 >= gy) {
                    this._eggWy = gy - 14;
                    this._eggCracked = true;
                    this._shake = 16;
                    const sx = this._eggWx - this._camX;
                    const sy = this._eggWy - this._camY;
                    VfxDraw.spawnBurst(this._particles, sx, sy, 22, '#FACC15', 240, 8, 360, true);
                    VfxDraw.spawnBurst(this._particles, sx, sy, 14, '#FFFFFF', 210, 6, 400, false);
                    this._floats.push({
                        x: sx,
                        y: sy - 36,
                        vy: -70,
                        text: '💥 蛋碎啦!',
                        color: '#FDE047',
                        size: 36,
                        life: 1.4,
                        maxLife: 1.4,
                    });
                }
            }
        }

        // Update distance & pickups
        const distM = Math.max(0, Math.floor((this._carX - 160) / 14));
        if (distM > this._meters) {
            this._meters = distM;
            if (this._meters > this._bestMeters) this._bestMeters = this._meters;
        }
        this._ensureWorldAhead(this._carX + 1600);

        for (const p of this._pickups) {
            if (p.collected) continue;
            const py = this._getGroundY(p.wx) + p.wyOffset;
            if (Math.hypot(this._carX - p.wx, this._carY - py) < 74) {
                p.collected = true;
                const sx = p.wx - this._camX;
                const sy = py - this._camY;
                if (p.kind === 'coin') {
                    this._coins += 5;
                    VfxDraw.spawnBurst(this._particles, sx, sy, 10, '#FACC15', 160, 5, 180, true);
                    this._floats.push({ x: sx, y: sy - 16, vy: -65, text: '+5', color: '#FDE047', size: 24, life: 0.7, maxLife: 0.7 });
                } else {
                    this._freezeTimer = Math.max(this._freezeTimer, 8);
                    VfxDraw.spawnBurst(this._particles, sx, sy, 18, '#38BDF8', 220, 7, 120, true);
                    this._floats.push({ x: sx, y: sy - 20, vy: -70, text: '❄️ 锁蛋护盾!', color: '#7DD3FC', size: 28, life: 1.0, maxLife: 1.0 });
                }
            }
        }

        // Smooth camera follow
        const targetCamX = this._carX - 240 + this._carVx * 0.16;
        const targetCamY = this._carY - 620;
        this._camX += (targetCamX - this._camX) * Math.min(1, dt * 7);
        this._camY += (targetCamY - this._camY) * Math.min(1, dt * 5);
    }

    private _render(dt: number, gas: boolean, brake: boolean): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Bright daylight cartoon sky gradient bands
        g.drawRect(0, 0, W, 320, '#38BDF8');
        g.drawRect(0, 320, W, 320, '#7DD3FC');
        g.drawRect(0, 640, W, 340, '#BAE6FD');
        g.drawRect(0, 980, W, 300, '#E0F2FE');

        // Sun glow top-right
        VfxDraw.drawGlowCircle(g, 600, 180, 95, '#FEF08A', 0.55);
        g.drawCircle(600, 180, 42, '#FDE047', '#FFFFFF', 3);

        // Fluffy parallax clouds
        for (let i = 0; i < 6; i++) {
            const cx = ((i * 250 - this._camX * 0.14) % (W + 260) + (W + 260)) % (W + 260) - 130;
            const cy = 140 + (i % 3) * 95;
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(cx, cy, 34, '#FFFFFF');
                g.drawCircle(cx + 30, cy - 10, 40, '#FFFFFF');
                g.drawCircle(cx + 64, cy, 30, '#FFFFFF');
                g.drawRect(cx, cy, 64, 30, '#FFFFFF');
            });
        }

        // Distant soft pastel hills (parallax)
        this._drawBgHills(g, 0.22, 680, 75, '#7DD3FC', '#60A5FA');
        this._drawBgHills(g, 0.42, 760, 65, '#86EFAC', '#4ADE80');

        // 2. Wooden bridges behind/under road
        for (const b of this._bridges) {
            const x1 = b.startX - this._camX;
            const x2 = b.endX - this._camX;
            if (x2 < -40 || x1 > W + 40) continue;
            const by = b.y - this._camY;
            // Support posts
            for (let px = x1 + 20; px < x2; px += 70) {
                g.drawRect(px - 6, by + 10, 12, 260, '#78350F', '#451A03', 2);
            }
            // Planks
            for (let px = x1; px < x2; px += 28) {
                g.drawRect(px, by - 4, 24, 16, '#D97706', '#78350F', 2);
            }
        }

        // 3. Foreground smooth green-topped dirt hills
        const step = 20;
        const dirtPoly: number[] = [];
        const grassLine: number[] = [];
        for (let sx = -20; sx <= W + 40; sx += step) {
            const wx = sx + this._camX;
            const sy = this._getRawHillY(wx) - this._camY;
            dirtPoly.push(sx, sy);
            grassLine.push(sx, sy);
        }
        dirtPoly.push(W + 40, H + 80, -20, H + 80);
        g.drawPoly(0, 0, dirtPoly, '#92400E');

        // Deeper subsoil stripe
        const deepPoly: number[] = [];
        for (let sx = -20; sx <= W + 40; sx += step) {
            const wx = sx + this._camX;
            const sy = this._getRawHillY(wx) - this._camY + 68;
            deepPoly.push(sx, sy);
        }
        deepPoly.push(W + 40, H + 80, -20, H + 80);
        g.drawPoly(0, 0, deepPoly, '#78350F');

        // Thick lush grass crust
        g.drawLines(0, 0, grassLine, '#15803D', 24);
        g.drawLines(0, 0, grassLine, '#22C55E', 16);
        g.drawLines(0, 0, grassLine, '#86EFAC', 5);

        // Distance mileposts every 50m (700px)
        const firstPost = Math.max(1, Math.floor((this._camX - 160) / 700));
        for (let m = firstPost; m <= firstPost + 3; m++) {
            const wx = 160 + m * 700;
            const sx = wx - this._camX;
            const sy = this._getGroundY(wx) - this._camY;
            g.drawRect(sx - 4, sy - 64, 8, 64, '#78350F', '#451A03', 2);
            g.drawRect(sx - 30, sy - 86, 60, 28, '#FEF3C7', '#92400E', 2.5);
            VfxDraw.drawText(g, `${m * 50}m`, sx, sy - 82, '900 17px system-ui, sans-serif', '#92400E', '#FFFFFF', 2, 'center');
        }

        // 4. Pickups (coins & freeze orbs)
        for (const p of this._pickups) {
            if (p.collected) continue;
            const sx = p.wx - this._camX;
            if (sx < -60 || sx > W + 60) continue;
            const sy = this._getGroundY(p.wx) + p.wyOffset - this._camY + Math.sin(this._time * 5 + p.wx * 0.02) * 5;
            if (p.kind === 'coin') {
                VfxDraw.drawGlowCircle(g, sx, sy, 24, '#FACC15', 0.35);
                g.drawCircle(sx, sy, 18, '#FACC15', '#B45309', 3);
                g.drawCircle(sx, sy, 11, '#FEF08A');
                VfxDraw.drawText(g, '$', sx, sy - 10, '900 18px system-ui, sans-serif', '#B45309', '#FEF08A', 2, 'center');
            } else {
                VfxDraw.drawGlowCircle(g, sx, sy, 34, '#38BDF8', 0.6);
                g.drawCircle(sx, sy, 22, '#0EA5E9', '#FFFFFF', 3);
                VfxDraw.drawText(g, '❄️', sx, sy - 13, '900 22px system-ui, sans-serif', '#FFFFFF', '#0369A1', 3, 'center');
            }
        }

        // 5. Egg + Red Pickup Truck
        this._drawEgg(g);
        this._drawTruck(g);

        // 6. Particles & Floating text
        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        // 7. Top HUD
        this._drawHud(g);

        // 8. Bottom tactile arcade pedals
        this._drawPedals(g, gas, brake);

        // 9. Cracked-Egg Game Over Overlay
        if (this._eggCracked) {
            this._drawGameOver(g);
        }
    }

    private _drawBgHills(g: Laya.Graphics, parallax: number, baseY: number, amp: number, fill: string, rim: string): void {
        const poly: number[] = [];
        for (let sx = -20; sx <= W + 40; sx += 36) {
            const wx = sx + this._camX * parallax;
            const sy = baseY + Math.sin(wx * 0.0038) * amp + Math.cos(wx * 0.0081) * (amp * 0.38);
            poly.push(sx, sy);
        }
        poly.push(W + 40, H, -20, H);
        g.drawPoly(0, 0, poly, fill, rim, 3);
    }

    private _drawTruck(g: Laya.Graphics): void {
        const cx = this._carX - this._camX;
        const cy = this._carY - this._camY + this._suspBounce;
        const cos = Math.cos(this._carAngle);
        const sin = Math.sin(this._carAngle);

        const toWorld = (lx: number, ly: number): [number, number] => [
            cx + lx * cos - ly * sin,
            cy + lx * sin + ly * cos,
        ];

        // Chassis body polygon (chunky red pickup with rear bed & front cab)
        const bodyLocal: Array<[number, number]> = [
            [-68, 6],
            [-68, -22],  // rear tailgate
            [-54, -22],
            [-52, -4],   // open egg bed floor!
            [4, -4],
            [8, -50],    // cab back
            [44, -50],   // cab roof
            [62, -22],   // windshield slope
            [76, -16],   // hood
            [76, 8],     // front bumper
        ];
        const bodyPoly: number[] = [];
        for (const [lx, ly] of bodyLocal) {
            const [wx, wy] = toWorld(lx, ly);
            bodyPoly.push(wx, wy);
        }
        g.drawPoly(0, 0, bodyPoly, '#EF4444', '#7F1D1D', 4);

        // Bright red upper highlight stripe
        const stripePts: number[] = [];
        for (const [lx, ly] of [[-64, -14], [72, -10], [72, -4], [-64, -6]] as Array<[number, number]>) {
            const [wx, wy] = toWorld(lx, ly);
            stripePts.push(wx, wy);
        }
        VfxDraw.withAlpha(g, 0.28, () => {
            g.drawPoly(0, 0, stripePts, '#FFFFFF');
        });

        // Sky-blue cab window
        const winPoly: number[] = [];
        for (const [lx, ly] of [[15, -43], [40, -43], [54, -23], [15, -23]] as Array<[number, number]>) {
            const [wx, wy] = toWorld(lx, ly);
            winPoly.push(wx, wy);
        }
        g.drawPoly(0, 0, winPoly, '#7DD3FC', '#0369A1', 3);

        // Glowing headlight
        const [hlX, hlY] = toWorld(75, -8);
        g.drawCircle(hlX, hlY, 7, '#FEF08A', '#B45309', 2);

        // Two springy wheels with rotating rims
        for (const wxOff of [-44, 44]) {
            const [wx, wy] = toWorld(wxOff, 14);
            g.drawCircle(wx, wy, 24, '#1E293B', '#090D16', 4);
            g.drawCircle(wx, wy, 13, '#CBD5E1', '#475569', 2);
            const sx1 = wx + Math.cos(this._wheelRot) * 10;
            const sy1 = wy + Math.sin(this._wheelRot) * 10;
            const sx2 = wx - Math.cos(this._wheelRot) * 10;
            const sy2 = wy - Math.sin(this._wheelRot) * 10;
            g.drawLine(sx1, sy1, sx2, sy2, '#334155', 3);
            g.drawCircle(wx, wy, 4, '#EF4444');
        }
    }

    private _drawEgg(g: Laya.Graphics): void {
        const ex = this._eggWx - this._camX;
        const ey = this._eggWy - this._camY + (this._eggAir ? 0 : this._suspBounce * 0.6);

        if (this._eggCracked) {
            // Splat sunny-side yolk + broken shells
            g.drawCircle(ex, ey + 6, 30, '#FFFFFF', '#E2E8F0', 2);
            g.drawCircle(ex + 8, ey + 2, 16, '#FACC15', '#D97706', 2);
            g.drawCircle(ex + 3, ey - 3, 5, '#FEF9C3');
            return;
        }

        // Freeze aura when protected!
        if (this._freezeTimer > 0) {
            VfxDraw.drawGlowCircle(g, ex, ey - 10, 48, '#38BDF8', 0.55);
        }

        // Egg oval silhouette (tapered top, plump bottom) rotated by eggTilt
        const cos = Math.cos(this._eggTilt);
        const sin = Math.sin(this._eggTilt);
        const poly: number[] = [];
        const steps = 18;
        for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const rx = Math.cos(a) * (Math.sin(a) < 0 ? 22 : 27);
            const ry = Math.sin(a) * 33 - 10;
            poly.push(ex + rx * cos - ry * sin, ey + rx * sin + ry * cos);
        }
        g.drawPoly(0, 0, poly, this._freezeTimer > 0 ? '#E0F2FE' : '#FFFBEB', '#78350F', 3.5);

        // Specular gloss highlight
        const hx = ex - 8 * cos + 18 * sin;
        const hy = ey - 8 * sin - 18 * cos;
        g.drawCircle(hx, hy, 6, '#FFFFFF');

        // Terrified bulging googly cartoon eyes!
        const panic = Math.min(1, Math.abs(this._eggOff) / 26 + (this._eggAir ? 1 : 0));
        const eyeR = 8 + panic * 3;
        const e1x = ex - 9 * cos + 12 * sin;
        const e1y = ey - 9 * sin - 12 * cos;
        const e2x = ex + 9 * cos + 12 * sin;
        const e2y = ey + 9 * sin - 12 * cos;
        g.drawCircle(e1x, e1y, eyeR, '#FFFFFF', '#0F172A', 2.5);
        g.drawCircle(e2x, e2y, eyeR, '#FFFFFF', '#0F172A', 2.5);

        const lookX = Math.max(-3, Math.min(3, this._eggVel * 0.04));
        g.drawCircle(e1x + lookX, e1y + 1, 3.5, '#0F172A');
        g.drawCircle(e2x + lookX, e2y + 1, 3.5, '#0F172A');

        // Panicked O-mouth or relieved smile
        const mx = ex - 0 * cos - 4 * sin;
        const my = ey - 0 * sin + 4 * cos;
        if (panic > 0.35 && this._freezeTimer <= 0) {
            g.drawCircle(mx, my, 5 + panic * 3, '#7F1D1D', '#0F172A', 2);
            // Flying sweat drop!
            const sw = (this._time * 6) % 1;
            g.drawCircle(ex + 26 + sw * 10, ey - 28 - sw * 14, 5 * (1 - sw * 0.4), '#38BDF8', '#FFFFFF', 1.5);
        } else {
            g.drawLine(mx - 6, my, mx + 6, my, '#0F172A', 3);
        }
    }

    private _drawHud(g: Laya.Graphics): void {
        // Top translucent bar
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawRect(18, 22, 225, 68, '#0F172A');
            g.drawRect(256, 22, 210, 68, '#0F172A');
            g.drawRect(478, 22, 224, 68, '#0F172A');
        });
        g.drawRect(18, 22, 225, 68, undefined, '#38BDF8', 2.5);
        g.drawRect(256, 22, 210, 68, undefined, '#FACC15', 2.5);
        g.drawRect(478, 22, 224, 68, undefined, '#4ADE80', 2.5);

        VfxDraw.drawText(g, `${this._meters} m`, 130, 34, '900 34px system-ui, sans-serif', '#FFFFFF', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `🪙 ${this._coins}`, 361, 36, '900 30px system-ui, sans-serif', '#FDE047', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `🏆 ${this._bestMeters}m`, 590, 36, '900 28px system-ui, sans-serif', '#86EFAC', '#0F172A', 4, 'center');

        // Active Freeze shield timer bar
        if (this._freezeTimer > 0) {
            VfxDraw.drawHpBar(g, W * 0.5, 118, 340, 22, this._freezeTimer / 8, '#38BDF8', '#0F172A', '#FFFFFF');
            VfxDraw.drawText(
                g,
                `❄️ 冰冻护蛋中 ${this._freezeTimer.toFixed(1)}s`,
                W * 0.5,
                104,
                '900 20px system-ui, sans-serif',
                '#FFFFFF',
                '#0369A1',
                4,
                'center'
            );
        } else {
            VfxDraw.drawText(
                g,
                '稳住油门别让巨蛋摔出车斗! (A/D 或左右踏板)',
                W * 0.5,
                106,
                '800 18px system-ui, sans-serif',
                '#FFFFFF',
                '#0F172A',
                3.5,
                'center'
            );
        }
    }

    private _drawPedals(g: Laya.Graphics, gas: boolean, brake: boolean): void {
        // Left Red BRAKE pedal
        const bY = brake ? 1104 : 1094;
        VfxDraw.drawButton(g, 34, bY, 250, 140, '🛑 BRAKE', brake ? '#DC2626' : '#EF4444', '#FECACA', '#FFFFFF', 34);

        // Center Freeze Booster
        const fLabel = this._freeFreezeLeft > 0 ? '❄️ 锁蛋' : '🎬 锁蛋';
        VfxDraw.drawButton(g, 304, 1110, 112, 112, fLabel, '#0284C7', '#BAE6FD', '#FFFFFF', 22);

        // Right Green GAS pedal
        const gY = gas ? 1104 : 1094;
        VfxDraw.drawButton(g, 436, gY, 250, 140, '🚀 GAS', gas ? '#16A34A' : '#22C55E', '#BBF7D0', '#FFFFFF', 34);
    }

    private _drawGameOver(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawRect(0, 0, W, H, '#090D16');
        });
        g.drawRect(78, 360, 564, 585, '#1E293B', '#FACC15', 4);
        VfxDraw.drawText(g, '🍳 蛋碎一地!', W * 0.5, 405, '900 50px system-ui, sans-serif', '#FDE047', '#0F172A', 6, 'center');
        VfxDraw.drawText(g, `本次护蛋距离: ${this._meters} 米`, W * 0.5, 495, '900 32px system-ui, sans-serif', '#FFFFFF', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `历史最佳: ${this._bestMeters} 米   |   🪙 ${this._coins}`, W * 0.5, 555, '800 24px system-ui, sans-serif', '#94A3B8', '#0F172A', 3, 'center');

        if (!this._revivedUsed) {
            VfxDraw.drawButton(g, 120, 725, 480, 82, '🎬 看激励视频护蛋复活 (+5秒锁蛋)', '#16A34A', '#BBF7D0', '#FFFFFF', 24);
        }
        VfxDraw.drawButton(g, 160, 830, 400, 78, '🔄 再来一局 (R)', '#F59E0B', '#FEF3C7', '#FFFFFF', 28);
    }
}
