import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';

interface JellyBlob {
    id: number;
    tier: number; // 0->2, 1->4, 2->8, 3->16, 4->32, 5->64, 6->128, 7->256
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    age: number;
    mergedLock: boolean;
}

interface EnergyBeam {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    life: number;
    maxLife: number;
}

interface TierSpec {
    value: number;
    radius: number;
    fill: string;
    rim: string;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

const JAR_LEFT = 128;
const JAR_RIGHT = 592;
const JAR_TOP = 575;
const JAR_BOTTOM = 1058;
const DANGER_Y = 635;

const TIERS: TierSpec[] = [
    { value: 2, radius: 28, fill: '#4ADE80', rim: '#166534' },
    { value: 4, radius: 34, fill: '#38BDF8', rim: '#0369A1' },
    { value: 8, radius: 41, fill: '#FB923C', rim: '#9A3412' },
    { value: 16, radius: 48, fill: '#F472B6', rim: '#9D174D' },
    { value: 32, radius: 55, fill: '#FACC15', rim: '#A16207' },
    { value: 64, radius: 63, fill: '#A855F7', rim: '#581C87' },
    { value: 128, radius: 71, fill: '#EF4444', rim: '#7F1D1D' },
    { value: 256, radius: 79, fill: '#FDE047', rim: '#B45309' },
];

const BOSS_NAMES = ['紫角史莱姆王', '熔岩果冻暴君', '暗影水晶大魔王', '深渊果冻霸主'];
const BOSS_COLORS = ['#9333EA', '#EA580C', '#0284C7', '#BE123C'];

export class SplashyMergeGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private _atlas = new TextureAtlasManager();

    private _blobs: JellyBlob[] = [];
    private _nextId = 1;
    private _clawX = W * 0.5;
    private _nextTier = 0;
    private _dropCooldown = 0;

    // Boss state
    private _bossWave = 1;
    private _bossHp = 320;
    private _bossMaxHp = 320;
    private _bossFlash = 0;
    private _bossSquash = 0;
    private _bossKills = 0;
    private _score = 0;

    // Boosters
    private _shakeCharges = 2;
    private _bombCharges = 2;
    private _upgradeCharges = 1;

    // Overflow / Game Over
    private _overflowTimer = 0;
    private _gameOver = false;
    private _reviveUsed = false;

    // Juice
    private _time = 0;
    private _shake = 0;
    private _beams: EnergyBeam[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new VerticalViewport(this.root, '#0B1A12');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        void this._atlas.preload({ backdrop: 'assets/textures/backdrop.jpg' });

        this._resetRun();

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        this._atlas.clear();
        this._vp.dispose();
    }

    private _resetRun(): void {
        this._blobs = [];
        this._beams = [];
        this._bossWave = 1;
        this._bossMaxHp = 320;
        this._bossHp = 320;
        this._bossKills = 0;
        this._score = 0;
        this._shakeCharges = 2;
        this._bombCharges = 2;
        this._upgradeCharges = 1;
        this._overflowTimer = 0;
        this._gameOver = false;
        this._reviveUsed = false;
        this._clawX = W * 0.5;
        this._nextTier = 0;
        this._dropCooldown = 0;

        // Seed 3 starter blobs in bottom of jar for instant visual fun
        const starters: Array<{ x: number; tier: number }> = [
            { x: 240, tier: 0 },
            { x: 360, tier: 1 },
            { x: 475, tier: 0 },
        ];
        for (const s of starters) {
            this._blobs.push({
                id: this._nextId++,
                tier: s.tier,
                x: s.x,
                y: JAR_BOTTOM - TIERS[s.tier].radius - 4,
                vx: 0,
                vy: 0,
                r: TIERS[s.tier].radius,
                age: 2,
                mergedLock: false,
            });
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        if (pt.y > 400 && pt.y < 1090 && !this._gameOver) {
            const r = TIERS[this._nextTier].radius;
            this._clawX = Math.max(JAR_LEFT + r + 4, Math.min(JAR_RIGHT - r - 4, pt.x));
        }
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();

        if (this._gameOver) {
            if (!this._reviveUsed && VfxDraw.hitRect(pt.x, pt.y, 120, 725, 480, 82)) {
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._reviveUsed = true;
                        this._gameOver = false;
                        this._overflowTimer = 0;
                        // Remove top 4 highest blobs to give breathing room!
                        this._blobs.sort((a, b) => a.y - b.y);
                        const removed = this._blobs.splice(0, Math.min(4, this._blobs.length));
                        for (const b of removed) {
                            VfxDraw.spawnBurst(this._particles, b.x, b.y, 12, TIERS[b.tier].fill, 200, 7, 180, true);
                        }
                        this._floats.push({ x: W * 0.5, y: 580, vy: -50, text: '✨ 清空顶层继续战斗!', color: '#4ADE80', size: 30, life: 1.2, maxLife: 1.2 });
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 160, 830, 400, 78)) {
                this._resetRun();
                return;
            }
            return;
        }

        // Bottom 3 glossy boosters
        if (VfxDraw.hitRect(pt.x, pt.y, 58, 1110, 182, 124)) {
            this._useShakeBooster();
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 269, 1110, 182, 124)) {
            this._useBombBooster();
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 480, 1110, 182, 124)) {
            this._useUpgradeBooster();
            return;
        }

        // Drop blob from claw!
        if (pt.y >= 320 && pt.y <= 1090 && this._dropCooldown <= 0) {
            const spec = TIERS[this._nextTier];
            this._clawX = Math.max(JAR_LEFT + spec.radius + 4, Math.min(JAR_RIGHT - spec.radius - 4, pt.x));
            this._blobs.push({
                id: this._nextId++,
                tier: this._nextTier,
                x: this._clawX + (Math.random() - 0.5) * 4,
                y: 535,
                vx: 0,
                vy: 140,
                r: spec.radius,
                age: 0,
                mergedLock: false,
            });
            this._dropCooldown = 0.32;
            const roll = Math.random();
            this._nextTier = roll < 0.55 ? 0 : roll < 0.85 ? 1 : 2;
        }
    }

    private _useShakeBooster(): void {
        if (this._shakeCharges <= 0) {
            void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                if (ok) {
                    this._shakeCharges = 2;
                    this._applyJarShake();
                }
            });
            return;
        }
        this._shakeCharges--;
        this._applyJarShake();
    }

    private _applyJarShake(): void {
        this._shake = 16;
        for (const b of this._blobs) {
            b.vx += (Math.random() - 0.5) * 420;
            b.vy -= 260 + Math.random() * 180;
        }
        this._floats.push({ x: W * 0.5, y: 650, vy: -55, text: '📳 狂摇果冻瓶!', color: '#38BDF8', size: 32, life: 0.9, maxLife: 0.9 });
    }

    private _useBombBooster(): void {
        if (this._blobs.length === 0) return;
        if (this._bombCharges <= 0) {
            void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                if (ok) {
                    this._bombCharges = 2;
                    this._applyBombPop();
                }
            });
            return;
        }
        this._bombCharges--;
        this._applyBombPop();
    }

    private _applyBombPop(): void {
        this._blobs.sort((a, b) => a.tier - b.tier);
        const popCount = Math.min(3, this._blobs.length);
        const popped = this._blobs.splice(0, popCount);
        for (const b of popped) {
            VfxDraw.spawnBurst(this._particles, b.x, b.y, 14, TIERS[b.tier].fill, 210, 7, 160, true);
        }
        this._shake = 10;
        this._floats.push({ x: W * 0.5, y: 670, vy: -55, text: `💣 清除 ${popCount} 个小果冻!`, color: '#FB923C', size: 28, life: 0.9, maxLife: 0.9 });
    }

    private _useUpgradeBooster(): void {
        if (this._blobs.length === 0) return;
        if (this._upgradeCharges <= 0) {
            void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                if (ok) {
                    this._upgradeCharges = 1;
                    this._applyUpgrade();
                }
            });
            return;
        }
        this._upgradeCharges--;
        this._applyUpgrade();
    }

    private _applyUpgrade(): void {
        let best = this._blobs[0];
        for (const b of this._blobs) {
            if (b.tier > best.tier && b.tier < TIERS.length - 1) best = b;
        }
        if (best.tier < TIERS.length - 1) {
            best.tier++;
            best.r = TIERS[best.tier].radius;
            this._fireBossAttack(best.x, best.y, TIERS[best.tier].value * 4, TIERS[best.tier].fill);
        }
    }

    private _fireBossAttack(fromX: number, fromY: number, dmg: number, color: string): void {
        const bx = W * 0.5;
        const by = 240;
        this._beams.push({ x1: fromX, y1: fromY, x2: bx, y2: by, color, life: 0.34, maxLife: 0.34 });
        this._bossHp -= dmg;
        this._bossFlash = 0.22;
        this._bossSquash = 0.28;
        this._score += dmg;
        this._shake = Math.min(14, 4 + dmg * 0.05);

        VfxDraw.spawnBurst(this._particles, bx, by, 18, '#FDE047', 250, 8, 200, true);
        this._floats.push({
            x: bx + (Math.random() - 0.5) * 90,
            y: by - 40,
            vy: -75,
            text: `-${dmg}!`,
            color: '#FDE047',
            size: Math.min(44, 26 + dmg * 0.12),
            life: 0.95,
            maxLife: 0.95,
        });

        if (this._bossHp <= 0) {
            this._bossKills++;
            this._bossWave++;
            this._bossMaxHp = Math.round(320 * Math.pow(1.42, this._bossWave - 1));
            this._bossHp = this._bossMaxHp;
            this._shake = 18;
            VfxDraw.spawnBurst(this._particles, bx, by, 36, '#F472B6', 320, 10, 220, true);
            VfxDraw.spawnBurst(this._particles, bx, by, 26, '#FACC15', 280, 8, 220, true);
            this._floats.push({
                x: W * 0.5,
                y: 320,
                vy: -50,
                text: `🏆 击杀史莱姆Boss! 晋级 LV.${this._bossWave}`,
                color: '#4ADE80',
                size: 32,
                life: 1.5,
                maxLife: 1.5,
            });
        }
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.035);
        this._time += clamped;
        if (this._dropCooldown > 0) this._dropCooldown = Math.max(0, this._dropCooldown - clamped);
        if (this._bossFlash > 0) this._bossFlash = Math.max(0, this._bossFlash - clamped);
        if (this._bossSquash > 0) this._bossSquash = Math.max(0, this._bossSquash - clamped * 2.2);

        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 30);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (!this._gameOver) {
            this._stepJarPhysics(clamped);
        }

        for (let i = this._beams.length - 1; i >= 0; i--) {
            this._beams[i].life -= clamped;
            if (this._beams[i].life <= 0) this._beams.splice(i, 1);
        }

        this._render(clamped);
    }

    private _stepJarPhysics(dt: number): void {
        const substeps = 5;
        const sdt = dt / substeps;

        for (let s = 0; s < substeps; s++) {
            for (const b of this._blobs) {
                b.age += sdt;
                b.vy += 1260 * sdt;
                b.x += b.vx * sdt;
                b.y += b.vy * sdt;
                b.vx *= 0.996;
                b.vy *= 0.996;

                // Jar walls & floor containment
                if (b.x - b.r < JAR_LEFT) {
                    b.x = JAR_LEFT + b.r;
                    b.vx = Math.abs(b.vx) * 0.4;
                } else if (b.x + b.r > JAR_RIGHT) {
                    b.x = JAR_RIGHT - b.r;
                    b.vx = -Math.abs(b.vx) * 0.4;
                }
                if (b.y + b.r > JAR_BOTTOM) {
                    b.y = JAR_BOTTOM - b.r;
                    b.vy = -Math.abs(b.vy) * 0.22;
                    b.vx *= 0.92;
                }
            }

            // Pairwise collision + equal-tier merge!
            const merges: Array<[JellyBlob, JellyBlob]> = [];
            for (let i = 0; i < this._blobs.length; i++) {
                const a = this._blobs[i];
                if (a.mergedLock) continue;
                for (let j = i + 1; j < this._blobs.length; j++) {
                    const b = this._blobs[j];
                    if (b.mergedLock) continue;
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const minD = a.r + b.r;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < minD * minD && d2 > 0.0001) {
                        if (a.tier === b.tier && a.tier < TIERS.length - 1) {
                            a.mergedLock = true;
                            b.mergedLock = true;
                            merges.push([a, b]);
                            continue;
                        }
                        const d = Math.sqrt(d2);
                        const overlap = (minD - d) * 0.52;
                        const nx = dx / d;
                        const ny = dy / d;
                        a.x -= nx * overlap;
                        a.y -= ny * overlap;
                        b.x += nx * overlap;
                        b.y += ny * overlap;

                        const rvx = b.vx - a.vx;
                        const rvy = b.vy - a.vy;
                        const vn = rvx * nx + rvy * ny;
                        if (vn < 0) {
                            const imp = -vn * 0.62;
                            a.vx -= nx * imp;
                            a.vy -= ny * imp;
                            b.vx += nx * imp;
                            b.vy += ny * imp;
                        }
                    }
                }
            }

            if (merges.length > 0) {
                const toRemove = new Set<number>();
                for (const [a, b] of merges) {
                    toRemove.add(a.id);
                    toRemove.add(b.id);
                    const nextTier = Math.min(TIERS.length - 1, a.tier + 1);
                    const spec = TIERS[nextTier];
                    const mx = (a.x + b.x) * 0.5;
                    const my = (a.y + b.y) * 0.5;
                    this._blobs.push({
                        id: this._nextId++,
                        tier: nextTier,
                        x: Math.max(JAR_LEFT + spec.radius, Math.min(JAR_RIGHT - spec.radius, mx)),
                        y: Math.min(JAR_BOTTOM - spec.radius, my),
                        vx: (a.vx + b.vx) * 0.25,
                        vy: -140,
                        r: spec.radius,
                        age: 0.5,
                        mergedLock: false,
                    });
                    VfxDraw.spawnBurst(this._particles, mx, my, 16, spec.fill, 210, 7, 180, true);
                    this._fireBossAttack(mx, my, spec.value * 3, spec.fill);
                }
                this._blobs = this._blobs.filter((b) => !toRemove.has(b.id));
            }
        }

        // Check red danger overflow line!
        let overflowing = false;
        for (const b of this._blobs) {
            if (b.age > 1.2 && b.y - b.r < DANGER_Y) {
                overflowing = true;
                break;
            }
        }
        if (overflowing) {
            this._overflowTimer += dt;
            if (this._overflowTimer >= 2.5) {
                this._gameOver = true;
            }
        } else {
            this._overflowTimer = Math.max(0, this._overflowTimer - dt * 1.5);
        }
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Clean mossy garden & empty glass jar backdrop
        if (!this._atlas.drawSprite(g, 'backdrop', W * 0.5, H * 0.5, W, H)) {
            g.drawRect(0, 0, W, H, '#14532D');
            g.drawRect(JAR_LEFT, JAR_TOP, JAR_RIGHT - JAR_LEFT, JAR_BOTTOM - JAR_TOP, '#0F172A', '#BAE6FD', 5);
        }

        // 2. Subtle glass jar interior highlight + red dashed danger line
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawRect(JAR_LEFT, JAR_TOP, JAR_RIGHT - JAR_LEFT, JAR_BOTTOM - JAR_TOP, '#0F172A');
        });
        g.drawRect(JAR_LEFT, JAR_TOP, JAR_RIGHT - JAR_LEFT, JAR_BOTTOM - JAR_TOP, undefined, '#BAE6FD', 4);

        const dangerColor = this._overflowTimer > 0.2 ? '#EF4444' : '#FCA5A5';
        for (let dx = JAR_LEFT + 10; dx < JAR_RIGHT - 12; dx += 26) {
            g.drawLine(dx, DANGER_Y, dx + 14, DANGER_Y, dangerColor, this._overflowTimer > 0.2 ? 4 : 2.5);
        }

        // 3. Slime Boss on mossy pedestal!
        this._drawBoss(g);

        // 4. Mechanical Claw & Drop Guide Line
        const spec = TIERS[this._nextTier];
        VfxDraw.withAlpha(g, 0.55, () => {
            for (let dy = 560; dy < JAR_BOTTOM - 20; dy += 24) {
                g.drawCircle(this._clawX, dy, 3.5, '#FFFFFF');
            }
        });
        // Claw arm
        g.drawRect(this._clawX - 8, 435, 16, 62, '#94A3B8', '#0F172A', 2.5);
        g.drawLine(this._clawX - 24, 512, this._clawX, 492, '#CBD5E1', 6);
        g.drawLine(this._clawX + 24, 512, this._clawX, 492, '#CBD5E1', 6);
        if (this._dropCooldown <= 0 && !this._gameOver) {
            this._drawJellyBlob(g, this._clawX, 532, spec.radius, this._nextTier);
        }

        // 5. All Jelly Blobs inside the jar
        for (const b of this._blobs) {
            this._drawJellyBlob(g, b.x, b.y, b.r, b.tier);
        }

        // 6. Blazing Golden-Pink Star Energy Beams shooting up into Boss!
        for (const beam of this._beams) {
            const ratio = beam.life / beam.maxLife;
            VfxDraw.withAlpha(g, ratio * 0.65, () => {
                g.drawLine(beam.x1, beam.y1, beam.x2, beam.y2, beam.color, 26 * ratio);
            });
            g.drawLine(beam.x1, beam.y1, beam.x2, beam.y2, '#FDE047', 12 * ratio);
            g.drawLine(beam.x1, beam.y1, beam.x2, beam.y2, '#FFFFFF', 5 * ratio);
        }

        // 7. Particles & floats
        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        // 8. Top Boss HP Bar & Score HUD
        VfxDraw.withAlpha(g, 0.75, () => {
            g.drawRect(22, 20, W - 44, 96, '#0F172A');
        });
        g.drawRect(22, 20, W - 44, 96, undefined, '#F472B6', 3);
        const bossName = BOSS_NAMES[(this._bossWave - 1) % BOSS_NAMES.length];
        VfxDraw.drawText(
            g,
            `👾 LV.${this._bossWave} ${bossName}   |   🏆 击杀 ${this._bossKills}`,
            W * 0.5,
            30,
            '900 22px system-ui, sans-serif',
            '#FFFFFF',
            '#0F172A',
            4,
            'center'
        );
        VfxDraw.drawHpBar(g, W * 0.5, 84, 560, 26, this._bossHp / this._bossMaxHp, '#EF4444', '#1E293B', '#FFFFFF');
        VfxDraw.drawText(
            g,
            `${Math.max(0, Math.ceil(this._bossHp))} / ${this._bossMaxHp} HP`,
            W * 0.5,
            72,
            '900 18px system-ui, sans-serif',
            '#FFFFFF',
            '#0F172A',
            3.5,
            'center'
        );

        if (this._overflowTimer > 0.2) {
            VfxDraw.drawText(
                g,
                `⚠️ 瓶口即将溢出! ${(2.5 - this._overflowTimer).toFixed(1)}s`,
                W * 0.5,
                602,
                '900 26px system-ui, sans-serif',
                '#FCA5A5',
                '#7F1D1D',
                4,
                'center'
            );
        }

        // 9. Bottom 3 Glossy Boosters
        VfxDraw.drawButton(
            g,
            58,
            1110,
            182,
            124,
            this._shakeCharges > 0 ? `📳 摇晃 (${this._shakeCharges})` : '🎬 摇晃',
            '#0284C7',
            '#BAE6FD',
            '#FFFFFF',
            22
        );
        VfxDraw.drawButton(
            g,
            269,
            1110,
            182,
            124,
            this._bombCharges > 0 ? `💣 清小 (${this._bombCharges})` : '🎬 清小',
            '#EA580C',
            '#FED7AA',
            '#FFFFFF',
            22
        );
        VfxDraw.drawButton(
            g,
            480,
            1110,
            182,
            124,
            this._upgradeCharges > 0 ? `👑 升级 (${this._upgradeCharges})` : '🎬 升级',
            '#9333EA',
            '#E9D5FF',
            '#FFFFFF',
            22
        );

        // 10. Game Over Overlay
        if (this._gameOver) {
            VfxDraw.withAlpha(g, 0.76, () => {
                g.drawRect(0, 0, W, H, '#090D16');
            });
            g.drawRect(78, 360, 564, 585, '#1E1B4B', '#F472B6', 4);
            VfxDraw.drawText(g, '🫧 果冻溢出啦!', W * 0.5, 405, '900 48px system-ui, sans-serif', '#FBCFE8', '#0F172A', 6, 'center');
            VfxDraw.drawText(g, `击败 Boss: ${this._bossKills} 只  |  总伤害: ${this._score}`, W * 0.5, 505, '900 28px system-ui, sans-serif', '#FDE047', '#0F172A', 4, 'center');
            if (!this._reviveUsed) {
                VfxDraw.drawButton(g, 120, 725, 480, 82, '🎬 看激励视频 清空顶层复活', '#16A34A', '#BBF7D0', '#FFFFFF', 24);
            }
            VfxDraw.drawButton(g, 160, 830, 400, 78, '🔄 重新挑战', '#EC4899', '#FBCFE8', '#FFFFFF', 28);
        }
    }

    private _drawBoss(g: Laya.Graphics): void {
        const bx = W * 0.5;
        const bob = Math.sin(this._time * 3.8) * 7;
        const by = 248 + bob;
        const sx = 1 + this._bossSquash * 0.45;
        const sy = 1 - this._bossSquash * 0.35;
        const rx = 86 * sx;
        const ry = 70 * sy;
        const baseColor = this._bossFlash > 0 ? '#FFFFFF' : BOSS_COLORS[(this._bossWave - 1) % BOSS_COLORS.length];

        // Ground shadow
        VfxDraw.withAlpha(g, 0.4, () => {
            g.drawCircle(bx, 316, 76, '#0F172A');
        });

        // Cute devil horns
        g.drawPoly(0, 0, [bx - 56, by - 46, bx - 78, by - 94, bx - 24, by - 58], '#FACC15', '#78350F', 3);
        g.drawPoly(0, 0, [bx + 56, by - 46, bx + 78, by - 94, bx + 24, by - 58], '#FACC15', '#78350F', 3);

        // Plump slime silhouette
        const poly: number[] = [];
        for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const pinch = Math.sin(a) < 0 ? 0.92 : 1.08;
            poly.push(bx + Math.cos(a) * rx * pinch, by + Math.sin(a) * ry);
        }
        g.drawPoly(0, 0, poly, baseColor, '#1E1B4B', 4.5);

        // Specular shine
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawCircle(bx - 32, by - 28, 16, '#FFFFFF');
        });

        // Angry glowing yellow eyes
        g.drawCircle(bx - 26, by - 4, 14, '#FEF08A', '#0F172A', 3);
        g.drawCircle(bx + 26, by - 4, 14, '#FEF08A', '#0F172A', 3);
        g.drawCircle(bx - 24, by - 2, 6, '#7F1D1D');
        g.drawCircle(bx + 24, by - 2, 6, '#7F1D1D');
        // Angry eyebrows
        g.drawLine(bx - 42, by - 22, bx - 10, by - 12, '#0F172A', 5);
        g.drawLine(bx + 42, by - 22, bx + 10, by - 12, '#0F172A', 5);
        // Grumpy mouth with fangs
        g.drawRect(bx - 24, by + 22, 48, 14, '#450A0A', '#0F172A', 2.5);
        g.drawPoly(0, 0, [bx - 16, by + 22, bx - 10, by + 33, bx - 4, by + 22], '#FFFFFF');
        g.drawPoly(0, 0, [bx + 4, by + 22, bx + 10, by + 33, bx + 16, by + 22], '#FFFFFF');
    }

    private _drawJellyBlob(g: Laya.Graphics, x: number, y: number, r: number, tier: number): void {
        const spec = TIERS[tier];
        g.drawCircle(x, y, r, spec.fill, spec.rim, 3.5);

        // Glossy jelly highlight
        VfxDraw.withAlpha(g, 0.42, () => {
            g.drawCircle(x - r * 0.3, y - r * 0.32, r * 0.24, '#FFFFFF');
        });

        // Kawaii smiling eyes
        const er = Math.max(3.5, r * 0.12);
        g.drawCircle(x - r * 0.26, y - r * 0.14, er, '#0F172A');
        g.drawCircle(x + r * 0.26, y - r * 0.14, er, '#0F172A');
        g.drawCircle(x - r * 0.26 - 1.5, y - r * 0.14 - 1.5, er * 0.38, '#FFFFFF');
        g.drawCircle(x + r * 0.26 - 1.5, y - r * 0.14 - 1.5, er * 0.38, '#FFFFFF');

        // Bold value number
        const fontSz = Math.round(Math.max(18, r * 0.56));
        VfxDraw.drawText(
            g,
            `${spec.value}`,
            x,
            y + r * 0.04,
            `900 ${fontSz}px system-ui, sans-serif`,
            '#FFFFFF',
            spec.rim,
            4,
            'center'
        );

        // Tiny golden crown on 64+ blobs!
        if (spec.value >= 64) {
            const cy = y - r - 4;
            g.drawPoly(
                0,
                0,
                [x - 16, cy + 8, x - 18, cy - 8, x - 6, cy, x, cy - 12, x + 6, cy, x + 18, cy - 8, x + 16, cy + 8],
                '#FACC15',
                '#92400E',
                2
            );
        }
    }
}
