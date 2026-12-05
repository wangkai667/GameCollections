import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import {
    EnemyIntentKind,
    ORB_CONFIGS,
    ORB_ORDER,
    OrbKind,
    PachinkoModel,
    PegKind,
    RelicConfig,
} from './models/PachinkoModel';

interface Peg {
    x: number;
    y: number;
    r: number;
    kind: PegKind;
    alive: boolean;
    hitFlash: number;
}

interface Ball {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    kind: OrbKind;
    trail: Array<{ x: number; y: number }>;
    bounces: number;
    hasSplit: boolean;
    piercedIds: Set<number>;
}

interface Enemy {
    id: string;
    spriteKey: 'golem' | 'goblin';
    name: string;
    isBoss: boolean;
    x: number;
    y: number;
    h: number;
    hp: number;
    maxHp: number;
    shield: number;
    poison: number;
    frozenTurns: number;
    intent: EnemyIntentKind;
    intentValue: number;
    hitFlash: number;
}

interface LightningBolt {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    life: number;
    seed: number;
}

interface HeroBlast {
    x: number;
    y: number;
    tx: number;
    ty: number;
    progress: number;
    damage: number;
    kind: OrbKind;
    applied: boolean;
}

interface BucketSlot {
    x: number;
    w: number;
    label: string;
    mult: number;
    isChest: boolean;
    glow: number;
}

const SAVE_KEY = 'pachinko_rogue_save_v1';
const BOARD_LEFT = 104;
const BOARD_RIGHT = 1176;
const BOARD_TOP = 314;
const BOARD_BOTTOM = 656;
const CANNON_X = 640;
const CANNON_Y = 330;

export class PachinkoRogueGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private readonly _model = new PachinkoModel();
    private _pegs: Peg[] = [];
    private _balls: Ball[] = [];
    private _enemies: Enemy[] = [];
    private _bolts: LightningBolt[] = [];
    private _blasts: HeroBlast[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];
    private _buckets: BucketSlot[] = [];

    private _phase: 'aim' | 'firing' | 'relic_draft' | 'defeat' = 'aim';
    private _relicChoices: RelicConfig[] = [];
    private _time = 0;
    private _shake = 0;
    private _aimAngle = 0.55;
    private _heroFlash = 0;
    private _heroAttackAnim = 0;
    private _shotDamage = 0;
    private _combo = 0;
    private _bannerText = '';
    private _bannerTimer = 0;
    private _retaliatePending = false;
    private _retaliateDelay = 0;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('mining');
        this._viewport = new StageViewport(this.root, '#130E24');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        this._model.loadSave(this.platform.getStorage(SAVE_KEY));
        this._model.resetRun();
        this._initBuckets();
        this._loadBoardForWave(1);
        this._spawnWave(1);
        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                hero: 'assets/textures/hero.png',
                golem: 'assets/textures/golem.png',
                goblin: 'assets/textures/goblin.png',
                cannon: 'assets/textures/cannon.png',
                crystal: 'assets/textures/crystal.png',
                bomb: 'assets/textures/bomb.png',
                fire_orb: 'assets/textures/fire_orb.png',
                lightning_orb: 'assets/textures/lightning_orb.png',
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
        this._heroAttackAnim = 0.55;
        this._bannerText = '拖动瞄准发射 · 1~4 切换四元素弹珠 · Space 释放三连齐射';
        this._bannerTimer = 3.4;
    }

    private _persistSave(): void {
        this.platform.setStorage(SAVE_KEY, this._model.serializeSave());
    }

    private _initBuckets(): void {
        const xs = [164, 282, 398, 520, 640, 760, 882, 998, 1116];
        const defs: Array<{ label: string; mult: number; isChest: boolean }> = [
            { label: 'x3', mult: 3, isChest: false },
            { label: 'CHEST', mult: 2, isChest: true },
            { label: 'CHEST', mult: 2, isChest: true },
            { label: 'x3', mult: 3, isChest: false },
            { label: 'CHEST', mult: 2, isChest: true },
            { label: 'x5', mult: 5, isChest: false },
            { label: 'CHEST', mult: 2, isChest: true },
            { label: 'CHEST', mult: 2, isChest: true },
            { label: 'x5', mult: 5, isChest: false },
        ];
        this._buckets = xs.map((x, i) => ({
            x,
            w: 112,
            label: defs[i].label,
            mult: defs[i].mult,
            isChest: defs[i].isChest,
            glow: 0,
        }));
    }

    private _loadBoardForWave(wave: number): void {
        this._pegs = this._model.buildPegLayout(wave).map((def) => ({
            ...def,
            alive: true,
            hitFlash: 0,
        }));
    }

    private _spawnWave(wave: number): void {
        const sc = 1 + (wave - 1) * 0.48;
        const isEliteBoss = wave % 3 === 0;
        this._enemies = [
            {
                id: 'golem',
                spriteKey: 'golem',
                name: isEliteBoss ? `符文泰坦 Lv.${wave}` : `符文石像鬼`,
                isBoss: isEliteBoss,
                x: 926,
                y: 162,
                h: isEliteBoss ? 248 : 228,
                hp: Math.round((isEliteBoss ? 420 : 280) * sc),
                maxHp: Math.round((isEliteBoss ? 420 : 280) * sc),
                shield: isEliteBoss ? Math.round(50 * sc) : 0,
                poison: 0,
                frozenTurns: 0,
                intent: isEliteBoss ? 'heavy' : 'attack',
                intentValue: Math.round((isEliteBoss ? 22 : 12) * (1 + (wave - 1) * 0.25)),
                hitFlash: 0,
            },
            {
                id: 'gob1',
                spriteKey: 'goblin',
                name: '地精先锋',
                isBoss: false,
                x: 1084,
                y: 220,
                h: 108,
                hp: Math.round(95 * sc),
                maxHp: Math.round(95 * sc),
                shield: 0,
                poison: 0,
                frozenTurns: 0,
                intent: 'attack',
                intentValue: Math.round(5 * (1 + (wave - 1) * 0.2)),
                hitFlash: 0,
            },
            {
                id: 'gob2',
                spriteKey: 'goblin',
                name: '地精萨满',
                isBoss: false,
                x: 1160,
                y: 220,
                h: 108,
                hp: Math.round(95 * sc),
                maxHp: Math.round(95 * sc),
                shield: 0,
                poison: 0,
                frozenTurns: 0,
                intent: 'shield',
                intentValue: Math.round(24 * sc),
                hitFlash: 0,
            },
        ];
    }

    private _rollNextIntents(): void {
        const waveScale = 1 + (this._model.wave - 1) * 0.25;
        for (const e of this._enemies) {
            if (e.hp <= 0) continue;
            const r = Math.random();
            if (e.spriteKey === 'golem') {
                if (r < 0.42) {
                    e.intent = 'heavy';
                    e.intentValue = Math.round(22 * waveScale);
                } else if (r < 0.72) {
                    e.intent = 'attack';
                    e.intentValue = Math.round(13 * waveScale);
                } else {
                    e.intent = 'shield';
                    e.intentValue = Math.round(35 * waveScale);
                }
            } else {
                e.intent = r < 0.65 ? 'attack' : 'shield';
                e.intentValue = e.intent === 'attack' ? Math.round(6 * waveScale) : Math.round(22 * waveScale);
            }
        }
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('contextmenu', this._onContextMenu);
        }
    }

    private readonly _onContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
        if (this._phase === 'aim') this._fireOverchargeTriShot();
    };

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (this._phase === 'relic_draft') {
            if (e.key === '1' && this._relicChoices[0]) this._pickRelic(0);
            else if (e.key === '2' && this._relicChoices[1]) this._pickRelic(1);
            else if (e.key === '3' && this._relicChoices[2]) this._pickRelic(2);
            return;
        }
        if (this._phase === 'defeat') {
            if (e.key.toLowerCase() === 'r' || e.key === ' ') this._restartRun();
            return;
        }
        if (e.key === '1') this._selectOrb('fire');
        else if (e.key === '2') this._selectOrb('lightning');
        else if (e.key === '3') this._selectOrb('frost');
        else if (e.key === '4') this._selectOrb('venom');
        else if (e.key === ' ') this._fireOverchargeTriShot();
        else if (e.key.toLowerCase() === 'r') this._restartRun();
    };

    private _selectOrb(kind: OrbKind): void {
        this._model.selectedOrb = kind;
        this.audio.playUiClick();
        const cfg = ORB_CONFIGS[kind];
        this._bannerText = `${cfg.shortLabel} · ${cfg.desc}`;
        this._bannerTimer = 2.4;
    }

    private _onPointerMove(): void {
        if (this._phase !== 'aim' && this._phase !== 'firing') return;
        const p = this._viewport.getPointerVirtual();
        if (p.y > 290) {
            const dx = p.x - CANNON_X;
            const dy = Math.max(24, p.y - CANNON_Y);
            this._aimAngle = Math.max(-1.26, Math.min(1.26, Math.atan2(dx, dy)));
        }
    }

    private _onPointerDown(): void {
        this.audio.unlock();
        const p = this._viewport.getPointerVirtual();

        // Handle 3-of-1 Roguelite Relic Draft Modal
        if (this._phase === 'relic_draft') {
            for (let i = 0; i < this._relicChoices.length; i++) {
                const cx = 310 + i * 330;
                if (VfxDraw.hitRect(p.x, p.y, cx - 140, 220, 280, 310)) {
                    this._pickRelic(i);
                    return;
                }
            }
            return;
        }

        // Handle Defeat Modal (IAA Revive vs Restart)
        if (this._phase === 'defeat') {
            if (this.platform.isIaaMode && VfxDraw.hitRect(p.x, p.y, 380, 440, 240, 56)) {
                this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._model.heroHp = this._model.heroMaxHp;
                        this._model.heroShield = 40;
                        this._phase = 'aim';
                        this._loadBoardForWave(this._model.wave);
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

        // Top Orb Selector Pills (4 Elemental Orbs + Overcharge Tri-Shot)
        for (let i = 0; i < ORB_ORDER.length; i++) {
            const bx = 112 + i * 116;
            if (VfxDraw.hitRect(p.x, p.y, bx, 266, 108, 34)) {
                this._selectOrb(ORB_ORDER[i]);
                return;
            }
        }
        if (VfxDraw.hitRect(p.x, p.y, 1004, 266, 168, 34)) {
            this._fireOverchargeTriShot();
            return;
        }

        // Left side rail: Buy Healing Potion (10G -> +40 HP)
        if (p.x < 92 && p.y > 300) {
            if (this._model.gold >= 10 && this._model.heroHp < this._model.heroMaxHp) {
                this._model.gold -= 10;
                this._model.heroHp = Math.min(this._model.heroMaxHp, this._model.heroHp + 40);
                this.audio.playUpgrade(2);
                this._floats.push({ x: 315, y: 120, vy: -50, text: '+40 HP', color: '#4ADE80', size: 26, life: 1.0, maxLife: 1.0 });
            } else {
                this.audio.playUiError();
                this._floats.push({ x: 160, y: 380, vy: -40, text: '10G 回血药', color: '#FCA5A5', size: 18, life: 0.8, maxLife: 0.8 });
            }
            return;
        }

        // Right side rail: Refresh & Upgrade Pegs (8G)
        if (p.x > 1188 && p.y > 300) {
            if (this._model.gold >= 8) {
                this._model.gold -= 8;
                this._loadBoardForWave(this._model.wave);
                // Bonus: upgrade 5 blue pegs into gold!
                let upgraded = 0;
                for (const peg of this._pegs) {
                    if (peg.kind === 'blue' && upgraded < 6) {
                        peg.kind = 'gold';
                        upgraded++;
                    }
                }
                this.audio.playWaveClear();
                this._floats.push({ x: 640, y: 440, vy: -40, text: '棋盘刷新 + 黄金强化!', color: '#FDE047', size: 26, life: 1.0, maxLife: 1.0 });
            } else {
                this.audio.playUiError();
            }
            return;
        }

        this._onPointerMove();
        this._fireVolley(1);
    }

    private _fireOverchargeTriShot(): void {
        if (this._phase !== 'aim' && this._phase !== 'firing') return;
        if (!this._model.overchargeReady) {
            if (this._model.gold >= 12) {
                this._model.gold -= 12;
                this._model.overchargeReady = true;
            } else {
                this.audio.playUiError();
                this._floats.push({ x: 1088, y: 255, vy: -40, text: '需 12G 或下波充能', color: '#FCA5A5', size: 17, life: 0.8, maxLife: 0.8 });
                return;
            }
        }
        this._model.overchargeReady = false;
        this._fireVolley(3);
        this.audio.playOverdrive();
        this._floats.push({ x: CANNON_X, y: CANNON_Y + 42, vy: -50, text: '⚡ 超载三连齐射!', color: '#FDE047', size: 26, life: 1.0, maxLife: 1.0 });
    }

    private _fireVolley(count: number): void {
        if (this._balls.length >= 10) return;
        this._phase = 'firing';
        const totalBalls = count + this._model.mods.extraSplitBalls;
        const spread = totalBalls > 1 ? 0.16 : 0;
        for (let i = 0; i < totalBalls; i++) {
            const offset = (i - (totalBalls - 1) * 0.5) * spread;
            const ang = Math.max(-1.28, Math.min(1.28, this._aimAngle + offset));
            const speed = 645;
            this._balls.push({
                x: CANNON_X + Math.sin(ang) * 34,
                y: CANNON_Y + Math.cos(ang) * 34,
                vx: Math.sin(ang) * speed,
                vy: Math.cos(ang) * speed,
                r: 14,
                kind: this._model.selectedOrb,
                trail: [],
                bounces: 0,
                hasSplit: false,
                piercedIds: new Set<number>(),
            });
        }
        this.audio.playBurst();
        VfxDraw.spawnBurst(
            this._particles,
            CANNON_X + Math.sin(this._aimAngle) * 38,
            CANNON_Y + Math.cos(this._aimAngle) * 38,
            12,
            ORB_CONFIGS[this._model.selectedOrb].color,
            190,
            5,
            80
        );
    }

    private _pickRelic(index: number): void {
        const chosen = this._relicChoices[index];
        if (!chosen) return;
        this._model.applyRelic(chosen);
        this._model.advanceWave();
        this._persistSave();
        this._phase = 'aim';
        this._loadBoardForWave(this._model.wave);
        this._spawnWave(this._model.wave);
        this.audio.playMythicDraft();
        this._bannerText = `获得圣物【${chosen.name}】· 进入第 ${this._model.wave} 波！`;
        this._bannerTimer = 2.8;
    }

    private _restartRun(): void {
        this._model.resetRun();
        this._persistSave();
        this._balls = [];
        this._blasts = [];
        this._bolts = [];
        this._shotDamage = 0;
        this._combo = 0;
        this._retaliatePending = false;
        this._phase = 'aim';
        this._loadBoardForWave(1);
        this._spawnWave(1);
        this.audio.playWaveClear();
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._bannerTimer > 0) this._bannerTimer -= dt;
        if (this._heroFlash > 0) this._heroFlash -= dt;
        if (this._heroAttackAnim > 0) this._heroAttackAnim -= dt;

        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._shake = 0;
            this._viewport.setShake(0, 0);
        }

        for (const p of this._pegs) if (p.hitFlash > 0) p.hitFlash -= dt * 3.5;
        for (const b of this._buckets) if (b.glow > 0) b.glow -= dt * 2.2;
        for (const e of this._enemies) if (e.hitFlash > 0) e.hitFlash -= dt * 4;
        for (let i = this._bolts.length - 1; i >= 0; i--) {
            this._bolts[i].life -= dt;
            if (this._bolts[i].life <= 0) this._bolts.splice(i, 1);
        }

        if (this._phase === 'aim' || this._phase === 'firing') {
            this._stepBallPhysics(dt);
            this._stepHeroBlasts(dt);
            this._stepEnemyRetaliation(dt);
        }

        this._render(dt);
    }

    private _stepBallPhysics(dt: number): void {
        const substeps = 5;
        const subDt = dt / substeps;
        const gravity = 560;

        for (let i = this._balls.length - 1; i >= 0; i--) {
            const ball = this._balls[i];
            for (let s = 0; s < substeps; s++) {
                ball.vy += gravity * subDt;
                ball.x += ball.vx * subDt;
                ball.y += ball.vy * subDt;

                if (ball.x - ball.r < BOARD_LEFT) {
                    ball.x = BOARD_LEFT + ball.r;
                    ball.vx = Math.abs(ball.vx) * 0.86;
                } else if (ball.x + ball.r > BOARD_RIGHT) {
                    ball.x = BOARD_RIGHT - ball.r;
                    ball.vx = -Math.abs(ball.vx) * 0.86;
                }
                if (ball.y - ball.r < BOARD_TOP) {
                    ball.y = BOARD_TOP + ball.r;
                    ball.vy = Math.abs(ball.vy) * 0.86;
                }

                for (let pi = 0; pi < this._pegs.length; pi++) {
                    const peg = this._pegs[pi];
                    if (!peg.alive) continue;
                    const dx = ball.x - peg.x;
                    const dy = ball.y - peg.y;
                    const dist = Math.hypot(dx, dy);
                    const minD = ball.r + peg.r;
                    if (dist < minD && dist > 0.001) {
                        // Venom Pierce orb passes straight through non-bomb/non-crystal pegs!
                        if (ball.kind === 'venom' && peg.kind !== 'bomb' && peg.kind !== 'crystal') {
                            if (!ball.piercedIds.has(pi)) {
                                ball.piercedIds.add(pi);
                                this._onPegHit(ball, peg);
                            }
                            continue;
                        }
                        const nx = dx / dist;
                        const ny = dy / dist;
                        ball.x = peg.x + nx * minD;
                        ball.y = peg.y + ny * minD;
                        const dot = ball.vx * nx + ball.vy * ny;
                        const restitution = peg.kind === 'bomb' ? 1.15 : 0.86;
                        ball.vx = ball.vx - (1 + restitution) * dot * nx + (Math.random() - 0.5) * 26;
                        ball.vy = ball.vy - (1 + restitution) * dot * ny;
                        const spd = Math.hypot(ball.vx, ball.vy);
                        if (spd > 820) {
                            ball.vx = (ball.vx / spd) * 820;
                            ball.vy = (ball.vy / spd) * 820;
                        }
                        this._onPegHit(ball, peg);
                        break;
                    }
                }
            }

            ball.trail.push({ x: ball.x, y: ball.y });
            if (ball.trail.length > 14) ball.trail.shift();

            if (ball.y >= BOARD_BOTTOM) {
                this._resolveBallBucket(ball);
                this._balls.splice(i, 1);
            }
        }

        if (this._balls.length === 0 && this._phase === 'firing') {
            this._phase = 'aim';
            const alivePegs = this._pegs.filter((p) => p.alive).length;
            if (alivePegs < 14) {
                this._loadBoardForWave(this._model.wave);
                this.audio.playWaveClear();
            }
        }
    }

    private _onPegHit(ball: Ball, peg: Peg): void {
        peg.hitFlash = 1;
        this._combo++;
        ball.bounces++;

        const { damage, gold, isCrit } = this._model.computePegGain(peg.kind);
        if (gold > 0) this._model.gold += gold;

        let col = '#38BDF8';
        if (peg.kind === 'gold') col = '#FACC15';
        else if (peg.kind === 'red') col = '#F87171';
        else if (peg.kind === 'crystal') {
            col = '#67E8F9';
            this._chainLightningFrom(peg.x, peg.y, this._model.mods.lightningChains, '#67E8F9');
        } else if (peg.kind === 'bomb') {
            col = '#FB923C';
            peg.alive = false;
            this._shake = 10;
            this.audio.playShatter(this._combo, true);
            const radius = 92 + this._model.mods.bombRadiusBonus;
            VfxDraw.spawnBurst(this._particles, peg.x, peg.y, 24, '#FB923C', 290, 7, 140);
            for (const other of this._pegs) {
                if (other.alive && other !== peg && Math.hypot(other.x - peg.x, other.y - peg.y) < radius) {
                    other.alive = false;
                    this._shotDamage += ball.kind === 'fire' ? 18 : 11;
                    VfxDraw.spawnBurst(this._particles, other.x, other.y, 6, '#FACC15', 140, 4, 90);
                }
            }
        }

        // Frost Split orb spawns 2 mini-balls on first crystal/red hit!
        if (ball.kind === 'frost' && !ball.hasSplit && (peg.kind === 'crystal' || peg.kind === 'red') && this._balls.length < 10) {
            ball.hasSplit = true;
            for (const dir of [-1, 1]) {
                this._balls.push({
                    x: ball.x,
                    y: ball.y,
                    vx: dir * 240 + (Math.random() - 0.5) * 60,
                    vy: -260,
                    r: 12,
                    kind: 'frost',
                    trail: [],
                    bounces: 0,
                    hasSplit: true,
                    piercedIds: new Set<number>(),
                });
            }
            this.audio.playComboMilestone(20);
            this._floats.push({ x: peg.x, y: peg.y - 26, vy: -55, text: '❄️ 寒霜分裂!', color: '#67E8F9', size: 22, life: 0.9, maxLife: 0.9 });
        }

        if (peg.kind !== 'bomb') {
            if (peg.kind === 'blue' || peg.kind === 'gold' || peg.kind === 'red') peg.alive = false;
            this.audio.playHit(this._combo, isCrit);
            VfxDraw.spawnBurst(this._particles, peg.x, peg.y, 8, col, 150, 4.5, 110);
        }

        if (ball.kind === 'lightning') {
            this._chainLightningFrom(peg.x, peg.y, this._model.mods.lightningChains, '#38BDF8');
        }

        this._shotDamage += damage;
        this._floats.push({ x: peg.x, y: peg.y - 12, vy: -48, text: `+${damage}`, color: col, size: isCrit ? 21 : 17, life: 0.65, maxLife: 0.65 });
    }

    private _chainLightningFrom(x: number, y: number, count: number, color: string): void {
        const candidates = this._pegs
            .filter((p) => p.alive && Math.hypot(p.x - x, p.y - y) > 12 && Math.hypot(p.x - x, p.y - y) < 185)
            .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        for (let i = 0; i < Math.min(count, candidates.length); i++) {
            const target = candidates[i];
            target.hitFlash = 1;
            this._shotDamage += Math.round(9 * this._model.mods.pegScoreMult);
            this._bolts.push({ x1: x, y1: y, x2: target.x, y2: target.y, color, life: 0.28, seed: this._time * 12 + i });
        }
    }

    private _resolveBallBucket(ball: Ball): void {
        let best = this._buckets[0];
        let minDist = Infinity;
        for (const b of this._buckets) {
            const d = Math.abs(ball.x - b.x);
            if (d < minDist) {
                minDist = d;
                best = b;
            }
        }
        best.glow = 1;
        const dmg = this._model.computeFinalShotDamage(this._shotDamage, best.mult, ball.kind);
        // Only clear accumulated damage when last ball in volley lands
        if (this._balls.length <= 1) {
            this._shotDamage = 0;
            this._combo = 0;
        } else {
            this._shotDamage = Math.round(this._shotDamage * 0.45);
        }

        if (best.isChest) {
            this._model.gold += 7;
            const heal = this._model.mods.chestHealBonus;
            this._model.heroHp = Math.min(this._model.heroMaxHp, this._model.heroHp + heal);
            this.audio.playPickup(4);
            this._floats.push({ x: best.x, y: 610, vy: -60, text: `宝箱 +7G +${heal}HP`, color: '#FDE047', size: 20, life: 1.0, maxLife: 1.0 });
        } else {
            this.audio.playComboMilestone(best.mult * 10);
            this._floats.push({ x: best.x, y: 610, vy: -68, text: `${best.label} 暴击!`, color: '#38BDF8', size: 26, life: 1.1, maxLife: 1.1 });
        }

        const lead = this._enemies.find((e) => e.hp > 0);
        if (lead) {
            this._heroAttackAnim = 0.55;
            this._blasts.push({
                x: 375,
                y: 190,
                tx: lead.x - 45,
                ty: lead.y + 8,
                progress: 0,
                damage: dmg,
                kind: ball.kind,
                applied: false,
            });
            this._retaliatePending = true;
            this._retaliateDelay = 0.9;
        }
    }

    private _stepHeroBlasts(dt: number): void {
        for (let i = this._blasts.length - 1; i >= 0; i--) {
            const bl = this._blasts[i];
            bl.progress += dt * 3.6;
            if (bl.progress >= 1 && !bl.applied) {
                bl.applied = true;
                this._applyDamageToEnemies(bl.damage, bl.kind);
            }
            if (bl.progress >= 1.35) this._blasts.splice(i, 1);
        }
    }

    private _applyDamageToEnemies(dmg: number, kind: OrbKind): void {
        const alive = this._enemies.filter((e) => e.hp > 0);
        if (alive.length === 0) return;

        const dealTo = (enemy: Enemy, amount: number, primary: boolean) => {
            let rem = amount;
            if (enemy.shield > 0) {
                const eff = kind === 'lightning' ? Math.round(rem * 1.5) : rem;
                const broke = Math.min(enemy.shield, eff);
                enemy.shield -= broke;
                rem = Math.max(0, rem - broke);
            }
            enemy.hp = Math.max(0, enemy.hp - rem);
            enemy.hitFlash = 1;

            // Frost orb delays heavy enemy attacks!
            if (kind === 'frost' && primary) {
                enemy.frozenTurns = Math.max(enemy.frozenTurns, 1);
            }
            // Venom orb + Venom Flask relic stack poison
            const poisonAdd = (kind === 'venom' ? 10 : 0) + this._model.mods.venomStacksPerHit;
            if (poisonAdd > 0) enemy.poison += poisonAdd;

            // Heavy-charge break mechanic!
            if (primary && enemy.intent === 'heavy' && amount >= 95) {
                enemy.intent = 'attack';
                enemy.intentValue = Math.round(enemy.intentValue * 0.4);
                this._floats.push({ x: enemy.x, y: enemy.y - 115, vy: -60, text: '💥 破招打断!', color: '#38BDF8', size: 26, life: 1.1, maxLife: 1.1 });
            }

            if (enemy.hp <= 0) {
                this._model.kills += 1;
                this._model.save.totalKills += 1;
            }
        };

        const primary = alive[0];
        dealTo(primary, dmg, true);
        this._shake = 12;
        this.audio.playBossBreak();
        VfxDraw.spawnBurst(this._particles, primary.x - 20, primary.y, 28, ORB_CONFIGS[kind].color, 320, 8, 160);
        this._floats.push({ x: primary.x, y: primary.y - 80, vy: -70, text: `-${dmg}`, color: '#FDE047', size: 36, life: 1.15, maxLife: 1.15 });

        const splashRatio = kind === 'fire' ? 0.55 : 0.35;
        for (let i = 1; i < alive.length; i++) {
            const sub = Math.round(dmg * splashRatio);
            dealTo(alive[i], sub, false);
            this._floats.push({ x: alive[i].x, y: alive[i].y - 50, vy: -55, text: `-${sub}`, color: '#FB923C', size: 24, life: 1.0, maxLife: 1.0 });
        }

        if (this._enemies.every((e) => e.hp <= 0)) {
            this._retaliatePending = false;
            this._balls = [];
            this._relicChoices = this._model.pickRelicChoices(3);
            this._phase = 'relic_draft';
            this.audio.playWaveClear();
        }
    }

    private _stepEnemyRetaliation(dt: number): void {
        if (!this._retaliatePending || this._balls.length > 0 || this._blasts.length > 0) return;
        this._retaliateDelay -= dt;
        if (this._retaliateDelay > 0) return;
        this._retaliatePending = false;

        let totalAttack = 0;
        for (const e of this._enemies) {
            if (e.hp <= 0) continue;
            // Tick poison first!
            if (e.poison > 0) {
                e.hp = Math.max(0, e.hp - e.poison);
                this._floats.push({ x: e.x, y: e.y - 30, vy: -45, text: `☠️ -${e.poison}`, color: '#4ADE80', size: 20, life: 0.9, maxLife: 0.9 });
                e.poison = Math.max(0, e.poison - 3);
                if (e.hp <= 0) continue;
            }
            if (e.frozenTurns > 0) {
                e.frozenTurns--;
                this._floats.push({ x: e.x, y: e.y - 60, vy: -40, text: '❄️ 冰冻跳过', color: '#67E8F9', size: 18, life: 0.9, maxLife: 0.9 });
                continue;
            }
            if (e.intent === 'shield') {
                const lead = this._enemies.find((x) => x.hp > 0);
                if (lead) lead.shield += e.intentValue;
                this._floats.push({ x: e.x, y: e.y - 55, vy: -42, text: `🛡 +${e.intentValue}`, color: '#60A5FA', size: 20, life: 0.9, maxLife: 0.9 });
            } else {
                totalAttack += e.intentValue;
            }
        }

        if (this._enemies.every((e) => e.hp <= 0)) {
            this._relicChoices = this._model.pickRelicChoices(3);
            this._phase = 'relic_draft';
            this.audio.playWaveClear();
            return;
        }

        if (totalAttack > 0) {
            const res = this._model.applyHeroDamage(totalAttack);
            this._heroFlash = 0.45;
            this._shake = 8;
            this.audio.playDamageTaken();
            const txt = res.shieldAbsorbed > 0 ? `🛡格挡${res.shieldAbsorbed} -${res.hpLost}` : `-${res.hpLost}`;
            this._floats.push({ x: 315, y: 120, vy: -50, text: txt, color: '#F87171', size: 26, life: 1.0, maxLife: 1.0 });
            if (res.dead) {
                this._phase = 'defeat';
                this._persistSave();
            }
        }
        this._rollNextIntents();
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        // 1. Top Dungeon Hall: Hero + Shield + Enemies + Telegraphed Intent Badges
        const heroBob = Math.sin(this._time * 3.5) * 3;
        const heroLunge = this._heroAttackAnim > 0 ? Math.sin((this._heroAttackAnim / 0.55) * Math.PI) * 18 : 0;
        VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            'hero',
            315 + heroLunge,
            196 + heroBob,
            150,
            162,
            0,
            1,
            false,
            this._heroFlash > 0 ? '#FF8888' : null
        );
        VfxDraw.drawHpBar(g, 315, 78, 124, 14, this._model.heroHp / this._model.heroMaxHp, '#38D44C');
        VfxDraw.drawText(
            vfx,
            `${this._model.heroHp}/${this._model.heroMaxHp}${this._model.heroShield > 0 ? `  🛡${this._model.heroShield}` : ''}`,
            315,
            52,
            '800 15px system-ui',
            this._model.heroShield > 0 ? '#67E8F9' : '#DCFCE7',
            '#0A0D14',
            3.5,
            'center'
        );

        for (const e of this._enemies) {
            if (e.hp <= 0) continue;
            const eBob = Math.sin(this._time * 2.8 + e.x * 0.01) * 3;
            const recoil = e.hitFlash > 0 ? e.hitFlash * 10 : 0;
            VfxDraw.drawSpriteFit(
                g,
                this._atlas,
                e.spriteKey,
                e.x + recoil,
                e.y + eBob,
                e.spriteKey === 'golem' ? 248 : 115,
                e.h,
                0,
                1,
                false,
                e.frozenTurns > 0 ? '#93C5FD' : e.hitFlash > 0.2 ? '#FFCCAA' : null
            );
            const barY = e.spriteKey === 'golem' ? 28 : 156;
            const barW = e.spriteKey === 'golem' ? 136 : 82;
            VfxDraw.drawHpBar(g, e.x, barY, barW, 12, e.hp / e.maxHp, '#EF4444');
            // Intent Badge right above HP bar!
            const intentStr =
                e.intent === 'heavy'
                    ? `🔥蓄力 ${e.intentValue}`
                    : e.intent === 'shield'
                    ? `🛡护盾 ${e.intentValue}`
                    : `⚔️ ${e.intentValue}`;
            const intentCol = e.intent === 'heavy' ? '#FDE047' : e.intent === 'shield' ? '#60A5FA' : '#FCA5A5';
            VfxDraw.drawText(vfx, intentStr, e.x, barY - 24, '900 15px system-ui', intentCol, '#0A0D14', 3.5, 'center');
            if (e.shield > 0 || e.poison > 0) {
                const status = `${e.shield > 0 ? `🛡${e.shield} ` : ''}${e.poison > 0 ? `☠️${e.poison}` : ''}`;
                VfxDraw.drawText(vfx, status, e.x, barY + 10, '800 14px system-ui', '#67E8F9', '#0A0D14', 3, 'center');
            }
        }

        // 2. Dotted Aim Trajectory Preview (matches selected orb color!)
        if (this._phase === 'aim' || this._phase === 'firing') {
            const aimCol = ORB_CONFIGS[this._model.selectedOrb].color;
            let px = CANNON_X + Math.sin(this._aimAngle) * 36;
            let py = CANNON_Y + Math.cos(this._aimAngle) * 36;
            let vx = Math.sin(this._aimAngle) * 645;
            let vy = Math.cos(this._aimAngle) * 645;
            for (let i = 0; i < 18; i++) {
                vy += 560 * 0.025;
                px += vx * 0.025;
                py += vy * 0.025;
                if (px < BOARD_LEFT + 14) { px = BOARD_LEFT + 14; vx = Math.abs(vx); }
                if (px > BOARD_RIGHT - 14) { px = BOARD_RIGHT - 14; vx = -Math.abs(vx); }
                if (py > BOARD_BOTTOM - 20) break;
                const a = (1 - i / 18) * 0.85;
                VfxDraw.withAlpha(vfx, a, () => {
                    vfx.drawCircle(px, py, 4.5, aimCol);
                    vfx.drawCircle(px, py, 2.2, '#FFFFFF');
                });
            }
        }

        // 3. Pegs
        for (const p of this._pegs) {
            if (!p.alive) continue;
            const scale = 1 + p.hitFlash * 0.28;
            if (p.kind === 'crystal') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'crystal', p.x, p.y, 34 * scale, 44 * scale);
            } else if (p.kind === 'bomb') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'bomb', p.x, p.y, 44 * scale, 44 * scale);
            } else {
                const fill = p.kind === 'blue' ? '#2563EB' : p.kind === 'gold' ? '#F59E0B' : '#DC2626';
                const rim = p.kind === 'blue' ? '#60A5FA' : p.kind === 'gold' ? '#FDE047' : '#FCA5A5';
                const r = p.r * scale;
                g.drawCircle(p.x, p.y, r + 2.5, '#090D1A');
                g.drawCircle(p.x, p.y, r, fill, rim, 2);
                VfxDraw.withAlpha(g, 0.75, () => {
                    g.drawCircle(p.x - r * 0.3, p.y - r * 0.32, r * 0.32, '#FFFFFF');
                });
            }
        }

        // 4. Ornate Gold Cannon
        VfxDraw.drawSpriteFit(g, this._atlas, 'cannon', CANNON_X, CANNON_Y, 84, 96, -this._aimAngle);

        // 5. Bucket Glows
        for (const b of this._buckets) {
            if (b.glow > 0.02) {
                VfxDraw.drawGlowCircle(vfx, b.x, 668, 52, b.isChest ? '#FDE047' : '#38BDF8', b.glow * 0.85);
            }
        }

        // 6. Active Elemental Orbs & Trails
        for (const ball of this._balls) {
            const trailCol = ORB_CONFIGS[ball.kind].color;
            for (let t = 0; t < ball.trail.length; t++) {
                const ratio = (t + 1) / ball.trail.length;
                const pt = ball.trail[t];
                VfxDraw.withAlpha(vfx, ratio * 0.55, () => {
                    vfx.drawCircle(pt.x, pt.y, ball.r * ratio * 0.95, trailCol);
                });
            }
            const spriteKey = ball.kind === 'fire' ? 'fire_orb' : 'lightning_orb';
            const tint = ball.kind === 'venom' ? '#86EFAC' : ball.kind === 'frost' ? '#BAE6FD' : null;
            VfxDraw.drawSpriteFit(vfx, this._atlas, spriteKey, ball.x, ball.y, 42, 42, this._time * 6, 1, false, tint);
        }

        // 7. Chain Lightning Bolts
        for (const bolt of this._bolts) {
            VfxDraw.withAlpha(vfx, Math.min(1, bolt.life * 4), () => {
                VfxDraw.drawLightning(vfx, bolt.x1, bolt.y1, bolt.x2, bolt.y2, bolt.color, '#FFFFFF', 7, 14, bolt.seed, 4);
            });
        }

        // 8. Hero Giant Blast VFX
        for (const bl of this._blasts) {
            const t = Math.min(1, bl.progress);
            const curX = bl.x + (bl.tx - bl.x) * t;
            const curY = bl.y + (bl.ty - bl.y) * t;
            const colOuter = ORB_CONFIGS[bl.kind].color;
            const fade = bl.progress > 1 ? Math.max(0, 1 - (bl.progress - 1) * 3) : 1;
            VfxDraw.withAlpha(vfx, fade, () => {
                const cone = [bl.x, bl.y - 6, curX, curY - 46 * t, curX + 34, curY, curX, curY + 46 * t, bl.x, bl.y + 6];
                vfx.drawPoly(0, 0, cone, colOuter);
                const coreCone = [bl.x + 20, bl.y - 2, curX - 10, curY - 22 * t, curX + 18, curY, curX - 10, curY + 22 * t, bl.x + 20, bl.y + 2];
                vfx.drawPoly(0, 0, coreCone, '#FEF9C3');
                VfxDraw.drawGlowCircle(vfx, curX, curY, 64 * (0.6 + t * 0.6), colOuter, 0.9);
            });
        }

        // 9. Orb Selector Bar + Overcharge Button + Side HUD + Owned Relics Bar
        for (let i = 0; i < ORB_ORDER.length; i++) {
            const k = ORB_ORDER[i];
            const cfg = ORB_CONFIGS[k];
            const active = this._model.selectedOrb === k;
            VfxDraw.drawButton(
                vfx,
                112 + i * 116,
                266,
                108,
                34,
                `${i + 1} ${cfg.shortLabel}`,
                active ? '#1D4ED8' : '#1E1B3A',
                active ? cfg.color : '#475569',
                active ? '#FFFFFF' : '#CBD5E1',
                14
            );
        }
        VfxDraw.drawButton(
            vfx,
            1004,
            266,
            168,
            34,
            this._model.overchargeReady ? '⚡ 三连齐射 (Space)' : '⚡ 充能三连 (12G)',
            this._model.overchargeReady ? '#B45309' : '#334155',
            this._model.overchargeReady ? '#FDE047' : '#64748B',
            '#FEF9C3',
            14
        );

        VfxDraw.drawText(vfx, `${this._model.gold}`, 33, 355, '800 16px system-ui', '#FDE047', '#0A0D14', 3, 'center');
        VfxDraw.drawText(vfx, '10G', 33, 418, '800 12px system-ui', '#4ADE80', '#0A0D14', 3, 'center');
        VfxDraw.drawText(vfx, '8G刷新', 1245, 365, '800 12px system-ui', '#FDE047', '#0A0D14', 3, 'center');
        VfxDraw.drawText(vfx, `${this._model.heroHp}`, 1245, 535, '800 15px system-ui', '#FCA5A5', '#0A0D14', 3, 'center');
        VfxDraw.drawText(
            vfx,
            `WAVE ${this._model.wave}  ·  最高波次 ${this._model.save.bestWave}`,
            640,
            10,
            '900 19px system-ui',
            '#E2E8F0',
            '#0A0D14',
            4,
            'center'
        );

        // Owned Relic Icons Strip (top-center)
        if (this._model.ownedRelics.length > 0) {
            const icons = this._model.ownedRelics.map((r) => r.icon).join(' ');
            VfxDraw.drawText(vfx, `圣物: ${icons}`, 640, 38, '800 16px system-ui', '#FDE047', '#0A0D14', 3.5, 'center');
        }
        if (this._shotDamage > 0) {
            VfxDraw.drawText(vfx, `⚡ 充能伤害 ${this._shotDamage} (x${this._combo})`, 640, 272, '900 20px system-ui', '#FDE047', '#0A0D14', 4, 'center');
        }

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);

        if (this._bannerTimer > 0) {
            VfxDraw.withAlpha(vfx, Math.min(1, this._bannerTimer), () => {
                VfxDraw.drawText(vfx, this._bannerText, 640, 232, '800 19px system-ui', '#FEF08A', '#0A0D14', 4, 'center');
            });
        }

        // 10. 3-of-1 Roguelite Relic Draft Overlay
        if (this._phase === 'relic_draft') {
            this._renderRelicModal(vfx);
        } else if (this._phase === 'defeat') {
            this._renderDefeatModal(vfx);
        }
    }

    private _renderRelicModal(vfx: Laya.Graphics): void {
        VfxDraw.withAlpha(vfx, 0.78, () => {
            vfx.drawRect(0, 0, 1280, 720, '#070612');
        });
        VfxDraw.drawText(vfx, `🏆 第 ${this._model.wave} 波全灭！选择 1 枚构筑圣物`, 640, 130, '900 32px system-ui', '#FDE047', '#0A0D14', 5, 'center');
        VfxDraw.drawText(vfx, '点击卡片或按数字键 1 / 2 / 3 领取', 640, 175, '700 16px system-ui', '#CBD5E1', '#0A0D14', 3, 'center');

        for (let i = 0; i < this._relicChoices.length; i++) {
            const r = this._relicChoices[i];
            const cx = 310 + i * 330;
            vfx.drawRect(cx - 140, 220, 280, 310, '#16132B', r.color, 3.5);
            VfxDraw.drawGlowCircle(vfx, cx, 295, 52, r.color, 0.45);
            VfxDraw.drawText(vfx, r.icon, cx, 268, '900 48px system-ui', '#FFFFFF', '#0A0D14', 4, 'center');
            VfxDraw.drawText(vfx, r.name, cx, 355, '900 24px system-ui', r.color, '#0A0D14', 4, 'center');
            // Wrap short description into 2 lines cleanly
            const mid = Math.ceil(r.desc.length / 2);
            const split = r.desc.indexOf('，') > 0 ? r.desc.indexOf('，') + 1 : mid;
            VfxDraw.drawText(vfx, r.desc.slice(0, split), cx, 405, '700 16px system-ui', '#E2E8F0', '#0A0D14', 3, 'center');
            VfxDraw.drawText(vfx, r.desc.slice(split), cx, 432, '700 16px system-ui', '#E2E8F0', '#0A0D14', 3, 'center');
            VfxDraw.drawButton(vfx, cx - 90, 470, 180, 42, `[${i + 1}] 装备此圣物`, '#1E293B', r.color, '#FEF08A', 16);
        }
    }

    private _renderDefeatModal(vfx: Laya.Graphics): void {
        VfxDraw.withAlpha(vfx, 0.82, () => {
            vfx.drawRect(0, 0, 1280, 720, '#09060E');
        });
        vfx.drawRect(340, 190, 600, 340, '#18142A', '#EF4444', 4);
        VfxDraw.drawText(vfx, '💀 勇者力竭倒下', 640, 225, '900 34px system-ui', '#FCA5A5', '#0A0D14', 5, 'center');
        VfxDraw.drawText(
            vfx,
            `抵达波次：WAVE ${this._model.wave}   ·   本局击杀：${this._model.kills}   ·   历史最高：WAVE ${this._model.save.bestWave}`,
            640,
            295,
            '800 18px system-ui',
            '#E2E8F0',
            '#0A0D14',
            3.5,
            'center'
        );
        VfxDraw.drawText(
            vfx,
            `已收集圣物：${this._model.ownedRelics.length} 枚`,
            640,
            345,
            '800 18px system-ui',
            '#FDE047',
            '#0A0D14',
            3.5,
            'center'
        );
        if (this.platform.isIaaMode) {
            VfxDraw.drawButton(vfx, 380, 440, 240, 56, '📺 激励复活 (满血+40盾)', '#15803D', '#4ADE80', '#FFFFFF', 17);
            VfxDraw.drawButton(vfx, 660, 440, 240, 56, '🔄 重新挑战 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        } else {
            VfxDraw.drawButton(vfx, 520, 440, 240, 56, '🔄 立即重新挑战 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        }
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('contextmenu', this._onContextMenu);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
