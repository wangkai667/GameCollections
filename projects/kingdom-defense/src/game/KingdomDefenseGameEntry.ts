import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import { BuildSiteState, EnemyArchetype, KingdomModel } from './models/KingdomModel';

interface RaiderUnit {
    archetype: EnemyArchetype;
    x: number;
    y: number;
    facingAngle: number;
    hp: number;
    maxHp: number;
    hitFlash: number;
    stunTimer: number;
    speed: number;
}

interface MilitiaAlly {
    x: number;
    y: number;
    homeX: number;
    homeY: number;
    atkCd: number;
}

interface GoldenArrow {
    x: number;
    y: number;
    vx: number;
    vy: number;
    damage: number;
    fiery: boolean;
    pierce: boolean;
    life: number;
}

interface SlashEffect {
    x: number;
    y: number;
    angle: number;
    life: number;
    maxLife: number;
}

const SAVE_KEY = 'kingdom_defense_save_v1';
const PORTALS = [
    { x: 1102, y: 128 },
    { x: 1136, y: 365 },
];

export class KingdomDefenseGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private readonly _model = new KingdomModel();
    private _enemies: RaiderUnit[] = [];
    private _militia: MilitiaAlly[] = [];
    private _arrows: GoldenArrow[] = [];
    private _slashes: SlashEffect[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];
    private _spawnQueue: EnemyArchetype[] = [];

    private _keys = new Set<string>();
    private _time = 0;
    private _shake = 0;
    private _defeated = false;

    private _heroX = 760;
    private _heroY = 532;
    private _heroTargetX: number | null = null;
    private _heroTargetY: number | null = null;
    private _heroAngle = 0; // radians: 0 = Right, PI/2 = Down, PI = Left, -PI/2 = Up
    private _chargeTimer = 0;
    private _chargeVx = 0;
    private _chargeVy = 0;
    private _spawnTimer = 0;
    private _hoverSiteId: string | null = null;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('guofeng');
        this._viewport = new StageViewport(this.root, '#14333C');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        this._model.loadSave(this.platform.getStorage(SAVE_KEY));
        this._model.resetRun();
        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                hero_rider: 'assets/textures/hero_rider.png',
                hero_3d_d0: 'assets/textures/hero_3d_d0.png',
                hero_3d_d1: 'assets/textures/hero_3d_d1.png',
                hero_3d_d2: 'assets/textures/hero_3d_d2.png',
                hero_3d_d3: 'assets/textures/hero_3d_d3.png',
                hero_3d_d4: 'assets/textures/hero_3d_d4.png',
                hero_3d_d5: 'assets/textures/hero_3d_d5.png',
                hero_3d_d6: 'assets/textures/hero_3d_d6.png',
                hero_3d_d7: 'assets/textures/hero_3d_d7.png',
                archer_tower: 'assets/textures/tower_3d.png',
                windmill: 'assets/textures/windmill_3d.png',
                cottage: 'assets/textures/cottage_3d.png',
                raider: 'assets/textures/raider.png',
                raider_3d_d0: 'assets/textures/raider_3d_d0.png',
                raider_3d_d1: 'assets/textures/raider_3d_d1.png',
                raider_3d_d2: 'assets/textures/raider_3d_d2.png',
                raider_3d_d3: 'assets/textures/raider_3d_d3.png',
                brute: 'assets/textures/brute.png',
                brute_3d_d0: 'assets/textures/brute_3d_d0.png',
                brute_3d_d1: 'assets/textures/brute_3d_d1.png',
                brute_3d_d2: 'assets/textures/brute_3d_d2.png',
                brute_3d_d3: 'assets/textures/brute_3d_d3.png',
                portal: 'assets/textures/portal.png',
                coin_badge: 'assets/textures/coin_badge.png',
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
        this._startNightWave(1);
        this._slashes.push({ x: this._heroX + 20, y: this._heroY - 6, angle: 0, life: 0.45, maxLife: 0.45 });
    }

    private _persistSave(): void {
        this.platform.setStorage(SAVE_KEY, this._model.serializeSave());
    }

    private _startNightWave(night: number): void {
        this._model.night = night;
        this._model.phase = 'night';
        this._spawnQueue = this._model.buildSpawnQueue(night);
        this._spawnTimer = 0.25;

        // Spawn allied Militia defenders from upgraded Cottages!
        this._militia = [];
        const militiaCount = this._model.getMilitiaCount();
        for (let i = 0; i < militiaCount; i++) {
            const ang = (Math.PI * 2 * i) / Math.max(1, militiaCount);
            this._militia.push({
                x: 680 + Math.cos(ang) * 70,
                y: 485 + Math.sin(ang) * 45,
                homeX: 680 + Math.cos(ang) * 70,
                homeY: 485 + Math.sin(ang) * 45,
                atkCd: 0.2,
            });
        }

        // Pre-seed frontline enemies so action starts immediately like concept art
        for (let i = 0; i < Math.min(5, this._spawnQueue.length); i++) {
            const arch = this._spawnQueue.shift();
            if (arch) this._spawnUnit(arch, i % 2, 920 + (i % 3) * 52, 420 + Math.floor(i / 3) * 78);
        }
        this.audio.playOverdrive();
    }

    private _spawnUnit(archetype: EnemyArchetype, portalIdx: number, overrideX?: number, overrideY?: number): void {
        const p = PORTALS[portalIdx % PORTALS.length];
        const sc = 1 + (this._model.night - 1) * 0.38;
        const baseHp = archetype === 'dreadlord' ? 420 : archetype === 'brute' ? 92 : archetype === 'saboteur' ? 48 : 36;
        const speed = archetype === 'dreadlord' ? 42 : archetype === 'brute' ? 48 : archetype === 'saboteur' ? 92 : 72 + Math.random() * 14;
        this._enemies.push({
            archetype,
            x: overrideX ?? p.x + (Math.random() - 0.5) * 32,
            y: overrideY ?? p.y + (Math.random() - 0.5) * 32,
            facingAngle: Math.PI,
            hp: Math.round(baseHp * sc),
            maxHp: Math.round(baseHp * sc),
            hitFlash: 0,
            stunTimer: 0,
            speed,
        });
        if (archetype === 'dreadlord') {
            this._shake = 14;
            this.audio.playBossBreak();
            this._floats.push({ x: 640, y: 150, vy: -25, text: '👑 暗影领主降临!', color: '#F87171', size: 36, life: 2.0, maxLife: 2.0 });
        }
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMouseMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('contextmenu', this._onContextMenu);
        }
    }

    private readonly _onContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
        if (!this._defeated) this._triggerValiantCharge();
    };

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        const k = e.key.toLowerCase();
        this._keys.add(k);
        if (this._defeated) {
            if (k === 'r' || e.key === ' ') this._restartRun();
            return;
        }
        if (e.key === ' ') this._triggerHeroSlash();
        else if (k === 'q') this._triggerValiantCharge();
        else if (k === 'e') this._triggerRoyalRally();
        else if (k === 'f') this._upgradeNearestSite();
        else if (k === 'n' && this._model.phase === 'day') this._startNightWave(this._model.night + 1);
    };

    private readonly _onKeyUp = (e: KeyboardEvent): void => {
        this._keys.delete(e.key.toLowerCase());
    };

    private _onMouseMove(): void {
        const p = this._viewport.getPointerVirtual();
        const found = this._model.sites.find((s) => Math.hypot(p.x - s.x, p.y - s.y) < 62);
        this._hoverSiteId = found ? found.id : null;
    }

    private _onMouseDown(): void {
        this.audio.unlock();
        const p = this._viewport.getPointerVirtual();

        if (this._defeated) {
            if (this.platform.isIaaMode && VfxDraw.hitRect(p.x, p.y, 380, 440, 240, 56)) {
                this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        const c = this._model.getCastle();
                        c.hp = c.maxHp;
                        this._defeated = false;
                        this._enemies = [];
                        this._spawnQueue = [];
                        this.audio.playWaveClear();
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(p.x, p.y, this.platform.isIaaMode ? 660 : 520, 440, 240, 56)) {
                this._restartRun();
            }
            return;
        }

        // Bottom Skill Bar clicks
        if (VfxDraw.hitRect(p.x, p.y, 32, 638, 146, 48)) {
            this._triggerHeroSlash();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 188, 638, 152, 48)) {
            this._triggerValiantCharge();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 350, 638, 158, 48)) {
            this._triggerRoyalRally();
            return;
        }

        // Start Next Night button during Day
        if (this._model.phase === 'day' && VfxDraw.hitRect(p.x, p.y, 1005, 636, 245, 54)) {
            this._startNightWave(this._model.night + 1);
            return;
        }

        // Click any of the 8 Build/Upgrade Sites!
        for (const site of this._model.sites) {
            if (Math.hypot(p.x - site.x, p.y - site.y) < 58) {
                this._tryUpgrade(site);
                return;
            }
        }

        // Move Hero Knight toward click + Slash if clicking near enemies
        this._heroTargetX = Math.max(200, Math.min(1160, p.x));
        this._heroTargetY = Math.max(175, Math.min(655, p.y));
        if (this._enemies.some((e) => Math.hypot(e.x - this._heroX, e.y - this._heroY) < 170)) {
            this._triggerHeroSlash();
        }
    }

    private _upgradeNearestSite(): void {
        const near = this._model.sites
            .filter((s) => Math.hypot(s.x - this._heroX, s.y - this._heroY) < 125)
            .sort((a, b) => Math.hypot(a.x - this._heroX, a.y - this._heroY) - Math.hypot(b.x - this._heroX, b.y - this._heroY))[0];
        if (near) this._tryUpgrade(near);
    }

    private _tryUpgrade(site: BuildSiteState): void {
        if (site.level >= 3) {
            this._floats.push({ x: site.x, y: site.y - 45, vy: -35, text: '已满级 ★★★', color: '#FDE047', size: 18, life: 0.8, maxLife: 0.8 });
            return;
        }
        const res = this._model.tryUpgradeSite(site.id);
        if (res.ok) {
            this.audio.playUpgrade(res.newLevel);
            VfxDraw.spawnBurst(this._particles, site.x, site.y, 20, '#FDE047', 200, 6, 90);
            const bonus =
                site.kind === 'tower' && res.newLevel === 2
                    ? '🔥解锁火焰箭!'
                    : site.kind === 'tower' && res.newLevel === 3
                    ? '⚡解锁穿甲连射!'
                    : site.kind === 'cottage'
                    ? '⚔️解锁民兵巡逻!'
                    : `升级 Lv.${res.newLevel}!`;
            this._floats.push({ x: site.x, y: site.y - 54, vy: -45, text: `${site.name} ${bonus}`, color: '#FDE047', size: 22, life: 1.1, maxLife: 1.1 });
        } else {
            this.audio.playUiError();
            this._floats.push({ x: site.x, y: site.y - 45, vy: -40, text: `需要 ${res.cost}G`, color: '#FCA5A5', size: 18, life: 0.8, maxLife: 0.8 });
        }
    }

    private _triggerHeroSlash(): void {
        if (this._model.slashCd > 0) return;
        this._model.slashCd = 0.6;
        this._slashes.push({ x: this._heroX, y: this._heroY - 8, angle: this._heroAngle, life: 0.35, maxLife: 0.35 });
        this.audio.playBurst();
        this._shake = 7;

        const dmg = this._model.getHeroDamage();
        let hits = 0;
        for (const e of this._enemies) {
            const dist = Math.hypot(e.x - this._heroX, e.y - this._heroY);
            if (dist < 162) {
                e.hp -= dmg;
                e.hitFlash = 1;
                const nx = (e.x - this._heroX) / Math.max(1, dist);
                const ny = (e.y - this._heroY) / Math.max(1, dist);
                e.x += nx * (e.archetype === 'dreadlord' ? 12 : 40);
                e.y += ny * (e.archetype === 'dreadlord' ? 8 : 26);
                hits++;
                VfxDraw.spawnBurst(this._particles, e.x, e.y, 10, '#FDE047', 210, 5, 110);
                this._floats.push({ x: e.x, y: e.y - 36, vy: -55, text: `-${dmg}`, color: '#FEF08A', size: 22, life: 0.8, maxLife: 0.8 });
            }
        }
        if (hits > 0) this.audio.playShatter(hits, hits >= 3);
    }

    private _triggerValiantCharge(): void {
        if (this._model.chargeCd > 0) return;
        this._model.chargeCd = 4.5;
        const p = this._viewport.getPointerVirtual();
        const dx = p.x - this._heroX;
        const dy = p.y - this._heroY;
        const len = Math.hypot(dx, dy) || 1;
        this._chargeVx = (dx / len) * 680;
        this._chargeVy = (dy / len) * 680;
        this._chargeTimer = 0.28;
        this._heroAngle = Math.atan2(dy, dx);
        this._shake = 9;
        this.audio.playOverdrive();
        this._floats.push({ x: this._heroX, y: this._heroY - 58, vy: -50, text: '⚡ 圣盾冲锋!', color: '#38BDF8', size: 24, life: 0.9, maxLife: 0.9 });
    }

    private _triggerRoyalRally(): void {
        if (this._model.rallyCd > 0) return;
        this._model.rallyCd = 14;
        this._model.rallyBuffTimer = 5.5;
        // Heal all standing buildings by 30%
        for (const s of this._model.sites) {
            if (s.level > 0) s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.3));
        }
        this.audio.playDomainSkill();
        VfxDraw.spawnBurst(this._particles, this._heroX, this._heroY, 26, '#FDE047', 240, 6, 40);
        this._floats.push({ x: this._heroX, y: this._heroY - 68, vy: -45, text: '📯 皇家号角! 全塔攻速+80%', color: '#FDE047', size: 26, life: 1.4, maxLife: 1.4 });
    }

    private _restartRun(): void {
        this._model.resetRun();
        this._enemies = [];
        this._arrows = [];
        this._militia = [];
        this._defeated = false;
        this._heroX = 760;
        this._heroY = 532;
        this._startNightWave(1);
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._model.slashCd > 0) this._model.slashCd = Math.max(0, this._model.slashCd - dt);
        if (this._model.chargeCd > 0) this._model.chargeCd = Math.max(0, this._model.chargeCd - dt);
        if (this._model.rallyCd > 0) this._model.rallyCd = Math.max(0, this._model.rallyCd - dt);
        if (this._model.rallyBuffTimer > 0) this._model.rallyBuffTimer = Math.max(0, this._model.rallyBuffTimer - dt);

        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._viewport.setShake(0, 0);
        }

        if (!this._defeated) {
            this._stepHero(dt);
            if (this._model.phase === 'night') {
                this._stepNightCombat(dt);
            }
            this._stepArrows(dt);
        }
        for (let i = this._slashes.length - 1; i >= 0; i--) {
            this._slashes[i].life -= dt;
            if (this._slashes[i].life <= 0) this._slashes.splice(i, 1);
        }

        this._render(dt);
    }

    private _stepHero(dt: number): void {
        if (this._chargeTimer > 0) {
            this._chargeTimer -= dt;
            this._heroX = Math.max(200, Math.min(1160, this._heroX + this._chargeVx * dt));
            this._heroY = Math.max(175, Math.min(655, this._heroY + this._chargeVy * dt));
            VfxDraw.spawnBurst(this._particles, this._heroX, this._heroY, 2, '#FDE047', 90, 5, 20);
            for (const e of this._enemies) {
                if (e.stunTimer <= 0 && Math.hypot(e.x - this._heroX, e.y - this._heroY) < 75) {
                    const dmg = Math.round(this._model.getHeroDamage() * 1.45);
                    e.hp -= dmg;
                    e.hitFlash = 1;
                    e.stunTimer = 1.1;
                    this._floats.push({ x: e.x, y: e.y - 42, vy: -55, text: `⚡-${dmg}`, color: '#38BDF8', size: 24, life: 0.9, maxLife: 0.9 });
                }
            }
            return;
        }

        let mx = 0, my = 0;
        if (this._keys.has('w') || this._keys.has('arrowup')) my -= 1;
        if (this._keys.has('s') || this._keys.has('arrowdown')) my += 1;
        if (this._keys.has('a') || this._keys.has('arrowleft')) mx -= 1;
        if (this._keys.has('d') || this._keys.has('arrowright')) mx += 1;
        if (mx !== 0 || my !== 0) {
            this._heroTargetX = null;
            this._heroTargetY = null;
            const len = Math.hypot(mx, my);
            this._heroX = Math.max(200, Math.min(1160, this._heroX + (mx / len) * 245 * dt));
            this._heroY = Math.max(175, Math.min(655, this._heroY + (my / len) * 225 * dt));
            this._heroAngle = Math.atan2(my, mx);
        } else if (this._heroTargetX !== null && this._heroTargetY !== null) {
            const dx = this._heroTargetX - this._heroX;
            const dy = this._heroTargetY - this._heroY;
            const dist = Math.hypot(dx, dy);
            if (dist > 8) {
                this._heroX += (dx / dist) * 255 * dt;
                this._heroY += (dy / dist) * 255 * dt;
                this._heroAngle = Math.atan2(dy, dx);
            } else {
                this._heroTargetX = null;
                this._heroTargetY = null;
            }
        }

        if (this._model.slashCd <= 0 && this._enemies.some((e) => Math.hypot(e.x - this._heroX, e.y - this._heroY) < 122)) {
            this._triggerHeroSlash();
        }
    }

    private _stepNightCombat(dt: number): void {
        if (this._spawnQueue.length > 0) {
            this._spawnTimer -= dt;
            if (this._spawnTimer <= 0) {
                this._spawnTimer = Math.max(0.28, 0.9 - this._model.night * 0.08);
                const arch = this._spawnQueue.shift();
                if (arch) this._spawnUnit(arch, this._spawnQueue.length % 2);
            }
        }

        const rallyMult = this._model.rallyBuffTimer > 0 ? 1.8 : 1;

        // Towers & Castle Keep Ballista fire luminous golden arrow volleys!
        for (const site of this._model.sites) {
            if ((site.kind !== 'tower' && site.kind !== 'castle') || site.level <= 0 || site.hp <= 0) continue;
            site.fireTimer -= dt * rallyMult;
            if (site.fireTimer <= 0 && this._enemies.length > 0) {
                site.fireTimer = site.kind === 'castle' ? 1.15 : Math.max(0.3, 0.72 - site.level * 0.13);
                const volley = site.kind === 'castle' ? site.level : 2 + site.level;
                const sorted = [...this._enemies].sort(
                    (a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y)
                );
                for (let k = 0; k < Math.min(volley, sorted.length); k++) {
                    const tgt = sorted[k];
                    const ox = site.x;
                    const oy = site.y - 54;
                    const dx = tgt.x - ox;
                    const dy = tgt.y - oy;
                    const dist = Math.hypot(dx, dy) || 1;
                    if (dist > 700) continue;
                    const spd = 700;
                    this._arrows.push({
                        x: ox,
                        y: oy,
                        vx: (dx / dist) * spd,
                        vy: (dy / dist) * spd,
                        damage: (site.kind === 'castle' ? 18 : 12) + site.level * 6,
                        fiery: site.kind === 'tower' && site.level >= 2,
                        pierce: site.kind === 'tower' && site.level >= 3,
                        life: 1.25,
                    });
                }
                this.audio.playHit(2, site.level >= 2);
            }
        }

        // Allied Militia patrol & attack nearby enemies
        for (const m of this._militia) {
            m.atkCd -= dt;
            const near = this._enemies
                .filter((e) => e.hp > 0)
                .sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
            if (near && Math.hypot(near.x - m.homeX, near.y - m.homeY) < 260) {
                const dx = near.x - m.x;
                const dy = near.y - m.y;
                const d = Math.hypot(dx, dy) || 1;
                if (d > 26) {
                    m.x += (dx / d) * 110 * dt;
                    m.y += (dy / d) * 110 * dt;
                } else if (m.atkCd <= 0) {
                    m.atkCd = 0.75;
                    near.hp -= 14;
                    near.hitFlash = 0.8;
                    VfxDraw.spawnBurst(this._particles, near.x, near.y, 4, '#60A5FA', 110, 3.5, 60);
                }
            }
        }

        // Enemies march toward target (Saboteurs prioritize Windmills; others march on Hero or Castle Gate!)
        for (let i = this._enemies.length - 1; i >= 0; i--) {
            const e = this._enemies[i];
            if (e.hitFlash > 0) e.hitFlash -= dt * 4;
            if (e.stunTimer > 0) {
                e.stunTimer -= dt;
                continue;
            }
            if (e.hp <= 0) {
                const bounty = e.archetype === 'dreadlord' ? 18 : e.archetype === 'brute' ? 3 : 1;
                this._model.gold += bounty;
                this._model.kills += 1;
                this._model.save.totalKills += 1;
                VfxDraw.spawnBurst(this._particles, e.x, e.y, e.archetype === 'dreadlord' ? 36 : 10, '#F59E0B', 170, 5, 90);
                this._enemies.splice(i, 1);
                continue;
            }

            // Pick target
            let targetSite: BuildSiteState | null = null;
            if (e.archetype === 'saboteur') {
                targetSite =
                    this._model.sites.find((s) => (s.kind === 'windmill' || s.kind === 'cottage') && s.level > 0 && s.hp > 0) ?? null;
            }
            const distHero = Math.hypot(this._heroX - e.x, this._heroY - e.y);
            const tx = targetSite ? targetSite.x : distHero < 165 ? this._heroX : 540;
            const ty = targetSite ? targetSite.y : distHero < 165 ? this._heroY : 450;
            const dx = tx - e.x;
            const dy = ty - e.y;
            const d = Math.hypot(dx, dy) || 1;
            e.x += (dx / d) * e.speed * dt;
            e.y += (dy / d) * e.speed * dt;
            e.facingAngle = Math.atan2(dy, dx);

            if (targetSite && d < 36) {
                targetSite.hp = Math.max(0, targetSite.hp - 14);
                this._shake = 7;
                this.audio.playDamageTaken();
                this._enemies.splice(i, 1);
                continue;
            }
            if (!targetSite && Math.hypot(e.x - 535, e.y - 455) < 44) {
                const castle = this._model.getCastle();
                castle.hp = Math.max(0, castle.hp - (e.archetype === 'dreadlord' ? 36 : e.archetype === 'brute' ? 10 : 4));
                this._shake = 9;
                this.audio.playDamageTaken();
                this._enemies.splice(i, 1);
                if (castle.hp <= 0) {
                    this._defeated = true;
                    this._persistSave();
                }
            }
        }

        // Dawn Transition!
        if (this._spawnQueue.length === 0 && this._enemies.length === 0 && !this._defeated) {
            this._model.phase = 'day';
            const income = this._model.collectDawnIncome();
            this._persistSave();
            this.audio.playWaveClear();
            this._floats.push({
                x: 640,
                y: 230,
                vy: -26,
                text: `☀️ 黎明降临！税收 +${income.total}G (王堡+${income.castleTax} 风车+${income.windmillTax} 民居+${income.cottageTax})`,
                color: '#FDE047',
                size: 24,
                life: 3.0,
                maxLife: 3.0,
            });
        }
    }

    private _stepArrows(dt: number): void {
        for (let i = this._arrows.length - 1; i >= 0; i--) {
            const ar = this._arrows[i];
            ar.life -= dt;
            ar.x += ar.vx * dt;
            ar.y += ar.vy * dt;
            const hit = this._enemies.find((e) => e.hp > 0 && Math.hypot(e.x - ar.x, e.y - ar.y) < (e.archetype === 'dreadlord' ? 54 : 34));
            if (hit) {
                hit.hp -= ar.damage;
                hit.hitFlash = 1;
                if (ar.fiery) {
                    VfxDraw.spawnBurst(this._particles, ar.x, ar.y, 10, '#FB923C', 150, 5, 70);
                    for (const nb of this._enemies) {
                        if (nb !== hit && Math.hypot(nb.x - ar.x, nb.y - ar.y) < 75) nb.hp -= Math.round(ar.damage * 0.45);
                    }
                } else {
                    VfxDraw.spawnBurst(this._particles, ar.x, ar.y, 5, '#FEF08A', 120, 3.5, 60);
                }
                if (!ar.pierce) {
                    this._arrows.splice(i, 1);
                    continue;
                }
                ar.pierce = false;
            }
            if (ar.life <= 0) this._arrows.splice(i, 1);
        }
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        // 0. Subtle Day/Night Atmospheric Tint (warm sunrise vs moonlit night!)
        if (this._model.phase === 'night') {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawRect(0, 0, 1280, 720, '#09142E');
            });
        } else {
            VfxDraw.withAlpha(g, 0.08, () => {
                g.drawRect(0, 0, 1280, 720, '#FEF08A');
            });
        }

        // 1. Crimson Demon Portals + Day-Phase Wave Preview!
        for (const pt of PORTALS) {
            const pulse = 1 + Math.sin(this._time * 5 + pt.y) * 0.08;
            VfxDraw.drawGlowCircle(vfx, pt.x, pt.y, 68 * pulse, '#EF4444', this._model.phase === 'night' ? 0.45 : 0.2);
            VfxDraw.drawSpriteFit(g, this._atlas, 'portal', pt.x, pt.y, 108 * pulse, 152 * pulse);
        }
        if (this._model.phase === 'day') {
            const nextPrev = this._model.getWavePreview(this._model.night + 1);
            vfx.drawRect(825, 42, 425, 48, '#1A0B14', '#EF4444', 2);
            VfxDraw.drawText(vfx, `明夜敌情: ${nextPrev.label}`, 1037, 56, '800 15px system-ui', '#FCA5A5', '#0A0D14', 3, 'center');
        }

        // 2. 8 Buildable Sites sorted by Y
        const sortedSites = [...this._model.sites].sort((a, b) => a.y - b.y);
        for (const site of sortedSites) {
            const isNear = Math.hypot(site.x - this._heroX, site.y - this._heroY) < 120 || this._hoverSiteId === site.id;
            if (site.kind === 'castle') {
                if (isNear && site.level < 3) {
                    const up = this._model.getUpgradeCost(site);
                    VfxDraw.drawText(vfx, `👑 王堡 Lv.${site.level} 升级 ${up}G`, site.x, site.y - 78, '900 16px system-ui', '#FDE047', '#0A0D14', 3.5, 'center');
                }
                continue;
            }
            if (site.level === 0) {
                const glow = 0.6 + Math.sin(this._time * 4) * 0.25;
                VfxDraw.withAlpha(vfx, glow, () => {
                    vfx.drawCircle(site.x, site.y, 28, '#FACC15', '#FEF08A', 3);
                });
                const cost = this._model.getUpgradeCost(site);
                VfxDraw.drawText(vfx, `${site.name} ${cost}G`, site.x, site.y - 10, '800 14px system-ui', '#FEF08A', '#0A0D14', 3, 'center');
            } else {
                const key = site.kind === 'windmill' ? 'windmill' : site.kind === 'tower' ? 'archer_tower' : 'cottage';
                const maxH = site.kind === 'tower' ? 148 : site.kind === 'windmill' ? 128 : 108;
                if (this._model.rallyBuffTimer > 0 && site.kind === 'tower') {
                    VfxDraw.drawGlowCircle(vfx, site.x, site.y - 30, 58, '#FDE047', 0.45);
                }
                VfxDraw.drawSpriteFit(g, this._atlas, key, site.x, site.y - 24, 130, maxH);
                // Level stars
                VfxDraw.drawText(vfx, '★'.repeat(site.level), site.x, site.y - maxH * 0.58, '900 14px system-ui', '#FDE047', '#0A0D14', 3, 'center');
                if (site.hp < site.maxHp) {
                    VfxDraw.drawHpBar(vfx, site.x, site.y + 12, 68, 7, site.hp / site.maxHp, '#38D44C');
                }
                if ((this._model.phase === 'day' || isNear) && site.level < 3) {
                    const up = this._model.getUpgradeCost(site);
                    VfxDraw.drawText(vfx, `⬆ ${up}G`, site.x, site.y + 22, '800 13px system-ui', '#FDE047', '#0A0D14', 3, 'center');
                }
            }
        }

        // 3. Allied Militia Footmen
        for (const m of this._militia) {
            g.drawCircle(m.x, m.y, 11, '#2563EB', '#E0F2FE', 2.5);
            g.drawCircle(m.x, m.y - 8, 6, '#FDE68A', '#0A0D14', 2);
        }

        // 4. Y-Sorted Shadow Enemies (4-Direction Baked 3D Brute/Boss!) + 8-Direction Baked 3D Hero Knight!
        type DrawUnit = { y: number; draw: () => void };
        const units: DrawUnit[] = [];
        for (const e of this._enemies) {
            units.push({
                y: e.y,
                draw: () => {
                    const stride = Math.sin(this._time * 9 + e.x * 0.05) * 3;
                    const isBoss = e.archetype === 'dreadlord';
                    const uses3dBrute = e.archetype === 'brute' || isBoss;
                    const dir4 = ((Math.round(-e.facingAngle / (Math.PI * 0.5)) % 4) + 4) % 4;
                    let key = 'raider';
                    if (uses3dBrute) {
                        const k3d = `brute_3d_d${dir4}`;
                        key = this._atlas.has(k3d) ? k3d : 'brute';
                    } else {
                        const k3d = `raider_3d_d${dir4}`;
                        key = this._atlas.has(k3d) ? k3d : 'raider';
                    }
                    const sz = isBoss ? 168 : e.archetype === 'brute' ? 104 : 76;
                    const tint = e.stunTimer > 0 ? '#67E8F9' : e.archetype === 'saboteur' ? '#FB923C' : e.hitFlash > 0.2 ? '#FEF08A' : null;
                    // Ground contact shadow for 2.5D depth
                    VfxDraw.withAlpha(g, 0.32, () => {
                        g.drawCircle(e.x, e.y + (isBoss ? 48 : 26), isBoss ? 42 : 20, '#070B14');
                    });
                    VfxDraw.drawSpriteFit(g, this._atlas, key, e.x, e.y + stride, sz, sz + 6, 0, 1, false, tint);
                    if (isBoss) {
                        VfxDraw.drawHpBar(vfx, e.x, e.y - 88, 118, 12, e.hp / e.maxHp, '#EF4444');
                        VfxDraw.drawText(vfx, '👑 暗影领主', e.x, e.y - 110, '900 15px system-ui', '#FCA5A5', '#0A0D14', 3, 'center');
                    }
                },
            });
        }
        units.push({
            y: this._heroY,
            draw: () => {
                const gallop = Math.abs(Math.sin(this._time * 8)) * 5;
                if (this._model.rallyBuffTimer > 0) {
                    VfxDraw.drawGlowCircle(vfx, this._heroX, this._heroY, 72, '#FDE047', 0.35);
                }
                // Ground contact shadow
                VfxDraw.withAlpha(g, 0.35, () => {
                    g.drawCircle(this._heroX, this._heroY + 34, 34, '#070B14');
                });
                // Smooth 8-direction Tripo H3.0 + Blender baked 2.5D hero rider!
                const dirIdx = ((Math.round(6 - this._heroAngle / (Math.PI * 0.25)) % 8) + 8) % 8;
                const heroKey = this._atlas.has(`hero_3d_d${dirIdx}`) ? `hero_3d_d${dirIdx}` : 'hero_rider';
                VfxDraw.drawSpriteFit(g, this._atlas, heroKey, this._heroX, this._heroY - gallop, 154, 154);
            },
        });
        units.sort((a, b) => a.y - b.y);
        for (const u of units) u.draw();

        // 5. Golden Arrow Volleys (Fiery orange at Lv.2+!)
        for (const ar of this._arrows) {
            const ang = Math.atan2(ar.vy, ar.vx);
            const tx = ar.x - Math.cos(ang) * 76;
            const ty = ar.y - Math.sin(ang) * 76;
            const col = ar.fiery ? '#F97316' : '#FACC15';
            VfxDraw.withAlpha(vfx, 0.35, () => {
                vfx.drawLine(tx, ty, ar.x, ar.y, col, ar.pierce ? 11 : 8);
            });
            VfxDraw.withAlpha(vfx, 0.96, () => {
                vfx.drawLine(tx + Math.cos(ang) * 18, ty + Math.sin(ang) * 18, ar.x, ar.y, '#FEF9C3', 2.8);
            });
        }

        // 6. Giant Golden Crescent Sword Slash Arc
        for (const sl of this._slashes) {
            const r = sl.life / sl.maxLife;
            VfxDraw.withAlpha(vfx, Math.min(1, r * 1.4), () => {
                VfxDraw.drawSlashArc(vfx, sl.x, sl.y, 136, sl.angle - 1.45, sl.angle + 1.45, '#FACC15', '#FFFFFF', 22, 36 * r + 8);
            });
        }

        // 7. Top HUD & Bottom Active Hero Skill Bar
        const castle = this._model.getCastle();
        VfxDraw.drawText(vfx, `${this._model.gold}`, 114, 24, '900 28px system-ui', '#FDE047', '#0A0D14', 4.5, 'left');
        const phaseLabel =
            this._model.phase === 'night'
                ? `🌙 第 ${this._model.night} 夜 · 剩余 ${this._spawnQueue.length + this._enemies.length} 敌 (最高 ${this._model.save.bestNight} 夜)`
                : `☀️ 第 ${this._model.night} 日 · 建造风车/箭塔/农舍 (点击或靠近按 F)`;
        VfxDraw.drawText(vfx, phaseLabel, 640, 14, '900 20px system-ui', '#FEF9C3', '#0A0D14', 4, 'center');
        VfxDraw.drawHpBar(vfx, 646, 54, 148, 12, castle.hp / castle.maxHp, '#38D44C');

        VfxDraw.drawButton(vfx, 32, 638, 146, 48, '⚔️ 黄金斩 (Space)', '#B45309', '#FDE047', '#FFFFFF', 14);
        VfxDraw.drawButton(
            vfx,
            188,
            638,
            152,
            48,
            this._model.chargeCd > 0 ? `冲锋 ${this._model.chargeCd.toFixed(1)}s` : '⚡ 圣盾冲锋 (Q)',
            this._model.chargeCd > 0 ? '#334155' : '#0284C7',
            '#7DD3FC',
            '#FFFFFF',
            14
        );
        VfxDraw.drawButton(
            vfx,
            350,
            638,
            158,
            48,
            this._model.rallyCd > 0 ? `号角 ${this._model.rallyCd.toFixed(0)}s` : '📯 皇家号角 (E)',
            this._model.rallyCd > 0 ? '#334155' : '#7C3AED',
            '#FDE047',
            '#FEF08A',
            14
        );

        if (this._model.phase === 'day') {
            VfxDraw.drawButton(vfx, 1005, 636, 245, 54, `🌙 开启第 ${this._model.night + 1} 夜 (N)`, '#1E3A8A', '#FDE047', '#FEF08A', 19);
        }

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);

        if (this._defeated) {
            this._renderDefeatModal(vfx);
        }
    }

    private _renderDefeatModal(vfx: Laya.Graphics): void {
        VfxDraw.withAlpha(vfx, 0.82, () => {
            vfx.drawRect(0, 0, 1280, 720, '#071018');
        });
        vfx.drawRect(340, 190, 600, 340, '#102430', '#FACC15', 4);
        VfxDraw.drawText(vfx, '🏰 白金王堡陷落', 640, 225, '900 34px system-ui', '#FCA5A5', '#0A0D14', 5, 'center');
        VfxDraw.drawText(
            vfx,
            `坚守至第 ${this._model.night} 夜  ·  击杀暗影：${this._model.kills}  ·  历史最高：第 ${this._model.save.bestNight} 夜`,
            640,
            298,
            '800 18px system-ui',
            '#FEF9C3',
            '#0A0D14',
            3.5,
            'center'
        );
        if (this.platform.isIaaMode) {
            VfxDraw.drawButton(vfx, 380, 440, 240, 56, '📺 激励修复王堡再战', '#15803D', '#4ADE80', '#FFFFFF', 17);
            VfxDraw.drawButton(vfx, 660, 440, 240, 56, '🔄 重新守卫 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        } else {
            VfxDraw.drawButton(vfx, 520, 440, 240, 56, '🔄 立即重新守卫 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        }
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMouseMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('contextmenu', this._onContextMenu);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
