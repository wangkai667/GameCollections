import { TimeManager } from '../../framework/core/TimeManager';
import { ObjectPool } from '../../framework/pool/ObjectPool';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TextureAtlasManager } from '../../framework/resource/TextureAtlasManager';
import { GameShaders2D } from '../../framework/shader/GameShaders2D';
import { FloatTextPool } from '../../framework/ui/FloatTextPool';
import { ScreenShake } from '../../framework/ui/ScreenShake';
import { IHarvestWorld, RunFrameOutput } from '../../incremental/core/ActiveIncrementalEntry';
import {
    ActiveSkillUiState,
    RunMutationDef,
    ZoneDef,
} from '../../incremental/models/GameplayDepthTypes';
import { ComputedStats } from '../../incremental/models/IncrementalTypes';
import {
    CrystalBeetleEntity,
    GeothermalZoneState,
    HexOreEntity,
    MineralCubeEntity,
    MiningDroneEntity,
    OreShardEntity,
    PlasmaBombEntity,
    PrismBossState,
    ShockwaveEntity,
} from '../entities/MiningEntities';
import { CoreMiningRunModel, OreKind } from '../models/CoreMiningRunModel';

const ORE_PALETTE: Record<OreKind, { fill: string; inner: string; dark: string; stroke: string }> = {
    amber: { fill: '#F5A623', inner: '#FFD166', dark: '#C4770B', stroke: '#8F5304' },
    cyan: { fill: '#25D8E8', inner: '#89F4FF', dark: '#0E9EB0', stroke: '#096B78' },
    purple: { fill: '#A855F7', inner: '#D8B4FE', dark: '#7E22CE', stroke: '#581C87' },
    crimson: { fill: '#E52B50', inner: '#FF6B8B', dark: '#9F1239', stroke: '#6E0C27' },
    volatile_gas: { fill: '#F97316', inner: '#FDE047', dark: '#C2410C', stroke: '#7C2D12' },
    cryo_crystal: { fill: '#38BDF8', inner: '#E0F2FE', dark: '#0284C7', stroke: '#0369A1' },
};

/**
 * Launch-grade Gameplay & Flat-Shaded Geometric Vector Renderer for Game B: Core Mining (破核采矿).
 */
export class CoreMiningWorldView implements IHarvestWorld {
    public readonly container = new Laya.Sprite();
    private readonly _bgLayer = new Laya.Sprite();
    private readonly _zoneShaderLayer = new Laya.Sprite();
    private readonly _hexLayer = new Laya.Sprite();
    private readonly _fxLayer = new Laya.Sprite();
    private readonly _cubeLayer = new Laya.Sprite();
    private readonly _auraShaderLayer = new Laya.Sprite();
    private readonly _ringLayer = new Laya.Sprite();

    private readonly _audio: AudioManager;
    private readonly _floatTexts: FloatTextPool;
    private readonly _shake: ScreenShake;
    private readonly _time: TimeManager;
    private readonly _textures: TextureAtlasManager;

    private readonly _bgMat: Laya.Material | null;
    private readonly _auraMat: Laya.Material | null;
    private readonly _zoneMat: Laya.Material | null;
    private readonly _bloomMat: Laya.Material | null;
    private readonly _domainMat: Laya.Material | null;
    private readonly _domainShaderLayer = new Laya.Sprite();
    private readonly _whiteTex: Laya.Texture | null;
    private _shaderTime = 0;

    // Ultimate R-Skill (轨道离子炮) & Interactive Mechanism (地心脉冲炮塔)
    private _domainTimer = 0;
    private _domainTick = 0;
    private _domainX = 640;
    private _domainY = 360;
    private _turret = { active: false, armed: false, x: 0, y: 0, life: 0, fireTimer: 0, spawnTimer: 6.5, aimAngle: 0, beamX: 0, beamY: 0, beamTimer: 0 };

    // Active Action Combat: Drill-Slam Click, Active-Reload Heat Gauge (62%-98% Sweet-Spot), Falling Slag Bombs!
    private _heat = 0;
    private _overheatStallTimer = 0;
    private _ventCd = 0;
    private _slamFx = { timer: 0, x1: 0, y1: 0, x2: 0, y2: 0 };
    private readonly _slagBombs: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        kicked: boolean;
        life: number;
    }[] = [];
    private _slagSpawnTimer = 2.5;

    private readonly _hexPool = new ObjectPool<HexOreEntity>(() => new HexOreEntity(), 96, 256);
    private readonly _cubePool = new ObjectPool<MineralCubeEntity>(() => new MineralCubeEntity(), 180, 520);
    private readonly _shardPool = new ObjectPool<OreShardEntity>(() => new OreShardEntity(), 180, 480);
    private readonly _wavePool = new ObjectPool<ShockwaveEntity>(() => new ShockwaveEntity(), 32, 96);
    private readonly _bombPool = new ObjectPool<PlasmaBombEntity>(() => new PlasmaBombEntity(), 16, 48);

    private readonly _hexes: HexOreEntity[] = [];
    private readonly _drones: MiningDroneEntity[] = [];
    private readonly _bombs: PlasmaBombEntity[] = [];
    private readonly _cubes: MineralCubeEntity[] = [];
    private readonly _shards: OreShardEntity[] = [];
    private readonly _waves: ShockwaveEntity[] = [];
    private readonly _beetles: CrystalBeetleEntity[] = [];

    private _zone: ZoneDef = {
        index: 0,
        name: '表层琥珀带',
        subtitle: '',
        bgColor: '#1E2229',
        accentTint: '#F5A623',
        hpMult: 1,
        rewardMult: 1,
        specialRateBonus: 0,
        unlockBossTier: 0,
    };
    private _geoZone: GeothermalZoneState = { active: false, x: 0, y: 0, radius: 74, life: 0, maxLife: 8 };
    private _geoSpawnTimer = 4.2;
    private _beetleSpawnTimer = 5.2;
    private _inGeoZone = false;

    private _skillCd = [0, 0, 0];
    private readonly _skillBaseCd = [5.0, 8.5, 14.0];
    private _cdMult = 1.0;
    private _killExplosion = false;
    private _eliteDmgMult = 1.0;
    private _specialsBroken = 0;
    private _skillsCast = 0;

    private _w = 1280;
    private _h = 720;
    private _ringX = 640;
    private _ringY = 360;
    private _targetX = 640;
    private _targetY = 360;
    private _pulsePhase = 0;

    // Focus Lock Command & In-Run Random Events
    private _focusActive = false;
    private _focusCharge = 0;
    private _lockedTargetX = 0;
    private _lockedTargetY = 0;
    private _hasLockedTarget = false;
    private _pendingFlash: string | undefined;
    private _pendingBanner: string | undefined;
    private _eventTriggeredMid = false;
    private _eventTriggeredLate = false;
    private _resonanceTimer = 0;
    private _bossVulnTimer = 0;

    private _stats!: ComputedStats;
    private _runNumber = 1;
    private _depthLayer = 0;
    private _timeRemaining = 26;
    private _timeMax = 26;
    private _combo = 0;
    private _comboDecay = 0;
    private _comboMaxDecay = 2.6;
    private _peakCombo = 0;
    private _targetsBroken = 0;
    private _earnedPrimary = 0;
    private _earnedSecondary = 0;
    private _earnedRare = 0;
    private _pickupStreak = 0;
    private _laserTickTimer = 0;
    private _overheatTimer = 2.2;

    private _overdriveTimer = 0;
    private _overdriveMax = 6;
    private _overdriveUsedThisRun = false;

    private _boss: PrismBossState = {
        active: false,
        tier: 1,
        name: '',
        x: 640,
        y: 360,
        coreRadius: 52,
        armorOrbit: 98,
        orbitSpeed: 0.55,
        regenPerSecWhileArmored: 0,
        hp: 0,
        maxHp: 1,
        rotAngle: 0,
        flashTimer: 0,
        recoilX: 0,
        recoilY: 0,
        rewardPrimary: 0,
        rewardSecondary: 0,
        rewardRare: 0,
        plates: [],
    };
    private _bossDefeated = false;

    constructor(
        audio: AudioManager,
        floatTexts: FloatTextPool,
        shake: ScreenShake,
        time: TimeManager,
        textures?: TextureAtlasManager
    ) {
        this._audio = audio;
        this._floatTexts = floatTexts;
        this._shake = shake;
        this._time = time;
        this._textures = textures ?? new TextureAtlasManager();

        this._bgMat = GameShaders2D.createMaterial(GameShaders2D.BACKDROP_FLOW);
        this._auraMat = GameShaders2D.createMaterial(GameShaders2D.ENERGY_AURA);
        this._zoneMat = GameShaders2D.createMaterial(GameShaders2D.SHOCKWAVE_RING);
        this._bloomMat = GameShaders2D.createMaterial(GameShaders2D.SPRITE_BLOOM);
        this._domainMat = GameShaders2D.createMaterial(GameShaders2D.DOMAIN_FIELD);
        this._whiteTex = GameShaders2D.getWhiteTexture();

        if (this._bgMat) this._bgLayer.material = this._bgMat;
        if (this._zoneMat) {
            this._zoneShaderLayer.material = this._zoneMat;
            this._zoneShaderLayer.blendMode = 'lighter';
        }
        if (this._domainMat) {
            this._domainShaderLayer.material = this._domainMat;
            this._domainShaderLayer.blendMode = 'lighter';
        }
        if (this._auraMat) {
            this._auraShaderLayer.material = this._auraMat;
            this._auraShaderLayer.blendMode = 'lighter';
        }
        if (this._bloomMat) {
            this._fxLayer.material = this._bloomMat;
            this._fxLayer.blendMode = 'lighter';
        }

        this.container.name = 'CoreMiningWorld';
        this.container.addChild(this._bgLayer);
        this.container.addChild(this._zoneShaderLayer);
        this.container.addChild(this._domainShaderLayer);
        this.container.addChild(this._hexLayer);
        this.container.addChild(this._fxLayer);
        this.container.addChild(this._cubeLayer);
        this.container.addChild(this._auraShaderLayer);
        this.container.addChild(this._ringLayer);
    }

    public onTexturesLoaded(): void {
        this._drawBlueprintBg();
    }

    public resize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._drawBlueprintBg();
        if (this._boss.active) {
            this._boss.x = width * 0.5;
            this._boss.y = height * 0.48;
        }
    }

    private _drawBlueprintBg(): void {
        const g = this._bgLayer.graphics;
        g.clear();
        const biomeIdx = Math.min(3, Math.floor(this._zone.index / 2));
        const bgKey = biomeIdx === 0 ? 'bg_arena' : `bg_zone_${biomeIdx}`;
        const bgTex = this._textures.get(bgKey) ?? this._textures.get('bg_arena');
        if (bgTex) {
            const side = Math.max(this._w, this._h);
            g.drawTexture(bgTex, (this._w - side) * 0.5, (this._h - side) * 0.5, side, side);
        } else {
            g.drawRect(0, 0, this._w, this._h, this._zone.bgColor);
            const step = 48;
            for (let y = 32; y < this._h; y += step) {
                for (let x = 32; x < this._w; x += step) {
                    g.drawCircle(x, y, 1.1, 'rgba(148, 163, 184, 0.12)');
                }
            }
        }
    }

    public startRun(
        stats: ComputedStats,
        bossMode: boolean,
        bossTier: number,
        zone: ZoneDef,
        startWithOverdrive: boolean,
        runNumber: number
    ): void {
        this._clearEntities();
        this._stats = { ...stats, flags: new Set(stats.flags) };
        this._zone = zone;
        this._drawBlueprintBg();
        this._runNumber = runNumber;
        this._depthLayer = 0;
        this._timeMax = 26 + stats.runDurationBonus;
        this._timeRemaining = this._timeMax;
        this._combo = 0;
        this._comboDecay = 0;
        this._peakCombo = 0;
        this._targetsBroken = 0;
        this._specialsBroken = 0;
        this._skillsCast = 0;
        this._earnedPrimary = 0;
        this._earnedSecondary = 0;
        this._earnedRare = 0;
        this._pickupStreak = 0;
        this._laserTickTimer = 0;
        this._overheatTimer = 2.0;
        this._bossDefeated = false;
        this._overdriveUsedThisRun = false;
        this._overdriveTimer = startWithOverdrive ? this._overdriveMax : 0;
        this._focusActive = false;
        this._focusCharge = 0;
        this._hasLockedTarget = false;
        this._pendingFlash = undefined;
        this._pendingBanner = undefined;
        this._eventTriggeredMid = false;
        this._eventTriggeredLate = false;
        this._resonanceTimer = 0;
        this._bossVulnTimer = 0;
        this._skillCd = [0, 0, 0];
        this._domainTimer = 0;
        this._domainTick = 0;
        this._turret = { active: false, armed: false, x: 0, y: 0, life: 0, fireTimer: 0, spawnTimer: 6.5, aimAngle: 0, beamX: 0, beamY: 0, beamTimer: 0 };
        this._heat = 15;
        this._overheatStallTimer = 0;
        this._ventCd = 0;
        this._slamFx.timer = 0;
        this._slagBombs.length = 0;
        this._slagSpawnTimer = 2.4;
        this._cdMult = 1.0;
        this._killExplosion = false;
        this._eliteDmgMult = 1.0;
        this._geoZone.active = false;
        this._geoSpawnTimer = 4.0;
        this._beetleSpawnTimer = 5.0;
        this._inGeoZone = false;

        this._ringX = this._w * 0.62;
        this._ringY = this._h * 0.5;
        this._targetX = this._ringX;
        this._targetY = this._ringY;

        this._rebuildDrones();

        if (bossMode) {
            this._spawnBoss(bossTier);
        } else {
            this._boss.active = false;
            this._spawnHoneycomb();
        }
    }

    public grantContinueTime(seconds: number): void {
        this._timeRemaining = Math.max(this._timeRemaining, seconds);
    }

    public triggerSkill(slotIndex: number): boolean {
        if (slotIndex < 0 || slotIndex > 2 || this._skillCd[slotIndex] > 0) return false;
        this._skillCd[slotIndex] = this._skillBaseCd[slotIndex] * this._cdMult;
        this._skillsCast += 1;

        if (slotIndex === 2) {
            // R: 轨道离子炮 — Calls down a 5s GPU-Shader Orbital Ion Cannon melting everything around the ring!
            this._domainTimer = 5.0;
            this._domainTick = 0.05;
            this._domainX = this._ringX;
            this._domainY = this._ringY;
            this._spawnWave(this._ringX, this._ringY, 310, '#25D8E8', true);
            this._floatTexts.spawn('☀ 轨道离子炮锁定！', this._ringX, this._ringY - 52, '#25D8E8', 25, true, '#0F172A');
            return true;
        }
        if (slotIndex === 0) {
            // Q: 集群钻地雷 — Launches 3 homing high-explosive seismic bombs!
            const { dmg } = this._rollDamage(2.5);
            for (let k = 0; k < 3; k++) {
                const bomb = this._bombPool.acquire();
                bomb.startX = this._ringX;
                bomb.startY = this._ringY;
                bomb.x = this._ringX;
                bomb.y = this._ringY;
                const targetHex = this._hexes.length > 0 ? this._hexes[(k * 7) % this._hexes.length] : null;
                const angle = (Math.PI * 2 * k) / 3 + this._pulsePhase;
                bomb.targetX = targetHex ? targetHex.x : this._boss.active ? this._boss.x : this._ringX + Math.cos(angle) * 90;
                bomb.targetY = targetHex ? targetHex.y : this._boss.active ? this._boss.y : this._ringY + Math.sin(angle) * 90;
                bomb.blastRadius = 96 + this._stats.aoeRadius;
                bomb.damage = dmg;
                this._bombs.push(bomb);
            }
            this._floatTexts.spawn('💣 集群钻地雷！', this._ringX, this._ringY - 46, '#F5A623', 23, true, '#0F172A');
            return true;
        } else {
            // E: 重力开采井 — Cracks all nearby hexes, pulls beetles & vacuums all cubes + 3.8s resonance!
            this._resonanceTimer = Math.max(this._resonanceTimer, 3.8);
            const blastR = this._effectiveRingRadius() * 2.1 + 75;
            this._spawnWave(this._ringX, this._ringY, blastR, '#25D8E8', true);
            for (const c of this._cubes) c.magnetized = true;
            for (const b of this._beetles) {
                b.x += (this._ringX - b.x) * 0.55;
                b.y += (this._ringY - b.y) * 0.55;
            }
            const { dmg } = this._rollDamage(1.85);
            for (const h of this._hexes.slice()) {
                const idx = this._hexes.indexOf(h);
                if (idx < 0) continue;
                const dx = h.x - this._ringX;
                const dy = h.y - this._ringY;
                if (dx * dx + dy * dy <= blastR * blastR) this._damageHex(idx, dmg, true, dx, dy);
            }
            this._damageBeetlesInRadius(this._ringX, this._ringY, blastR, dmg * this._eliteDmgMult);
            this._floatTexts.spawn('🧲 重力开采井！', this._ringX, this._ringY - 46, '#25D8E8', 23, true, '#0F172A');
            return true;
        }
    }

    public applyMutation(mutation: RunMutationDef): void {
        if (mutation.extraTimeSec) {
            this._timeMax += mutation.extraTimeSec;
            this._timeRemaining += mutation.extraTimeSec;
        }
        if (mutation.cooldownMult) this._cdMult *= mutation.cooldownMult;
        if (mutation.killExplosion) this._killExplosion = true;
        if (mutation.eliteDamageMult) this._eliteDmgMult *= mutation.eliteDamageMult;
        const b = mutation.statBonus;
        if (b) {
            if (b.damage) this._stats.damage += b.damage;
            if (b.damageMult) this._stats.damage *= 1 + b.damageMult;
            if (b.attackRate) this._stats.attackRate += b.attackRate;
            if (b.autoSpeed) this._stats.autoSpeed += b.autoSpeed;
            if (b.critChance) this._stats.critChance = Math.min(0.95, this._stats.critChance + b.critChance);
            if (b.critMultiplier) this._stats.critMultiplier += b.critMultiplier;
            if (b.dropMultiplier) this._stats.dropMultiplier += b.dropMultiplier;
            if (b.rareChance) this._stats.rareChance = Math.min(0.8, this._stats.rareChance + b.rareChance);
            if (b.aoeRadius) this._stats.aoeRadius += b.aoeRadius;
            if (b.auraRadius) this._stats.auraRadius += b.auraRadius;
            if (b.magnetRadius) this._stats.magnetRadius += b.magnetRadius;
            if (b.comboExtendSec) this._stats.comboExtendSec += b.comboExtendSec;
            if (b.autoCount) {
                this._stats.autoCount += b.autoCount;
                this._rebuildDrones();
            }
        }
    }

    public setFocusCommand(active: boolean): void {
        this._focusActive = active;
    }

    /** Left-Click / Tap: Instant High-Impact Plasma Drill-Slam + Kick Back Falling Slag Bombs! */
    public onPrimaryAction(x: number, y: number): boolean {
        // 1. Kick any nearby incoming Molten Slag Bomb straight back into the ore vein!
        for (const sb of this._slagBombs) {
            if (!sb.kicked && (sb.x - x) ** 2 + (sb.y - y) ** 2 <= 62 * 62) {
                this._kickSlagBomb(sb);
                return true;
            }
        }

        // 2. Active Plasma Drill-Slam Beam at cursor!
        this._slamFx = { timer: 0.16, x1: this._ringX, y1: this._ringY, x2: x, y2: y };
        this._spawnWave(x, y, 86, '#F5A623', false);
        this._heat = Math.min(100, this._heat + 12);
        const { dmg, isCrit } = this._rollDamage(2.4);
        let hitAny = false;
        for (const h of this._hexes.slice()) {
            const idx = this._hexes.indexOf(h);
            if (idx >= 0 && (h.x - x) ** 2 + (h.y - y) ** 2 <= 82 * 82) {
                this._damageHex(idx, dmg, isCrit, h.x - x, h.y - y);
                hitAny = true;
            }
        }
        this._damageBeetlesInRadius(x, y, 86, dmg * this._eliteDmgMult);
        if (this._boss.active && !this._bossDefeated) {
            if (this._damageBossAt(x, y, 90, 2.1)) hitAny = true;
        }
        if (hitAny) this._shake.addTrauma(0.16);
        return true;
    }

    /** Right-Click / Shift: Active-Reload PERFECT HEAT VENT (when Heat 62%–98%) OR Seismic Dash-Ram! */
    public onSecondaryAction(x: number, y: number): boolean {
        if (this._ventCd > 0) return false;
        this._ventCd = 0.85;

        const inSweetSpot = this._heat >= 62 && this._heat <= 98;
        if (inSweetSpot) {
            // PERFECT ACTIVE-RELOAD VENT MEGA-BLAST!
            this._heat = 0;
            this._overheatStallTimer = 0;
            this._resonanceTimer = Math.max(this._resonanceTimer, 3.2);
            const blastR = this._effectiveRingRadius() * 2.4 + 95;
            this._spawnWave(this._ringX, this._ringY, blastR, '#FACC15', true);
            this._spawnWave(this._ringX, this._ringY, blastR * 0.65, '#25D8E8', false);
            this._time.triggerHitStop(0.055, 0.14);
            this._audio.playParryDeflect();
            this._shake.addTrauma(0.45);
            this._pendingFlash = '#F5A623';
            this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 1.5);
            this._combo += 8;
            this._comboDecay = this._comboMaxDecay;
            if (this._combo > this._peakCombo) this._peakCombo = this._combo;
            this._skillCd[0] = Math.max(0, this._skillCd[0] - 2.0);
            this._skillCd[1] = Math.max(0, this._skillCd[1] - 2.0);
            this._skillCd[2] = Math.max(0, this._skillCd[2] - 2.5);
            for (const c of this._cubes) c.magnetized = true;
            for (const sb of this._slagBombs) {
                if (!sb.kicked && (sb.x - this._ringX) ** 2 + (sb.y - this._ringY) ** 2 <= blastR * blastR) {
                    this._kickSlagBomb(sb);
                }
            }
            const { dmg } = this._rollDamage(5.2);
            for (const h of this._hexes.slice()) {
                const idx = this._hexes.indexOf(h);
                if (idx >= 0 && (h.x - this._ringX) ** 2 + (h.y - this._ringY) ** 2 <= blastR * blastR) {
                    this._damageHex(idx, dmg, true, h.x - this._ringX, h.y - this._ringY);
                }
            }
            this._damageBeetlesInRadius(this._ringX, this._ringY, blastR, dmg * this._eliteDmgMult);
            if (this._boss.active && !this._bossDefeated) this._damageBossAt(this._ringX, this._ringY, blastR, 4.2);
            this._floatTexts.spawn('🔥 完美泄压热爆！+1.5s', this._ringX, this._ringY - 46, '#FACC15', 25, true, '#0F172A');
            return true;
        }

        // Otherwise: Seismic Dash-Ram toward cursor (kicking slag bombs & cracking ore!)
        const dx = x - this._ringX;
        const dy = y - this._ringY;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
            const step = Math.min(dist, 185);
            this._ringX = Math.max(32, Math.min(this._w - 32, this._ringX + (dx / dist) * step));
            this._ringY = Math.max(80, Math.min(this._h - 32, this._ringY + (dy / dist) * step));
            this._targetX = this._ringX;
            this._targetY = this._ringY;
        }
        this._heat = Math.max(0, this._heat - 25);
        this._overheatStallTimer = 0;
        this._spawnWave(this._ringX, this._ringY, 125, '#25D8E8', false);
        this._audio.playBurst();
        for (const sb of this._slagBombs) {
            if (!sb.kicked && (sb.x - this._ringX) ** 2 + (sb.y - this._ringY) ** 2 <= 135 * 135) {
                this._kickSlagBomb(sb);
            }
        }
        const { dmg } = this._rollDamage(2.0);
        for (const h of this._hexes.slice()) {
            const idx = this._hexes.indexOf(h);
            if (idx >= 0 && (h.x - this._ringX) ** 2 + (h.y - this._ringY) ** 2 <= 115 * 115) {
                this._damageHex(idx, dmg, true, h.x - this._ringX, h.y - this._ringY);
            }
        }
        this._floatTexts.spawn('⚡ 震地冲撞', this._ringX, this._ringY - 36, '#25D8E8', 18, true);
        return true;
    }

    private _kickSlagBomb(sb: { x: number; y: number; vx: number; vy: number; radius: number; kicked: boolean; life: number }): void {
        sb.kicked = true;
        sb.life = 0;
        let tx = this._w * 0.5;
        let ty = this._h * 0.48;
        if (this._boss.active && !this._bossDefeated) {
            tx = this._boss.x;
            ty = this._boss.y;
        } else if (this._hexes.length > 0) {
            const t = this._hexes[Math.floor(Math.random() * this._hexes.length)];
            tx = t.x;
            ty = t.y;
        }
        const dx = tx - sb.x;
        const dy = ty - sb.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        sb.vx = (dx / len) * 780;
        sb.vy = (dy / len) * 780;
        this._time.triggerHitStop(0.045, 0.16);
        this._audio.playWeakPointBreak();
        this._shake.addTrauma(0.32);
        this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 1.2);
        this._combo += 6;
        this._comboDecay = this._comboMaxDecay;
        this._spawnWave(sb.x, sb.y, 110, '#FACC15', true);
        this._floatTexts.spawn('💥 爆雷反踢！+1.2s', sb.x, sb.y - 30, '#FACC15', 23, true, '#0F172A');
    }

    public releaseFocusBurst(): boolean {
        if (this._focusCharge < 0.35) {
            this._focusCharge = 0;
            return false;
        }
        const power = 0.85 + this._focusCharge * 1.45;
        this._focusCharge = 0;

        // Seismic Magnet Pulse: damages surrounding ore AND instantly magnetizes all cubes!
        const blastR = this._effectiveRingRadius() * 1.8 + 56;
        this._spawnWave(this._ringX, this._ringY, blastR, '#25D8E8', true);
        this._spawnWave(this._ringX, this._ringY, blastR * 0.68, '#FFFFFF', false);
        this._time.triggerHitStop(0.025, 0.18);

        for (const c of this._cubes) {
            c.magnetized = true;
        }

        const { dmg } = this._rollDamage(1.6 * power);
        for (const h of this._hexes.slice()) {
            const idx = this._hexes.indexOf(h);
            if (idx < 0) continue;
            const dx = h.x - this._ringX;
            const dy = h.y - this._ringY;
            if (dx * dx + dy * dy <= (blastR + h.radius) ** 2) {
                this._damageHex(idx, dmg, true, dx, dy);
            }
        }
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossAt(this._ringX, this._ringY, blastR, 1.45 * power);
        }
        this._floatTexts.spawn('共振震裂 PULSE!', this._ringX, this._ringY - 40, '#25D8E8', 22, true, '#0F172A');
        return true;
    }

    public triggerOverdrive(): boolean {
        if (this._overdriveTimer > 0 || this._overdriveUsedThisRun) return false;
        this._overdriveUsedThisRun = true;
        this._overdriveTimer = this._overdriveMax;
        this._rebuildDrones();
        this._spawnWave(this._ringX, this._ringY, 200, '#25D8E8', true);
        this._floatTexts.spawn('激光超载 OVERDRIVE!', this._ringX, this._ringY - 46, '#25D8E8', 24, true, '#0F172A');
        return true;
    }

    public setPointerTarget(x: number, y: number, _active: boolean): void {
        const pad = 28;
        this._targetX = Math.max(pad, Math.min(this._w - pad, x));
        this._targetY = Math.max(76, Math.min(this._h - pad, y));
    }

    private _rebuildDrones(): void {
        this._drones.length = 0;
        const mult = this._overdriveTimer > 0 ? 1.6 : 1;
        const count = Math.min(18, Math.max(1, Math.round(this._stats.autoCount * mult)));
        const hasBomber = this._stats.flags.has('bomber_drone');
        const bomberBoost = this._stats.flags.has('bomber_boost');

        for (let i = 0; i < count; i++) {
            const d = new MiningDroneEntity();
            d.role = hasBomber && (bomberBoost ? i % 2 === 1 : i % 3 === 2) ? 'bomber' : 'laser';
            d.orbitAngle = (Math.PI * 2 * i) / count;
            d.orbitRadius = this._stats.auraRadius + (d.role === 'bomber' ? 34 : 18);
            d.beamColor = d.role === 'bomber' ? '#F5A623' : '#25D8E8';
            d.x = this._ringX + Math.cos(d.orbitAngle) * d.orbitRadius;
            d.y = this._ringY + Math.sin(d.orbitAngle) * d.orbitRadius;
            this._drones.push(d);
        }
    }

    private _spawnHoneycomb(): void {
        const specs = CoreMiningRunModel.generateHoneycombVein(
            this._stats,
            this._runNumber,
            this._depthLayer,
            this._zone.hpMult,
            this._zone.rewardMult,
            this._zone.specialRateBonus
        );
        const portrait = this._h > this._w * 1.05;
        const cx = this._w * 0.5;
        const cy = portrait ? this._h * 0.42 : this._h * 0.5;
        const hexR = Math.min(28, Math.max(19, Math.min(this._w, this._h) * 0.036));
        const dxStep = hexR * Math.sqrt(3) * 1.08;
        const dyStep = hexR * 1.5 * 1.08;

        for (const sp of specs) {
            const h = this._hexPool.acquire();
            h.kind = sp.kind;
            h.hp = sp.hp;
            h.maxHp = sp.hp;
            h.hexRadius = hexR;
            h.radius = hexR * 0.92;
            h.primaryValue = sp.primaryValue;
            h.secondaryValue = sp.secondaryValue;
            h.rareChance = sp.rareChance;
            h.x = cx + dxStep * (sp.q + sp.r * 0.5);
            h.y = cy + dyStep * sp.r;
            const ringDist = (Math.abs(sp.q) + Math.abs(sp.r) + Math.abs(sp.q + sp.r)) / 2;
            h.spawnDelay = ringDist * 0.045;
            h.spawnAge = -h.spawnDelay;
            this._hexes.push(h);
        }
    }

    private _spawnBoss(tier: number): void {
        const spec = CoreMiningRunModel.createPrismBoss(tier);
        const cx = this._w * 0.5;
        const cy = this._h * 0.48;
        this._boss.active = true;
        this._boss.tier = spec.tier;
        this._boss.name = spec.name;
        this._boss.x = cx;
        this._boss.y = cy;
        this._boss.coreRadius = 52;
        this._boss.armorOrbit = spec.armorOrbit;
        this._boss.orbitSpeed = spec.orbitSpeed;
        this._boss.regenPerSecWhileArmored = spec.regenPerSecWhileArmored;
        this._boss.hp = spec.coreMaxHp;
        this._boss.maxHp = spec.coreMaxHp;
        this._boss.rotAngle = 0;
        this._boss.flashTimer = 0;
        this._boss.recoilX = 0;
        this._boss.recoilY = 0;
        this._boss.rewardPrimary = spec.rewardPrimary;
        this._boss.rewardSecondary = spec.rewardSecondary;
        this._boss.rewardRare = spec.rewardRare;
        this._boss.plates = [];

        for (let i = 0; i < spec.armorCount; i++) {
            const angle = (Math.PI * 2 * i) / spec.armorCount;
            this._boss.plates.push({
                index: i,
                angle,
                x: cx + Math.cos(angle) * this._boss.armorOrbit,
                y: cy + Math.sin(angle) * this._boss.armorOrbit,
                hp: spec.armorHp,
                maxHp: spec.armorHp,
                alive: true,
                flashTimer: 0,
                recoilX: 0,
                recoilY: 0,
            });
        }

        this._ringX = cx;
        this._ringY = Math.min(this._h - 90, cy + 185);
        this._targetX = this._ringX;
        this._targetY = this._ringY;
    }

    private _clearEntities(): void {
        for (const h of this._hexes) this._hexPool.release(h);
        this._hexes.length = 0;
        for (const c of this._cubes) this._cubePool.release(c);
        this._cubes.length = 0;
        for (const s of this._shards) this._shardPool.release(s);
        this._shards.length = 0;
        for (const w of this._waves) this._wavePool.release(w);
        this._waves.length = 0;
        for (const b of this._bombs) this._bombPool.release(b);
        this._bombs.length = 0;
        this._beetles.length = 0;
        this._drones.length = 0;
    }

    public update(dt: number): RunFrameOutput {
        this._pendingFlash = undefined;
        this._pendingBanner = undefined;
        this._timeRemaining = Math.max(0, this._timeRemaining - dt);
        if (this._resonanceTimer > 0) this._resonanceTimer = Math.max(0, this._resonanceTimer - dt);
        if (this._bossVulnTimer > 0) this._bossVulnTimer = Math.max(0, this._bossVulnTimer - dt);
        this._skillCd[0] = Math.max(0, this._skillCd[0] - dt);
        this._skillCd[1] = Math.max(0, this._skillCd[1] - dt);
        this._skillCd[2] = Math.max(0, this._skillCd[2] - dt);
        this._ventCd = Math.max(0, this._ventCd - dt);
        if (this._slamFx.timer > 0) this._slamFx.timer -= dt;
        this._updateHeatAndSlagBombs(dt);
        this._updateDomainAndTurret(dt);
        this._updateGeoZoneAndBeetles(dt);
        this._pulsePhase += dt * 4.5;

        if (this._overdriveTimer > 0) {
            this._overdriveTimer = Math.max(0, this._overdriveTimer - dt);
            if (this._overdriveTimer === 0) this._rebuildDrones();
        }

        if (!this._boss.active) {
            const ratio = this._timeRemaining / Math.max(1, this._timeMax);
            if (!this._eventTriggeredMid && ratio <= 0.58) {
                this._eventTriggeredMid = true;
                this._triggerInRunEvent(0);
            } else if (!this._eventTriggeredLate && ratio <= 0.25 && this._runNumber >= 2) {
                this._eventTriggeredLate = true;
                this._triggerInRunEvent(1);
            }
        }

        const focusSpeed = this._stats.flags.has('fast_focus') ? 1.55 : 0.95;
        if (this._focusActive) {
            this._focusCharge = Math.min(1, this._focusCharge + dt * focusSpeed);
        } else {
            this._focusCharge = Math.max(0, this._focusCharge - dt * 2.6);
        }

        if (this._combo > 0) {
            this._comboDecay -= dt;
            if (this._comboDecay <= 0) this._combo = 0;
        }

        const follow = 1 - Math.exp(-20 * dt);
        this._ringX += (this._targetX - this._ringX) * follow;
        this._ringY += (this._targetY - this._ringY) * follow;

        const damp = Math.pow(0.0005, dt);
        if (this._boss.active && !this._bossDefeated) {
            this._boss.rotAngle += dt * 0.55;
            if (this._boss.flashTimer > 0) this._boss.flashTimer -= dt;
            this._boss.recoilX *= damp;
            this._boss.recoilY *= damp;
            let alivePlates = 0;
            for (const p of this._boss.plates) {
                if (!p.alive) continue;
                alivePlates++;
                p.angle += dt * this._boss.orbitSpeed;
                p.x = this._boss.x + Math.cos(p.angle) * this._boss.armorOrbit;
                p.y = this._boss.y + Math.sin(p.angle) * this._boss.armorOrbit;
                if (p.flashTimer > 0) p.flashTimer -= dt;
                p.recoilX *= damp;
                p.recoilY *= damp;
            }
            if (alivePlates > 0 && this._boss.regenPerSecWhileArmored > 0 && this._boss.hp < this._boss.maxHp) {
                this._boss.hp = Math.min(this._boss.maxHp, this._boss.hp + this._boss.regenPerSecWhileArmored * dt);
            }
        }

        for (let i = 0; i < this._hexes.length; i++) {
            const h = this._hexes[i];
            if (h.spawnAge < 0.25) h.spawnAge += dt;
            h.recoilX *= damp;
            h.recoilY *= damp;
            if (h.flashTimer > 0) h.flashTimer -= dt;
        }

        // Laser ring cutting ticks
        this._laserTickTimer += dt;
        const focusBoost = this._focusActive ? 1.32 : 1;
        const rate = this._stats.attackRate * focusBoost * (this._overdriveTimer > 0 ? 1.85 : 1);
        const interval = 1 / Math.max(1, rate);
        if (this._laserTickTimer >= interval) {
            this._laserTickTimer -= interval;
            this._applyLaserRingCut();
        }

        // Overheat Pulse Wave
        if (this._stats.flags.has('overheat_pulse')) {
            this._overheatTimer -= dt;
            if (this._overheatTimer <= 0) {
                this._overheatTimer = this._overdriveTimer > 0 ? 1.25 : 2.25;
                this._triggerOverheatPulse();
            }
        }

        this._updateDrones(dt);
        this._updateBombs(dt);

        // Respawn deeper vein when cleared
        if (!this._boss.active && this._hexes.length === 0 && this._timeRemaining > 1.2) {
            this._depthLayer += 1;
            this._spawnHoneycomb();
            this._audio.playWaveClear();
            this._pendingFlash = '#25D8E8';
            this._spawnWave(this._w * 0.5, this._h * 0.5, 195, '#25D8E8', true);
            this._floatTexts.spawn(`深层矿脉 DEPTH +${this._depthLayer}`, this._w * 0.5, this._h * 0.38, '#25D8E8', 24, true, '#0F172A');
        }

        this._updateCubesAndFx(dt);
        this._render();

        const alivePlates = this._boss.plates.filter((p) => p.alive).length;
        const shieldRatio =
            this._boss.active && this._boss.plates.length > 0
                ? alivePlates / this._boss.plates.length
                : 0;

        const buffs: string[] = [];
        if (this._stats.flags.has('bomber_drone')) buffs.push('爆破无人机');
        if (this._stats.flags.has('overheat_pulse')) buffs.push('过热脉冲波');
        if (this._stats.flags.has('hauler_full')) buffs.push('搬运洪流');
        if (this._stats.flags.has('armor_pierce')) buffs.push('破甲钻头');
        buffs.push(this._focusActive ? '无人机集火锁定中 · 松手共振震裂' : '按住锁定集火并蓄力脉冲');

        const skills: ActiveSkillUiState[] = [
            {
                keyHint: 'Q',
                name: '集群地雷',
                icon: '💣',
                cooldown: this._skillCd[0],
                maxCooldown: this._skillBaseCd[0] * this._cdMult,
                ready: this._skillCd[0] <= 0.01,
            },
            {
                keyHint: 'E',
                name: '重力矿井',
                icon: '🧲',
                cooldown: this._skillCd[1],
                maxCooldown: this._skillBaseCd[1] * this._cdMult,
                ready: this._skillCd[1] <= 0.01,
            },
            {
                keyHint: 'R',
                name: '轨道离子炮',
                icon: '☀',
                cooldown: this._skillCd[2],
                maxCooldown: this._skillBaseCd[2] * this._cdMult,
                ready: this._skillCd[2] <= 0.01,
            },
        ];

        return {
            timeRemaining: this._timeRemaining,
            timeMax: this._timeMax,
            combo: this._combo,
            comboDecayRatio: this._comboDecay / this._comboMaxDecay,
            unitBadgeLabel: `△ ${this._drones.length}`,
            bossActive: this._boss.active,
            bossName: this._boss.name,
            bossHp: Math.max(0, this._boss.hp),
            bossMaxHp: this._boss.maxHp,
            bossShieldRatio: shieldRatio,
            earnedPrimary: this._earnedPrimary,
            earnedSecondary: this._earnedSecondary,
            earnedRare: this._earnedRare,
            targetsBroken: this._targetsBroken,
            specialsBroken: this._specialsBroken,
            skillsCast: this._skillsCast,
            wavesCleared: this._depthLayer,
            peakCombo: this._peakCombo,
            overdriveActive: this._overdriveTimer > 0,
            overdriveRatio: this._overdriveTimer / this._overdriveMax,
            focusActive: this._focusActive,
            focusCharge: this._focusCharge,
            skills,
            inResonanceZone: this._inGeoZone,
            activeBuffs: buffs,
            flashColor: this._pendingFlash,
            eventBanner: this._pendingBanner,
            finished: this._timeRemaining <= 0 || this._bossDefeated,
            bossDefeated: this._bossDefeated,
            bossHpRatio: this._boss.active ? Math.max(0, this._boss.hp / this._boss.maxHp) : 0,
        };
    }

    private _updateHeatAndSlagBombs(dt: number): void {
        // Active-Reload Heat Gauge rises during mining & glows Gold in 62%-98% Sweet-Spot!
        if (this._overheatStallTimer > 0) {
            this._overheatStallTimer = Math.max(0, this._overheatStallTimer - dt);
            this._heat = Math.max(0, this._heat - dt * 85);
        } else {
            this._heat = Math.min(100, this._heat + dt * (this._focusActive ? 24 : 15));
            if (this._heat >= 100) {
                this._overheatStallTimer = 1.0;
                this._audio.playDamageTaken();
                this._floatTexts.spawn('⚠ 钻环过热！金区按右键泄压!', this._ringX, this._ringY - 40, '#F97316', 19, true, '#0F172A');
            }
        }

        // Falling Molten Slag Bombs (kick back with Left/Right-Click for free megabombs!)
        this._slagSpawnTimer -= dt;
        if (this._slagSpawnTimer <= 0 && this._slagBombs.length < 4) {
            this._slagSpawnTimer = this._boss.active ? 1.75 : 2.6;
            let sx = this._w * 0.5;
            let sy = this._h * 0.35;
            if (this._boss.active && !this._bossDefeated) {
                sx = this._boss.x;
                sy = this._boss.y;
            } else if (this._hexes.length > 0) {
                const src = this._hexes[Math.floor(Math.random() * this._hexes.length)];
                sx = src.x;
                sy = src.y;
            }
            const dx = this._ringX - sx;
            const dy = this._ringY - sy;
            const len = Math.max(1, Math.hypot(dx, dy));
            const spd = this._boss.active ? 245 : 195;
            this._slagBombs.push({ x: sx, y: sy, vx: (dx / len) * spd, vy: (dy / len) * spd, radius: 14, kicked: false, life: 0 });
        }

        for (let i = this._slagBombs.length - 1; i >= 0; i--) {
            const sb = this._slagBombs[i];
            sb.life += dt;
            sb.x += sb.vx * dt;
            sb.y += sb.vy * dt;
            if (sb.life > 4.5 || sb.x < -40 || sb.x > this._w + 40 || sb.y < -40 || sb.y > this._h + 40) {
                this._slagBombs.splice(i, 1);
                continue;
            }
            if (sb.kicked) {
                let hit = false;
                if (this._boss.active && !this._bossDefeated && (sb.x - this._boss.x) ** 2 + (sb.y - this._boss.y) ** 2 <= 88 * 88) {
                    this._damageBossAt(sb.x, sb.y, 130, 6.0);
                    hit = true;
                } else {
                    for (let hi = 0; hi < this._hexes.length; hi++) {
                        const h = this._hexes[hi];
                        if ((sb.x - h.x) ** 2 + (sb.y - h.y) ** 2 <= 42 * 42) {
                            hit = true;
                            break;
                        }
                    }
                }
                if (hit) {
                    const ex = sb.x;
                    const ey = sb.y;
                    this._slagBombs.splice(i, 1);
                    this._spawnWave(ex, ey, 155, '#F97316', true);
                    this._audio.playShatter(this._combo, true);
                    this._shake.addTrauma(0.36);
                    const { dmg } = this._rollDamage(6.8);
                    for (const h of this._hexes.slice()) {
                        const idx = this._hexes.indexOf(h);
                        if (idx >= 0 && (h.x - ex) ** 2 + (h.y - ey) ** 2 <= 145 * 145) {
                            this._damageHex(idx, dmg, true, h.x - ex, h.y - ey);
                        }
                    }
                }
            } else {
                const d2 = (sb.x - this._ringX) ** 2 + (sb.y - this._ringY) ** 2;
                if (d2 <= 34 * 34) {
                    this._slagBombs.splice(i, 1);
                    this._timeRemaining = Math.max(0.5, this._timeRemaining - 1.3);
                    this._combo = Math.floor(this._combo * 0.5);
                    this._audio.playDamageTaken();
                    this._shake.addTrauma(0.38);
                    this._pendingFlash = '#EF4444';
                    this._floatTexts.spawn('⚠ 熔渣撞击 -1.3s（左键反踢!）', this._ringX, this._ringY - 34, '#EF4444', 19, true, '#0F172A');
                }
            }
        }
    }

    private _updateDomainAndTurret(dt: number): void {
        if (this._domainTimer > 0) {
            this._domainTimer = Math.max(0, this._domainTimer - dt);
            this._domainX += (this._ringX - this._domainX) * Math.min(1, dt * 4);
            this._domainY += (this._ringY - this._domainY) * Math.min(1, dt * 4);
            this._domainTick -= dt;
            if (this._domainTick <= 0) {
                this._domainTick = 0.24;
                const blastR = 175 + this._stats.aoeRadius * 0.5;
                this._spawnWave(this._domainX, this._domainY, blastR, '#25D8E8', false);
                const { dmg } = this._rollDamage(1.7);
                for (const h of this._hexes.slice()) {
                    const idx = this._hexes.indexOf(h);
                    if (idx < 0) continue;
                    const dx = h.x - this._domainX;
                    const dy = h.y - this._domainY;
                    if (dx * dx + dy * dy <= blastR * blastR) this._damageHex(idx, dmg, true, dx, dy);
                }
                this._damageBeetlesInRadius(this._domainX, this._domainY, blastR, dmg * this._eliteDmgMult);
                if (this._boss.active && !this._bossDefeated) {
                    this._damageBossAt(this._domainX, this._domainY, blastR, 1.5);
                }
            }
        }

        // Interactive Allied Seismic Turret (地心脉冲炮塔): touch to activate 9s auto-firing laser turret!
        if (this._turret.beamTimer > 0) this._turret.beamTimer -= dt;
        if (this._turret.active) {
            if (!this._turret.armed) {
                const d2 = (this._ringX - this._turret.x) ** 2 + (this._ringY - this._turret.y) ** 2;
                if (d2 <= (this._effectiveRingRadius() + 26) ** 2) {
                    this._turret.armed = true;
                    this._turret.life = 9.0;
                    this._turret.fireTimer = 0.05;
                    this._specialsBroken += 1;
                    this._audio.playMechanismTrigger();
                    this._spawnWave(this._turret.x, this._turret.y, 130, '#25D8E8', true);
                    this._floatTexts.spawn('🔫 脉冲炮塔上线 (9s)!', this._turret.x, this._turret.y - 34, '#25D8E8', 22, true, '#0F172A');
                }
            } else {
                this._turret.life -= dt;
                this._turret.fireTimer -= dt;
                if (this._turret.fireTimer <= 0) {
                    this._turret.fireTimer = 0.25;
                    if (this._hexes.length > 0) {
                        const idx = Math.floor(Math.random() * this._hexes.length);
                        const target = this._hexes[idx];
                        if (target) {
                            this._turret.beamX = target.x;
                            this._turret.beamY = target.y;
                            this._turret.beamTimer = 0.14;
                            this._turret.aimAngle = Math.atan2(target.y - this._turret.y, target.x - this._turret.x);
                            const { dmg } = this._rollDamage(1.9);
                            this._damageHex(idx, dmg, true, target.x - this._turret.x, target.y - this._turret.y);
                        }
                    } else if (this._boss.active && !this._bossDefeated) {
                        this._turret.beamX = this._boss.x;
                        this._turret.beamY = this._boss.y;
                        this._turret.beamTimer = 0.14;
                        this._turret.aimAngle = Math.atan2(this._boss.y - this._turret.y, this._boss.x - this._turret.x);
                        this._damageBossAt(this._boss.x, this._boss.y, 140, 1.5);
                    }
                }
                if (this._turret.life <= 0) {
                    this._turret.active = false;
                    this._turret.armed = false;
                    this._turret.spawnTimer = 9.0;
                }
            }
        } else if (!this._boss.active) {
            this._turret.spawnTimer -= dt;
            if (this._turret.spawnTimer <= 0) {
                this._turret.active = true;
                this._turret.armed = false;
                this._turret.x = this._w * (0.22 + Math.random() * 0.56);
                this._turret.y = this._h * (0.26 + Math.random() * 0.46);
            }
        }
    }

    private _updateGeoZoneAndBeetles(dt: number): void {
        if (this._geoZone.active) {
            this._geoZone.life += dt;
            const d2 = (this._ringX - this._geoZone.x) ** 2 + (this._ringY - this._geoZone.y) ** 2;
            this._inGeoZone = d2 <= (this._geoZone.radius + 22) ** 2;
            if (this._geoZone.life >= this._geoZone.maxLife) {
                this._geoZone.active = false;
                this._inGeoZone = false;
                this._geoSpawnTimer = 5.4;
            }
        } else {
            this._inGeoZone = false;
            this._geoSpawnTimer -= dt;
            if (this._geoSpawnTimer <= 0 && !this._boss.active) {
                this._geoZone.active = true;
                this._geoZone.life = 0;
                this._geoZone.maxLife = 7.5;
                this._geoZone.radius = 74;
                this._geoZone.x = this._w * (0.24 + Math.random() * 0.52);
                this._geoZone.y = this._h * (0.28 + Math.random() * 0.44);
            }
        }

        this._beetleSpawnTimer -= dt;
        if (this._beetleSpawnTimer <= 0 && !this._boss.active && this._beetles.length < 2) {
            this._beetleSpawnTimer = 6.0;
            const fromLeft = Math.random() < 0.5;
            const hp = Math.round(105 * this._zone.hpMult * Math.max(1, this._stats.prestigeMultiplier * 0.8));
            this._beetles.push({
                x: fromLeft ? 48 : this._w - 48,
                y: this._h * (0.24 + Math.random() * 0.5),
                vx: (fromLeft ? 1 : -1) * (105 + Math.random() * 55),
                vy: (Math.random() - 0.5) * 75,
                hp,
                maxHp: hp,
                radius: 20,
                rot: 0,
                flashTimer: 0,
                rewardPrimary: 30 * this._zone.rewardMult,
                rewardSecondary: 16 * this._zone.rewardMult,
            });
        }

        for (let i = this._beetles.length - 1; i >= 0; i--) {
            const b = this._beetles[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.rot = Math.atan2(b.vy, b.vx);
            if (b.flashTimer > 0) b.flashTimer -= dt;
            if (b.x < 36 || b.x > this._w - 36) b.vx *= -1;
            if (b.y < 90 || b.y > this._h - 60) b.vy *= -1;
        }
    }

    private _damageBeetlesInRadius(px: number, py: number, reach: number, dmg: number): void {
        for (let i = this._beetles.length - 1; i >= 0; i--) {
            const b = this._beetles[i];
            const dx = b.x - px;
            const dy = b.y - py;
            if (dx * dx + dy * dy <= (reach + b.radius) ** 2) {
                b.hp -= dmg;
                b.flashTimer = 0.08;
                this._audio.playHit(this._combo, true);
                if (b.hp <= 0) {
                    const bx = b.x;
                    const by = b.y;
                    this._beetles.splice(i, 1);
                    this._targetsBroken += 1;
                    this._specialsBroken += 1;
                    this._combo += 5;
                    this._comboDecay = this._comboMaxDecay;
                    if (this._combo > this._peakCombo) this._peakCombo = this._combo;
                    this._audio.playShatter(this._combo, true);
                    this._shake.addTrauma(0.35);
                    this._spawnWave(bx, by, 115, '#25D8E8', true);
                    this._floatTexts.spawn('✦ 击破晶虫 +5连击!', bx, by - 20, '#25D8E8', 22, true, '#0F172A');
                    for (let k = 0; k < 6; k++) this._spawnCube(bx, by, 'primary', (b.rewardPrimary * this._stats.dropMultiplier) / 6);
                    for (let k = 0; k < 4; k++) this._spawnCube(bx, by, 'secondary', (b.rewardSecondary * this._stats.dropMultiplier) / 4);
                    this._spawnCube(bx, by, 'rare', 1);
                }
            }
        }
    }

    private _triggerInRunEvent(slot: number): void {
        const isMeteor = slot === 0 ? Math.random() < 0.55 : Math.random() < 0.45;
        if (isMeteor) {
            const count = this._stats.flags.has('rich_events') ? 10 : 7;
            const cx = this._w * 0.5;
            const cy = this._h * 0.5;
            const ringR = Math.min(this._w, this._h) * 0.29;
            for (let i = 0; i < count; i++) {
                const a = (Math.PI * 2 * i) / count + Math.random() * 0.18;
                const h = this._hexPool.acquire();
                h.kind = i % 3 === 0 ? 'crimson' : 'cyan';
                h.hp = Math.round((20 + this._depthLayer * 10) * Math.max(1, this._stats.prestigeMultiplier * 0.7));
                h.maxHp = h.hp;
                h.hexRadius = 24;
                h.radius = 22;
                h.primaryValue = h.kind === 'crimson' ? 18 : 9;
                h.secondaryValue = 7;
                h.rareChance = h.kind === 'crimson' ? 0.4 : 0.12;
                h.x = cx + Math.cos(a) * ringR;
                h.y = cy + Math.sin(a) * ringR;
                h.spawnDelay = i * 0.03;
                h.spawnAge = -h.spawnDelay;
                this._hexes.push(h);
            }
            this._audio.playWaveClear();
            this._pendingFlash = '#25D8E8';
            this._pendingBanner = '☄ 奇遇 · 富矿陨石雨！';
            this._spawnWave(cx, cy, ringR + 40, '#25D8E8', true);
        } else {
            this._resonanceTimer = 5.0;
            this._audio.playOverdrive();
            this._pendingFlash = '#F5A623';
            this._pendingBanner = '⚡ 奇遇 · 矿脉共振 (暴击+35% 5秒)';
            this._spawnWave(this._ringX, this._ringY, 180, '#F5A623', true);
        }
    }

    private _rollDamage(mult = 1): { dmg: number; isCrit: boolean } {
        const od = this._overdriveTimer > 0 ? 1.8 : 1;
        const res = (this._resonanceTimer > 0 ? 1.38 : 1) * (this._inGeoZone ? 1.55 : 1);
        const fc = this._focusActive ? 1.22 : 1;
        const isCrit =
            Math.random() <
            this._stats.critChance +
                (this._overdriveTimer > 0 ? 0.32 : 0) +
                (this._resonanceTimer > 0 ? 0.35 : 0) +
                (this._inGeoZone ? 0.25 : 0);
        const comboBonus = 1 + Math.min(1.8, this._combo * 0.016);
        const dmg = this._stats.damage * mult * od * res * fc * comboBonus * (isCrit ? this._stats.critMultiplier : 1);
        return { dmg, isCrit };
    }

    private _effectiveRingRadius(): number {
        return this._stats.auraRadius * (this._overdriveTimer > 0 ? 1.38 : 1) * (this._focusActive ? 0.92 : 1);
    }

    private _applyLaserRingCut(): void {
        const r = this._effectiveRingRadius();
        for (const h of this._hexes.slice()) {
            const idx = this._hexes.indexOf(h);
            if (idx < 0) continue;
            const dx = h.x - this._ringX;
            const dy = h.y - this._ringY;
            const reach = r + h.radius;
            if (dx * dx + dy * dy <= reach * reach) {
                const { dmg, isCrit } = this._rollDamage(0.84);
                this._damageHex(idx, dmg, isCrit, dx, dy);
            }
        }
        const { dmg: bDmg } = this._rollDamage(1.1 * this._eliteDmgMult);
        this._damageBeetlesInRadius(this._ringX, this._ringY, r + 26, bDmg);
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossAt(this._ringX, this._ringY, r, 0.88);
        }
    }

    private _triggerOverheatPulse(): void {
        const blastR = this._effectiveRingRadius() + 78 + this._stats.aoeRadius;
        this._spawnWave(this._ringX, this._ringY, blastR, '#F5A623', true);
        this._audio.playBurst();
        this._shake.addTrauma(0.24);
        const { dmg, isCrit } = this._rollDamage(1.4);
        for (const h of this._hexes.slice()) {
            const idx = this._hexes.indexOf(h);
            if (idx < 0) continue;
            const dx = h.x - this._ringX;
            const dy = h.y - this._ringY;
            if (dx * dx + dy * dy <= blastR * blastR) {
                this._damageHex(idx, dmg, isCrit, dx, dy);
            }
        }
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossAt(this._ringX, this._ringY, blastR, 1.35);
        }
    }

    private _updateDrones(dt: number): void {
        const speedMult = (this._overdriveTimer > 0 ? 1.85 : 1) * (this._focusActive ? 1.35 : 1);
        this._hasLockedTarget = false;

        // If Focus Lock is active, select the priority target closest to player's laser ring!
        let focusHexIdx = -1;
        if (this._focusActive && this._hexes.length > 0) {
            let bestD2 = Infinity;
            for (let j = 0; j < this._hexes.length; j++) {
                const h = this._hexes[j];
                const d2 = (h.x - this._ringX) ** 2 + (h.y - this._ringY) ** 2;
                if (d2 < bestD2) {
                    bestD2 = d2;
                    focusHexIdx = j;
                }
            }
            if (focusHexIdx >= 0) {
                this._hasLockedTarget = true;
                this._lockedTargetX = this._hexes[focusHexIdx].x;
                this._lockedTargetY = this._hexes[focusHexIdx].y;
            }
        }

        for (let i = 0; i < this._drones.length; i++) {
            const d = this._drones[i];
            d.orbitAngle += this._stats.autoSpeed * speedMult * (d.role === 'bomber' ? -0.78 : 1) * dt;
            const rad = d.orbitRadius * (this._focusActive ? 0.85 : 1);
            const gx = this._ringX + Math.cos(d.orbitAngle) * rad;
            const gy = this._ringY + Math.sin(d.orbitAngle) * rad;
            d.x += (gx - d.x) * Math.min(1, dt * 15);
            d.y += (gy - d.y) * Math.min(1, dt * 15);
            if (d.beamTimer > 0) {
                d.beamTimer -= dt;
                d.rotation = Math.atan2(d.beamTargetY - d.y, d.beamTargetX - d.x);
            } else {
                d.rotation = d.orbitAngle + Math.PI * 0.5;
            }
            d.fireCooldown = Math.max(0, d.fireCooldown - dt);

            if (d.fireCooldown <= 0) {
                const range = this._effectiveRingRadius() + (this._focusActive ? 190 : 152);
                const range2 = range * range;
                let bestIdx = -1;

                if (focusHexIdx >= 0 && focusHexIdx < this._hexes.length) {
                    const fh = this._hexes[focusHexIdx];
                    if ((fh.x - d.x) ** 2 + (fh.y - d.y) ** 2 <= range2 * 1.4) {
                        bestIdx = focusHexIdx;
                    }
                }
                if (bestIdx < 0) {
                    let bestScore = -Infinity;
                    for (let j = 0; j < this._hexes.length; j++) {
                        const h = this._hexes[j];
                        const dx = h.x - d.x;
                        const dy = h.y - d.y;
                        const d2 = dx * dx + dy * dy;
                        if (d2 > range2) continue;
                        const valScore =
                            (h.kind === 'crimson' ? 125 : h.kind === 'purple' ? 80 : h.kind === 'cyan' ? 45 : 15) -
                            Math.sqrt(d2) * 0.25;
                        if (valScore > bestScore) {
                            bestScore = valScore;
                            bestIdx = j;
                        }
                    }
                }

                if (bestIdx >= 0) {
                    const target = this._hexes[bestIdx];
                    d.beamTargetX = target.x;
                    d.beamTargetY = target.y;
                    d.beamTimer = 0.13;

                    if (d.role === 'bomber') {
                        d.fireCooldown = 1.35 / speedMult;
                        const { dmg } = this._rollDamage(1.75);
                        const bomb = this._bombPool.acquire();
                        bomb.startX = d.x;
                        bomb.startY = d.y;
                        bomb.x = d.x;
                        bomb.y = d.y;
                        bomb.targetX = target.x;
                        bomb.targetY = target.y;
                        bomb.blastRadius = 74 + this._stats.aoeRadius * 0.85;
                        bomb.damage = dmg;
                        this._bombs.push(bomb);
                    } else {
                        d.fireCooldown = 0.26 / speedMult;
                        const { dmg, isCrit } = this._rollDamage(1.0);
                        this._damageHex(bestIdx, dmg, isCrit, target.x - d.x, target.y - d.y);
                    }
                } else if (this._boss.active && !this._bossDefeated) {
                    const aim = this._findBestBossPlate(this._ringX, this._ringY);
                    if (this._damageBossAt(d.x, d.y, range, d.role === 'bomber' ? 1.55 : 0.95)) {
                        d.beamTargetX = aim.x;
                        d.beamTargetY = aim.y;
                        d.beamTimer = 0.13;
                        d.fireCooldown = (d.role === 'bomber' ? 1.1 : 0.25) / speedMult;
                        if (this._focusActive) {
                            this._hasLockedTarget = true;
                            this._lockedTargetX = aim.x;
                            this._lockedTargetY = aim.y;
                        }
                    }
                }
            }
        }
    }

    private _findBestBossPlate(rx: number, ry: number): { x: number; y: number } {
        let best: { x: number; y: number } | null = null;
        let bestD2 = Infinity;
        for (const p of this._boss.plates) {
            if (!p.alive) continue;
            const d2 = (p.x - rx) ** 2 + (p.y - ry) ** 2;
            if (d2 < bestD2) {
                bestD2 = d2;
                best = { x: p.x, y: p.y };
            }
        }
        return best ?? { x: this._boss.x, y: this._boss.y };
    }

    private _updateBombs(dt: number): void {
        for (let i = this._bombs.length - 1; i >= 0; i--) {
            const b = this._bombs[i];
            b.fuse += dt;
            const t = Math.min(1, b.fuse / b.maxFuse);
            const arc = Math.sin(t * Math.PI) * 28;
            b.x = b.startX + (b.targetX - b.startX) * t;
            b.y = b.startY + (b.targetY - b.startY) * t - arc;
            if (b.fuse >= b.maxFuse) {
                const tx = b.targetX;
                const ty = b.targetY;
                const blastR = b.blastRadius;
                const dmg = b.damage;
                this._bombs.splice(i, 1);
                this._bombPool.release(b);

                this._spawnWave(tx, ty, blastR, '#F5A623', true);
                this._audio.playShatter(this._combo, true);
                this._shake.addTrauma(0.24);
                for (const nb of this._hexes.slice()) {
                    const idx = this._hexes.indexOf(nb);
                    if (idx < 0) continue;
                    const dx = nb.x - tx;
                    const dy = nb.y - ty;
                    if (dx * dx + dy * dy <= blastR * blastR) {
                        this._damageHex(idx, dmg, true, dx, dy);
                    }
                }
                if (this._boss.active && !this._bossDefeated) {
                    this._damageBossAt(tx, ty, blastR, 1.4);
                }
            }
        }
    }

    private _damageHex(index: number, dmg: number, isCrit: boolean, dirX = 0, dirY = 0): void {
        const h = this._hexes[index];
        if (!h) return;
        h.hp -= dmg;
        h.flashTimer = 0.075;

        const len = Math.max(1, Math.hypot(dirX, dirY));
        const push = isCrit ? 6.5 : 3.5;
        h.recoilX += (dirX / len) * push;
        h.recoilY += (dirY / len) * push;

        // Sizzling hot laser sparks
        for (let s = 0; s < (isCrit ? 4 : 2); s++) {
            const a = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 1.6;
            const spd = 120 + Math.random() * 150;
            this._spawnSpark(h.x, h.y, Math.cos(a) * spd, Math.sin(a) * spd, isCrit ? '#F5A623' : '#FFFFFF', isCrit ? 4.2 : 3);
        }

        this._audio.playHit(this._combo, isCrit);
        if (isCrit || Math.random() < 0.36) {
            this._floatTexts.spawn(
                `+${Math.max(1, Math.round(dmg))}`,
                h.x,
                h.y - 12,
                isCrit ? '#F5A623' : '#E2E8F0',
                isCrit ? 21 : 15,
                isCrit
            );
        }

        if (h.hp <= 0) {
            this._shatterHex(index, isCrit);
        }
    }

    private _shatterHex(index: number, isCrit: boolean): void {
        const h = this._hexes[index];
        if (!h) return;
        const hx = h.x;
        const hy = h.y;
        const kind = h.kind;
        const pVal = h.primaryValue * this._stats.dropMultiplier;
        const sVal = h.secondaryValue * this._stats.dropMultiplier;
        const rareChance = h.rareChance;
        const pal = ORE_PALETTE[kind];

        this._hexes.splice(index, 1);
        this._hexPool.release(h);

        this._targetsBroken += 1;
        this._combo += 1;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;

        if (this._stats.comboExtendSec > 0 && this._combo % 4 === 0) {
            this._timeRemaining = Math.min(this._timeMax, this._timeRemaining + this._stats.comboExtendSec);
        }

        const isGas = kind === 'volatile_gas';
        const isCryo = kind === 'cryo_crystal';
        const highVal = kind === 'crimson' || kind === 'purple' || isGas || isCryo;
        if (kind === 'crimson' || isGas || isCryo) this._specialsBroken += 1;

        this._audio.playShatter(this._combo, highVal);
        this._shake.addTrauma(isGas ? 0.42 : highVal ? 0.34 : isCrit ? 0.15 : 0.09);
        if (kind === 'crimson') {
            this._time.triggerHitStop(0.035, 0.16);
            this._pendingFlash = '#E52B50';
            this._spawnWave(hx, hy, 120, '#E52B50', true);
        } else if (isGas) {
            // Volatile Gas Pocket: Massive Domino Chain Detonation across 2 hex rings!
            this._time.triggerHitStop(0.03, 0.18);
            const gasR = 118 + this._stats.aoeRadius * 0.6;
            this._spawnWave(hx, hy, gasR, '#F97316', true);
            this._floatTexts.spawn('💥 气囊链爆!', hx, hy - 22, '#F97316', 22, true, '#0F172A');
            const gasDmg = this._stats.damage * 2.4;
            for (const nb of this._hexes.slice()) {
                const idx = this._hexes.indexOf(nb);
                if (idx < 0) continue;
                const dx = nb.x - hx;
                const dy = nb.y - hy;
                if (dx * dx + dy * dy <= gasR * gasR) {
                    this._damageHex(idx, gasDmg, true, dx, dy);
                }
            }
        } else if (isCryo) {
            // Cryo Crystal: +2.5s battery AND shaves 2.5s off Q/E cooldowns!
            this._timeRemaining = Math.min(this._timeMax + 5, this._timeRemaining + 2.5);
            this._skillCd[0] = Math.max(0, this._skillCd[0] - 2.5);
            this._skillCd[1] = Math.max(0, this._skillCd[1] - 2.5);
            this._spawnWave(hx, hy, 96, '#38BDF8', true);
            this._floatTexts.spawn('❄ 冷却 +2.5s & 减CD', hx, hy - 22, '#38BDF8', 20, true, '#0F172A');
        } else {
            this._spawnWave(hx, hy, 40, pal.fill, false);
        }

        if (this._killExplosion && !isGas) {
            const exR = 68 + this._stats.aoeRadius * 0.5;
            this._spawnWave(hx, hy, exR, '#F5A623', false);
            const exDmg = this._stats.damage * 0.9;
            for (const nb of this._hexes.slice()) {
                const idx = this._hexes.indexOf(nb);
                if (idx < 0) continue;
                const dx = nb.x - hx;
                const dy = nb.y - hy;
                if (dx * dx + dy * dy <= exR * exR) this._damageHex(idx, exDmg, false, dx, dy);
            }
        }

        for (let i = 0; i < (highVal ? 12 : 7); i++) {
            const sh = this._shardPool.acquire();
            const a = Math.random() * Math.PI * 2;
            const spd = 95 + Math.random() * 210;
            sh.x = hx;
            sh.y = hy;
            sh.vx = Math.cos(a) * spd;
            sh.vy = Math.sin(a) * spd;
            sh.size = 4.5 + Math.random() * 5.5;
            sh.color = i % 3 === 0 ? '#FFFFFF' : pal.fill;
            sh.rotation = Math.random() * Math.PI * 2;
            sh.spin = (Math.random() - 0.5) * 12;
            sh.maxLife = 0.34 + Math.random() * 0.24;
            this._shards.push(sh);
        }

        const cubeCount = highVal ? 6 : 3;
        for (let i = 0; i < cubeCount; i++) {
            this._spawnCube(hx, hy, 'primary', pVal / cubeCount);
        }
        if (sVal > 0) {
            const c2 = Math.max(1, Math.min(4, Math.round(sVal / 2)));
            for (let i = 0; i < c2; i++) {
                this._spawnCube(hx, hy, 'secondary', sVal / c2);
            }
        }
        if (Math.random() < rareChance) {
            this._spawnCube(hx, hy, 'rare', 1);
            this._floatTexts.spawn('+1 赤核', hx, hy - 18, '#FF6B8B', 20, true);
        }
    }

    private _damageBossAt(px: number, py: number, reach: number, mult: number): boolean {
        let hit = false;
        const pierce = this._stats.flags.has('armor_pierce') ? 1.45 : 1;

        for (const p of this._boss.plates) {
            if (!p.alive) continue;
            const dx = p.x - px;
            const dy = p.y - py;
            const r = reach + 30;
            if (dx * dx + dy * dy <= r * r) {
                const { dmg, isCrit } = this._rollDamage(mult * pierce);
                p.hp -= dmg;
                p.flashTimer = 0.09;
                const len = Math.max(1, Math.hypot(dx, dy));
                p.recoilX += (dx / len) * 6;
                p.recoilY += (dy / len) * 6;
                hit = true;
                this._audio.playHit(this._combo, isCrit);
                this._spawnSpark(p.x, p.y, (dx / len) * 145, (dy / len) * 145, '#FFFFFF', 4.5);
                if (p.hp <= 0) {
                    p.alive = false;
                    this._targetsBroken += 1;
                    this._combo += 5;
                    this._comboDecay = this._comboMaxDecay;
                    this._shake.addTrauma(0.45);
                    this._time.triggerHitStop(0.045, 0.14);
                    this._pendingFlash = '#25D8E8';
                    this._audio.playShatter(this._combo, true);
                    this._spawnWave(p.x, p.y, 112, '#25D8E8', true);
                    this._floatTexts.spawn('装甲击碎！', p.x, p.y - 20, '#25D8E8', 22, true);
                    for (let k = 0; k < 10; k++) {
                        const sh = this._shardPool.acquire();
                        const a = Math.random() * Math.PI * 2;
                        sh.x = p.x;
                        sh.y = p.y;
                        sh.vx = Math.cos(a) * (120 + Math.random() * 180);
                        sh.vy = Math.sin(a) * (120 + Math.random() * 180);
                        sh.size = 7 + Math.random() * 5;
                        sh.color = '#64748B';
                        sh.spin = (Math.random() - 0.5) * 14;
                        sh.maxLife = 0.5;
                        this._shards.push(sh);
                    }
                    for (let k = 0; k < 6; k++) {
                        this._spawnCube(p.x, p.y, 'secondary', 5 * this._stats.dropMultiplier);
                    }
                    if (this._boss.plates.every((pl) => !pl.alive)) {
                        this._bossVulnTimer = 4.0;
                        this._pendingBanner = '✦ 装甲全破 · 4秒核心暴露 ×2.5 暴击！';
                        this._pendingFlash = '#F5A623';
                        this._spawnWave(this._boss.x, this._boss.y, 210, '#F5A623', true);
                    }
                }
            }
        }

        const dx = this._boss.x - px;
        const dy = this._boss.y - py;
        const coreReach = reach + this._boss.coreRadius;
        if (dx * dx + dy * dy <= coreReach * coreReach) {
            const alivePlates = this._boss.plates.filter((p) => p.alive).length;
            const vulnMult = this._bossVulnTimer > 0 ? 2.5 : 1.0;
            const armorMitigation = alivePlates > 0 ? Math.max(0.2, 1 - alivePlates * 0.14) : vulnMult;
            const { dmg, isCrit } = this._rollDamage(mult * pierce * armorMitigation);
            this._boss.hp -= dmg;
            this._boss.flashTimer = 0.085;
            const len = Math.max(1, Math.hypot(dx, dy));
            this._boss.recoilX += (dx / len) * 5;
            this._boss.recoilY += (dy / len) * 5;
            hit = true;
            this._combo += 1;
            this._comboDecay = this._comboMaxDecay;
            if (this._combo > this._peakCombo) this._peakCombo = this._combo;
            this._audio.playHit(this._combo, isCrit);
            if (Math.random() < 0.45) {
                this._floatTexts.spawn(
                    `-${Math.round(dmg)}`,
                    this._boss.x + (Math.random() - 0.5) * 44,
                    this._boss.y - 28,
                    alivePlates > 0 ? '#94A3B8' : '#FF6B8B',
                    isCrit ? 24 : 18,
                    isCrit
                );
            }
            if (this._boss.hp <= 0) {
                this._boss.hp = 0;
                this._bossDefeated = true;
                this._earnedPrimary += this._boss.rewardPrimary * this._stats.dropMultiplier;
                this._earnedSecondary += this._boss.rewardSecondary * this._stats.dropMultiplier;
                this._earnedRare += this._boss.rewardRare;
                this._shake.addTrauma(0.85);
                this._pendingFlash = '#E52B50';
                this._spawnWave(this._boss.x, this._boss.y, 280, '#E52B50', true);
            }
        }
        return hit;
    }

    private _spawnSpark(x: number, y: number, vx: number, vy: number, color: string, size: number): void {
        const sh = this._shardPool.acquire();
        sh.x = x;
        sh.y = y;
        sh.vx = vx;
        sh.vy = vy;
        sh.color = color;
        sh.size = size;
        sh.isSpark = true;
        sh.maxLife = 0.18;
        this._shards.push(sh);
    }

    private _spawnCube(x: number, y: number, kind: 'primary' | 'secondary' | 'rare', value: number): void {
        const c = this._cubePool.acquire();
        const a = Math.random() * Math.PI * 2;
        const spd = 85 + Math.random() * 145;
        c.x = x;
        c.y = y;
        c.prevX = x;
        c.prevY = y;
        c.vx = Math.cos(a) * spd;
        c.vy = Math.sin(a) * spd;
        c.kind = kind;
        c.value = value;
        c.size = kind === 'rare' ? 8.5 : 5.8;
        this._cubes.push(c);
    }

    private _spawnWave(x: number, y: number, maxR: number, color: string, filledBurst: boolean): void {
        const w = this._wavePool.acquire();
        w.x = x;
        w.y = y;
        w.maxRadius = maxR;
        w.color = color;
        w.filledBurst = filledBurst;
        this._waves.push(w);
    }

    private _updateCubesAndFx(dt: number): void {
        for (let i = this._shards.length - 1; i >= 0; i--) {
            const sh = this._shards[i];
            sh.life += dt;
            if (sh.life >= sh.maxLife) {
                this._shards.splice(i, 1);
                this._shardPool.release(sh);
                continue;
            }
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.vx *= Math.pow(0.08, dt);
            sh.vy *= Math.pow(0.08, dt);
            sh.rotation += sh.spin * dt;
        }

        for (let i = this._waves.length - 1; i >= 0; i--) {
            const w = this._waves[i];
            w.life += dt;
            if (w.life >= w.maxLife) {
                this._waves.splice(i, 1);
                this._wavePool.release(w);
            }
        }

        const magR = this._stats.flags.has('hauler_full')
            ? Math.max(this._w, this._h)
            : this._stats.magnetRadius * (this._focusActive ? 1.25 : 1);
        const magR2 = magR * magR;

        for (let i = this._cubes.length - 1; i >= 0; i--) {
            const c = this._cubes[i];
            c.age += dt;
            c.prevX = c.x;
            c.prevY = c.y;
            const dx = this._ringX - c.x;
            const dy = this._ringY - c.y;
            const d2 = dx * dx + dy * dy;

            if (d2 <= magR2 || c.age > 0.68) c.magnetized = true;
            if (c.magnetized) {
                const dist = Math.max(1, Math.sqrt(d2));
                const spd = 720 + c.age * 450;
                c.vx += ((dx / dist) * spd - c.vx) * Math.min(1, dt * 14);
                c.vy += ((dy / dist) * spd - c.vy) * Math.min(1, dt * 14);
            } else {
                c.vx *= Math.pow(0.14, dt);
                c.vy *= Math.pow(0.14, dt);
            }
            c.x += c.vx * dt;
            c.y += c.vy * dt;

            if (d2 <= 32 * 32) {
                if (c.kind === 'primary') this._earnedPrimary += c.value;
                else if (c.kind === 'secondary') this._earnedSecondary += c.value;
                else this._earnedRare += c.value;
                this._pickupStreak += 1;
                if (this._pickupStreak % 3 === 0) this._audio.playPickup(this._pickupStreak);
                this._cubes.splice(i, 1);
                this._cubePool.release(c);
            }
        }
    }

    private _drawHexagon(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        fill: string,
        stroke: string,
        lineW: number
    ): void {
        const pts: number[] = [];
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 6;
            pts.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, lineW);
    }

    private _render(): void {
        this._shaderTime += 0.0167;
        const odRatio = this._overdriveTimer > 0 ? 1 : 0;
        const resRatio = this._resonanceTimer > 0 || this._inGeoZone ? 1 : 0;
        const hasSprites = this._textures.has('ore_amber');

        // 0. Update Real-Time GLSL 2D Shaders
        if (this._bgMat) {
            this._bgMat.setFloat('u_time', this._shaderTime);
            this._bgMat.setVector4('u_params', new Laya.Vector4(1, odRatio, this._focusCharge, this._boss.active ? 0.85 : 0));
            this._bgMat.setVector4('u_cursor', new Laya.Vector4(this._ringX / Math.max(1, this._w), this._ringY / Math.max(1, this._h), 0.21, 0.72));
            this._bgMat.setVector4('u_zoneTint', GameShaders2D.hexToVec4(this._zone.bgColor, this._zone.index > 0 ? 0.26 : 0.04));
            this._bgMat.setVector4('u_accentCol', GameShaders2D.hexToVec4(this._zone.accentTint, 1));
        }
        if (this._bloomMat) {
            this._bloomMat.setFloat('u_time', this._shaderTime);
            this._bloomMat.setVector4('u_params', new Laya.Vector4(1.35 + odRatio * 0.35, 7.0, 0, 0));
        }

        const zg = this._zoneShaderLayer.graphics;
        zg.clear();
        if (this._zoneMat && this._whiteTex) {
            this._zoneMat.setFloat('u_time', this._shaderTime);
            this._zoneMat.setVector4('u_params', new Laya.Vector4(2, 6, this._inGeoZone ? 2.8 : 1.6, this._inGeoZone ? 0.26 : 0.12));
            this._zoneMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#F5A623', this._inGeoZone ? 0.92 : 0.72));
            this._zoneMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#25D8E8', 1.0));
            if (this._geoZone.active) {
                const rr = this._geoZone.radius * 1.18;
                zg.drawTexture(this._whiteTex, this._geoZone.x - rr, this._geoZone.y - rr, rr * 2, rr * 2);
            }
            if (this._boss.active && !this._bossDefeated && this._boss.plates.some((p) => p.alive)) {
                const sr = this._boss.armorOrbit * 1.2;
                zg.drawTexture(this._whiteTex, this._boss.x - sr, this._boss.y - sr, sr * 2, sr * 2);
            }
        }

        const dg = this._domainShaderLayer.graphics;
        dg.clear();
        if (this._domainTimer > 0) {
            const domR = Math.min(this._w, this._h) * 0.42;
            const intensity = Math.min(1, this._domainTimer / 0.6);
            if (this._domainMat && this._whiteTex) {
                this._domainMat.setFloat('u_time', this._shaderTime);
                this._domainMat.setVector4('u_params', new Laya.Vector4(1, intensity, 12, this._domainTimer / 5.0));
                this._domainMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#25D8E8', 0.85));
                this._domainMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#F5A623', 1.0));
                dg.drawTexture(this._whiteTex, this._domainX - domR, this._domainY - domR, domR * 2, domR * 2);
            }
            this._textures.drawSprite(dg, 'vfx_domain', this._domainX, this._domainY, domR * 1.55, domR * 1.55, -this._shaderTime * 0.9, intensity * 0.6);
        }

        const ag = this._auraShaderLayer.graphics;
        ag.clear();
        const ringR = this._effectiveRingRadius();
        if (this._auraMat && this._whiteTex) {
            this._auraMat.setFloat('u_time', this._shaderTime);
            this._auraMat.setVector4('u_params', new Laya.Vector4(1, this._focusCharge, odRatio, resRatio));
            this._auraMat.setVector4('u_primaryCol', GameShaders2D.hexToVec4('#25D8E8', 0.88));
            this._auraMat.setVector4('u_hotCol', GameShaders2D.hexToVec4('#F5A623', 1.0));
            const quadR = ringR * 1.28;
            ag.drawTexture(this._whiteTex, this._ringX - quadR, this._ringY - quadR, quadR * 2, quadR * 2);
        }

        // 1. Textured 3D-Faceted Hex Ore & Deep Prism Boss
        const hg = this._hexLayer.graphics;
        hg.clear();

        if (this._geoZone.active && !this._zoneMat) {
            const p = 1 + Math.sin(this._pulsePhase * 2) * 0.06;
            hg.drawCircle(
                this._geoZone.x,
                this._geoZone.y,
                this._geoZone.radius * p,
                this._inGeoZone ? 'rgba(245,166,35,0.2)' : 'rgba(245,166,35,0.08)',
                '#F5A623',
                this._inGeoZone ? 3.2 : 1.8
            );
        }

        for (let i = 0; i < this._hexes.length; i++) {
            const h = this._hexes[i];
            if (h.spawnAge < 0) continue;
            const popT = Math.min(1, h.spawnAge / 0.22);
            const popScale = popT < 0.7 ? (popT / 0.7) * 1.12 : 1.12 - ((popT - 0.7) / 0.3) * 0.12;
            const r = h.hexRadius * popScale;
            const cx = h.x + h.recoilX;
            const cy = h.y + h.recoilY;
            const pal = ORE_PALETTE[h.kind];

            const texKey =
                h.kind === 'crimson'
                    ? 'ore_crimson'
                    : h.kind === 'purple'
                    ? 'ore_purple'
                    : h.kind === 'cyan'
                    ? 'ore_cyan'
                    : h.kind === 'volatile_gas'
                    ? 'ore_gas'
                    : h.kind === 'cryo_crystal'
                    ? 'ore_cryo'
                    : 'ore_amber';

            if (!hasSprites || !this._textures.drawSprite(hg, texKey, cx, cy, r * 2.55, r * 2.55, 0, 1, h.flashTimer > 0 ? '#FFFFFF' : null)) {
                this._drawHexagon(hg, cx, cy + 3, r, pal.dark, pal.stroke, 1.4);
                this._drawHexagon(hg, cx, cy, r, h.flashTimer > 0 ? '#FFFFFF' : pal.fill, pal.stroke, 1.8);
                if (h.flashTimer <= 0) {
                    this._drawHexagon(hg, cx, cy - 1.5, r * 0.68, pal.inner, pal.fill, 1);
                }
            }

            const dmgRatio = 1 - h.hp / Math.max(1, h.maxHp);
            if (dmgRatio > 0.2) {
                hg.drawLine(cx - r * 0.62, cy - r * 0.28, cx, cy + 2, '#FFFFFF', 2.0);
                hg.drawLine(cx, cy + 2, cx + r * 0.52, cy - r * 0.42, '#FFFFFF', 1.8);
                if (dmgRatio > 0.5) {
                    hg.drawLine(cx, cy + 2, cx + r * 0.36, cy + r * 0.72, '#FFFFFF', 2.0);
                }
            }
        }

        // Interactive Allied Seismic Turret (地心脉冲炮塔)
        if (this._turret.active) {
            const tp = 1 + Math.sin(this._shaderTime * 6) * 0.05;
            if (this._turret.beamTimer > 0) {
                hg.drawLine(this._turret.x, this._turret.y, this._turret.beamX, this._turret.beamY, '#25D8E8', 5.5);
                hg.drawLine(this._turret.x, this._turret.y, this._turret.beamX, this._turret.beamY, '#FFFFFF', 2.0);
            }
            if (!this._textures.drawSprite(hg, 'drill_turret', this._turret.x, this._turret.y, 64 * tp, 64 * tp, this._turret.aimAngle)) {
                hg.drawCircle(this._turret.x, this._turret.y, 22, this._turret.armed ? '#25D8E8' : '#334155', '#FFFFFF', 2);
            }
            hg.drawCircle(this._turret.x, this._turret.y, 30, null, this._turret.armed ? '#25D8E8' : '#F5A623', 1.8);
        }

        // Skittering Crystal Beetles (流窜晶虫)
        for (const b of this._beetles) {
            if (!this._textures.drawSprite(hg, 'beetle', b.x, b.y, b.radius * 3.1, b.radius * 3.1, b.rot, 1, b.flashTimer > 0 ? '#FFFFFF' : null)) {
                const cos = Math.cos(b.rot);
                const sin = Math.sin(b.rot);
                const pts = [
                    cos * b.radius, sin * b.radius,
                    -sin * (b.radius * 0.72), cos * (b.radius * 0.72),
                    -cos * b.radius, -sin * b.radius,
                    sin * (b.radius * 0.72), -cos * (b.radius * 0.72),
                ];
                hg.drawCircle(b.x, b.y, b.radius + 6, 'rgba(37,216,232,0.16)');
                hg.drawPoly(b.x, b.y, pts, b.flashTimer > 0 ? '#FFFFFF' : '#25D8E8', '#FFFFFF', 2);
            }
        }

        if (this._boss.active && !this._bossDefeated) {
            this._renderBoss(hg);
        }

        // 2. Bloom Shockwaves, Plasma Bombs & Shards/Sparks
        const fg = this._fxLayer.graphics;
        fg.clear();
        for (let i = 0; i < this._waves.length; i++) {
            const w = this._waves[i];
            const t = w.life / w.maxLife;
            const rad = w.maxRadius * (0.18 + 0.82 * (1 - Math.pow(1 - t, 2)));
            if (!this._textures.drawSprite(fg, 'vfx_blast', w.x, w.y, rad * 2.15, rad * 2.15, t * 1.4, (1 - t) * 0.85, w.color)) {
                if (w.filledBurst && t < 0.3) fg.drawCircle(w.x, w.y, rad * 0.58, 'rgba(255,255,255,0.16)');
                fg.drawCircle(w.x, w.y, rad, null, w.color, Math.max(1, (1 - t) * 5.2));
            }
        }

        // Plasma Drill-Slam Beam & Molten Slag Bombs
        if (this._slamFx.timer > 0) {
            const st = this._slamFx.timer / 0.16;
            fg.drawLine(this._slamFx.x1, this._slamFx.y1, this._slamFx.x2, this._slamFx.y2, '#F5A623', 9 * st);
            fg.drawLine(this._slamFx.x1, this._slamFx.y1, this._slamFx.x2, this._slamFx.y2, '#FFFFFF', 3.5 * st);
        }
        for (const sb of this._slagBombs) {
            const col = sb.kicked ? '#FACC15' : '#F97316';
            fg.drawLine(sb.x, sb.y, sb.x - sb.vx * 0.08, sb.y - sb.vy * 0.08, col, sb.kicked ? 6 : 4);
            fg.drawCircle(sb.x, sb.y, sb.radius + 8, sb.kicked ? 'rgba(250,204,21,0.38)' : 'rgba(249,115,22,0.34)', '#FEF08A', 1.8);
            fg.drawCircle(sb.x, sb.y, sb.radius, col, '#FFFFFF', 2.2);
        }

        for (let i = 0; i < this._bombs.length; i++) {
            const b = this._bombs[i];
            const t = b.fuse / b.maxFuse;
            fg.drawCircle(b.targetX, b.targetY, b.blastRadius * (0.3 + 0.7 * t), null, 'rgba(245,166,35,0.45)', 1.4);
            this._textures.drawSprite(fg, 'vfx_glow', b.x, b.y, 34, 34, 0, 0.9, '#F5A623');
            fg.drawCircle(b.x, b.y, 6, '#FFFFFF', '#F5A623', 2);
        }

        for (let i = 0; i < this._shards.length; i++) {
            const sh = this._shards[i];
            const fade = 1 - sh.life / sh.maxLife;
            if (sh.isSpark) {
                fg.drawLine(sh.x, sh.y, sh.x - sh.vx * 0.032, sh.y - sh.vy * 0.032, sh.color, Math.max(1, sh.size * 0.55 * fade));
            } else {
                const sz = sh.size * (0.4 + 0.6 * fade);
                const c = Math.cos(sh.rotation) * sz;
                const s = Math.sin(sh.rotation) * sz;
                fg.drawPoly(sh.x, sh.y, [c, s, -s, c, -c * 0.72, -s * 0.72], sh.color);
            }
        }

        // 3. Mineral Cubes Waterfall with Isometric Cube Sprites
        const cg = this._cubeLayer.graphics;
        cg.clear();
        for (let i = 0; i < this._cubes.length; i++) {
            const c = this._cubes[i];
            const col = c.kind === 'primary' ? '#F5A623' : c.kind === 'secondary' ? '#25D8E8' : '#FF4D6D';
            if (c.magnetized) {
                cg.drawLine(c.prevX, c.prevY, c.x, c.y, col, 2.2);
            }
            if (!this._textures.drawSprite(cg, 'cube', c.x, c.y, c.size * 1.9, c.size * 1.9, 0, 1, col)) {
                const half = c.size * 0.5;
                cg.drawRect(c.x - half, c.y - half, c.size, c.size, col, '#FFFFFF', 0.9);
            }
        }

        // 4. White Laser Mining Ring + Target Lock Reticle + HD Drones + Dual-Layer Beams
        const rg = this._ringLayer.graphics;
        rg.clear();

        if (this._hasLockedTarget) {
            const lr = 24 + Math.sin(this._pulsePhase * 3) * 3;
            rg.drawCircle(this._lockedTargetX, this._lockedTargetY, lr, null, '#25D8E8', 2);
            rg.drawLine(this._lockedTargetX - lr - 6, this._lockedTargetY, this._lockedTargetX - lr + 4, this._lockedTargetY, '#FFFFFF', 2);
            rg.drawLine(this._lockedTargetX + lr - 4, this._lockedTargetY, this._lockedTargetX + lr + 6, this._lockedTargetY, '#FFFFFF', 2);
            rg.drawLine(this._lockedTargetX, this._lockedTargetY - lr - 6, this._lockedTargetX, this._lockedTargetY - lr + 4, '#FFFFFF', 2);
            rg.drawLine(this._lockedTargetX, this._lockedTargetY + lr - 4, this._lockedTargetX, this._lockedTargetY + lr + 6, '#FFFFFF', 2);
        }

        if (!this._auraMat) {
            rg.drawCircle(this._ringX, this._ringY, ringR, null, 'rgba(255,255,255,0.18)', 11);
            rg.drawCircle(this._ringX, this._ringY, ringR + 8, null, 'rgba(37,216,232,0.3)', 1.3);
        }
        rg.drawCircle(
            this._ringX,
            this._ringY,
            ringR,
            null,
            this._overheatStallTimer > 0 ? '#EF4444' : this._heat >= 62 ? '#FACC15' : this._overdriveTimer > 0 ? '#7BF0FA' : '#FFFFFF',
            this._focusActive ? 4.8 : 3.6
        );

        // Active-Reload Heat Bar directly beneath Mining Ring (Gold Sweet-Spot 62%-98%!)
        const hbW = 76;
        const hbX = this._ringX - hbW * 0.5;
        const hbY = this._ringY + ringR + 12;
        rg.drawRoundRect(hbX, hbY, hbW, 7, 3, 3, 3, 3, 'rgba(15,23,42,0.75)', '#475569', 1);
        // Sweet-spot gold bracket (62%..98%)
        rg.drawRect(hbX + hbW * 0.62, hbY - 1, hbW * 0.36, 9, 'rgba(250,204,21,0.35)', '#FACC15', 1);
        const heatCol = this._overheatStallTimer > 0 ? '#EF4444' : this._heat >= 62 ? '#FACC15' : '#25D8E8';
        rg.drawRoundRect(hbX + 1, hbY + 1, Math.max(2, (hbW - 2) * (this._heat / 100)), 5, 2, 2, 2, 2, heatCol);

        for (let i = 0; i < this._drones.length; i++) {
            const d = this._drones[i];
            if (d.beamTimer > 0) {
                rg.drawLine(d.x, d.y, d.beamTargetX, d.beamTargetY, d.beamColor, this._focusActive ? 5.2 : 4.0);
                rg.drawLine(d.x, d.y, d.beamTargetX, d.beamTargetY, '#FFFFFF', 1.6);
                this._textures.drawSprite(rg, 'vfx_glow', d.beamTargetX, d.beamTargetY, 26, 26, 0, 0.9, d.beamColor);
            }
            const droneKey = this._stats.flags.has('orbital_saw')
                ? 'drone_saw'
                : d.role === 'bomber'
                ? 'drone_bomber'
                : 'drone_laser';
            if (!this._textures.drawSprite(rg, droneKey, d.x, d.y, 34, 34, d.rotation, 1)) {
                const cos = Math.cos(d.rotation);
                const sin = Math.sin(d.rotation);
                if (d.role === 'bomber') {
                    const pts = [cos * 11, sin * 11, -sin * 7.5, cos * 7.5, -cos * 11, -sin * 11, sin * 7.5, -cos * 7.5];
                    rg.drawPoly(d.x, d.y, pts, '#F5A623', '#FFFFFF', 1.8);
                } else {
                    const pts = [cos * 11, sin * 11, -cos * 7.5 - sin * 6.5, -sin * 7.5 + cos * 6.5, -cos * 7.5 + sin * 6.5, -sin * 7.5 - cos * 6.5];
                    rg.drawPoly(d.x, d.y, pts, '#1E2229', '#FFFFFF', 2.0);
                }
            }
        }
    }

    private _renderBoss(g: Laya.Graphics): void {
        const cx = this._boss.x + this._boss.recoilX;
        const cy = this._boss.y + this._boss.recoilY;
        const r = this._boss.coreRadius;
        const pulse = 1 + Math.sin(this._pulsePhase * 1.4) * 0.04;

        if (this._bossVulnTimer > 0) {
            g.drawCircle(cx, cy, r * 1.48 + Math.sin(this._pulsePhase * 4) * 5, 'rgba(245,166,35,0.2)', '#F5A623', 3.4);
        }
        const bossKey = this._boss.tier >= 5 ? 'boss_core_mythic' : 'boss_core';
        if (!this._textures.drawSprite(g, bossKey, cx, cy, r * 2.7 * pulse, r * 2.7 * pulse, this._boss.rotAngle * 0.35, 1, this._boss.flashTimer > 0 ? '#FFFFFF' : null)) {
            const coreColor = this._boss.tier >= 4 ? '#C026D3' : '#E52B50';
            this._drawHexagon(g, cx, cy, r * pulse, this._boss.flashTimer > 0 ? '#FFFFFF' : coreColor, '#FF9EB2', 3);
            this._drawHexagon(g, cx, cy, r * 0.64 * pulse, '#FF4D6D', '#FFE4E6', 1.6);
        }

        for (const p of this._boss.plates) {
            if (!p.alive) continue;
            const px = p.x + p.recoilX;
            const py = p.y + p.recoilY;
            if (!this._textures.drawSprite(g, 'boss_plate', px, py, 64, 64, p.angle, 1, p.flashTimer > 0 ? '#FFFFFF' : null)) {
                this._drawHexagon(g, px, py + 3, 27, '#1E293B', '#475569', 1.4);
                this._drawHexagon(g, px, py, 27, p.flashTimer > 0 ? '#FFFFFF' : '#334155', '#CBD5E1', 2.4);
            }
            const dmg = 1 - p.hp / Math.max(1, p.maxHp);
            if (dmg > 0.25) {
                g.drawLine(px - 14, py - 8, px + 11, py + 11, '#FFFFFF', 2.2);
                if (dmg > 0.55) {
                    g.drawLine(px + 10, py - 12, px - 9, py + 12, '#25D8E8', 1.8);
                }
            }
        }
    }

    public dispose(): void {
        this._clearEntities();
        this.container.removeSelf();
        this.container.destroy(true);
    }
}
