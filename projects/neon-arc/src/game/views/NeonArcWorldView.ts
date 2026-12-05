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
    AmpZoneState,
    DataPickupEntity,
    HollowDebrisEntity,
    LightningArcVisual,
    MatrixBossState,
    NeonNodeEntity,
    PulseRingEntity,
    RogueCarrierEntity,
} from '../entities/NeonEntities';
import { NeonArcRunModel, NeonNodeKind } from '../models/NeonArcRunModel';

const NODE_COLORS: Record<NeonNodeKind, string> = {
    red_square: '#F46A6A',
    green_tri: '#5CE19E',
    yellow_star: '#FDE047',
    hex_hub: '#38F8FF',
    emp_capacitor: '#F97316',
    chrono_node: '#2DD4BF',
};

/**
 * Launch-grade 100% Code-Drawn Vector Neon Renderer & High-Voltage Chain System for Game C: Neon Arc.
 */
export class NeonArcWorldView implements IHarvestWorld {
    public readonly container = new Laya.Sprite();
    private readonly _bgLayer = new Laya.Sprite();
    private readonly _zoneShaderLayer = new Laya.Sprite();
    private readonly _networkLayer = new Laya.Sprite();
    private readonly _nodeLayer = new Laya.Sprite();
    private readonly _arcLayer = new Laya.Sprite();
    private readonly _auraShaderLayer = new Laya.Sprite();
    private readonly _cursorLayer = new Laya.Sprite();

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

    // Ultimate R-Skill (奇点超新星) & Interactive Mechanism (特斯拉共振塔)
    private _domainTimer = 0;
    private _domainTick = 0;
    private _domainX = 640;
    private _domainY = 360;
    private _pylon = { active: false, armed: false, x: 0, y: 0, life: 0, fireTimer: 0, spawnTimer: 6.5 };

    // Active Action Combat: Manual Circuit-Link Painting + Detonation, Magenta Firewall Bullets & Phase-Blink Absorb!
    private readonly _paintedChain: NeonNodeEntity[] = [];
    private readonly _firewallBullets: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        life: number;
    }[] = [];
    private _fwFireTimer = 2.4;
    private _blinkShieldTimer = 0;
    private _blinkCd = 0;
    private _overvoltStacks = 0;

    private readonly _nodePool = new ObjectPool<NeonNodeEntity>(() => new NeonNodeEntity(), 96, 256);
    private readonly _debrisPool = new ObjectPool<HollowDebrisEntity>(() => new HollowDebrisEntity(), 200, 560);
    private readonly _pickupPool = new ObjectPool<DataPickupEntity>(() => new DataPickupEntity(), 160, 480);
    private readonly _ringPool = new ObjectPool<PulseRingEntity>(() => new PulseRingEntity(), 32, 96);

    private readonly _nodes: NeonNodeEntity[] = [];
    private readonly _arcs: LightningArcVisual[] = [];
    private readonly _debris: HollowDebrisEntity[] = [];
    private readonly _pickups: DataPickupEntity[] = [];
    private readonly _rings: PulseRingEntity[] = [];
    private readonly _carriers: RogueCarrierEntity[] = [];

    private _zone: ZoneDef = {
        index: 0,
        name: '表层子网 v1',
        subtitle: '',
        bgColor: '#111722',
        accentTint: '#38F8FF',
        hpMult: 1,
        rewardMult: 1,
        specialRateBonus: 0,
        unlockBossTier: 0,
    };
    private _ampZone: AmpZoneState = { active: false, x: 0, y: 0, radius: 78, life: 0, maxLife: 8 };
    private _ampSpawnTimer = 4.2;
    private _carrierSpawnTimer = 5.2;
    private _inAmpZone = false;

    private _skillCd = [0, 0, 0];
    private readonly _skillBaseCd = [5.0, 8.5, 14.0];
    private _cdMult = 1.0;
    private _killExplosion = false;
    private _eliteDmgMult = 1.0;
    private _specialsBroken = 0;
    private _skillsCast = 0;

    private _w = 1280;
    private _h = 720;
    private _cursorX = 640;
    private _cursorY = 360;
    private _targetX = 640;
    private _targetY = 360;
    private _animTime = 0;

    // Focus Overclock Command & In-Run Random Events
    private _focusActive = false;
    private _focusCharge = 0;
    private _pendingFlash: string | undefined;
    private _pendingBanner: string | undefined;
    private _eventTriggeredMid = false;
    private _eventTriggeredLate = false;
    private _surgeTimer = 0;
    private _bossVulnTimer = 0;

    private _stats!: ComputedStats;
    private _runNumber = 1;
    private _waveIndex = 0;
    private _timeRemaining = 24;
    private _timeMax = 24;
    private _combo = 0;
    private _comboDecay = 0;
    private _comboMaxDecay = 2.6;
    private _peakCombo = 0;
    private _targetsBroken = 0;
    private _earnedPrimary = 0;
    private _earnedSecondary = 0;
    private _earnedRare = 0;
    private _pickupStreak = 0;

    private _fireTimer = 0;
    private _collapseTimer = 3.0;
    private _scanPulseTimer = 2.5;

    private _overdriveTimer = 0;
    private _overdriveMax = 6;
    private _overdriveUsedThisRun = false;

    private _boss: MatrixBossState = {
        active: false,
        tier: 1,
        name: '',
        x: 640,
        y: 360,
        coreRadius: 52,
        tetherDist: 175,
        orbitSpeed: 0.38,
        regenPerSecWhileShielded: 0,
        hp: 0,
        maxHp: 1,
        rotAngle: 0,
        flashTimer: 0,
        recoilX: 0,
        recoilY: 0,
        rewardPrimary: 0,
        rewardSecondary: 0,
        rewardRare: 0,
        relays: [],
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
            this._arcLayer.material = this._bloomMat;
            this._arcLayer.blendMode = 'lighter';
        }

        this.container.name = 'NeonArcWorld';
        this.container.addChild(this._bgLayer);
        this.container.addChild(this._zoneShaderLayer);
        this.container.addChild(this._domainShaderLayer);
        this.container.addChild(this._networkLayer);
        this.container.addChild(this._nodeLayer);
        this.container.addChild(this._arcLayer);
        this.container.addChild(this._auraShaderLayer);
        this.container.addChild(this._cursorLayer);
    }

    public onTexturesLoaded(): void {
        this._drawCyberBg();
    }

    public resize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._drawCyberBg();
        if (this._boss.active) {
            this._boss.x = width * 0.5;
            this._boss.y = height * 0.48;
            this._boss.tetherDist = Math.min(182, Math.min(width, height) * 0.3);
        }
    }

    private _drawCyberBg(): void {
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
            const step = 56;
            for (let y = 28; y < this._h; y += step) {
                for (let x = 28; x < this._w; x += step) {
                    g.drawCircle(x, y, 1.0, 'rgba(56, 248, 255, 0.1)');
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
        this._drawCyberBg();
        this._runNumber = runNumber;
        this._waveIndex = 0;
        this._timeMax = 24 + stats.runDurationBonus;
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
        this._fireTimer = 0;
        this._collapseTimer = 2.6;
        this._scanPulseTimer = 2.4;
        this._bossDefeated = false;
        this._overdriveUsedThisRun = false;
        this._overdriveTimer = startWithOverdrive ? this._overdriveMax : 0;
        this._focusActive = false;
        this._focusCharge = 0;
        this._pendingFlash = undefined;
        this._pendingBanner = undefined;
        this._eventTriggeredMid = false;
        this._eventTriggeredLate = false;
        this._surgeTimer = 0;
        this._bossVulnTimer = 0;
        this._skillCd = [0, 0, 0];
        this._domainTimer = 0;
        this._domainTick = 0;
        this._pylon = { active: false, armed: false, x: 0, y: 0, life: 0, fireTimer: 0, spawnTimer: 6.5 };
        this._paintedChain.length = 0;
        this._firewallBullets.length = 0;
        this._fwFireTimer = 2.2;
        this._blinkShieldTimer = 0;
        this._blinkCd = 0;
        this._overvoltStacks = 0;
        this._cdMult = 1.0;
        this._killExplosion = false;
        this._eliteDmgMult = 1.0;
        this._ampZone.active = false;
        this._ampSpawnTimer = 4.0;
        this._carrierSpawnTimer = 5.0;
        this._inAmpZone = false;

        this._cursorX = this._w * 0.5;
        this._cursorY = this._h * 0.52;
        this._targetX = this._cursorX;
        this._targetY = this._cursorY;

        if (bossMode) {
            this._spawnBoss(bossTier);
        } else {
            this._boss.active = false;
            this._spawnNetworkWave();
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
            // R: 奇点超新星 — Deploys a 5s GPU-Shader Singularity Vortex firing 6-way golden lightning lances!
            this._domainTimer = 5.0;
            this._domainTick = 0.05;
            this._domainX = this._cursorX;
            this._domainY = this._cursorY;
            this._spawnPulseRing(this._cursorX, this._cursorY, 320, '#FDE047', true);
            this._floatTexts.spawn('✧ 奇点超新星展开！', this._cursorX, this._cursorY - 52, '#FDE047', 25, true, '#0B1019');
            return true;
        }
        if (slotIndex === 0) {
            // Q: 高压电矛 — Fires 4 long-range piercing electric-gold rail-arcs chaining up to 14 nodes!
            const reach = Math.max(this._w, this._h) * 0.55;
            this._spawnPulseRing(this._cursorX, this._cursorY, 165, '#FDE047', true);
            const { dmg } = this._rollDamage(2.35);
            const sorted = this._nodes
                .filter((n) => n.active)
                .map((n) => ({ n, d2: (n.x - this._cursorX) ** 2 + (n.y - this._cursorY) ** 2 }))
                .sort((a, b) => a.d2 - b.d2);
            const count = Math.min(14, sorted.length);
            for (let i = 0; i < count; i++) {
                const target = sorted[i].n;
                if (!target.active) continue;
                this._pushArc(this._cursorX, this._cursorY, target.x, target.y, '#FDE047', 3.6, true);
                this._damageNode(target, dmg, true, target.x - this._cursorX, target.y - this._cursorY);
            }
            this._damageCarriersInRadius(this._cursorX, this._cursorY, reach, dmg * this._eliteDmgMult);
            if (this._boss.active && !this._bossDefeated) {
                this._damageBossNova(reach, 2.2);
            }
            this._floatTexts.spawn('⚡ 高压电矛！', this._cursorX, this._cursorY - 46, '#FDE047', 23, true, '#0B1019');
            return true;
        } else {
            // E: 奇点塌缩井 — Pulls ALL nodes & carriers violently into cursor + 3.8s High-Voltage Surge!
            this._surgeTimer = Math.max(this._surgeTimer, 3.8);
            this._spawnPulseRing(this._cursorX, this._cursorY, 280, '#38F8FF', true);
            for (const n of this._nodes) {
                if (!n.active) continue;
                this._pushArc(n.x, n.y, this._cursorX, this._cursorY, '#38F8FF', 1.4, false);
                n.x += (this._cursorX - n.x) * 0.52;
                n.y += (this._cursorY - n.y) * 0.52;
            }
            for (const c of this._carriers) {
                c.x += (this._cursorX - c.x) * 0.58;
                c.y += (this._cursorY - c.y) * 0.58;
            }
            for (const p of this._pickups) p.magnetized = true;
            this._floatTexts.spawn('❂ 奇点塌缩井！', this._cursorX, this._cursorY - 46, '#38F8FF', 23, true, '#0B1019');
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
            if (b.critChance) this._stats.critChance = Math.min(0.95, this._stats.critChance + b.critChance);
            if (b.critMultiplier) this._stats.critMultiplier += b.critMultiplier;
            if (b.dropMultiplier) this._stats.dropMultiplier += b.dropMultiplier;
            if (b.rareChance) this._stats.rareChance = Math.min(0.8, this._stats.rareChance + b.rareChance);
            if (b.aoeRadius) this._stats.aoeRadius += b.aoeRadius;
            if (b.auraRadius) this._stats.auraRadius += b.auraRadius;
            if (b.magnetRadius) this._stats.magnetRadius += b.magnetRadius;
            if (b.comboExtendSec) this._stats.comboExtendSec += b.comboExtendSec;
            if (b.chainCount) this._stats.chainCount += b.chainCount;
            if (b.autoCount) this._stats.autoCount += Math.ceil(b.autoCount * 0.5);
        }
    }

    public setFocusCommand(active: boolean): void {
        this._focusActive = active;
    }

    /** Moving/Swiping across nodes paints a live high-voltage Circuit Chain (up to 14 linked nodes)! */
    public onPointerSwipe(x: number, y: number, _vx: number, _vy: number, _speed: number): void {
        this._paintNearbyNodes(x, y);
    }

    private _paintNearbyNodes(x: number, y: number): void {
        if (this._paintedChain.length >= 14) return;
        for (const n of this._nodes) {
            if (!n.active || n.spawnAge < 0) continue;
            if ((n.x - x) ** 2 + (n.y - y) ** 2 <= 62 * 62) {
                if (!this._paintedChain.includes(n)) {
                    this._paintedChain.push(n);
                    this._audio.playPickup(this._paintedChain.length * 2);
                    if (this._paintedChain.length >= 14) break;
                }
            }
        }
    }

    /** Left-Click / Tap: DETONATE painted Circuit Chain with exponential multiplier, OR fire Precision Rail-Bolt! */
    public onPrimaryAction(x: number, y: number): boolean {
        this._paintNearbyNodes(x, y);
        // Clean inactive nodes from painted chain
        for (let i = this._paintedChain.length - 1; i >= 0; i--) {
            if (!this._paintedChain[i].active) this._paintedChain.splice(i, 1);
        }

        const ovMult = this._overvoltStacks > 0 ? 1 + this._overvoltStacks * 1.4 : 1;

        if (this._paintedChain.length >= 2) {
            const chain = this._paintedChain.splice(0);
            const len = chain.length;
            const chainMult = (1.6 + len * 0.55) * ovMult;
            this._overvoltStacks = 0;

            this._time.triggerHitStop(len >= 4 ? 0.055 : 0.03, 0.15);
            this._audio.playWeakPointBreak();
            this._shake.addTrauma(Math.min(0.5, 0.2 + len * 0.04));
            if (len >= 4) {
                const bonusSec = Math.min(2.4, len * 0.22);
                this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + bonusSec);
                this._pendingFlash = '#FDE047';
                this._floatTexts.spawn(`⚡ ${len}链引爆! ×${chainMult.toFixed(1)} +${bonusSec.toFixed(1)}s`, x, y - 42, '#FDE047', 25, true, '#0B1019');
            } else {
                this._floatTexts.spawn(`⚡ ${len}链引爆! ×${chainMult.toFixed(1)}`, x, y - 36, '#38F8FF', 22, true, '#0B1019');
            }

            const { dmg } = this._rollDamage(chainMult);
            let prevX = this._cursorX;
            let prevY = this._cursorY;
            for (const target of chain) {
                if (!target.active) continue;
                this._pushArc(prevX, prevY, target.x, target.y, '#FDE047', 4.6, true);
                this._spawnPulseRing(target.x, target.y, 78, '#FDE047', false);
                this._damageNode(target, dmg, true, target.x - prevX, target.y - prevY);
                prevX = target.x;
                prevY = target.y;
            }
            this._damageCarriersInRadius(x, y, 160, dmg * this._eliteDmgMult);
            if (this._boss.active && !this._bossDefeated) this._damageBossNova(220, chainMult * 0.7);
            return true;
        }

        // Precision Manual Rail-Bolt at cursor!
        this._overvoltStacks = 0;
        this._pushArc(this._cursorX, this._cursorY, x, y, '#38F8FF', 4.0, true);
        this._spawnPulseRing(x, y, 76, '#38F8FF', false);
        const { dmg, isCrit } = this._rollDamage(2.4 * ovMult);
        let hitAny = false;
        for (const n of this._nodes) {
            if (!n.active) continue;
            if ((n.x - x) ** 2 + (n.y - y) ** 2 <= 86 * 86) {
                this._pushArc(x, y, n.x, n.y, '#38F8FF', 3.0, false);
                this._damageNode(n, dmg, isCrit, n.x - x, n.y - y);
                hitAny = true;
            }
        }
        this._damageCarriersInRadius(x, y, 90, dmg * this._eliteDmgMult);
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossNova(130, 2.0 * ovMult);
            hitAny = true;
        }
        if (hitAny) this._shake.addTrauma(0.14);
        return true;
    }

    /** Right-Click / Shift: PHASE BLINK! Instant teleport + 0.36s Absorption Shield turning enemy bullets into Overvolt! */
    public onSecondaryAction(x: number, y: number): boolean {
        if (this._blinkCd > 0) return false;
        this._blinkCd = 0.95;
        this._blinkShieldTimer = 0.38;
        const oldX = this._cursorX;
        const oldY = this._cursorY;
        const dx = x - oldX;
        const dy = y - oldY;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
            const step = Math.min(dist, 220);
            this._cursorX = Math.max(32, Math.min(this._w - 32, oldX + (dx / dist) * step));
            this._cursorY = Math.max(80, Math.min(this._h - 32, oldY + (dy / dist) * step));
            this._targetX = this._cursorX;
            this._targetY = this._cursorY;
            this._pushArc(oldX, oldY, this._cursorX, this._cursorY, '#38F8FF', 5.0, true);
            // Painting along blink line!
            this._paintNearbyNodes((oldX + this._cursorX) * 0.5, (oldY + this._cursorY) * 0.5);
            this._paintNearbyNodes(this._cursorX, this._cursorY);
        }
        this._spawnPulseRing(this._cursorX, this._cursorY, 125, '#38F8FF', false);
        this._audio.playBurst();

        // Instantly absorb any nearby magenta Firewall Bullets!
        let absorbed = 0;
        for (let i = this._firewallBullets.length - 1; i >= 0; i--) {
            const fb = this._firewallBullets[i];
            if ((fb.x - this._cursorX) ** 2 + (fb.y - this._cursorY) ** 2 <= 140 * 140) {
                this._firewallBullets.splice(i, 1);
                this._absorbFirewallBullet(fb.x, fb.y);
                absorbed++;
            }
        }
        if (absorbed === 0) {
            this._floatTexts.spawn('⚡ 相位闪现', this._cursorX, this._cursorY - 34, '#38F8FF', 17, true);
        }
        return true;
    }

    private _absorbFirewallBullet(bx: number, by: number): void {
        this._overvoltStacks = Math.min(3, this._overvoltStacks + 1);
        this._time.triggerHitStop(0.055, 0.14);
        this._audio.playParryDeflect();
        this._shake.addTrauma(0.38);
        this._pendingFlash = '#38F8FF';
        this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 1.6);
        this._combo += 8;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;
        this._skillCd[0] = Math.max(0, this._skillCd[0] - 2.0);
        this._skillCd[1] = Math.max(0, this._skillCd[1] - 2.0);
        this._skillCd[2] = Math.max(0, this._skillCd[2] - 2.5);
        this._spawnPulseRing(bx, by, 145, '#FDE047', true);
        this._floatTexts.spawn(`✦ 相位吸收 超压×${this._overvoltStacks}! +1.6s`, bx, by - 32, '#FDE047', 24, true, '#0B1019');

        // Counter-discharge golden lightning to up to 6 targets!
        const { dmg } = this._rollDamage(4.2);
        const alive = this._nodes.filter((n) => n.active);
        for (let k = 0; k < Math.min(6, alive.length); k++) {
            const t = alive[Math.floor(Math.random() * alive.length)];
            if (t && t.active) {
                this._pushArc(bx, by, t.x, t.y, '#FDE047', 3.8, true);
                this._damageNode(t, dmg, true, t.x - bx, t.y - by);
            }
        }
        if (this._boss.active && !this._bossDefeated) this._damageBossNova(320, 3.6);
    }

    public releaseFocusBurst(): boolean {
        if (this._focusCharge < 0.35) {
            this._focusCharge = 0;
            return false;
        }
        const power = 0.85 + this._focusCharge * 1.5;
        this._focusCharge = 0;

        // Electric-Gold Spiderweb Arc Nova!
        const novaR = this._effectiveFieldRadius() * 1.9 + 64;
        this._spawnPulseRing(this._cursorX, this._cursorY, novaR, '#FDE047', true);
        this._spawnPulseRing(this._cursorX, this._cursorY, novaR * 0.65, '#38F8FF', false);
        this._time.triggerHitStop(0.025, 0.18);

        const { dmg } = this._rollDamage(1.65 * power);
        let hits = 0;
        for (let i = this._nodes.length - 1; i >= 0; i--) {
            const n = this._nodes[i];
            if (!n.active) continue;
            const dx = n.x - this._cursorX;
            const dy = n.y - this._cursorY;
            if (dx * dx + dy * dy <= novaR * novaR) {
                if (hits < 18) {
                    this._pushArc(this._cursorX, this._cursorY, n.x, n.y, '#FDE047', 3.4, true);
                }
                hits++;
                this._damageNode(n, dmg, true, dx, dy);
            }
        }
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossNova(novaR, 1.5 * power);
        }
        this._floatTexts.spawn('电弧新星 ARC NOVA!', this._cursorX, this._cursorY - 40, '#FDE047', 22, true, '#0B1019');
        return true;
    }

    public triggerOverdrive(): boolean {
        if (this._overdriveTimer > 0 || this._overdriveUsedThisRun) return false;
        this._overdriveUsedThisRun = true;
        this._overdriveTimer = this._overdriveMax;
        this._spawnPulseRing(this._cursorX, this._cursorY, 260, '#FDE047', true);
        this._floatTexts.spawn('高压蛛网 OVERDRIVE!', this._cursorX, this._cursorY - 46, '#FDE047', 24, true, '#0B1019');
        return true;
    }

    public setPointerTarget(x: number, y: number, _active: boolean): void {
        const pad = 28;
        this._targetX = Math.max(pad, Math.min(this._w - pad, x));
        this._targetY = Math.max(76, Math.min(this._h - pad, y));
    }

    private _spawnNetworkWave(): void {
        const specs = NeonArcRunModel.generateNetworkClusters(
            this._stats,
            this._runNumber,
            this._waveIndex,
            this._zone.hpMult,
            this._zone.rewardMult,
            this._zone.specialRateBonus
        );
        for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const n = this._nodePool.acquire();
            n.kind = sp.kind;
            n.clusterId = sp.clusterId;
            n.hp = sp.hp;
            n.maxHp = sp.hp;
            n.radius = sp.kind === 'hex_hub' ? 20 : 14;
            n.primaryValue = sp.primaryValue;
            n.secondaryValue = sp.secondaryValue;
            n.rareChance = sp.rareChance;
            n.x = sp.nx * this._w;
            n.y = sp.ny * this._h;
            n.spawnDelay = Math.min(0.28, sp.clusterId * 0.04 + (i % 5) * 0.015);
            n.spawnAge = -n.spawnDelay;
            this._nodes.push(n);
        }
    }

    private _spawnBoss(tier: number): void {
        const spec = NeonArcRunModel.createMatrixBoss(tier);
        const cx = this._w * 0.5;
        const cy = this._h * 0.48;
        const dist = Math.min(spec.tetherDist, Math.min(this._w, this._h) * 0.3);

        this._boss.active = true;
        this._boss.tier = spec.tier;
        this._boss.name = spec.name;
        this._boss.x = cx;
        this._boss.y = cy;
        this._boss.coreRadius = 52;
        this._boss.tetherDist = dist;
        this._boss.orbitSpeed = spec.orbitSpeed;
        this._boss.regenPerSecWhileShielded = spec.regenPerSecWhileShielded;
        this._boss.hp = spec.motherMaxHp;
        this._boss.maxHp = spec.motherMaxHp;
        this._boss.rotAngle = 0;
        this._boss.flashTimer = 0;
        this._boss.recoilX = 0;
        this._boss.recoilY = 0;
        this._boss.rewardPrimary = spec.rewardPrimary;
        this._boss.rewardSecondary = spec.rewardSecondary;
        this._boss.rewardRare = spec.rewardRare;
        this._boss.relays = [];

        for (let i = 0; i < spec.relayCount; i++) {
            const angle = (Math.PI * 2 * i) / spec.relayCount - Math.PI / 2;
            this._boss.relays.push({
                angle,
                x: cx + Math.cos(angle) * dist,
                y: cy + Math.sin(angle) * dist,
                hp: spec.relayHp,
                maxHp: spec.relayHp,
                alive: true,
                flashTimer: 0,
                recoilX: 0,
                recoilY: 0,
            });
        }
        this._cursorX = cx;
        this._cursorY = Math.min(this._h - 80, cy + dist + 40);
        this._targetX = this._cursorX;
        this._targetY = this._cursorY;
    }

    private _clearEntities(): void {
        for (const n of this._nodes) this._nodePool.release(n);
        this._nodes.length = 0;
        for (const d of this._debris) this._debrisPool.release(d);
        this._debris.length = 0;
        for (const p of this._pickups) this._pickupPool.release(p);
        this._pickups.length = 0;
        for (const r of this._rings) this._ringPool.release(r);
        this._rings.length = 0;
        this._carriers.length = 0;
        this._arcs.length = 0;
    }

    public update(dt: number): RunFrameOutput {
        this._pendingFlash = undefined;
        this._pendingBanner = undefined;
        this._timeRemaining = Math.max(0, this._timeRemaining - dt);
        if (this._surgeTimer > 0) this._surgeTimer = Math.max(0, this._surgeTimer - dt);
        if (this._bossVulnTimer > 0) this._bossVulnTimer = Math.max(0, this._bossVulnTimer - dt);
        this._skillCd[0] = Math.max(0, this._skillCd[0] - dt);
        this._skillCd[1] = Math.max(0, this._skillCd[1] - dt);
        this._skillCd[2] = Math.max(0, this._skillCd[2] - dt);
        this._blinkShieldTimer = Math.max(0, this._blinkShieldTimer - dt);
        this._blinkCd = Math.max(0, this._blinkCd - dt);
        this._updateCircuitAndFirewalls(dt);
        this._updateDomainAndPylon(dt);
        this._updateAmpZoneAndCarriers(dt);
        this._animTime += dt;

        if (this._overdriveTimer > 0) {
            this._overdriveTimer = Math.max(0, this._overdriveTimer - dt);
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

        const follow = 1 - Math.exp(-22 * dt);
        this._cursorX += (this._targetX - this._cursorX) * follow;
        this._cursorY += (this._targetY - this._cursorY) * follow;

        const damp = Math.pow(0.0005, dt);
        if (this._boss.active && !this._bossDefeated) {
            this._boss.rotAngle += dt * 0.45;
            if (this._boss.flashTimer > 0) this._boss.flashTimer -= dt;
            this._boss.recoilX *= damp;
            this._boss.recoilY *= damp;
            let aliveRelaysCount = 0;
            for (const rel of this._boss.relays) {
                if (!rel.alive) continue;
                aliveRelaysCount++;
                rel.angle += dt * this._boss.orbitSpeed;
                rel.x = this._boss.x + Math.cos(rel.angle) * this._boss.tetherDist;
                rel.y = this._boss.y + Math.sin(rel.angle) * this._boss.tetherDist;
                if (rel.flashTimer > 0) rel.flashTimer -= dt;
                rel.recoilX *= damp;
                rel.recoilY *= damp;
            }
            if (aliveRelaysCount > 0 && this._boss.regenPerSecWhileShielded > 0 && this._boss.hp < this._boss.maxHp) {
                this._boss.hp = Math.min(this._boss.maxHp, this._boss.hp + this._boss.regenPerSecWhileShielded * dt);
            }
        }

        for (let i = 0; i < this._nodes.length; i++) {
            const n = this._nodes[i];
            if (n.spawnAge < 0.25) n.spawnAge += dt;
            n.recoilX *= damp;
            n.recoilY *= damp;
            if (n.flashTimer > 0) n.flashTimer -= dt;
        }

        this._fireTimer += dt;
        const focusBoost = this._focusActive ? 1.4 : 1;
        const rate = this._stats.attackRate * focusBoost * (this._overdriveTimer > 0 ? 2.15 : 1);
        const interval = 1 / Math.max(1, rate);
        if (this._fireTimer >= interval) {
            this._fireTimer -= interval;
            this._fireChainLightning();
        }

        if (this._stats.flags.has('gravity_collapse') && this._nodes.length > 0) {
            this._collapseTimer -= dt;
            if (this._collapseTimer <= 0) {
                this._collapseTimer = this._stats.flags.has('fast_collapse') ? 1.5 : 2.9;
                this._triggerGravityCollapse();
            }
        }

        if (this._stats.flags.has('scan_pulse')) {
            this._scanPulseTimer -= dt;
            if (this._scanPulseTimer <= 0) {
                this._scanPulseTimer = this._overdriveTimer > 0 ? 1.4 : 2.5;
                this._triggerScanPulse();
            }
        }

        if (!this._boss.active && this._nodes.length === 0 && this._timeRemaining > 1.2) {
            this._waveIndex += 1;
            this._spawnNetworkWave();
            this._audio.playWaveClear();
            this._pendingFlash = '#38F8FF';
            this._spawnPulseRing(this._w * 0.5, this._h * 0.5, 240, '#38F8FF', true);
            this._floatTexts.spawn(`WAVE ${this._waveIndex + 1} · OVERLOAD`, this._w * 0.5, this._h * 0.38, '#38F8FF', 24, true, '#0B1019');
        }

        this._updateFxAndPickups(dt);
        this._render();

        const aliveRelays = this._boss.relays.filter((r) => r.alive).length;
        const shieldRatio =
            this._boss.active && this._boss.relays.length > 0
                ? aliveRelays / this._boss.relays.length
                : 0;

        const buffs: string[] = [];
        if (this._stats.flags.has('arc_overload')) buffs.push('过载爆破');
        if (this._stats.flags.has('gravity_collapse')) buffs.push('引力坍缩');
        if (this._stats.flags.has('scan_pulse')) buffs.push('环形扫描');
        if (this._stats.flags.has('star_fission')) buffs.push('星核裂变');
        if (this._stats.flags.has('full_siphon')) buffs.push('全网虹吸');
        buffs.push(this._focusActive ? '高压聚焦中 · 松手释放电弧新星' : '按住定向集火并蓄力新星');

        const skills: ActiveSkillUiState[] = [
            {
                keyHint: 'Q',
                name: '高压电矛',
                icon: '⚡',
                cooldown: this._skillCd[0],
                maxCooldown: this._skillBaseCd[0] * this._cdMult,
                ready: this._skillCd[0] <= 0.01,
            },
            {
                keyHint: 'E',
                name: '塌缩奇点',
                icon: '❂',
                cooldown: this._skillCd[1],
                maxCooldown: this._skillBaseCd[1] * this._cdMult,
                ready: this._skillCd[1] <= 0.01,
            },
            {
                keyHint: 'R',
                name: '超新星域',
                icon: '✧',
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
            unitBadgeLabel: `⚡ x${Math.min(16, Math.round(this._stats.chainCount))}`,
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
            wavesCleared: this._waveIndex,
            peakCombo: this._peakCombo,
            overdriveActive: this._overdriveTimer > 0,
            overdriveRatio: this._overdriveTimer / this._overdriveMax,
            focusActive: this._focusActive,
            focusCharge: this._focusCharge,
            skills,
            inResonanceZone: this._inAmpZone,
            activeBuffs: buffs,
            flashColor: this._pendingFlash,
            eventBanner: this._pendingBanner,
            finished: this._timeRemaining <= 0 || this._bossDefeated,
            bossDefeated: this._bossDefeated,
            bossHpRatio: this._boss.active ? Math.max(0, this._boss.hp / this._boss.maxHp) : 0,
        };
    }

    private _effectiveFieldRadius(): number {
        return this._stats.auraRadius * (this._overdriveTimer > 0 ? 1.52 : 1) * (this._focusActive ? 1.12 : 1);
    }

    private _updateCircuitAndFirewalls(dt: number): void {
        // Prune shattered nodes from painted chain & passively link nodes cursor passes directly over
        for (let i = this._paintedChain.length - 1; i >= 0; i--) {
            if (!this._paintedChain[i].active) this._paintedChain.splice(i, 1);
        }
        this._paintNearbyNodes(this._cursorX, this._cursorY);

        // Magenta Firewall Pulses fired by Hubs / Carriers / Matrix Boss!
        this._fwFireTimer -= dt;
        if (this._fwFireTimer <= 0 && this._firewallBullets.length < 5) {
            this._fwFireTimer = this._boss.active ? 1.5 : 2.4;
            let sx = this._w * 0.5;
            let sy = this._h * 0.35;
            let canFire = false;
            if (this._boss.active && !this._bossDefeated) {
                sx = this._boss.x;
                sy = this._boss.y;
                canFire = true;
            } else if (this._carriers.length > 0) {
                sx = this._carriers[0].x;
                sy = this._carriers[0].y;
                canFire = true;
            } else {
                const hubs = this._nodes.filter((n) => n.active);
                if (hubs.length > 0) {
                    const src = hubs[Math.floor(Math.random() * hubs.length)];
                    sx = src.x;
                    sy = src.y;
                    canFire = true;
                }
            }
            if (canFire) {
                const dx = this._cursorX - sx;
                const dy = this._cursorY - sy;
                const len = Math.max(1, Math.hypot(dx, dy));
                const spd = this._boss.active ? 275 : 215;
                this._firewallBullets.push({ x: sx, y: sy, vx: (dx / len) * spd, vy: (dy / len) * spd, radius: 13, life: 0 });
            }
        }

        for (let i = this._firewallBullets.length - 1; i >= 0; i--) {
            const fb = this._firewallBullets[i];
            fb.life += dt;
            fb.x += fb.vx * dt;
            fb.y += fb.vy * dt;
            if (fb.life > 4.5 || fb.x < -40 || fb.x > this._w + 40 || fb.y < -40 || fb.y > this._h + 40) {
                this._firewallBullets.splice(i, 1);
                continue;
            }
            const d2 = (fb.x - this._cursorX) ** 2 + (fb.y - this._cursorY) ** 2;
            if (this._blinkShieldTimer > 0 && d2 <= 130 * 130) {
                this._firewallBullets.splice(i, 1);
                this._absorbFirewallBullet(fb.x, fb.y);
            } else if (d2 <= 30 * 30) {
                this._firewallBullets.splice(i, 1);
                this._timeRemaining = Math.max(0.5, this._timeRemaining - 1.3);
                this._combo = Math.floor(this._combo * 0.5);
                this._audio.playDamageTaken();
                this._shake.addTrauma(0.38);
                this._pendingFlash = '#F43F5E';
                this._floatTexts.spawn('⚠ 防火墙击中 -1.3s（右键闪现吸收!）', this._cursorX, this._cursorY - 34, '#F43F5E', 19, true, '#0B1019');
            }
        }
    }

    private _updateDomainAndPylon(dt: number): void {
        if (this._domainTimer > 0) {
            this._domainTimer = Math.max(0, this._domainTimer - dt);
            this._domainTick -= dt;
            if (this._domainTick <= 0) {
                this._domainTick = 0.24;
                const { dmg } = this._rollDamage(1.8);
                const alive = this._nodes.filter((n) => n.active);
                const shots = Math.min(6, alive.length);
                for (let k = 0; k < shots; k++) {
                    const target = alive[Math.floor(Math.random() * alive.length)];
                    if (target && target.active) {
                        this._pushArc(this._domainX, this._domainY, target.x, target.y, '#FDE047', 3.6, true);
                        this._damageNode(target, dmg, true, target.x - this._domainX, target.y - this._domainY);
                    }
                }
                this._damageCarriersInRadius(this._domainX, this._domainY, 360, dmg * this._eliteDmgMult);
                if (this._boss.active && !this._bossDefeated) {
                    this._damageBossNova(380, 1.5);
                }
            }
        }

        // Interactive Allied Tesla Amplifier Pylon (特斯拉共振塔): energize for 9s of auto chain lightning!
        if (this._pylon.active) {
            if (!this._pylon.armed) {
                const d2 = (this._cursorX - this._pylon.x) ** 2 + (this._cursorY - this._pylon.y) ** 2;
                if (d2 <= (this._effectiveFieldRadius() + 24) ** 2) {
                    this._pylon.armed = true;
                    this._pylon.life = 9.0;
                    this._pylon.fireTimer = 0.05;
                    this._specialsBroken += 1;
                    this._audio.playMechanismTrigger();
                    this._spawnPulseRing(this._pylon.x, this._pylon.y, 140, '#38F8FF', true);
                    this._floatTexts.spawn('⚡ 特斯拉共振塔激活 (9s)!', this._pylon.x, this._pylon.y - 34, '#38F8FF', 22, true, '#0B1019');
                }
            } else {
                this._pylon.life -= dt;
                this._pylon.fireTimer -= dt;
                if (this._pylon.fireTimer <= 0) {
                    this._pylon.fireTimer = 0.28;
                    const alive = this._nodes.filter((n) => n.active);
                    if (alive.length > 0) {
                        const { dmg } = this._rollDamage(1.85);
                        for (let k = 0; k < Math.min(3, alive.length); k++) {
                            const t = alive[Math.floor(Math.random() * alive.length)];
                            if (t && t.active) {
                                this._pushArc(this._pylon.x, this._pylon.y, t.x, t.y, '#38F8FF', 3.0, true);
                                this._damageNode(t, dmg, true, t.x - this._pylon.x, t.y - this._pylon.y);
                            }
                        }
                    } else if (this._boss.active && !this._bossDefeated) {
                        this._pushArc(this._pylon.x, this._pylon.y, this._boss.x, this._boss.y, '#FDE047', 3.2, true);
                        this._damageBossNova(320, 1.3);
                    }
                }
                if (this._pylon.life <= 0) {
                    this._pylon.active = false;
                    this._pylon.armed = false;
                    this._pylon.spawnTimer = 9.0;
                }
            }
        } else if (!this._boss.active) {
            this._pylon.spawnTimer -= dt;
            if (this._pylon.spawnTimer <= 0) {
                this._pylon.active = true;
                this._pylon.armed = false;
                this._pylon.x = this._w * (0.22 + Math.random() * 0.56);
                this._pylon.y = this._h * (0.26 + Math.random() * 0.46);
            }
        }
    }

    private _updateAmpZoneAndCarriers(dt: number): void {
        if (this._ampZone.active) {
            this._ampZone.life += dt;
            const d2 = (this._cursorX - this._ampZone.x) ** 2 + (this._cursorY - this._ampZone.y) ** 2;
            this._inAmpZone = d2 <= (this._ampZone.radius + 22) ** 2;
            if (this._ampZone.life >= this._ampZone.maxLife) {
                this._ampZone.active = false;
                this._inAmpZone = false;
                this._ampSpawnTimer = 5.4;
            }
        } else {
            this._inAmpZone = false;
            this._ampSpawnTimer -= dt;
            if (this._ampSpawnTimer <= 0 && !this._boss.active) {
                this._ampZone.active = true;
                this._ampZone.life = 0;
                this._ampZone.maxLife = 7.5;
                this._ampZone.radius = 78;
                this._ampZone.x = this._w * (0.24 + Math.random() * 0.52);
                this._ampZone.y = this._h * (0.28 + Math.random() * 0.44);
            }
        }

        this._carrierSpawnTimer -= dt;
        if (this._carrierSpawnTimer <= 0 && !this._boss.active && this._carriers.length < 2) {
            this._carrierSpawnTimer = 5.8;
            const fromLeft = Math.random() < 0.5;
            const hp = Math.round(92 * this._zone.hpMult * Math.max(1, this._stats.prestigeMultiplier * 0.8));
            this._carriers.push({
                x: fromLeft ? 48 : this._w - 48,
                y: this._h * (0.24 + Math.random() * 0.5),
                vx: (fromLeft ? 1 : -1) * (115 + Math.random() * 65),
                vy: (Math.random() - 0.5) * 80,
                hp,
                maxHp: hp,
                radius: 19,
                rot: 0,
                flashTimer: 0,
                rewardPrimary: 28 * this._zone.rewardMult,
                rewardSecondary: 16 * this._zone.rewardMult,
            });
        }

        for (let i = this._carriers.length - 1; i >= 0; i--) {
            const c = this._carriers[i];
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.rot += dt * 4.2;
            if (c.flashTimer > 0) c.flashTimer -= dt;
            if (c.x < 36 || c.x > this._w - 36) c.vx *= -1;
            if (c.y < 90 || c.y > this._h - 60) c.vy *= -1;
        }
    }

    private _damageCarriersInRadius(px: number, py: number, reach: number, dmg: number): void {
        for (let i = this._carriers.length - 1; i >= 0; i--) {
            const c = this._carriers[i];
            const dx = c.x - px;
            const dy = c.y - py;
            if (dx * dx + dy * dy <= (reach + c.radius) ** 2) {
                c.hp -= dmg;
                c.flashTimer = 0.08;
                this._pushArc(px, py, c.x, c.y, '#FDE047', 2.8, false);
                this._audio.playHit(this._combo, true);
                if (c.hp <= 0) {
                    const cx = c.x;
                    const cy = c.y;
                    this._carriers.splice(i, 1);
                    this._targetsBroken += 1;
                    this._specialsBroken += 1;
                    this._combo += 5;
                    this._comboDecay = this._comboMaxDecay;
                    if (this._combo > this._peakCombo) this._peakCombo = this._combo;
                    this._audio.playShatter(this._combo, true);
                    this._shake.addTrauma(0.35);
                    this._spawnPulseRing(cx, cy, 125, '#FDE047', true);
                    this._floatTexts.spawn('✦ 拦截数据包 +5连击!', cx, cy - 20, '#FDE047', 22, true, '#0B1019');
                    for (let k = 0; k < 5; k++) this._spawnPickup(cx, cy, 'primary', (c.rewardPrimary * this._stats.dropMultiplier) / 5);
                    for (let k = 0; k < 3; k++) this._spawnPickup(cx, cy, 'secondary', (c.rewardSecondary * this._stats.dropMultiplier) / 3);
                    this._spawnPickup(cx, cy, 'rare', 1);
                }
            }
        }
    }

    private _triggerInRunEvent(slot: number): void {
        const isStarTide = slot === 0 ? Math.random() < 0.55 : Math.random() < 0.45;
        if (isStarTide) {
            const count = this._stats.flags.has('rich_events') ? 10 : 7;
            const cx = this._w * 0.5;
            const cy = this._h * 0.5;
            const ringR = Math.min(this._w, this._h) * 0.29;
            for (let i = 0; i < count; i++) {
                const a = (Math.PI * 2 * i) / count + Math.random() * 0.2;
                const n = this._nodePool.acquire();
                n.kind = i % 3 === 0 ? 'hex_hub' : 'yellow_star';
                n.clusterId = 99;
                n.hp = Math.round((20 + this._waveIndex * 10) * Math.max(1, this._stats.prestigeMultiplier * 0.7));
                n.maxHp = n.hp;
                n.radius = n.kind === 'hex_hub' ? 20 : 15;
                n.primaryValue = 12;
                n.secondaryValue = 7;
                n.rareChance = 0.42;
                n.x = cx + Math.cos(a) * ringR;
                n.y = cy + Math.sin(a) * ringR;
                n.spawnDelay = i * 0.03;
                n.spawnAge = -n.spawnDelay;
                this._nodes.push(n);
            }
            this._audio.playWaveClear();
            this._pendingFlash = '#FDE047';
            this._pendingBanner = '★ 奇遇 · 金色星核潮！';
            this._spawnPulseRing(cx, cy, ringR + 40, '#FDE047', true);
        } else {
            this._surgeTimer = 5.0;
            this._audio.playOverdrive();
            this._pendingFlash = '#38F8FF';
            this._pendingBanner = '⚡ 奇遇 · 高压超载窗 (连锁+4 · 暴击+35%)';
            this._spawnPulseRing(this._cursorX, this._cursorY, 190, '#38F8FF', true);
        }
    }

    private _rollDamage(mult = 1): { dmg: number; isCrit: boolean } {
        const od = this._overdriveTimer > 0 ? 1.85 : 1;
        const sg = (this._surgeTimer > 0 ? 1.38 : 1) * (this._inAmpZone ? 1.45 : 1);
        const fc = this._focusActive ? 1.2 : 1;
        const isCrit =
            Math.random() <
            this._stats.critChance +
                (this._overdriveTimer > 0 ? 0.35 : 0) +
                (this._surgeTimer > 0 ? 0.35 : 0) +
                (this._inAmpZone ? 0.3 : 0);
        const comboBonus = 1 + Math.min(1.9, this._combo * 0.018);
        const dmg = this._stats.damage * mult * od * sg * fc * comboBonus * (isCrit ? this._stats.critMultiplier : 1);
        return { dmg, isCrit };
    }

    private _pushArc(
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        color: string,
        width: number,
        hasBranch = false
    ): void {
        if (this._arcs.length > 105) this._arcs.shift();
        const arc = new LightningArcVisual();
        arc.x1 = x1;
        arc.y1 = y1;
        arc.x2 = x2;
        arc.y2 = y2;
        arc.color = color;
        arc.width = width;
        arc.life = 0;
        arc.maxLife = 0.145;
        arc.jitterSeed = Math.random() * 100;
        arc.hasBranch = hasBranch;
        this._arcs.push(arc);
    }

    private _damageBossNova(reach: number, mult: number): void {
        const pierce = this._stats.flags.has('tether_pierce') ? 1.45 : 1;
        for (const rel of this._boss.relays) {
            if (!rel.alive) continue;
            const dx = rel.x - this._cursorX;
            const dy = rel.y - this._cursorY;
            if (dx * dx + dy * dy <= (reach + 36) ** 2) {
                const { dmg } = this._rollDamage(mult * pierce);
                this._hitBossRelay(rel, dmg, true, dx, dy);
            }
        }
        const mdx = this._boss.x - this._cursorX;
        const mdy = this._boss.y - this._cursorY;
        if (mdx * mdx + mdy * mdy <= (reach + this._boss.coreRadius) ** 2) {
            const aliveRelays = this._boss.relays.filter((r) => r.alive).length;
            const mitigation = aliveRelays > 0 ? 0.2 : 1.0;
            const { dmg } = this._rollDamage(mult * pierce * mitigation);
            this._hitBossMother(dmg, true, mdx, mdy);
        }
    }

    private _hitBossRelay(rel: MatrixBossState['relays'][number], dmg: number, isCrit: boolean, dx: number, dy: number): void {
        rel.hp -= dmg;
        rel.flashTimer = 0.095;
        const len = Math.max(1, Math.hypot(dx, dy));
        rel.recoilX += (dx / len) * 6;
        rel.recoilY += (dy / len) * 6;
        this._pushArc(this._cursorX, this._cursorY, rel.x, rel.y, isCrit ? '#FDE047' : '#38F8FF', 3.4, true);
        this._spawnSpark(rel.x, rel.y, (dx / len) * 160, (dy / len) * 160, '#F43F5E', 5);
        this._audio.playHit(this._combo, isCrit);
        if (rel.hp <= 0) {
            rel.alive = false;
            this._targetsBroken += 1;
            this._combo += 5;
            this._comboDecay = this._comboMaxDecay;
            this._shake.addTrauma(0.46);
            this._time.triggerHitStop(0.05, 0.14);
            this._pendingFlash = '#F43F5E';
            this._audio.playShatter(this._combo, true);
            this._spawnPulseRing(rel.x, rel.y, 145, '#F43F5E', true);
            this._floatTexts.spawn('供能切断！', rel.x, rel.y - 22, '#38F8FF', 23, true);
            for (let k = 0; k < 12; k++) {
                const a = Math.random() * Math.PI * 2;
                this._spawnSpark(rel.x, rel.y, Math.cos(a) * 220, Math.sin(a) * 220, '#F43F5E', 6);
            }
            for (let k = 0; k < 6; k++) {
                this._spawnPickup(rel.x, rel.y, 'secondary', 6 * this._stats.dropMultiplier);
            }
            if (this._boss.relays.every((r) => !r.alive)) {
                this._bossVulnTimer = 4.0;
                this._pendingBanner = '✦ 供能全断 · 4秒母体过载 ×2.5 暴击！';
                this._pendingFlash = '#FDE047';
                this._spawnPulseRing(this._boss.x, this._boss.y, 230, '#FDE047', true);
            }
        }
    }

    private _hitBossMother(dmg: number, isCrit: boolean, dx: number, dy: number): void {
        const aliveRelays = this._boss.relays.filter((r) => r.alive).length;
        this._boss.hp -= dmg;
        this._boss.flashTimer = 0.085;
        const len = Math.max(1, Math.hypot(dx, dy));
        this._boss.recoilX += (dx / len) * 5;
        this._boss.recoilY += (dy / len) * 5;
        this._combo += 1;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;
        this._pushArc(
            this._cursorX,
            this._cursorY,
            this._boss.x,
            this._boss.y,
            aliveRelays > 0 ? '#94A3B8' : '#FDE047',
            3.6,
            true
        );
        this._audio.playHit(this._combo, isCrit);
        if (Math.random() < 0.45) {
            this._floatTexts.spawn(
                aliveRelays > 0 ? `护盾 -${Math.round(dmg)}` : `-${Math.round(dmg)}`,
                this._boss.x + (Math.random() - 0.5) * 44,
                this._boss.y - 30,
                aliveRelays > 0 ? '#94A3B8' : '#FDE047',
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
            this._pendingFlash = '#FDE047';
            this._spawnPulseRing(this._boss.x, this._boss.y, 310, '#FDE047', true);
        }
    }

    private _fireChainLightning(): void {
        const fieldR = this._effectiveFieldRadius();
        const fieldR2 = fieldR * fieldR;
        const beams = Math.min(8, Math.max(1, Math.round(this._stats.autoCount + (this._overdriveTimer > 0 ? 3 : 0))));
        const maxChain = Math.min(
            18,
            Math.max(
                1,
                Math.round(
                    this._stats.chainCount +
                        (this._overdriveTimer > 0 ? 5 : 0) +
                        (this._surgeTimer > 0 ? 4 : 0) +
                        (this._inAmpZone ? 4 : 0) +
                        (this._focusActive ? 2 : 0)
                )
            )
        );
        const { dmg: cDmg } = this._rollDamage(1.1 * this._eliteDmgMult);
        this._damageCarriersInRadius(this._cursorX, this._cursorY, fieldR + 28, cDmg);

        if (this._boss.active && !this._bossDefeated) {
            const pierce = this._stats.flags.has('tether_pierce') ? 1.45 : 1;
            let hitBossTarget = false;
            for (const rel of this._boss.relays) {
                if (!rel.alive) continue;
                const dx = rel.x - this._cursorX;
                const dy = rel.y - this._cursorY;
                if (dx * dx + dy * dy <= (fieldR + 40) ** 2) {
                    const { dmg, isCrit } = this._rollDamage(pierce * 1.12);
                    this._hitBossRelay(rel, dmg, isCrit, dx, dy);
                    hitBossTarget = true;
                }
            }
            const mdx = this._boss.x - this._cursorX;
            const mdy = this._boss.y - this._cursorY;
            if (mdx * mdx + mdy * mdy <= (fieldR + this._boss.coreRadius + 24) ** 2) {
                const aliveRelays = this._boss.relays.filter((r) => r.alive).length;
                const vulnMult = this._bossVulnTimer > 0 ? 2.5 : 1.0;
                const mitigation = aliveRelays > 0 ? 0.18 : vulnMult;
                const { dmg, isCrit } = this._rollDamage(pierce * mitigation);
                this._hitBossMother(dmg, isCrit, mdx, mdy);
                hitBossTarget = true;
            }
            if (hitBossTarget) return;
        }

        const inRange: { node: NeonNodeEntity; d2: number }[] = [];
        for (let i = 0; i < this._nodes.length; i++) {
            const n = this._nodes[i];
            const dx = n.x - this._cursorX;
            const dy = n.y - this._cursorY;
            const d2 = dx * dx + dy * dy;
            if (d2 <= fieldR2) inRange.push({ node: n, d2 });
        }
        if (inRange.length === 0) return;
        inRange.sort((a, b) => a.d2 - b.d2);

        const jumpR = 172 + this._stats.auraRadius * 0.42;
        const jumpR2 = jumpR * jumpR;

        for (let b = 0; b < Math.min(beams, inRange.length); b++) {
            let current = inRange[b].node;
            let fromX = this._cursorX;
            let fromY = this._cursorY;
            const visited = new Set<NeonNodeEntity>();

            for (let hop = 0; hop < maxChain; hop++) {
                if (!current.active) break;
                visited.add(current);

                const hopDecay = Math.max(0.48, 1 - hop * 0.045);
                const { dmg, isCrit } = this._rollDamage(hopDecay);
                const arcCol = isCrit || this._overdriveTimer > 0 ? '#FDE047' : '#38F8FF';
                this._pushArc(fromX, fromY, current.x, current.y, arcCol, hop === 0 ? 3.2 : 2.1, hop === 0 || isCrit);
                this._damageNode(current, dmg, isCrit, current.x - fromX, current.y - fromY);

                fromX = current.x;
                fromY = current.y;

                let nextNode: NeonNodeEntity | null = null;
                let bestD2 = jumpR2;
                for (let k = 0; k < this._nodes.length; k++) {
                    const cand = this._nodes[k];
                    if (!cand.active || visited.has(cand)) continue;
                    const dx = cand.x - fromX;
                    const dy = cand.y - fromY;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < bestD2) {
                        bestD2 = d2;
                        nextNode = cand;
                    }
                }
                if (!nextNode) break;
                current = nextNode;
            }
        }
    }

    private _triggerGravityCollapse(): void {
        const pullR = this._effectiveFieldRadius() * 2.2;
        this._spawnPulseRing(this._cursorX, this._cursorY, pullR * 0.65, '#38F8FF', true);
        this._audio.playBurst();
        for (let i = 0; i < this._nodes.length; i++) {
            const n = this._nodes[i];
            const dx = this._cursorX - n.x;
            const dy = this._cursorY - n.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 34 && dist <= pullR) {
                const factor = 0.25 + this._stats.specialPower * 0.05;
                this._pushArc(n.x, n.y, this._cursorX, this._cursorY, 'rgba(56,248,255,0.55)', 1.2, false);
                n.x += dx * Math.min(0.5, factor);
                n.y += dy * Math.min(0.5, factor);
            }
        }
    }

    private _triggerScanPulse(): void {
        const pulseR = this._effectiveFieldRadius() + 98 + this._stats.aoeRadius;
        this._spawnPulseRing(this._cursorX, this._cursorY, pulseR, '#38F8FF', true);
        const { dmg, isCrit } = this._rollDamage(1.15);
        for (let i = this._nodes.length - 1; i >= 0; i--) {
            const n = this._nodes[i];
            const dx = n.x - this._cursorX;
            const dy = n.y - this._cursorY;
            if (dx * dx + dy * dy <= pulseR * pulseR) {
                this._damageNode(n, dmg, isCrit, dx, dy);
            }
        }
    }

    private _damageNode(node: NeonNodeEntity, dmg: number, isCrit: boolean, dirX = 0, dirY = 0): void {
        if (!node.active) return;
        node.hp -= dmg;
        node.flashTimer = 0.085;

        const len = Math.max(1, Math.hypot(dirX, dirY));
        const push = isCrit ? 6.5 : 3.6;
        node.recoilX += (dirX / len) * push;
        node.recoilY += (dirY / len) * push;

        for (let s = 0; s < (isCrit ? 3 : 1); s++) {
            const a = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 1.5;
            this._spawnSpark(node.x, node.y, Math.cos(a) * 160, Math.sin(a) * 160, isCrit ? '#FDE047' : '#38F8FF', 3.5);
        }

        this._audio.playHit(this._combo, isCrit);
        if (isCrit || Math.random() < 0.34) {
            this._floatTexts.spawn(
                isCrit ? `CRIT ${Math.round(dmg)}` : `+${Math.max(1, Math.round(dmg))}`,
                node.x,
                node.y - 12,
                isCrit ? '#FDE047' : '#38F8FF',
                isCrit ? 21 : 15,
                isCrit
            );
        }

        if (node.hp <= 0) {
            this._shatterNode(node, isCrit);
        }
    }

    private _shatterNode(node: NeonNodeEntity, isCrit: boolean): void {
        const idx = this._nodes.indexOf(node);
        if (idx < 0) return;

        const nx = node.x;
        const ny = node.y;
        const kind = node.kind;
        const pVal = node.primaryValue * this._stats.dropMultiplier;
        const sVal = node.secondaryValue * this._stats.dropMultiplier;
        const rareChance = node.rareChance + (this._stats.flags.has('star_fission') ? 0.08 : 0);
        const col = NODE_COLORS[kind];

        this._nodes.splice(idx, 1);
        this._nodePool.release(node);

        this._targetsBroken += 1;
        this._combo += 1;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;

        if (this._stats.comboExtendSec > 0 && this._combo % 4 === 0) {
            this._timeRemaining = Math.min(this._timeMax, this._timeRemaining + this._stats.comboExtendSec);
        }

        const isEmp = kind === 'emp_capacitor';
        const isChrono = kind === 'chrono_node';
        const highVal = kind === 'hex_hub' || kind === 'yellow_star' || isEmp || isChrono;
        if (kind === 'hex_hub' || isEmp || isChrono) this._specialsBroken += 1;

        this._audio.playShatter(this._combo, highVal);
        this._shake.addTrauma(isEmp ? 0.4 : highVal ? 0.28 : isCrit ? 0.13 : 0.07);
        if (kind === 'hex_hub') {
            this._time.triggerHitStop(0.03, 0.18);
            this._spawnPulseRing(nx, ny, 78, '#38F8FF', true);
        } else if (isEmp) {
            // EMP Capacitor: 8-way radial electric nova jumping to up to 10 nearby nodes!
            this._time.triggerHitStop(0.03, 0.18);
            const empR = 175 + this._stats.aoeRadius * 0.7;
            this._spawnPulseRing(nx, ny, empR, '#F97316', true);
            this._floatTexts.spawn('⚡ EMP 电容新星!', nx, ny - 22, '#F97316', 22, true, '#0B1019');
            const empDmg = this._stats.damage * 2.15;
            let zapped = 0;
            for (let j = this._nodes.length - 1; j >= 0 && zapped < 10; j--) {
                const nb = this._nodes[j];
                if (!nb.active) continue;
                const dx = nb.x - nx;
                const dy = nb.y - ny;
                if (dx * dx + dy * dy <= empR * empR) {
                    zapped++;
                    this._pushArc(nx, ny, nb.x, nb.y, '#FDE047', 2.8, false);
                    this._damageNode(nb, empDmg, true, dx, dy);
                }
            }
        } else if (isChrono) {
            this._timeRemaining = Math.min(this._timeMax + 5, this._timeRemaining + 2.5);
            this._skillCd[0] = Math.max(0, this._skillCd[0] - 2.5);
            this._skillCd[1] = Math.max(0, this._skillCd[1] - 2.5);
            this._spawnPulseRing(nx, ny, 96, '#2DD4BF', true);
            this._floatTexts.spawn('⏱ 时钟同步 +2.5s & 减CD', nx, ny - 22, '#2DD4BF', 20, true, '#0B1019');
        } else {
            this._spawnPulseRing(nx, ny, 34, col, false);
        }

        if (this._killExplosion && !isEmp) {
            const exR = 70 + this._stats.aoeRadius * 0.5;
            this._spawnPulseRing(nx, ny, exR, '#FDE047', false);
            const exDmg = this._stats.damage * 0.9;
            for (let j = this._nodes.length - 1; j >= 0; j--) {
                const nb = this._nodes[j];
                if (!nb.active) continue;
                const dx = nb.x - nx;
                const dy = nb.y - ny;
                if (dx * dx + dy * dy <= exR * exR) this._damageNode(nb, exDmg, false, dx, dy);
            }
        }

        for (let i = 0; i < (highVal ? 14 : 8); i++) {
            const deb = this._debrisPool.acquire();
            const a = Math.random() * Math.PI * 2;
            const spd = 100 + Math.random() * 235;
            deb.x = nx;
            deb.y = ny;
            deb.vx = Math.cos(a) * spd;
            deb.vy = Math.sin(a) * spd;
            deb.size = 6 + Math.random() * 6.5;
            deb.color = i % 4 === 0 ? '#38F8FF' : col;
            deb.rotation = Math.random() * Math.PI * 2;
            deb.spin = (Math.random() - 0.5) * 14;
            deb.maxLife = 0.38 + Math.random() * 0.28;
            this._debris.push(deb);
        }

        this._spawnPickup(nx, ny, 'primary', pVal);
        if (sVal > 0) this._spawnPickup(nx, ny, 'secondary', sVal);
        if (Math.random() < rareChance) {
            this._spawnPickup(nx, ny, 'rare', 1);
            this._spawnPulseRing(nx, ny, 62, '#FDE047', true);
            this._floatTexts.spawn('★ 星核裂变', nx, ny - 18, '#FDE047', 20, true);
        }

        if (this._stats.flags.has('arc_overload')) {
            const blastR = 76 + this._stats.aoeRadius * 0.72;
            this._spawnPulseRing(nx, ny, blastR, '#FDE047', true);
            const blastDmg = this._stats.damage * 1.15;
            for (let j = this._nodes.length - 1; j >= 0; j--) {
                const nb = this._nodes[j];
                if (!nb.active) continue;
                const dx = nb.x - nx;
                const dy = nb.y - ny;
                if (dx * dx + dy * dy <= blastR * blastR) {
                    this._damageNode(nb, blastDmg, false, dx, dy);
                }
            }
        }
    }

    private _spawnSpark(x: number, y: number, vx: number, vy: number, color: string, size: number): void {
        const d = this._debrisPool.acquire();
        d.x = x;
        d.y = y;
        d.vx = vx;
        d.vy = vy;
        d.color = color;
        d.size = size;
        d.isSpark = true;
        d.maxLife = 0.18;
        this._debris.push(d);
    }

    private _spawnPickup(x: number, y: number, kind: 'primary' | 'secondary' | 'rare', value: number): void {
        const p = this._pickupPool.acquire();
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 115;
        p.x = x;
        p.y = y;
        p.prevX = x;
        p.prevY = y;
        p.vx = Math.cos(a) * spd;
        p.vy = Math.sin(a) * spd;
        p.kind = kind;
        p.value = value;
        this._pickups.push(p);
    }

    private _spawnPulseRing(x: number, y: number, maxR: number, color: string, filledBurst: boolean): void {
        const r = this._ringPool.acquire();
        r.x = x;
        r.y = y;
        r.maxRadius = maxR;
        r.color = color;
        r.filledBurst = filledBurst;
        this._rings.push(r);
    }

    private _updateFxAndPickups(dt: number): void {
        for (let i = this._arcs.length - 1; i >= 0; i--) {
            this._arcs[i].life += dt;
            if (this._arcs[i].life >= this._arcs[i].maxLife) {
                this._arcs.splice(i, 1);
            }
        }

        for (let i = this._debris.length - 1; i >= 0; i--) {
            const d = this._debris[i];
            d.life += dt;
            if (d.life >= d.maxLife) {
                this._debris.splice(i, 1);
                this._debrisPool.release(d);
                continue;
            }
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.vx *= Math.pow(0.08, dt);
            d.vy *= Math.pow(0.08, dt);
            d.rotation += d.spin * dt;
        }

        for (let i = this._rings.length - 1; i >= 0; i--) {
            const r = this._rings[i];
            r.life += dt;
            if (r.life >= r.maxLife) {
                this._rings.splice(i, 1);
                this._ringPool.release(r);
            }
        }

        const magR = this._stats.flags.has('full_siphon')
            ? Math.max(this._w, this._h)
            : this._stats.magnetRadius * (this._focusActive ? 1.25 : 1);
        const magR2 = magR * magR;

        for (let i = this._pickups.length - 1; i >= 0; i--) {
            const p = this._pickups[i];
            p.age += dt;
            p.prevX = p.x;
            p.prevY = p.y;
            const dx = this._cursorX - p.x;
            const dy = this._cursorY - p.y;
            const d2 = dx * dx + dy * dy;

            if (d2 <= magR2 || p.age > 0.65) p.magnetized = true;
            if (p.magnetized) {
                const dist = Math.max(1, Math.sqrt(d2));
                const spd = 760 + p.age * 440;
                p.vx += ((dx / dist) * spd - p.vx) * Math.min(1, dt * 15);
                p.vy += ((dy / dist) * spd - p.vy) * Math.min(1, dt * 15);
            } else {
                p.vx *= Math.pow(0.14, dt);
                p.vy *= Math.pow(0.14, dt);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;

            if (d2 <= 32 * 32) {
                if (p.kind === 'primary') this._earnedPrimary += p.value;
                else if (p.kind === 'secondary') this._earnedSecondary += p.value;
                else this._earnedRare += p.value;
                this._pickupStreak += 1;
                if (this._pickupStreak % 3 === 0) this._audio.playPickup(this._pickupStreak);
                this._pickups.splice(i, 1);
                this._pickupPool.release(p);
            }
        }
    }

    private _drawPolygon(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        sides: number,
        rot: number,
        fill: string | null,
        stroke: string | null,
        lineW: number
    ): void {
        const pts: number[] = [];
        for (let i = 0; i < sides; i++) {
            const a = rot + (Math.PI * 2 * i) / sides;
            pts.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, lineW);
    }

    private _drawStar(g: Laya.Graphics, cx: number, cy: number, r: number, fill: string, stroke: string): void {
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? r : r * 0.46;
            const a = (Math.PI / 5) * i - Math.PI / 2;
            pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, 1.4);
    }

    private _render(): void {
        this._shaderTime += 0.0167;
        const odRatio = this._overdriveTimer > 0 ? 1 : 0;
        const resRatio = this._surgeTimer > 0 || this._inAmpZone ? 1 : 0;
        const hasSprites = this._textures.has('node_red');

        // 0. Update Real-Time GLSL 2D Shaders
        if (this._bgMat) {
            this._bgMat.setFloat('u_time', this._shaderTime);
            this._bgMat.setVector4('u_params', new Laya.Vector4(2, odRatio, this._focusCharge, this._boss.active ? 0.85 : 0));
            this._bgMat.setVector4('u_cursor', new Laya.Vector4(this._cursorX / Math.max(1, this._w), this._cursorY / Math.max(1, this._h), 0.22, 0.78));
            this._bgMat.setVector4('u_zoneTint', GameShaders2D.hexToVec4(this._zone.bgColor, this._zone.index > 0 ? 0.28 : 0.05));
            this._bgMat.setVector4('u_accentCol', GameShaders2D.hexToVec4(this._zone.accentTint, 1));
        }
        if (this._bloomMat) {
            this._bloomMat.setFloat('u_time', this._shaderTime);
            this._bloomMat.setVector4('u_params', new Laya.Vector4(1.42 + odRatio * 0.38, 8.0, 0, 0));
        }

        const zg = this._zoneShaderLayer.graphics;
        zg.clear();
        if (this._zoneMat && this._whiteTex) {
            this._zoneMat.setFloat('u_time', this._shaderTime);
            this._zoneMat.setVector4('u_params', new Laya.Vector4(2, 6, this._inAmpZone ? 3.0 : 1.8, this._inAmpZone ? 0.28 : 0.14));
            this._zoneMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#38F8FF', this._inAmpZone ? 0.94 : 0.74));
            this._zoneMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#FDE047', 1.0));
            if (this._ampZone.active) {
                const rr = this._ampZone.radius * 1.18;
                zg.drawTexture(this._whiteTex, this._ampZone.x - rr, this._ampZone.y - rr, rr * 2, rr * 2);
            }
            if (this._boss.active && !this._bossDefeated && this._boss.relays.some((rel) => rel.alive)) {
                const sr = (this._boss.coreRadius + 24) * 1.25;
                zg.drawTexture(this._whiteTex, this._boss.x - sr, this._boss.y - sr, sr * 2, sr * 2);
            }
        }

        const dg = this._domainShaderLayer.graphics;
        dg.clear();
        if (this._domainTimer > 0) {
            const domR = Math.min(this._w, this._h) * 0.44;
            const intensity = Math.min(1, this._domainTimer / 0.6);
            if (this._domainMat && this._whiteTex) {
                this._domainMat.setFloat('u_time', this._shaderTime);
                this._domainMat.setVector4('u_params', new Laya.Vector4(2, intensity, 18, this._domainTimer / 5.0));
                this._domainMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#38F8FF', 0.85));
                this._domainMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#FDE047', 1.0));
                dg.drawTexture(this._whiteTex, this._domainX - domR, this._domainY - domR, domR * 2, domR * 2);
            }
            this._textures.drawSprite(dg, 'vfx_domain', this._domainX, this._domainY, domR * 1.6, domR * 1.6, this._shaderTime * 1.1, intensity * 0.62);
        }

        const auraG = this._auraShaderLayer.graphics;
        auraG.clear();
        const fieldR = this._effectiveFieldRadius();
        if (this._auraMat && this._whiteTex) {
            this._auraMat.setFloat('u_time', this._shaderTime);
            this._auraMat.setVector4('u_params', new Laya.Vector4(2, this._focusCharge, odRatio, resRatio));
            this._auraMat.setVector4('u_primaryCol', GameShaders2D.hexToVec4('#38F8FF', 0.9));
            this._auraMat.setVector4('u_hotCol', GameShaders2D.hexToVec4('#FDE047', 1.0));
            const quadR = fieldR * 1.26;
            auraG.drawTexture(this._whiteTex, this._cursorX - quadR, this._cursorY - quadR, quadR * 2, quadR * 2);
        }

        // 1. Subtle Network Topology Edges
        const net = this._networkLayer.graphics;
        net.clear();
        for (let i = 0; i < this._nodes.length; i++) {
            const a = this._nodes[i];
            if (a.spawnAge < 0) continue;
            for (let j = i + 1; j < this._nodes.length; j++) {
                const b = this._nodes[j];
                if (b.spawnAge < 0 || a.clusterId !== b.clusterId) continue;
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                if (dx * dx + dy * dy <= 140 * 140) {
                    net.drawLine(a.x, a.y, b.x, b.y, 'rgba(56, 248, 255, 0.15)', 1);
                }
            }
        }

        // 2. Textured Neon Nodes & Overload Matrix Boss
        const ng = this._nodeLayer.graphics;
        ng.clear();

        if (this._ampZone.active && !this._zoneMat) {
            const p = 1 + Math.sin(this._animTime * 6) * 0.06;
            this._drawPolygon(ng, this._ampZone.x, this._ampZone.y, this._ampZone.radius * p, 6, this._animTime * 0.4, this._inAmpZone ? 'rgba(56,248,255,0.2)' : 'rgba(56,248,255,0.08)', '#38F8FF', this._inAmpZone ? 3.2 : 1.8);
        }
        for (let i = 0; i < this._nodes.length; i++) {
            const n = this._nodes[i];
            if (n.spawnAge < 0) continue;
            const popT = Math.min(1, n.spawnAge / 0.22);
            const sc = popT < 0.7 ? (popT / 0.7) * 1.15 : 1.15 - ((popT - 0.7) / 0.3) * 0.15;
            const cx = n.x + n.recoilX;
            const cy = n.y + n.recoilY;
            const col = n.flashTimer > 0 ? '#FFFFFF' : NODE_COLORS[n.kind];

            const texKey =
                n.kind === 'red_square'
                    ? 'node_red'
                    : n.kind === 'green_tri'
                    ? 'node_green'
                    : n.kind === 'yellow_star'
                    ? 'node_yellow'
                    : n.kind === 'emp_capacitor'
                    ? 'node_emp'
                    : n.kind === 'chrono_node'
                    ? 'node_chrono'
                    : 'node_hub';
            const spriteSz = (n.kind === 'hex_hub' ? 54 : 38) * sc;

            if (!hasSprites || !this._textures.drawSprite(ng, texKey, cx, cy, spriteSz, spriteSz, 0, 1, n.flashTimer > 0 ? '#FFFFFF' : null)) {
                if (n.kind === 'red_square') {
                    const sz = 22 * sc;
                    ng.drawRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz, col, '#FCA5A5', 1.4);
                } else if (n.kind === 'green_tri') {
                    this._drawPolygon(ng, cx, cy, 14 * sc, 3, -Math.PI / 2, col, '#A7F3D0', 1.4);
                } else if (n.kind === 'yellow_star') {
                    ng.drawCircle(cx, cy, 18 * sc, 'rgba(253, 224, 71, 0.12)');
                    this._drawStar(ng, cx, cy, 15 * sc, col, '#FEF9C3');
                } else if (n.kind === 'emp_capacitor') {
                    ng.drawCircle(cx, cy, 18 * sc, 'rgba(249,115,22,0.18)');
                    this._drawPolygon(ng, cx, cy, 15 * sc, 4, Math.PI / 4, col, '#FDE047', 2.2);
                } else if (n.kind === 'chrono_node') {
                    ng.drawCircle(cx, cy, 14 * sc, 'rgba(45,212,191,0.22)', col, 2.2);
                } else {
                    this._drawPolygon(ng, cx, cy, 20 * sc, 6, Math.PI / 6, 'rgba(56, 248, 255, 0.18)', col, 2.5);
                }
            }
        }

        // Interactive Allied Tesla Amplifier Pylon (特斯拉共振塔)
        if (this._pylon.active) {
            const pp = 1 + Math.sin(this._shaderTime * 7) * 0.06;
            if (!this._textures.drawSprite(ng, 'tesla_pylon', this._pylon.x, this._pylon.y, 68 * pp, 68 * pp, this._pylon.armed ? this._shaderTime * 2 : 0)) {
                ng.drawCircle(this._pylon.x, this._pylon.y, 22, this._pylon.armed ? '#38F8FF' : '#1E293B', '#FDE047', 2.2);
            }
            ng.drawCircle(this._pylon.x, this._pylon.y, 32, null, this._pylon.armed ? '#FDE047' : '#38F8FF', 1.8);
        }

        // Rogue Data Carriers (游走数据包)
        for (const c of this._carriers) {
            if (!this._textures.drawSprite(ng, 'carrier', c.x, c.y, c.radius * 3.1, c.radius * 3.1, c.rot, 1, c.flashTimer > 0 ? '#FFFFFF' : null)) {
                ng.drawCircle(c.x, c.y, c.radius + 7, 'rgba(253,224,71,0.18)');
                this._drawPolygon(ng, c.x, c.y, c.radius, 4, c.rot, c.flashTimer > 0 ? '#FFFFFF' : '#FDE047', '#38F8FF', 2.4);
            }
        }

        if (this._boss.active && !this._bossDefeated) {
            this._renderBoss(ng);
        }

        // 3. Multi-Layer Bloom Neon Chain Lightning + Plasma Rings + Debris + Shards
        const ag = this._arcLayer.graphics;
        ag.clear();

        for (let i = 0; i < this._rings.length; i++) {
            const r = this._rings[i];
            const t = r.life / r.maxLife;
            const rad = r.maxRadius * (0.14 + 0.86 * (1 - Math.pow(1 - t, 2)));
            if (!this._textures.drawSprite(ag, 'vfx_ring', r.x, r.y, rad * 2.15, rad * 2.15, t * 1.2, (1 - t) * 0.88, r.color)) {
                ag.drawCircle(r.x, r.y, rad, null, r.color, Math.max(1, (1 - t) * 4.4));
            }
        }

        // Live Painted Circuit Chain (click anywhere to DETONATE all linked nodes!)
        if (this._paintedChain.length >= 1) {
            const pts: number[] = [];
            for (const pn of this._paintedChain) {
                if (!pn.active) continue;
                pts.push(pn.x, pn.y);
                ag.drawCircle(pn.x, pn.y, pn.radius + 9, 'rgba(253,224,71,0.16)', '#FDE047', 2.4);
            }
            pts.push(this._cursorX, this._cursorY);
            if (pts.length >= 4) {
                ag.drawLines(0, 0, pts, 'rgba(56,248,255,0.4)', 7);
                ag.drawLines(0, 0, pts, '#FDE047', 2.6);
            }
        }

        // Incoming Magenta Firewall Pulses (Right-Click / Shift Phase-Blink to Absorb!)
        for (const fb of this._firewallBullets) {
            ag.drawLine(fb.x, fb.y, fb.x - fb.vx * 0.08, fb.y - fb.vy * 0.08, '#F43F5E', 5);
            ag.drawCircle(fb.x, fb.y, fb.radius + 9, 'rgba(244,63,94,0.34)', '#F472B6', 1.8);
            ag.drawCircle(fb.x, fb.y, fb.radius, '#F43F5E', '#FFFFFF', 2.4);
        }

        // Phase-Blink Absorption Shield Aura
        if (this._blinkShieldTimer > 0) {
            ag.drawCircle(this._cursorX, this._cursorY, 125, 'rgba(56,248,255,0.18)', '#FDE047', 4.0);
        }

        for (let i = 0; i < this._arcs.length; i++) {
            const arc = this._arcs[i];
            const fade = 1 - arc.life / arc.maxLife;
            const segs = 6;
            const dx = arc.x2 - arc.x1;
            const dy = arc.y2 - arc.y1;
            const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
            const nx = -dy / len;
            const ny = dx / len;
            const pts: number[] = [arc.x1, arc.y1];
            let midX = arc.x1 + dx * 0.5;
            let midY = arc.y1 + dy * 0.5;

            for (let s = 1; s < segs; s++) {
                const t = s / segs;
                const jitter = Math.sin(arc.jitterSeed + s * 7.7 + this._animTime * 48) * Math.min(20, len * 0.13);
                const px = arc.x1 + dx * t + nx * jitter;
                const py = arc.y1 + dy * t + ny * jitter;
                pts.push(px, py);
                if (s === 3) {
                    midX = px;
                    midY = py;
                }
            }
            pts.push(arc.x2, arc.y2);

            ag.drawLines(0, 0, pts, arc.color === '#FDE047' ? 'rgba(253,224,71,0.3)' : 'rgba(56,248,255,0.3)', (arc.width + 6) * fade);
            ag.drawLines(0, 0, pts, arc.color, Math.max(1, (arc.width + 1.8) * fade));
            ag.drawLines(0, 0, pts, '#FFFFFF', Math.max(0.8, arc.width * 0.55 * fade));

            if (arc.hasBranch && len > 45) {
                const bx = midX + nx * 24 * Math.sin(arc.jitterSeed) + dx * 0.14;
                const by = midY + ny * 24 * Math.sin(arc.jitterSeed) + dy * 0.14;
                ag.drawLine(midX, midY, bx, by, arc.color, 1.5 * fade);
            }
            if (!this._textures.drawSprite(ag, 'vfx_spark', arc.x2, arc.y2, 24 * fade, 24 * fade, arc.jitterSeed, fade, arc.color)) {
                ag.drawCircle(arc.x2, arc.y2, 5.5 * fade, '#FFFFFF', arc.color, 1.4);
            }
        }

        for (let i = 0; i < this._debris.length; i++) {
            const d = this._debris[i];
            const fade = 1 - d.life / d.maxLife;
            if (d.isSpark) {
                ag.drawLine(d.x, d.y, d.x - d.vx * 0.032, d.y - d.vy * 0.032, d.color, Math.max(1, d.size * 0.5 * fade));
            } else {
                this._drawPolygon(ag, d.x, d.y, d.size * (0.45 + 0.55 * fade), 3, d.rotation, null, d.color, 1.6);
            }
        }

        for (let i = 0; i < this._pickups.length; i++) {
            const p = this._pickups[i];
            const col = p.kind === 'primary' ? '#F46A6A' : p.kind === 'secondary' ? '#5CE19E' : '#FDE047';
            if (p.magnetized) {
                ag.drawLine(p.prevX, p.prevY, p.x, p.y, col, 2.0);
            }
            const sz = p.kind === 'rare' ? 20 : 14;
            if (!this._textures.drawSprite(ag, 'shard', p.x, p.y, sz, sz, 0, 1, col)) {
                if (p.kind === 'primary') ag.drawRect(p.x - 3.6, p.y - 3.6, 7.2, 7.2, col);
                else if (p.kind === 'secondary') this._drawPolygon(ag, p.x, p.y, 5, 3, -Math.PI / 2, col, null, 0);
                else this._drawStar(ag, p.x, p.y, 7.2, col, '#FFFFFF');
            }
        }

        // 4. Pure White Energy Cursor Core + Fallback Rings
        const cg = this._cursorLayer.graphics;
        cg.clear();
        const ringColor = this._overdriveTimer > 0 || this._focusCharge >= 0.95 ? '#FDE047' : '#38F8FF';

        if (!this._auraMat) {
            cg.drawCircle(this._cursorX, this._cursorY, fieldR, null, 'rgba(56,248,255,0.14)', 7);
            cg.drawCircle(this._cursorX, this._cursorY, fieldR, null, ringColor, this._focusActive ? 2.4 : 1.8);
            cg.drawCircle(this._cursorX, this._cursorY, fieldR * 0.72, null, 'rgba(56, 248, 255, 0.36)', 1.2);
        }
        if (this._focusCharge > 0.05) {
            cg.drawCircle(this._cursorX, this._cursorY, 22 + this._focusCharge * 14, null, '#FDE047', 2.4);
        }
        this._textures.drawSprite(cg, 'vfx_glow', this._cursorX, this._cursorY, 56, 56, 0, 0.85, ringColor);
        cg.drawCircle(this._cursorX, this._cursorY, 10.5, '#FFFFFF', ringColor, 2.4);
    }

    private _renderBoss(g: Laya.Graphics): void {
        const cx = this._boss.x + this._boss.recoilX;
        const cy = this._boss.y + this._boss.recoilY;
        const r = this._boss.coreRadius;
        const aliveRelays = this._boss.relays.filter((rel) => rel.alive).length;

        for (const rel of this._boss.relays) {
            if (!rel.alive) continue;
            const rx = rel.x + rel.recoilX;
            const ry = rel.y + rel.recoilY;
            g.drawLine(cx, cy, rx, ry, 'rgba(244, 63, 94, 0.36)', 8);
            g.drawLine(cx, cy, rx, ry, '#F43F5E', 2.8);
            const pT = (this._animTime * 1.6) % 1;
            const px = rx + (cx - rx) * pT;
            const py = ry + (cy - ry) * pT;
            g.drawCircle(px, py, 5, '#FFE4E6', '#F43F5E', 2);

            if (!this._textures.drawSprite(g, 'boss_relay', rx, ry, 62, 62, rel.angle, 1, rel.flashTimer > 0 ? '#FFFFFF' : null)) {
                this._drawPolygon(g, rx, ry, 25, 6, rel.angle, rel.flashTimer > 0 ? '#FFFFFF' : 'rgba(244, 63, 94, 0.24)', '#F43F5E', 2.8);
            }
        }

        if (aliveRelays > 0 && !this._zoneMat) {
            const shieldR = r + 22;
            for (let i = 0; i < 6; i++) {
                const a1 = -this._boss.rotAngle * 0.6 + (Math.PI / 3) * i;
                const a2 = a1 + Math.PI / 4.2;
                g.drawLine(cx + Math.cos(a1) * shieldR, cy + Math.sin(a1) * shieldR, cx + Math.cos(a2) * shieldR, cy + Math.sin(a2) * shieldR, '#F43F5E', 2.8);
            }
        }

        if (this._bossVulnTimer > 0) {
            g.drawCircle(cx, cy, r * 1.48 + Math.sin(this._animTime * 12) * 5, 'rgba(56,248,255,0.2)', '#38F8FF', 3.4);
        }
        const bossKey = this._boss.tier >= 5 ? 'boss_core_mythic' : 'boss_core';
        if (!this._textures.drawSprite(g, bossKey, cx, cy, r * 2.75, r * 2.75, this._boss.rotAngle * 0.5, 1, this._boss.flashTimer > 0 ? '#FFFFFF' : null)) {
            this._drawPolygon(g, cx, cy, r, 12, this._boss.rotAngle, this._boss.flashTimer > 0 ? '#FFFFFF' : 'rgba(250, 204, 21, 0.24)', '#FDE047', 3.4);
            this._drawPolygon(g, cx, cy, r * 0.62, 6, -this._boss.rotAngle, '#FACC15', '#FFFFFF', 2.0);
        }
    }

    public dispose(): void {
        this._clearEntities();
        this.container.removeSelf();
        this.container.destroy(true);
    }
}
