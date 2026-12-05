import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import {
    applyWallDamageWithGuts,
    BaguaGem,
    BULLET_HITBOX_SCALE,
    CORE_MAGNET_SCALE,
    DaoSkillDef,
    DaoSkillId,
    draftThreeDaoSkills,
    DynamicGate,
    FIXED_DT,
    getStageConfig,
    getTierSpec,
    GUTS_INVULN_SEC,
    hitDynamicGate,
    hitShootableCore,
    HITSTOP_BOSS_KILL_SEC,
    HITSTOP_HEAVY_SEC,
    HITSTOP_LIGHT_SEC,
    INPUT_BUFFER_SEC,
    LOW_HP_THRESHOLD,
    MAX_BULLETS,
    MAX_FIRE_POOLS,
    MAX_FLOATS,
    MAX_FRAME_DT,
    MAX_LIGHTNING_ARCS,
    MAX_PARTICLES,
    MAX_SQUAD_SLOTS,
    MAX_SUBSTEPS,
    MAX_TIER,
    MergeStep,
    MOVE_ACCEL,
    MOVE_DECEL,
    normalizePowerOfTwo,
    PLAYER_HURTBOX_SCALE,
    ShootableCore,
    Squad2048Queue,
    StageConfig,
    ZhenxieAudio,
    ZhenxieMetaModel,
} from './ZhenxieModel';
import {
    GamePhase,
    getUnitScreenX,
    LobbyTab,
    NonBlockingBanner,
    PooledBullet,
    PooledFirePool,
    PooledFloatText,
    PooledLightning,
    PooledParticle,
    projectRunway,
    QualityTier,
    RenderBoss,
    RenderChest,
    RenderGatePair,
    RenderHazard,
    RenderJiangshi,
    RUN_PLAYER_Y,
    VH,
    VIEW_DIST,
    VW,
    WALL_Y,
    ZhenxieRenderer,
    ZhenxieRenderState,
} from './ZhenxieRenderer';

export class ZhenxieGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private readonly _renderer = new ZhenxieRenderer();
    private readonly _meta = new ZhenxieMetaModel();
    private readonly _sfx = new ZhenxieAudio();
    private readonly _squad = new Squad2048Queue();

    // Fixed-timestep & interpolation state
    private _accum = 0;
    private _time = 0;
    private _hitStop = 0;
    private _shake = 0;
    private _cameraZoom = 1;
    private _fpsWindowTime = 0;
    private _fpsFrames = 0;
    private _lowFpsStrikes = 0;
    private _qualityCooldown = 0;
    private _quality: QualityTier = 'high';

    // Core phase & run state
    private _phase: GamePhase = 'lobby';
    private _lobbyTab: LobbyTab = 'play';
    private _stageCfg: StageConfig = getStageConfig(1);
    private _z = 0;
    private _runSpeed = 355;
    private _laneX = 0;         // [-1, 1]
    private _prevLaneX = 0;
    private _laneVx = 0;
    private _targetLaneX: number | null = null;
    private _bossTransition = 0;

    // Wall, Guts & Skills
    private _wallHp = 1000;
    private _wallMaxHp = 1000;
    private _gutsUsed = false;
    private _invulnTimer = 0;
    private _rapidFireTimer = 0;
    private _heartbeatTimer = 0;
    private _skillLevels: Partial<Record<DaoSkillId, number>> = {};
    private _skillChoices: DaoSkillDef[] = [];
    private _phaseBeforeSkill: 'run' | 'boss' = 'run';
    private _bellAngle = 0;
    private _bellHitCooldown = 0;

    // World entities
    private _nextEntityId = 1;
    private _gates: RenderGatePair[] = [];
    private _cores: ShootableCore[] = [];
    private _chests: RenderChest[] = [];
    private _hazards: RenderHazard[] = [];
    private _enemies: RenderJiangshi[] = [];
    private _boss: RenderBoss = this._emptyBoss();
    private _bossWaveTimer = 0;
    private _bossWeakpointCooldown = 0;

    // Pre-allocated zero-GC VFX pools
    private readonly _bullets: PooledBullet[] = [];
    private readonly _particles: PooledParticle[] = [];
    private readonly _floats: PooledFloatText[] = [];
    private readonly _lightnings: PooledLightning[] = [];
    private readonly _firePools: PooledFirePool[] = [];
    private _bulletCursor = 0;
    private _particleCursor = 0;
    private _floatCursor = 0;
    private _lightningCursor = 0;
    private _fireCursor = 0;

    // Directional Threat & Non-Blocking Banner
    private _edgeThreatLeft = 0;
    private _edgeThreatRight = 0;
    private _edgeThreatTop = 0;
    private _banner: NonBlockingBanner | null = null;

    // Run stats
    private _killsThisRun = 0;
    private _mergesThisRun = 0;
    private _highestTierRun = 2;
    private _victory = false;
    private _rewardIngots = 0;
    private _droppedGem: BaguaGem | null = null;

    // Controls & Input Buffer
    private _dragging = false;
    private _dragStartX = 0;
    private _dragStartLane = 0;
    private _dragMovedPx = 0;
    private _keyLeft = false;
    private _keyRight = false;
    private _splitBuffer = 0;
    private _mergeBuffer = 0;
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    private _emptyBoss(): RenderBoss {
        return {
            active: false,
            name: '千年紫袍尸王',
            x: VW * 0.5,
            y: 325,
            hp: 1000,
            maxHp: 1000,
            flashTimer: 0,
            stunTimer: 0,
            weakpointHp: 300,
            weakpointMaxHp: 300,
            weakpointActive: false,
            attackCharge: 0,
        };
    }

    protected override onInit(): void {
        this._meta.load();
        this._sfx.muted = this._meta.data.muted;
        this._stageCfg = getStageConfig(this._meta.data.stage);

        this._initPools();

        this._vp = new VerticalViewport(this.root, '#09131F');
        this._layer = new Laya.Sprite();
        this._layer.size(VW, VH);
        this._vp.content.addChild(this._layer);

        // Pre-populate ambient lobby preview track
        this._prepareRun(false);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onPointerUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = true;
            if (e.code === 'Space') {
                e.preventDefault();
                this._sfx.unlock();
                if (this._phase === 'lobby') {
                    this._startRun();
                } else if (this._phase === 'run' || this._phase === 'boss') {
                    this._splitBuffer = INPUT_BUFFER_SEC;
                } else if (this._phase === 'result') {
                    this._startRun();
                }
            }
            if (e.code === 'KeyE' || e.code === 'KeyF') {
                if (this._phase === 'run' || this._phase === 'boss') {
                    this._mergeBuffer = INPUT_BUFFER_SEC;
                }
            }
            if (this._phase === 'skill') {
                if (e.code === 'Digit1') this._pickSkill(0);
                if (e.code === 'Digit2') this._pickSkill(1);
                if (e.code === 'Digit3') this._pickSkill(2);
            }
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = false;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = false;
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    protected override onStart(): void {
        this._renderFrame(1);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onPointerDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onPointerMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onPointerUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onPointerUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('keyup', this._keyUpHandler);
        }
        this._vp?.dispose();
    }

    // ==================== Pre-Allocated Object Pools ====================

    private _initPools(): void {
        for (let i = 0; i < MAX_BULLETS; i++) {
            this._bullets.push({
                active: false, x: 0, y: 0, vx: 0, vy: 0, damage: 0, pierceLeft: 0, ricochetLeft: 0,
                aoeRadius: 0, frost: false, fire: false, isBeam: false, color: '#FDE047', tier: 2, life: 0, radius: 8,
            });
        }
        for (let i = 0; i < MAX_PARTICLES; i++) {
            this._particles.push({
                active: false, x: 0, y: 0, vx: 0, vy: 0, size: 5, color: '#FEF08A', life: 0, maxLife: 0.4, gravity: 220,
            });
        }
        for (let i = 0; i < MAX_FLOATS; i++) {
            this._floats.push({
                active: false, x: 0, y: 0, vy: -70, text: '', color: '#FFFFFF', size: 20, life: 0, maxLife: 0.7,
            });
        }
        for (let i = 0; i < MAX_LIGHTNING_ARCS; i++) {
            this._lightnings.push({
                active: false, x1: 0, y1: 0, x2: 0, y2: 0, color: '#FACC15', life: 0, maxLife: 0.2, seed: 1,
            });
        }
        for (let i = 0; i < MAX_FIRE_POOLS; i++) {
            this._firePools.push({
                active: false, x: 0, y: 0, radius: 64, dps: 40, life: 0, maxLife: 2.5,
            });
        }
    }

    private _clearPools(): void {
        for (const b of this._bullets) b.active = false;
        for (const p of this._particles) p.active = false;
        for (const f of this._floats) f.active = false;
        for (const l of this._lightnings) l.active = false;
        for (const fp of this._firePools) fp.active = false;
    }

    private _spawnBullet(
        x: number, y: number, vx: number, vy: number, damage: number,
        pierce: number, ricochet: number, aoe: number, frost: boolean, fire: boolean,
        isBeam: boolean, color: string, tier: number, radius: number
    ): void {
        const b = this._bullets[this._bulletCursor];
        this._bulletCursor = (this._bulletCursor + 1) % MAX_BULLETS;
        b.active = true;
        b.x = x;
        b.y = y;
        b.vx = vx;
        b.vy = vy;
        b.damage = damage;
        b.pierceLeft = pierce;
        b.ricochetLeft = ricochet;
        b.aoeRadius = aoe;
        b.frost = frost;
        b.fire = fire;
        b.isBeam = isBeam;
        b.color = color;
        b.tier = tier;
        b.life = 1.35;
        b.radius = radius;
    }

    private _spawnBurst(x: number, y: number, color: string, count: number, speed = 220): void {
        const scale = this._quality === 'high' ? 1 : this._quality === 'medium' ? 0.6 : 0.3;
        const n = Math.max(2, Math.round(count * scale));
        for (let i = 0; i < n; i++) {
            const p = this._particles[this._particleCursor];
            this._particleCursor = (this._particleCursor + 1) % MAX_PARTICLES;
            const ang = Math.random() * Math.PI * 2;
            const spd = speed * (0.35 + Math.random() * 0.85);
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd - 50;
            p.size = 4 + Math.random() * 5;
            p.color = color;
            p.maxLife = 0.28 + Math.random() * 0.25;
            p.life = p.maxLife;
            p.gravity = 260;
        }
    }

    private _spawnFloat(x: number, y: number, text: string, color: string, size = 21): void {
        const f = this._floats[this._floatCursor];
        this._floatCursor = (this._floatCursor + 1) % MAX_FLOATS;
        f.active = true;
        f.x = x + (Math.random() - 0.5) * 18;
        f.y = y;
        f.vy = -78;
        f.text = text;
        f.color = color;
        f.size = size;
        f.maxLife = 0.72;
        f.life = f.maxLife;
    }

    private _spawnLightning(x1: number, y1: number, x2: number, y2: number, color = '#FACC15'): void {
        const l = this._lightnings[this._lightningCursor];
        this._lightningCursor = (this._lightningCursor + 1) % MAX_LIGHTNING_ARCS;
        l.active = true;
        l.x1 = x1;
        l.y1 = y1;
        l.x2 = x2;
        l.y2 = y2;
        l.color = color;
        l.maxLife = 0.22;
        l.life = 0.22;
        l.seed = Math.floor(Math.random() * 1000);
    }

    private _spawnFirePool(x: number, y: number, radius: number, dps: number): void {
        const fp = this._firePools[this._fireCursor];
        this._fireCursor = (this._fireCursor + 1) % MAX_FIRE_POOLS;
        fp.active = true;
        fp.x = x;
        fp.y = y;
        fp.radius = radius;
        fp.dps = dps;
        fp.maxLife = 2.8;
        fp.life = 2.8;
    }

    private _showBanner(text: string, subText: string, color = '#FEF08A', duration = 1.65): void {
        this._banner = { text, subText, color, life: duration, maxLife: duration };
    }

    // ==================== Stage & 3-Wave Runway Generation ====================

    private _startRun(): void {
        this._prepareRun(true);
        this._phase = 'run';
        this._showBanner(`第${this._stageCfg.stage}关 · ${this._stageCfg.name}`, '射控分核卡同数连合 · 射碎红门翻吉!', '#FEF08A', 2.0);
    }

    private _prepareRun(resetStats: boolean): void {
        this._stageCfg = getStageConfig(this._meta.data.stage);
        this._clearPools();
        this._squad.reset(this._meta.getStartTier());

        this._z = 0;
        this._laneX = 0;
        this._prevLaneX = 0;
        this._laneVx = 0;
        this._targetLaneX = null;
        this._bossTransition = 0;

        this._wallMaxHp = this._meta.getWallHpMax();
        this._wallHp = this._wallMaxHp;
        this._gutsUsed = false;
        this._invulnTimer = 0;
        this._rapidFireTimer = 0;
        this._heartbeatTimer = 0;
        this._hitStop = 0;
        this._shake = 0;
        this._cameraZoom = 1;
        this._skillLevels = {};
        this._skillChoices = [];
        this._edgeThreatLeft = 0;
        this._edgeThreatRight = 0;
        this._edgeThreatTop = 0;
        this._banner = null;

        if (resetStats) {
            this._killsThisRun = 0;
            this._mergesThisRun = 0;
            this._highestTierRun = this._squad.getHighestTier();
            this._victory = false;
            this._rewardIngots = 0;
            this._droppedGem = null;
        }

        this._buildRunwayLayout();
        this._boss = this._emptyBoss();
    }

    /** 3-Wave Tension-Climax-Breather Runway Generator with True 2048 Core Puzzles & Shoot-to-Flip Gates! */
    private _buildRunwayLayout(): void {
        this._gates = [];
        this._cores = [];
        this._chests = [];
        this._hazards = [];
        this._enemies = [];

        const len = this._stageCfg.trackLength;
        const hpScale = this._stageCfg.baseHpScale * this._meta.getDdaMultiplier();
        const startTier = this._meta.getStartTier();

        // 1. Shootable 2048 Cores placed along lanes so players can build chains like 4->8->16->32!
        const corePositions = [380, 620, 960, 1340, 1780, 2140, 2560, 2980, 3420, 3860];
        for (let i = 0; i < corePositions.length; i++) {
            const cz = corePositions[i];
            if (cz > len - 320) break;
            const lane = (i % 3 === 0 ? -0.56 : i % 3 === 1 ? 0.56 : 0) + (Math.random() - 0.5) * 0.14;
            const baseTier = normalizePowerOfTwo(startTier * (i >= 6 ? 4 : i >= 3 ? 2 : 1));
            this._cores.push({
                id: this._nextEntityId++,
                z: cz,
                laneX: Math.max(-0.78, Math.min(0.78, lane)),
                tier: baseTier,
                charge: 0,
                chargeNeeded: Math.round(48 * hpScale * (1 + i * 0.18)),
                flashTimer: 0,
                collected: false,
                fromDrop: false,
                bounceT: 0,
            });
        }

        // 2. Dynamic Red-to-Blue Archway Gate Pairs (4 strategic pairs along the street!)
        const gateZs = [860, 1920, 3040, len - 420];
        for (let i = 0; i < gateZs.length; i++) {
            const gz = gateZs[i];
            const redOnLeft = i % 2 === 0;
            const isFinale = i === gateZs.length - 1;
            const flipHp = Math.round((130 + i * 95) * hpScale);

            const makeRed = (side: 'left' | 'right'): DynamicGate => ({
                id: this._nextEntityId++,
                laneSide: side,
                isRed: true,
                effect: 'curse_halve',
                label: '煞门 ÷2',
                subLabel: '射击可翻吉',
                flipHp,
                flipMaxHp: flipHp,
                coreBonusTier: normalizePowerOfTwo(startTier * 2),
                flashTimer: 0,
            });

            const makeBlue = (side: 'left' | 'right'): DynamicGate => {
                if (isFinale) {
                    return {
                        id: this._nextEntityId++,
                        laneSide: side,
                        isRed: false,
                        effect: 'upgrade_all',
                        label: '×2 升阶',
                        subLabel: '全队破境迎王',
                        flipHp: 0,
                        flipMaxHp: 1,
                        coreBonusTier: 0,
                        flashTimer: 0,
                    };
                }
                const kind = i === 0 ? 'copy_top' : i === 1 ? 'rapid_fire' : 'upgrade_all';
                return {
                    id: this._nextEntityId++,
                    laneSide: side,
                    isRed: false,
                    effect: kind,
                    label: kind === 'upgrade_all' ? '×2 升阶' : kind === 'copy_top' ? '同阶连合' : '符速狂飙',
                    subLabel: kind === 'upgrade_all' ? '全队翻倍' : kind === 'copy_top' ? '复制最高道长' : '射速+45% 6秒',
                    flipHp: 0,
                    flipMaxHp: 1,
                    coreBonusTier: 0,
                    flashTimer: 0,
                };
            };

            this._gates.push({
                z: gz,
                left: redOnLeft ? makeRed('left') : makeBlue('left'),
                right: redOnLeft ? makeBlue('right') : makeRed('right'),
                triggered: false,
            });
        }

        // 3. Golden Daoist Treasure Chests (shoot open for 3-Choice Roguelike Skill Cards!)
        const chestZs = [1220, 2460, 3580];
        for (let i = 0; i < chestZs.length; i++) {
            const cz = chestZs[i];
            if (cz > len - 350) break;
            const hp = Math.round((125 + i * 110) * hpScale);
            this._chests.push({
                z: cz,
                laneX: i % 2 === 0 ? 0.55 : -0.55,
                hp,
                maxHp: hp,
                flashTimer: 0,
                opened: false,
            });
        }

        // 4. Spinning Cursed Saw-Wheel Hazards (encourages Split to straddle or Dodge!)
        const hazZs = [1560, 2740, 3720];
        for (let i = 0; i < hazZs.length; i++) {
            if (hazZs[i] > len - 360) break;
            this._hazards.push({
                z: hazZs[i],
                laneX: i % 2 === 0 ? 0 : i === 1 ? -0.45 : 0.45,
                radius: 44,
                hit: false,
            });
        }

        // 5. Three-Stage Wave Jiangshi Swarms (Tension -> Climax -> Breather)
        const waveCenters = [580, 1080, 1480, 1740, 2260, 2680, 3260, 3680];
        for (let w = 0; w < waveCenters.length; w++) {
            const wz = waveCenters[w];
            if (wz > len - 320) break;
            const count = 4 + Math.min(6, Math.floor(w * 0.75) + (this._stageCfg.stage >= 3 ? 1 : 0));
            for (let k = 0; k < count; k++) {
                const isElite = k === 0 && (w === 2 || w === 4 || w === 6 || w === 7);
                const isRunner = !isElite && (k % 3 === 1 && w >= 2);
                const isCone = !isElite && !isRunner && k % 2 === 0 && w >= 1;
                const kind: RenderJiangshi['kind'] = isElite ? 'elite' : isRunner ? 'runner' : isCone ? 'cone' : 'normal';
                const baseHp = isElite ? 220 : isCone ? 82 : isRunner ? 48 : 54;
                const hp = Math.round(baseHp * (1 + w * 0.24) * hpScale);
                const dropTier = isElite ? normalizePowerOfTwo(startTier * (w >= 6 ? 8 : w >= 4 ? 4 : 2)) : 0;
                this._enemies.push({
                    active: true,
                    id: this._nextEntityId++,
                    kind,
                    z: wz + (k - count * 0.5) * 34 + (Math.random() - 0.5) * 20,
                    x: VW * 0.5,
                    y: 260,
                    laneX: Math.max(-0.82, Math.min(0.82, ((k / Math.max(1, count - 1)) * 2 - 1) * 0.78 + (Math.random() - 0.5) * 0.12)),
                    hp,
                    maxHp: hp,
                    flashTimer: 0,
                    slowTimer: 0,
                    knockTimer: 0,
                    phaseOffset: Math.random() * 6.28,
                    dropCoreTier: dropTier,
                });
            }
        }
    }

    private _enterBossPhase(): void {
        this._phase = 'boss';
        this._bossTransition = 1;
        this._enemies = [];
        this._cores = [];
        this._gates = [];
        this._chests = [];
        this._hazards = [];

        const dda = this._meta.getDdaMultiplier();
        const bossHp = Math.round(this._stageCfg.bossHp * dda);
        this._boss = {
            active: true,
            name: this._stageCfg.bossName,
            x: VW * 0.5,
            y: 332,
            hp: bossHp,
            maxHp: bossHp,
            flashTimer: 0,
            stunTimer: 0,
            weakpointHp: Math.round(bossHp * 0.16),
            weakpointMaxHp: Math.round(bossHp * 0.16),
            weakpointActive: true,
            attackCharge: 0,
        };
        this._bossWaveTimer = 1.4;
        this._bossWeakpointCooldown = 0;

        this._sfx.playTempleBell();
        this._shake = 10;
        this._showBanner(`${this._boss.name} 降临！`, '击碎胸口弱点爆出同阶大核·现场 2048 绝杀！', '#F472B6', 2.4);
    }

    // ==================== Fixed-Timestep Main Loop & Quality Guard ====================

    private _onFrame(rawDt: number): void {
        const dt = Math.min(MAX_FRAME_DT, Math.max(0, rawDt));
        this._updateQualityGuard(dt);

        this._accum += dt;
        let steps = 0;
        while (this._accum >= FIXED_DT && steps < MAX_SUBSTEPS) {
            this._stepFixed(FIXED_DT);
            this._accum -= FIXED_DT;
            steps++;
        }
        if (steps === MAX_SUBSTEPS && this._accum > FIXED_DT) {
            this._accum = 0;
        }

        const alpha = this._accum / FIXED_DT;
        this._renderFrame(alpha);
    }

    private _updateQualityGuard(dt: number): void {
        if (this._qualityCooldown > 0) this._qualityCooldown -= dt;
        this._fpsWindowTime += dt;
        this._fpsFrames++;
        if (this._fpsWindowTime >= 2.0) {
            const avgFps = this._fpsFrames / this._fpsWindowTime;
            this._fpsWindowTime = 0;
            this._fpsFrames = 0;
            if (this._qualityCooldown <= 0) {
                if (this._quality === 'high' && avgFps < 45) {
                    this._lowFpsStrikes++;
                    if (this._lowFpsStrikes >= 2) {
                        this._quality = 'medium';
                        this._lowFpsStrikes = 0;
                        this._qualityCooldown = 12;
                    }
                } else if (this._quality === 'medium' && avgFps < 36) {
                    this._lowFpsStrikes++;
                    if (this._lowFpsStrikes >= 2) {
                        this._quality = 'low';
                        this._lowFpsStrikes = 0;
                        this._qualityCooldown = 14;
                    }
                } else {
                    this._lowFpsStrikes = 0;
                }
            }
        }
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._prevLaneX = this._laneX;

        // Smooth camera zoom & shake decay (never frozen by hitstop)
        this._cameraZoom += (1 - this._cameraZoom) * Math.min(1, dt * 7);
        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 36);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        // Edge threats & non-blocking banner decay
        this._edgeThreatLeft = Math.max(0, this._edgeThreatLeft - dt * 2.2);
        this._edgeThreatRight = Math.max(0, this._edgeThreatRight - dt * 2.2);
        this._edgeThreatTop = Math.max(0, this._edgeThreatTop - dt * 2.2);
        if (this._banner) {
            this._banner.life -= dt;
            if (this._banner.life <= 0) this._banner = null;
        }

        // Input buffers always tick cleanly even during hitstop!
        if (this._splitBuffer > 0) this._splitBuffer = Math.max(0, this._splitBuffer - dt);
        if (this._mergeBuffer > 0) this._mergeBuffer = Math.max(0, this._mergeBuffer - dt);

        if (this._phase === 'lobby') {
            this._z = (this._z + 115 * dt) % 1200;
            return;
        }
        if (this._phase === 'skill' || this._phase === 'result') {
            this._tickVfxPools(dt * 0.25);
            return;
        }

        // Hitstop freezes combat logic only (UI/input stay responsive!)
        if (this._hitStop > 0) {
            this._hitStop = Math.max(0, this._hitStop - dt);
            return;
        }

        // Consume buffered Split / Merge commands on first available frame!
        if (this._splitBuffer > 0) {
            const res = this._squad.splitHighest();
            if (res.split) {
                this._splitBuffer = 0;
                this._sfx.playHit(false);
                this._spawnBurst(this._getSquadScreenX(1), this._getSquadScreenY(), '#38BDF8', 12, 220);
                this._spawnFloat(this._getSquadScreenX(1), this._getSquadScreenY() - 56, `分裂 ×2 (${res.newTier})`, '#67E8F9', 22);
            }
        }
        if (this._mergeBuffer > 0) {
            const steps = this._squad.mergeAllPairsNow();
            if (steps.length > 0) {
                this._mergeBuffer = 0;
                this._handleMergeRewards(steps, this._getSquadScreenX(1), this._getSquadScreenY());
            }
        }

        // Timers
        if (this._invulnTimer > 0) this._invulnTimer = Math.max(0, this._invulnTimer - dt);
        if (this._rapidFireTimer > 0) this._rapidFireTimer = Math.max(0, this._rapidFireTimer - dt);

        // Low-HP Heartbeat
        if (this._phase === 'boss' && this._wallHp / Math.max(1, this._wallMaxHp) <= LOW_HP_THRESHOLD) {
            this._heartbeatTimer -= dt;
            if (this._heartbeatTimer <= 0) {
                this._heartbeatTimer = 0.85;
                this._sfx.playHeartbeat();
            }
        }

        // Smooth inertial horizontal steering (Rule 2.2)
        this._stepMovement(dt);

        // Tick 2048 squad split locks & auto-collapse
        const expiredMerges = this._squad.tickLocks(dt);
        if (expiredMerges.length > 0) {
            this._handleMergeRewards(expiredMerges, this._getSquadScreenX(1), this._getSquadScreenY());
        }

        // Auto-fire all units in the live 5-slot squad!
        this._stepSquadFiring(dt);

        // Orbiting Golden Bells (镇魔金钟)
        this._stepGoldenBells(dt);

        // Phase-specific simulation
        if (this._phase === 'run') {
            this._stepRunway(dt);
        } else if (this._phase === 'boss') {
            this._stepBossPhase(dt);
        }

        // Bullets, Fire Pools & VFX pools
        this._stepBullets(dt);
        this._stepFirePools(dt);
        this._tickVfxPools(dt);
    }

    private _stepMovement(dt: number): void {
        const keyDir = (this._keyRight ? 1 : 0) - (this._keyLeft ? 1 : 0);
        if (keyDir !== 0) {
            this._targetLaneX = null;
            const targetVx = keyDir * 1.95;
            const rate = Math.sign(targetVx) !== Math.sign(this._laneVx) ? MOVE_DECEL : MOVE_ACCEL;
            this._laneVx += (targetVx - this._laneVx) * Math.min(1, dt * rate);
            this._laneX += this._laneVx * dt;
        } else if (this._targetLaneX !== null) {
            const diff = this._targetLaneX - this._laneX;
            this._laneX += diff * Math.min(1, dt * 18);
            this._laneVx = diff * 12;
        } else {
            this._laneVx *= Math.max(0, 1 - dt * MOVE_DECEL);
            this._laneX += this._laneVx * dt;
        }
        this._laneX = Math.max(-0.88, Math.min(0.88, this._laneX));
    }

    private _stepSquadFiring(dt: number): void {
        const count = this._squad.units.length;
        const squadX = this._getSquadScreenX(1);
        const squadY = this._getSquadScreenY();
        const spacing = this._phase === 'boss' ? 84 : 66;

        const fireRateMult = this._meta.getFireRateMultiplier() * (this._rapidFireTimer > 0 ? 1.55 : 1);
        const extraFan = (this._skillLevels.ten_thousand_talismans ?? 0) * 2;
        const extraPierce = (this._skillLevels.coin_ricochet ?? 0) * 2;
        const ricochet = this._skillLevels.coin_ricochet ?? 0;
        const hasFrost = (this._skillLevels.frost_talisman ?? 0) > 0;
        const fireLv = this._skillLevels.bagua_fire ?? 0;

        for (let i = 0; i < count; i++) {
            const u = this._squad.units[i];
            const spec = getTierSpec(u.tier);
            u.fireCooldown -= dt * fireRateMult;
            if (u.fireCooldown > 0) continue;
            u.fireCooldown = spec.fireInterval;

            const ux = getUnitScreenX(squadX, i, count, spacing);
            const uy = squadY - 34;
            const totalShots = spec.bulletCount + extraFan;
            const spread = Math.max(spec.spreadRad, totalShots > 1 ? 0.14 : 0);

            for (let s = 0; s < totalShots; s++) {
                const frac = totalShots === 1 ? 0 : s / (totalShots - 1) - 0.5;
                const ang = -Math.PI * 0.5 + frac * spread * 2;
                const vx = Math.cos(ang) * spec.bulletSpeed;
                const vy = Math.sin(ang) * spec.bulletSpeed;
                const aoe = spec.aoeRadius + (fireLv > 0 ? 28 + fireLv * 14 : 0);
                this._spawnBullet(
                    ux,
                    uy,
                    vx,
                    vy,
                    spec.damage,
                    spec.pierce + extraPierce,
                    ricochet,
                    aoe,
                    hasFrost,
                    fireLv > 0 || u.tier >= 32,
                    spec.isBeam,
                    spec.bulletColor,
                    u.tier,
                    spec.isBeam ? 10 : u.tier >= 32 ? 9 : 7
                );
            }
            if (i === 0) this._sfx.playShot(u.tier);
        }
    }

    private _stepGoldenBells(dt: number): void {
        const bellLv = this._skillLevels.golden_bell ?? 0;
        if (bellLv <= 0) return;
        const bellCount = 1 + bellLv;
        this._bellAngle += dt * 4.4;
        if (this._bellHitCooldown > 0) {
            this._bellHitCooldown -= dt;
            return;
        }
        const sx = this._getSquadScreenX(1);
        const sy = this._getSquadScreenY();
        const dmg = Math.round(getTierSpec(this._squad.getHighestTier()).damage * (0.7 + bellLv * 0.35));

        for (let b = 0; b < bellCount; b++) {
            const ang = this._bellAngle + (b * Math.PI * 2) / bellCount;
            const bx = sx + Math.cos(ang) * 98;
            const by = sy - 12 + Math.sin(ang) * 48;

            for (const e of this._enemies) {
                if (!e.active) continue;
                const pos = this._getEnemyScreenPos(e);
                if (!pos) continue;
                if (Math.hypot(pos.x - bx, pos.y - by) < 52) {
                    this._damageEnemy(e, dmg, pos.x, pos.y, false, false);
                    e.knockTimer = 0.22;
                    if (this._phase === 'boss') e.y -= 36;
                    else e.z += 55;
                    this._bellHitCooldown = 0.16;
                }
            }
        }
    }

    // ==================== Runway Simulation ====================

    private _stepRunway(dt: number): void {
        this._z += this._runSpeed * dt;
        if (this._z >= this._stageCfg.trackLength) {
            this._enterBossPhase();
            return;
        }

        const squadX = this._getSquadScreenX(1);
        const squadY = RUN_PLAYER_Y;
        const magnetBonus = 1 + (this._skillLevels.magnet_merge ?? 0) * 0.45;
        const pickupRadius = (62 + this._squad.units.length * 14) * CORE_MAGNET_SCALE * magnetBonus;

        // 1. Dynamic Gates Collision
        for (const pair of this._gates) {
            if (pair.triggered) continue;
            pair.left.flashTimer = Math.max(0, pair.left.flashTimer - dt);
            pair.right.flashTimer = Math.max(0, pair.right.flashTimer - dt);

            const dz = pair.z - this._z;
            if (dz <= 28 && dz >= -50) {
                pair.triggered = true;
                const chosen = this._laneX < 0 ? pair.left : pair.right;
                this._applyGate(chosen, squadX, squadY);
            }
        }

        // 2. Shootable 2048 Cores Pickup + Magnetic Pull
        for (const c of this._cores) {
            if (c.collected) continue;
            c.flashTimer = Math.max(0, c.flashTimer - dt);
            if (c.bounceT > 0) c.bounceT = Math.max(0, c.bounceT - dt * 2.2);

            const dz = c.z - this._z;
            if (dz < -110) {
                c.collected = true;
                continue;
            }
            if (dz < 220 && dz > -45) {
                const p = projectRunway(dz, c.laneX);
                const dist = Math.hypot(p.x - squadX, p.y - squadY);
                const canMerge = this._squad.previewChainCount(c.tier) > 0;
                // Stronger magnetic pull for matching 2048 cores!
                if (dist < pickupRadius * (canMerge ? 1.55 : 1.0)) {
                    c.laneX += (this._laneX - c.laneX) * Math.min(1, dt * 11);
                }
                if (dz <= 44 && Math.abs(p.x - squadX) < (78 + this._squad.units.length * 18) * CORE_MAGNET_SCALE) {
                    this._collectCore(c, p.x, p.y);
                }
            }
        }

        // 3. Chests & Hazards
        for (const ch of this._chests) {
            ch.flashTimer = Math.max(0, ch.flashTimer - dt);
        }
        for (const h of this._hazards) {
            if (h.hit) continue;
            const dz = h.z - this._z;
            if (dz <= 32 && dz >= -36) {
                const p = projectRunway(dz, h.laneX);
                // Check player-favored hurtbox against each unit!
                const spacing = 66;
                let hitHazard = false;
                for (let i = 0; i < this._squad.units.length; i++) {
                    const ux = getUnitScreenX(squadX, i, this._squad.units.length, spacing);
                    if (Math.abs(ux - p.x) < h.radius * PLAYER_HURTBOX_SCALE + 14) {
                        hitHazard = true;
                        break;
                    }
                }
                if (hitHazard && this._invulnTimer <= 0) {
                    h.hit = true;
                    this._onSquadHitHazard(p.x, p.y);
                }
            }
        }

        // 4. Jiangshi Enemies Advancing Down Runway
        for (const e of this._enemies) {
            if (!e.active) continue;
            e.flashTimer = Math.max(0, e.flashTimer - dt);
            e.slowTimer = Math.max(0, e.slowTimer - dt);
            e.knockTimer = Math.max(0, e.knockTimer - dt);

            const dz = e.z - this._z;
            if (dz < VIEW_DIST) {
                const baseMove = e.kind === 'runner' ? 145 : e.kind === 'elite' ? 58 : 78;
                const slowMult = e.slowTimer > 0 ? 0.52 : 1;
                e.z -= baseMove * slowMult * dt;
                // Gentle lane home toward player when close
                if (dz < 440 && dz > 30) {
                    e.laneX += (this._laneX - e.laneX) * Math.min(1, dt * 0.85);
                }
            }

            const newDz = e.z - this._z;
            if (newDz <= 34 && newDz >= -48) {
                const p = projectRunway(newDz, e.laneX);
                if (Math.abs(p.x - squadX) < (52 + this._squad.units.length * 16) * PLAYER_HURTBOX_SCALE) {
                    e.active = false;
                    if (this._invulnTimer <= 0) {
                        this._onSquadHitHazard(p.x, p.y);
                    }
                }
            } else if (newDz < -90) {
                e.active = false;
            }
        }
    }

    // ==================== Boss Temple Wall Defense Simulation ====================

    private _stepBossPhase(dt: number): void {
        const b = this._boss;
        if (!b.active) return;

        b.flashTimer = Math.max(0, b.flashTimer - dt);
        if (b.stunTimer > 0) {
            b.stunTimer = Math.max(0, b.stunTimer - dt);
        } else {
            // Boss menacing sway across temple courtyard
            b.x = VW * 0.5 + Math.sin(this._time * 1.05) * 145;
            b.attackCharge += dt * 0.14;
            if (b.attackCharge >= 1) {
                b.attackCharge = 0;
                this._damageWall(Math.round(180 * this._stageCfg.baseHpScale * this._meta.getDdaMultiplier()), 'top');
                this._shake = 12;
                this._spawnBurst(VW * 0.5, WALL_Y - 12, '#A855F7', 18, 280);
                this._spawnFloat(VW * 0.5, WALL_Y - 70, '尸王震地!', '#F472B6', 26);
            }
        }

        // Respawn Chest Weak-Point Bagua Core periodically so player can keep triggering in-battle 2048 merges!
        if (!b.weakpointActive) {
            this._bossWeakpointCooldown -= dt;
            if (this._bossWeakpointCooldown <= 0) {
                b.weakpointActive = true;
                b.weakpointHp = b.weakpointMaxHp;
                this._showBanner('尸王弱点八卦印亮起！', '集火击碎爆出同阶大核·现场 2048 进化！', '#FDE047', 1.9);
            }
        }

        // Boss summons courtyard Qing Jiangshi minion waves!
        this._bossWaveTimer -= dt;
        if (this._bossWaveTimer <= 0) {
            this._bossWaveTimer = 2.6;
            const dda = this._meta.getDdaMultiplier();
            const count = 3 + Math.min(3, Math.floor(this._stageCfg.stage * 0.5));
            for (let i = 0; i < count; i++) {
                const isElite = i === 0 && Math.random() < 0.35;
                const hp = Math.round((isElite ? 260 : 88) * this._stageCfg.baseHpScale * dda);
                this._enemies.push({
                    active: true,
                    id: this._nextEntityId++,
                    kind: isElite ? 'elite' : Math.random() < 0.3 ? 'runner' : 'normal',
                    z: 0,
                    x: 110 + Math.random() * (VW - 220),
                    y: 380 + Math.random() * 65,
                    laneX: 0,
                    hp,
                    maxHp: hp,
                    flashTimer: 0,
                    slowTimer: 0,
                    knockTimer: 0,
                    phaseOffset: Math.random() * 6.28,
                    dropCoreTier: isElite ? normalizePowerOfTwo(Math.max(8, this._squad.getHighestTier() >> 1)) : 0,
                });
            }
        }

        // Advance courtyard Jiangshi toward the Fortress Wall
        for (const e of this._enemies) {
            if (!e.active) continue;
            e.flashTimer = Math.max(0, e.flashTimer - dt);
            e.slowTimer = Math.max(0, e.slowTimer - dt);
            e.knockTimer = Math.max(0, e.knockTimer - dt);

            const spd = (e.kind === 'runner' ? 105 : e.kind === 'elite' ? 56 : 74) * (e.slowTimer > 0 ? 0.5 : 1);
            e.y += spd * dt;
            if (e.y >= WALL_Y - 26) {
                e.active = false;
                const dmg = Math.round((e.kind === 'elite' ? 135 : 58) * this._stageCfg.baseHpScale * this._meta.getDdaMultiplier());
                this._damageWall(dmg, e.x < VW * 0.5 ? 'left' : 'right');
            }
        }

        // Boss-dropped Golden Bagua Cores glide down courtyard toward the wall for live 2048 merging!
        const squadX = this._getSquadScreenX(1);
        for (const c of this._cores) {
            if (c.collected) continue;
            c.flashTimer = Math.max(0, c.flashTimer - dt);
            if (c.bounceT > 0) c.bounceT = Math.max(0, c.bounceT - dt * 2.0);
            c.z += 155 * dt; // z stores screen Y in boss phase
            const cx = VW * 0.5 + c.laneX * 260;
            if (c.z > WALL_Y - 170) {
                c.laneX += (this._laneX - c.laneX) * Math.min(1, dt * 8);
            }
            if (c.z >= WALL_Y - 46) {
                if (Math.abs(cx - squadX) < 195 * CORE_MAGNET_SCALE) {
                    this._collectCore(c, cx, c.z);
                } else if (c.z > WALL_Y + 40) {
                    // Auto-collect Boss-dropped cores at wall rail so player never feels cheated by off-lane drop
                    this._collectCore(c, cx, WALL_Y - 30);
                }
            }
        }
    }

    // ==================== Bullets, Collisions & Fire Pools ====================

    private _stepBullets(dt: number): void {
        const gateBonus = this._meta.getGatePowerBonus() * (1 + (this._skillLevels.break_curse_eye ?? 0) * 0.8);

        for (const b of this._bullets) {
            if (!b.active) continue;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;

            // Ricochet off street curb walls if 金钱穿刺 is owned!
            if (b.x < 68 || b.x > VW - 68) {
                if (b.ricochetLeft > 0) {
                    b.ricochetLeft--;
                    b.vx = -b.vx;
                    b.x = Math.max(70, Math.min(VW - 70, b.x));
                } else {
                    b.active = false;
                    continue;
                }
            }
            if (b.life <= 0 || b.y < 140 || b.y > VH) {
                b.active = false;
                continue;
            }

            let consumed = false;

            if (this._phase === 'run') {
                // 1) Shootable 2048 Cores (upgrade 2 -> 4 -> 8 -> 16 -> 32!)
                for (const c of this._cores) {
                    if (c.collected) continue;
                    const dz = c.z - this._z;
                    if (dz < 10 || dz > VIEW_DIST * 0.92) continue;
                    const p = projectRunway(dz, c.laneX);
                    if (Math.hypot(b.x - p.x, b.y - p.y) < (34 * p.scale + b.radius) * BULLET_HITBOX_SCALE) {
                        const leveled = hitShootableCore(c, b.damage * 0.55 * gateBonus);
                        this._spawnBurst(p.x, p.y, '#FDE047', 4, 120);
                        if (leveled) {
                            this._sfx.playMerge(Math.min(7, Math.floor(Math.log2(c.tier))));
                            const chain = this._squad.previewChainCount(c.tier);
                            this._spawnFloat(
                                p.x,
                                p.y - 36,
                                chain > 0 ? `核升 ${c.tier}·快吃连合!` : `核升 ${c.tier}!`,
                                '#FEF08A',
                                chain > 0 ? 24 : 20
                            );
                        }
                        b.active = false;
                        consumed = true;
                        break;
                    }
                }
                if (consumed) continue;

                // 2) Red Curse Gates (shoot to shatter & flip into Cyan Auspicious Gate!)
                for (const pair of this._gates) {
                    if (pair.triggered) continue;
                    const dz = pair.z - this._z;
                    if (dz < 20 || dz > VIEW_DIST * 0.9) continue;
                    for (const side of [pair.left, pair.right]) {
                        if (!side.isRed) continue;
                        const p = projectRunway(dz, side.laneSide === 'left' ? -0.52 : 0.52);
                        const gw = p.halfRoad * 0.92;
                        if (Math.abs(b.x - p.x) < gw * 0.52 && Math.abs(b.y - (p.y - 52 * p.scale)) < 62 * p.scale) {
                            const flipped = hitDynamicGate(side, b.damage * gateBonus, this._squad.getHighestTier());
                            this._spawnBurst(b.x, b.y, '#38BDF8', 5, 160);
                            if (flipped) {
                                this._hitStop = Math.max(this._hitStop, HITSTOP_HEAVY_SEC);
                                this._shake = Math.max(this._shake, 8);
                                this._sfx.playTempleBell();
                                this._spawnBurst(p.x, p.y - 45, '#38BDF8', 18, 280);
                                this._showBanner('破煞翻吉！', `红门已逆转为「+${side.coreBonusTier} 同阶连合」吉门！`, '#38BDF8', 1.7);
                            }
                            b.active = false;
                            consumed = true;
                            break;
                        }
                    }
                    if (consumed) break;
                }
                if (consumed) continue;

                // 3) Golden Treasure Chests (shoot open for 3-Choice Roguelike Skills!)
                for (const ch of this._chests) {
                    if (ch.opened) continue;
                    const dz = ch.z - this._z;
                    if (dz < 10 || dz > VIEW_DIST * 0.92) continue;
                    const p = projectRunway(dz, ch.laneX);
                    if (Math.hypot(b.x - p.x, b.y - p.y) < (44 * p.scale + b.radius) * BULLET_HITBOX_SCALE) {
                        ch.hp -= b.damage;
                        ch.flashTimer = 0.08;
                        this._spawnBurst(p.x, p.y, '#FACC15', 5, 150);
                        if (ch.hp <= 0) {
                            ch.opened = true;
                            this._hitStop = Math.max(this._hitStop, HITSTOP_HEAVY_SEC);
                            this._sfx.playTempleBell();
                            this._spawnBurst(p.x, p.y, '#FDE047', 22, 290);
                            this._openSkillDraft();
                        }
                        b.active = false;
                        consumed = true;
                        break;
                    }
                }
                if (consumed) continue;
            }

            // 4) Qing-Dynasty Jiangshi Enemies
            for (const e of this._enemies) {
                if (!e.active) continue;
                const pos = this._getEnemyScreenPos(e);
                if (!pos) continue;
                const hitR = (e.kind === 'elite' ? 42 : 28) * pos.scale + b.radius;
                if (Math.hypot(b.x - pos.x, b.y - (pos.y - 24 * pos.scale)) < hitR * BULLET_HITBOX_SCALE) {
                    this._damageEnemy(e, b.damage, pos.x, pos.y - 22 * pos.scale, b.frost, b.fire);
                    if (b.aoeRadius > 0) {
                        this._triggerAoeDamage(pos.x, pos.y, b.aoeRadius, b.damage * 0.55, b.fire);
                    }
                    if (b.frost) {
                        this._spawnFrostShards(pos.x, pos.y - 20, b.damage * 0.45);
                    }
                    if (b.pierceLeft > 0) {
                        b.pierceLeft--;
                    } else {
                        b.active = false;
                        consumed = true;
                        break;
                    }
                }
            }
            if (consumed) continue;

            // 5) Boss & Chest Weak-Point Seal in Courtyard Phase
            if (this._phase === 'boss' && this._boss.active) {
                const boss = this._boss;
                // Check glowing chest weakpoint first for 2.2x crit + core pop!
                if (boss.weakpointActive && Math.hypot(b.x - boss.x, b.y - (boss.y + 6)) < 42 * BULLET_HITBOX_SCALE) {
                    const critDmg = Math.round(b.damage * 2.1);
                    boss.weakpointHp -= critDmg;
                    boss.hp -= critDmg;
                    boss.flashTimer = 0.06;
                    this._sfx.playHit(true);
                    this._spawnBurst(b.x, b.y, '#FDE047', 8, 220);
                    this._spawnFloat(boss.x, boss.y - 16, `破印 ${critDmg}!`, '#FEF08A', 24);
                    if (boss.weakpointHp <= 0) {
                        this._shatterBossWeakpoint();
                    }
                    b.active = false;
                } else if (Math.hypot(b.x - boss.x, b.y - (boss.y - 18)) < 98 * BULLET_HITBOX_SCALE) {
                    boss.hp -= b.damage;
                    boss.flashTimer = 0.05;
                    this._sfx.playHit(false);
                    this._spawnBurst(b.x, b.y, '#C084FC', 5, 160);
                    if (Math.random() < 0.25) {
                        this._spawnFloat(b.x, b.y - 14, `${Math.round(b.damage)}`, '#FFFFFF', 18);
                    }
                    if (b.fire && Math.random() < 0.16) {
                        this._spawnFirePool(boss.x, boss.y + 52, 74, b.damage * 1.4);
                    }
                    b.active = false;
                }

                if (boss.hp <= 0) {
                    this._onBossDefeated();
                }
            }
        }
    }

    private _stepFirePools(dt: number): void {
        for (const fp of this._firePools) {
            if (!fp.active) continue;
            fp.life -= dt;
            if (fp.life <= 0) {
                fp.active = false;
                continue;
            }
            const tickDmg = fp.dps * dt;
            for (const e of this._enemies) {
                if (!e.active) continue;
                const pos = this._getEnemyScreenPos(e);
                if (!pos) continue;
                if (Math.hypot(pos.x - fp.x, pos.y - fp.y) < fp.radius + 22) {
                    e.hp -= tickDmg;
                    if (e.hp <= 0) this._killEnemy(e, pos.x, pos.y);
                }
            }
            if (this._phase === 'boss' && this._boss.active && Math.hypot(this._boss.x - fp.x, this._boss.y - fp.y) < fp.radius + 88) {
                this._boss.hp -= tickDmg;
                if (this._boss.hp <= 0) this._onBossDefeated();
            }
        }
    }

    private _tickVfxPools(dt: number): void {
        for (const p of this._particles) {
            if (!p.active) continue;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.life -= dt;
            if (p.life <= 0) p.active = false;
        }
        for (const f of this._floats) {
            if (!f.active) continue;
            f.y += f.vy * dt;
            f.vy *= 0.94;
            f.life -= dt;
            if (f.life <= 0) f.active = false;
        }
        for (const l of this._lightnings) {
            if (!l.active) continue;
            l.life -= dt;
            if (l.life <= 0) l.active = false;
        }
    }

    // ==================== Core 2048 Merge, Gate, Enemy & Boss Events ====================

    private _collectCore(c: ShootableCore, x: number, y: number): void {
        const res = this._squad.insertOrMergeCore(c.tier, true);
        if (res.blockedFull) {
            // 5 slots full & no match -> bounce core slightly forward with clear 2048 hint!
            c.bounceT = 1.0;
            if (this._phase === 'run') c.z += 150;
            else c.z -= 90;
            this._sfx.playHit(false);
            this._spawnFloat(x, y - 40, '阵槽已满·凑同数连合!', '#FCA5A5', 20);
            return;
        }

        c.collected = true;
        if (res.merges.length > 0) {
            this._handleMergeRewards(res.merges, x, y);
        } else {
            this._sfx.playMerge(0);
            this._spawnBurst(x, y, '#67E8F9', 10, 180);
            this._spawnFloat(x, y - 34, `+${c.tier} 入阵!`, '#BAE6FD', 20);
        }
    }

    private _handleMergeRewards(steps: MergeStep[], x: number, y: number): void {
        const chainCount = steps.length;
        const finalTier = steps[steps.length - 1].toTier;
        this._mergesThisRun += chainCount;
        this._meta.data.totalMerges += chainCount;
        if (finalTier > this._highestTierRun) this._highestTierRun = finalTier;

        // Ascending pentatonic audio cue!
        this._sfx.playMerge(Math.min(9, chainCount + Math.floor(Math.log2(finalTier)) - 2));
        this._hitStop = Math.max(this._hitStop, chainCount >= 2 ? HITSTOP_HEAVY_SEC : HITSTOP_LIGHT_SEC);
        this._shake = Math.max(this._shake, chainCount >= 2 ? 9 : 4.5);
        if (chainCount >= 2) this._cameraZoom = 1.055;

        const spec = getTierSpec(finalTier);
        this._spawnBurst(x, y, spec.glowColor, 14 + chainCount * 6, 260);
        this._spawnFloat(
            x,
            y - 54,
            chainCount >= 2 ? `${chainCount}连合体! → ${finalTier}阶!` : `合体进化 ${finalTier}!`,
            '#FEF08A',
            chainCount >= 2 ? 28 : 23
        );

        // First-time 2048 Codex discovery celebration (non-blocking banner!)
        const discovered = this._meta.recordTierDiscovery(finalTier);
        if (discovered) {
            this._showBanner(`点亮新境界 · ${finalTier} 阶 ${spec.title}！`, `法宝升级：${spec.weaponName} · 首次解锁赠元宝`, '#FDE047', 2.0);
        } else if (chainCount >= 2) {
            this._showBanner(`多米诺 ${chainCount} 连合体！`, `道行直冲 ${finalTier} 阶 · 引爆镇邪道法！`, '#FACC15', 1.6);
        }

        // Trigger Merge-Linked Daoist Roguelike Ultimates! (2048 × 《向僵尸开炮》 multiplier!)
        const procCount = steps.filter((st) => st.grantsSkillProc).length;
        if (procCount <= 0) return;

        const mergeDmgBase = getTierSpec(finalTier).damage * 2.2 * this._meta.getMergeCritBonus() * (1 + (this._skillLevels.magnet_merge ?? 0) * 0.45);
        const thunderLv = (this._skillLevels.five_thunder ?? 0) + 1; // Always get 1 gratifying thunder arc on multi-merge!
        const bolts = (this._skillLevels.five_thunder ?? 0) > 0 ? procCount * (2 + thunderLv) : chainCount >= 2 ? procCount * 2 : 0;

        if (bolts > 0) {
            this._castFiveThunder(bolts, mergeDmgBase * (0.9 + thunderLv * 0.35));
        }

        const fireLv = this._skillLevels.bagua_fire ?? 0;
        if (fireLv > 0 || finalTier >= 64) {
            const target = this._findNearestEnemyPos() ?? { x: VW * 0.5, y: 460 };
            this._spawnFirePool(target.x, target.y, 74 + fireLv * 14, mergeDmgBase * (0.55 + fireLv * 0.25));
        }

        const wallLv = this._skillLevels.fortress_spirit ?? 0;
        if (wallLv > 0) {
            const heal = Math.round(this._wallMaxHp * 0.06 * procCount * wallLv);
            this._wallHp = Math.min(this._wallMaxHp, this._wallHp + heal);
            this._spawnFloat(VW * 0.5, WALL_Y - 56, `聚灵回墙 +${heal}`, '#4ADE80', 20);
        }
    }

    private _castFiveThunder(bolts: number, dmgPerBolt: number): void {
        this._sfx.playThunder();
        const activeEnemies = this._enemies.filter((e) => e.active);
        for (let i = 0; i < bolts; i++) {
            if (activeEnemies.length > 0) {
                const target = activeEnemies[i % activeEnemies.length];
                const pos = this._getEnemyScreenPos(target);
                if (pos) {
                    this._spawnLightning(pos.x + (Math.random() - 0.5) * 40, 130, pos.x, pos.y - 24, '#FACC15');
                    this._damageEnemy(target, dmgPerBolt, pos.x, pos.y - 20, false, false);
                    continue;
                }
            }
            if (this._phase === 'boss' && this._boss.active) {
                const bx = this._boss.x + (Math.random() - 0.5) * 60;
                const by = this._boss.y;
                this._spawnLightning(bx, 110, bx, by, '#FDE047');
                this._boss.hp -= dmgPerBolt;
                this._boss.flashTimer = 0.08;
                this._spawnFloat(bx, by - 40, `天雷 ${Math.round(dmgPerBolt)}!`, '#FDE047', 23);
                if (this._boss.hp <= 0) {
                    this._onBossDefeated();
                    break;
                }
            } else {
                const rx = 140 + Math.random() * (VW - 280);
                this._spawnLightning(rx, 140, rx, 440, '#FACC15');
            }
        }
    }

    private _applyGate(gate: DynamicGate, x: number, y: number): void {
        if (gate.isRed) {
            this._onSquadHitHazard(x, y);
            return;
        }

        this._sfx.playTempleBell();
        this._spawnBurst(x, y, '#38BDF8', 18, 250);
        if (gate.effect === 'upgrade_all') {
            this._squad.upgradeAllOneTier();
            const top = this._squad.getHighestTier();
            if (top > this._highestTierRun) this._highestTierRun = top;
            this._meta.recordTierDiscovery(top);
            this._showBanner('吉门赐福 · 全队升阶！', `最高道长直冲 ${top} 阶！`, '#38BDF8', 1.6);
        } else if (gate.effect === 'copy_top') {
            const bonusTier = gate.coreBonusTier > 0 ? gate.coreBonusTier : this._squad.getHighestTier();
            const res = this._squad.insertOrMergeCore(bonusTier, true);
            if (res.merges.length > 0) this._handleMergeRewards(res.merges, x, y);
            else this._spawnFloat(x, y - 45, `招来 ${bonusTier} 阶援军!`, '#67E8F9', 23);
        } else if (gate.effect === 'rapid_fire') {
            this._rapidFireTimer = 6.0;
            this._showBanner('符速狂飙！', '全队发符射速 +55% 持续 6 秒！', '#67E8F9', 1.5);
        }
    }

    private _onSquadHitHazard(x: number, y: number): void {
        this._invulnTimer = 0.95;
        this._shake = Math.max(this._shake, 10);
        this._edgeThreatLeft = x < VW * 0.5 ? 1 : 0.35;
        this._edgeThreatRight = x >= VW * 0.5 ? 1 : 0.35;
        this._sfx.triggerDamageMuffle();
        this._sfx.playHit(true);

        const res = this._squad.demoteHighestUnit();
        if (res.droppedCoreTier > 0) {
            // Anti-frustration high-tension rescue: launch recoverable half-core ahead on runway!
            this._cores.push({
                id: this._nextEntityId++,
                z: this._z + 290,
                laneX: Math.max(-0.68, Math.min(0.68, this._laneX + (Math.random() < 0.5 ? -0.32 : 0.32))),
                tier: res.droppedCoreTier,
                charge: 0,
                chargeNeeded: 9999,
                flashTimer: 0.2,
                collected: false,
                fromDrop: true,
                bounceT: 1.0,
            });
            this._spawnFloat(x, y - 48, `掉阶! 快追回 ${res.droppedCoreTier} 核!`, '#FCA5A5', 23);
        } else {
            this._damageWall(160, x < VW * 0.5 ? 'left' : 'right');
        }
    }

    private _damageEnemy(e: RenderJiangshi, dmg: number, x: number, y: number, frost: boolean, fire: boolean): void {
        if (!e.active) return;
        e.hp -= dmg;
        e.flashTimer = 0.065;
        e.knockTimer = 0.09;
        if (frost) e.slowTimer = Math.max(e.slowTimer, 2.2);
        this._sfx.playHit(dmg >= 90);
        this._spawnBurst(x, y, frost ? '#67E8F9' : fire ? '#FB923C' : '#FDE047', 4, 145);

        if (dmg >= 75 || Math.random() < 0.24) {
            this._spawnFloat(x, y - 22, dmg >= 140 ? `${Math.round(dmg)}! 镇邪!` : `${Math.round(dmg)}`, dmg >= 140 ? '#FEF08A' : '#FFFFFF', dmg >= 140 ? 22 : 17);
        }
        if (fire && Math.random() < 0.14) {
            this._spawnFirePool(x, y + 12, 58, dmg * 0.9);
        }
        if (e.hp <= 0) {
            this._killEnemy(e, x, y);
        }
    }

    private _killEnemy(e: RenderJiangshi, x: number, y: number): void {
        if (!e.active) return;
        e.active = false;
        this._killsThisRun++;
        this._meta.data.totalKills++;
        this._spawnBurst(x, y, e.kind === 'elite' ? '#C084FC' : '#38BDF8', e.kind === 'elite' ? 16 : 8, 220);

        if (e.dropCoreTier > 0) {
            this._hitStop = Math.max(this._hitStop, HITSTOP_LIGHT_SEC);
            this._cores.push({
                id: this._nextEntityId++,
                z: this._phase === 'boss' ? Math.max(360, y) : e.z + 40,
                laneX: this._phase === 'boss' ? Math.max(-0.78, Math.min(0.78, (x - VW * 0.5) / 260)) : e.laneX,
                tier: e.dropCoreTier,
                charge: 0,
                chargeNeeded: 9999,
                flashTimer: 0.2,
                collected: false,
                fromDrop: true,
                bounceT: 1.0,
            });
            this._spawnFloat(x, y - 42, `爆出 ${e.dropCoreTier} 阶灵核!`, '#FEF08A', 22);
        }
    }

    private _triggerAoeDamage(cx: number, cy: number, radius: number, dmg: number, spawnFire: boolean): void {
        if (spawnFire && Math.random() < 0.35) {
            this._spawnFirePool(cx, cy, radius * 0.9, dmg * 0.85);
        }
        for (const e of this._enemies) {
            if (!e.active) continue;
            const pos = this._getEnemyScreenPos(e);
            if (!pos) continue;
            if (Math.hypot(pos.x - cx, pos.y - cy) < radius) {
                e.hp -= dmg;
                e.flashTimer = 0.06;
                if (e.hp <= 0) this._killEnemy(e, pos.x, pos.y);
            }
        }
    }

    private _spawnFrostShards(x: number, y: number, dmg: number): void {
        const frostLv = this._skillLevels.frost_talisman ?? 0;
        if (frostLv <= 0) return;
        for (const side of [-1, 1]) {
            this._spawnBullet(x, y, side * 340, -460, dmg, 0, 0, 0, false, false, false, '#67E8F9', 2, 6);
        }
    }

    private _shatterBossWeakpoint(): void {
        const b = this._boss;
        b.weakpointActive = false;
        b.stunTimer = 2.6;
        b.attackCharge = 0;
        this._bossWeakpointCooldown = 7.5;
        this._hitStop = Math.max(this._hitStop, HITSTOP_HEAVY_SEC);
        this._shake = 12;
        this._cameraZoom = 1.06;
        this._sfx.playTempleBell();
        this._spawnBurst(b.x, b.y + 8, '#FDE047', 26, 320);

        // Drop a radiant matching Golden Bagua Core right into the courtyard for live in-battle 2048 evolution!
        const dropTier = normalizePowerOfTwo(Math.min(MAX_TIER >> 1, Math.max(16, this._squad.getHighestTier())));
        this._cores.push({
            id: this._nextEntityId++,
            z: b.y + 34, // courtyard Y
            laneX: Math.max(-0.65, Math.min(0.65, (b.x - VW * 0.5) / 260)),
            tier: dropTier,
            charge: 0,
            chargeNeeded: 9999,
            flashTimer: 0.25,
            collected: false,
            fromDrop: true,
            bounceT: 1.0,
        });
        this._showBanner(`破印成功！爆出 ${dropTier} 阶八卦大核！`, '接住立刻现场合体进化·轰碎尸王！', '#FEF08A', 2.0);
    }

    private _damageWall(rawDmg: number, dir: 'left' | 'right' | 'top'): void {
        const res = applyWallDamageWithGuts(this._wallHp, this._wallMaxHp, rawDmg, this._gutsUsed);
        this._wallHp = res.newHp;

        if (dir === 'left') this._edgeThreatLeft = 1;
        else if (dir === 'right') this._edgeThreatRight = 1;
        else this._edgeThreatTop = 1;

        this._sfx.triggerDamageMuffle();
        this._shake = Math.max(this._shake, 9);

        if (res.triggeredGuts) {
            this._gutsUsed = true;
            this._invulnTimer = GUTS_INVULN_SEC;
            this._rapidFireTimer = Math.max(this._rapidFireTimer, 3.6);
            this._hitStop = Math.max(this._hitStop, HITSTOP_HEAVY_SEC);
            this._sfx.playTempleBell();
            // Golden Bell Shockwave knocks back all courtyard zombies!
            for (const e of this._enemies) {
                if (!e.active) continue;
                e.y = Math.max(360, e.y - 260);
                e.slowTimer = 2.0;
            }
            this._boss.attackCharge = 0;
            this._spawnBurst(VW * 0.5, WALL_Y - 20, '#FDE047', 28, 340);
            this._showBanner('镇妖金钟护体 · 丝血逆转！', '全屏震退尸潮 · 3.6 秒极限双倍射速！', '#FEF08A', 2.2);
            return;
        }

        if (res.wallBroken) {
            this._finishRun(false);
        }
    }

    private _onBossDefeated(): void {
        if (!this._boss.active) return;
        this._boss.active = false;
        this._boss.hp = 0;
        this._hitStop = HITSTOP_BOSS_KILL_SEC;
        this._cameraZoom = 1.08;
        this._shake = 16;
        this._sfx.playThunder();
        this._sfx.playTempleBell();
        this._spawnBurst(this._boss.x, this._boss.y, '#FDE047', 36, 360);
        this._spawnBurst(this._boss.x, this._boss.y, '#C084FC', 28, 300);
        this._finishRun(true);
    }

    private _finishRun(victory: boolean): void {
        this._phase = 'result';
        this._victory = victory;
        const baseIngots = victory ? this._stageCfg.rewardIngots : Math.round(this._stageCfg.rewardIngots * 0.42);
        this._rewardIngots = baseIngots + Math.round(this._killsThisRun * 1.5);
        this._meta.data.ingots += this._rewardIngots;

        if (victory) {
            this._meta.data.recentWins++;
            this._meta.data.recentFails = 0;
            this._droppedGem = this._meta.awardRandomGem(this._stageCfg.stage);
            if (this._meta.data.stage >= this._meta.data.highestStage) {
                this._meta.data.highestStage = this._meta.data.stage + 1;
            }
            this._meta.data.stage = this._meta.data.stage + 1;
        } else {
            this._meta.data.recentFails++;
            this._meta.data.recentWins = 0;
            this._droppedGem = null;
        }
        this._meta.save();
    }

    // ==================== 3-Choice Daoist Roguelike Skill Draft ====================

    private _openSkillDraft(): void {
        const picks = draftThreeDaoSkills(this._skillLevels);
        if (picks.length === 0) {
            this._meta.data.ingots += 80;
            this._spawnFloat(VW * 0.5, 480, '道法圆满 · 获赠 80 元宝!', '#FEF08A', 24);
            return;
        }
        this._phaseBeforeSkill = this._phase === 'boss' ? 'boss' : 'run';
        this._skillChoices = picks;
        this._phase = 'skill';
    }

    private _pickSkill(index: number): void {
        const sk = this._skillChoices[index];
        if (!sk) return;
        this._skillLevels[sk.id] = (this._skillLevels[sk.id] ?? 0) + 1;

        if (sk.id === 'fortress_spirit') {
            const extra = Math.round(this._wallMaxHp * 0.3);
            this._wallMaxHp += extra;
            this._wallHp = Math.min(this._wallMaxHp, this._wallHp + Math.round(this._wallMaxHp * 0.25) + extra);
        }

        this._sfx.playTempleBell();
        this._phase = this._phaseBeforeSkill;
        this._skillChoices = [];
        this._showBanner(`习得道法 · ${sk.name} Lv.${this._skillLevels[sk.id]}`, sk.shortDesc, sk.borderColor, 1.7);
    }

    // ==================== Pointer & Touch Input ====================

    private _onPointerDown(): void {
        this._sfx.unlock();
        const pt = this._vp.getPointerVirtual();

        // Top-right audio mute button during active play
        if ((this._phase === 'run' || this._phase === 'boss') && pt.x >= VW - 64 && pt.y <= 76) {
            this._meta.data.muted = !this._meta.data.muted;
            this._sfx.muted = this._meta.data.muted;
            this._meta.save();
            return;
        }

        if (this._phase === 'lobby') {
            this._handleLobbyClick(pt.x, pt.y);
            return;
        }

        if (this._phase === 'skill') {
            const cardW = 204;
            const gap = 18;
            const startX = (VW - (cardW * 3 + gap * 2)) * 0.5;
            if (pt.y >= 436 && pt.y <= 766) {
                for (let i = 0; i < this._skillChoices.length; i++) {
                    const x = startX + i * (cardW + gap);
                    if (pt.x >= x && pt.x <= x + cardW) {
                        this._pickSkill(i);
                        return;
                    }
                }
            }
            return;
        }

        if (this._phase === 'result') {
            if (pt.y >= 756 && pt.y <= 840) {
                this._startRun();
            } else if (pt.y >= 845 && pt.y <= 910) {
                this._stageCfg = getStageConfig(this._meta.data.stage);
                this._phase = 'lobby';
                this._prepareRun(false);
            }
            return;
        }

        // Bottom Split & Merge Tactile Buttons (y >= VH - 148)
        const barY = VH - 148;
        if (pt.y >= barY + 24 && pt.y <= barY + 124) {
            if (pt.x >= 470 && pt.x <= 584) {
                this._splitBuffer = INPUT_BUFFER_SEC;
                return;
            }
            if (pt.x >= 588 && pt.x <= 698) {
                this._mergeBuffer = INPUT_BUFFER_SEC;
                return;
            }
        }

        this._dragging = true;
        this._dragStartX = pt.x;
        this._dragStartLane = this._laneX;
        this._dragMovedPx = 0;
    }

    private _onPointerMove(): void {
        if (!this._dragging || (this._phase !== 'run' && this._phase !== 'boss')) return;
        const pt = this._vp.getPointerVirtual();
        const dx = pt.x - this._dragStartX;
        this._dragMovedPx = Math.max(this._dragMovedPx, Math.abs(dx));
        this._targetLaneX = Math.max(-0.88, Math.min(0.88, this._dragStartLane + dx / 255));
    }

    private _onPointerUp(): void {
        if (!this._dragging) return;
        this._dragging = false;
        this._targetLaneX = null;
        // Crisp quick tap on playfield triggers Split (or Merge if already split and can't split further!)
        if (this._dragMovedPx < 10 && (this._phase === 'run' || this._phase === 'boss')) {
            if (this._squad.units.length < MAX_SQUAD_SLOTS && (this._squad.units[0]?.tier ?? 2) >= 4) {
                this._splitBuffer = INPUT_BUFFER_SEC;
            } else if (this._squad.hasMergeablePair()) {
                this._mergeBuffer = INPUT_BUFFER_SEC;
            }
        }
    }

    private _handleLobbyClick(x: number, y: number): void {
        // Primary Start CTA button at bottom
        if (y >= VH - 152 && y <= VH - 44 && x >= 95 && x <= VW - 95) {
            this._startRun();
            return;
        }

        // 3 Lobby Tabs (y: 224..272)
        if (y >= 220 && y <= 276) {
            if (x >= 36 && x <= 244) this._lobbyTab = 'play';
            else if (x >= 256 && x <= 464) this._lobbyTab = 'gems';
            else if (x >= 476 && x <= 684) this._lobbyTab = 'codex';
            this._sfx.playHit(false);
            return;
        }

        if (this._lobbyTab === 'play') {
            // Stage Prev/Next Switcher
            if (y >= 538 && y <= 582) {
                if (x >= 60 && x <= 180 && this._meta.data.stage > 1) {
                    this._meta.data.stage--;
                    this._meta.save();
                    this._stageCfg = getStageConfig(this._meta.data.stage);
                    this._sfx.playHit(false);
                    return;
                }
                if (x >= VW - 180 && x <= VW - 60 && this._meta.data.stage < this._meta.data.highestStage) {
                    this._meta.data.stage++;
                    this._meta.save();
                    this._stageCfg = getStageConfig(this._meta.data.stage);
                    this._sfx.playHit(false);
                    return;
                }
            }
            // 3 Meta Upgrade Cards (y: 614..788)
            if (y >= 614 && y <= 792) {
                const keys: readonly ('start' | 'fire' | 'wall')[] = ['start', 'fire', 'wall'];
                for (let i = 0; i < 3; i++) {
                    const ux = 36 + i * 220;
                    if (x >= ux && x <= ux + 208) {
                        if (this._meta.buyUpgrade(keys[i])) {
                            this._sfx.playTempleBell();
                        }
                        return;
                    }
                }
            }
        } else if (this._lobbyTab === 'gems') {
            // 5-to-1 Synthesize Button (x: 200..520, y: 352..406)
            if (x >= 195 && x <= 525 && y >= 348 && y <= 410) {
                const res = this._meta.synthesizeFiveToOne();
                if (res.merged > 0) this._sfx.playTempleBell();
                else this._sfx.playHit(false);
                return;
            }
            // Gem equip toggles
            const list = this._meta.data.gems.slice(0, 10);
            for (let i = 0; i < list.length; i++) {
                const col = i % 2;
                const row = Math.floor(i / 2);
                const gx = 56 + col * 312;
                const gy = 428 + row * 124;
                if (x >= gx && x <= gx + 296 && y >= gy && y <= gy + 110) {
                    this._meta.toggleEquipGem(list[i].id);
                    this._sfx.playHit(false);
                    return;
                }
            }
        }
    }

    // ==================== Helpers & Frame Rendering ====================

    private _getSquadScreenX(alpha: number): number {
        const interpLane = this._prevLaneX + (this._laneX - this._prevLaneX) * alpha;
        const halfSpan = this._phase === 'boss' ? 250 : 235;
        return VW * 0.5 + interpLane * halfSpan;
    }

    private _getSquadScreenY(): number {
        return this._phase === 'boss' ? WALL_Y + 46 : RUN_PLAYER_Y;
    }

    private _getEnemyScreenPos(e: RenderJiangshi): { x: number; y: number; scale: number } | null {
        if (this._phase === 'boss') {
            return { x: e.x, y: e.y, scale: 0.96 };
        }
        const dz = e.z - this._z;
        if (dz < -60 || dz > VIEW_DIST) return null;
        const p = projectRunway(dz, e.laneX);
        return { x: p.x, y: p.y, scale: p.scale };
    }

    private _findNearestEnemyPos(): { x: number; y: number } | null {
        let bestPos: { x: number; y: number } | null = null;
        let bestY = -1;
        for (const e of this._enemies) {
            if (!e.active) continue;
            const pos = this._getEnemyScreenPos(e);
            if (pos && pos.y > bestY) {
                bestY = pos.y;
                bestPos = { x: pos.x, y: pos.y };
            }
        }
        if (!bestPos && this._phase === 'boss' && this._boss.active) {
            return { x: this._boss.x, y: this._boss.y };
        }
        return bestPos;
    }

    private _renderFrame(alpha: number): void {
        const state: ZhenxieRenderState = {
            phase: this._phase,
            lobbyTab: this._lobbyTab,
            quality: this._quality,
            time: this._time,
            stageCfg: this._stageCfg,
            meta: this._meta,
            z: this._z,
            squadX: this._getSquadScreenX(alpha),
            squadY: this._getSquadScreenY(),
            units: this._squad.units,
            hasMergeablePair: this._squad.hasMergeablePair(),
            previewChainForTier: (tier: number) => this._squad.previewChainCount(tier),
            wallHp: this._wallHp,
            wallMaxHp: this._wallMaxHp,
            gutsUsed: this._gutsUsed,
            invulnTimer: this._invulnTimer,
            rapidFireTimer: this._rapidFireTimer,
            skillLevels: this._skillLevels,
            skillChoices: this._skillChoices,
            gates: this._gates,
            cores: this._cores,
            chests: this._chests,
            hazards: this._hazards,
            enemies: this._enemies,
            boss: this._boss,
            bullets: this._bullets,
            particles: this._particles,
            floats: this._floats,
            lightnings: this._lightnings,
            firePools: this._firePools,
            bellAngle: this._bellAngle,
            bellCount: (this._skillLevels.golden_bell ?? 0) > 0 ? 1 + (this._skillLevels.golden_bell ?? 0) : 0,
            edgeThreatLeft: this._edgeThreatLeft,
            edgeThreatRight: this._edgeThreatRight,
            edgeThreatTop: this._edgeThreatTop,
            banner: this._banner,
            killsThisRun: this._killsThisRun,
            mergesThisRun: this._mergesThisRun,
            highestTierRun: this._highestTierRun,
            victory: this._victory,
            rewardIngots: this._rewardIngots,
            droppedGem: this._droppedGem,
            cameraZoom: this._cameraZoom,
            bossTransition: this._bossTransition,
        };
        this._renderer.render(this._layer.graphics, state);
    }
}
