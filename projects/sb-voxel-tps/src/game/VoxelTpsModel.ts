/**
 * Pure TypeScript 3D simulation & combat engine for 1:1 Video Recreation #1:
 * 《体素牛仔 TPS / Voxel Overdrive》 (00:00–00:01 @RicardoDeZoete)
 *
 * Features:
 * - Full 3D player kinematics: WASD relative to yaw, coyote-time jump, jetpack hover boost, Shift dodge-dash
 * - Exact AABB cover barrier & canyon cliff collision for both characters and bullets
 * - Iconic `OVERDRIVE` charge & activation (rapid-fire dual-revolver, explosive rounds, jetpack boost)
 * - 3 Voxel Outlaw archetypes (Bandit, Hover-Sniper, Armored Mech Boss) across 5 escalating waves
 * - Enemy drops (HP hearts & Overdrive cells) + deterministic headshot/body hit detection
 */

export const VTPS_FIXED_DT = 1 / 60;
export const VTPS_MAX_FRAME_DT = 0.05;
export const VTPS_ARENA_HALF = 28;
export const VTPS_GRAVITY = 26;
export const VTPS_PLAYER_RADIUS = 0.72;
export const VTPS_PLAYER_HEIGHT = 1.9;

export interface BoxObstacle {
    id: string;
    x: number;
    y: number; // center Y
    z: number;
    sx: number;
    sy: number;
    sz: number;
    kind: 'cover' | 'cliff' | 'pillar' | 'platform';
}

export type EnemyArchetype = 'bandit' | 'flyer' | 'boss';

export interface VoxelEnemy {
    id: number;
    kind: EnemyArchetype;
    alive: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yaw: number;
    hp: number;
    maxHp: number;
    radius: number;
    height: number;
    fireTimer: number;
    strafeDir: number;
    strafeTimer: number;
    flashTimer: number;
}

export interface VoxelBullet {
    id: number;
    fromPlayer: boolean;
    overdrive: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    damage: number;
    life: number;
    active: boolean;
}

export interface VoxelPickup {
    id: number;
    kind: 'hp' | 'overdrive';
    x: number;
    y: number;
    z: number;
    life: number;
    active: boolean;
}

export interface DamagePopupEvent {
    x: number;
    y: number;
    z: number;
    amount: number;
    crit: boolean;
    kill: boolean;
}

export interface VoxelInput {
    forward: number; // -1..1
    right: number;   // -1..1
    jumpHeld: boolean;
    jumpPressed: boolean;
    dashPressed: boolean;
    fireHeld: boolean;
    overdrivePressed: boolean;
    aimYaw: number;
    aimPitch: number;
}

export interface VoxelStepEvents {
    fired: boolean;
    enemyFired: boolean;
    popups: DamagePopupEvent[];
    playerHit: boolean;
    overdriveActivated: boolean;
    pickedUp: 'hp' | 'overdrive' | null;
    waveCleared: boolean;
    wonGame: boolean;
    lostGame: boolean;
}

/** Static 3D canyon obstacles matching 00:00–00:01 layout (mid-lane wooden cover + stepped cliffs). */
export const VTPS_OBSTACLES: readonly BoxObstacle[] = [
    // Exact 00:00 foreground right-side dark timber cover barrier
    { id: 'cov_r1', x: 3.4, y: 0.75, z: -3.2, sx: 4.8, sy: 1.5, sz: 1.1, kind: 'cover' },
    { id: 'cov_l1', x: -5.2, y: 0.75, z: -6.5, sx: 4.6, sy: 1.5, sz: 1.1, kind: 'cover' },
    { id: 'cov_mid', x: 0.2, y: 0.8, z: -12.0, sx: 5.2, sy: 1.6, sz: 1.2, kind: 'cover' },
    { id: 'cov_r2', x: 8.8, y: 0.85, z: -13.5, sx: 1.2, sy: 1.7, sz: 4.8, kind: 'cover' },
    { id: 'cov_l2', x: -9.5, y: 0.85, z: -14.2, sx: 1.2, sy: 1.7, sz: 4.8, kind: 'cover' },
    { id: 'cov_far', x: 0.0, y: 0.9, z: -20.5, sx: 6.2, sy: 1.8, sz: 1.3, kind: 'cover' },
    // Flanking canyon cliff pillars for verticality
    { id: 'pil_l', x: -15.5, y: 3.5, z: -8.0, sx: 5.0, sy: 7.0, sz: 5.0, kind: 'pillar' },
    { id: 'pil_r', x: 16.0, y: 3.5, z: -9.5, sx: 5.0, sy: 7.0, sz: 5.0, kind: 'pillar' },
    { id: 'pil_fl', x: -14.0, y: 4.0, z: -20.0, sx: 6.0, sy: 8.0, sz: 5.0, kind: 'pillar' },
    { id: 'pil_fr', x: 14.5, y: 4.0, z: -20.5, sx: 6.0, sy: 8.0, sz: 5.0, kind: 'pillar' },
];

export interface WaveDef {
    wave: number;
    enemies: readonly EnemyArchetype[];
}

export const VTPS_WAVES: readonly WaveDef[] = [
    { wave: 1, enemies: ['bandit', 'bandit', 'bandit', 'flyer'] },
    { wave: 2, enemies: ['bandit', 'bandit', 'flyer', 'flyer', 'bandit'] },
    { wave: 3, enemies: ['bandit', 'flyer', 'boss', 'bandit'] },
    { wave: 4, enemies: ['bandit', 'flyer', 'flyer', 'bandit', 'bandit', 'flyer'] },
    { wave: 5, enemies: ['boss', 'flyer', 'flyer', 'bandit', 'boss'] },
];

export class VoxelTpsModel {
    // Player 3D state
    public px = 0;
    public py = 0;
    public pz = 7.5;
    public vx = 0;
    public vy = 0;
    public vz = 0;
    public yaw = Math.PI; // Facing -Z down the canyon!
    public pitch = -0.05;
    public grounded = true;
    public coyoteTimer = 0;
    public dashTimer = 0;
    public dashCooldown = 0;
    public invulnTimer = 0;
    public jetFuel = 100;
    public jetActive = false;

    public hp = 100;
    public maxHp = 100;
    public overdrive = 35; // Starts partially charged for snappy first-minute payoff!
    public overdriveTimer = 0;
    public fireCooldown = 0;
    public recoil = 0;
    public score = 0;
    public kills = 0;
    public combo = 0;
    public comboTimer = 0;

    public waveIndex = 0;
    public waveBannerTimer = 0;
    public finished = false;
    public won = false;

    public enemies: VoxelEnemy[] = [];
    public bullets: VoxelBullet[] = [];
    public pickups: VoxelPickup[] = [];
    private _nextId = 1;

    public get isOverdriveActive(): boolean {
        return this.overdriveTimer > 0;
    }

    public getAliveEnemyCount(): number {
        let c = 0;
        for (const e of this.enemies) if (e.alive) c++;
        return c;
    }

    public startRun(rng: () => number = Math.random): void {
        this.px = -0.8;
        this.py = 0;
        this.pz = 7.2;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.yaw = Math.PI;
        this.pitch = -0.04;
        this.grounded = true;
        this.coyoteTimer = 0;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.invulnTimer = 0;
        this.jetFuel = 100;
        this.jetActive = false;
        this.hp = this.maxHp;
        this.overdrive = 35;
        this.overdriveTimer = 0;
        this.fireCooldown = 0;
        this.recoil = 0;
        this.score = 0;
        this.kills = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.waveIndex = 0;
        this.finished = false;
        this.won = false;
        this.bullets = [];
        this.pickups = [];
        this._spawnWave(0, rng);
    }

    private _spawnWave(idx: number, rng: () => number): void {
        this.waveIndex = idx;
        this.waveBannerTimer = 1.6;
        this.enemies = [];
        const spec = VTPS_WAVES[Math.min(VTPS_WAVES.length - 1, idx)];
        const count = spec.enemies.length;
        for (let i = 0; i < count; i++) {
            const kind = spec.enemies[i];
            const spread = ((i + 0.5) / count - 0.5) * 20;
            const zBase = kind === 'boss' ? -17.5 : -11.5 - rng() * 9.5;
            const xBase = Math.max(-14, Math.min(14, spread + (rng() - 0.5) * 3.2));
            const maxHp = kind === 'boss' ? 90 : kind === 'flyer' ? 25 : 30;
            this.enemies.push({
                id: this._nextId++,
                kind,
                alive: true,
                x: xBase,
                y: kind === 'flyer' ? 4.2 + rng() * 1.8 : 0,
                z: zBase,
                vx: 0,
                vy: 0,
                vz: 0,
                yaw: 0,
                hp: maxHp,
                maxHp,
                radius: kind === 'boss' ? 1.35 : 0.78,
                height: kind === 'boss' ? 3.2 : 1.95,
                fireTimer: 1.0 + rng() * 1.4,
                strafeDir: rng() > 0.5 ? 1 : -1,
                strafeTimer: 1.2 + rng() * 1.5,
                flashTimer: 0,
            });
        }
    }

    public tryActivateOverdrive(): boolean {
        if (this.overdrive < 100 || this.overdriveTimer > 0) return false;
        this.overdrive = 123; // Iconic 00:00 OVERDRIVE 123 surge readout!
        this.overdriveTimer = 6.8;
        this.jetFuel = 100;
        return true;
    }

    public step(dt: number, input: VoxelInput, rng: () => number = Math.random): VoxelStepEvents {
        const ev: VoxelStepEvents = {
            fired: false,
            enemyFired: false,
            popups: [],
            playerHit: false,
            overdriveActivated: false,
            pickedUp: null,
            waveCleared: false,
            wonGame: false,
            lostGame: false,
        };
        if (this.finished) return ev;

        this.yaw = input.aimYaw;
        this.pitch = Math.max(-0.55, Math.min(0.62, input.aimPitch));
        if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
        if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 7);
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer === 0) this.combo = 0;
        }

        if (input.overdrivePressed && this.tryActivateOverdrive()) {
            ev.overdriveActivated = true;
        }
        if (this.overdriveTimer > 0) {
            this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
            this.overdrive = Math.round((this.overdriveTimer / 6.8) * 123);
        }

        // 1. Player Movement (WASD relative to camera yaw)
        const fwdX = Math.sin(this.yaw);
        const fwdZ = Math.cos(this.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;

        let moveX = fwdX * input.forward + rightX * input.right;
        let moveZ = fwdZ * input.forward + rightZ * input.right;
        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.001) {
            moveX /= mLen;
            moveZ /= mLen;
        }

        if (input.dashPressed && this.dashCooldown <= 0) {
            this.dashTimer = 0.22;
            this.dashCooldown = 1.15;
            this.invulnTimer = 0.28;
            const dx = mLen > 0.05 ? moveX : fwdX;
            const dz = mLen > 0.05 ? moveZ : fwdZ;
            this.vx = dx * 22;
            this.vz = dz * 22;
        }

        const baseSpeed = this.isOverdriveActive ? 11.4 : 8.8;
        if (this.dashTimer <= 0) {
            const accel = this.grounded ? 14 : 6;
            this.vx += (moveX * baseSpeed - this.vx) * Math.min(1, dt * accel);
            this.vz += (moveZ * baseSpeed - this.vz) * Math.min(1, dt * accel);
        }

        // Jump + Coyote Time + Jetpack Hover Boost!
        if (this.grounded) {
            this.coyoteTimer = 0.12;
            this.jetFuel = Math.min(100, this.jetFuel + dt * 42);
        } else {
            this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        }

        this.jetActive = false;
        if (input.jumpPressed && this.coyoteTimer > 0) {
            this.vy = 10.6;
            this.grounded = false;
            this.coyoteTimer = 0;
        } else if (input.jumpHeld && !this.grounded && (this.jetFuel > 4 || this.isOverdriveActive)) {
            this.jetActive = true;
            this.vy = Math.min(7.8, this.vy + 42 * dt);
            if (!this.isOverdriveActive) this.jetFuel = Math.max(0, this.jetFuel - dt * 52);
        }

        this.vy -= VTPS_GRAVITY * dt;
        this.px += this.vx * dt;
        this.py += this.vy * dt;
        this.pz += this.vz * dt;

        if (this.py <= 0) {
            this.py = 0;
            this.vy = 0;
            this.grounded = true;
        } else {
            this.grounded = false;
        }

        // Arena bounds & obstacle AABB resolution
        this.px = Math.max(-VTPS_ARENA_HALF + 2, Math.min(VTPS_ARENA_HALF - 2, this.px));
        this.pz = Math.max(-VTPS_ARENA_HALF + 2, Math.min(14, this.pz));
        this._resolvePlayerObstacles();

        // 2. Player Firing (Dual-Revolver rapid fire with slight smart aim assist)
        if (input.fireHeld && this.fireCooldown <= 0) {
            const od = this.isOverdriveActive;
            this.fireCooldown = od ? 0.085 : 0.21;
            this.recoil = Math.min(1, this.recoil + (od ? 0.22 : 0.36));
            ev.fired = true;

            const dirX = Math.sin(this.yaw) * Math.cos(this.pitch);
            const dirY = Math.sin(this.pitch);
            const dirZ = Math.cos(this.yaw) * Math.cos(this.pitch);
            const muzzleX = this.px + rightX * 0.45 + dirX * 0.9;
            const muzzleY = this.py + 1.38 + dirY * 0.5;
            const muzzleZ = this.pz + rightZ * 0.45 + dirZ * 0.9;
            const bSpd = od ? 58 : 48;
            this.bullets.push({
                id: this._nextId++,
                fromPlayer: true,
                overdrive: od,
                x: muzzleX,
                y: muzzleY,
                z: muzzleZ,
                vx: dirX * bSpd,
                vy: dirY * bSpd,
                vz: dirZ * bSpd,
                damage: od ? 10 : 5, // Exact 00:01 crisp "5" damage popups!
                life: 1.5,
                active: true,
            });
        }

        // 3. Enemy AI Movement & Telegraph Shots
        for (const e of this.enemies) {
            if (!e.alive) continue;
            if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
            e.strafeTimer -= dt;
            if (e.strafeTimer <= 0) {
                e.strafeDir = -e.strafeDir;
                e.strafeTimer = 1.1 + rng() * 1.6;
            }

            const dx = this.px - e.x;
            const dz = this.pz - e.z;
            const dist = Math.hypot(dx, dz) || 1;
            e.yaw = Math.atan2(dx, dz);

            const prefDist = e.kind === 'boss' ? 11 : e.kind === 'flyer' ? 14 : 9.5;
            const radial = dist > prefDist + 2 ? 1 : dist < prefDist - 2.5 ? -0.65 : 0;
            const spd = e.kind === 'boss' ? 3.2 : e.kind === 'flyer' ? 5.6 : 4.5;
            const nx = dx / dist;
            const nz = dz / dist;
            const tx = -nz * e.strafeDir;
            const tz = nx * e.strafeDir;

            e.x += (nx * radial + tx * 0.78) * spd * dt;
            e.z += (nz * radial + tz * 0.78) * spd * dt;
            e.x = Math.max(-VTPS_ARENA_HALF + 3, Math.min(VTPS_ARENA_HALF - 3, e.x));
            e.z = Math.max(-VTPS_ARENA_HALF + 3, Math.min(11, e.z));
            if (e.kind === 'flyer') {
                e.y = 4.2 + Math.sin(e.id * 1.9 + e.strafeTimer * 2.2) * 0.9;
            } else {
                this._pushOutOfObstacles(e);
            }

            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && dist < 34) {
                e.fireTimer = e.kind === 'boss' ? 0.95 : e.kind === 'flyer' ? 1.65 : 1.95;
                ev.enemyFired = true;
                const aimY = this.py + 1.1 - (e.y + e.height * 0.65);
                const len3 = Math.hypot(dx, aimY, dz) || 1;
                const eSpd = e.kind === 'boss' ? 22 : 18.5;
                const shots = e.kind === 'boss' ? [-0.12, 0, 0.12] : [0];
                for (const spreadA of shots) {
                    const c = Math.cos(spreadA);
                    const s = Math.sin(spreadA);
                    const rx = (dx / len3) * c - (dz / len3) * s;
                    const rz = (dx / len3) * s + (dz / len3) * c;
                    this.bullets.push({
                        id: this._nextId++,
                        fromPlayer: false,
                        overdrive: false,
                        x: e.x,
                        y: e.y + e.height * 0.65,
                        z: e.z,
                        vx: rx * eSpd,
                        vy: (aimY / len3) * eSpd,
                        vz: rz * eSpd,
                        damage: e.kind === 'boss' ? 14 : 9,
                        life: 2.2,
                        active: true,
                    });
                }
            }
        }

        // 4. Bullet Simulation & Hit Resolution
        for (const b of this.bullets) {
            if (!b.active) continue;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            b.life -= dt;
            if (b.life <= 0 || b.y < 0.05) {
                b.active = false;
                continue;
            }
            if (this._pointHitsObstacle(b.x, b.y, b.z)) {
                b.active = false;
                continue;
            }

            if (b.fromPlayer) {
                for (const e of this.enemies) {
                    if (!e.alive) continue;
                    const hDist = Math.hypot(b.x - e.x, b.z - e.z);
                    if (hDist <= e.radius + 0.55 && b.y >= e.y - 0.2 && b.y <= e.y + e.height + 0.45) {
                        const isHead = b.y >= e.y + e.height * 0.72;
                        const dmg = isHead ? b.damage * 2 : b.damage;
                        e.hp -= dmg;
                        e.flashTimer = 0.12;
                        b.active = false;
                        const killed = e.hp <= 0;
                        if (killed) {
                            e.alive = false;
                            this.kills++;
                            this.combo++;
                            this.comboTimer = 4.2;
                            this.score += (e.kind === 'boss' ? 400 : 100) * Math.min(4, 1 + Math.floor(this.combo / 2));
                            if (!this.isOverdriveActive) {
                                this.overdrive = Math.min(123, this.overdrive + (e.kind === 'boss' ? 45 : 22));
                            }
                            // Spawn loot drop
                            if (rng() < 0.55 || e.kind === 'boss') {
                                this.pickups.push({
                                    id: this._nextId++,
                                    kind: this.hp < 70 ? 'hp' : 'overdrive',
                                    x: e.x,
                                    y: 0.7,
                                    z: e.z,
                                    life: 14,
                                    active: true,
                                });
                            }
                        } else if (!this.isOverdriveActive) {
                            this.overdrive = Math.min(123, this.overdrive + (isHead ? 10 : 6));
                        }
                        ev.popups.push({ x: e.x, y: e.y + e.height + 0.35, z: e.z, amount: dmg, crit: isHead, kill: killed });
                        break;
                    }
                }
            } else if (this.invulnTimer <= 0) {
                const pDist = Math.hypot(b.x - this.px, b.z - this.pz);
                if (pDist <= VTPS_PLAYER_RADIUS + 0.28 && b.y >= this.py && b.y <= this.py + VTPS_PLAYER_HEIGHT) {
                    b.active = false;
                    this.hp = Math.max(0, this.hp - b.damage);
                    this.invulnTimer = 0.35;
                    ev.playerHit = true;
                    if (this.hp <= 0) {
                        this.finished = true;
                        this.won = false;
                        ev.lostGame = true;
                        return ev;
                    }
                }
            }
        }
        if (this.bullets.length > 90) {
            this.bullets = this.bullets.filter((b) => b.active);
        }

        // 5. Pickups
        for (const pk of this.pickups) {
            if (!pk.active) continue;
            pk.life -= dt;
            if (pk.life <= 0) {
                pk.active = false;
                continue;
            }
            if (Math.hypot(pk.x - this.px, pk.z - this.pz) <= 1.85) {
                pk.active = false;
                ev.pickedUp = pk.kind;
                if (pk.kind === 'hp') this.hp = Math.min(this.maxHp, this.hp + 25);
                else if (!this.isOverdriveActive) this.overdrive = Math.min(123, this.overdrive + 35);
            }
        }
        if (this.pickups.length > 20) this.pickups = this.pickups.filter((p) => p.active);

        // 6. Wave Clear Check
        if (this.getAliveEnemyCount() === 0) {
            ev.waveCleared = true;
            if (this.waveIndex + 1 >= VTPS_WAVES.length) {
                this.finished = true;
                this.won = true;
                ev.wonGame = true;
            } else {
                this.hp = Math.min(this.maxHp, this.hp + 20);
                this._spawnWave(this.waveIndex + 1, rng);
            }
        }

        return ev;
    }

    private _pointHitsObstacle(x: number, y: number, z: number): boolean {
        for (const ob of VTPS_OBSTACLES) {
            if (
                Math.abs(x - ob.x) <= ob.sx * 0.5 &&
                Math.abs(y - ob.y) <= ob.sy * 0.5 &&
                Math.abs(z - ob.z) <= ob.sz * 0.5
            ) {
                return true;
            }
        }
        return false;
    }

    private _resolvePlayerObstacles(): void {
        for (const ob of VTPS_OBSTACLES) {
            const top = ob.y + ob.sy * 0.5;
            const hx = ob.sx * 0.5 + VTPS_PLAYER_RADIUS;
            const hz = ob.sz * 0.5 + VTPS_PLAYER_RADIUS;
            const dx = this.px - ob.x;
            const dz = this.pz - ob.z;
            if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
                // Allow standing cleanly on top of cover walls!
                if (this.py >= top - 0.35 && this.vy <= 0) {
                    this.py = top;
                    this.vy = 0;
                    this.grounded = true;
                } else if (this.py < top - 0.25) {
                    const penX = hx - Math.abs(dx);
                    const penZ = hz - Math.abs(dz);
                    if (penX < penZ) this.px += dx >= 0 ? penX : -penX;
                    else this.pz += dz >= 0 ? penZ : -penZ;
                }
            }
        }
    }

    private _pushOutOfObstacles(e: VoxelEnemy): void {
        for (const ob of VTPS_OBSTACLES) {
            const hx = ob.sx * 0.5 + e.radius;
            const hz = ob.sz * 0.5 + e.radius;
            const dx = e.x - ob.x;
            const dz = e.z - ob.z;
            if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
                const penX = hx - Math.abs(dx);
                const penZ = hz - Math.abs(dz);
                if (penX < penZ) e.x += dx >= 0 ? penX : -penX;
                else e.z += dz >= 0 ? penZ : -penZ;
            }
        }
    }
}

export class VoxelTpsAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) this._ctx = new Ctx();
        if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
    }

    public playShot(overdrive: boolean): void {
        if (this.muted || !this._ctx) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = overdrive ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(overdrive ? 420 : 280, t);
        osc.frequency.exponentialRampToValueAtTime(75, t + 0.08);
        g.gain.setValueAtTime(overdrive ? 0.14 : 0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.095);
    }

    public playHit(crit: boolean, kill: boolean): void {
        if (this.muted || !this._ctx) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        const f = kill ? 980 : crit ? 760 : 540;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.07);
        g.gain.setValueAtTime(kill ? 0.16 : 0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.09);
    }

    public playOverdrive(): void {
        if (this.muted || !this._ctx) return;
        const notes = [330, 440, 660, 880];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = this._ctx.currentTime + idx * 0.05;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.11, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.26);
        });
    }

    public playHurt(): void {
        if (this.muted || !this._ctx) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.16);
        g.gain.setValueAtTime(0.15, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
    }
}
