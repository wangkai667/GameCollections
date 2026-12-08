/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》 — Commercial v2.0 Deterministic Simulation & Meta Engine.
 * Zero LayaAir runtime dependency -> runs identically in TapTap Android, WeChat/Douyin MiniGame & Node tests.
 */

import {
    canUpgradeSkill,
    createDailyQuests,
    getDailySeedFromDayKey,
    getLabDurationSec,
    getLabSoulCost,
    getRuneCopiesNeeded,
    getTodayDayKey,
    getWorkshopSoulCost,
    isWorldUnlocked,
    LAB_ASSISTANT_GEM_COST,
    LAB_SPEEDUP_SEC,
    MT_ACHIEVEMENT_MAP,
    MT_BOON_MAP,
    MT_BOONS,
    MT_EVOLUTION_MAP,
    MT_EVOLUTIONS,
    MT_LAB_MAP,
    MT_MAX_ASCENSION,
    MT_RUNE_MAP,
    MT_RUNES,
    MT_SEASON_TIERS,
    MT_SKIN_MAP,
    MT_SPIRE_SKIN_MAP,
    MT_UPGRADE_MAP,
    MT_UPGRADES,
    MT_WORKSHOP_MAP,
    MT_WORLDS,
    MtAchievementId,
    MtAutoBuyPreset,
    MtBoonArchetype,
    MtBoonId,
    MtBoonSpec,
    MtBossArchetype,
    MtEvolutionId,
    MtGameMode,
    MtLabId,
    MtProfileData,
    MtRunCheckpoint,
    MtRuneId,
    MtSkillId,
    MtSkinId,
    MtSpireSkinId,
    MtUpgradeId,
    MtUpgradeTab,
    MtWorkshopId,
    MtWorldSpec,
    RUNE_PITY_EPIC_CAP,
    RUNE_PITY_RARE_CAP,
    RUNE_PULL_1_COST,
    RUNE_PULL_5_COST,
    RUNE_SLOT_COSTS,
} from './MageTowerConfig';

// Named Game-Feel & Simulation Constants (zero magic numbers)
export const MT_FIXED_DT = 1 / 60;
export const MT_MAX_FRAME_DT = 0.05;
export const MT_TOWER_RADIUS = 1.65;
export const MT_SPAWN_RADIUS = 17.8;
export const MT_BASE_RANGE = 8.4;
export const MT_MAX_ENEMIES = 72;
export const MT_HITSTOP_BOSS_KILL_SEC = 0.095;
export const MT_HITSTOP_ULT_SEC = 0.045;
export const MT_HITSTOP_CRIT_SEC = 0.028;
export const MT_GUTS_COOLDOWN_SEC = 55;
export const MT_GUTS_INVULN_SEC = 1.35;
export const MT_STREAK_WINDOW_SEC = 1.45;
export const MT_WAVE_SPAWN_SEC = 11.5;
export const MT_WAVE_BREATHER_SEC = 2.1;
export const MT_ULT_METEOR_CD = 16;
export const MT_ULT_FROST_CD = 18;
export const MT_REVIVE_COUNTDOWN_SEC = 6.5;
export const MT_SMITE_CD_SEC = 0.55;
export const MT_OVERDRIVE_DURATION_SEC = 5.5;
export const MT_CRYSTAL_SPAWN_SEC = 13.0;
export const MT_CRYSTAL_LIFE_SEC = 14.0;

export type MtEnemyKind =
    | 'goblin'
    | 'imp'
    | 'caster'
    | 'golem'
    | 'bomber'
    | 'priest'
    | 'slime'
    | 'siege'
    | 'treasure'
    | 'boss';

export type MtBulkMode = 1 | 5 | 99;
export type MtSpeedMode = 1 | 2 | 3;
export type MtTargetPriority = 'closest' | 'strongest' | 'boss' | 'low_hp';

export interface MtFieldCrystal {
    id: number;
    x: number;
    z: number;
    life: number;
    maxLife: number;
    alive: boolean;
    kind: 'mana' | 'gold' | 'obelisk';
}

export interface MtEnemy {
    id: number;
    kind: MtEnemyKind;
    bossArchetype?: MtBossArchetype;
    x: number;
    z: number;
    prevX: number;
    prevZ: number;
    vx: number;
    vz: number;
    yawRad: number;
    hp: number;
    maxHp: number;
    shieldHp: number;
    speed: number;
    damage: number;
    radius: number;
    attackRange: number;
    attackCd: number;
    attackTimer: number;
    attackWindup: number;
    specialTimer: number;
    goldReward: number;
    soulReward: number;
    flashTimer: number;
    hitSquash: number;
    chillTimer: number;
    burnTimer: number;
    burnTickAccum?: number;
    orbHitCd: number;
    phase2: boolean;
    elite: boolean;
    isSplitChild?: boolean;
    bossSlamCounter: number;
    bossSlamWindup: number;
    bossSlamSmiteHits?: number;
    bossCryoArmor?: number;
    orbitDir?: number;
    lifeRemaining?: number;
    alive: boolean;
    wobblePhase: number;
}

export interface MtProjectile {
    id: number;
    fromEnemy: boolean;
    x: number;
    y: number;
    z: number;
    prevX: number;
    prevZ: number;
    vx: number;
    vz: number;
    targetId: number;
    damage: number;
    isCrit: boolean;
    bouncesLeft: number;
    knockbackForce: number;
    colorHex: string;
    life: number;
    alive: boolean;
}

export interface MtBeamFx {
    x: number;
    z: number;
    radius: number;
    timer: number;
    maxTimer: number;
    colorHex: string;
}

export interface MtWaveRingFx {
    radius: number;
    maxRadius: number;
    timer: number;
    maxTimer: number;
    kind: 'flame' | 'frost' | 'guts' | 'boss_slam';
}

export interface MtChainArcFx {
    x1: number;
    z1: number;
    x2: number;
    z2: number;
    timer: number;
    colorHex: string;
}

export interface MtFloatingDrop {
    x: number;
    y: number;
    z: number;
    text: string;
    kind: 'gold' | 'soul' | 'gem' | 'crit' | 'dmg' | 'heal' | 'info';
    timer: number;
    maxTimer: number;
}

export interface MtEdgeThreat {
    angleRad: number;
    timer: number;
    maxTimer: number;
    intensity: number;
}

export interface MtOrbState {
    angle: number;
    x: number;
    z: number;
}

export interface MtDerivedStats {
    damage: number;
    atkSpeed: number;
    critChance: number;
    critFactor: number;
    range: number;
    dmgPerMeter: number;
    multishotChance: number;
    multishotTargets: number;
    bounceChance: number;
    bounceTargets: number;
    maxHp: number;
    regenPerSec: number;
    defensePct: number;
    thornsPct: number;
    thornsCapMult: number;
    knockbackChance: number;
    knockbackForce: number;
    lifestealPct: number;
    goldKillMult: number;
    goldPerWave: number;
    interestRate: number;
    interestCap: number;
    soulMult: number;
    freeUpgradeChance: number;
    waveSkipChance: number;
    spellCdMult: number;
    slowAuraPct: number;
    enemyCountMult: number;
    bossDmgMult: number;
    shieldGainMult: number;
    orbCount: number;
    orbSpeedRad: number;
    orbDamage: number;
}

export interface MtCombatEvent {
    type:
        | 'shoot'
        | 'hit'
        | 'crit'
        | 'kill'
        | 'boss_spawn'
        | 'boss_kill'
        | 'flame_ring'
        | 'meteor'
        | 'frost_dome'
        | 'shatter'
        | 'chain'
        | 'tower_hit'
        | 'guts'
        | 'wave_clear'
        | 'wave_skip'
        | 'boon_ready'
        | 'evolution'
        | 'upgrade'
        | 'smite'
        | 'crystal_spawn'
        | 'crystal_shatter'
        | 'hazard_start'
        | 'hazard_clear'
        | 'treasure_spawn'
        | 'overdrive'
        | 'achievement'
        | 'revive_prompt'
        | 'victory'
        | 'defeat';
    x?: number;
    z?: number;
    value?: number;
    streak?: number;
    label?: string;
    enemyKind?: MtEnemyKind;
    yawRad?: number;
    knockX?: number;
    knockZ?: number;
    achievementIds?: MtAchievementId[];
}

export interface MtRunSummary {
    mode: MtGameMode;
    worldIndex: number;
    ascensionTier: number;
    worldNameZh: string;
    waveReached: number;
    victory: boolean;
    isNewRecord: boolean;
    enemiesSlain: number;
    bossesSlain: number;
    soulsEarned: number;
    gemsEarned: number;
    seasonXpEarned: number;
    goldEarned: number;
    durationSec: number;
    dpsPrimary: number;
    dpsSpells: number;
    dpsOrbsThorns: number;
    evolutionsCount: number;
    rankGrade: 'SS' | 'S' | 'A' | 'B';
    recordCode: string;
    doubledByAd: boolean;
}

export interface MtLeaderboardRow {
    name: string;
    bossKills: number;
    bestWave: number;
    worldTag: string;
    isPlayer: boolean;
}

export interface MtRunePullItem {
    runeId: MtRuneId;
    rarity: 'common' | 'rare' | 'epic';
    isNew: boolean;
    leveledUp: boolean;
    newLevel: number;
}

export interface MtStartRunOptions {
    mode?: MtGameMode;
    ascensionTier?: number;
    dailySeed?: number;
}

const SEEDED_RIVALS: readonly Omit<MtLeaderboardRow, 'isPlayer'>[] = [
    { name: '星穹大贤者', bossKills: 48, bestWave: 42, worldTag: '世界4·飞升2' },
    { name: '冰霜筑城师', bossKills: 31, bestWave: 34, worldTag: '世界3' },
    { name: '复利炼金术士', bossKills: 19, bestWave: 26, worldTag: '世界3' },
    { name: '塔防守夜人', bossKills: 11, bestWave: 18, worldTag: '世界2' },
    { name: '烈焰学徒', bossKills: 5, bestWave: 11, worldTag: '世界1' },
    { name: '初入魔塔', bossKills: 2, bestWave: 6, worldTag: '世界1' },
];

const AUTO_BUY_ORDERS: Record<MtAutoBuyPreset, readonly MtUpgradeId[]> = {
    balanced: ['damage', 'atkSpeed', 'maxHp', 'critChance', 'goldKill', 'defensePct', 'multiBounce', 'regen', 'critFactor', 'thorns', 'lifesteal', 'interest'],
    attack: ['damage', 'atkSpeed', 'critChance', 'critFactor', 'multiBounce', 'range', 'maxHp', 'lifesteal'],
    defense: ['maxHp', 'defensePct', 'regen', 'thorns', 'knockback', 'lifesteal', 'damage', 'atkSpeed'],
    economy: ['goldKill', 'goldWave', 'interest', 'soulBonus', 'freeUpgrade', 'waveSkip', 'damage', 'maxHp'],
};

export function createDetRng(seedInit = 1337): () => number {
    let seed = Math.abs(Math.floor(seedInit)) % 2147483647;
    if (seed <= 0) seed = 1337;
    return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
}

export class MageTowerModel {
    public mode: MtGameMode = 'campaign';
    public worldIndex = 0;
    public ascensionTier = 0;
    public dailySeed = 0;
    public dailyMutatorLabelZh = '';
    public bossRushStage = 0;

    public wave = 1;
    public waveTimer = 0;
    public waveBreatherTimer = 0;
    public inBreather = false;
    public enemiesRemainingToSpawn = 0;
    public spawnAccum = 0;
    public bossSpawnedThisWave = false;
    public eliteSpawnedThisWave = false;
    public treasureSpawnedThisWave = false;
    public activeSynergyTags: string[] = [];

    // World Environmental Hazard State (Sandstorm / Void Rift)
    public hazardActiveTimer = 0;
    public hazardCooldownTimer = 18;
    public hazardActiveLabel = '';

    public gold = 0;
    public totalGoldEarned = 0;
    public soulsEarned = 0;
    public gemsEarned = 0;
    public enemiesSlain = 0;
    public bossesSlain = 0;
    public upgradesBoughtRun = 0;
    public runTimeSec = 0;

    public hp = 220;
    public maxHp = 220;
    public shield = 0;
    public hpTrail = 1;
    public mageYawRad = 0;
    public mageCastRecoil = 0;

    public upgradeLevels: Record<MtUpgradeId, number> = this._createZeroUpgrades();
    public boonStacks: Partial<Record<MtBoonId, number>> = {};
    public evolutions: MtEvolutionId[] = [];
    public pendingBoons: MtBoonSpec[] = [];
    public pendingEvolution: MtEvolutionId | null = null;
    public chosenBoonCount = 0;
    public boonRerollsUsed = 0;

    public readonly enemies: MtEnemy[] = [];
    public readonly projectiles: MtProjectile[] = [];
    public readonly beams: MtBeamFx[] = [];
    public readonly rings: MtWaveRingFx[] = [];
    public readonly chains: MtChainArcFx[] = [];
    public readonly drops: MtFloatingDrop[] = [];
    public readonly edgeThreats: MtEdgeThreat[] = [];
    public readonly orbs: MtOrbState[] = [];
    public readonly events: MtCombatEvent[] = [];

    public speedMode: MtSpeedMode = 1;
    public bulkMode: MtBulkMode = 1;
    public activeTab: MtUpgradeTab = 'attack';
    public targetPriority: MtTargetPriority = 'closest';
    public focusTargetId: number | null = null;
    public manualSmiteCd = 0;
    public overdriveTimer = 0;
    public crystalSpawnTimer = 4.2;
    public readonly crystals: MtFieldCrystal[] = [];
    public crystalsShatteredRun = 0;
    public manualSmitesRun = 0;
    public liveDps = 0;
    private _dpsBucket = 0;
    private _dpsSampleTimer = 0;
    private _autoBuyTimer = 0;
    private _autoBuyCursor = 0;

    public shootCooldown = 0;
    public flameRingTimer = 2.0;
    public skyMeteorTimer = 3.2;
    public frostDomeTimer = 5.0;
    public ultMeteorCd = 0;
    public ultFrostCd = 0;

    public hitstopTimer = 0;
    public gutsCooldown = 0;
    public gutsInvulnTimer = 0;
    public gutsUsedCount = 0;
    public killStreak = 0;
    public killStreakTimer = 0;
    public maxKillStreak = 0;
    public reviveUsed = false;
    public awaitingRevive = false;
    public reviveCountdown = 0;
    public runOver = false;
    public summary: MtRunSummary | null = null;

    // Damage breakdown
    public dmgFromPrimary = 0;
    public dmgFromSpells = 0;
    public dmgFromOrbsThorns = 0;

    private _ddaPressure = 0;
    private _microHitstopCd = 0;
    private _detonationDepth = 0;
    private _nextId = 1;
    private _profileRef: MtProfileData | null = null;
    private _cachedStats!: MtDerivedStats;
    private _statsDirty = true;
    private _dailyRng: (() => number) | null = null;

    constructor() {
        this._cachedStats = this._computeDerivedStats(null);
    }

    private _createZeroUpgrades(): Record<MtUpgradeId, number> {
        return Object.fromEntries(MT_UPGRADES.map((u) => [u.id, 0])) as Record<MtUpgradeId, number>;
    }

    public get worldSpec(): MtWorldSpec {
        const idx = this.mode === 'boss_rush' ? Math.min(3, this.bossRushStage) : this.worldIndex;
        return MT_WORLDS[idx] ?? MT_WORLDS[0];
    }

    public get stats(): MtDerivedStats {
        if (this._statsDirty) {
            this._cachedStats = this._computeDerivedStats(this._profileRef);
            this._statsDirty = false;
        }
        return this._cachedStats;
    }

    public markStatsDirty(): void {
        this._statsDirty = true;
    }

    public hasEvolution(id: MtEvolutionId): boolean {
        return this.evolutions.includes(id);
    }

    public getActiveBoss(): MtEnemy | null {
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (e.alive && e.kind === 'boss') return e;
        }
        return null;
    }

    public getAliveEnemyCount(): number {
        let n = 0;
        for (let i = 0; i < this.enemies.length; i++) {
            if (this.enemies[i].alive) n++;
        }
        return n;
    }

    public startRun(
        profile: MtProfileData,
        worldIndex: number,
        rng: () => number = Math.random,
        opts?: MtStartRunOptions
    ): void {
        this._profileRef = profile;
        this.mode = opts?.mode ?? 'campaign';
        this.worldIndex = Math.max(0, Math.min(MT_WORLDS.length - 1, worldIndex));
        this.ascensionTier =
            this.mode === 'campaign'
                ? Math.max(0, Math.min(MT_MAX_ASCENSION, opts?.ascensionTier ?? profile.selectedAscension ?? 0))
                : 0;
        this.bossRushStage = 0;
        if (this.mode === 'daily') {
            this.dailySeed = opts?.dailySeed ?? getDailySeedFromDayKey(getTodayDayKey());
            this._dailyRng = createDetRng(this.dailySeed);
            this.worldIndex = this.dailySeed % MT_WORLDS.length;
            this.dailyMutatorLabelZh = this.dailySeed % 2 === 0 ? '疾风狂潮（攻速+25% · 敌速+20%）' : '重甲试炼（暴伤+40% · 敌血+30%）';
        } else {
            this.dailySeed = 0;
            this._dailyRng = null;
            this.dailyMutatorLabelZh = '';
        }

        const runRng = this._dailyRng ?? rng;

        this.wave = 1;
        this.waveTimer = 0;
        this.waveBreatherTimer = 0;
        this.inBreather = false;
        this.bossSpawnedThisWave = false;
        this.eliteSpawnedThisWave = false;
        this.treasureSpawnedThisWave = false;
        this.activeSynergyTags = [];
        this.hazardActiveTimer = 0;
        this.hazardCooldownTimer = 18;
        this.hazardActiveLabel = '';

        this.upgradeLevels = this._createZeroUpgrades();
        this.boonStacks = {};
        this.evolutions = [];
        this.pendingBoons = [];
        this.pendingEvolution = null;
        this.chosenBoonCount = 0;
        this.boonRerollsUsed = 0;

        this.enemies.length = 0;
        this.projectiles.length = 0;
        this.beams.length = 0;
        this.rings.length = 0;
        this.chains.length = 0;
        this.drops.length = 0;
        this.edgeThreats.length = 0;
        this.events.length = 0;
        this.crystals.length = 0;
        this.focusTargetId = null;
        this.manualSmiteCd = 0;
        this.overdriveTimer = 0;
        this.crystalSpawnTimer = 4.2;
        this.crystalsShatteredRun = 0;
        this.manualSmitesRun = 0;
        this.liveDps = 0;
        this._dpsBucket = 0;
        this._dpsSampleTimer = 0;
        this._autoBuyTimer = 0.6;
        this._autoBuyCursor = 0;

        this.totalGoldEarned = 0;
        this.soulsEarned = 0;
        this.gemsEarned = 0;
        this.enemiesSlain = 0;
        this.bossesSlain = 0;
        this.upgradesBoughtRun = 0;
        this.runTimeSec = 0;
        this.dmgFromPrimary = 0;
        this.dmgFromSpells = 0;
        this.dmgFromOrbsThorns = 0;

        this.shootCooldown = 0.2;
        this.flameRingTimer = 1.6;
        this.skyMeteorTimer = 2.8;
        this.frostDomeTimer = 4.2;
        this.ultMeteorCd = 0;
        this.ultFrostCd = 0;

        this.hitstopTimer = 0;
        this._microHitstopCd = 0;
        this._detonationDepth = 0;
        this.gutsCooldown = 0;
        this.gutsInvulnTimer = 0;
        this.gutsUsedCount = 0;
        this.killStreak = 0;
        this.killStreakTimer = 0;
        this.maxKillStreak = 0;
        this.reviveUsed = false;
        this.awaitingRevive = false;
        this.reviveCountdown = 0;
        this.runOver = false;
        this.summary = null;
        this._ddaPressure = 0;

        // Grimoire Mastery grants a starting random boon when unlocked
        const grimLv = profile.skillLevels.grimoire_mastery ?? 0;
        if (grimLv > 0) {
            const pick = MT_BOONS[Math.floor(runRng() * MT_BOONS.length)];
            this.boonStacks[pick.id] = 1;
        }

        const goldFountainLv = profile.skillLevels.gold_fountain ?? 0;
        const spireBonusGold = profile.equippedSpireSkin === 'sun_citadel' ? 30 : 0;
        const bossRushGold = this.mode === 'boss_rush' ? 180 : 0;
        this.gold = 28 + goldFountainLv * 16 + spireBonusGold + bossRushGold;
        this.totalGoldEarned = this.gold;

        this._statsDirty = true;
        const st = this.stats;
        this.maxHp = st.maxHp;
        this.hp = st.maxHp;
        const frostStart = (profile.skillLevels.frost_dome ?? 0) > 0 ? 0.16 : 0;
        const spireShield = profile.equippedSpireSkin === 'glacier_bastion' ? 0.15 : 0;
        this.shield = Math.round(st.maxHp * (frostStart + spireShield) * st.shieldGainMult);
        this.hpTrail = 1;
        this._syncOrbsArray(st.orbCount);
        this._beginWave(1);
    }

    /** Export a compact JSON-safe checkpoint at wave boundaries for seamless mobile resume. */
    public exportCheckpoint(nowMs = Date.now()): MtRunCheckpoint | null {
        if (this.runOver || this.awaitingRevive) return null;
        return {
            version: 1,
            savedAtMs: nowMs,
            mode: this.mode,
            worldIndex: this.worldIndex,
            ascensionTier: this.ascensionTier,
            dailySeed: this.dailySeed,
            wave: this.wave,
            gold: Math.round(this.gold),
            totalGoldEarned: Math.round(this.totalGoldEarned),
            soulsEarned: Math.round(this.soulsEarned),
            gemsEarned: Math.round(this.gemsEarned),
            enemiesSlain: this.enemiesSlain,
            bossesSlain: this.bossesSlain,
            upgradesBoughtRun: this.upgradesBoughtRun,
            runTimeSec: Math.round(this.runTimeSec),
            hp: Math.max(1, Math.round(this.hp)),
            maxHp: Math.round(this.maxHp),
            shield: Math.round(this.shield),
            upgradeLevels: { ...this.upgradeLevels },
            boonStacks: { ...this.boonStacks },
            evolutions: this.evolutions.slice(),
            reviveUsed: this.reviveUsed,
            boonRerollsUsed: this.boonRerollsUsed,
            speedMode: this.speedMode,
            dmgFromPrimary: Math.round(this.dmgFromPrimary),
            dmgFromSpells: Math.round(this.dmgFromSpells),
            dmgFromOrbsThorns: Math.round(this.dmgFromOrbsThorns),
            bossRushStage: this.bossRushStage,
        };
    }

    /** Restore an interrupted run cleanly at the start of the saved wave. */
    public restoreCheckpoint(cp: MtRunCheckpoint, profile: MtProfileData, rng: () => number = Math.random): boolean {
        if (!cp || cp.version !== 1 || cp.wave < 1) return false;
        this.startRun(profile, cp.worldIndex, rng, {
            mode: cp.mode,
            ascensionTier: cp.ascensionTier,
            dailySeed: cp.dailySeed || undefined,
        });
        this.bossRushStage = cp.bossRushStage ?? 0;
        this.gold = Math.max(0, cp.gold);
        this.totalGoldEarned = Math.max(this.gold, cp.totalGoldEarned);
        this.soulsEarned = Math.max(0, cp.soulsEarned);
        this.gemsEarned = Math.max(0, cp.gemsEarned);
        this.enemiesSlain = Math.max(0, cp.enemiesSlain);
        this.bossesSlain = Math.max(0, cp.bossesSlain);
        this.upgradesBoughtRun = Math.max(0, cp.upgradesBoughtRun);
        this.runTimeSec = Math.max(0, cp.runTimeSec);
        this.upgradeLevels = { ...this._createZeroUpgrades(), ...(cp.upgradeLevels ?? {}) };
        this.boonStacks = { ...(cp.boonStacks ?? {}) };
        this.evolutions = Array.isArray(cp.evolutions)
            ? cp.evolutions.filter((id): id is MtEvolutionId => Boolean(MT_EVOLUTION_MAP[id]))
            : [];
        this.reviveUsed = Boolean(cp.reviveUsed);
        this.boonRerollsUsed = Math.max(0, cp.boonRerollsUsed ?? 0);
        this.speedMode = cp.speedMode === 3 || cp.speedMode === 2 ? cp.speedMode : 1;
        this.dmgFromPrimary = cp.dmgFromPrimary ?? 0;
        this.dmgFromSpells = cp.dmgFromSpells ?? 0;
        this.dmgFromOrbsThorns = cp.dmgFromOrbsThorns ?? 0;
        this._statsDirty = true;
        const st = this.stats;
        this.maxHp = st.maxHp;
        this.hp = Math.max(1, Math.min(this.maxHp, cp.hp));
        this.shield = Math.max(0, Math.min(this.maxHp * 1.4, cp.shield));
        this.hpTrail = this.hp / Math.max(1, this.maxHp);
        this._syncOrbsArray(st.orbCount);
        this._beginWave(cp.wave);
        return true;
    }

    private _syncOrbsArray(targetCount: number): void {
        if (this.orbs.length === targetCount) return;
        this.orbs.length = 0;
        for (let i = 0; i < targetCount; i++) {
            const a = (i / Math.max(1, targetCount)) * Math.PI * 2;
            this.orbs.push({ angle: a, x: Math.cos(a) * 4.6, z: Math.sin(a) * 4.6 });
        }
    }

    private _beginWave(waveNum: number): void {
        this.wave = waveNum;
        this.waveTimer = 0;
        this.inBreather = false;
        this.bossSpawnedThisWave = false;
        this.eliteSpawnedThisWave = false;
        this.treasureSpawnedThisWave = false;
        const st = this.stats;
        if (this.mode === 'boss_rush') {
            this.enemiesRemainingToSpawn = 4 + waveNum * 2;
            this.spawnAccum = 0.3;
            return;
        }
        const baseCount = Math.round((8 + waveNum * 2.5) * st.enemyCountMult);
        this.enemiesRemainingToSpawn = Math.min(50, Math.max(6, baseCount));
        this.spawnAccum = 0.25;
    }

    public getRuneLevel(runeId: MtRuneId): number {
        const p = this._profileRef;
        if (!p) return 0;
        if (!p.equippedRunes.includes(runeId)) return 0;
        return p.runeLevels[runeId] ?? 0;
    }

    private _computeDerivedStats(p: MtProfileData | null): MtDerivedStats {
        const u = this.upgradeLevels;
        const ws = p?.workshopLevels;
        const sk = p?.skillLevels;
        const lab = p?.labLevels;
        const skin = p?.equippedSkin ?? 'arcane_violet';
        const spireSkin = p?.equippedSpireSkin ?? 'stone_keep';

        // Workshop Permanent Bonuses
        const wsDmgMult = 1 + (ws?.ws_damage ?? 0) * 0.06;
        const wsSpdMult = 1 + (ws?.ws_atkSpeed ?? 0) * 0.03;
        const wsCritAdd = (ws?.ws_critChance ?? 0) * 0.01;
        const wsCritFac = (ws?.ws_critFactor ?? 0) * 0.08;
        const wsRangeAdd = (ws?.ws_range ?? 0) * 0.12;
        const wsMultiAdd = (ws?.ws_multiBounce ?? 0) * 0.015;
        const wsHpMult = 1 + (ws?.ws_maxHp ?? 0) * 0.07;
        const wsRegenAdd = (ws?.ws_regen ?? 0) * 1.2;
        const wsDefAdd = (ws?.ws_defensePct ?? 0) * 0.008;
        const wsThornAdd = (ws?.ws_thorns ?? 0) * 0.015;
        const wsGoldMult = 1 + (ws?.ws_goldKill ?? 0) * 0.05;
        const wsSoulMult = 1 + (ws?.ws_soulBonus ?? 0) * 0.06;

        // Equipped Runes (16)
        const rDmg = this.getRuneLevel('rune_damage');
        const rSpd = this.getRuneLevel('rune_atkspd');
        const rCrit = this.getRuneLevel('rune_crit');
        const rHp = this.getRuneLevel('rune_health');
        const rSlow = this.getRuneLevel('rune_slow');
        const rSouls = this.getRuneLevel('rune_souls');
        const rBal = this.getRuneLevel('rune_enemy_balance');
        const rCd = this.getRuneLevel('rune_cooldown');
        const rBoss = this.getRuneLevel('rune_boss_hunter');
        const rSkip = this.getRuneLevel('rune_chrono_skip');
        const rShield = this.getRuneLevel('rune_shield_boost');
        const rOrbM = this.getRuneLevel('rune_orb_master');
        const rThornG = this.getRuneLevel('rune_thorns_guard');

        // Active Boons
        const bEcho = this.boonStacks.boon_arcane_echo ?? 0;
        const bPrism = this.boonStacks.boon_prism_split ?? 0;
        const bOrb = this.boonStacks.boon_orb_overclock ?? 0;
        const bThorn = this.boonStacks.boon_thorn_bastion ?? 0;
        const bGreed = this.boonStacks.boon_golden_greed ?? 0;
        const bSoul = this.boonStacks.boon_soul_harvest ?? 0;
        const bVital = this.boonStacks.boon_vital_surge ?? 0;
        const bSolarFlare = this.boonStacks.boon_solar_flare ?? 0;
        const bEmberFury = this.boonStacks.boon_ember_fury ?? 0;
        const bPermafrost = this.boonStacks.boon_permafrost_aura ?? 0;
        const bIceRefl = this.boonStacks.boon_ice_reflection ?? 0;
        const bFrozenHeart = this.boonStacks.boon_frozen_heart ?? 0;
        const bSniper = this.boonStacks.boon_sniper_lens ?? 0;
        const bFocus = this.boonStacks.boon_focus_lens ?? 0;
        const bCompound = this.boonStacks.boon_compound_bloom ?? 0;
        const bLucky = this.boonStacks.boon_lucky_smith ?? 0;
        const bManaSurge = this.boonStacks.boon_mana_surge ?? 0;

        // Skin bonuses
        const skinDmgMult = skin === 'solar_archmage' ? 1.08 : skin === 'void_sovereign' ? 1.10 : 1.0;
        const skinHpMult = skin === 'frost_oracle' ? 1.12 : 1.0;
        const skinGoldMult = skin === 'emerald_druid' ? 1.12 : 1.0;
        const skinSoulMult = skin === 'celestial_gold' ? 1.15 : skin === 'void_sovereign' ? 1.10 : 1.0;

        const bastionLv = sk?.bastion_wall ?? 0;
        const siphonLv = sk?.soul_siphon ?? 0;
        const goldFountainLv = sk?.gold_fountain ?? 0;
        const soulPendantLv = sk?.soul_pendant ?? 0;
        const chronoLv = sk?.chrono_clock ?? 0;
        const orbSkillLv = sk?.arcane_orbs ?? 0;

        const labCompound = lab?.lab_compound ?? 0;
        const labVault = lab?.lab_vault ?? 0;
        const labPrecision = lab?.lab_precision ?? 0;
        const labRicochet = lab?.lab_ricochet ?? 0;

        // Synergy resonances + Super Evolutions
        const syns: string[] = [];
        const hasFlameFrost =
            ((sk?.flame_ring ?? 0) > 0 || (this.boonStacks.boon_inferno_ring ?? 0) > 0) &&
            ((sk?.frost_dome ?? 0) > 0 || (this.boonStacks.boon_glacier_dome ?? 0) > 0 || (this.boonStacks.boon_shatter_chill ?? 0) > 0);
        if (hasFlameFrost) syns.push('冰火裂变 +12%伤');
        if ((sk?.sky_meteor ?? 0) > 0 && (sk?.chain_nova ?? 0) > 0) syns.push('风暴陨星 落雷分叉');
        if ((sk?.arcane_orbs ?? 0) > 0 && (sk?.flame_ring ?? 0) > 0) syns.push('炽焰法球 灼烧引燃');
        if (bPrism > 0 && (bOrb > 0 || orbSkillLv > 0)) syns.push('星穹弹幕 +15%球伤');
        if (bGreed > 0 && labCompound > 0) syns.push('复利金库 +18%金');
        for (const evId of this.evolutions) {
            const spec = MT_EVOLUTION_MAP[evId];
            if (spec) syns.unshift(spec.nameZh);
        }
        this.activeSynergyTags = syns;

        const evoMidas = this.hasEvolution('evo_midas_spire');
        const evoPrism = this.hasEvolution('evo_astral_prism');
        const evoAegis = this.hasEvolution('evo_aegis_fortress');
        const evoStorm = this.hasEvolution('evo_storm_judgment');

        const synDmgMult = hasFlameFrost ? 1.12 : 1.0;
        const synOrbMult = bPrism > 0 && (bOrb > 0 || orbSkillLv > 0) ? 1.15 : 1.0;
        const synGoldMult = bGreed > 0 && labCompound > 0 ? 1.18 : 1.0;
        const shieldDmgMult = this.shield > 0 && bIceRefl > 0 ? 1 + bIceRefl * 0.25 : 1.0;
        const furyDmgMult = this.killStreak >= 10 && bEmberFury > 0 ? 1 + bEmberFury * 0.32 : 1.0;
        const overdriveDmgMult = this.overdriveTimer > 0 && bManaSurge > 0 ? 1 + bManaSurge * 0.35 : 1.0;

        const ascRewardMult = 1 + this.ascensionTier * 0.45;
        const worldRewMult = this.worldSpec.rewardMult * ascRewardMult;
        const dailyAtkSpd = this.mode === 'daily' && this.dailySeed % 2 === 0 ? 1.25 : 1.0;
        const dailyCritFac = this.mode === 'daily' && this.dailySeed % 2 === 1 ? 0.4 : 0;

        // Rebalanced base stats: crisp Wave 5-7 first-run wall, rich Workshop+Skill progression
        const baseDamage =
            (15.5 + u.damage * 5.6 + Math.pow(u.damage, 1.32) * 0.95) *
            wsDmgMult *
            (1 + rDmg * 0.16) *
            (1 + bSolarFlare * 0.24) *
            skinDmgMult *
            synDmgMult *
            shieldDmgMult *
            furyDmgMult *
            overdriveDmgMult;

        const atkSpeed = (1.52 + u.atkSpeed * 0.12) * wsSpdMult * (1 + rSpd * 0.11) * (1 + bEcho * 0.20) * dailyAtkSpd;
        const critChance = Math.min(0.88, 0.08 + u.critChance * 0.018 + wsCritAdd + rCrit * 0.045);
        const critFactor = 1.65 + u.critFactor * 0.13 + wsCritFac + rCrit * 0.22 + labPrecision * 0.25 + dailyCritFac;

        const sandstormRangeMult =
            this.worldSpec.hazard === 'sandstorm' && this.hazardActiveTimer > 0 ? 0.80 : 1.0;
        const range = Math.min(14.2, (MT_BASE_RANGE + u.range * 0.15 + wsRangeAdd + bSniper * 1.2) * sandstormRangeMult);
        const dmgPerMeter = (0.012 + u.range * 0.0045 + labPrecision * 0.008) * (bSniper > 0 ? 1 + bSniper : 1);

        const multishotChance = Math.min(0.92, 0.06 + u.multiBounce * 0.028 + wsMultiAdd + labRicochet * 0.04);
        const multishotTargets = 2 + Math.floor(u.multiBounce / 7) + bPrism + (evoPrism ? 2 : 0);
        const bounceChance = Math.min(0.90, 0.08 + u.multiBounce * 0.026 + wsMultiAdd + labRicochet * 0.04);
        const bounceTargets = 1 + Math.floor(u.multiBounce / 5) + bPrism + (evoPrism ? 2 : 0);

        const maxHp = Math.round(
            (215 + u.maxHp * 38 + Math.pow(u.maxHp, 1.28) * 5.8 + bastionLv * 75) *
                wsHpMult *
                (1 + rHp * 0.20) *
                (1 + bVital * 0.22) *
                skinHpMult
        );
        const regenPerSec =
            (2.1 + u.regen * 1.7 + wsRegenAdd + bastionLv * 1.8) *
            (1 + rHp * 0.20) *
            (1 + bFrozenHeart * 0.45) *
            (skin === 'emerald_druid' ? 1.12 : 1);

        const defCap = evoAegis ? 0.80 : 0.72;
        const defensePct = Math.min(
            defCap,
            0.02 + u.defensePct * 0.017 + wsDefAdd + bastionLv * 0.02 + bThorn * 0.08 + rThornG * 0.03
        );
        const thornsPct = Math.min(0.85, 0.06 + u.thorns * 0.022 + wsThornAdd + bastionLv * 0.025);
        const thornsCapMult = 1 + rThornG * 0.20;
        const knockbackChance = Math.min(0.82, 0.12 + u.knockback * 0.02);
        const knockbackForce = 1.05 + u.knockback * 0.10;
        const lifestealPct = Math.min(0.20, 0.008 + u.lifesteal * 0.0055 + siphonLv * 0.012);

        const balanceMult = rBal > 0 ? 1 + 0.40 + rBal * 0.14 : 1;
        const goldKillMult =
            (1 + u.goldKill * 0.13 + goldFountainLv * 0.12) *
            wsGoldMult *
            (1 + bGreed * 0.30) *
            (evoMidas ? 1.55 : 1) *
            balanceMult *
            synGoldMult *
            skinGoldMult *
            worldRewMult;
        const goldPerWave = Math.round((14 + u.goldWave * 7.5 + goldFountainLv * 9) * wsGoldMult * worldRewMult);
        const interestRate = Math.min(0.20, 0.02 + u.interest * 0.007 + labCompound * 0.015) * (1 + bGreed * 0.30);
        const interestCap = Math.round((48 + u.interest * 26) * (1 + labVault * 0.40) * (1 + bCompound * 0.65) * worldRewMult);

        const voidRiftSoulBonus = this.worldSpec.hazard === 'void_rift' ? 1.25 : 1.0;
        const soulMult =
            (1 + u.soulBonus * 0.12 + soulPendantLv * 0.16 + rSouls * 0.22) *
            wsSoulMult *
            (1 + bSoul * 0.40) *
            (evoMidas ? 1.55 : 1) *
            balanceMult *
            skinSoulMult *
            voidRiftSoulBonus *
            worldRewMult;

        const freeUpgradeChance = Math.min(0.75, u.freeUpgrade * 0.024 + bLucky * 0.16);
        const waveSkipChance = Math.min(0.45, u.waveSkip * 0.018 + (rSkip > 0 ? 0.08 + rSkip * 0.04 : 0));

        const spireCdBonus = spireSkin === 'astral_obelisk' ? 0.06 : 0;
        const cdReduction = Math.min(
            0.55,
            u.waveSkip * 0.012 + chronoLv * 0.045 + (rCd > 0 ? 0.08 + rCd * 0.04 : 0) + bEcho * 0.10 + spireCdBonus
        );
        const spellCdMult = 1 - cdReduction;
        const slowAuraPct = Math.min(0.55, (rSlow > 0 ? 0.10 + rSlow * 0.04 : 0) + bPermafrost * 0.14);
        const enemyCountMult = rBal > 0 ? 1.35 : 1.0;
        const bossDmgMult =
            (rBoss > 0 ? 1 + 0.30 + rBoss * 0.14 : 1.0) * (1 + bFocus * 0.28) * (evoStorm ? 1.5 : 1.0);
        const shieldGainMult = (1 + rShield * 0.20) * (this.hasEvolution('evo_absolute_zero') ? 1.6 : 1.0);

        const orbCount = Math.min(6, (orbSkillLv > 0 ? 1 + Math.min(4, Math.ceil(orbSkillLv / 2)) : 0) + bOrb);
        const orbSpeedRad = (1.85 + orbSkillLv * 0.14) * (1 + bOrb * 0.35 + rOrbM * 0.15);
        const orbDamage = baseDamage * (1.2 + orbSkillLv * 0.24) * (1 + labRicochet * 0.18 + rOrbM * 0.25) * synOrbMult;

        return {
            damage: baseDamage,
            atkSpeed,
            critChance,
            critFactor,
            range,
            dmgPerMeter,
            multishotChance,
            multishotTargets,
            bounceChance,
            bounceTargets,
            maxHp,
            regenPerSec,
            defensePct,
            thornsPct,
            thornsCapMult,
            knockbackChance,
            knockbackForce,
            lifestealPct,
            goldKillMult,
            goldPerWave,
            interestRate,
            interestCap,
            soulMult,
            freeUpgradeChance,
            waveSkipChance,
            spellCdMult,
            slowAuraPct,
            enemyCountMult,
            bossDmgMult,
            shieldGainMult,
            orbCount,
            orbSpeedRad,
            orbDamage,
        };
    }

    public getUpgradeCost(id: MtUpgradeId, levelOverride?: number): number {
        const spec = MT_UPGRADE_MAP[id];
        const lv = levelOverride ?? this.upgradeLevels[id] ?? 0;
        return Math.round(spec.baseCost * Math.pow(spec.costGrowth, lv));
    }

    public getUpgradePurchasePlan(id: MtUpgradeId, mode: MtBulkMode = this.bulkMode): { count: number; totalCost: number } {
        const spec = MT_UPGRADE_MAP[id];
        const lv = this.upgradeLevels[id] ?? 0;
        if (lv >= spec.maxLevel) return { count: 0, totalCost: 0 };
        const cap = mode === 99 ? spec.maxLevel - lv : Math.min(mode, spec.maxLevel - lv);
        let total = 0;
        let count = 0;
        for (let i = 0; i < cap; i++) {
            const c = this.getUpgradeCost(id, lv + i);
            if (mode === 99) {
                if (total + c > this.gold) break;
                total += c;
                count++;
            } else {
                total += c;
                count++;
            }
        }
        if (mode === 99 && count === 0) {
            return { count: 1, totalCost: this.getUpgradeCost(id, lv) };
        }
        return { count, totalCost: total };
    }

    public buyUpgrade(id: MtUpgradeId, profile?: MtProfileData, modeOverride?: MtBulkMode): number {
        if (this.runOver || this.awaitingRevive) return 0;
        const spec = MT_UPGRADE_MAP[id];
        const curLv = this.upgradeLevels[id] ?? 0;
        if (curLv >= spec.maxLevel) return 0;

        const plan = this.getUpgradePurchasePlan(id, modeOverride ?? this.bulkMode);
        if (plan.count <= 0 || this.gold < plan.totalCost) return 0;

        const prevMaxHp = this.maxHp;
        this.gold -= plan.totalCost;
        this.upgradeLevels[id] = curLv + plan.count;
        this.upgradesBoughtRun += plan.count;
        this._statsDirty = true;

        const st = this.stats;
        this.maxHp = st.maxHp;
        if (this.maxHp > prevMaxHp) {
            this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMaxHp));
        }

        if (profile) {
            for (const q of profile.dailyQuests) {
                if (q.id === 'q_upgrade' && !q.claimed) {
                    q.progress = Math.min(q.target, q.progress + plan.count);
                }
            }
        }
        this.events.push({ type: 'upgrade', label: `${spec.nameZh} +${plan.count}` });
        return plan.count;
    }

    public formatUpgradeValue(id: MtUpgradeId): string {
        const st = this.stats;
        switch (id) {
            case 'damage': return st.damage.toFixed(1);
            case 'atkSpeed': return `${st.atkSpeed.toFixed(2)}/s`;
            case 'critChance': return `${(st.critChance * 100).toFixed(0)}%`;
            case 'critFactor': return `×${st.critFactor.toFixed(2)}`;
            case 'range': return `${st.range.toFixed(1)}m`;
            case 'multiBounce': return `${(st.multishotChance * 100).toFixed(0)}%·${st.multishotTargets}箭`;
            case 'maxHp': return `${Math.round(st.maxHp)}`;
            case 'regen': return `+${st.regenPerSec.toFixed(1)}/s`;
            case 'defensePct': return `${(st.defensePct * 100).toFixed(1)}%`;
            case 'thorns': return `${(st.thornsPct * 100).toFixed(0)}%`;
            case 'knockback': return `${(st.knockbackChance * 100).toFixed(0)}%`;
            case 'lifesteal': return `${(st.lifestealPct * 100).toFixed(1)}%`;
            case 'goldKill': return `×${st.goldKillMult.toFixed(2)}`;
            case 'goldWave': return `+${st.goldPerWave}`;
            case 'interest': return `${(st.interestRate * 100).toFixed(1)}%`;
            case 'soulBonus': return `×${st.soulMult.toFixed(2)}`;
            case 'freeUpgrade': return `${(st.freeUpgradeChance * 100).toFixed(0)}%`;
            case 'waveSkip': return `${(st.waveSkipChance * 100).toFixed(0)}%`;
        }
    }

    public formatUpgradeNextValue(id: MtUpgradeId, deltaLevels = 1): string {
        const spec = MT_UPGRADE_MAP[id];
        const cur = this.upgradeLevels[id] ?? 0;
        if (cur >= spec.maxLevel || deltaLevels <= 0) return '';
        const prev = this.upgradeLevels[id];
        this.upgradeLevels[id] = Math.min(spec.maxLevel, cur + deltaLevels);
        const prevStats = this._cachedStats;
        const prevDirty = this._statsDirty;
        this._cachedStats = this._computeDerivedStats(this._profileRef);
        this._statsDirty = false;
        const nextStr = this.formatUpgradeValue(id);
        this.upgradeLevels[id] = prev;
        this._cachedStats = prevStats;
        this._statsDirty = prevDirty;
        return nextStr;
    }

    public castUltMeteor(rng: () => number = Math.random): boolean {
        if (this.runOver || this.awaitingRevive || this.pendingBoons.length > 0) return false;
        if (this.ultMeteorCd > 0) return false;

        const st = this.stats;
        this.ultMeteorCd = MT_ULT_METEOR_CD * st.spellCdMult;
        this.hitstopTimer = Math.max(this.hitstopTimer, MT_HITSTOP_ULT_SEC);

        const extra = (this.boonStacks.boon_meteor_cascade ?? 0) * 2;
        const beamCount = 5 + extra;
        const targets = this.enemies
            .filter((e) => e.alive)
            .sort((a, b) => (b.kind === 'boss' ? 1e9 : b.hp) - (a.kind === 'boss' ? 1e9 : a.hp));

        const meteorDmg = st.damage * 4.4 * (1 + (this._profileRef?.skillLevels.sky_meteor ?? 0) * 0.28);
        for (let i = 0; i < beamCount; i++) {
            const t = targets[i % Math.max(1, targets.length)];
            const tx = t ? t.x : (rng() - 0.5) * 9;
            const tz = t ? t.z : (rng() - 0.5) * 9;
            this._triggerMeteorAt(tx, tz, meteorDmg, 2.6, rng);
        }
        this.events.push({ type: 'meteor', x: 0, z: 0, value: beamCount });
        return true;
    }

    public castUltFrost(rng: () => number = Math.random): boolean {
        if (this.runOver || this.awaitingRevive || this.pendingBoons.length > 0) return false;
        if (this.ultFrostCd > 0) return false;

        const st = this.stats;
        const glacierStacks = this.boonStacks.boon_glacier_dome ?? 0;
        this.ultFrostCd = MT_ULT_FROST_CD * st.spellCdMult * Math.pow(0.80, glacierStacks);
        this.hitstopTimer = Math.max(this.hitstopTimer, MT_HITSTOP_ULT_SEC * 0.8);

        const frostLv = this._profileRef?.skillLevels.frost_dome ?? 0;
        const shieldGrant = Math.round(st.maxHp * (0.34 + frostLv * 0.04 + glacierStacks * 0.12) * st.shieldGainMult);
        this.shield = Math.min(Math.round(st.maxHp * 1.25 * st.shieldGainMult), this.shield + shieldGrant);

        // Boss Counterplay: interrupts Behemoth Heavy Slam OR freezes Scorpion/Frost Titan!
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (e.alive && e.kind === 'boss' && e.bossSlamWindup > 0) {
                e.bossSlamWindup = 0;
                e.bossSlamSmiteHits = 0;
                e.attackWindup = 0;
                e.attackTimer = e.attackCd * 1.85;
                e.chillTimer = Math.max(e.chillTimer, 5.2);
                this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
                this.drops.push({ x: e.x, y: 2.9, z: e.z, text: '破招打断！', kind: 'crit', timer: 1.25, maxTimer: 1.25 });
                this.events.push({ type: 'shatter', x: e.x, z: e.z, label: '冰盾破招！' });
            }
        }

        this._triggerFrostDomePulse(st.range * 0.92, st.damage * (2.2 + frostLv * 0.36), 4.2, 4.0, rng);
        this.drops.push({ x: 0, y: 2.5, z: 0, text: `护盾 +${shieldGrant}`, kind: 'heal', timer: 1.0, maxTimer: 1.0 });
        return true;
    }

    public setTargetPriority(mode: MtTargetPriority): void {
        this.targetPriority = mode;
    }

    public cycleTargetPriority(): MtTargetPriority {
        const order: MtTargetPriority[] = ['closest', 'strongest', 'boss', 'low_hp'];
        const next = order[(order.indexOf(this.targetPriority) + 1) % order.length];
        this.targetPriority = next;
        return next;
    }

    public setFocusTarget(enemyId: number | null): void {
        this.focusTargetId = enemyId;
    }

    public triggerOverdrive(durationSec = MT_OVERDRIVE_DURATION_SEC): void {
        const bonusDur = (this.boonStacks.boon_mana_surge ?? 0) * 3.0;
        const totalDur = durationSec + bonusDur;
        const wasActive = this.overdriveTimer > 0.2;
        this.overdriveTimer = Math.max(this.overdriveTimer, totalDur);
        this._statsDirty = true;
        if (!wasActive) {
            this.drops.push({ x: 0, y: 3.3, z: 0, text: '⚡ 星穹超载!', kind: 'crit', timer: 1.15, maxTimer: 1.15 });
            this.events.push({ type: 'overdrive', x: 0, z: 0, value: totalDur, label: '星穹超载！攻速×1.65 · 暴击+25%' });
        }
    }

    public spawnFieldCrystal(rng: () => number = Math.random, forcedKind?: 'mana' | 'gold' | 'obelisk'): MtFieldCrystal {
        const angle = rng() * Math.PI * 2;
        const r = forcedKind === 'obelisk' ? 6.2 + rng() * 1.8 : 5.0 + rng() * 3.0;
        const crystal: MtFieldCrystal = {
            id: this._nextId++,
            x: Math.cos(angle) * r,
            z: Math.sin(angle) * r,
            life: forcedKind === 'obelisk' ? 20 : MT_CRYSTAL_LIFE_SEC,
            maxLife: forcedKind === 'obelisk' ? 20 : MT_CRYSTAL_LIFE_SEC,
            alive: true,
            kind: forcedKind ?? (rng() < 0.35 ? 'gold' : 'mana'),
        };
        this.crystals.push(crystal);
        this.events.push({ type: 'crystal_spawn', x: crystal.x, z: crystal.z });
        return crystal;
    }

    public hasActiveVoidObelisk(): boolean {
        for (let i = 0; i < this.crystals.length; i++) {
            if (this.crystals[i].alive && this.crystals[i].kind === 'obelisk') return true;
        }
        return false;
    }

    public castManualSmiteAt(
        wx: number,
        wz: number,
        profile: MtProfileData,
        rng: () => number = Math.random,
        forcedEnemyId?: number | null
    ): { hitCrystal: boolean; hitEnemy: boolean; focusedId: number | null; smote: boolean } {
        if (this.runOver || this.awaitingRevive || this.pendingBoons.length > 0) {
            return { hitCrystal: false, hitEnemy: false, focusedId: this.focusTargetId, smote: false };
        }
        const st = this.stats;

        // 1. Check interactive 3D Shrines / Void Obelisks first (ignores smite CD!)
        for (let i = 0; i < this.crystals.length; i++) {
            const c = this.crystals[i];
            if (!c.alive) continue;
            if (Math.hypot(c.x - wx, c.z - wz) <= 2.45) {
                c.alive = false;
                this.crystalsShatteredRun++;
                const isObelisk = c.kind === 'obelisk';

                // Clear Sandstorm early if active!
                if (this.worldSpec.hazard === 'sandstorm' && this.hazardActiveTimer > 0) {
                    this.hazardActiveTimer = 0;
                    this.hazardActiveLabel = '';
                    this._statsDirty = true;
                    this.events.push({ type: 'hazard_clear', label: '沙暴已驱散！射程恢复' });
                }

                // Void Weaver Boss Obelisk Backlash!
                if (isObelisk) {
                    const boss = this.getActiveBoss();
                    if (boss && boss.alive) {
                        const backlash = boss.maxHp * 0.14;
                        this._damageEnemy(boss, backlash, true, 'spell', 1.2, profile, rng);
                        this.drops.push({ x: boss.x, y: 3.1, z: boss.z, text: '方尖碑破盾反噬!', kind: 'crit', timer: 1.3, maxTimer: 1.3 });
                    }
                }

                const treRune = this.getRuneLevel('rune_treasure_hunter');
                const treMult = 1 + treRune * 0.30;
                const goldGain = Math.max(12, Math.round((22 + this.wave * 8) * st.goldKillMult * (c.kind === 'gold' ? 1.65 : 1.0) * treMult));
                const soulGain = Math.max(1, Math.round((1.0 + this.wave * 0.2) * st.soulMult * treMult));
                this.gold += goldGain;
                this.totalGoldEarned += goldGain;
                this.soulsEarned += soulGain;
                this.ultMeteorCd = Math.max(0, this.ultMeteorCd - 4.5);
                this.ultFrostCd = Math.max(0, this.ultFrostCd - 4.5);
                this.beams.push({ x: c.x, z: c.z, radius: 3.4, timer: 0.42, maxTimer: 0.42, colorHex: isObelisk ? '#E879F9' : '#38BDF8' });
                const blastDmg = st.damage * 3.4;
                const blastLen = this.enemies.length;
                for (let j = 0; j < blastLen; j++) {
                    const e = this.enemies[j];
                    if (e.alive && Math.hypot(e.x - c.x, e.z - c.z) <= 4.3 + e.radius) {
                        this._damageEnemy(e, blastDmg, true, 'spell', 1.9, profile, rng);
                    }
                }
                this.drops.push({ x: c.x, y: 1.9, z: c.z, text: `+${goldGain}`, kind: 'gold', timer: 1.0, maxTimer: 1.0 });
                this.drops.push({ x: c.x + 0.5, y: 2.35, z: c.z, text: `+${soulGain}`, kind: 'soul', timer: 1.1, maxTimer: 1.1 });
                this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
                this.events.push({
                    type: 'crystal_shatter',
                    x: c.x,
                    z: c.z,
                    value: goldGain,
                    label: isObelisk ? '虚空方尖碑击碎！首领受反噬！' : '魔晶破阵！大招冷却 -4.5s',
                });
                this.triggerOverdrive(MT_OVERDRIVE_DURATION_SEC);
                return { hitCrystal: true, hitEnemy: true, focusedId: this.focusTargetId, smote: true };
            }
        }

        // 2. Focus-lock nearest enemy
        let target: MtEnemy | null = null;
        if (forcedEnemyId !== undefined && forcedEnemyId !== null) {
            target = this.enemies.find((e) => e.alive && e.id === forcedEnemyId) ?? null;
        }
        if (!target) {
            let bestDist = 2.65;
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                const d = Math.hypot(e.x - wx, e.z - wz);
                if (d < bestDist + e.radius * 0.5) {
                    bestDist = d;
                    target = e;
                }
            }
        }
        if (target) this.focusTargetId = target.id;

        if (this.manualSmiteCd > 0) {
            return { hitCrystal: false, hitEnemy: Boolean(target), focusedId: this.focusTargetId, smote: false };
        }

        // 3. Cast Tactile Arcane Tap-Smite Bolt
        const sx = target ? target.x : wx;
        const sz = target ? target.z : wz;
        this.manualSmiteCd = MT_SMITE_CD_SEC;
        this.manualSmitesRun++;
        this.mageYawRad = Math.atan2(sx, sz);
        this.mageCastRecoil = Math.max(this.mageCastRecoil, 0.85);

        const rSmite = this.getRuneLevel('rune_smite_overload');
        const bTempest = this.boonStacks.boon_smite_tempest ?? 0;
        const smiteRadius = 2.35 * (1 + bTempest * 0.40);
        if (rSmite > 0) {
            this.ultMeteorCd = Math.max(0, this.ultMeteorCd - 0.4);
            this.ultFrostCd = Math.max(0, this.ultFrostCd - 0.4);
        }

        this.beams.push({ x: sx, z: sz, radius: smiteRadius * 0.72, timer: 0.24, maxTimer: 0.24, colorHex: '#38BDF8' });
        const smiteDmg =
            st.damage *
            (this.overdriveTimer > 0 ? 1.85 : 1.42) *
            (1 + rSmite * 0.45) *
            (1 + bTempest * 0.65);

        let hitAny = false;
        const smiteLen = this.enemies.length;
        for (let i = 0; i < smiteLen; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            const d = Math.hypot(e.x - sx, e.z - sz);
            if (d <= smiteRadius + e.radius) {
                const isDirect = (target !== null && e.id === target.id) || bTempest > 0;
                if (e.kind === 'boss' && e.bossSlamWindup > 0) {
                    const hits = (e.bossSlamSmiteHits ?? 0) + 1;
                    e.bossSlamSmiteHits = hits;
                    if (hits >= 2) {
                        e.bossSlamWindup = 0;
                        e.bossSlamSmiteHits = 0;
                        e.attackWindup = 0;
                        e.attackTimer = e.attackCd * 1.9;
                        e.chillTimer = Math.max(e.chillTimer, 3.2);
                        this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
                        this.drops.push({ x: e.x, y: 3.1, z: e.z, text: '天雷破招!', kind: 'crit', timer: 1.35, maxTimer: 1.35 });
                        this.events.push({ type: 'shatter', x: e.x, z: e.z, label: '天雷破招!' });
                    } else {
                        this.drops.push({ x: e.x, y: 2.95, z: e.z, text: '破招 1/2!', kind: 'info', timer: 0.85, maxTimer: 0.85 });
                    }
                }
                this._damageEnemy(e, isDirect ? smiteDmg * 1.25 : smiteDmg * 0.8, isDirect, 'spell', isDirect ? 1.1 : 0.55, profile, rng);
                hitAny = true;
            }
        }
        this.events.push({ type: 'smite', x: sx, z: sz, value: smiteDmg });
        return { hitCrystal: false, hitEnemy: hitAny || Boolean(target), focusedId: this.focusTargetId, smote: true };
    }

    public rerollPendingBoons(rng: () => number = Math.random): boolean {
        if (this.pendingBoons.length === 0) return false;
        this.boonRerollsUsed++;
        this.pendingBoons = this.draftRogueliteBoons(rng);
        return this.pendingBoons.length > 0;
    }

    public chooseBoon(boonId: MtBoonId, rng: () => number = Math.random): boolean {
        const picked = this.pendingBoons.find((b) => b.id === boonId);
        if (!picked) return false;
        this.boonStacks[boonId] = (this.boonStacks[boonId] ?? 0) + 1;
        this.chosenBoonCount++;
        this.pendingBoons = [];

        const prevMaxHp = this.maxHp;
        this._statsDirty = true;
        const st = this.stats;
        this.maxHp = st.maxHp;
        if (this.maxHp > prevMaxHp) {
            this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMaxHp));
        }

        if (boonId === 'boon_golden_greed') {
            const bonus = Math.round(55 * this.worldSpec.rewardMult);
            this.gold += bonus;
            this.totalGoldEarned += bonus;
        } else if (boonId === 'boon_vital_surge') {
            this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.55);
        } else if (boonId === 'boon_glacier_dome') {
            this.shield = Math.min(Math.round(this.maxHp * 1.25 * st.shieldGainMult), this.shield + Math.round(this.maxHp * 0.35 * st.shieldGainMult));
        } else if (boonId === 'boon_lucky_smith' || boonId === 'boon_compound_bloom') {
            const grants = boonId === 'boon_lucky_smith' ? 2 : 1;
            for (let g = 0; g < grants; g++) this._grantRandomFreeUpgrade(rng);
        }

        this._syncOrbsArray(st.orbCount);
        this.events.push({ type: 'upgrade', label: `祝福：${picked.nameZh}` });

        // Check Super-Weapon Evolution Awakening!
        this._checkSuperEvolutionAwakening();
        return true;
    }

    private _checkSuperEvolutionAwakening(): void {
        const p = this._profileRef;
        if (!p || this.wave < 5) return;
        const archCounts: Record<MtBoonArchetype, number> = { flame: 0, frost: 0, arcane: 0, economy: 0 };
        for (const b of MT_BOONS) {
            const stks = this.boonStacks[b.id] ?? 0;
            if (stks > 0) archCounts[b.archetype] += stks;
        }
        for (const ev of MT_EVOLUTIONS) {
            if (this.evolutions.includes(ev.id)) continue;
            if ((p.skillLevels[ev.reqSkill] ?? 0) >= 1 && archCounts[ev.reqArchetype] >= ev.reqBoonStacks) {
                this.evolutions.push(ev.id);
                this._statsDirty = true;
                this.drops.push({ x: 0, y: 3.4, z: 0, text: `✦ ${ev.nameZh}!`, kind: 'crit', timer: 1.8, maxTimer: 1.8 });
                this.events.push({ type: 'evolution', label: `${ev.nameZh} 觉醒！` });
                const newAchs = checkAndGrantAchievements(p, this.wave, { evolved: true });
                if (newAchs.length > 0) this.events.push({ type: 'achievement', achievementIds: newAchs });
                break;
            }
        }
    }

    private _grantRandomFreeUpgrade(rng: () => number): void {
        const cands = MT_UPGRADES.filter((u) => (this.upgradeLevels[u.id] ?? 0) < u.maxLevel);
        if (cands.length === 0) return;
        const picked = cands[Math.floor(rng() * cands.length)];
        this.upgradeLevels[picked.id] = (this.upgradeLevels[picked.id] ?? 0) + 1;
        this._statsDirty = true;
        this.drops.push({ x: 0.6, y: 2.6, z: 0, text: `免费进阶：${picked.nameZh}`, kind: 'info', timer: 1.3, maxTimer: 1.3 });
    }

    public draftRogueliteBoons(rng: () => number = Math.random): MtBoonSpec[] {
        const available = MT_BOONS.filter((b) => (this.boonStacks[b.id] ?? 0) < b.maxStacks);
        if (available.length <= 3) return available.slice();

        const pickFrom = (pool: MtBoonSpec[], used: Set<MtBoonId>): MtBoonSpec | null => {
            const cands = pool.filter((b) => !used.has(b.id));
            if (cands.length === 0) return null;
            const grimBonus = (this._profileRef?.skillLevels.grimoire_mastery ?? 0) * 0.14;
            const weights = cands.map((c) => (c.rarity === 'epic' ? 1 + grimBonus * 2 : c.rarity === 'rare' ? 1.25 : 1));
            const totalW = weights.reduce((a, b) => a + b, 0);
            let roll = rng() * totalW;
            for (let i = 0; i < cands.length; i++) {
                roll -= weights[i];
                if (roll <= 0) {
                    used.add(cands[i].id);
                    return cands[i];
                }
            }
            used.add(cands[cands.length - 1].id);
            return cands[cands.length - 1];
        };

        const used = new Set<MtBoonId>();
        const out: MtBoonSpec[] = [];
        const roles: Array<'amplify' | 'twist' | 'safety'> = ['amplify', 'twist', 'safety'];
        for (const role of roles) {
            const p = pickFrom(available.filter((b) => b.role === role), used) ?? pickFrom(available, used);
            if (p) out.push(p);
        }
        return out;
    }

    public reviveWithShield(rng: () => number = Math.random): boolean {
        if (!this.awaitingRevive || this.reviveUsed) return false;
        this.reviveUsed = true;
        this.awaitingRevive = false;
        this.reviveCountdown = 0;
        this.hp = this.maxHp;
        this.shield = Math.round(this.maxHp * 0.55 * this.stats.shieldGainMult);
        this.hpTrail = 1;
        this.gutsInvulnTimer = 2.6;
        this._triggerFrostDomePulse(this.stats.range * 1.15, this.stats.damage * 4.0, 5.8, 4.5, rng);
        this.events.push({ type: 'guts', label: '圣盾满血复活！' });
        return true;
    }

    public declineRevive(profile: MtProfileData): MtRunSummary {
        this.awaitingRevive = false;
        return this.finishRun(profile, false);
    }

    public finishRun(profile: MtProfileData, victory = false): MtRunSummary {
        if (this.summary) return this.summary;
        this.runOver = true;
        this.awaitingRevive = false;

        let isNewRecord = false;
        if (this.mode === 'campaign') {
            const prevBest = profile.bestWaveByWorld[this.worldIndex] ?? 0;
            isNewRecord = this.wave > prevBest;
            if (isNewRecord) profile.bestWaveByWorld[this.worldIndex] = this.wave;
            // Unlock next Ascension tier if clearing Wave 20 on World 4!
            if (this.worldIndex === 3 && this.wave >= 20 && profile.maxAscensionUnlocked < MT_MAX_ASCENSION) {
                profile.maxAscensionUnlocked = Math.min(MT_MAX_ASCENSION, Math.max(profile.maxAscensionUnlocked, this.ascensionTier + 1));
            }
        } else if (this.mode === 'daily') {
            const today = getTodayDayKey();
            if (profile.bestDailyDay !== today || this.wave > profile.bestDailyWave) {
                isNewRecord = true;
                profile.bestDailyDay = today;
                profile.bestDailyWave = this.wave;
            }
        } else if (this.mode === 'boss_rush' && victory) {
            if (profile.bestBossRushSec <= 0 || this.runTimeSec < profile.bestBossRushSec) {
                isNewRecord = true;
                profile.bestBossRushSec = Math.round(this.runTimeSec);
            }
        }

        const seasonXpEarned = Math.max(5, Math.round(this.wave * 6 + this.bossesSlain * 22 + (victory ? 60 : 0)));
        profile.souls += this.soulsEarned;
        profile.gems += this.gemsEarned;
        profile.seasonXp += seasonXpEarned;
        profile.totalBossKills += this.bossesSlain;
        profile.totalEnemiesSlain += this.enemiesSlain;
        profile.totalRuns += 1;
        profile.profileRevision += 1;
        profile.lastActiveMs = Date.now();
        profile.lastMonotonicWallMs = Math.max(profile.lastMonotonicWallMs, profile.lastActiveMs);

        const totalDmg = Math.max(1, this.dmgFromPrimary + this.dmgFromSpells + this.dmgFromOrbsThorns);
        const grade: 'SS' | 'S' | 'A' | 'B' =
            victory || this.wave >= 20 ? 'SS' : this.wave >= 12 ? 'S' : this.wave >= 6 ? 'A' : 'B';
        const modeTag = this.mode === 'daily' ? 'D' : this.mode === 'boss_rush' ? 'BR' : `W${this.worldIndex + 1}`;
        const recordCode = `AS-${modeTag}-V${this.wave}-B${this.bossesSlain}-${grade}`;

        this.summary = {
            mode: this.mode,
            worldIndex: this.worldIndex,
            ascensionTier: this.ascensionTier,
            worldNameZh:
                this.mode === 'daily'
                    ? `每日挑战 · ${this.worldSpec.nameZh}`
                    : this.mode === 'boss_rush'
                      ? '四王车轮战'
                      : `${this.worldSpec.nameZh}${this.ascensionTier > 0 ? `·飞升${this.ascensionTier}` : ''}`,
            waveReached: this.wave,
            victory,
            isNewRecord,
            enemiesSlain: this.enemiesSlain,
            bossesSlain: this.bossesSlain,
            soulsEarned: this.soulsEarned,
            gemsEarned: this.gemsEarned,
            seasonXpEarned,
            goldEarned: Math.round(this.totalGoldEarned),
            durationSec: Math.round(this.runTimeSec),
            dpsPrimary: this.dmgFromPrimary / totalDmg,
            dpsSpells: this.dmgFromSpells / totalDmg,
            dpsOrbsThorns: this.dmgFromOrbsThorns / totalDmg,
            evolutionsCount: this.evolutions.length,
            rankGrade: grade,
            recordCode,
            doubledByAd: false,
        };
        const newAchs = checkAndGrantAchievements(profile, this.wave, {
            evolved: this.evolutions.length > 0,
            dailyDone: this.mode === 'daily' && this.wave >= 3,
            bossRushCleared: this.mode === 'boss_rush' && victory,
        });
        if (newAchs.length > 0) this.events.push({ type: 'achievement', achievementIds: newAchs });
        this.events.push({ type: victory ? 'victory' : 'defeat' });
        return this.summary;
    }

    public applyAdDoubleSouls(profile: MtProfileData): number {
        if (!this.summary || this.summary.doubledByAd || this.summary.soulsEarned <= 0) return 0;
        const bonus = this.summary.soulsEarned;
        profile.souls += bonus;
        profile.profileRevision += 1;
        this.summary.soulsEarned += bonus;
        this.summary.doubledByAd = true;
        return bonus;
    }

    public step(rawDt: number, profile: MtProfileData, rng: () => number = Math.random): void {
        this._profileRef = profile;
        this.events.length = 0;

        const simRng = this._dailyRng ?? rng;
        const clampedDt = Math.min(Math.max(0, rawDt), MT_MAX_FRAME_DT);

        this._stepVisualFx(clampedDt);

        if (this.runOver) return;

        if (this.awaitingRevive) {
            this.reviveCountdown -= clampedDt;
            if (this.reviveCountdown <= 0) {
                this.finishRun(profile, false);
            }
            return;
        }

        if (this.pendingBoons.length > 0) return;

        if (this._microHitstopCd > 0) {
            this._microHitstopCd = Math.max(0, this._microHitstopCd - clampedDt);
        }
        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
            return;
        }

        const effectiveSpeed = this.speedMode === 3 && (profile.skillLevels.chrono_clock ?? 0) <= 0 ? 2 : this.speedMode;
        const dt = clampedDt * effectiveSpeed;
        this.runTimeSec += dt;

        // World Biome Hazard Timers (Sandstorm / Void Rift)
        this._stepBiomeHazards(dt, simRng);

        const st = this.stats;
        this.maxHp = st.maxHp;
        this._syncOrbsArray(st.orbCount);

        if (this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + st.regenPerSec * dt);
        }
        const hpRatio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
        this.hpTrail += (hpRatio - this.hpTrail) * Math.min(1, clampedDt * 5.2);

        if (this.gutsCooldown > 0) this.gutsCooldown = Math.max(0, this.gutsCooldown - dt);
        if (this.gutsInvulnTimer > 0) this.gutsInvulnTimer = Math.max(0, this.gutsInvulnTimer - dt);
        if (this.ultMeteorCd > 0) this.ultMeteorCd = Math.max(0, this.ultMeteorCd - dt);
        if (this.ultFrostCd > 0) this.ultFrostCd = Math.max(0, this.ultFrostCd - dt);
        if (this.manualSmiteCd > 0) this.manualSmiteCd = Math.max(0, this.manualSmiteCd - clampedDt);
        if (this.overdriveTimer > 0) {
            this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
            if (this.overdriveTimer <= 0) this._statsDirty = true;
        }
        if (this.mageCastRecoil > 0) this.mageCastRecoil = Math.max(0, this.mageCastRecoil - clampedDt * 6.5);
        if (this.killStreakTimer > 0) {
            this.killStreakTimer -= dt;
            if (this.killStreakTimer <= 0) {
                this.killStreak = 0;
                this._statsDirty = true;
            }
        }

        // Rolling Live DPS tracker
        this._dpsSampleTimer += dt;
        if (this._dpsSampleTimer >= 0.25) {
            const instDps = this._dpsBucket / Math.max(0.05, this._dpsSampleTimer);
            this.liveDps = this.liveDps <= 1 ? instDps : this.liveDps * 0.62 + instDps * 0.38;
            this._dpsBucket = 0;
            this._dpsSampleTimer = 0;
        }

        // Auto-Buy AI Engine (unlocked via Lab lab_auto_buy Lv1+)
        const autoLv = profile.labLevels.lab_auto_buy ?? 0;
        if (autoLv > 0 && profile.autoBuyEnabled) {
            this._autoBuyTimer -= dt;
            if (this._autoBuyTimer <= 0) {
                this._autoBuyTimer = Math.max(0.35, 1.8 - autoLv * 0.28);
                const order = AUTO_BUY_ORDERS[profile.autoBuyPreset] ?? AUTO_BUY_ORDERS.balanced;
                for (let k = 0; k < order.length; k++) {
                    const id = order[(this._autoBuyCursor + k) % order.length];
                    if (this.buyUpgrade(id, profile, 1) > 0) {
                        this._autoBuyCursor = (this._autoBuyCursor + k + 1) % order.length;
                        break;
                    }
                }
            }
        }

        // Interactive 3D Shrines / Void Obelisks lifecycle
        for (let i = this.crystals.length - 1; i >= 0; i--) {
            const c = this.crystals[i];
            if (!c.alive) {
                this.crystals.splice(i, 1);
                continue;
            }
            c.life -= dt;
            if (c.life <= 0) {
                c.alive = false;
                this.crystals.splice(i, 1);
            }
        }
        const treBonus = 1 + this.getRuneLevel('rune_treasure_hunter') * 0.35;
        if (this.crystals.length < 2) {
            this.crystalSpawnTimer -= dt * treBonus;
            if (this.crystalSpawnTimer <= 0) {
                this.crystalSpawnTimer = MT_CRYSTAL_SPAWN_SEC;
                this.spawnFieldCrystal(simRng);
            }
        }

        this._stepWaveSpawning(dt, st, simRng);

        this.shootCooldown -= dt;
        if (this.shootCooldown <= 0) {
            const fired = this._tryFirePrimary(st, simRng);
            const overdriveSpd = this.overdriveTimer > 0 ? 1.65 : 1.0;
            this.shootCooldown = fired ? 1 / Math.max(0.4, st.atkSpeed * overdriveSpd) : 0.08;
        }

        this._stepAutoSkills(dt, profile, st, simRng);
        this._stepOrbs(dt, st, profile, simRng);
        this._stepProjectiles(dt, st, profile, simRng);
        this._stepEnemies(dt, st, profile, simRng);
    }

    private _stepBiomeHazards(dt: number, rng: () => number): void {
        const hz = this.worldSpec.hazard;
        if (hz === 'none' || hz === 'frost_armor') {
            this.hazardActiveTimer = 0;
            this.hazardActiveLabel = hz === 'frost_armor' ? '极寒霜甲（灼烧破甲+35%）' : '';
            return;
        }
        if (this.hazardActiveTimer > 0) {
            this.hazardActiveTimer = Math.max(0, this.hazardActiveTimer - dt);
            if (this.hazardActiveTimer <= 0) {
                this.hazardActiveLabel = '';
                this._statsDirty = true;
                this.events.push({ type: 'hazard_clear', label: hz === 'sandstorm' ? '沙暴平息' : '虚空涌潮平息' });
            }
            return;
        }
        this.hazardCooldownTimer -= dt;
        if (this.hazardCooldownTimer <= 0) {
            if (hz === 'sandstorm') {
                this.hazardActiveTimer = 6.5;
                this.hazardCooldownTimer = 22;
                this.hazardActiveLabel = '⚠ 流沙风暴（射程-20% · 点破沙晶驱散）';
                this._statsDirty = true;
                if (this.crystals.length < 2) this.spawnFieldCrystal(rng, 'gold');
                this.events.push({ type: 'hazard_start', label: '流沙风暴来袭！点破沙晶提前驱散' });
            } else if (hz === 'void_rift') {
                this.hazardActiveTimer = 7.0;
                this.hazardCooldownTimer = 20;
                this.hazardActiveLabel = '✦ 虚空涌潮（刷怪加速 · 灵魂+25%）';
                this.events.push({ type: 'hazard_start', label: '虚空裂缝开启！高能魔潮来袭' });
            }
        }
    }

    private _stepVisualFx(dt: number): void {
        for (let i = this.beams.length - 1; i >= 0; i--) {
            this.beams[i].timer -= dt;
            if (this.beams[i].timer <= 0) this.beams.splice(i, 1);
        }
        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.timer -= dt;
            const prog = 1 - Math.max(0, r.timer / r.maxTimer);
            r.radius = r.maxRadius * (0.2 + 0.8 * prog);
            if (r.timer <= 0) this.rings.splice(i, 1);
        }
        for (let i = this.chains.length - 1; i >= 0; i--) {
            this.chains[i].timer -= dt;
            if (this.chains[i].timer <= 0) this.chains.splice(i, 1);
        }
        for (let i = this.drops.length - 1; i >= 0; i--) {
            const d = this.drops[i];
            d.timer -= dt;
            d.y += dt * 1.45;
            if (d.timer <= 0) this.drops.splice(i, 1);
        }
        if (this.drops.length > 40) {
            this.drops.splice(0, this.drops.length - 40);
        }
        for (let i = this.edgeThreats.length - 1; i >= 0; i--) {
            this.edgeThreats[i].timer -= dt;
            if (this.edgeThreats[i].timer <= 0) this.edgeThreats.splice(i, 1);
        }
    }

    private _stepWaveSpawning(dt: number, st: MtDerivedStats, rng: () => number): void {
        if (this.inBreather) {
            this.waveBreatherTimer -= dt;
            if (this.waveBreatherTimer <= 0) {
                if (this.mode === 'boss_rush') {
                    this.bossRushStage++;
                    if (this.bossRushStage >= 4) {
                        if (this._profileRef) this.finishRun(this._profileRef, true);
                        return;
                    }
                    this._beginWave(this.wave + 1);
                    return;
                }
                const skipRoll = rng() < st.waveSkipChance && this.wave % 5 !== 4;
                const nextWave = skipRoll ? this.wave + 2 : this.wave + 1;
                if (skipRoll) {
                    const bonusGold = Math.round(st.goldPerWave * 1.1);
                    this.gold += bonusGold;
                    this.totalGoldEarned += bonusGold;
                    this.events.push({ type: 'wave_skip', value: nextWave, label: `时空跃迁 → 第${nextWave}波!` });
                }
                this._beginWave(nextWave);
            }
            return;
        }

        this.waveTimer += dt;
        const aliveCount = this.getAliveEnemyCount();

        // Boss spawn: Every 5 waves in campaign/daily, or EVERY wave in Boss Rush!
        const shouldBoss = this.mode === 'boss_rush' ? !this.bossSpawnedThisWave && this.waveTimer >= 1.2 : this.wave % 5 === 0 && !this.bossSpawnedThisWave && this.waveTimer >= 2.0;
        if (shouldBoss) {
            this.bossSpawnedThisWave = true;
            this._spawnEnemy('boss', rng);
            const bName = this.worldSpec.bossNameZh;
            this.events.push({ type: 'boss_spawn', value: this.wave, label: `${bName} 降临！` });
        }

        // Wave 3, 8, 13... Mini-Elite Champion
        if (this.mode !== 'boss_rush' && this.wave % 5 === 3 && !this.eliteSpawnedThisWave && this.waveTimer >= 3.2) {
            this.eliteSpawnedThisWave = true;
            this._spawnEnemy(this.wave >= 7 ? 'golem' : 'priest', rng, true);
        }

        // Treasure Goblin surprise spawn (28% chance from Wave 3+, boosted by Treasure Hunter Rune!)
        const treChance = Math.min(0.75, 0.28 + this.getRuneLevel('rune_treasure_hunter') * 0.12);
        if (this.mode !== 'boss_rush' && this.wave >= 3 && !this.treasureSpawnedThisWave && this.waveTimer >= 5.0) {
            this.treasureSpawnedThisWave = true;
            if (rng() < treChance) {
                this._spawnEnemy('treasure', rng);
                this.events.push({ type: 'treasure_spawn', label: '偷金地精现身！速点天雷拦截赢宝石！' });
            }
        }

        if (this.enemiesRemainingToSpawn > 0 && aliveCount < MT_MAX_ENEMIES) {
            const progress = Math.min(1, this.waveTimer / MT_WAVE_SPAWN_SEC);
            const riftBoost = this.worldSpec.hazard === 'void_rift' && this.hazardActiveTimer > 0 ? 1.35 : 1.0;
            const tempoMult = (progress < 0.65 ? 1.18 : 0.72) * riftBoost;
            const interval = Math.max(0.20, (MT_WAVE_SPAWN_SEC / Math.max(6, 8 + this.wave * 2.2)) / tempoMult);
            this.spawnAccum -= dt;
            if (this.spawnAccum <= 0) {
                this.spawnAccum = interval;
                this.enemiesRemainingToSpawn--;
                const kind = this._rollEnemyKind(rng);
                this._spawnEnemy(kind, rng);
            }
        }

        if (this.enemiesRemainingToSpawn <= 0 && aliveCount === 0) {
            this._completeWave(st, rng);
        }
    }

    private _rollEnemyKind(rng: () => number): MtEnemyKind {
        const r = rng();
        if (this.wave >= 6 && r < 0.08) return 'siege';
        if (this.wave >= 5 && r < 0.16) return 'priest';
        if (this.wave >= 4 && r < 0.25) return 'bomber';
        if (this.wave >= 4 && r < 0.36) return 'golem';
        if (this.wave >= 3 && r < 0.47) return 'slime';
        if (this.wave >= 3 && r < 0.60) return 'caster';
        if (this.wave >= 2 && r < 0.76) return 'imp';
        return 'goblin';
    }

    private _triggerMicroHitstop(sec = MT_HITSTOP_CRIT_SEC): void {
        if (this._microHitstopCd > 0) return;
        this._microHitstopCd = 0.45;
        this.hitstopTimer = Math.max(this.hitstopTimer, sec);
    }

    private _triggerThermalShatter(origin: MtEnemy, baseHitDmg: number, profile: MtProfileData | null, rng: () => number): void {
        origin.chillTimer = 0;
        const cryoStacks = this.boonStacks.boon_cryo_nova ?? 0;
        const evoZero = this.hasEvolution('evo_absolute_zero');
        const shatterDmg = baseHitDmg * (evoZero ? 2.4 : 1.55);
        const rad = 3.2 * (1 + cryoStacks * 0.40);
        const shatterLen = this.enemies.length;
        for (let k = 0; k < shatterLen; k++) {
            const other = this.enemies[k];
            if (!other.alive) continue;
            if (Math.hypot(other.x - origin.x, other.z - origin.z) <= rad + other.radius) {
                if (cryoStacks > 0) other.chillTimer = Math.max(other.chillTimer, 2.0);
                this._damageEnemy(other, shatterDmg, true, 'spell', 1.15, profile, rng);
            }
        }
        this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
        if (this.drops.length < 36) {
            this.drops.push({ x: origin.x, y: 2.15, z: origin.z, text: '冰火裂变!', kind: 'crit', timer: 0.95, maxTimer: 0.95 });
        }
        this.events.push({ type: 'shatter', x: origin.x, z: origin.z, value: shatterDmg, label: '冰火裂变!' });
    }

    private _spawnEnemy(
        kind: MtEnemyKind,
        rng: () => number,
        elite = false,
        posOverride?: { x: number; z: number },
        isSplitChild = false
    ): void {
        const w = this.mode === 'boss_rush' ? this.wave * 4 : this.wave;
        const ws = this.worldSpec;
        const ascHpMult = Math.pow(1.65, this.ascensionTier);
        const ascDmgMult = Math.pow(1.40, this.ascensionTier);
        const dailyHpMult = this.mode === 'daily' && this.dailySeed % 2 === 1 ? 1.30 : 1.0;
        const dailySpdMult = this.mode === 'daily' && this.dailySeed % 2 === 0 ? 1.20 : 1.0;
        const ddaMult = 1 - Math.max(-0.06, Math.min(0.08, this._ddaPressure * 0.08));

        // Tuned commercial pacing curve: Run 1 zero-meta hits a real Boss wall at Wave 5–7!
        const hpGrowth = Math.pow(1.30, w - 1) * (1 + (w - 1) * 0.22) * ws.enemyHpScale * ascHpMult * dailyHpMult * ddaMult;
        const dmgGrowth = Math.pow(1.22, w - 1) * ws.enemyDmgScale * ascDmgMult * ddaMult;

        let x: number;
        let z: number;
        if (posOverride) {
            x = posOverride.x;
            z = posOverride.z;
        } else {
            const angle = rng() * Math.PI * 2;
            const dist = kind === 'treasure' ? 11.2 : MT_SPAWN_RADIUS + rng() * 1.4;
            x = Math.cos(angle) * dist;
            z = Math.sin(angle) * dist;
        }

        let hp = 32 * hpGrowth;
        let speed = (2.15 + Math.min(1.15, w * 0.035)) * dailySpdMult;
        let damage = 13 * dmgGrowth;
        let radius = 0.55;
        let attackRange = MT_TOWER_RADIUS + 0.55;
        let attackCd = 1.02;
        let goldReward = 3.2 + w * 0.55;
        let soulReward = w >= 2 ? 0.22 + w * 0.045 : 0.16;
        let bossArchetype: MtBossArchetype | undefined;
        let orbitDir = 0;
        let lifeRemaining = 0;

        if (kind === 'imp') {
            hp *= isSplitChild ? 0.42 : 0.68;
            speed *= 1.48;
            damage *= 0.85;
            radius = 0.45;
            goldReward *= isSplitChild ? 0.5 : 1.1;
            soulReward *= isSplitChild ? 0.4 : 1.0;
        } else if (kind === 'caster') {
            hp *= 0.95;
            speed *= 0.96;
            damage *= 1.12;
            attackRange = 6.2;
            attackCd = 1.8;
            goldReward *= 1.35;
            soulReward *= 1.3;
        } else if (kind === 'golem') {
            hp *= 2.9;
            speed *= 0.64;
            damage *= 1.75;
            radius = 0.85;
            goldReward *= 2.3;
            soulReward *= 2.0;
        } else if (kind === 'bomber') {
            hp *= 0.82;
            speed *= 1.38;
            damage *= 2.15;
            radius = 0.52;
            attackRange = MT_TOWER_RADIUS + 0.45;
            goldReward *= 1.45;
            soulReward *= 1.4;
        } else if (kind === 'priest') {
            hp *= 1.35;
            speed *= 0.88;
            damage *= 0.9;
            radius = 0.62;
            attackRange = 6.8;
            attackCd = 2.0;
            goldReward *= 1.9;
            soulReward *= 1.8;
        } else if (kind === 'slime') {
            hp *= 1.55;
            speed *= 0.86;
            damage *= 1.05;
            radius = 0.68;
            goldReward *= 1.6;
            soulReward *= 1.4;
        } else if (kind === 'siege') {
            hp *= 2.2;
            speed *= 0.56;
            damage *= 1.85;
            radius = 0.82;
            attackRange = 9.8;
            attackCd = 2.4;
            goldReward *= 2.2;
            soulReward *= 1.9;
        } else if (kind === 'treasure') {
            hp *= 2.6;
            speed *= 1.35;
            damage = 0;
            radius = 0.65;
            attackRange = 0;
            goldReward *= 6.5;
            soulReward *= 5.5;
            orbitDir = rng() < 0.5 ? 1 : -1;
            lifeRemaining = 14.0;
        } else if (kind === 'boss') {
            bossArchetype = ws.bossArchetype;
            hp = 350 * hpGrowth;
            speed = bossArchetype === 'scorpion' ? 1.35 : 1.12;
            damage = 38 * dmgGrowth;
            radius = 1.25;
            attackRange = bossArchetype === 'void_weaver' ? 5.2 : MT_TOWER_RADIUS + 1.1;
            attackCd = 1.3;
            goldReward = 35 + w * 6.0;
            soulReward = 6 + w * 1.2;
        }

        if (elite && kind !== 'boss') {
            hp *= 1.85;
            damage *= 1.25;
            radius *= 1.18;
            goldReward *= 2.5;
            soulReward += 2.2;
        }

        this.enemies.push({
            id: this._nextId++,
            kind,
            bossArchetype,
            x,
            z,
            prevX: x,
            prevZ: z,
            vx: 0,
            vz: 0,
            yawRad: Math.atan2(-x, -z),
            hp,
            maxHp: hp,
            shieldHp: kind === 'priest' ? hp * 0.35 : 0,
            speed,
            damage,
            radius,
            attackRange,
            attackCd,
            attackTimer: 0.45,
            attackWindup: 0,
            specialTimer: 3.5,
            goldReward,
            soulReward,
            flashTimer: 0,
            hitSquash: 0,
            chillTimer: 0,
            burnTimer: 0,
            burnTickAccum: 0,
            orbHitCd: 0,
            phase2: false,
            elite,
            isSplitChild,
            bossSlamCounter: 0,
            bossSlamWindup: 0,
            bossSlamSmiteHits: 0,
            bossCryoArmor: 0,
            orbitDir,
            lifeRemaining,
            alive: true,
            wobblePhase: rng() * Math.PI * 2,
        });
    }

    private _completeWave(st: MtDerivedStats, rng: () => number): void {
        const interestGain = Math.min(st.interestCap, Math.round(this.gold * st.interestRate));
        const waveGold = st.goldPerWave + interestGain;
        this.gold += waveGold;
        this.totalGoldEarned += waveGold;

        const waveSouls = Math.max(1, Math.round((0.8 + this.wave * 0.35) * st.soulMult));
        this.soulsEarned += waveSouls;

        // Super-Evolution Aegis Fortress refreshes 45% Shield per wave!
        if (this.hasEvolution('evo_aegis_fortress')) {
            this.shield = Math.max(this.shield, Math.round(this.maxHp * 0.45 * st.shieldGainMult));
        }
        // Super-Evolution Midas Spire grants 2 free upgrades every wave!
        if (this.hasEvolution('evo_midas_spire')) {
            this._grantRandomFreeUpgrade(rng);
            this._grantRandomFreeUpgrade(rng);
        }

        if (this.wave % 5 === 0) {
            const milestoneGems = 12 + this.worldIndex * 6 + this.ascensionTier * 4;
            this.gemsEarned += milestoneGems;
            this.drops.push({ x: 0, y: 2.9, z: 0, text: `+${milestoneGems} 宝石`, kind: 'gem', timer: 1.35, maxTimer: 1.35 });
        }

        if (st.freeUpgradeChance > 0 && rng() < st.freeUpgradeChance) {
            this._grantRandomFreeUpgrade(rng);
        }

        this.drops.push({
            x: -0.4,
            y: 2.4,
            z: 0,
            text: `波次+${waveGold}金${interestGain > 0 ? `(息+${interestGain})` : ''}`,
            kind: 'gold',
            timer: 1.25,
            maxTimer: 1.25,
        });
        this.events.push({ type: 'wave_clear', value: this.wave, label: `第 ${this.wave} 波防守成功！` });

        if (this._profileRef && this.mode === 'campaign' && this.wave > (this._profileRef.bestWaveByWorld[this.worldIndex] ?? 0)) {
            this._profileRef.bestWaveByWorld[this.worldIndex] = this.wave;
            const newAchs = checkAndGrantAchievements(this._profileRef, this.wave);
            if (newAchs.length > 0) this.events.push({ type: 'achievement', achievementIds: newAchs });
        }

        // Roguelite 3-Choice Boons at Wave 2 & every 4/5 waves (2, 5, 10, 15...) or after each Boss Rush stage!
        const shouldBoon = this.mode === 'boss_rush' ? this.bossRushStage < 3 : this.wave === 2 || this.wave % 5 === 0;
        if (shouldBoon) {
            const draft = this.draftRogueliteBoons(rng);
            if (draft.length > 0) {
                this.pendingBoons = draft;
                this.events.push({ type: 'boon_ready', value: this.wave });
            }
        }

        this.inBreather = true;
        this.waveBreatherTimer = MT_WAVE_BREATHER_SEC;
    }

    private _tryFirePrimary(st: MtDerivedStats, rng: () => number): boolean {
        const rangeSq = st.range * st.range;
        const inRange: Array<{ enemy: MtEnemy; distSq: number }> = [];
        let focusAlive = false;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            if (e.id === this.focusTargetId) focusAlive = true;
            const dSq = e.x * e.x + e.z * e.z;
            if (dSq <= rangeSq) {
                inRange.push({ enemy: e, distSq: dSq });
            }
        }
        if (this.focusTargetId !== null && !focusAlive) this.focusTargetId = null;
        if (inRange.length === 0) return false;

        const focusId = this.focusTargetId;
        const prio = this.targetPriority;
        const rankBoss = (e: MtEnemy): number =>
            e.kind === 'boss' ? 4 : e.kind === 'treasure' ? 3 : e.elite || e.kind === 'priest' ? 2 : e.kind === 'golem' || e.kind === 'siege' ? 1 : 0;

        inRange.sort((a, b) => {
            if (focusId !== null) {
                if (a.enemy.id === focusId && b.enemy.id !== focusId) return -1;
                if (b.enemy.id === focusId && a.enemy.id !== focusId) return 1;
            }
            if (prio === 'strongest') return b.enemy.hp - a.enemy.hp || a.distSq - b.distSq;
            if (prio === 'boss') return rankBoss(b.enemy) - rankBoss(a.enemy) || a.distSq - b.distSq;
            if (prio === 'low_hp') return a.enemy.hp - b.enemy.hp || a.distSq - b.distSq;
            return a.distSq - b.distSq;
        });

        const isMulti = rng() < st.multishotChance;
        const targetCount = isMulti ? Math.min(st.multishotTargets, inRange.length) : 1;
        const first = inRange[0].enemy;
        this.mageYawRad = Math.atan2(first.x, first.z);
        this.mageCastRecoil = 1;
        const effCritChance = this.overdriveTimer > 0 ? Math.min(0.95, st.critChance + 0.25) : st.critChance;
        const focusBonus = 1.15 + (this.boonStacks.boon_focus_lens ?? 0) * 0.28;

        for (let i = 0; i < targetCount; i++) {
            const target = inRange[i].enemy;
            const isCrit = rng() < effCritChance;
            const dist = Math.sqrt(inRange[i].distSq);
            let dmg = st.damage * (1 + dist * st.dmgPerMeter);
            if (focusId !== null && target.id === focusId) dmg *= focusBonus;
            if (isCrit) {
                const shatterBonus = target.chillTimer > 0 ? 1 + (this.boonStacks.boon_shatter_chill ?? 0) * 0.45 : 1;
                dmg *= st.critFactor * shatterBonus;
            }
            if (target.kind === 'boss') dmg *= st.bossDmgMult;

            const bounces = rng() < st.bounceChance ? st.bounceTargets : 0;
            const kb = rng() < st.knockbackChance ? st.knockbackForce : 0;
            const dx = target.x;
            const dz = target.z;
            const len = Math.max(0.001, Math.hypot(dx, dz));
            const speed = 22.0;

            this.projectiles.push({
                id: this._nextId++,
                fromEnemy: false,
                x: (dx / len) * 0.65,
                y: 2.25,
                z: (dz / len) * 0.65,
                prevX: (dx / len) * 0.65,
                prevZ: (dz / len) * 0.65,
                vx: (dx / len) * speed,
                vz: (dz / len) * speed,
                targetId: target.id,
                damage: dmg,
                isCrit,
                bouncesLeft: bounces,
                knockbackForce: kb,
                colorHex: isCrit ? '#FACC15' : '#A855F7',
                life: 1.4,
                alive: true,
            });
        }
        this.events.push({ type: 'shoot', x: first.x, z: first.z });
        return true;
    }

    private _stepAutoSkills(dt: number, profile: MtProfileData, st: MtDerivedStats, rng: () => number): void {
        const flameLv = profile.skillLevels.flame_ring ?? 0;
        if (flameLv > 0) {
            this.flameRingTimer -= dt;
            if (this.flameRingTimer <= 0 && this.getAliveEnemyCount() > 0) {
                this.flameRingTimer = 3.5 * st.spellCdMult;
                const boonFlame = this.boonStacks.boon_inferno_ring ?? 0;
                const evoCorona = this.hasEvolution('evo_solar_corona');
                const radius = (4.6 + flameLv * 0.28) * (1 + boonFlame * 0.25) * (evoCorona ? 1.25 : 1);
                const dmg = st.damage * (1.45 + flameLv * 0.34) * (1 + boonFlame * 0.70) * (evoCorona ? 1.5 : 1);
                this.rings.push({ radius: 1.5, maxRadius: radius, timer: 0.45, maxTimer: 0.45, kind: 'flame' });
                const flameLen = this.enemies.length;
                for (let i = 0; i < flameLen; i++) {
                    const e = this.enemies[i];
                    if (!e.alive) continue;
                    if (Math.hypot(e.x, e.z) <= radius + e.radius) {
                        const wasChilled = e.chillTimer > 0;
                        e.burnTimer = Math.max(e.burnTimer, 2.4);
                        // Shatters Frost Titan Cryo Armor immediately!
                        if (e.bossCryoArmor && e.bossCryoArmor > 0) {
                            e.bossCryoArmor = 0;
                            this.drops.push({ x: e.x, y: 3.0, z: e.z, text: '烈焰融甲!', kind: 'crit', timer: 1.2, maxTimer: 1.2 });
                        }
                        this._damageEnemy(e, dmg, false, 'spell', 0.45, profile, rng);
                        if (wasChilled) this._triggerThermalShatter(e, dmg, profile, rng);
                    }
                }
                this.events.push({ type: 'flame_ring', x: 0, z: 0 });
            }
        }

        const meteorLv = profile.skillLevels.sky_meteor ?? 0;
        if (meteorLv > 0) {
            this.skyMeteorTimer -= dt;
            if (this.skyMeteorTimer <= 0 && this.getAliveEnemyCount() > 0) {
                this.skyMeteorTimer = 4.6 * st.spellCdMult;
                const beams = 1 + Math.floor(meteorLv / 4) + (this.boonStacks.boon_meteor_cascade ?? 0);
                const targets = this.enemies
                    .filter((e) => e.alive && Math.hypot(e.x, e.z) <= st.range + 2.5)
                    .sort((a, b) => b.hp - a.hp);
                if (targets.length > 0) {
                    const dmg = st.damage * (2.7 + meteorLv * 0.54);
                    for (let i = 0; i < Math.min(beams, targets.length); i++) {
                        this._triggerMeteorAt(targets[i].x, targets[i].z, dmg, 2.25, rng);
                    }
                    this.events.push({ type: 'meteor', x: targets[0].x, z: targets[0].z, value: beams });
                }
            }
        }

        const frostLv = profile.skillLevels.frost_dome ?? 0;
        if (frostLv > 0) {
            this.frostDomeTimer -= dt;
            if (this.frostDomeTimer <= 0 && this.getAliveEnemyCount() > 0) {
                this.frostDomeTimer = 7.4 * st.spellCdMult;
                const shieldAmt = Math.round(st.maxHp * (0.14 + frostLv * 0.025) * st.shieldGainMult);
                this.shield = Math.min(Math.round(this.maxHp * 1.25 * st.shieldGainMult), this.shield + shieldAmt);
                this._triggerFrostDomePulse(Math.min(st.range * 0.72, 6.2 + frostLv * 0.22), st.damage * (1.15 + frostLv * 0.26), 2.4, 3.0, rng);
            }
        }
    }

    private _triggerMeteorAt(tx: number, tz: number, dmg: number, radius: number, rng: () => number = Math.random): void {
        this.beams.push({ x: tx, z: tz, radius, timer: 0.42, maxTimer: 0.42, colorHex: '#FBBF24' });
        const profile = this._profileRef;
        const snapLen = this.enemies.length;
        for (let i = 0; i < snapLen; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            if (Math.hypot(e.x - tx, e.z - tz) <= radius + e.radius) {
                const wasChilled = e.chillTimer > 0;
                if (e.bossCryoArmor && e.bossCryoArmor > 0) {
                    e.bossCryoArmor = 0;
                    this.drops.push({ x: e.x, y: 3.0, z: e.z, text: '陨火破甲!', kind: 'crit', timer: 1.2, maxTimer: 1.2 });
                }
                const hitDmg = dmg * (e.kind === 'boss' ? this.stats.bossDmgMult : 1);
                this._damageEnemy(e, hitDmg, false, 'spell', 0.8, profile, rng);
                if (wasChilled) this._triggerThermalShatter(e, hitDmg, profile, rng);
            }
        }
        const stormFusion =
            profile &&
            ((profile.skillLevels.sky_meteor ?? 0) > 0 && (profile.skillLevels.chain_nova ?? 0) > 0 ||
                this.hasEvolution('evo_storm_judgment'));
        if (stormFusion) {
            const candidates: Array<{ enemy: MtEnemy; dist: number }> = [];
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                const d = Math.hypot(e.x - tx, e.z - tz);
                if (d <= radius + 5.2) candidates.push({ enemy: e, dist: d });
            }
            candidates.sort((a, b) => a.dist - b.dist);
            const forkCount = Math.min(this.hasEvolution('evo_storm_judgment') ? 4 : 2, candidates.length);
            for (let f = 0; f < forkCount; f++) {
                const t = candidates[f].enemy;
                if (!t.alive) continue;
                this.chains.push({ x1: tx, z1: tz, x2: t.x, z2: t.z, timer: 0.24, colorHex: '#38BDF8' });
                this._damageEnemy(t, dmg * 0.48, false, 'spell', 0.25, profile, rng);
                this.events.push({ type: 'chain', x: t.x, z: t.z });
            }
        }
    }

    private _triggerFrostDomePulse(radius: number, dmg: number, knockForce: number, chillSec: number, rng: () => number = Math.random): void {
        this.rings.push({ radius: 1.6, maxRadius: radius, timer: 0.55, maxTimer: 0.55, kind: 'frost' });
        const profile = this._profileRef;
        const snapLen = this.enemies.length;
        for (let i = 0; i < snapLen; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            if (Math.hypot(e.x, e.z) <= radius + e.radius) {
                e.chillTimer = Math.max(e.chillTimer, chillSec);
                this._damageEnemy(e, dmg, false, 'spell', knockForce, profile, rng);
            }
        }
        this.events.push({ type: 'frost_dome', x: 0, z: 0 });
    }

    private _stepOrbs(dt: number, st: MtDerivedStats, profile: MtProfileData, rng: () => number): void {
        if (this.orbs.length === 0) return;
        const orbitR = Math.max(3.6, st.range * 0.58);
        const blazingOrbs =
            ((profile.skillLevels.arcane_orbs ?? 0) > 0 && (profile.skillLevels.flame_ring ?? 0) > 0) ||
            this.hasEvolution('evo_solar_corona');
        for (let i = 0; i < this.orbs.length; i++) {
            const o = this.orbs[i];
            o.angle = (o.angle + st.orbSpeedRad * dt) % (Math.PI * 2);
            o.x = Math.cos(o.angle) * orbitR;
            o.z = Math.sin(o.angle) * orbitR;

            for (let j = 0; j < this.enemies.length; j++) {
                const e = this.enemies[j];
                if (!e.alive || e.orbHitCd > 0) continue;
                const d = Math.hypot(e.x - o.x, e.z - o.z);
                if (d <= e.radius + 0.72) {
                    e.orbHitCd = 0.42;
                    if (blazingOrbs) e.burnTimer = Math.max(e.burnTimer, 2.2);
                    this._damageEnemy(e, st.orbDamage, false, 'orb', 0.9, profile, rng);
                }
            }
        }
    }

    private _stepProjectiles(dt: number, _st: MtDerivedStats, profile: MtProfileData, rng: () => number): void {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            if (!p.alive) {
                this.projectiles.splice(i, 1);
                continue;
            }
            p.life -= dt;
            if (p.life <= 0) {
                this.projectiles.splice(i, 1);
                continue;
            }

            if (p.fromEnemy) {
                p.prevX = p.x;
                p.prevZ = p.z;
                p.x += p.vx * dt;
                p.z += p.vz * dt;
                if (Math.hypot(p.x, p.z) <= MT_TOWER_RADIUS * 0.88) {
                    const angle = Math.atan2(p.z, p.x);
                    // Ranged projectile: attacker=null -> NEVER triggers melee thorns!
                    this._damageTower(p.damage, null, angle, profile, rng);
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            const target = this.enemies.find((e) => e.alive && e.id === p.targetId);
            if (target) {
                const dx = target.x - p.x;
                const dz = target.z - p.z;
                const len = Math.max(0.001, Math.hypot(dx, dz));
                const spd = 22.0;
                p.vx = (dx / len) * spd;
                p.vz = (dz / len) * spd;
            }
            p.prevX = p.x;
            p.prevZ = p.z;
            p.x += p.vx * dt;
            p.z += p.vz * dt;

            let hitEnemy: MtEnemy | null = null;
            for (let j = 0; j < this.enemies.length; j++) {
                const e = this.enemies[j];
                if (!e.alive) continue;
                if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius * 1.25 + 0.42) {
                    hitEnemy = e;
                    break;
                }
            }

            if (hitEnemy) {
                if (p.isCrit && (this.boonStacks.boon_magma_trail ?? 0) > 0 && rng() < 0.35 * (this.boonStacks.boon_magma_trail ?? 1)) {
                    hitEnemy.burnTimer = Math.max(hitEnemy.burnTimer, 2.5);
                }
                this._damageEnemy(hitEnemy, p.damage, p.isCrit, 'primary', p.knockbackForce, profile, rng);

                const chainLv = profile.skillLevels.chain_nova ?? 0;
                if (p.isCrit && (chainLv > 0 || this.hasEvolution('evo_storm_judgment'))) {
                    const effLv = Math.max(1, chainLv);
                    const condMult = 1 + (this.boonStacks.boon_storm_conduit ?? 0) * 0.35;
                    this._triggerChainLightning(hitEnemy, p.damage * (0.48 + effLv * 0.1) * condMult, effLv, profile, rng);
                }

                if (p.bouncesLeft > 0) {
                    const next = this._findNearestOtherEnemy(hitEnemy, 6.8);
                    if (next) {
                        this.chains.push({ x1: hitEnemy.x, z1: hitEnemy.z, x2: next.x, z2: next.z, timer: 0.16, colorHex: '#C084FC' });
                        p.bouncesLeft--;
                        p.targetId = next.id;
                        p.damage *= 0.84;
                        p.x = hitEnemy.x;
                        p.z = hitEnemy.z;
                        continue;
                    }
                }
                this.projectiles.splice(i, 1);
            }
        }
    }

    private _triggerChainLightning(source: MtEnemy, dmg: number, chainLv: number, profile: MtProfileData, rng: () => number): void {
        const tryChainDetonate = (target: MtEnemy): void => {
            if (!target.alive || target.kind === 'boss' || target.hp <= 0) return;
            if (target.hp / Math.max(1, target.maxHp) >= 0.15) return;
            target.hp = 0;
            this._killEnemy(target, profile, rng);
            if (this._detonationDepth >= 2) return;
            this._detonationDepth++;
            try {
                const blastDmg = target.maxHp * 0.25;
                if (this.drops.length < 36) {
                    this.drops.push({ x: target.x, y: 1.85, z: target.z, text: '雷链引爆!', kind: 'crit', timer: 0.75, maxTimer: 0.75 });
                }
                this.events.push({ type: 'chain', x: target.x, z: target.z, value: blastDmg, label: 'chain_blast' });
                const chainLen = this.enemies.length;
                for (let k = 0; k < chainLen; k++) {
                    const other = this.enemies[k];
                    if (!other.alive) continue;
                    if (Math.hypot(other.x - target.x, other.z - target.z) <= 2.8 + other.radius) {
                        this._damageEnemy(other, blastDmg, false, 'spell', 0.85, profile, rng);
                    }
                }
            } finally {
                this._detonationDepth--;
            }
        };

        tryChainDetonate(source);

        const maxHops = 1 + Math.floor(chainLv / 3) + (this.boonStacks.boon_storm_conduit ?? 0) * 2;
        const visited = new Set<number>([source.id]);
        let current = source;
        let hopDmg = dmg;
        for (let hop = 0; hop < maxHops; hop++) {
            let best: MtEnemy | null = null;
            let bestDist = 5.8;
            for (let i = 0; i < this.enemies.length; i++) {
                const cand = this.enemies[i];
                if (!cand.alive || visited.has(cand.id)) continue;
                const d = Math.hypot(cand.x - current.x, cand.z - current.z);
                if (d < bestDist) {
                    bestDist = d;
                    best = cand;
                }
            }
            if (!best) break;
            visited.add(best.id);
            this.chains.push({ x1: current.x, z1: current.z, x2: best.x, z2: best.z, timer: 0.22, colorHex: '#38BDF8' });
            this._damageEnemy(best, hopDmg, false, 'spell', 0.2, profile, rng);
            this.events.push({ type: 'chain', x: best.x, z: best.z });
            tryChainDetonate(best);
            current = best;
            hopDmg *= 0.88;
        }
    }

    private _findNearestOtherEnemy(exclude: MtEnemy, maxDist: number): MtEnemy | null {
        let best: MtEnemy | null = null;
        let bestDist = maxDist;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.alive || e.id === exclude.id) continue;
            const d = Math.hypot(e.x - exclude.x, e.z - exclude.z);
            if (d < bestDist) {
                bestDist = d;
                best = e;
            }
        }
        return best;
    }

    private _stepEnemies(dt: number, st: MtDerivedStats, profile: MtProfileData, rng: () => number): void {
        const burnBrandMult = 1 + (this.boonStacks.boon_searing_brand ?? 0) * 0.65;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (!e.alive) {
                this.enemies.splice(i, 1);
                continue;
            }

            if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
            if (e.hitSquash > 0) e.hitSquash = Math.max(0, e.hitSquash - dt * 5.8);
            if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
            if (e.orbHitCd > 0) e.orbHitCd = Math.max(0, e.orbHitCd - dt);
            if (e.bossCryoArmor && e.bossCryoArmor > 0) e.bossCryoArmor = Math.max(0, e.bossCryoArmor - dt);
            e.wobblePhase += dt * (e.kind === 'boss' ? 4.2 : 8.5);
            e.prevX = e.x;
            e.prevZ = e.z;

            // Discrete 4Hz silent Burn DoT
            if (e.burnTimer > 0) {
                e.burnTimer = Math.max(0, e.burnTimer - dt);
                const accum = (e.burnTickAccum ?? 0) + dt;
                if (accum >= 0.25 || e.burnTimer <= 0) {
                    const ticks = accum >= 0.25 ? Math.floor(accum / 0.25) : 0;
                    const tickDt = ticks > 0 ? ticks * 0.25 : accum;
                    e.burnTickAccum = ticks > 0 ? accum - tickDt : 0;
                    if (tickDt > 0) {
                        this._damageEnemy(e, st.damage * 0.45 * burnBrandMult * tickDt, false, 'spell', 0, profile, rng, true);
                        if (!e.alive) {
                            this.enemies.splice(i, 1);
                            continue;
                        }
                    }
                } else {
                    e.burnTickAccum = accum;
                }
            } else if (e.burnTickAccum) {
                e.burnTickAccum = 0;
            }

            // Treasure Goblin orbits the perimeter and flees after 14s!
            if (e.kind === 'treasure') {
                e.lifeRemaining = (e.lifeRemaining ?? 14) - dt;
                if (e.lifeRemaining <= 0) {
                    e.alive = false;
                    this.enemies.splice(i, 1);
                    continue;
                }
                const ang = Math.atan2(e.z, e.x) + (e.orbitDir || 1) * (e.speed / 9.5) * dt;
                const rad = Math.max(6.2, Math.min(11.4, Math.hypot(e.x, e.z)));
                e.x = Math.cos(ang) * rad + e.vx * dt;
                e.z = Math.sin(ang) * rad + e.vz * dt;
                e.yawRad = Math.atan2(e.x - e.prevX, e.z - e.prevZ);
                const dampT = Math.max(0, 1 - dt * 6.5);
                e.vx *= dampT;
                e.vz *= dampT;
                continue;
            }

            // Priest periodically shields up to 3 nearby allies!
            if (e.kind === 'priest') {
                e.specialTimer -= dt;
                if (e.specialTimer <= 0) {
                    e.specialTimer = 4.2;
                    let shielded = 0;
                    for (let k = 0; k < this.enemies.length && shielded < 3; k++) {
                        const ally = this.enemies[k];
                        if (!ally.alive || ally.id === e.id || ally.kind === 'boss') continue;
                        if (Math.hypot(ally.x - e.x, ally.z - e.z) <= 5.2) {
                            ally.shieldHp = Math.min(ally.maxHp * 0.4, ally.shieldHp + ally.maxHp * 0.24);
                            shielded++;
                        }
                    }
                }
            }

            // Boss Signature Archetype Phase 2 & Special Mechanics
            if (e.kind === 'boss') {
                if (!e.phase2 && e.hp <= e.maxHp * 0.5) {
                    e.phase2 = true;
                    e.speed *= 1.24;
                    this.rings.push({ radius: 1.0, maxRadius: 4.5, timer: 0.5, maxTimer: 0.5, kind: 'boss_slam' });
                    this.drops.push({ x: e.x, y: 2.8, z: e.z, text: '首领狂暴！', kind: 'crit', timer: 1.2, maxTimer: 1.2 });

                    const arch = e.bossArchetype ?? 'behemoth';
                    if (arch === 'scorpion') {
                        // Scorpion burrows closer to tower and spawns 4 imp swarmers!
                        const dCur = Math.max(0.1, Math.hypot(e.x, e.z));
                        const pullR = Math.max(MT_TOWER_RADIUS + 1.8, dCur * 0.55);
                        e.x = (e.x / dCur) * pullR;
                        e.z = (e.z / dCur) * pullR;
                        this.drops.push({ x: e.x, y: 3.1, z: e.z, text: '潜沙突袭！', kind: 'crit', timer: 1.3, maxTimer: 1.3 });
                    } else if (arch === 'frost_titan') {
                        e.bossCryoArmor = 6.5;
                        this.drops.push({ x: e.x, y: 3.1, z: e.z, text: '寒晶护甲(火/陨破盾)!', kind: 'info', timer: 1.4, maxTimer: 1.4 });
                    } else if (arch === 'void_weaver') {
                        this.spawnFieldCrystal(rng, 'obelisk');
                        this.spawnFieldCrystal(rng, 'obelisk');
                        this.drops.push({ x: e.x, y: 3.1, z: e.z, text: '虚空方尖碑！点碎破无敌', kind: 'crit', timer: 1.5, maxTimer: 1.5 });
                    }

                    const bossAngle = Math.atan2(e.z, e.x);
                    const bossDist = Math.max(4.6, Math.hypot(e.x, e.z));
                    const flankOffsets = [-0.62, 0.0, 0.62];
                    for (let f = 0; f < flankOffsets.length; f++) {
                        if (this.getAliveEnemyCount() >= MT_MAX_ENEMIES) break;
                        const fa = bossAngle + flankOffsets[f];
                        const fr = Math.min(MT_SPAWN_RADIUS - 1.5, bossDist + (f === 1 ? 1.8 : 1.0));
                        this._spawnEnemy('imp', rng, false, { x: Math.cos(fa) * fr, z: Math.sin(fa) * fr });
                    }

                    const len = Math.max(0.001, Math.hypot(e.x, e.z));
                    const ux = -e.x / len;
                    const uz = -e.z / len;
                    const spreadAngles = [-0.26, 0, 0.26];
                    for (let s = 0; s < spreadAngles.length; s++) {
                        const ca = Math.cos(spreadAngles[s]);
                        const sa = Math.sin(spreadAngles[s]);
                        this.projectiles.push({
                            id: this._nextId++,
                            fromEnemy: true,
                            x: e.x,
                            y: 1.45,
                            z: e.z,
                            prevX: e.x,
                            prevZ: e.z,
                            vx: (ux * ca - uz * sa) * 8.4,
                            vz: (ux * sa + uz * ca) * 8.4,
                            targetId: -1,
                            damage: e.damage * 0.42,
                            isCrit: false,
                            bouncesLeft: 0,
                            knockbackForce: 0,
                            colorHex: '#F43F5E',
                            life: 2.4,
                            alive: true,
                        });
                    }
                }
                // Periodic Boss Special (Frost Titan Cryo Armor / Void Weaver Obelisk)
                e.specialTimer -= dt;
                if (e.specialTimer <= 0) {
                    e.specialTimer = 11.0;
                    if (e.bossArchetype === 'frost_titan') {
                        e.bossCryoArmor = 5.0;
                    } else if (e.bossArchetype === 'void_weaver' && !this.hasActiveVoidObelisk()) {
                        this.spawnFieldCrystal(rng, 'obelisk');
                    }
                }
            }

            const dist = Math.max(0.001, Math.hypot(e.x, e.z));
            const inAura = dist <= st.range;
            let spdMult = 1.0;
            if (inAura && st.slowAuraPct > 0) spdMult *= 1 - st.slowAuraPct;
            if (e.chillTimer > 0) spdMult *= 0.60;

            if (dist > e.attackRange) {
                const nx = -e.x / dist;
                const nz = -e.z / dist;
                const moveStep = e.speed * spdMult * dt;
                e.x += nx * moveStep + e.vx * dt;
                e.z += nz * moveStep + e.vz * dt;
                e.attackWindup = Math.max(0, e.attackWindup - dt * 4.5);
                const targetYaw = Math.atan2(nx, nz);
                const diff = Math.atan2(Math.sin(targetYaw - e.yawRad), Math.cos(targetYaw - e.yawRad));
                e.yawRad += diff * Math.min(1, dt * 12);
            } else {
                e.x += e.vx * dt;
                e.z += e.vz * dt;
                const targetYaw = Math.atan2(-e.x, -e.z);
                const diff = Math.atan2(Math.sin(targetYaw - e.yawRad), Math.cos(targetYaw - e.yawRad));
                e.yawRad += diff * Math.min(1, dt * 14);
                e.attackTimer -= dt;

                // Bomber self-destructs on contact!
                if (e.kind === 'bomber' && e.attackTimer <= 0) {
                    const angle = Math.atan2(e.z, e.x);
                    this.rings.push({ radius: 0.8, maxRadius: 3.4, timer: 0.35, maxTimer: 0.35, kind: 'boss_slam' });
                    this._damageTower(e.damage, null, angle, profile, rng);
                    e.alive = false;
                    this.enemies.splice(i, 1);
                    continue;
                }

                if (e.kind === 'boss' && e.bossSlamWindup > 0) {
                    e.bossSlamWindup -= dt;
                    e.attackWindup = Math.min(1, 1 - Math.max(0, e.bossSlamWindup) / 0.85);
                    if (e.bossSlamWindup <= 0) {
                        e.attackWindup = 0;
                        e.attackTimer = e.attackCd * 1.15;
                        const angle = Math.atan2(e.z, e.x);
                        this.rings.push({ radius: 1.0, maxRadius: 4.8, timer: 0.45, maxTimer: 0.45, kind: 'boss_slam' });
                        this._damageTower(e.damage * 1.45, e, angle, profile, rng);
                    }
                } else {
                    if (e.attackTimer <= 0.32 && e.attackTimer > 0) {
                        e.attackWindup = Math.min(1, (0.32 - e.attackTimer) / 0.32);
                    } else {
                        e.attackWindup = Math.max(0, e.attackWindup - dt * 6);
                    }
                    if (e.attackTimer <= 0) {
                        if (e.kind === 'boss') {
                            e.bossSlamCounter++;
                            if (e.bossSlamCounter % 3 === 0) {
                                e.bossSlamWindup = 0.85;
                                e.bossSlamSmiteHits = 0;
                                this.drops.push({ x: e.x, y: 2.8, z: e.z, text: '重锤蓄力![E]/点雷破招', kind: 'info', timer: 0.9, maxTimer: 0.9 });
                                continue;
                            }
                        }
                        e.attackTimer = e.attackCd;
                        e.attackWindup = 0;
                        const angle = Math.atan2(e.z, e.x);
                        if (e.kind === 'caster' || e.kind === 'priest' || e.kind === 'siege' || (e.kind === 'boss' && e.bossArchetype === 'void_weaver')) {
                            const len = Math.max(0.001, Math.hypot(e.x, e.z));
                            const projSpd = e.kind === 'siege' ? 6.8 : 7.8;
                            this.projectiles.push({
                                id: this._nextId++,
                                fromEnemy: true,
                                x: e.x,
                                y: 1.25,
                                z: e.z,
                                prevX: e.x,
                                prevZ: e.z,
                                vx: (-e.x / len) * projSpd,
                                vz: (-e.z / len) * projSpd,
                                targetId: -1,
                                damage: e.damage,
                                isCrit: false,
                                bouncesLeft: 0,
                                knockbackForce: 0,
                                colorHex: e.kind === 'siege' ? '#FB923C' : e.kind === 'priest' ? '#FDE047' : '#38BDF8',
                                life: 2.6,
                                alive: true,
                            });
                        } else {
                            this._damageTower(e.damage, e, angle, profile, rng);
                        }
                    }
                }
            }

            const damp = Math.max(0, 1 - dt * 6.5);
            e.vx *= damp;
            e.vz *= damp;
        }
    }

    private _damageEnemy(
        e: MtEnemy,
        rawAmount: number,
        isCrit: boolean,
        source: 'primary' | 'spell' | 'orb' | 'thorns',
        knockForce: number,
        profile: MtProfileData | null,
        rng: () => number,
        silentTick = false
    ): void {
        if (!e.alive || rawAmount <= 0) return;

        let amount = rawAmount;
        // World 3 Frost Armor biome mechanic: 15% DR unless burning (melting gives +35% bonus dmg!)
        if (this.worldSpec.hazard === 'frost_armor') {
            amount *= e.burnTimer > 0 ? 1.35 : 0.85;
        }
        // Searing Brand vulnerability
        if (e.burnTimer > 0 && (this.boonStacks.boon_searing_brand ?? 0) > 0) {
            amount *= 1 + (this.boonStacks.boon_searing_brand ?? 0) * 0.12;
        }
        // Boss defenses (Cryo Armor 50% DR / Void Weaver Obelisk 75% DR)
        if (e.kind === 'boss') {
            if (e.bossCryoArmor && e.bossCryoArmor > 0) amount *= 0.50;
            if (e.bossArchetype === 'void_weaver' && this.hasActiveVoidObelisk()) amount *= 0.25;
        }

        // Absorb with enemy priest shield first
        if (e.shieldHp > 0) {
            const abs = Math.min(e.shieldHp, amount);
            e.shieldHp -= abs;
            amount -= abs;
        }
        e.hp -= amount;
        if (!silentTick) {
            e.flashTimer = 0.11;
            e.hitSquash = Math.min(1.0, e.hitSquash + (isCrit ? 1.0 : 0.72));
        }

        if (source === 'primary') this.dmgFromPrimary += amount;
        else if (source === 'spell') this.dmgFromSpells += amount;
        else this.dmgFromOrbsThorns += amount;
        this._dpsBucket += amount;

        // Pyro Execute Boon
        const pyroExec = this.boonStacks.boon_pyro_execute ?? 0;
        let pyroBlasted = false;
        const execThreshold = 0.16 + Math.max(0, pyroExec - 1) * 0.04;
        if (pyroExec > 0 && source === 'spell' && e.kind !== 'boss' && e.hp > 0 && e.hp / Math.max(1, e.maxHp) <= execThreshold) {
            e.hp = 0;
            pyroBlasted = true;
        }
        // Crit Executioner Rune
        const rExec = this.getRuneLevel('rune_crit_execute');
        if (rExec > 0 && isCrit && e.kind !== 'boss' && e.hp > 0 && e.hp / Math.max(1, e.maxHp) <= 0.10 + rExec * 0.03) {
            e.hp = 0;
        }

        // P0 FIX: Lifesteal NEVER triggers on Thorns! Only on Primary (and 35% on Spell if Soul Siphon unlocked).
        const st = this.stats;
        if (st.lifestealPct > 0 && this.hp < this.maxHp && source !== 'thorns') {
            const siphonMult = source === 'primary' ? 1.0 : source === 'spell' && (profile?.skillLevels.soul_siphon ?? 0) > 0 ? 0.35 : 0;
            if (siphonMult > 0) {
                this.hp = Math.min(this.maxHp, this.hp + amount * st.lifestealPct * siphonMult);
            }
        }

        if (knockForce > 0 && e.kind !== 'treasure') {
            const resist = e.kind === 'boss' ? 0.18 : e.kind === 'golem' || e.kind === 'siege' ? 0.42 : 1.0;
            const len = Math.max(0.001, Math.hypot(e.x, e.z));
            e.vx += (e.x / len) * knockForce * resist * 4.4;
            e.vz += (e.z / len) * knockForce * resist * 4.4;
        }

        if (!silentTick) {
            if (isCrit && this.drops.length < 36) {
                this.drops.push({ x: e.x, y: 1.5, z: e.z, text: `${Math.round(amount)}!`, kind: 'crit', timer: 0.55, maxTimer: 0.55 });
            }
            this.events.push({ type: isCrit ? 'crit' : 'hit', x: e.x, z: e.z, value: amount });
        }

        if (e.hp <= 0) {
            this._killEnemy(e, profile, rng, pyroBlasted);
            if (pyroBlasted && this._detonationDepth < 3) {
                this._detonationDepth++;
                try {
                    const blastDmg = Math.max(st.damage * 1.4, e.maxHp * 0.26);
                    if (this.drops.length < 36) {
                        this.drops.push({ x: e.x, y: 1.85, z: e.z, text: '余烬引爆!', kind: 'crit', timer: 0.75, maxTimer: 0.75 });
                    }
                    this.events.push({ type: 'crit', x: e.x, z: e.z, value: blastDmg, label: 'pyro_blast' });
                    const pyroLen = this.enemies.length;
                    for (let k = 0; k < pyroLen; k++) {
                        const other = this.enemies[k];
                        if (!other.alive) continue;
                        if (Math.hypot(other.x - e.x, other.z - e.z) <= 2.8 + other.radius) {
                            other.burnTimer = Math.max(other.burnTimer, 1.8);
                            this._damageEnemy(other, blastDmg, false, 'spell', 0.9, profile, rng);
                        }
                    }
                } finally {
                    this._detonationDepth--;
                }
            }
        }
    }

    private _killEnemy(e: MtEnemy, profile: MtProfileData | null, rng: () => number, skipSplit = false): void {
        if (!e.alive) return;
        e.alive = false;
        this.enemiesSlain++;
        const prevStreak = this.killStreak;
        this.killStreak++;
        this.killStreakTimer = MT_STREAK_WINDOW_SEC;
        if (this.killStreak > this.maxKillStreak) this.maxKillStreak = this.killStreak;
        if (prevStreak < 10 && this.killStreak >= 10 && (this.boonStacks.boon_ember_fury ?? 0) > 0) {
            this._statsDirty = true;
        }

        // Slime splits into 2 fast imps on death!
        if (e.kind === 'slime' && !skipSplit && !e.isSplitChild && this.getAliveEnemyCount() + 2 <= MT_MAX_ENEMIES) {
            const a = Math.atan2(e.z, e.x);
            this._spawnEnemy('imp', rng, false, { x: e.x + Math.cos(a + 0.5) * 0.7, z: e.z + Math.sin(a + 0.5) * 0.7 }, true);
            this._spawnEnemy('imp', rng, false, { x: e.x + Math.cos(a - 0.5) * 0.7, z: e.z + Math.sin(a - 0.5) * 0.7 }, true);
        }

        const st = this.stats;
        const streakBonus = 1 + Math.min(0.4, this.killStreak * 0.015);
        const overdriveGold = this.overdriveTimer > 0 ? 1.2 : 1.0;
        const bountyMult =
            (e.kind === 'boss' || e.elite || e.kind === 'treasure') && (this.boonStacks.boon_bounty_hunter ?? 0) > 0
                ? 1 + (this.boonStacks.boon_bounty_hunter ?? 0) * 0.60
                : 1.0;

        const goldGain = Math.max(1, Math.round(e.goldReward * st.goldKillMult * streakBonus * overdriveGold * bountyMult));
        if (this.killStreak > 0 && this.killStreak % 12 === 0) {
            this.triggerOverdrive(4.5);
        }
        this.gold += goldGain;
        this.totalGoldEarned += goldGain;

        const soulExact = e.soulReward * st.soulMult * bountyMult;
        const soulGain = Math.floor(soulExact) + (rng() < soulExact - Math.floor(soulExact) ? 1 : 0);
        if (soulGain > 0) this.soulsEarned += soulGain;

        this.drops.push({ x: e.x, y: 1.1, z: e.z, text: `+${goldGain}`, kind: 'gold', timer: 0.72, maxTimer: 0.72 });
        if (soulGain > 0) {
            this.drops.push({ x: e.x + 0.45, y: 1.55, z: e.z, text: `+${soulGain}`, kind: 'soul', timer: 0.85, maxTimer: 0.85 });
        }

        if (e.kind === 'treasure') {
            const treGems = Math.round((12 + this.worldIndex * 4) * (1 + this.getRuneLevel('rune_treasure_hunter') * 0.3));
            this.gemsEarned += treGems;
            this.drops.push({ x: e.x, y: 2.2, z: e.z, text: `+${treGems} 宝石!`, kind: 'gem', timer: 1.3, maxTimer: 1.3 });
        }

        if (profile) {
            for (const q of profile.dailyQuests) {
                if (q.id === 'q_slay' && !q.claimed) q.progress = Math.min(q.target, q.progress + 1);
                if (e.kind === 'boss' && q.id === 'q_boss' && !q.claimed) q.progress = Math.min(q.target, q.progress + 1);
            }
        }

        if (e.kind === 'boss') {
            this.bossesSlain++;
            this.hitstopTimer = Math.max(this.hitstopTimer, MT_HITSTOP_BOSS_KILL_SEC);
            const hunterBonus = this.getRuneLevel('rune_boss_hunter') > 0 ? 12 : 0;
            const soulBoonMult = (this.boonStacks.boon_soul_harvest ?? 0) > 0 ? 2 : 1;
            const gemGain = (16 + this.worldIndex * 8 + this.ascensionTier * 6 + hunterBonus) * soulBoonMult;
            this.gemsEarned += gemGain;
            this.drops.push({ x: e.x, y: 2.3, z: e.z, text: `+${gemGain} 宝石`, kind: 'gem', timer: 1.4, maxTimer: 1.4 });
            this.events.push({
                type: 'boss_kill',
                x: e.x,
                z: e.z,
                value: gemGain,
                streak: this.killStreak,
                enemyKind: e.kind,
                yawRad: e.yawRad,
                knockX: e.vx,
                knockZ: e.vz,
            });
        } else {
            this.events.push({
                type: 'kill',
                x: e.x,
                z: e.z,
                value: goldGain,
                streak: this.killStreak,
                enemyKind: e.kind,
                yawRad: e.yawRad,
                knockX: e.vx,
                knockZ: e.vz,
            });
        }
    }

    private _damageTower(
        rawDmg: number,
        attacker: MtEnemy | null,
        angleRad: number,
        profile: MtProfileData,
        rng: () => number = Math.random
    ): void {
        if (this.gutsInvulnTimer > 0 || this.runOver || this.awaitingRevive) return;

        const st = this.stats;
        const lowHpMercy = this.hp / Math.max(1, this.maxHp) < 0.20 ? 0.78 : 1.0;
        let dmg = Math.max(1, rawDmg * (1 - st.defensePct) * lowHpMercy);

        this.edgeThreats.push({ angleRad, timer: 0.42, maxTimer: 0.42, intensity: Math.min(1, dmg / Math.max(25, this.maxHp * 0.14)) });

        // P0 FIX: Balanced Capped Melee-Only Thorns (NEVER triggers lifesteal, capped vs maxHp!)
        if (attacker && attacker.alive && st.thornsPct > 0 && attacker.kind !== 'caster' && attacker.kind !== 'siege' && attacker.kind !== 'priest') {
            const rawThorn = attacker.maxHp * st.thornsPct * (attacker.kind === 'boss' ? 0.12 : 0.28);
            const thornCap = this.maxHp * 1.15 * st.thornsCapMult;
            const thornDmg = Math.min(rawThorn, thornCap);
            const extraKb = (this.boonStacks.boon_thorn_bastion ?? 0) > 0 ? 2.2 : 0.35;
            this._damageEnemy(attacker, thornDmg, false, 'thorns', extraKb, profile, rng);
        }

        // Phoenix Ward counter-blast on hit
        if ((this.boonStacks.boon_phoenix_ward ?? 0) > 0 && attacker && attacker.alive) {
            this._damageEnemy(attacker, st.damage * 1.4, false, 'spell', 1.4, profile, rng);
        }

        if (this.shield > 0) {
            const shieldMit = Math.pow(0.85, this.boonStacks.boon_frozen_heart ?? 0);
            const absorbed = Math.min(this.shield, dmg * shieldMit);
            this.shield -= absorbed;
            dmg = Math.max(0, dmg - absorbed / shieldMit);
            if (this.shield <= 0.1) {
                this.shield = 0;
                this._statsDirty = true;
            }
        }

        if (dmg > 0) {
            const prevHpRatio = this.hp / Math.max(1, this.maxHp);
            this.hp -= dmg;
            this._ddaPressure = Math.min(1.0, this._ddaPressure + 0.14);
            this.events.push({ type: 'tower_hit', value: dmg });

            if (this.hp <= 0 && prevHpRatio > 0.15 && this.gutsCooldown <= 0) {
                const aegisLv = profile.skillLevels.aegis_guts ?? 0;
                const sancBless = (this.boonStacks.boon_sanctuary_blessing ?? 0) > 0;
                this.hp = aegisLv > 0 ? Math.round(this.maxHp * (0.28 + aegisLv * 0.05)) : 1;
                this.gutsCooldown = MT_GUTS_COOLDOWN_SEC * (sancBless ? 0.5 : 1.0);
                this.gutsInvulnTimer = MT_GUTS_INVULN_SEC + aegisLv * 0.25;
                this.gutsUsedCount++;
                this.rings.push({ radius: 1.5, maxRadius: st.range * 0.95, timer: 0.55, maxTimer: 0.55, kind: 'guts' });
                for (let i = 0; i < this.enemies.length; i++) {
                    const e = this.enemies[i];
                    if (!e.alive) continue;
                    const len = Math.max(0.001, Math.hypot(e.x, e.z));
                    e.vx += (e.x / len) * 9.5;
                    e.vz += (e.z / len) * 9.5;
                }
                if (sancBless) this.triggerOverdrive(5.0);
                this.events.push({ type: 'guts', label: aegisLv > 0 ? '不屈圣盾护体！' : '极限锁血！' });
                return;
            }

            if (this.hp <= 0) {
                this.hp = 0;
                if (!this.reviveUsed && this.wave >= 2) {
                    this.awaitingRevive = true;
                    this.reviveCountdown = MT_REVIVE_COUNTDOWN_SEC;
                    this.events.push({ type: 'revive_prompt' });
                } else {
                    this.finishRun(profile, false);
                }
            }
        }
    }
}

// ============================================================================
// Pure Meta-Progression Controllers & Safe Anti-Rollback Cloud Merge
// ============================================================================

export function computeProfileProgressScore(p: MtProfileData): number {
    const waveSum = p.bestWaveByWorld.reduce((a, b) => a + b, 0);
    const skillSum = Object.values(p.skillLevels).reduce((a, b) => a + b, 0);
    const wsSum = Object.values(p.workshopLevels).reduce((a, b) => a + b, 0);
    const labSum = Object.values(p.labLevels).reduce((a, b) => a + b, 0);
    return (
        p.totalRuns * 100 +
        p.totalBossKills * 60 +
        waveSum * 25 +
        (skillSum + wsSum + labSum) * 40 +
        (p.souls + p.totalSoulsSpent) +
        p.profileRevision * 15
    );
}

/** P0 FIX: Safe cloud-save conflict resolution — NEVER rolls back local Soul spending! */
export function mergeProfilesSafely(local: MtProfileData, cloud: MtProfileData | null): MtProfileData {
    if (!cloud) return local;
    const localTotalEarned = local.souls + local.totalSoulsSpent;
    const cloudTotalEarned = cloud.souls + cloud.totalSoulsSpent;
    if (local.profileRevision > cloud.profileRevision && localTotalEarned >= cloudTotalEarned) {
        return local;
    }
    if (cloud.profileRevision > local.profileRevision && cloudTotalEarned >= localTotalEarned) {
        return cloud;
    }
    return computeProfileProgressScore(cloud) > computeProfileProgressScore(local) ? cloud : local;
}

export function upgradeWorkshopNode(
    profile: MtProfileData,
    wsId: MtWorkshopId
): { ok: boolean; reasonZh: string; newLevel: number; cost: number } {
    const spec = MT_WORKSHOP_MAP[wsId];
    const lv = profile.workshopLevels[wsId] ?? 0;
    const cost = getWorkshopSoulCost(profile, wsId);
    if (lv >= spec.maxLevel) return { ok: false, reasonZh: '已满级', newLevel: lv, cost };
    if (profile.souls < cost) return { ok: false, reasonZh: '灵魂不足', newLevel: lv, cost };
    profile.souls -= cost;
    profile.totalSoulsSpent += cost;
    profile.workshopLevels[wsId] = lv + 1;
    profile.profileRevision += 1;
    checkAndGrantAchievements(profile, Math.max(...profile.bestWaveByWorld));
    return { ok: true, reasonZh: `${spec.nameZh} 升至 Lv.${lv + 1}`, newLevel: lv + 1, cost };
}

export function upgradeSkillTreeNode(
    profile: MtProfileData,
    skillId: MtSkillId
): { ok: boolean; reasonZh: string; newLevel: number; newlyUnlocked: MtAchievementId[] } {
    const check = canUpgradeSkill(profile, skillId);
    if (!check.ok) return { ok: false, reasonZh: check.reasonZh, newLevel: profile.skillLevels[skillId] ?? 0, newlyUnlocked: [] };
    profile.souls -= check.cost;
    profile.totalSoulsSpent += check.cost;
    profile.skillLevels[skillId] = (profile.skillLevels[skillId] ?? 0) + 1;
    profile.profileRevision += 1;
    const newlyUnlocked = checkAndGrantAchievements(profile, Math.max(...profile.bestWaveByWorld));
    return { ok: true, reasonZh: '升级成功', newLevel: profile.skillLevels[skillId], newlyUnlocked };
}

export function pullRunesGacha(
    profile: MtProfileData,
    count: 1 | 5,
    rng: () => number = Math.random,
    freeSupply = false
): { ok: boolean; results: MtRunePullItem[]; reasonZh: string; newlyUnlocked: MtAchievementId[] } {
    const cost = freeSupply ? 0 : count === 5 ? RUNE_PULL_5_COST : RUNE_PULL_1_COST;
    if (profile.gems < cost) return { ok: false, results: [], reasonZh: '绿宝石不足', newlyUnlocked: [] };
    profile.gems -= cost;

    const commons = MT_RUNES.filter((r) => r.rarity === 'common');
    const rares = MT_RUNES.filter((r) => r.rarity === 'rare');
    const epics = MT_RUNES.filter((r) => r.rarity === 'epic');

    const results: MtRunePullItem[] = [];
    for (let i = 0; i < count; i++) {
        profile.runePityRare = (profile.runePityRare ?? 0) + 1;
        profile.runePityEpic = (profile.runePityEpic ?? 0) + 1;

        let pool = commons;
        if (profile.runePityEpic >= RUNE_PITY_EPIC_CAP) {
            pool = epics;
        } else if (profile.runePityRare >= RUNE_PITY_RARE_CAP) {
            pool = rng() < 0.25 ? epics : rares;
        } else {
            const roll = rng();
            pool = roll < 0.14 ? epics : roll < 0.44 ? rares : commons;
        }

        const picked = pool[Math.floor(rng() * pool.length)];
        if (picked.rarity === 'epic') {
            profile.runePityEpic = 0;
            profile.runePityRare = 0;
        } else if (picked.rarity === 'rare') {
            profile.runePityRare = 0;
        }

        const prevLv = profile.runeLevels[picked.id] ?? 0;
        let isNew = false;
        let leveledUp = false;
        if (prevLv <= 0) {
            profile.runeLevels[picked.id] = 1;
            profile.runeCopies[picked.id] = 0;
            isNew = true;
            if (profile.equippedRunes.length < profile.unlockedRuneSlots && !profile.equippedRunes.includes(picked.id)) {
                profile.equippedRunes.push(picked.id);
                profile.runePresets[profile.activeRunePreset] = profile.equippedRunes.slice();
            }
        } else {
            profile.runeCopies[picked.id] = (profile.runeCopies[picked.id] ?? 0) + 1;
            const needed = getRuneCopiesNeeded(prevLv);
            if (profile.runeCopies[picked.id] >= needed) {
                profile.runeCopies[picked.id] -= needed;
                profile.runeLevels[picked.id] = prevLv + 1;
                leveledUp = true;
            }
        }
        results.push({
            runeId: picked.id,
            rarity: picked.rarity,
            isNew,
            leveledUp,
            newLevel: profile.runeLevels[picked.id],
        });
    }
    profile.profileRevision += 1;
    const newlyUnlocked = checkAndGrantAchievements(profile, Math.max(...profile.bestWaveByWorld));
    return { ok: true, results, reasonZh: '抽取成功', newlyUnlocked };
}

export function switchRunePreset(profile: MtProfileData, presetIdx: 0 | 1 | 2): void {
    profile.runePresets[profile.activeRunePreset] = profile.equippedRunes.slice();
    profile.activeRunePreset = presetIdx;
    const saved = profile.runePresets[presetIdx] ?? [];
    profile.equippedRunes = saved
        .filter((id) => (profile.runeLevels[id] ?? 0) > 0)
        .slice(0, profile.unlockedRuneSlots);
    profile.profileRevision += 1;
}

export function toggleEquipRune(profile: MtProfileData, runeId: MtRuneId): { ok: boolean; equipped: boolean; reasonZh: string } {
    if ((profile.runeLevels[runeId] ?? 0) <= 0) return { ok: false, equipped: false, reasonZh: '尚未解锁该符文' };
    const idx = profile.equippedRunes.indexOf(runeId);
    if (idx >= 0) {
        profile.equippedRunes.splice(idx, 1);
        profile.runePresets[profile.activeRunePreset] = profile.equippedRunes.slice();
        profile.profileRevision += 1;
        return { ok: true, equipped: false, reasonZh: '已卸下' };
    }
    if (profile.equippedRunes.length >= profile.unlockedRuneSlots) {
        return { ok: false, equipped: false, reasonZh: '装备槽已满' };
    }
    profile.equippedRunes.push(runeId);
    profile.runePresets[profile.activeRunePreset] = profile.equippedRunes.slice();
    profile.profileRevision += 1;
    return { ok: true, equipped: true, reasonZh: '已装备' };
}

export function unlockNextRuneSlot(profile: MtProfileData): { ok: boolean; cost: number; reasonZh: string } {
    if (profile.unlockedRuneSlots >= 6) return { ok: false, cost: 0, reasonZh: '槽位已全部解锁' };
    const cost = RUNE_SLOT_COSTS[profile.unlockedRuneSlots] ?? 420;
    if (profile.gems < cost) return { ok: false, cost, reasonZh: '绿宝石不足' };
    profile.gems -= cost;
    profile.unlockedRuneSlots += 1;
    profile.profileRevision += 1;
    return { ok: true, cost, reasonZh: `已解锁第 ${profile.unlockedRuneSlots} 符文槽` };
}

/** P0 FIX: Monotonic wall-clock guard prevents backward-clock stalls and extreme forward jumps. */
export function tickLabQueue(profile: MtProfileData, nowMs = Date.now()): MtLabId[] {
    const safeNow = Math.max(nowMs, profile.lastMonotonicWallMs || 0);
    const completed: MtLabId[] = [];
    for (let i = profile.labQueue.length - 1; i >= 0; i--) {
        const job = profile.labQueue[i];
        // Clamp suspicious forward jump to 24h max per session step
        const elapsedSec = Math.min(86400, Math.max(0, (safeNow - job.startedAtMs) / 1000));
        if (elapsedSec >= job.durationSec) {
            const spec = MT_LAB_MAP[job.labId];
            profile.labLevels[job.labId] = Math.min(spec.maxLevel, (profile.labLevels[job.labId] ?? 0) + 1);
            completed.push(job.labId);
            profile.labQueue.splice(i, 1);
            profile.profileRevision += 1;
        }
    }
    if (nowMs > profile.lastMonotonicWallMs) {
        profile.lastMonotonicWallMs = nowMs;
    }
    return completed;
}

export function startLabResearch(profile: MtProfileData, labId: MtLabId, nowMs = Date.now()): { ok: boolean; reasonZh: string } {
    tickLabQueue(profile, nowMs);
    const spec = MT_LAB_MAP[labId];
    const lv = profile.labLevels[labId] ?? 0;
    if (lv >= spec.maxLevel) return { ok: false, reasonZh: '该研究已满级' };
    if (profile.labQueue.some((j) => j.labId === labId)) return { ok: false, reasonZh: '正在研究中' };
    if (profile.labQueue.length >= profile.labSlotsUnlocked) return { ok: false, reasonZh: '研究槽已满（可解锁助手）' };
    const cost = getLabSoulCost(profile, labId);
    if (profile.souls < cost) return { ok: false, reasonZh: '灵魂不足' };

    profile.souls -= cost;
    profile.totalSoulsSpent += cost;
    profile.profileRevision += 1;
    const safeStart = Math.max(nowMs, profile.lastMonotonicWallMs || 0);
    profile.labQueue.push({
        labId,
        startedAtMs: safeStart,
        durationSec: getLabDurationSec(profile, labId),
    });
    return { ok: true, reasonZh: `开始研究：${spec.nameZh}` };
}

/** Pure IAA Voluntary Lab Speedup: shaves 2 hours off an active lab job. */
export function speedUpLabJob(profile: MtProfileData, slotIndex: number, nowMs = Date.now()): { ok: boolean; completed: MtLabId[] } {
    const job = profile.labQueue[slotIndex];
    if (!job) return { ok: false, completed: [] };
    job.startedAtMs -= LAB_SPEEDUP_SEC * 1000;
    profile.profileRevision += 1;
    const completed = tickLabQueue(profile, nowMs);
    return { ok: true, completed };
}

export function unlockLabAssistant(profile: MtProfileData): { ok: boolean; reasonZh: string } {
    if (profile.labSlotsUnlocked >= 2) return { ok: false, reasonZh: '已解锁助手槽位' };
    if (profile.gems < LAB_ASSISTANT_GEM_COST) return { ok: false, reasonZh: '绿宝石不足' };
    profile.gems -= LAB_ASSISTANT_GEM_COST;
    profile.labSlotsUnlocked = 2;
    profile.profileRevision += 1;
    return { ok: true, reasonZh: '炼金助手就位！可并行研究 2 项' };
}

export function claimDailyQuest(profile: MtProfileData, questId: 'q_slay' | 'q_boss' | 'q_upgrade'): { ok: boolean; gems: number; souls: number } {
    const q = profile.dailyQuests.find((x) => x.id === questId);
    if (!q || q.claimed || q.progress < q.target) return { ok: false, gems: 0, souls: 0 };
    q.claimed = true;
    profile.gems += q.rewardGems;
    profile.souls += q.rewardSouls;
    profile.seasonXp += 35;
    profile.profileRevision += 1;
    return { ok: true, gems: q.rewardGems, souls: q.rewardSouls };
}

export function claimSeasonTier(profile: MtProfileData, tier: number): { ok: boolean; labelZh: string } {
    const spec = MT_SEASON_TIERS.find((t) => t.tier === tier);
    if (!spec) return { ok: false, labelZh: '无效等级' };
    if (profile.seasonXp < spec.xpRequired) return { ok: false, labelZh: '季票积分不足' };
    if (profile.seasonClaimedTiers.includes(tier)) return { ok: false, labelZh: '已领取' };

    profile.seasonClaimedTiers.push(tier);
    if (spec.rewardKind === 'gems') {
        profile.gems += spec.rewardAmount;
    } else if (spec.rewardKind === 'souls') {
        profile.souls += spec.rewardAmount;
    } else if (spec.rewardKind === 'skin' && spec.rewardId) {
        const sid = spec.rewardId as MtSkinId;
        if (!profile.unlockedSkins.includes(sid)) profile.unlockedSkins.push(sid);
        else profile.gems += 180;
    } else if (spec.rewardKind === 'spire_skin' && spec.rewardId) {
        const spid = spec.rewardId as MtSpireSkinId;
        if (!profile.unlockedSpireSkins.includes(spid)) profile.unlockedSpireSkins.push(spid);
        else profile.gems += 160;
    }
    profile.profileRevision += 1;
    return { ok: true, labelZh: `已领取：${spec.labelZh}` };
}

export function buyOrEquipSkin(profile: MtProfileData, skinId: MtSkinId): { ok: boolean; reasonZh: string } {
    const spec = MT_SKIN_MAP[skinId];
    if (profile.unlockedSkins.includes(skinId)) {
        profile.equippedSkin = skinId;
        profile.profileRevision += 1;
        return { ok: true, reasonZh: `已穿戴：${spec.nameZh}` };
    }
    if (profile.souls < spec.unlockSouls) return { ok: false, reasonZh: '灵魂不足' };
    profile.souls -= spec.unlockSouls;
    profile.totalSoulsSpent += spec.unlockSouls;
    profile.unlockedSkins.push(skinId);
    profile.equippedSkin = skinId;
    profile.profileRevision += 1;
    return { ok: true, reasonZh: `已解锁并穿戴：${spec.nameZh}` };
}

export function buyOrEquipSpireSkin(profile: MtProfileData, skinId: MtSpireSkinId): { ok: boolean; reasonZh: string } {
    const spec = MT_SPIRE_SKIN_MAP[skinId];
    if (profile.unlockedSpireSkins.includes(skinId)) {
        profile.equippedSpireSkin = skinId;
        profile.profileRevision += 1;
        return { ok: true, reasonZh: `已切换城堡：${spec.nameZh}` };
    }
    if (profile.gems < spec.unlockGems) return { ok: false, reasonZh: '绿宝石不足' };
    profile.gems -= spec.unlockGems;
    profile.unlockedSpireSkins.push(skinId);
    profile.equippedSpireSkin = skinId;
    profile.profileRevision += 1;
    return { ok: true, reasonZh: `已解锁城堡：${spec.nameZh}` };
}

export function computeOfflineSouls(profile: MtProfileData, nowMs = Date.now()): { elapsedMin: number; souls: number } {
    // Reject backward clock manipulation cleanly
    if (nowMs < (profile.lastMonotonicWallMs || 0) - 60_000) {
        return { elapsedMin: 0, souls: 0 };
    }
    const baseMs = Math.max(profile.lastActiveMs || nowMs, profile.lastMonotonicWallMs || 0);
    const diffSec = Math.max(0, (nowMs - baseMs) / 1000);
    const cappedMin = Math.min(480, Math.floor(diffSec / 60));
    if (cappedMin < 2) return { elapsedMin: cappedMin, souls: 0 };
    const highestWave = Math.max(1, ...profile.bestWaveByWorld);
    const ratePerMin = 0.45 + highestWave * 0.14 + (profile.skillLevels.soul_pendant ?? 0) * 0.25;
    return { elapsedMin: cappedMin, souls: Math.round(cappedMin * ratePerMin) };
}

export function checkAndGrantAchievements(
    profile: MtProfileData,
    currentWave: number,
    flags?: { evolved?: boolean; dailyDone?: boolean; bossRushCleared?: boolean }
): MtAchievementId[] {
    const newly: MtAchievementId[] = [];
    const totalSkillLv = Object.values(profile.skillLevels).reduce((a, b) => a + b, 0);
    const totalWsLv = Object.values(profile.workshopLevels).reduce((a, b) => a + b, 0);
    const unlockedRunesCount = Object.values(profile.runeLevels).filter((lv) => lv > 0).length;
    const maxWave = Math.max(currentWave, ...profile.bestWaveByWorld);

    const checks: Array<[MtAchievementId, boolean]> = [
        ['first_wave_5', maxWave >= 5],
        ['boss_slayer_1', profile.totalBossKills >= 1],
        ['boss_slayer_10', profile.totalBossKills >= 10],
        ['boss_slayer_50', profile.totalBossKills >= 50],
        ['world_2_unlock', isWorldUnlocked(profile, 1)],
        ['world_3_unlock', isWorldUnlocked(profile, 2)],
        ['world_4_unlock', isWorldUnlocked(profile, 3)],
        ['skill_tree_5', totalSkillLv >= 5],
        ['skill_tree_20', totalSkillLv >= 20],
        ['workshop_20', totalWsLv >= 20],
        ['rune_collector_5', unlockedRunesCount >= 5],
        ['rune_collector_12', unlockedRunesCount >= 12],
        ['evolution_first', Boolean(flags?.evolved)],
        ['daily_challenger', Boolean(flags?.dailyDone) || profile.bestDailyWave >= 3],
        ['boss_rush_clear', Boolean(flags?.bossRushCleared) || profile.bestBossRushSec > 0],
        ['wave_25_survivor', maxWave >= 25],
    ];

    for (const [id, met] of checks) {
        if (met && !profile.achievements.includes(id)) {
            profile.achievements.push(id);
            profile.gems += MT_ACHIEVEMENT_MAP[id].rewardGems;
            profile.seasonXp += 20;
            newly.push(id);
        }
    }
    return newly;
}

export function buildBossLeaderboard(profile: MtProfileData): MtLeaderboardRow[] {
    const highestWorldIdx = [3, 2, 1, 0].find((i) => isWorldUnlocked(profile, i)) ?? 0;
    const bestWave = Math.max(0, ...profile.bestWaveByWorld);
    const rows: MtLeaderboardRow[] = [
        ...SEEDED_RIVALS.map((r) => ({ ...r, isPlayer: false })),
        {
            name: profile.playerTag || '星穹守护者',
            bossKills: profile.totalBossKills,
            bestWave,
            worldTag: `世界${highestWorldIdx + 1}${profile.maxAscensionUnlocked > 0 ? `·飞升${profile.maxAscensionUnlocked}` : ''}`,
            isPlayer: true,
        },
    ];
    rows.sort((a, b) => b.bossKills - a.bossKills || b.bestWave - a.bestWave);
    return rows.slice(0, 7);
}

/** Reset daily quests safely if day rolled over. */
export function ensureDailyFresh(profile: MtProfileData, nowMs = Date.now()): void {
    const today = getTodayDayKey(nowMs);
    if (profile.dailyQuestDay !== today) {
        profile.dailyQuestDay = today;
        profile.dailyQuests = createDailyQuests();
    }
}
