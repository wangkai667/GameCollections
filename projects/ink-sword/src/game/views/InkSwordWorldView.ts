import { ObjectPool } from '../../framework/pool/ObjectPool';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TextureAtlasManager } from '../../framework/resource/TextureAtlasManager';
import { GameShaders2D } from '../../framework/shader/GameShaders2D';
import { FloatTextPool } from '../../framework/ui/FloatTextPool';
import { ScreenShake } from '../../framework/ui/ScreenShake';
import { TimeManager } from '../../framework/core/TimeManager';
import { IHarvestWorld, RunFrameOutput } from '../../incremental/core/ActiveIncrementalEntry';
import {
    ActiveSkillUiState,
    RunMutationDef,
    ZoneDef,
} from '../../incremental/models/GameplayDepthTypes';
import { ComputedStats } from '../../incremental/models/IncrementalTypes';
import {
    BaguaBossState,
    FlyingSwordEntity,
    InkBlockEntity,
    InkRippleEntity,
    InkSentinelEntity,
    InkShardEntity,
    ResonanceZoneState,
    SlashFxEntity,
    SpiritOrbEntity,
} from '../entities/InkEntities';
import { InkSwordRunModel } from '../models/InkSwordRunModel';

interface PaperMote {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
}

/**
 * Launch-grade Gameplay & Batched Laya.Graphics Renderer for Game A: Ink Sword (飞剑破阵).
 */
export class InkSwordWorldView implements IHarvestWorld {
    public readonly container = new Laya.Sprite();
    private readonly _bgLayer = new Laya.Sprite();
    private readonly _zoneShaderLayer = new Laya.Sprite();
    private readonly _blockLayer = new Laya.Sprite();
    private readonly _fxLayer = new Laya.Sprite();
    private readonly _orbLayer = new Laya.Sprite();
    private readonly _auraShaderLayer = new Laya.Sprite();
    private readonly _swordLayer = new Laya.Sprite();

    private readonly _audio: AudioManager;
    private readonly _floatTexts: FloatTextPool;
    private readonly _shake: ScreenShake;
    private readonly _time: TimeManager;
    private readonly _textures: TextureAtlasManager;

    private readonly _bgMat: Laya.Material | null;
    private readonly _auraMat: Laya.Material | null;
    private readonly _zoneMat: Laya.Material | null;
    private readonly _domainMat: Laya.Material | null;
    private readonly _domainShaderLayer = new Laya.Sprite();
    private readonly _whiteTex: Laya.Texture | null;
    private _shaderTime = 0;

    // Ultimate R-Skill (九天剑域) & Interactive Mechanism (镇魂古钟)
    private _domainTimer = 0;
    private _domainTick = 0;
    private _domainX = 640;
    private _domainY = 360;
    private _bell = { active: false, x: 0, y: 0, hits: 0, maxHits: 3, cooldown: 0, spawnTimer: 7.0 };

    // Active Action Combat: Swipe-Slash, Enemy Ink Orbs, Flash-Dash Parry & Weak-Point Iaido
    private readonly _enemyOrbs: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        parried: boolean;
        life: number;
    }[] = [];
    private _enemyFireTimer = 2.4;
    private _parryTimer = 0;
    private _parryCd = 0;
    private _swipeCd = 0;
    private _weakPoint = { active: false, x: 0, y: 0, radius: 58, life: 0, maxLife: 2.2, spawnTimer: 2.6 };

    private readonly _blockPool = new ObjectPool<InkBlockEntity>(() => new InkBlockEntity(), 96, 256);
    private readonly _shardPool = new ObjectPool<InkShardEntity>(() => new InkShardEntity(), 180, 520);
    private readonly _slashPool = new ObjectPool<SlashFxEntity>(() => new SlashFxEntity(), 48, 128);
    private readonly _orbPool = new ObjectPool<SpiritOrbEntity>(() => new SpiritOrbEntity(), 140, 440);
    private readonly _ripplePool = new ObjectPool<InkRippleEntity>(() => new InkRippleEntity(), 32, 96);

    private readonly _blocks: InkBlockEntity[] = [];
    private readonly _swords: FlyingSwordEntity[] = [];
    private readonly _shards: InkShardEntity[] = [];
    private readonly _slashes: SlashFxEntity[] = [];
    private readonly _orbs: SpiritOrbEntity[] = [];
    private readonly _ripples: InkRippleEntity[] = [];
    private readonly _sentinels: InkSentinelEntity[] = [];
    private readonly _motes: PaperMote[] = [];

    private _zone: ZoneDef = {
        index: 0,
        name: '青宣初阵',
        subtitle: '',
        bgColor: '#F6F2E7',
        accentTint: '#E03C28',
        hpMult: 1,
        rewardMult: 1,
        specialRateBonus: 0,
        unlockBossTier: 0,
    };
    private _resZone: ResonanceZoneState = { active: false, x: 0, y: 0, radius: 74, life: 0, maxLife: 8 };
    private _resZoneSpawnTimer = 4.5;
    private _sentinelSpawnTimer = 5.5;
    private _inResonanceZone = false;

    // Active Tactical Skills (Q / E / R) & Mid-Run Roguelite Mutation Modifiers
    private _skillCd = [0, 0, 0];
    private readonly _skillBaseCd = [5.0, 8.5, 14.0];
    private _cdMult = 1.0;
    private _killExplosion = false;
    private _eliteDmgMult = 1.0;
    private _specialsBroken = 0;
    private _skillsCast = 0;

    private _w = 1280;
    private _h = 720;
    private _auraX = 640;
    private _auraY = 360;
    private _auraVx = 0;
    private _auraVy = 0;
    private _targetX = 640;
    private _targetY = 360;
    private _auraSpin = 0;

    // Focus Command & In-Run Random Events
    private _focusActive = false;
    private _focusCharge = 0;
    private _pendingFlash: string | undefined;
    private _pendingBanner: string | undefined;
    private _eventTriggeredMid = false;
    private _eventTriggeredLate = false;
    private _resonanceTimer = 0;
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
    private _auraTickTimer = 0;

    private _overdriveTimer = 0;
    private _overdriveMax = 6;
    private _overdriveUsedThisRun = false;

    private _boss: BaguaBossState = {
        active: false,
        tier: 1,
        name: '',
        x: 640,
        y: 360,
        coreRadius: 56,
        shieldRadius: 124,
        orbitSpeed: 0.92,
        shieldMitigation: 0.28,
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
        talismans: [],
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
        this._domainMat = GameShaders2D.createMaterial(GameShaders2D.DOMAIN_FIELD);
        this._whiteTex = GameShaders2D.getWhiteTexture();

        if (this._bgMat) this._bgLayer.material = this._bgMat;
        if (this._zoneMat) this._zoneShaderLayer.material = this._zoneMat;
        if (this._domainMat) this._domainShaderLayer.material = this._domainMat;
        if (this._auraMat) this._auraShaderLayer.material = this._auraMat;

        this.container.name = 'InkSwordWorld';
        this.container.addChild(this._bgLayer);
        this.container.addChild(this._zoneShaderLayer);
        this.container.addChild(this._domainShaderLayer);
        this.container.addChild(this._blockLayer);
        this.container.addChild(this._fxLayer);
        this.container.addChild(this._orbLayer);
        this.container.addChild(this._auraShaderLayer);
        this.container.addChild(this._swordLayer);

        for (let i = 0; i < 18; i++) {
            this._motes.push({
                x: Math.random() * 1280,
                y: Math.random() * 720,
                vx: (Math.random() - 0.5) * 14,
                vy: -6 - Math.random() * 10,
                r: 1.4 + Math.random() * 1.8,
            });
        }
    }

    public onTexturesLoaded(): void {
        this._drawStaticPaperBg();
    }

    public resize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._drawStaticPaperBg();
        if (this._boss.active) {
            this._boss.x = width * 0.5;
            this._boss.y = height * 0.48;
        }
    }

    private _drawStaticPaperBg(): void {
        const g = this._bgLayer.graphics;
        g.clear();
        const biomeIdx = Math.min(3, Math.floor(this._zone.index / 2));
        const bgKey = biomeIdx === 0 ? 'bg_arena' : `bg_zone_${biomeIdx}`;
        const bgTex = this._textures.get(bgKey) ?? this._textures.get('bg_arena');
        if (bgTex) {
            // Cover-fit multi-biome Xuan paper artwork driven by BackdropFlow2D GLSL shader
            const side = Math.max(this._w, this._h);
            g.drawTexture(bgTex, (this._w - side) * 0.5, (this._h - side) * 0.5, side, side);
        } else {
            g.drawRect(0, 0, this._w, this._h, this._zone.bgColor);
            g.drawRect(10, 10, this._w - 20, this._h - 20, null, 'rgba(138, 127, 108, 0.14)', 1.2);
            const cx = this._w * 0.5;
            const cy = this._h * 0.5;
            const baseR = Math.min(this._w, this._h) * 0.34;
            g.drawCircle(cx, cy, baseR, null, 'rgba(138, 127, 108, 0.14)', 1.1);
            g.drawCircle(cx, cy, baseR * 1.45, null, 'rgba(138, 127, 108, 0.08)', 1);
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI / 4) * i;
                g.drawLine(
                    cx + Math.cos(a) * (baseR - 8),
                    cy + Math.sin(a) * (baseR - 8),
                    cx + Math.cos(a) * (baseR + 8),
                    cy + Math.sin(a) * (baseR + 8),
                    'rgba(138, 127, 108, 0.18)',
                    1.2
                );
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
        // Clone stats so mid-run Roguelite mutations can safely stack without mutating base tree output
        this._stats = { ...stats, flags: new Set(stats.flags) };
        this._zone = zone;
        this._drawStaticPaperBg();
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
        this._auraTickTimer = 0;
        this._bossDefeated = false;
        this._overdriveUsedThisRun = false;
        this._overdriveTimer = startWithOverdrive ? this._overdriveMax : 0;
        this._focusActive = false;
        this._focusCharge = 0;
        this._pendingFlash = undefined;
        this._pendingBanner = undefined;
        this._eventTriggeredMid = false;
        this._eventTriggeredLate = false;
        this._resonanceTimer = 0;
        this._bossVulnTimer = 0;
        this._skillCd = [0, 0, 0];
        this._domainTimer = 0;
        this._domainTick = 0;
        this._bell = { active: false, x: 0, y: 0, hits: 0, maxHits: 3, cooldown: 0, spawnTimer: 6.5 };
        this._enemyOrbs.length = 0;
        this._enemyFireTimer = 2.2;
        this._parryTimer = 0;
        this._parryCd = 0;
        this._swipeCd = 0;
        this._weakPoint = { active: false, x: 0, y: 0, radius: 58, life: 0, maxLife: 2.2, spawnTimer: 2.2 };
        this._cdMult = 1.0;
        this._killExplosion = false;
        this._eliteDmgMult = 1.0;
        this._resZone.active = false;
        this._resZoneSpawnTimer = 4.0;
        this._sentinelSpawnTimer = 5.0;
        this._inResonanceZone = false;

        this._auraX = this._w * 0.5;
        this._auraY = this._h * 0.52;
        this._targetX = this._auraX;
        this._targetY = this._auraY;
        this._auraVx = 0;
        this._auraVy = 0;

        this._rebuildSwords();

        if (bossMode) {
            this._spawnBoss(bossTier);
        } else {
            this._boss.active = false;
            this._spawnWave();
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
            // R: 九天剑域 — Summons a 5s GPU-Shader Celestial Sword Domain raining sky-swords across the arena!
            this._domainTimer = 5.0;
            this._domainTick = 0.05;
            this._domainX = this._auraX;
            this._domainY = this._auraY;
            this._spawnRipple(this._auraX, this._auraY, 320, '#E03C28', true);
            this._floatTexts.spawn('✦ 九天剑域展开！', this._auraX, this._auraY - 52, '#E03C28', 26, true, '#FEF08A');
            return true;
        }
        if (slotIndex === 0) {
            // Q: 剑影瞬闪 — Giant sweeping X-cross vermilion calligraphy slash + sword blitz!
            const slashR = this._stats.auraRadius * 2.1 + 85;
            this._spawnRipple(this._auraX, this._auraY, slashR, '#E03C28', true);
            this._spawnSlash(this._auraX, this._auraY, Math.PI * 0.25, slashR * 1.8, '#E03C28', 7);
            this._spawnSlash(this._auraX, this._auraY, -Math.PI * 0.25, slashR * 1.8, '#22252A', 6);
            this._time.triggerHitStop(0.03, 0.18);
            const { dmg } = this._rollDamage(2.4);
            for (const b of this._blocks.slice()) {
                const idx = this._blocks.indexOf(b);
                if (idx < 0) continue;
                const dx = b.x - this._auraX;
                const dy = b.y - this._auraY;
                if (dx * dx + dy * dy <= (slashR + b.radius) ** 2) {
                    this._damageBlock(idx, dmg, true, dx, dy);
                }
            }
            this._damageSentinelsInRadius(this._auraX, this._auraY, slashR, dmg * this._eliteDmgMult);
            if (this._boss.active && !this._bossDefeated) {
                this._damageBossAtPoint(this._auraX, this._auraY, slashR, 2.2);
            }
            this._floatTexts.spawn('⚔ 剑影瞬闪！', this._auraX, this._auraY - 46, '#E03C28', 24, true, '#FFFFFF');
            return true;
        } else {
            // E: 八卦聚灵阵 — Vacuums every orb, pulls Sentinels inward, and grants 3.5s Resonance Frenzy!
            this._resonanceTimer = Math.max(this._resonanceTimer, 3.8);
            this._spawnRipple(this._auraX, this._auraY, 260, '#D4A024', true);
            for (const o of this._orbs) o.magnetized = true;
            for (const s of this._sentinels) {
                s.x += (this._auraX - s.x) * 0.6;
                s.y += (this._auraY - s.y) * 0.6;
            }
            this._floatTexts.spawn('☯ 八卦聚灵！', this._auraX, this._auraY - 46, '#D4A024', 24, true, '#22252A');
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
                this._rebuildSwords();
            }
        }
    }

    public setFocusCommand(active: boolean): void {
        this._focusActive = active;
    }

    /** Left-Click / Tap: Instant Manual Sword Thrust OR Weak-Point Iaido Execution! */
    public onPrimaryAction(x: number, y: number): boolean {
        // 1. Check converging Golden Weak-Point Ring (破绽一闪!)
        if (this._weakPoint.active) {
            const wd = Math.hypot(x - this._weakPoint.x, y - this._weakPoint.y);
            if (wd <= Math.max(54, this._weakPoint.radius + 18)) {
                const wx = this._weakPoint.x;
                const wy = this._weakPoint.y;
                this._weakPoint.active = false;
                this._weakPoint.spawnTimer = 2.6;
                // Dash-cut directly through the weak point!
                this._spawnSlash((this._auraX + wx) * 0.5, (this._auraY + wy) * 0.5, Math.atan2(wy - this._auraY, wx - this._auraX), Math.max(120, Math.hypot(wx - this._auraX, wy - this._auraY) * 1.15), '#FACC15', 8);
                this._spawnSlash(wx, wy, -Math.PI * 0.25, 130, '#E03C28', 7);
                this._auraX = wx;
                this._auraY = wy;
                this._targetX = wx;
                this._targetY = wy;
                this._time.triggerHitStop(0.055, 0.14);
                this._audio.playWeakPointBreak();
                this._shake.addTrauma(0.45);
                this._pendingFlash = '#FACC15';
                this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 1.2);
                this._combo += 6;
                this._comboDecay = this._comboMaxDecay;
                if (this._combo > this._peakCombo) this._peakCombo = this._combo;
                this._spawnRipple(wx, wy, 150, '#FACC15', true);
                this._floatTexts.spawn('⚡ 破绽一闪！+1.2s', wx, wy - 38, '#E03C28', 26, true, '#FEF08A');
                const { dmg } = this._rollDamage(5.5);
                for (const b of this._blocks.slice()) {
                    const idx = this._blocks.indexOf(b);
                    if (idx >= 0 && (b.x - wx) ** 2 + (b.y - wy) ** 2 <= 135 * 135) {
                        this._damageBlock(idx, dmg, true, b.x - wx, b.y - wy);
                    }
                }
                this._damageSentinelsInRadius(wx, wy, 145, dmg * this._eliteDmgMult);
                if (this._boss.active && !this._bossDefeated) this._damageBossAtPoint(wx, wy, 150, 4.5);
                return true;
            }
        }

        // 2. Check if clicking directly on an incoming Enemy Ink Orb to slash-deflect it!
        for (const orb of this._enemyOrbs) {
            if (!orb.parried && (orb.x - x) ** 2 + (orb.y - y) ** 2 <= 54 * 54) {
                this._parryOrb(orb);
                return true;
            }
        }

        // 3. Immediate Crisp Click-Slash at cursor!
        const ang = Math.atan2(y - this._auraY, x - this._auraX);
        this._spawnSlash(x, y, ang + (Math.random() - 0.5) * 0.6, 86, '#E03C28', 5.2);
        this._spawnRipple(x, y, 66, '#E03C28', false);
        const { dmg, isCrit } = this._rollDamage(2.15);
        let hitAny = false;
        for (const b of this._blocks.slice()) {
            const idx = this._blocks.indexOf(b);
            if (idx >= 0 && (b.x - x) ** 2 + (b.y - y) ** 2 <= 74 * 74) {
                this._damageBlock(idx, dmg, isCrit, b.x - x, b.y - y);
                hitAny = true;
            }
        }
        this._damageSentinelsInRadius(x, y, 78, dmg * this._eliteDmgMult);
        if (this._boss.active && !this._bossDefeated) {
            if (this._damageBossAtPoint(x, y, 82, 1.9)) hitAny = true;
        }
        if (hitAny) this._shake.addTrauma(0.14);
        return true;
    }

    /** Fast Mouse Swipe: Fruit-Ninja / Katana-Zero Calligraphic Blade Slash along cursor stroke! */
    public onPointerSwipe(x: number, y: number, vx: number, vy: number, speed: number): void {
        if (speed < 520 || this._swipeCd > 0) return;
        this._swipeCd = 0.13;
        const ang = Math.atan2(vy, vx);
        const len = Math.min(185, 92 + speed * 0.045);
        this._spawnSlash(x, y, ang, len, '#22252A', 5.5);
        const { dmg, isCrit } = this._rollDamage(1.65);
        for (const b of this._blocks.slice()) {
            const idx = this._blocks.indexOf(b);
            if (idx >= 0 && (b.x - x) ** 2 + (b.y - y) ** 2 <= 78 * 78) {
                this._damageBlock(idx, dmg, isCrit, vx, vy);
            }
        }
        this._damageSentinelsInRadius(x, y, 82, dmg * this._eliteDmgMult);
        if (this._boss.active && !this._bossDefeated) this._damageBossAtPoint(x, y, 82, 1.5);
        // Swiping through an enemy orb also deflects it!
        for (const orb of this._enemyOrbs) {
            if (!orb.parried && (orb.x - x) ** 2 + (orb.y - y) ** 2 <= 62 * 62) {
                this._parryOrb(orb);
            }
        }
    }

    /** Right-Click / Shift: Flash-Dash Parry! Dashes toward cursor & opens 0.36s golden deflect window! */
    public onSecondaryAction(x: number, y: number): boolean {
        if (this._parryCd > 0) return false;
        this._parryCd = 1.05;
        this._parryTimer = 0.38;
        const dx = x - this._auraX;
        const dy = y - this._auraY;
        const dist = Math.hypot(dx, dy);
        if (dist > 12) {
            const step = Math.min(dist, 195);
            const nx = Math.max(32, Math.min(this._w - 32, this._auraX + (dx / dist) * step));
            const ny = Math.max(80, Math.min(this._h - 32, this._auraY + (dy / dist) * step));
            this._spawnSlash((this._auraX + nx) * 0.5, (this._auraY + ny) * 0.5, Math.atan2(dy, dx), step * 1.1, '#EAB938', 6.5);
            this._auraX = nx;
            this._auraY = ny;
            this._targetX = nx;
            this._targetY = ny;
        }
        this._spawnRipple(this._auraX, this._auraY, 118, '#EAB938', false);
        this._audio.playBurst();

        // Instantly parry any enemy orb within generous radius!
        let parriedAny = false;
        for (const orb of this._enemyOrbs) {
            if (!orb.parried && (orb.x - this._auraX) ** 2 + (orb.y - this._auraY) ** 2 <= 135 * 135) {
                this._parryOrb(orb);
                parriedAny = true;
            }
        }
        if (!parriedAny) {
            this._floatTexts.spawn('⚔ 闪身架势', this._auraX, this._auraY - 36, '#D4A024', 17, true);
        }
        return true;
    }

    private _parryOrb(orb: { x: number; y: number; vx: number; vy: number; radius: number; parried: boolean; life: number }): void {
        orb.parried = true;
        orb.life = 0;
        // Aim reflected orb straight at nearest enemy/Boss!
        let tx = this._w * 0.5;
        let ty = this._h * 0.48;
        if (this._boss.active && !this._bossDefeated) {
            tx = this._boss.x;
            ty = this._boss.y;
        } else if (this._blocks.length > 0) {
            const t = this._blocks[Math.floor(Math.random() * this._blocks.length)];
            tx = t.x;
            ty = t.y;
        }
        const dx = tx - orb.x;
        const dy = ty - orb.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        orb.vx = (dx / len) * 820;
        orb.vy = (dy / len) * 820;

        this._time.triggerHitStop(0.055, 0.14);
        this._audio.playParryDeflect();
        this._shake.addTrauma(0.38);
        this._pendingFlash = '#FDE047';
        this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 1.6);
        this._combo += 8;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;
        this._skillCd[0] = Math.max(0, this._skillCd[0] - 2.0);
        this._skillCd[1] = Math.max(0, this._skillCd[1] - 2.0);
        this._skillCd[2] = Math.max(0, this._skillCd[2] - 2.5);
        this._spawnRipple(orb.x, orb.y, 130, '#FACC15', true);
        this._floatTexts.spawn('✦ 完美弹反！+1.6s', orb.x, orb.y - 32, '#D97706', 25, true, '#FFFFFF');
    }

    public releaseFocusBurst(): boolean {
        if (this._focusCharge < 0.35) {
            this._focusCharge = 0;
            return false;
        }
        const power = 0.8 + this._focusCharge * 1.4;
        this._focusCharge = 0;

        const burstR = this._stats.auraRadius * 1.65 + 48;
        this._spawnRipple(this._auraX, this._auraY, burstR, '#E03C28', true);
        this._spawnRipple(this._auraX, this._auraY, burstR * 0.72, '#22252A', false);
        this._time.triggerHitStop(0.025, 0.18);

        // Sweeping sword crescent burst hits every block/boss inside radius
        const { dmg } = this._rollDamage(1.55 * power);
        for (const b of this._blocks.slice()) {
            const idx = this._blocks.indexOf(b);
            if (idx < 0) continue;
            const dx = b.x - this._auraX;
            const dy = b.y - this._auraY;
            if (dx * dx + dy * dy <= (burstR + b.radius) ** 2) {
                this._spawnSlash(b.x, b.y, Math.atan2(dy, dx) + Math.PI * 0.35, 44, '#E03C28', 4);
                this._damageBlock(idx, dmg, true, dx, dy);
            }
        }
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossAtPoint(this._auraX, this._auraY, burstR, 1.5 * power);
        }
        this._floatTexts.spawn('剑气横扫！', this._auraX, this._auraY - 40, '#E03C28', 22, true, '#FFFFFF');
        return true;
    }

    public triggerOverdrive(): boolean {
        if (this._overdriveTimer > 0 || this._overdriveUsedThisRun) return false;
        this._overdriveUsedThisRun = true;
        this._overdriveTimer = this._overdriveMax;
        this._rebuildSwords();
        this._spawnRipple(this._auraX, this._auraY, 210, '#E03C28', true);
        this._floatTexts.spawn('万剑归宗！', this._auraX, this._auraY - 48, '#E03C28', 26, true, '#FFFFFF');
        return true;
    }

    public setPointerTarget(x: number, y: number, _active: boolean): void {
        const pad = 28;
        this._targetX = Math.max(pad, Math.min(this._w - pad, x));
        this._targetY = Math.max(76, Math.min(this._h - pad, y));
    }

    private _rebuildSwords(): void {
        this._swords.length = 0;
        const boost = this._overdriveTimer > 0 ? 2 : 1;
        const count = Math.min(24, Math.max(1, Math.round(this._stats.autoCount * boost)));
        const hasOuter = this._stats.flags.has('outer_ring') || count > 8;

        for (let i = 0; i < count; i++) {
            const sword = new FlyingSwordEntity();
            const outer = hasOuter && i >= Math.ceil(count * 0.45);
            sword.ringIndex = outer ? 1 : 0;
            sword.orbitRadius = outer ? this._stats.auraRadius * 1.48 : this._stats.auraRadius * 0.88;
            sword.orbitAngle = (Math.PI * 2 * i) / count;
            sword.isVermilion = i % 2 === 0;
            sword.x = this._auraX + Math.cos(sword.orbitAngle) * sword.orbitRadius;
            sword.y = this._auraY + Math.sin(sword.orbitAngle) * sword.orbitRadius;
            this._swords.push(sword);
        }
    }

    private _spawnWave(): void {
        const specs = InkSwordRunModel.generateFormation(
            this._stats,
            this._runNumber,
            this._waveIndex,
            this._zone.hpMult,
            this._zone.rewardMult,
            this._zone.specialRateBonus
        );
        const cx = this._w * 0.5;
        const cy = this._h * 0.5;
        const spacing = Math.min(44, Math.max(32, Math.min(this._w, this._h) * 0.056));

        for (let i = 0; i < specs.length; i++) {
            const spec = specs[i];
            const b = this._blockPool.acquire();
            b.kind = spec.kind;
            b.hp = spec.hp;
            b.maxHp = spec.hp;
            b.size = spacing - 4;
            b.radius = b.size * 0.56;
            b.primaryValue = spec.primaryValue;
            b.secondaryValue = spec.secondaryValue;
            b.rareChance = spec.rareChance;
            b.x = cx + spec.gx * spacing;
            b.y = cy + spec.gy * spacing;
            b.spawnDelay = Math.min(0.28, (Math.abs(spec.gx) + Math.abs(spec.gy)) * 0.025);
            b.spawnAge = -b.spawnDelay;
            this._blocks.push(b);
        }
    }

    private _spawnBoss(tier: number): void {
        const spec = InkSwordRunModel.createBaguaBoss(tier);
        const cx = this._w * 0.5;
        const cy = this._h * 0.48;
        this._boss.active = true;
        this._boss.tier = spec.tier;
        this._boss.name = spec.name;
        this._boss.x = cx;
        this._boss.y = cy;
        this._boss.coreRadius = 56;
        this._boss.shieldRadius = spec.shieldRadius;
        this._boss.orbitSpeed = spec.orbitSpeed;
        this._boss.shieldMitigation = spec.shieldMitigation;
        this._boss.regenPerSecWhileShielded = spec.regenPerSecWhileShielded;
        this._boss.hp = spec.coreMaxHp;
        this._boss.maxHp = spec.coreMaxHp;
        this._boss.rotAngle = 0;
        this._boss.flashTimer = 0;
        this._boss.recoilX = 0;
        this._boss.recoilY = 0;
        this._boss.rewardPrimary = spec.rewardPrimary;
        this._boss.rewardSecondary = spec.rewardSecondary;
        this._boss.rewardRare = spec.rewardRare;
        this._boss.talismans = [];

        for (let i = 0; i < spec.talismanCount; i++) {
            const angle = (Math.PI * 2 * i) / spec.talismanCount;
            this._boss.talismans.push({
                angle,
                x: cx + Math.cos(angle) * spec.shieldRadius,
                y: cy + Math.sin(angle) * spec.shieldRadius,
                hp: spec.talismanHp,
                maxHp: spec.talismanHp,
                alive: true,
                flashTimer: 0,
                recoilX: 0,
                recoilY: 0,
            });
        }
        this._auraX = cx;
        this._auraY = Math.min(this._h - 90, cy + 190);
        this._targetX = this._auraX;
        this._targetY = this._auraY;
    }

    private _clearEntities(): void {
        for (const b of this._blocks) this._blockPool.release(b);
        this._blocks.length = 0;
        for (const s of this._shards) this._shardPool.release(s);
        this._shards.length = 0;
        for (const sl of this._slashes) this._slashPool.release(sl);
        this._slashes.length = 0;
        for (const o of this._orbs) this._orbPool.release(o);
        this._orbs.length = 0;
        for (const r of this._ripples) this._ripplePool.release(r);
        this._ripples.length = 0;
        this._sentinels.length = 0;
        this._swords.length = 0;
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
        this._parryTimer = Math.max(0, this._parryTimer - dt);
        this._parryCd = Math.max(0, this._parryCd - dt);
        this._swipeCd = Math.max(0, this._swipeCd - dt);

        this._updateActiveCombatEvents(dt);
        this._updateDomainAndBell(dt);
        this._updateResonanceZoneAndSentinels(dt);

        if (this._overdriveTimer > 0) {
            this._overdriveTimer = Math.max(0, this._overdriveTimer - dt);
            if (this._overdriveTimer === 0) this._rebuildSwords();
        }

        // Trigger high-dopamine In-Run Random Events in normal runs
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
            this._focusCharge = Math.max(0, this._focusCharge - dt * 2.5);
        }

        if (this._combo > 0) {
            this._comboDecay -= dt;
            if (this._comboDecay <= 0) this._combo = 0;
        }

        // Snappy smooth cursor movement
        const prevX = this._auraX;
        const prevY = this._auraY;
        const follow = 1 - Math.exp(-20 * dt);
        this._auraX += (this._targetX - this._auraX) * follow;
        this._auraY += (this._targetY - this._auraY) * follow;
        this._auraVx = (this._auraX - prevX) / Math.max(0.001, dt);
        this._auraVy = (this._auraY - prevY) / Math.max(0.001, dt);
        this._auraSpin += dt * (this._overdriveTimer > 0 ? 6.4 : this._focusActive ? 4.4 : 2.8);

        // Ambient Xuan paper ink motes
        for (const m of this._motes) {
            m.x += m.vx * dt;
            m.y += m.vy * dt;
            if (m.y < -10) {
                m.y = this._h + 10;
                m.x = Math.random() * this._w;
            }
            if (m.x < -10) m.x = this._w + 10;
            if (m.x > this._w + 10) m.x = -10;
        }

        // Update Boss & Talismans (with per-tier speed and high-tier shielded regen)
        if (this._boss.active && !this._bossDefeated) {
            this._boss.rotAngle += dt * 0.72;
            if (this._boss.flashTimer > 0) this._boss.flashTimer -= dt;
            const damp = Math.pow(0.001, dt);
            this._boss.recoilX *= damp;
            this._boss.recoilY *= damp;
            let aliveCount = 0;
            for (const tal of this._boss.talismans) {
                if (!tal.alive) continue;
                aliveCount++;
                tal.angle += dt * this._boss.orbitSpeed;
                tal.x = this._boss.x + Math.cos(tal.angle) * this._boss.shieldRadius;
                tal.y = this._boss.y + Math.sin(tal.angle) * this._boss.shieldRadius;
                if (tal.flashTimer > 0) tal.flashTimer -= dt;
                tal.recoilX *= damp;
                tal.recoilY *= damp;
            }
            if (aliveCount > 0 && this._boss.regenPerSecWhileShielded > 0 && this._boss.hp < this._boss.maxHp) {
                this._boss.hp = Math.min(this._boss.maxHp, this._boss.hp + this._boss.regenPerSecWhileShielded * dt);
            }
        }

        // Update blocks (staggered pop-in, spring recoil recovery, burn DoT)
        const recoilDamp = Math.pow(0.0005, dt);
        for (const b of this._blocks.slice()) {
            const idx = this._blocks.indexOf(b);
            if (idx < 0) continue;
            if (b.spawnAge < 0.25) b.spawnAge += dt;
            b.recoilX *= recoilDamp;
            b.recoilY *= recoilDamp;
            if (b.flashTimer > 0) b.flashTimer -= dt;
            if (b.burnTimer > 0) {
                b.burnTimer -= dt;
                b.hp -= b.burnDps * dt;
                if (Math.random() < dt * 8) {
                    this._spawnSpark(b.x, b.y, (Math.random() - 0.5) * 40, -55, '#E03C28', 3);
                }
                if (b.hp <= 0) {
                    this._shatterBlock(idx, false);
                }
            }
        }

        // Aura pulse damage tick
        this._auraTickTimer += dt;
        const focusMult = this._focusActive ? 1.35 : 1;
        const tickInterval = 1 / Math.max(1, this._stats.attackRate * focusMult * (this._overdriveTimer > 0 ? 1.85 : 1));
        if (this._auraTickTimer >= tickInterval) {
            this._auraTickTimer -= tickInterval;
            this._applyAuraContactDamage();
        }

        // Flying Swords AI & homing slash
        this._updateSwords(dt);

        // Respawn fresh ink formation when cleared
        if (!this._boss.active && this._blocks.length === 0 && this._timeRemaining > 1.2) {
            this._waveIndex += 1;
            this._spawnWave();
            this._audio.playWaveClear();
            this._pendingFlash = '#EAB938';
            this._spawnRipple(this._w * 0.5, this._h * 0.5, 190, '#22252A', false);
            this._floatTexts.spawn(`第 ${this._waveIndex + 1} 阵 · 破墨！`, this._w * 0.5, this._h * 0.36, '#22252A', 24, true, '#FFFDF7');
        }

        this._updateParticlesAndOrbs(dt);
        this._render();

        const aliveTalismans = this._boss.talismans.filter((t) => t.alive).length;
        const shieldRatio =
            this._boss.active && this._boss.talismans.length > 0
                ? aliveTalismans / this._boss.talismans.length
                : 0;

        const buffs: string[] = [];
        if (this._stats.flags.has('outer_ring')) buffs.push('外环剑阵');
        if (this._stats.flags.has('double_slash')) buffs.push('残影二段斩');
        if (this._stats.flags.has('ink_ripple')) buffs.push('墨爆涟漪');
        if (this._stats.flags.has('vermilion_burn')) buffs.push('朱砂灼烧');
        if (this._stats.flags.has('vortex_magnet')) buffs.push('乾坤漩涡');
        buffs.push(this._focusActive ? '按住集火中 · 松手剑气横扫' : '按住蓄力指挥飞剑集火');

        const skills: ActiveSkillUiState[] = [
            {
                keyHint: 'Q',
                name: '剑影瞬闪',
                icon: '⚔',
                cooldown: this._skillCd[0],
                maxCooldown: this._skillBaseCd[0] * this._cdMult,
                ready: this._skillCd[0] <= 0.01,
            },
            {
                keyHint: 'E',
                name: '聚灵剑阵',
                icon: '☯',
                cooldown: this._skillCd[1],
                maxCooldown: this._skillBaseCd[1] * this._cdMult,
                ready: this._skillCd[1] <= 0.01,
            },
            {
                keyHint: 'R',
                name: '九天剑域',
                icon: '✦',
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
            unitBadgeLabel: `⚔ ${this._swords.length}`,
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
            inResonanceZone: this._inResonanceZone,
            activeBuffs: buffs,
            flashColor: this._pendingFlash,
            eventBanner: this._pendingBanner,
            finished: this._timeRemaining <= 0 || this._bossDefeated,
            bossDefeated: this._bossDefeated,
            bossHpRatio: this._boss.active ? Math.max(0, this._boss.hp / this._boss.maxHp) : 0,
        };
    }

    private _updateActiveCombatEvents(dt: number): void {
        // 1. Converging Golden Weak-Point Ring (破绽一闪提示)
        if (this._weakPoint.active) {
            this._weakPoint.life += dt;
            const ratio = Math.max(0, 1 - this._weakPoint.life / this._weakPoint.maxLife);
            this._weakPoint.radius = 18 + ratio * 52;
            if (this._weakPoint.life >= this._weakPoint.maxLife) {
                this._weakPoint.active = false;
                this._weakPoint.spawnTimer = 2.8;
            }
        } else {
            this._weakPoint.spawnTimer -= dt;
            if (this._weakPoint.spawnTimer <= 0) {
                if (this._boss.active && !this._bossDefeated) {
                    this._weakPoint.active = true;
                    this._weakPoint.life = 0;
                    this._weakPoint.x = this._boss.x + (Math.random() - 0.5) * 70;
                    this._weakPoint.y = this._boss.y + (Math.random() - 0.5) * 70;
                } else if (this._blocks.length > 0) {
                    const pick = this._blocks[Math.floor(Math.random() * this._blocks.length)];
                    this._weakPoint.active = true;
                    this._weakPoint.life = 0;
                    this._weakPoint.x = pick.x;
                    this._weakPoint.y = pick.y;
                }
            }
        }

        // 2. Enemy Crimson Ink Orbs (弹反目标弹幕)
        this._enemyFireTimer -= dt;
        if (this._enemyFireTimer <= 0 && this._enemyOrbs.length < 5) {
            this._enemyFireTimer = this._boss.active ? 1.55 : 2.35;
            let sx = this._w * 0.5;
            let sy = this._h * 0.35;
            let canFire = false;
            if (this._boss.active && !this._bossDefeated) {
                sx = this._boss.x;
                sy = this._boss.y;
                canFire = true;
            } else if (this._sentinels.length > 0) {
                sx = this._sentinels[0].x;
                sy = this._sentinels[0].y;
                canFire = true;
            } else if (this._blocks.length > 0) {
                const shooter = this._blocks[Math.floor(Math.random() * this._blocks.length)];
                sx = shooter.x;
                sy = shooter.y;
                canFire = true;
            }
            if (canFire) {
                const dx = this._auraX - sx;
                const dy = this._auraY - sy;
                const len = Math.max(1, Math.hypot(dx, dy));
                const spd = this._boss.active ? 265 : 215;
                this._enemyOrbs.push({
                    x: sx,
                    y: sy,
                    vx: (dx / len) * spd,
                    vy: (dy / len) * spd,
                    radius: 13,
                    parried: false,
                    life: 0,
                });
            }
        }

        for (let i = this._enemyOrbs.length - 1; i >= 0; i--) {
            const o = this._enemyOrbs[i];
            o.life += dt;
            o.x += o.vx * dt;
            o.y += o.vy * dt;
            if (o.life > 4.5 || o.x < -40 || o.x > this._w + 40 || o.y < -40 || o.y > this._h + 40) {
                this._enemyOrbs.splice(i, 1);
                continue;
            }
            if (o.parried) {
                // Reflected golden counter-sword explodes on enemies/Boss!
                let exploded = false;
                if (this._boss.active && !this._bossDefeated && (o.x - this._boss.x) ** 2 + (o.y - this._boss.y) ** 2 <= 90 * 90) {
                    this._damageBossAtPoint(o.x, o.y, 130, 6.5);
                    exploded = true;
                } else {
                    for (let bi = 0; bi < this._blocks.length; bi++) {
                        const b = this._blocks[bi];
                        if ((o.x - b.x) ** 2 + (o.y - b.y) ** 2 <= 44 * 44) {
                            exploded = true;
                            break;
                        }
                    }
                }
                if (exploded) {
                    const ex = o.x;
                    const ey = o.y;
                    this._enemyOrbs.splice(i, 1);
                    this._spawnRipple(ex, ey, 145, '#FACC15', true);
                    this._shake.addTrauma(0.32);
                    const { dmg } = this._rollDamage(7.0);
                    for (const b of this._blocks.slice()) {
                        const idx = this._blocks.indexOf(b);
                        if (idx >= 0 && (b.x - ex) ** 2 + (b.y - ey) ** 2 <= 135 * 135) {
                            this._damageBlock(idx, dmg, true, b.x - ex, b.y - ey);
                        }
                    }
                }
            } else {
                const d2 = (o.x - this._auraX) ** 2 + (o.y - this._auraY) ** 2;
                if (this._parryTimer > 0 && d2 <= 125 * 125) {
                    this._parryOrb(o);
                } else if (d2 <= 32 * 32) {
                    // Player took a hit — loses 1.4s timer + partial combo!
                    this._enemyOrbs.splice(i, 1);
                    this._timeRemaining = Math.max(0.5, this._timeRemaining - 1.4);
                    this._combo = Math.floor(this._combo * 0.5);
                    this._audio.playDamageTaken();
                    this._shake.addTrauma(0.4);
                    this._pendingFlash = '#DC2626';
                    this._floatTexts.spawn('⚠ 受击 -1.4s（右键弹反!）', this._auraX, this._auraY - 34, '#DC2626', 20, true, '#FFFFFF');
                }
            }
        }
    }

    private _updateDomainAndBell(dt: number): void {
        if (this._domainTimer > 0) {
            this._domainTimer = Math.max(0, this._domainTimer - dt);
            this._domainTick -= dt;
            if (this._domainTick <= 0) {
                this._domainTick = 0.22;
                const { dmg } = this._rollDamage(1.85);
                // Rain 3 sky-sword slashes onto random blocks or Boss!
                for (let k = 0; k < 3; k++) {
                    if (this._blocks.length > 0) {
                        const idx = Math.floor(Math.random() * this._blocks.length);
                        const b = this._blocks[idx];
                        if (b) {
                            this._spawnSlash(b.x, b.y, -Math.PI * 0.35 + (Math.random() - 0.5) * 0.4, 92, '#E03C28', 5);
                            this._damageBlock(idx, dmg, true, 0, 1);
                        }
                    } else if (this._boss.active && !this._bossDefeated) {
                        this._spawnSlash(this._boss.x + (Math.random() - 0.5) * 80, this._boss.y + (Math.random() - 0.5) * 80, -Math.PI * 0.35, 110, '#EAB938', 6);
                        this._damageBossAtPoint(this._boss.x, this._boss.y, 160, 1.4);
                    }
                }
            }
        }

        // Interactive Ancient Spirit Bell (镇魂古钟): touch 3 times to unleash a full-screen golden soundwave!
        if (this._bell.active) {
            this._bell.cooldown = Math.max(0, this._bell.cooldown - dt);
            const d2 = (this._auraX - this._bell.x) ** 2 + (this._auraY - this._bell.y) ** 2;
            if (this._bell.cooldown <= 0 && d2 <= (this._stats.auraRadius + 28) ** 2) {
                this._bell.cooldown = 0.38;
                this._bell.hits += 1;
                this._audio.playHit(this._combo + 12, true);
                this._spawnRipple(this._bell.x, this._bell.y, 75, '#EAB938', false);
                if (this._bell.hits >= this._bell.maxHits) {
                    const bx = this._bell.x;
                    const by = this._bell.y;
                    this._bell.active = false;
                    this._bell.spawnTimer = 11.0;
                    this._specialsBroken += 1;
                    this._timeRemaining = Math.min(this._timeMax + 6, this._timeRemaining + 2.2);
                    this._audio.playMechanismTrigger();
                    this._shake.addTrauma(0.48);
                    this._spawnRipple(bx, by, 380, '#EAB938', true);
                    this._floatTexts.spawn('🔔 钟鸣破阵！+2.2s', bx, by - 36, '#D97706', 25, true, '#FFFFFF');
                    const { dmg } = this._rollDamage(2.4);
                    for (const blk of this._blocks.slice()) {
                        const idx = this._blocks.indexOf(blk);
                        if (idx >= 0) this._damageBlock(idx, dmg, true, blk.x - bx, blk.y - by);
                    }
                } else {
                    this._floatTexts.spawn(`🔔 共鸣 ${this._bell.hits}/${this._bell.maxHits}`, this._bell.x, this._bell.y - 32, '#EAB938', 18, true);
                }
            }
        } else if (!this._boss.active) {
            this._bell.spawnTimer -= dt;
            if (this._bell.spawnTimer <= 0) {
                this._bell.active = true;
                this._bell.hits = 0;
                this._bell.cooldown = 0;
                this._bell.x = this._w * (0.22 + Math.random() * 0.56);
                this._bell.y = this._h * (0.26 + Math.random() * 0.46);
            }
        }
    }

    private _updateResonanceZoneAndSentinels(dt: number): void {
        // Golden Resonance Zone spawning & buff detection
        if (this._resZone.active) {
            this._resZone.life += dt;
            const d2 = (this._auraX - this._resZone.x) ** 2 + (this._auraY - this._resZone.y) ** 2;
            this._inResonanceZone = d2 <= (this._resZone.radius + 20) ** 2;
            if (this._resZone.life >= this._resZone.maxLife) {
                this._resZone.active = false;
                this._inResonanceZone = false;
                this._resZoneSpawnTimer = 5.5;
            }
        } else {
            this._inResonanceZone = false;
            this._resZoneSpawnTimer -= dt;
            if (this._resZoneSpawnTimer <= 0 && !this._boss.active) {
                this._resZone.active = true;
                this._resZone.life = 0;
                this._resZone.maxLife = 7.5;
                this._resZone.radius = 74;
                this._resZone.x = this._w * (0.24 + Math.random() * 0.52);
                this._resZone.y = this._h * (0.28 + Math.random() * 0.44);
            }
        }

        // Wandering Ink Sentinel Elite spawning & drifting
        this._sentinelSpawnTimer -= dt;
        if (this._sentinelSpawnTimer <= 0 && !this._boss.active && this._sentinels.length < 2) {
            this._sentinelSpawnTimer = 6.2;
            const fromLeft = Math.random() < 0.5;
            const hp = Math.round(95 * this._zone.hpMult * Math.max(1, this._stats.prestigeMultiplier * 0.8));
            this._sentinels.push({
                x: fromLeft ? 48 : this._w - 48,
                y: this._h * (0.24 + Math.random() * 0.5),
                vx: (fromLeft ? 1 : -1) * (95 + Math.random() * 55),
                vy: (Math.random() - 0.5) * 70,
                hp,
                maxHp: hp,
                radius: 22,
                rot: 0,
                flashTimer: 0,
                rewardPrimary: 28 * this._zone.rewardMult,
                rewardSecondary: 14 * this._zone.rewardMult,
            });
        }

        for (let i = this._sentinels.length - 1; i >= 0; i--) {
            const s = this._sentinels[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += dt * 3.4;
            if (s.flashTimer > 0) s.flashTimer -= dt;
            if (s.x < 36 || s.x > this._w - 36) s.vx *= -1;
            if (s.y < 90 || s.y > this._h - 60) s.vy *= -1;
        }
    }

    private _damageSentinelsInRadius(px: number, py: number, reach: number, dmg: number): void {
        for (let i = this._sentinels.length - 1; i >= 0; i--) {
            const s = this._sentinels[i];
            const dx = s.x - px;
            const dy = s.y - py;
            if (dx * dx + dy * dy <= (reach + s.radius) ** 2) {
                s.hp -= dmg;
                s.flashTimer = 0.08;
                this._audio.playHit(this._combo, true);
                if (s.hp <= 0) {
                    const sx = s.x;
                    const sy = s.y;
                    this._sentinels.splice(i, 1);
                    this._targetsBroken += 1;
                    this._specialsBroken += 1;
                    this._combo += 5;
                    this._comboDecay = this._comboMaxDecay;
                    if (this._combo > this._peakCombo) this._peakCombo = this._combo;
                    this._audio.playShatter(this._combo, true);
                    this._shake.addTrauma(0.35);
                    this._spawnRipple(sx, sy, 115, '#D4A024', true);
                    this._floatTexts.spawn('✦ 斩杀剑傀 +5连击!', sx, sy - 20, '#E03C28', 22, true, '#FFFFFF');
                    for (let k = 0; k < 6; k++) this._spawnOrb(sx, sy, 'primary', (s.rewardPrimary * this._stats.dropMultiplier) / 6);
                    for (let k = 0; k < 3; k++) this._spawnOrb(sx, sy, 'secondary', (s.rewardSecondary * this._stats.dropMultiplier) / 3);
                    this._spawnOrb(sx, sy, 'rare', 1);
                }
            }
        }
    }

    private _triggerInRunEvent(slot: number): void {
        const isGoldRain = slot === 0 ? Math.random() < 0.55 : Math.random() < 0.45;
        if (isGoldRain) {
            const count = this._stats.flags.has('rich_events') ? 10 : 7;
            const cx = this._w * 0.5;
            const cy = this._h * 0.5;
            const ringR = Math.min(this._w, this._h) * 0.28;
            for (let i = 0; i < count; i++) {
                const a = (Math.PI * 2 * i) / count + Math.random() * 0.2;
                const b = this._blockPool.acquire();
                b.kind = 'gold_seal';
                b.hp = Math.round((22 + this._waveIndex * 10) * Math.max(1, this._stats.prestigeMultiplier * 0.7));
                b.maxHp = b.hp;
                b.size = 38;
                b.radius = 21;
                b.primaryValue = 16;
                b.secondaryValue = 5;
                b.rareChance = 0.35;
                b.x = cx + Math.cos(a) * ringR;
                b.y = cy + Math.sin(a) * ringR;
                b.spawnDelay = i * 0.03;
                b.spawnAge = -b.spawnDelay;
                this._blocks.push(b);
            }
            this._audio.playWaveClear();
            this._pendingFlash = '#EAB938';
            this._pendingBanner = '✦ 奇遇 · 金印天降！';
            this._spawnRipple(cx, cy, ringR + 40, '#D4A024', true);
        } else {
            this._resonanceTimer = 5.0;
            this._audio.playOverdrive();
            this._pendingFlash = '#E03C28';
            this._pendingBanner = '⚔ 奇遇 · 剑意共鸣 (暴击+40% 5秒)';
            this._spawnRipple(this._auraX, this._auraY, 180, '#E03C28', true);
        }
    }

    private _rollDamage(baseMult = 1): { dmg: number; isCrit: boolean } {
        const overdriveBoost = this._overdriveTimer > 0 ? 1.8 : 1;
        const resonanceBoost = (this._resonanceTimer > 0 ? 1.35 : 1) * (this._inResonanceZone ? 1.45 : 1);
        const focusBoost = this._focusActive ? 1.2 : 1;
        const critChance =
            this._stats.critChance +
            (this._overdriveTimer > 0 ? 0.35 : 0) +
            (this._resonanceTimer > 0 ? 0.4 : 0) +
            (this._inResonanceZone ? 0.3 : 0);
        const isCrit = Math.random() < critChance;
        const comboBonus = 1 + Math.min(1.8, this._combo * 0.016);
        const dmg =
            this._stats.damage *
            baseMult *
            overdriveBoost *
            resonanceBoost *
            focusBoost *
            comboBonus *
            (isCrit ? this._stats.critMultiplier : 1);
        return { dmg, isCrit };
    }

    private _applyAuraContactDamage(): void {
        const r = this._stats.auraRadius;
        for (const b of this._blocks.slice()) {
            const idx = this._blocks.indexOf(b);
            if (idx < 0) continue;
            const dx = b.x - this._auraX;
            const dy = b.y - this._auraY;
            const reach = r + b.radius;
            if (dx * dx + dy * dy <= reach * reach) {
                const { dmg, isCrit } = this._rollDamage(0.58);
                this._damageBlock(idx, dmg, isCrit, dx, dy);
            }
        }
        const { dmg: sentDmg } = this._rollDamage(0.95 * this._eliteDmgMult);
        this._damageSentinelsInRadius(this._auraX, this._auraY, r + 28, sentDmg);
        if (this._boss.active && !this._bossDefeated) {
            this._damageBossAtPoint(this._auraX, this._auraY, r, 0.72);
        }
    }

    private _updateSwords(dt: number): void {
        const speedMult = (this._overdriveTimer > 0 ? 1.85 : 1) * (this._focusActive ? 1.38 : 1);
        const spinSpeed = this._stats.autoSpeed * speedMult;
        const radiusTighten = this._focusActive ? 0.82 : 1.0;

        for (let i = 0; i < this._swords.length; i++) {
            const sw = this._swords[i];
            const dir = sw.ringIndex === 0 ? 1 : -1;
            sw.orbitAngle += spinSpeed * dir * dt;
            sw.lungeCooldown = Math.max(0, sw.lungeCooldown - dt);

            const homeX = this._auraX + Math.cos(sw.orbitAngle) * sw.orbitRadius * radiusTighten + this._auraVx * 0.03;
            const homeY = this._auraY + Math.sin(sw.orbitAngle) * sw.orbitRadius * radiusTighten + this._auraVy * 0.03;

            const prevX = sw.x;
            const prevY = sw.y;

            if (sw.lungeTimer > 0) {
                sw.lungeTimer -= dt;
                sw.x += (sw.lungeTargetX - sw.x) * Math.min(1, dt * 26);
                sw.y += (sw.lungeTargetY - sw.y) * Math.min(1, dt * 26);
            } else {
                sw.x += (homeX - sw.x) * Math.min(1, dt * 16);
                sw.y += (homeY - sw.y) * Math.min(1, dt * 16);
            }

            if (Math.hypot(sw.x - prevX, sw.y - prevY) > 0.4) {
                sw.rotation = Math.atan2(sw.y - prevY, sw.x - prevX);
            }
            sw.pushTrail(sw.x, sw.y, this._overdriveTimer > 0 ? 14 : 10);

            if (sw.lungeCooldown <= 0) {
                const strikeRange = this._stats.auraRadius + (this._focusActive ? 145 : 102);
                let hitIndex = -1;
                let bestScore = Infinity;

                // Focus command prioritizes blocks nearest the player's cursor!
                const refX = this._focusActive ? this._auraX : sw.x;
                const refY = this._focusActive ? this._auraY : sw.y;
                const range2 = strikeRange * strikeRange;

                for (let bIdx = 0; bIdx < this._blocks.length; bIdx++) {
                    const b = this._blocks[bIdx];
                    const dx = b.x - refX;
                    const dy = b.y - refY;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < range2 && d2 < bestScore) {
                        bestScore = d2;
                        hitIndex = bIdx;
                    }
                }

                if (hitIndex >= 0) {
                    const target = this._blocks[hitIndex];
                    const dirX = target.x - sw.x;
                    const dirY = target.y - sw.y;
                    const len = Math.max(1, Math.hypot(dirX, dirY));
                    // Overshoot follow-through slash *through* the target!
                    sw.lungeTargetX = target.x + (dirX / len) * 26;
                    sw.lungeTargetY = target.y + (dirY / len) * 26;
                    sw.lungeTimer = 0.085;
                    sw.lungeCooldown = 0.22 / speedMult;

                    const slashAngle = Math.atan2(dirY, dirX);
                    this._spawnSlash(target.x, target.y, slashAngle, 34, sw.isVermilion ? '#E03C28' : '#22252A', 3.4);

                    const { dmg, isCrit } = this._rollDamage(1.0);
                    this._damageBlock(hitIndex, dmg, isCrit, dirX, dirY);

                    // Afterimage Double-Slash (残影二段斩) draws a bold X-slash!
                    if (this._stats.flags.has('double_slash') && hitIndex < this._blocks.length) {
                        if (this._blocks[hitIndex] === target) {
                            this._spawnSlash(target.x, target.y, slashAngle + Math.PI * 0.5, 40, '#E03C28', 4.2);
                            this._damageBlock(hitIndex, dmg * 0.68, true, dirX, dirY);
                        }
                    }
                } else if (this._boss.active && !this._bossDefeated) {
                    const aimPos = this._findBestBossTarget(refX, refY);
                    if (aimPos && this._damageBossAtPoint(sw.x, sw.y, strikeRange * 0.8, 1.0)) {
                        const dx = aimPos.x - sw.x;
                        const dy = aimPos.y - sw.y;
                        const len = Math.max(1, Math.hypot(dx, dy));
                        sw.lungeTargetX = aimPos.x + (dx / len) * 24;
                        sw.lungeTargetY = aimPos.y + (dy / len) * 24;
                        sw.lungeTimer = 0.08;
                        sw.lungeCooldown = 0.2 / speedMult;
                        this._spawnSlash(aimPos.x, aimPos.y, Math.atan2(dy, dx), 40, '#E03C28', 3.6);
                    }
                }
            }
        }
    }

    private _findBestBossTarget(rx: number, ry: number): { x: number; y: number } | null {
        let best: { x: number; y: number } | null = null;
        let bestD2 = Infinity;
        for (const t of this._boss.talismans) {
            if (!t.alive) continue;
            const d2 = (t.x - rx) ** 2 + (t.y - ry) ** 2;
            if (d2 < bestD2) {
                bestD2 = d2;
                best = { x: t.x, y: t.y };
            }
        }
        return best ?? { x: this._boss.x, y: this._boss.y };
    }

    private _damageBlock(index: number, dmg: number, isCrit: boolean, dirX = 0, dirY = 0): void {
        const b = this._blocks[index];
        if (!b) return;
        b.hp -= dmg;
        b.flashTimer = 0.085;

        // Physical impact recoil along strike vector
        const len = Math.max(1, Math.hypot(dirX, dirY));
        const push = isCrit ? 7.5 : 4.2;
        b.recoilX += (dirX / len) * push;
        b.recoilY += (dirY / len) * push;

        // Crisp directional impact sparks
        for (let s = 0; s < (isCrit ? 4 : 2); s++) {
            const a = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 1.4;
            const spd = 110 + Math.random() * 140;
            this._spawnSpark(b.x, b.y, Math.cos(a) * spd, Math.sin(a) * spd, isCrit ? '#E03C28' : '#24272D', isCrit ? 4.5 : 3);
        }

        if (this._stats.flags.has('vermilion_burn')) {
            b.burnTimer = 2.6;
            b.burnDps = Math.max(b.burnDps, this._stats.damage * (0.42 + this._stats.specialPower * 0.24));
        }

        this._audio.playHit(this._combo, isCrit);
        if (isCrit || Math.random() < 0.42) {
            this._floatTexts.spawn(
                `+${Math.max(1, Math.round(dmg))}`,
                b.x,
                b.y - 12,
                isCrit ? '#E03C28' : '#24272D',
                isCrit ? 22 : 16,
                isCrit,
                isCrit ? '#FFF7E8' : ''
            );
        }

        if (b.hp <= 0) {
            this._shatterBlock(index, isCrit);
        }
    }

    private _shatterBlock(index: number, isCrit: boolean): void {
        const b = this._blocks[index];
        if (!b) return;
        const bx = b.x;
        const by = b.y;
        const kind = b.kind;
        const pVal = b.primaryValue * this._stats.dropMultiplier;
        const sVal = b.secondaryValue * this._stats.dropMultiplier;
        const rareChance = b.rareChance;

        this._blocks.splice(index, 1);
        this._blockPool.release(b);

        this._targetsBroken += 1;
        this._combo += 1;
        this._comboDecay = this._comboMaxDecay;
        if (this._combo > this._peakCombo) this._peakCombo = this._combo;

        if (this._stats.comboExtendSec > 0 && this._combo % 4 === 0) {
            this._timeRemaining = Math.min(this._timeMax, this._timeRemaining + this._stats.comboExtendSec);
        }

        const isGold = kind === 'gold_seal';
        const isThunder = kind === 'thunder_rune';
        const isChrono = kind === 'chrono_stone';
        if (isGold || isThunder || isChrono) this._specialsBroken += 1;

        this._audio.playShatter(this._combo, isGold || isThunder || isChrono);
        this._shake.addTrauma(isThunder ? 0.38 : isGold ? 0.32 : isCrit ? 0.16 : 0.09);
        if (isGold) {
            this._time.triggerHitStop(0.03, 0.18);
            this._spawnRipple(bx, by, 68, '#D4A024', true);
        } else if (isThunder) {
            // 4-way cross-screen Thunder Talisman lightning slash!
            this._time.triggerHitStop(0.03, 0.18);
            this._spawnSlash(bx, by, 0, this._w * 0.9, '#0EA5E9', 6);
            this._spawnSlash(bx, by, Math.PI * 0.5, this._h * 0.9, '#0EA5E9', 6);
            this._spawnRipple(bx, by, 105, '#0EA5E9', true);
            this._floatTexts.spawn('⚡ 雷符纵横斩!', bx, by - 22, '#0284C7', 22, true, '#FFFFFF');
            const crossDmg = this._stats.damage * 2.2;
            for (const nb of this._blocks.slice()) {
                const idx = this._blocks.indexOf(nb);
                if (idx < 0) continue;
                if (Math.abs(nb.x - bx) < 34 || Math.abs(nb.y - by) < 34) {
                    this._damageBlock(idx, crossDmg, true, nb.x - bx, nb.y - by);
                }
            }
        } else if (isChrono) {
            // Chrono Hourglass Stone restores +2.5s!
            this._timeRemaining = Math.min(this._timeMax + 5, this._timeRemaining + 2.5);
            this._spawnRipple(bx, by, 92, '#14B8A6', true);
            this._floatTexts.spawn('⏱ 凝时 +2.5s', bx, by - 22, '#0D9488', 22, true, '#FFFFFF');
        } else {
            this._spawnRipple(bx, by, 34, '#22252A', false);
        }

        // Roguelite mutation: killExplosion chain detonation!
        if (this._killExplosion && !isThunder) {
            const exR = 68 + this._stats.aoeRadius * 0.5;
            this._spawnRipple(bx, by, exR, '#F59E0B', false);
            const exDmg = this._stats.damage * 0.9;
            for (const nb of this._blocks.slice()) {
                const idx = this._blocks.indexOf(nb);
                if (idx < 0) continue;
                const dx = nb.x - bx;
                const dy = nb.y - by;
                if (dx * dx + dy * dy <= exR * exR) {
                    this._damageBlock(idx, exDmg, false, dx, dy);
                }
            }
        }

        // Ink splatter shards
        const shardCount = isGold ? 14 : 8;
        for (let i = 0; i < shardCount; i++) {
            const sh = this._shardPool.acquire();
            const a = Math.random() * Math.PI * 2;
            const spd = 95 + Math.random() * 215;
            sh.x = bx;
            sh.y = by;
            sh.vx = Math.cos(a) * spd;
            sh.vy = Math.sin(a) * spd;
            sh.size = 4 + Math.random() * 6.5;
            sh.color = isGold && i % 2 === 0 ? '#D4A024' : i % 4 === 0 ? '#E03C28' : '#22252A';
            sh.rotation = Math.random() * Math.PI * 2;
            sh.spin = (Math.random() - 0.5) * 12;
            sh.maxLife = 0.36 + Math.random() * 0.28;
            this._shards.push(sh);
        }

        // Spirit Orbs
        const orbCount = isGold ? 6 : 2;
        for (let i = 0; i < orbCount; i++) {
            this._spawnOrb(bx, by, 'primary', pVal / orbCount);
        }
        if (sVal >= 1) this._spawnOrb(bx, by, 'secondary', sVal);
        if (Math.random() < rareChance) {
            this._spawnOrb(bx, by, 'rare', 1);
            this._floatTexts.spawn('+1 金印', bx, by - 20, '#D4A024', 21, true, '#22252A');
        }

        // Ink Burst Ripple (墨爆涟漪)
        if (isGold && this._stats.flags.has('ink_ripple')) {
            const aoeR = 92 + this._stats.aoeRadius;
            this._spawnRipple(bx, by, aoeR, '#E03C28', true);
            const aoeDmg = this._stats.damage * 1.5;
            for (const nb of this._blocks.slice()) {
                const idx = this._blocks.indexOf(nb);
                if (idx < 0) continue;
                const dx = nb.x - bx;
                const dy = nb.y - by;
                if (dx * dx + dy * dy <= aoeR * aoeR) {
                    this._damageBlock(idx, aoeDmg, false, dx, dy);
                }
            }
        }
    }

    private _damageBossAtPoint(px: number, py: number, reach: number, mult: number): boolean {
        let hitAny = false;
        const pierceMult = this._stats.flags.has('boss_pierce') ? 1.4 : 1;

        for (const tal of this._boss.talismans) {
            if (!tal.alive) continue;
            const dx = tal.x - px;
            const dy = tal.y - py;
            const r = reach + 28;
            if (dx * dx + dy * dy <= r * r) {
                const { dmg, isCrit } = this._rollDamage(mult * pierceMult);
                tal.hp -= dmg;
                tal.flashTimer = 0.09;
                const len = Math.max(1, Math.hypot(dx, dy));
                tal.recoilX += (dx / len) * 6;
                tal.recoilY += (dy / len) * 6;
                hitAny = true;
                this._audio.playHit(this._combo, isCrit);
                this._spawnSpark(tal.x, tal.y, (dx / len) * 140, (dy / len) * 140, '#E03C28', 4.5);
                if (tal.hp <= 0) {
                    tal.alive = false;
                    this._targetsBroken += 1;
                    this._combo += 5;
                    this._comboDecay = this._comboMaxDecay;
                    this._shake.addTrauma(0.45);
                    this._time.triggerHitStop(0.05, 0.14);
                    this._pendingFlash = '#E03C28';
                    this._audio.playShatter(this._combo, true);
                    this._spawnRipple(tal.x, tal.y, 130, '#E03C28', true);
                    this._floatTexts.spawn('封印破除！', tal.x, tal.y - 22, '#E03C28', 23, true, '#FFFFFF');
                    for (let k = 0; k < 8; k++) {
                        this._spawnOrb(tal.x, tal.y, 'primary', 8 * this._stats.dropMultiplier);
                    }
                    // Last shield broken -> 4-second Exposed Vulnerability Window (2.5x damage)!
                    if (this._boss.talismans.every((t) => !t.alive)) {
                        this._bossVulnTimer = 4.0;
                        this._pendingBanner = '✦ 封印全破 · 4秒弱点暴露 ×2.5 伤害！';
                        this._pendingFlash = '#EAB938';
                        this._spawnRipple(this._boss.x, this._boss.y, 210, '#EAB938', true);
                    }
                }
            }
        }

        const dx = this._boss.x - px;
        const dy = this._boss.y - py;
        const coreReach = reach + this._boss.coreRadius;
        if (dx * dx + dy * dy <= coreReach * coreReach) {
            const aliveShields = this._boss.talismans.filter((t) => t.alive).length;
            const vulnMult = this._bossVulnTimer > 0 ? 2.5 : 1.0;
            const shieldMitigation = aliveShields > 0 ? this._boss.shieldMitigation : vulnMult;
            const { dmg, isCrit } = this._rollDamage(mult * pierceMult * shieldMitigation);
            this._boss.hp -= dmg;
            this._boss.flashTimer = 0.085;
            const len = Math.max(1, Math.hypot(dx, dy));
            this._boss.recoilX += (dx / len) * 5;
            this._boss.recoilY += (dy / len) * 5;
            hitAny = true;
            this._combo += 1;
            this._comboDecay = this._comboMaxDecay;
            if (this._combo > this._peakCombo) this._peakCombo = this._combo;
            this._audio.playHit(this._combo, isCrit);
            if (Math.random() < 0.45) {
                this._floatTexts.spawn(
                    aliveShields > 0 ? `护盾 -${Math.round(dmg)}` : `-${Math.round(dmg)}`,
                    this._boss.x + (Math.random() - 0.5) * 44,
                    this._boss.y - 30,
                    aliveShields > 0 ? '#6D675B' : '#E03C28',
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
                this._pendingFlash = '#EAB938';
                this._spawnRipple(this._boss.x, this._boss.y, 290, '#D4A024', true);
            }
        }
        return hitAny;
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
        sh.maxLife = 0.2;
        this._shards.push(sh);
    }

    private _spawnSlash(x: number, y: number, angle: number, length: number, color: string, thickness: number): void {
        const sl = this._slashPool.acquire();
        sl.x = x;
        sl.y = y;
        sl.rotation = angle;
        sl.length = length;
        sl.color = color;
        sl.thickness = thickness;
        this._slashes.push(sl);
    }

    private _spawnOrb(x: number, y: number, kind: 'primary' | 'secondary' | 'rare', value: number): void {
        const orb = this._orbPool.acquire();
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 115;
        orb.x = x;
        orb.y = y;
        orb.vx = Math.cos(a) * spd;
        orb.vy = Math.sin(a) * spd;
        orb.kind = kind;
        orb.value = value;
        this._orbs.push(orb);
    }

    private _spawnRipple(x: number, y: number, maxRadius: number, color: string, filledBurst: boolean): void {
        const rp = this._ripplePool.acquire();
        rp.x = x;
        rp.y = y;
        rp.maxRadius = maxRadius;
        rp.color = color;
        rp.filledBurst = filledBurst;
        this._ripples.push(rp);
    }

    private _updateParticlesAndOrbs(dt: number): void {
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
            sh.vx *= Math.pow(0.06, dt);
            sh.vy *= Math.pow(0.06, dt);
            sh.rotation += sh.spin * dt;
        }

        for (let i = this._slashes.length - 1; i >= 0; i--) {
            this._slashes[i].life += dt;
            if (this._slashes[i].life >= this._slashes[i].maxLife) {
                const sl = this._slashes[i];
                this._slashes.splice(i, 1);
                this._slashPool.release(sl);
            }
        }

        for (let i = this._ripples.length - 1; i >= 0; i--) {
            const rp = this._ripples[i];
            rp.life += dt;
            if (rp.life >= rp.maxLife) {
                this._ripples.splice(i, 1);
                this._ripplePool.release(rp);
            }
        }

        const magR = this._stats.flags.has('vortex_magnet')
            ? Math.max(this._w, this._h)
            : this._stats.magnetRadius * (this._focusActive ? 1.25 : 1);
        const magR2 = magR * magR;

        for (let i = this._orbs.length - 1; i >= 0; i--) {
            const o = this._orbs[i];
            o.age += dt;
            const dx = this._auraX - o.x;
            const dy = this._auraY - o.y;
            const d2 = dx * dx + dy * dy;

            if (d2 <= magR2 || o.age > 0.72) o.magnetized = true;
            if (o.magnetized) {
                const dist = Math.max(1, Math.sqrt(d2));
                const pull = 680 + o.age * 420;
                const nx = dx / dist;
                const ny = dy / dist;
                o.vx += (nx * pull - ny * 190 - o.vx) * Math.min(1, dt * 12);
                o.vy += (ny * pull + nx * 190 - o.vy) * Math.min(1, dt * 12);
                o.pushTail(o.x, o.y);
            } else {
                o.vx *= Math.pow(0.14, dt);
                o.vy *= Math.pow(0.14, dt);
            }

            o.x += o.vx * dt;
            o.y += o.vy * dt;

            if (d2 <= 30 * 30) {
                if (o.kind === 'primary') this._earnedPrimary += o.value;
                else if (o.kind === 'secondary') this._earnedSecondary += o.value;
                else this._earnedRare += o.value;
                this._pickupStreak += 1;
                if (this._pickupStreak % 3 === 0) this._audio.playPickup(this._pickupStreak);
                this._orbs.splice(i, 1);
                this._orbPool.release(o);
            }
        }
    }

    private _render(): void {
        this._shaderTime += 0.0167;
        const odRatio = this._overdriveTimer > 0 ? 1 : 0;
        const resRatio = this._resonanceTimer > 0 || this._inResonanceZone ? 1 : 0;
        const hasSprites = this._textures.has('block_ink');

        // 0. Update Real-Time GLSL 2D Shaders (BackdropFlow2D, ShockwaveRing2D, EnergyAura2D)
        if (this._bgMat) {
            this._bgMat.setFloat('u_time', this._shaderTime);
            this._bgMat.setVector4('u_params', new Laya.Vector4(0, odRatio, this._focusCharge, this._boss.active ? 0.85 : 0));
            this._bgMat.setVector4('u_cursor', new Laya.Vector4(this._auraX / Math.max(1, this._w), this._auraY / Math.max(1, this._h), 0.19, 0.65));
            this._bgMat.setVector4('u_zoneTint', GameShaders2D.hexToVec4(this._zone.bgColor, this._zone.index > 0 ? 0.24 : 0.04));
            this._bgMat.setVector4('u_accentCol', GameShaders2D.hexToVec4(this._zone.accentTint, 1));
        }

        const zg = this._zoneShaderLayer.graphics;
        zg.clear();
        if (this._zoneMat && this._whiteTex) {
            this._zoneMat.setFloat('u_time', this._shaderTime);
            this._zoneMat.setVector4('u_params', new Laya.Vector4(2, 8, this._inResonanceZone ? 2.8 : 1.5, this._inResonanceZone ? 0.28 : 0.12));
            this._zoneMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#D4A024', this._inResonanceZone ? 0.92 : 0.72));
            this._zoneMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#E03C28', 1.0));
            if (this._resZone.active) {
                const rr = this._resZone.radius * 1.18;
                zg.drawTexture(this._whiteTex, this._resZone.x - rr, this._resZone.y - rr, rr * 2, rr * 2);
            }
            if (this._boss.active && !this._bossDefeated && this._boss.talismans.some((t) => t.alive)) {
                const sr = this._boss.shieldRadius * 1.15;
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
                this._domainMat.setVector4('u_params', new Laya.Vector4(0, intensity, 16, this._domainTimer / 5.0));
                this._domainMat.setVector4('u_colorA', GameShaders2D.hexToVec4('#E03C28', 0.78));
                this._domainMat.setVector4('u_colorB', GameShaders2D.hexToVec4('#FDE047', 1.0));
                dg.drawTexture(this._whiteTex, this._domainX - domR, this._domainY - domR, domR * 2, domR * 2);
            }
            this._textures.drawSprite(dg, 'vfx_domain', this._domainX, this._domainY, domR * 1.65, domR * 1.65, this._shaderTime * 0.7, intensity * 0.55);
        }

        const ag = this._auraShaderLayer.graphics;
        ag.clear();
        const auraR = this._stats.auraRadius * (this._focusActive ? 0.9 : 1);
        if (this._auraMat && this._whiteTex) {
            this._auraMat.setFloat('u_time', this._shaderTime);
            this._auraMat.setVector4('u_params', new Laya.Vector4(0, this._focusCharge, odRatio, resRatio));
            this._auraMat.setVector4('u_primaryCol', GameShaders2D.hexToVec4('#E03C28', 0.78));
            this._auraMat.setVector4('u_hotCol', GameShaders2D.hexToVec4('#EAB938', 1.0));
            const quadR = auraR * 1.24;
            ag.drawTexture(this._whiteTex, this._auraX - quadR, this._auraY - quadR, quadR * 2, quadR * 2);
        }

        // 1. Blocks, Ambient Motes & Bagua Boss
        const bg = this._blockLayer.graphics;
        bg.clear();

        for (const m of this._motes) {
            bg.drawCircle(m.x, m.y, m.r, 'rgba(34, 37, 42, 0.08)');
        }

        // Fallback Resonance Zone circle when WebGL shader is inactive
        if (this._resZone.active && !this._zoneMat) {
            const pulse = 1 + Math.sin(this._auraSpin * 2.5) * 0.06;
            bg.drawCircle(
                this._resZone.x,
                this._resZone.y,
                this._resZone.radius * pulse,
                this._inResonanceZone ? 'rgba(234,185,56,0.22)' : 'rgba(234,185,56,0.1)',
                '#D4A024',
                this._inResonanceZone ? 3.2 : 1.8
            );
            bg.drawCircle(this._resZone.x, this._resZone.y, this._resZone.radius * 0.65, null, 'rgba(224,60,40,0.35)', 1.2);
        }

        for (let i = 0; i < this._blocks.length; i++) {
            const b = this._blocks[i];
            if (b.spawnAge < 0) continue;
            const popT = Math.min(1, b.spawnAge / 0.22);
            const popScale = popT < 0.7 ? (popT / 0.7) * 1.12 : 1.12 - ((popT - 0.7) / 0.3) * 0.12;
            const drawSize = b.size * popScale;
            const half = drawSize * 0.5;
            const cx = b.x + b.recoilX;
            const cy = b.y + b.recoilY;

            const texKey =
                b.kind === 'gold_seal'
                    ? 'block_gold'
                    : b.kind === 'heavy_ink'
                    ? 'block_heavy'
                    : b.kind === 'thunder_rune'
                    ? 'block_thunder'
                    : b.kind === 'chrono_stone'
                    ? 'block_chrono'
                    : 'block_ink';

            if (hasSprites && this._textures.drawSprite(bg, texKey, cx, cy, drawSize * 1.26, drawSize * 1.26, 0, 1, b.flashTimer > 0 ? '#FFF7E8' : null)) {
                if (b.burnTimer > 0) {
                    bg.drawRoundRect(cx - half, cy - half, drawSize, drawSize, 6, 6, 6, 6, null, '#E03C28', 2.2);
                }
            } else {
                const x = cx - half;
                const y = cy - half;
                bg.drawRoundRect(x + 2, y + 3, drawSize, drawSize, 5, 5, 5, 5, 'rgba(34,37,42,0.14)');
                const fill =
                    b.flashTimer > 0
                        ? '#FFF7E8'
                        : b.kind === 'thunder_rune'
                        ? '#164E63'
                        : b.kind === 'chrono_stone'
                        ? '#115E59'
                        : b.kind === 'heavy_ink'
                        ? '#16181D'
                        : '#24272D';
                const stroke =
                    b.burnTimer > 0
                        ? '#E03C28'
                        : b.kind === 'thunder_rune'
                        ? '#38BDF8'
                        : b.kind === 'chrono_stone'
                        ? '#2DD4BF'
                        : b.kind === 'gold_seal'
                        ? '#EAB938'
                        : '#111317';
                bg.drawRoundRect(x, y, drawSize, drawSize, 5, 5, 5, 5, fill, stroke, b.kind !== 'ink' ? 2.4 : 1.4);
            }

            const dmgRatio = 1 - b.hp / Math.max(1, b.maxHp);
            if (dmgRatio > 0.22) {
                const crackColor = b.kind === 'gold_seal' ? '#FEF08A' : '#F6F2E7';
                bg.drawLine(cx - half * 0.6, cy - half * 0.4, cx, cy, crackColor, 1.5);
                if (dmgRatio > 0.5) {
                    bg.drawLine(cx, cy, cx + half * 0.58, cy + half * 0.52, crackColor, 1.5);
                    bg.drawLine(cx, cy, cx + half * 0.35, cy - half * 0.55, crackColor, 1.2);
                }
            }
        }

        // Interactive Ancient Spirit Bell (镇魂古钟)
        if (this._bell.active) {
            const bp = 1 + Math.sin(this._shaderTime * 5) * 0.06;
            if (!this._textures.drawSprite(bg, 'shrine_bell', this._bell.x, this._bell.y, 68 * bp, 68 * bp)) {
                bg.drawCircle(this._bell.x, this._bell.y, 26 * bp, 'rgba(234,185,56,0.28)', '#D4A024', 2.4);
            }
            bg.drawCircle(this._bell.x, this._bell.y, 32, null, '#EAB938', 1.5);
        }

        // Wandering Ink Sentinels (游走剑傀)
        for (const s of this._sentinels) {
            if (!this._textures.drawSprite(bg, 'sentinel', s.x, s.y, s.radius * 3.1, s.radius * 3.1, s.rot, 1, s.flashTimer > 0 ? '#FFFFFF' : null)) {
                const pts: number[] = [];
                for (let k = 0; k < 4; k++) {
                    const a = s.rot + (Math.PI / 2) * k;
                    pts.push(Math.cos(a) * s.radius, Math.sin(a) * s.radius);
                }
                bg.drawCircle(s.x, s.y, s.radius + 6, 'rgba(224,60,40,0.16)');
                bg.drawPoly(s.x, s.y, pts, s.flashTimer > 0 ? '#FFFFFF' : '#1E1B22', '#E03C28', 2.6);
                bg.drawCircle(s.x, s.y, 6, '#EAB938');
            }
        }

        if (this._boss.active && !this._bossDefeated) {
            this._renderBoss(bg);
        }

        // 2. FX Ripples, Calligraphic Slash Textures & Shards
        const fg = this._fxLayer.graphics;
        fg.clear();
        for (let i = 0; i < this._ripples.length; i++) {
            const rp = this._ripples[i];
            const t = rp.life / rp.maxLife;
            const r = rp.maxRadius * (0.14 + 0.86 * (1 - Math.pow(1 - t, 2)));
            if (rp.filledBurst && t < 0.38) {
                this._textures.drawSprite(fg, 'vfx_glow', rp.x, rp.y, r * 1.9, r * 1.9, 0, (1 - t) * 0.5, rp.color);
            }
            fg.drawCircle(rp.x, rp.y, r, null, rp.color, Math.max(1, (1 - t) * 5));
        }

        // Converging Golden Weak-Point Ring (破绽一闪靶心)
        if (this._weakPoint.active) {
            const wp = this._weakPoint;
            fg.drawCircle(wp.x, wp.y, wp.radius, 'rgba(250,204,21,0.14)', '#F59E0B', 3.4);
            fg.drawCircle(wp.x, wp.y, 18, null, '#E03C28', 2.4);
            fg.drawLine(wp.x - 10, wp.y, wp.x + 10, wp.y, '#E03C28', 2.2);
            fg.drawLine(wp.x, wp.y - 10, wp.x, wp.y + 10, '#E03C28', 2.2);
        }

        // Incoming Crimson Enemy Ink Orbs & Reflected Golden Counter-Swords!
        for (const orb of this._enemyOrbs) {
            const col = orb.parried ? '#FACC15' : '#DC2626';
            const outer = orb.parried ? 'rgba(250,204,21,0.38)' : 'rgba(220,38,38,0.32)';
            fg.drawLine(orb.x, orb.y, orb.x - orb.vx * 0.09, orb.y - orb.vy * 0.09, col, orb.parried ? 6 : 4);
            fg.drawCircle(orb.x, orb.y, orb.radius + 9, outer, '#FDE047', 1.8);
            fg.drawCircle(orb.x, orb.y, orb.radius, col, '#FFFFFF', 2.4);
        }

        // Active Flash-Dash Parry Golden Aura
        if (this._parryTimer > 0) {
            fg.drawCircle(this._auraX, this._auraY, 118, 'rgba(250,204,21,0.16)', '#FACC15', 4.0);
        }

        // Textured calligraphic sword slash arcs
        for (let i = 0; i < this._slashes.length; i++) {
            const sl = this._slashes[i];
            const t = 1 - sl.life / sl.maxLife;
            const len = sl.length * (0.85 + 0.35 * (1 - t));
            if (!this._textures.drawSprite(fg, 'vfx_slash', sl.x, sl.y, len * 1.4, Math.max(22, sl.thickness * 7.5), sl.rotation, t * 0.92, sl.color)) {
                const cos = Math.cos(sl.rotation);
                const sin = Math.sin(sl.rotation);
                const half = len * 0.5;
                fg.drawLine(sl.x - cos * half, sl.y - sin * half, sl.x + cos * half, sl.y + sin * half, sl.color, Math.max(1, sl.thickness * t));
            }
        }

        for (let i = 0; i < this._shards.length; i++) {
            const sh = this._shards[i];
            const fade = 1 - sh.life / sh.maxLife;
            if (sh.isSpark) {
                fg.drawLine(sh.x, sh.y, sh.x - sh.vx * 0.035, sh.y - sh.vy * 0.035, sh.color, Math.max(1, sh.size * 0.55 * fade));
            } else {
                const sz = sh.size * (0.4 + 0.6 * fade);
                const c = Math.cos(sh.rotation) * sz;
                const s = Math.sin(sh.rotation) * sz;
                fg.drawPoly(sh.x, sh.y, [c, s, -s * 0.72, c * 0.72, -c, -s * 0.45], sh.color);
            }
        }

        // 3. Spirit Orbs with Shimmering Comet Tails & Glossy Orb Sprites
        const og = this._orbLayer.graphics;
        og.clear();
        for (let i = 0; i < this._orbs.length; i++) {
            const o = this._orbs[i];
            if (o.tail.length >= 2 && o.kind === 'primary') {
                const pts: number[] = [];
                for (let k = 0; k < o.tail.length; k++) pts.push(o.tail[k].x, o.tail[k].y);
                pts.push(o.x, o.y);
                og.drawLines(0, 0, pts, 'rgba(234,185,56,0.45)', 2.2);
            }
            const orbSz = o.kind === 'rare' ? 22 : o.kind === 'primary' ? 15 : 13;
            const orbTint = o.kind === 'rare' ? '#E03C28' : o.kind === 'secondary' ? '#334155' : null;
            if (!this._textures.drawSprite(og, 'orb', o.x, o.y, orbSz, orbSz, 0, 1, orbTint)) {
                if (o.kind === 'primary') og.drawCircle(o.x, o.y, 4.4, '#EAB938', '#FFFBEB', 1.1);
                else if (o.kind === 'secondary') og.drawCircle(o.x, o.y, 3.8, '#22252A', '#64748B', 0.8);
                else og.drawCircle(o.x, o.y, 6.6, '#E03C28', '#FDE047', 1.8);
            }
        }

        // 4. Vermilion Sword Aura Core + Tapered Brush Trails + HD Flying Sword Sprites
        const sg = this._swordLayer.graphics;
        sg.clear();

        if (!this._auraMat) {
            sg.drawCircle(this._auraX, this._auraY, auraR, null, this._focusActive ? 'rgba(224,60,40,0.48)' : 'rgba(224,60,40,0.22)', this._focusActive ? 2.4 : 1.6);
        }

        if (this._focusCharge > 0.05) {
            sg.drawCircle(this._auraX, this._auraY, 28 + this._focusCharge * 10, null, this._focusCharge >= 0.98 ? '#EAB938' : '#E03C28', 2.6);
        }

        this._textures.drawSprite(sg, 'vfx_glow', this._auraX, this._auraY, 72, 72, 0, 0.55, '#E03C28');
        sg.drawCircle(this._auraX, this._auraY, 19, '#E03C28', '#F8B4A0', 2.2);
        sg.drawCircle(this._auraX, this._auraY, 11, '#F05A3E', '#FFE4D6', 1.3);

        // Dual sweeping calligraphic brush crescents around vermilion core
        for (let k = 0; k < 2; k++) {
            const a0 = this._auraSpin + k * Math.PI;
            const rArc = auraR * 0.78;
            for (let s = 0; s < 10; s++) {
                const a1 = a0 + s * 0.17;
                const a2 = a0 + (s + 1) * 0.17;
                const taperW = (1 - Math.abs(s - 5) / 5.5) * (k === 0 ? 6 : 4.2);
                sg.drawLine(
                    this._auraX + Math.cos(a1) * rArc,
                    this._auraY + Math.sin(a1) * rArc,
                    this._auraX + Math.cos(a2) * rArc,
                    this._auraY + Math.sin(a2) * rArc,
                    k === 0 ? '#E03C28' : '#22252A',
                    Math.max(1, taperW)
                );
            }
        }

        // Flying swords with calligraphic brush trails + HD sword blade sprites
        for (let i = 0; i < this._swords.length; i++) {
            const sw = this._swords[i];
            const nPts = sw.trail.length;
            if (nPts >= 2) {
                for (let t = 0; t < nPts - 1; t++) {
                    const ratio = (t + 1) / nPts;
                    const p0 = sw.trail[t];
                    const p1 = sw.trail[t + 1];
                    sg.drawLine(
                        p0.x,
                        p0.y,
                        p1.x,
                        p1.y,
                        sw.isVermilion ? 'rgba(224,60,40,0.72)' : 'rgba(34,37,42,0.68)',
                        Math.max(0.8, ratio * (sw.isVermilion ? 4.4 : 3.2))
                    );
                }
            }

            const swordKey = this._stats.flags.has('phoenix_sweep')
                ? 'sword_phoenix'
                : sw.isVermilion
                ? 'sword_vermilion'
                : 'sword_ink';
            if (!this._textures.drawSprite(sg, swordKey, sw.x, sw.y, 44, 18, sw.rotation, 1)) {
                const cos = Math.cos(sw.rotation);
                const sin = Math.sin(sw.rotation);
                const tipX = sw.x + cos * 16;
                const tipY = sw.y + sin * 16;
                const tailX = sw.x - cos * 12;
                const tailY = sw.y - sin * 12;
                const guardX = sw.x - cos * 4;
                const guardY = sw.y - sin * 4;
                sg.drawLine(tailX, tailY, tipX, tipY, sw.isVermilion ? '#B91C1C' : '#181B20', 3.0);
                sg.drawLine(guardX, guardY, tipX, tipY, '#FFFDF7', 0.9);
                sg.drawLine(guardX - sin * 5.5, guardY + cos * 5.5, guardX + sin * 5.5, guardY - cos * 5.5, '#EAB938', 2.2);
            }
        }
    }

    private _renderBoss(g: Laya.Graphics): void {
        const cx = this._boss.x + this._boss.recoilX;
        const cy = this._boss.y + this._boss.recoilY;
        const r = this._boss.coreRadius;
        const aliveShields = this._boss.talismans.filter((t) => t.alive).length;

        if (aliveShields > 0 && !this._zoneMat) {
            g.drawCircle(cx, cy, this._boss.shieldRadius, null, 'rgba(34,37,42,0.38)', 6);
            g.drawCircle(cx, cy, this._boss.shieldRadius - 10, null, 'rgba(224,60,40,0.22)', 1.5);
        }

        if (this._bossVulnTimer > 0) {
            g.drawCircle(cx, cy, r + 16 + Math.sin(this._auraSpin * 4) * 5, 'rgba(250,204,21,0.22)', '#FACC15', 3.4);
        }

        const bossKey = this._boss.tier >= 5 ? 'boss_core_mythic' : 'boss_core';
        if (!this._textures.drawSprite(g, bossKey, cx, cy, r * 2.55, r * 2.55, this._boss.rotAngle * 0.4, 1, this._boss.flashTimer > 0 ? '#FFF7E8' : null)) {
            const sides = Math.min(12, 6 + this._boss.tier * 2);
            const octPts: number[] = [];
            for (let i = 0; i < sides; i++) {
                const a = this._boss.rotAngle * 0.4 + ((Math.PI * 2) / sides) * i;
                octPts.push(Math.cos(a) * r, Math.sin(a) * r);
            }
            g.drawPoly(cx + 4, cy + 5, octPts, 'rgba(34,37,42,0.22)');
            g.drawPoly(cx, cy, octPts, this._boss.flashTimer > 0 ? '#FFF7E8' : '#1A1C21', aliveShields > 0 ? '#E03C28' : '#EAB938', 3.2);
            g.drawCircle(cx, cy, r * 0.56, null, 'rgba(234,185,56,0.45)', 1.6);
        }

        // Spreading bright golden cracks across Boss core as HP drops
        const dmg = 1 - this._boss.hp / Math.max(1, this._boss.maxHp);
        const crackCount = Math.max(1, Math.floor(dmg * 9));
        for (let c = 0; c < crackCount; c++) {
            const a = c * 0.85 + this._boss.rotAngle * 0.4;
            const midX = cx + Math.cos(a + 0.14) * r * 0.48;
            const midY = cy + Math.sin(a + 0.14) * r * 0.48;
            g.drawLine(cx, cy, midX, midY, '#FACC15', 2.8);
            g.drawLine(midX, midY, cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88, '#FEF08A', 2.0);
        }

        // Glowing orbiting vermilion talisman sub-nodes
        for (const tal of this._boss.talismans) {
            if (!tal.alive) continue;
            const tx = tal.x + tal.recoilX;
            const ty = tal.y + tal.recoilY;
            g.drawLine(cx, cy, tx, ty, 'rgba(224,60,40,0.45)', 2.4);
            if (!this._textures.drawSprite(g, 'boss_talisman', tx, ty, 52, 52, tal.angle + Math.PI * 0.5, 1, tal.flashTimer > 0 ? '#FFFFFF' : null)) {
                g.drawCircle(tx, ty, 20, tal.flashTimer > 0 ? '#FFFFFF' : '#E03C28', '#FDE047', 2.2);
                g.drawRect(tx - 5.5, ty - 5.5, 11, 11, '#F6F2E7');
            }
        }
    }

    public dispose(): void {
        this._clearEntities();
        this.container.removeSelf();
        this.container.destroy(true);
    }
}
