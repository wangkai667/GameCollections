import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

type EnemyType = 'minotaur' | 'slime' | 'sniper';

interface ArenaEnemy {
    type: EnemyType;
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    hitFlash: number;
    timer: number;
    laserAngle: number;
    aiming: boolean;
}

interface Bullet {
    x: number;
    y: number;
    vx: number;
    vy: number;
    damage: number;
    color: string;
    size: number;
    life: number;
    fromEnemy?: boolean;
}

interface Pickup {
    x: number;
    y: number;
    isCoin: boolean;
}

interface LightningZap {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    seed: number;
}

interface SlashVfx {
    x: number;
    y: number;
    angle: number;
    life: number;
}

interface GhostTrail {
    x: number;
    y: number;
    flipX: boolean;
    life: number;
}

const WEAPON_KEYS = ['katana', 'smg', 'ice_staff', 'shotgun', 'sawblade', 'tesla'] as const;

export class ArenaSurvivorGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private _enemies: ArenaEnemy[] = [];
    private _bullets: Bullet[] = [];
    private _pickups: Pickup[] = [];
    private _zaps: LightningZap[] = [];
    private _slashes: SlashVfx[] = [];
    private _ghosts: GhostTrail[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _keys = new Set<string>();
    private _pointerDown = false;
    private _time = 0;
    private _shake = 0;
    private _wave = 1;
    private _waveTimer = 35;

    private _px = 640;
    private _py = 360;
    private _pFacingLeft = false;
    private _hp = 100;
    private _maxHp = 100;
    private _hitFlash = 0;
    private _dashTimer = 0;
    private _dashCd = 0;
    private _dashVx = 0;
    private _dashVy = 0;
    private _xp = 0;
    private _level = 1;
    private _coins = 0;
    private _kills = 0;

    private _weaponCds = [0.2, 0.12, 0.35, 0.45, 0.1, 0.3];
    private _spawnTimer = 0.6;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('neon');
        this._viewport = new StageViewport(this.root, '#151218');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        this._seedOpeningScene();
        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                knight: 'assets/textures/knight.png',
                minotaur: 'assets/textures/minotaur.png',
                slime: 'assets/textures/slime.png',
                sniper: 'assets/textures/sniper.png',
                katana: 'assets/textures/katana.png',
                smg: 'assets/textures/smg.png',
                ice_staff: 'assets/textures/ice_staff.png',
                shotgun: 'assets/textures/shotgun.png',
                sawblade: 'assets/textures/sawblade.png',
                tesla: 'assets/textures/tesla.png',
                xp_gem: 'assets/textures/xp_gem.png',
                gold_coin: 'assets/textures/gold_coin.png',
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
        // Opening cyan ghost afterimage matching 06_走位生存六武器.jpg!
        this._ghosts.push({ x: this._px - 62, y: this._py, flipX: false, life: 0.7 });
    }

    /** Seeds initial Minotaurs, Slimes, Red-Laser Snipers, XP Gems & Coins matching concept art 1:1! */
    private _seedOpeningScene(): void {
        this._enemies = [
            { type: 'minotaur', x: 300, y: 225, vx: 0, vy: 0, hp: 58, maxHp: 58, hitFlash: 0, timer: 1.5, laserAngle: 0, aiming: false },
            { type: 'minotaur', x: 248, y: 390, vx: 0, vy: 0, hp: 58, maxHp: 58, hitFlash: 0, timer: 2.0, laserAngle: 0, aiming: false },
            { type: 'minotaur', x: 995, y: 265, vx: 0, vy: 0, hp: 58, maxHp: 58, hitFlash: 0, timer: 1.8, laserAngle: 0, aiming: false },
            { type: 'minotaur', x: 890, y: 585, vx: 0, vy: 0, hp: 58, maxHp: 58, hitFlash: 0, timer: 2.2, laserAngle: 0, aiming: false },
            { type: 'slime', x: 240, y: 510, vx: 0, vy: 0, hp: 26, maxHp: 26, hitFlash: 0, timer: 0, laserAngle: 0, aiming: false },
            { type: 'slime', x: 1015, y: 445, vx: 0, vy: 0, hp: 26, maxHp: 26, hitFlash: 0, timer: 0, laserAngle: 0, aiming: false },
            { type: 'slime', x: 1095, y: 490, vx: 0, vy: 0, hp: 26, maxHp: 26, hitFlash: 0, timer: 0, laserAngle: 0, aiming: false },
            { type: 'sniper', x: 92, y: 248, vx: 0, vy: 0, hp: 42, maxHp: 42, hitFlash: 0, timer: 1.4, laserAngle: 0.25, aiming: true },
            { type: 'sniper', x: 1210, y: 245, vx: 0, vy: 0, hp: 42, maxHp: 42, hitFlash: 0, timer: 1.7, laserAngle: Math.PI - 0.25, aiming: true },
            { type: 'sniper', x: 1180, y: 590, vx: 0, vy: 0, hp: 42, maxHp: 42, hitFlash: 0, timer: 2.1, laserAngle: -2.6, aiming: true },
        ];
        this._pickups = [
            { x: 560, y: 125, isCoin: false },
            { x: 685, y: 95, isCoin: false },
            { x: 165, y: 345, isCoin: false },
            { x: 1110, y: 375, isCoin: false },
            { x: 645, y: 635, isCoin: false },
            { x: 192, y: 270, isCoin: true },
            { x: 1142, y: 325, isCoin: true },
            { x: 785, y: 622, isCoin: true },
        ];
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onMouseUp);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('contextmenu', this._onContextMenu);
        }
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        this._keys.add(e.key.toLowerCase());
        if (e.key === ' ' || e.key === 'Shift') {
            this._triggerDash();
        }
    };

    private readonly _onKeyUp = (e: KeyboardEvent): void => {
        this._keys.delete(e.key.toLowerCase());
    };

    private readonly _onContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
        this._triggerDash();
    };

    private _onMouseDown(): void {
        this.audio.unlock();
        this._pointerDown = true;
    }

    private _onMouseUp(): void {
        this._pointerDown = false;
    }

    private _triggerDash(): void {
        if (this._dashCd > 0) return;
        let dx = 0, dy = 0;
        if (this._keys.has('w') || this._keys.has('arrowup')) dy -= 1;
        if (this._keys.has('s') || this._keys.has('arrowdown')) dy += 1;
        if (this._keys.has('a') || this._keys.has('arrowleft')) dx -= 1;
        if (this._keys.has('d') || this._keys.has('arrowright')) dx += 1;
        if (dx === 0 && dy === 0) {
            const p = this._viewport.getPointerVirtual();
            dx = p.x - this._px;
            dy = p.y - this._py;
        }
        const len = Math.hypot(dx, dy) || 1;
        this._dashVx = (dx / len) * 760;
        this._dashVy = (dy / len) * 760;
        this._dashTimer = 0.18;
        this._dashCd = 0.9;
        this._pFacingLeft = this._dashVx < 0;
        this.audio.playBurst();
        VfxDraw.spawnBurst(this._particles, this._px, this._py, 14, '#38BDF8', 220, 5, 0);
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._hitFlash > 0) this._hitFlash -= dt * 3;
        if (this._dashCd > 0) this._dashCd -= dt;
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._viewport.setShake(0, 0);
        }

        // Countdown 35s Arena Survival Wave Timer
        this._waveTimer -= dt;
        if (this._waveTimer <= 0) {
            this._wave++;
            this._waveTimer = 35;
            this._hp = Math.min(this._maxHp, this._hp + 35);
            this.audio.playWaveClear();
            this._floats.push({ x: 640, y: 180, vy: -35, text: `WAVE ${this._wave - 1} 存活! 武器全面强化!`, color: '#38BDF8', size: 32, life: 1.8, maxLife: 1.8 });
        }

        // Player Movement & Cyan Dash Afterimage
        if (this._dashTimer > 0) {
            this._dashTimer -= dt;
            this._ghosts.push({ x: this._px, y: this._py, flipX: this._pFacingLeft, life: 0.32 });
            this._px += this._dashVx * dt;
            this._py += this._dashVy * dt;
        } else {
            let mx = 0, my = 0;
            if (this._keys.has('w') || this._keys.has('arrowup')) my -= 1;
            if (this._keys.has('s') || this._keys.has('arrowdown')) my += 1;
            if (this._keys.has('a') || this._keys.has('arrowleft')) mx -= 1;
            if (this._keys.has('d') || this._keys.has('arrowright')) mx += 1;

            if (mx !== 0 || my !== 0) {
                const len = Math.hypot(mx, my);
                this._px += (mx / len) * 265 * dt;
                this._py += (my / len) * 265 * dt;
                if (mx !== 0) this._pFacingLeft = mx < 0;
            } else if (this._pointerDown) {
                const p = this._viewport.getPointerVirtual();
                const dx = p.x - this._px;
                const dy = p.y - this._py;
                const d = Math.hypot(dx, dy);
                if (d > 14) {
                    this._px += (dx / d) * 265 * dt;
                    this._py += (dy / d) * 265 * dt;
                    this._pFacingLeft = dx < 0;
                }
            }
        }
        // Clamp inside gladiatorial circular floor
        const nx = (this._px - 640) / 530;
        const ny = (this._py - 360) / 280;
        const rad = Math.hypot(nx, ny);
        if (rad > 1) {
            this._px = 640 + (nx / rad) * 530;
            this._py = 360 + (ny / rad) * 280;
        }

        // Spawn reinforcements around perimeter
        this._spawnTimer -= dt;
        if (this._spawnTimer <= 0 && this._enemies.length < 18) {
            this._spawnTimer = Math.max(0.45, 1.15 - this._wave * 0.12);
            const a = Math.random() * Math.PI * 2;
            const r = Math.random();
            const type: EnemyType = r < 0.42 ? 'slime' : r < 0.78 ? 'minotaur' : 'sniper';
            const sx = 640 + Math.cos(a) * (type === 'sniper' ? 560 : 510);
            const sy = 360 + Math.sin(a) * (type === 'sniper' ? 275 : 260);
            const hp = Math.round((type === 'minotaur' ? 54 : type === 'sniper' ? 38 : 24) * (1 + (this._wave - 1) * 0.35));
            this._enemies.push({ type, x: sx, y: sy, vx: 0, vy: 0, hp, maxHp: hp, hitFlash: 0, timer: 1.5, laserAngle: 0, aiming: type === 'sniper' });
        }

        // Fire ALL 6 Orbiting Weapons automatically!
        const orbitR = 165;
        const baseAngles = [-2.35, -1.35, -0.45, 0.55, 2.25, 3.0];
        const dmgScale = 1 + (this._level - 1) * 0.18;

        for (let i = 0; i < 6; i++) {
            const ang = baseAngles[i] + this._time * 0.45;
            const wx = this._px + Math.cos(ang) * orbitR;
            const wy = this._py + Math.sin(ang) * orbitR;
            this._weaponCds[i] -= dt;
            if (this._weaponCds[i] > 0) continue;

            const target = this._nearestEnemy(wx, wy, 480);
            if (i === 0) {
                // Katana: Cyan crescent slash!
                if (target && Math.hypot(target.x - wx, target.y - wy) < 220) {
                    this._weaponCds[0] = 0.62;
                    const ta = Math.atan2(target.y - wx, target.x - wx);
                    this._slashes.push({ x: wx, y: wy, angle: ta, life: 0.25 });
                    for (const e of this._enemies) {
                        if (Math.hypot(e.x - wx, e.y - wy) < 155) this._hurtEnemy(e, Math.round(24 * dmgScale), '#38BDF8');
                    }
                    this.audio.playHit(4, true);
                }
            } else if (i === 1 && target) {
                // Pulse SMG: Rapid cyan bursts
                this._weaponCds[1] = 0.24;
                const ta = Math.atan2(target.y - wy, target.x - wx);
                this._bullets.push({ x: wx, y: wy, vx: Math.cos(ta) * 760, vy: Math.sin(ta) * 760, damage: Math.round(11 * dmgScale), color: '#38BDF8', size: 6, life: 1.1 });
                this.audio.playHit(1, false);
            } else if (i === 2 && target) {
                // Frost Staff: 3-shard ice fan
                this._weaponCds[2] = 0.82;
                const ta = Math.atan2(target.y - wy, target.x - wx);
                for (let k = -1; k <= 1; k++) {
                    const a = ta + k * 0.22;
                    this._bullets.push({ x: wx, y: wy, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, damage: Math.round(14 * dmgScale), color: '#67E8F9', size: 8, life: 1.1 });
                }
                this.audio.playHit(3, false);
            } else if (i === 3 && target) {
                // Tactical Shotgun: 5-pellet golden cone blast
                this._weaponCds[3] = 0.95;
                const ta = Math.atan2(target.y - wy, target.x - wx);
                for (let k = -2; k <= 2; k++) {
                    const a = ta + k * 0.14;
                    this._bullets.push({ x: wx, y: wy, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, damage: Math.round(10 * dmgScale), color: '#FDE047', size: 5.5, life: 0.65 });
                }
                this.audio.playShatter(2, false);
            } else if (i === 4) {
                // Sawblade: Continuous close contact grind!
                this._weaponCds[4] = 0.18;
                for (const e of this._enemies) {
                    if (Math.hypot(e.x - wx, e.y - wy) < 82) {
                        this._hurtEnemy(e, Math.round(14 * dmgScale), '#FB923C');
                        VfxDraw.spawnBurst(this._particles, wx, wy, 5, '#FDE047', 160, 4, 0);
                    }
                }
            } else if (i === 5 && target) {
                // Tesla Coil: Electric chain lightning!
                this._weaponCds[5] = 0.65;
                this._zaps.push({ x1: wx, y1: wy - 20, x2: target.x, y2: target.y, life: 0.26, seed: this._time * 20 });
                this._hurtEnemy(target, Math.round(20 * dmgScale), '#60A5FA');
                const second = this._enemies.find((e) => e !== target && e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) < 185);
                if (second) {
                    this._zaps.push({ x1: target.x, y1: target.y, x2: second.x, y2: second.y, life: 0.26, seed: this._time * 20 + 7 });
                    this._hurtEnemy(second, Math.round(14 * dmgScale), '#60A5FA');
                }
                this.audio.playHit(6, true);
            }
        }

        // Update Enemies
        for (let i = this._enemies.length - 1; i >= 0; i--) {
            const e = this._enemies[i];
            if (e.hitFlash > 0) e.hitFlash -= dt * 4;
            if (e.hp <= 0) {
                this._kills++;
                this._pickups.push({ x: e.x, y: e.y, isCoin: Math.random() < 0.35 });
                VfxDraw.spawnBurst(this._particles, e.x, e.y, 12, e.type === 'slime' ? '#A855F7' : '#EF4444', 180, 5, 0);
                this._enemies.splice(i, 1);
                continue;
            }
            const dx = this._px - e.x;
            const dy = this._py - e.y;
            const d = Math.hypot(dx, dy) || 1;
            if (e.type === 'sniper') {
                e.laserAngle = Math.atan2(dy, dx);
                e.timer -= dt;
                if (e.timer <= 0) {
                    e.timer = 2.6;
                    this._bullets.push({
                        x: e.x,
                        y: e.y,
                        vx: Math.cos(e.laserAngle) * 560,
                        vy: Math.sin(e.laserAngle) * 560,
                        damage: 9,
                        color: '#EF4444',
                        size: 7,
                        life: 2.0,
                        fromEnemy: true,
                    });
                }
            } else {
                const spd = e.type === 'minotaur' ? 115 : 82;
                e.x += (dx / d) * spd * dt;
                e.y += (dy / d) * spd * dt;
                if (d < 42 && this._dashTimer <= 0 && this._hitFlash <= 0) {
                    this._hp = Math.max(10, this._hp - 7);
                    this._hitFlash = 0.55;
                    this._shake = 8;
                    this.audio.playDamageTaken();
                }
            }
        }

        // Update Bullets
        for (let i = this._bullets.length - 1; i >= 0; i--) {
            const b = this._bullets[i];
            b.life -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.fromEnemy) {
                if (Math.hypot(b.x - this._px, b.y - this._py) < 28 && this._dashTimer <= 0) {
                    this._hp = Math.max(10, this._hp - b.damage);
                    this._hitFlash = 0.5;
                    this._shake = 8;
                    this.audio.playDamageTaken();
                    this._bullets.splice(i, 1);
                    continue;
                }
            } else {
                const hit = this._enemies.find((e) => e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 38);
                if (hit) {
                    this._hurtEnemy(hit, b.damage, b.color);
                    this._bullets.splice(i, 1);
                    continue;
                }
            }
            if (b.life <= 0) this._bullets.splice(i, 1);
        }

        // Magnetize XP Gems & Gold Coins
        for (let i = this._pickups.length - 1; i >= 0; i--) {
            const pk = this._pickups[i];
            const dx = this._px - pk.x;
            const dy = this._py - pk.y;
            const d = Math.hypot(dx, dy);
            if (d < 190 && d > 1) {
                pk.x += (dx / d) * 440 * dt;
                pk.y += (dy / d) * 440 * dt;
            }
            if (d < 34) {
                if (pk.isCoin) this._coins += 3;
                else {
                    this._xp += 18;
                    if (this._xp >= this._level * 60) {
                        this._xp = 0;
                        this._level++;
                        this._hp = Math.min(this._maxHp, this._hp + 20);
                        this.audio.playUpgrade(this._level);
                        this._floats.push({ x: this._px, y: this._py - 60, vy: -50, text: `LV.${this._level} 全武器伤害+18%!`, color: '#4ADE80', size: 22, life: 1.2, maxLife: 1.2 });
                    }
                }
                this.audio.playPickup(2);
                this._pickups.splice(i, 1);
            }
        }

        for (let i = this._zaps.length - 1; i >= 0; i--) {
            this._zaps[i].life -= dt;
            if (this._zaps[i].life <= 0) this._zaps.splice(i, 1);
        }
        for (let i = this._slashes.length - 1; i >= 0; i--) {
            this._slashes[i].life -= dt;
            if (this._slashes[i].life <= 0) this._slashes.splice(i, 1);
        }
        for (let i = this._ghosts.length - 1; i >= 0; i--) {
            this._ghosts[i].life -= dt;
            if (this._ghosts[i].life <= 0) this._ghosts.splice(i, 1);
        }

        this._render(dt);
    }

    private _nearestEnemy(x: number, y: number, maxRange: number): ArenaEnemy | null {
        let best: ArenaEnemy | null = null;
        let bestD = maxRange;
        for (const e of this._enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - x, e.y - y);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }

    private _hurtEnemy(e: ArenaEnemy, dmg: number, color: string): void {
        e.hp -= dmg;
        e.hitFlash = 1;
        VfxDraw.spawnBurst(this._particles, e.x, e.y, 5, color, 140, 4, 0);
        this._floats.push({ x: e.x + (Math.random() - 0.5) * 20, y: e.y - 36, vy: -45, text: `${dmg}`, color, size: 18, life: 0.55, maxLife: 0.55 });
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        // 1. Emerald XP Gems & Gold Coins on arena floor
        for (const pk of this._pickups) {
            const bob = Math.sin(this._time * 5 + pk.x) * 3;
            VfxDraw.drawSpriteFit(g, this._atlas, pk.isCoin ? 'gold_coin' : 'xp_gem', pk.x, pk.y + bob, 32, 34);
        }

        // 2. Sniper Red Laser Telegraphs (EXACT signature visual of 06_走位生存六武器.jpg!)
        for (const e of this._enemies) {
            if (e.type !== 'sniper') continue;
            const lx = e.x + Math.cos(e.laserAngle) * 540;
            const ly = e.y + Math.sin(e.laserAngle) * 540;
            VfxDraw.withAlpha(vfx, 0.32, () => {
                vfx.drawLine(e.x, e.y - 6, lx, ly, '#EF4444', 7);
            });
            VfxDraw.withAlpha(vfx, 0.9, () => {
                vfx.drawLine(e.x, e.y - 6, lx, ly, '#FCA5A5', 2);
            });
        }

        // 3. Glowing Cyan Circular Orbit Ring around Hero (EXACT visual centerpiece!)
        const orbitR = 165;
        VfxDraw.withAlpha(vfx, 0.28, () => {
            vfx.drawCircle(this._px, this._py, orbitR, undefined, '#38BDF8', 12);
        });
        VfxDraw.withAlpha(vfx, 0.92, () => {
            vfx.drawCircle(this._px, this._py, orbitR, undefined, '#BAE6FD', 3.5);
        });

        // 4. Translucent Cyan Dash Afterimage Ghosts
        for (const gh of this._ghosts) {
            VfxDraw.drawSpriteFit(vfx, this._atlas, 'knight', gh.x, gh.y, 102, 108, 0, gh.life * 1.4, gh.flipX, '#38BDF8');
        }

        // 5. Enemies + Central Hero Knight + Green HP Bar
        for (const e of this._enemies) {
            const size = e.type === 'minotaur' ? 132 : e.type === 'sniper' ? 112 : 88;
            const bob = Math.abs(Math.sin(this._time * 6 + e.x * 0.02)) * (e.type === 'slime' ? 8 : 3);
            VfxDraw.drawSpriteFit(
                g,
                this._atlas,
                e.type,
                e.x,
                e.y - bob,
                size,
                size,
                0,
                1,
                e.x > this._px && e.type === 'minotaur',
                e.hitFlash > 0.2 ? '#FFFFFF' : null
            );
        }

        const runBob = Math.abs(Math.sin(this._time * 10)) * 4;
        VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            'knight',
            this._px,
            this._py - runBob,
            106,
            114,
            0,
            1,
            this._pFacingLeft,
            this._hitFlash > 0.2 ? '#FF8888' : null
        );
        VfxDraw.drawHpBar(vfx, this._px, this._py - 68, 92, 12, this._hp / this._maxHp, '#38D44C');

        // 6. All 6 Orbiting Weapons mounted cleanly on the Cyan Ring!
        const baseAngles = [-2.35, -1.35, -0.45, 0.55, 2.25, 3.0];
        for (let i = 0; i < 6; i++) {
            const ang = baseAngles[i] + this._time * 0.45;
            const wx = this._px + Math.cos(ang) * orbitR;
            const wy = this._py + Math.sin(ang) * orbitR;
            const spin = i === 4 ? this._time * 14 : i === 5 ? 0 : ang + 0.35;
            VfxDraw.drawSpriteFit(vfx, this._atlas, WEAPON_KEYS[i], wx, wy, 102, 86, spin);
        }

        // 7. Katana Slashes, Tesla Chain Lightning, Bullets
        for (const sl of this._slashes) {
            VfxDraw.withAlpha(vfx, Math.min(1, sl.life * 4), () => {
                VfxDraw.drawSlashArc(vfx, sl.x, sl.y, 76, sl.angle - 1.1, sl.angle + 1.1, '#38BDF8', '#FFFFFF', 14, 22);
            });
        }
        for (const z of this._zaps) {
            VfxDraw.withAlpha(vfx, Math.min(1, z.life * 4), () => {
                VfxDraw.drawLightning(vfx, z.x1, z.y1, z.x2, z.y2, '#38BDF8', '#FFFFFF', 7, 14, z.seed, 4.5);
            });
        }
        for (const b of this._bullets) {
            vfx.drawCircle(b.x, b.y, b.size * 1.6, b.color);
            vfx.drawCircle(b.x, b.y, b.size * 0.7, '#FFFFFF');
        }

        // 8. Top-Center Hourglass Timer ("⏳ 0:35" exact match!)
        const secs = Math.max(0, Math.ceil(this._waveTimer));
        const timeStr = `⏳ 0:${secs < 10 ? '0' : ''}${secs}`;
        VfxDraw.drawText(vfx, timeStr, 640, 18, '900 32px system-ui', '#F8FAFC', '#0A0D14', 5, 'center');
        VfxDraw.drawText(vfx, `WAVE ${this._wave} · LV.${this._level} · 🪙 ${this._coins} · 击杀 ${this._kills}`, 640, 58, '800 16px system-ui', '#BAE6FD', '#0A0D14', 3.5, 'center');
        VfxDraw.drawText(vfx, 'WASD / 按住拖动走位 · Space / 右键冲刺残影 · 六武器自动协同索敌', 640, 684, '800 15px system-ui', '#E2E8F0', '#0A0D14', 3.5, 'center');

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onMouseUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('contextmenu', this._onContextMenu);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
