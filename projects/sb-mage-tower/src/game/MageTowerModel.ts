/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》
 * Deterministic, zero-Laya simulation engine + meta-progression controllers.
 * Handles 360-degree radial single-tower combat, dual-economy (Gold/Souls), 3-column RPG Skill Tree,
 * Rune gacha/loadout, Real-time Lab Research, Roguelite 3-Choice Boons, Guts protection & Boss Leaderboard.
 */

import {
    canUpgradeSkill,
    LAB_ASSISTANT_GEM_COST,
    MT_ACHIEVEMENT_MAP,
    MT_BOON_MAP,
    MT_BOONS,
    MT_LAB_MAP,
    MT_RUNE_MAP,
    MT_RUNES,
    MT_SKIN_MAP,
    MT_UPGRADE_MAP,
    MT_UPGRADES,
    MT_WORLDS,
    MtAchievementId,
    MtBoonId,
    MtBoonSpec,
    MtLabId,
    MtProfileData,
    MtRuneId,
    MtSkillId,
    MtSkinId,
    MtUpgradeId,
    MtUpgradeTab,
    MtWorldSpec,
    getLabDurationSec,
    getLabSoulCost,
    getRuneCopiesNeeded,
    getSkillSoulCost,
    isWorldUnlocked,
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
export const MT_WAVE_BREATHER_SEC = 2.2;
export const MT_ULT_METEOR_CD = 16;
export const MT_ULT_FROST_CD = 18;
export const MT_REVIVE_COUNTDOWN_SEC = 6.5;
export const MT_SMITE_CD_SEC = 0.55;
export const MT_OVERDRIVE_DURATION_SEC = 5.5;
export const MT_CRYSTAL_SPAWN_SEC = 13.0;
export const MT_CRYSTAL_LIFE_SEC = 14.0;

export type MtEnemyKind = 'goblin' | 'imp' | 'caster' | 'golem' | 'boss';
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
    kind: 'mana' | 'gold';
}

export interface MtEnemy {
    id: number;
    kind: MtEnemyKind;
    x: number;
    z: number;
    prevX: number;
    prevZ: number;
    vx: number;
    vz: number;
    yawRad: number;
    hp: number;
    maxHp: number;
    speed: number;
    damage: number;
    radius: number;
    attackRange: number;
    attackCd: number;
    attackTimer: number;
    attackWindup: number;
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
    bossSlamCounter: number;
    bossSlamWindup: number;
    bossSlamSmiteHits?: number;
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
        | 'upgrade'
        | 'smite'
        | 'crystal_spawn'
        | 'crystal_shatter'
        | 'overdrive'
        | 'revive_prompt'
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
}

export interface MtRunSummary {
    worldIndex: number;
    worldNameZh: string;
    waveReached: number;
    isNewRecord: boolean;
    enemiesSlain: number;
    bossesSlain: number;
    soulsEarned: number;
    gemsEarned: number;
    goldEarned: number;
    durationSec: number;
    dpsPrimary: number;
    dpsSpells: number;
    dpsOrbsThorns: number;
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

const SEEDED_TAPTAP_RIVALS: readonly Omit<MtLeaderboardRow, 'isPlayer'>[] = [
    { name: '星穹大贤者', bossKills: 48, bestWave: 42, worldTag: '世界4' },
    { name: '冰霜筑城师', bossKills: 31, bestWave: 34, worldTag: '世界3' },
    { name: '复利炼金术士', bossKills: 19, bestWave: 26, worldTag: '世界3' },
    { name: 'TapTap守塔人', bossKills: 11, bestWave: 18, worldTag: '世界2' },
    { name: '烈焰学徒', bossKills: 5, bestWave: 11, worldTag: '世界1' },
    { name: '初入魔塔', bossKills: 2, bestWave: 6, worldTag: '世界1' },
];

export class MageTowerModel {
    public worldIndex = 0;
    public wave = 1;
    public waveTimer = 0;
    public waveBreatherTimer = 0;
    public inBreather = false;
    public enemiesRemainingToSpawn = 0;
    public spawnAccum = 0;
    public bossSpawnedThisWave = false;
    public eliteSpawnedThisWave = false;
    public activeSynergyTags: string[] = [];

    public gold = 0;
    public totalGoldEarned = 0;
    public soulsEarned = 0;
    public gemsEarned = 0;
    public enemiesSlain = 0;
    public bossesSlain = 0;
    public upgradesBoughtRun = 0;
    public runTimeSec = 0;

    public hp = 260;
    public maxHp = 260;
    public shield = 0;
    public hpTrail = 1;
    public mageYawRad = 0;
    public mageCastRecoil = 0;

    public upgradeLevels: Record<MtUpgradeId, number> = this._createZeroUpgrades();
    public boonStacks: Partial<Record<MtBoonId, number>> = {};
    public pendingBoons: MtBoonSpec[] = [];
    public chosenBoonCount = 0;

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
    public crystalSpawnTimer = 2.6;
    public readonly crystals: MtFieldCrystal[] = [];
    public crystalsShatteredRun = 0;
    public manualSmitesRun = 0;
    public liveDps = 0;
    private _dpsBucket = 0;
    private _dpsSampleTimer = 0;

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

    // Damage breakdown for commercial summary bar
    public dmgFromPrimary = 0;
    public dmgFromSpells = 0;
    public dmgFromOrbsThorns = 0;

    // Subtle hidden DDA pressure tracker (strictly bounded, never exposed)
    private _ddaPressure = 0;
    private _microHitstopCd = 0;
    private _detonationDepth = 0;
    private _nextId = 1;
    private _profileRef: MtProfileData | null = null;
    private _cachedStats!: MtDerivedStats;
    private _statsDirty = true;

    constructor() {
        this._cachedStats = this._computeDerivedStats(null);
    }

    private _createZeroUpgrades(): Record<MtUpgradeId, number> {
        return Object.fromEntries(MT_UPGRADES.map((u) => [u.id, 0])) as Record<MtUpgradeId, number>;
    }

    public get worldSpec(): MtWorldSpec {
        return MT_WORLDS[this.worldIndex] ?? MT_WORLDS[0];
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

    public startRun(profile: MtProfileData, worldIndex: number, rng: () => number = Math.random): void {
        this._profileRef = profile;
        this.worldIndex = Math.max(0, Math.min(MT_WORLDS.length - 1, worldIndex));
        this.wave = 1;
        this.waveTimer = 0;
        this.waveBreatherTimer = 0;
        this.inBreather = false;
        this.bossSpawnedThisWave = false;
        this.eliteSpawnedThisWave = false;
        this.activeSynergyTags = [];

        this.upgradeLevels = this._createZeroUpgrades();
        this.boonStacks = {};
        this.pendingBoons = [];
        this.chosenBoonCount = 0;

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
        this.crystalSpawnTimer = 2.6;
        this.crystalsShatteredRun = 0;
        this.manualSmitesRun = 0;
        this.liveDps = 0;
        this._dpsBucket = 0;
        this._dpsSampleTimer = 0;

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

        // Grimoire Mastery grants a starting random boon when unlocked!
        const grimLv = profile.skillLevels.grimoire_mastery ?? 0;
        if (grimLv > 0) {
            const pick = MT_BOONS[Math.floor(rng() * MT_BOONS.length)];
            this.boonStacks[pick.id] = 1;
        }

        // Starting gold tuned so first 25s gives snappy Wave-1 upgrade momentum (R71)
        const goldFountainLv = profile.skillLevels.gold_fountain ?? 0;
        this.gold = 30 + goldFountainLv * 18;
        this.totalGoldEarned = this.gold;

        this._statsDirty = true;
        const st = this.stats;
        this.maxHp = st.maxHp;
        this.hp = st.maxHp;
        this.shield = (profile.skillLevels.frost_dome ?? 0) > 0 ? Math.round(st.maxHp * 0.18) : 0;
        this.hpTrail = 1;
        this._syncOrbsArray(st.orbCount);
        this._beginWave(1);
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
        const st = this.stats;
        const baseCount = Math.round((8 + waveNum * 2.4) * st.enemyCountMult);
        this.enemiesRemainingToSpawn = Math.min(48, Math.max(6, baseCount));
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
        const sk = p?.skillLevels;
        const lab = p?.labLevels;
        const skin = p?.equippedSkin ?? 'arcane_violet';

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

        const bEcho = this.boonStacks.boon_arcane_echo ?? 0;
        const bPrism = this.boonStacks.boon_prism_split ?? 0;
        const bOrb = this.boonStacks.boon_orb_overclock ?? 0;
        const bThorn = this.boonStacks.boon_thorn_bastion ?? 0;
        const bGreed = this.boonStacks.boon_golden_greed ?? 0;
        const bSoul = this.boonStacks.boon_soul_harvest ?? 0;
        const bVital = this.boonStacks.boon_vital_surge ?? 0;

        const skinDmgMult = skin === 'solar_archmage' ? 1.08 : 1.0;
        const skinHpMult = skin === 'frost_oracle' ? 1.12 : 1.0;
        const skinSoulMult = skin === 'celestial_gold' ? 1.15 : 1.0;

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

        // R75: Compute active Grimoire Synergy resonances (Flame+Frost Shatter, Storm Meteor, Blazing Orbs, Prism+Orb Storm, Compound Gold)
        const syns: string[] = [];
        const hasFlameFrost =
            ((sk?.flame_ring ?? 0) > 0 || (this.boonStacks.boon_inferno_ring ?? 0) > 0) &&
            ((sk?.frost_dome ?? 0) > 0 || (this.boonStacks.boon_glacier_dome ?? 0) > 0 || (this.boonStacks.boon_shatter_chill ?? 0) > 0);
        if (hasFlameFrost) syns.push('冰火裂变 +12%伤');
        if ((sk?.sky_meteor ?? 0) > 0 && (sk?.chain_nova ?? 0) > 0) syns.push('风暴陨星 落雷分叉');
        if ((sk?.arcane_orbs ?? 0) > 0 && (sk?.flame_ring ?? 0) > 0) syns.push('炽焰法球 灼烧引燃');
        if (bPrism > 0 && (bOrb > 0 || orbSkillLv > 0)) syns.push('星穹弹幕 +15%球伤');
        if (bGreed > 0 && labCompound > 0) syns.push('复利金库 +18%金');
        this.activeSynergyTags = syns;

        const synDmgMult = hasFlameFrost ? 1.12 : 1.0;
        const synOrbMult = bPrism > 0 && (bOrb > 0 || orbSkillLv > 0) ? 1.15 : 1.0;
        const synGoldMult = bGreed > 0 && labCompound > 0 ? 1.18 : 1.0;

        const baseDamage = (19 + u.damage * 7.8 + Math.pow(u.damage, 1.38) * 1.48) * (1 + rDmg * 0.18) * skinDmgMult * synDmgMult;
        const atkSpeed = (1.68 + u.atkSpeed * 0.14) * (1 + rSpd * 0.12) * (1 + bEcho * 0.22);
        const critChance = Math.min(0.85, 0.10 + u.critChance * 0.02 + rCrit * 0.05);
        const critFactor = 1.75 + u.critFactor * 0.14 + rCrit * 0.25 + labPrecision * 0.25;
        const range = Math.min(13.8, MT_BASE_RANGE + u.range * 0.16);
        const dmgPerMeter = 0.014 + u.range * 0.005 + labPrecision * 0.008;

        const multishotChance = Math.min(0.90, 0.08 + u.multiBounce * 0.032 + labRicochet * 0.04);
        const multishotTargets = 2 + Math.floor(u.multiBounce / 7) + bPrism;
        const bounceChance = Math.min(0.88, 0.10 + u.multiBounce * 0.03 + labRicochet * 0.04);
        const bounceTargets = 1 + Math.floor(u.multiBounce / 5) + bPrism;

        const maxHp = Math.round(
            (270 + u.maxHp * 50 + Math.pow(u.maxHp, 1.33) * 8.5 + bastionLv * 90) *
                (1 + rHp * 0.22) *
                (1 + bVital * 0.25) *
                skinHpMult
        );
        const regenPerSec = (3.4 + u.regen * 2.5 + bastionLv * 2.4) * (1 + rHp * 0.22);
        const defensePct = Math.min(0.76, 0.04 + u.defensePct * 0.019 + bastionLv * 0.024 + bThorn * 0.10);
        const thornsPct = Math.min(0.96, 0.09 + u.thorns * 0.028 + bastionLv * 0.032);
        const knockbackChance = Math.min(0.85, 0.16 + u.knockback * 0.022);
        const knockbackForce = 1.15 + u.knockback * 0.11;
        const lifestealPct = Math.min(0.28, 0.014 + u.lifesteal * 0.0075 + siphonLv * 0.015);

        const balanceMult = rBal > 0 ? 1 + 0.45 + rBal * 0.15 : 1;
        const goldKillMult = (1 + u.goldKill * 0.14 + goldFountainLv * 0.12) * (1 + bGreed * 0.35) * balanceMult * synGoldMult * this.worldSpec.rewardMult;
        const goldPerWave = Math.round((15 + u.goldWave * 8.8 + goldFountainLv * 10) * this.worldSpec.rewardMult);
        const interestRate = Math.min(0.22, 0.025 + u.interest * 0.008 + labCompound * 0.015) * (1 + bGreed * 0.35);
        const interestCap = Math.round((55 + u.interest * 30) * (1 + labVault * 0.40) * this.worldSpec.rewardMult);

        const soulMult =
            (1 + u.soulBonus * 0.14 + soulPendantLv * 0.18 + rSouls * 0.25) *
            (1 + bSoul * 0.50) *
            balanceMult *
            skinSoulMult *
            this.worldSpec.rewardMult;
        const freeUpgradeChance = Math.min(0.70, u.freeUpgrade * 0.025);
        const waveSkipChance = Math.min(0.45, u.waveSkip * 0.018 + (rSkip > 0 ? 0.08 + rSkip * 0.04 : 0));

        const cdReduction = Math.min(
            0.55,
            u.waveSkip * 0.012 + chronoLv * 0.045 + (rCd > 0 ? 0.09 + rCd * 0.04 : 0) + bEcho * 0.12
        );
        const spellCdMult = 1 - cdReduction;
        const slowAuraPct = rSlow > 0 ? Math.min(0.50, 0.12 + rSlow * 0.04) : 0;
        const enemyCountMult = rBal > 0 ? 1.35 : 1.0;
        const bossDmgMult = rBoss > 0 ? 1 + 0.32 + rBoss * 0.15 : 1.0;

        const orbCount = Math.min(6, (orbSkillLv > 0 ? 1 + Math.min(4, Math.ceil(orbSkillLv / 2)) : 0) + bOrb);
        const orbSpeedRad = (1.85 + orbSkillLv * 0.14) * (1 + bOrb * 0.35);
        const orbDamage = baseDamage * (1.25 + orbSkillLv * 0.25) * (1 + labRicochet * 0.18) * synOrbMult;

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
        let lv = this.upgradeLevels[id] ?? 0;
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

    public buyUpgrade(id: MtUpgradeId, profile?: MtProfileData): number {
        if (this.runOver || this.awaitingRevive) return 0;
        const spec = MT_UPGRADE_MAP[id];
        const curLv = this.upgradeLevels[id] ?? 0;
        if (curLv >= spec.maxLevel) return 0;

        const plan = this.getUpgradePurchasePlan(id, this.bulkMode);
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
            case 'damage':
                return st.damage.toFixed(1);
            case 'atkSpeed':
                return `${st.atkSpeed.toFixed(2)}/s`;
            case 'critChance':
                return `${(st.critChance * 100).toFixed(0)}%`;
            case 'critFactor':
                return `×${st.critFactor.toFixed(2)}`;
            case 'range':
                return `${st.range.toFixed(1)}m`;
            case 'multiBounce':
                return `${(st.multishotChance * 100).toFixed(0)}%·${st.multishotTargets}箭`;
            case 'maxHp':
                return `${Math.round(st.maxHp)}`;
            case 'regen':
                return `+${st.regenPerSec.toFixed(1)}/s`;
            case 'defensePct':
                return `${(st.defensePct * 100).toFixed(1)}%`;
            case 'thorns':
                return `${(st.thornsPct * 100).toFixed(0)}%`;
            case 'knockback':
                return `${(st.knockbackChance * 100).toFixed(0)}%`;
            case 'lifesteal':
                return `${(st.lifestealPct * 100).toFixed(1)}%`;
            case 'goldKill':
                return `×${st.goldKillMult.toFixed(2)}`;
            case 'goldWave':
                return `+${st.goldPerWave}`;
            case 'interest':
                return `${(st.interestRate * 100).toFixed(1)}%`;
            case 'soulBonus':
                return `×${st.soulMult.toFixed(2)}`;
            case 'freeUpgrade':
                return `${(st.freeUpgradeChance * 100).toFixed(0)}%`;
            case 'waveSkip':
                return `${(st.waveSkipChance * 100).toFixed(0)}%`;
        }
    }

    /** R43: Preview next-level upgrade stat value cleanly without mutating live game state. */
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

        const meteorDmg = st.damage * 4.2 * (1 + (this._profileRef?.skillLevels.sky_meteor ?? 0) * 0.28);
        for (let i = 0; i < beamCount; i++) {
            const t = targets[i % Math.max(1, targets.length)];
            const tx = t ? t.x : (rng() - 0.5) * 9;
            const tz = t ? t.z : (rng() - 0.5) * 9;
            this._triggerMeteorAt(tx, tz, meteorDmg, 2.55, rng);
        }
        this.events.push({ type: 'meteor', x: 0, z: 0, value: beamCount });
        return true;
    }

    public castUltFrost(rng: () => number = Math.random): boolean {
        if (this.runOver || this.awaitingRevive || this.pendingBoons.length > 0) return false;
        if (this.ultFrostCd > 0) return false;

        const st = this.stats;
        const glacierStacks = this.boonStacks.boon_glacier_dome ?? 0;
        this.ultFrostCd = MT_ULT_FROST_CD * st.spellCdMult * Math.pow(0.78, glacierStacks);
        this.hitstopTimer = Math.max(this.hitstopTimer, MT_HITSTOP_ULT_SEC * 0.8);

        const frostLv = this._profileRef?.skillLevels.frost_dome ?? 0;
        const shieldGrant = Math.round(st.maxHp * (0.34 + frostLv * 0.04 + glacierStacks * 0.12));
        this.shield = Math.min(Math.round(st.maxHp * 1.1), this.shield + shieldGrant);

        // R73: Boss Slam Counterplay! Triggering Frost Ward during Boss Slam telegraph interrupts & staggers Boss!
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

        this._triggerFrostDomePulse(st.range * 0.92, st.damage * (2.1 + frostLv * 0.35), 4.2, 4.0, rng);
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
        const wasActive = this.overdriveTimer > 0.2;
        this.overdriveTimer = Math.max(this.overdriveTimer, durationSec);
        if (!wasActive) {
            this.drops.push({ x: 0, y: 3.3, z: 0, text: '⚡ 星穹超载!', kind: 'crit', timer: 1.15, maxTimer: 1.15 });
            this.events.push({ type: 'overdrive', x: 0, z: 0, value: durationSec, label: '星穹超载！攻速×1.65 · 暴击+25%' });
        }
    }

    public spawnFieldCrystal(rng: () => number = Math.random): MtFieldCrystal {
        const angle = rng() * Math.PI * 2;
        const r = 5.2 + rng() * 2.8;
        const crystal: MtFieldCrystal = {
            id: this._nextId++,
            x: Math.cos(angle) * r,
            z: Math.sin(angle) * r,
            life: MT_CRYSTAL_LIFE_SEC,
            maxLife: MT_CRYSTAL_LIFE_SEC,
            alive: true,
            kind: rng() < 0.35 ? 'gold' : 'mana',
        };
        this.crystals.push(crystal);
        this.events.push({ type: 'crystal_spawn', x: crystal.x, z: crystal.z });
        return crystal;
    }

    /** Active 3D Battlefield Tap: Shatter Mana Shrines for instant Overdrive, or Tap-Smite & Focus-Lock enemies! */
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

        // 1. Check interactive 3D Arcane Mana Shrines first (instant click reward, ignores smite CD!)
        for (let i = 0; i < this.crystals.length; i++) {
            const c = this.crystals[i];
            if (!c.alive) continue;
            if (Math.hypot(c.x - wx, c.z - wz) <= 2.35) {
                c.alive = false;
                this.crystalsShatteredRun++;
                const goldGain = Math.max(12, Math.round((24 + this.wave * 9) * st.goldKillMult * (c.kind === 'gold' ? 1.65 : 1.0)));
                const soulGain = Math.max(1, Math.round((1.5 + this.wave * 0.25) * st.soulMult));
                this.gold += goldGain;
                this.totalGoldEarned += goldGain;
                this.soulsEarned += soulGain;
                this.ultMeteorCd = Math.max(0, this.ultMeteorCd - 4.5);
                this.ultFrostCd = Math.max(0, this.ultFrostCd - 4.5);
                this.beams.push({ x: c.x, z: c.z, radius: 3.4, timer: 0.42, maxTimer: 0.42, colorHex: '#38BDF8' });
                const blastDmg = st.damage * 3.4;
                for (let j = 0; j < this.enemies.length; j++) {
                    const e = this.enemies[j];
                    if (e.alive && Math.hypot(e.x - c.x, e.z - c.z) <= 4.3 + e.radius) {
                        this._damageEnemy(e, blastDmg, true, 'spell', 1.9, profile, rng);
                    }
                }
                this.drops.push({ x: c.x, y: 1.9, z: c.z, text: `+${goldGain}`, kind: 'gold', timer: 1.0, maxTimer: 1.0 });
                this.drops.push({ x: c.x + 0.5, y: 2.35, z: c.z, text: `+${soulGain}`, kind: 'soul', timer: 1.1, maxTimer: 1.1 });
                this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
                this.events.push({ type: 'crystal_shatter', x: c.x, z: c.z, value: goldGain, label: '魔晶破阵！大招冷却 -4.5s' });
                this.triggerOverdrive(MT_OVERDRIVE_DURATION_SEC);
                return { hitCrystal: true, hitEnemy: true, focusedId: this.focusTargetId, smote: true };
            }
        }

        // 2. Find enemy to focus-lock (prefer explicit screen-picked enemy, else nearest within 2.6u)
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
        if (target) {
            this.focusTargetId = target.id;
        }

        if (this.manualSmiteCd > 0) {
            return { hitCrystal: false, hitEnemy: Boolean(target), focusedId: this.focusTargetId, smote: false };
        }

        // 3. Cast tactile Arcane Tap-Smite bolt!
        const sx = target ? target.x : wx;
        const sz = target ? target.z : wz;
        this.manualSmiteCd = MT_SMITE_CD_SEC;
        this.manualSmitesRun++;
        this.mageYawRad = Math.atan2(sx, sz);
        this.mageCastRecoil = Math.max(this.mageCastRecoil, 0.85);
        this.beams.push({ x: sx, z: sz, radius: 1.65, timer: 0.24, maxTimer: 0.24, colorHex: '#38BDF8' });

        const smiteDmg = st.damage * (this.overdriveTimer > 0 ? 1.85 : 1.38);
        let hitAny = false;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            const d = Math.hypot(e.x - sx, e.z - sz);
            if (d <= 2.35 + e.radius) {
                const isDirect = target !== null && e.id === target.id;
                // Boss Slam Counterplay: Tap-Smiting Boss 2x during Slam Windup cracks guard & cancels slam!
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

    public chooseBoon(boonId: MtBoonId): boolean {
        const picked = this.pendingBoons.find((b) => b.id === boonId);
        if (!picked) return false;
        this.boonStacks[boonId] = (this.boonStacks[boonId] ?? 0) + 1;
        this.chosenBoonCount++;
        this.pendingBoons = [];

        // Apply instant effects for economy/survival boons
        const prevMaxHp = this.maxHp;
        this._statsDirty = true;
        const st = this.stats;
        this.maxHp = st.maxHp;
        if (this.maxHp > prevMaxHp) {
            this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMaxHp));
        }
        if (boonId === 'boon_golden_greed') {
            const bonus = Math.round(60 * this.worldSpec.rewardMult);
            this.gold += bonus;
            this.totalGoldEarned += bonus;
        } else if (boonId === 'boon_vital_surge') {
            this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.6);
        } else if (boonId === 'boon_glacier_dome') {
            this.shield = Math.min(this.maxHp, this.shield + Math.round(this.maxHp * 0.4));
        }
        this._syncOrbsArray(st.orbCount);
        this.events.push({ type: 'upgrade', label: `祝福：${picked.nameZh}` });
        return true;
    }

    public draftRogueliteBoons(rng: () => number = Math.random): MtBoonSpec[] {
        const available = MT_BOONS.filter((b) => (this.boonStacks[b.id] ?? 0) < b.maxStacks);
        if (available.length <= 3) return available.slice();

        // Game-Feel Rule 3.4: 1 build amplifier + 1 mechanic twist + 1 survival/econ safety card
        const pickFrom = (pool: MtBoonSpec[], used: Set<MtBoonId>): MtBoonSpec | null => {
            const cands = pool.filter((b) => !used.has(b.id));
            if (cands.length === 0) return null;
            const grimBonus = (this._profileRef?.skillLevels.grimoire_mastery ?? 0) * 0.14;
            const weights = cands.map((c) => (c.rarity === 'epic' ? 1 + grimBonus * 2 : c.rarity === 'rare' ? 1.2 : 1));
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

    /** TapTap Voluntary IAA Revival (1x per run): full HP + shield + knockback screen clear! */
    public reviveWithShield(rng: () => number = Math.random): boolean {
        if (!this.awaitingRevive || this.reviveUsed) return false;
        this.reviveUsed = true;
        this.awaitingRevive = false;
        this.reviveCountdown = 0;
        this.hp = this.maxHp;
        this.shield = Math.round(this.maxHp * 0.5);
        this.hpTrail = 1;
        this.gutsInvulnTimer = 2.5;
        this._triggerFrostDomePulse(this.stats.range * 1.15, this.stats.damage * 4.0, 5.8, 4.5, rng);
        this.events.push({ type: 'guts', label: '圣盾满血复活！' });
        return true;
    }

    public declineRevive(profile: MtProfileData): MtRunSummary {
        this.awaitingRevive = false;
        return this.finishRun(profile);
    }

    public finishRun(profile: MtProfileData): MtRunSummary {
        if (this.summary) return this.summary;
        this.runOver = true;
        this.awaitingRevive = false;

        const prevBest = profile.bestWaveByWorld[this.worldIndex] ?? 0;
        const isNewRecord = this.wave > prevBest;
        if (isNewRecord) {
            profile.bestWaveByWorld[this.worldIndex] = this.wave;
        }
        profile.souls += this.soulsEarned;
        profile.gems += this.gemsEarned;
        profile.totalBossKills += this.bossesSlain;
        profile.totalEnemiesSlain += this.enemiesSlain;
        profile.totalRuns += 1;
        profile.lastActiveMs = Date.now();

        const totalDmg = Math.max(1, this.dmgFromPrimary + this.dmgFromSpells + this.dmgFromOrbsThorns);
        const grade: 'SS' | 'S' | 'A' | 'B' =
            this.wave >= 20 ? 'SS' : this.wave >= 12 ? 'S' : this.wave >= 6 ? 'A' : 'B';
        // R76: Compact TapTap offline share record code
        const recordCode = `AS-W${this.worldIndex + 1}-V${this.wave}-B${this.bossesSlain}-${grade}`;

        this.summary = {
            worldIndex: this.worldIndex,
            worldNameZh: this.worldSpec.nameZh,
            waveReached: this.wave,
            isNewRecord,
            enemiesSlain: this.enemiesSlain,
            bossesSlain: this.bossesSlain,
            soulsEarned: this.soulsEarned,
            gemsEarned: this.gemsEarned,
            goldEarned: Math.round(this.totalGoldEarned),
            durationSec: Math.round(this.runTimeSec),
            dpsPrimary: this.dmgFromPrimary / totalDmg,
            dpsSpells: this.dmgFromSpells / totalDmg,
            dpsOrbsThorns: this.dmgFromOrbsThorns / totalDmg,
            rankGrade: grade,
            recordCode,
            doubledByAd: false,
        };
        checkAndGrantAchievements(profile, this.wave);
        this.events.push({ type: 'defeat' });
        return this.summary;
    }

    /** TapTap Voluntary IAA Double-Souls Reward on Summary Screen. */
    public applyAdDoubleSouls(profile: MtProfileData): number {
        if (!this.summary || this.summary.doubledByAd || this.summary.soulsEarned <= 0) return 0;
        const bonus = this.summary.soulsEarned;
        profile.souls += bonus;
        this.summary.soulsEarned += bonus;
        this.summary.doubledByAd = true;
        return bonus;
    }

    public step(rawDt: number, profile: MtProfileData, rng: () => number = Math.random): void {
        this._profileRef = profile;
        this.events.length = 0;

        const clampedDt = Math.min(Math.max(0, rawDt), MT_MAX_FRAME_DT);

        // Update VFX timers even during pause/revive so visuals never freeze rigidly
        this._stepVisualFx(clampedDt);

        if (this.runOver) return;

        // Revival countdown ticks in real time (not scaled by speedMode)
        if (this.awaitingRevive) {
            this.reviveCountdown -= clampedDt;
            if (this.reviveCountdown <= 0) {
                this.finishRun(profile);
            }
            return;
        }

        // Pause combat cleanly while choosing Roguelite 3-Choice Boons
        if (this.pendingBoons.length > 0) return;

        // Hitstop freezes combat ticks briefly on Boss kill / Ult for crunchy impact (UI stays responsive)
        if (this._microHitstopCd > 0) {
            this._microHitstopCd = Math.max(0, this._microHitstopCd - clampedDt);
        }
        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
            return;
        }

        // Allow 3x speed only when Chrono Clock is unlocked, otherwise cap at 2x
        const effectiveSpeed = this.speedMode === 3 && (profile.skillLevels.chrono_clock ?? 0) <= 0 ? 2 : this.speedMode;
        const dt = clampedDt * effectiveSpeed;
        this.runTimeSec += dt;

        const st = this.stats;
        this.maxHp = st.maxHp;
        this._syncOrbsArray(st.orbCount);

        // Passive regeneration & cooldowns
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
        if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        if (this.mageCastRecoil > 0) this.mageCastRecoil = Math.max(0, this.mageCastRecoil - clampedDt * 6.5);
        if (this.killStreakTimer > 0) {
            this.killStreakTimer -= dt;
            if (this.killStreakTimer <= 0) this.killStreak = 0;
        }

        // Rolling Live DPS tracker (zero-GC EMA updated 4x/sec)
        this._dpsSampleTimer += dt;
        if (this._dpsSampleTimer >= 0.25) {
            const instDps = this._dpsBucket / Math.max(0.05, this._dpsSampleTimer);
            this.liveDps = this.liveDps <= 1 ? instDps : this.liveDps * 0.62 + instDps * 0.38;
            this._dpsBucket = 0;
            this._dpsSampleTimer = 0;
        }

        // Interactive 3D Arcane Mana Shrines lifecycle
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
        if (this.crystals.length < 2) {
            this.crystalSpawnTimer -= dt;
            if (this.crystalSpawnTimer <= 0) {
                this.crystalSpawnTimer = MT_CRYSTAL_SPAWN_SEC;
                this.spawnFieldCrystal(rng);
            }
        }

        // Wave tension-release-breather pacing (Game-Feel 3.3)
        this._stepWaveSpawning(dt, st, rng);

        // Auto-attack primary bolt (accelerated 1.65x during Arcane Overdrive!)
        this.shootCooldown -= dt;
        if (this.shootCooldown <= 0) {
            const fired = this._tryFirePrimary(st, rng);
            const overdriveSpd = this.overdriveTimer > 0 ? 1.65 : 1.0;
            this.shootCooldown = fired ? 1 / Math.max(0.4, st.atkSpeed * overdriveSpd) : 0.08;
        }

        // Auto-cast Skill Tree spells
        this._stepAutoSkills(dt, profile, st, rng);

        // Orbiting Arcane Orbs
        this._stepOrbs(dt, st, profile, rng);

        // Projectiles
        this._stepProjectiles(dt, st, profile, rng);

        // Enemies movement & tower attacks
        this._stepEnemies(dt, st, profile, rng);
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
        if (this.drops.length > 44) {
            this.drops.splice(0, this.drops.length - 44);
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

        // Spawn Boss every 5 waves (Wave 5, 10, 15, 20...)
        if (this.wave % 5 === 0 && !this.bossSpawnedThisWave && this.waveTimer >= 2.0) {
            this.bossSpawnedThisWave = true;
            this._spawnEnemy('boss', rng);
            this.events.push({ type: 'boss_spawn', value: this.wave, label: `第 ${this.wave} 波首领降临！` });
        }

        // R74: Mini-Elite Soul Burst Champion on Waves 3, 7, 13, 17... (mid-wave climax between Boss waves!)
        if (this.wave % 5 === 3 && !this.eliteSpawnedThisWave && this.waveTimer >= 3.2) {
            this.eliteSpawnedThisWave = true;
            this._spawnEnemy(this.wave >= 7 ? 'golem' : 'caster', rng, true);
        }

        if (this.enemiesRemainingToSpawn > 0 && aliveCount < MT_MAX_ENEMIES) {
            // Three-stage wave curve: ramp up fast mid-wave, ease off near end
            const progress = Math.min(1, this.waveTimer / MT_WAVE_SPAWN_SEC);
            const tempoMult = progress < 0.65 ? 1.18 : 0.72;
            const interval = Math.max(0.22, (MT_WAVE_SPAWN_SEC / Math.max(6, 8 + this.wave * 2.1)) / tempoMult);
            this.spawnAccum -= dt;
            if (this.spawnAccum <= 0) {
                this.spawnAccum = interval;
                this.enemiesRemainingToSpawn--;
                const kind = this._rollEnemyKind(rng);
                this._spawnEnemy(kind, rng);
            }
        }

        // Complete wave once all enemies spawned and cleared
        if (this.enemiesRemainingToSpawn <= 0 && aliveCount === 0) {
            this._completeWave(st, rng);
        }
    }

    private _rollEnemyKind(rng: () => number): MtEnemyKind {
        const r = rng();
        if (this.wave >= 4 && r < 0.14) return 'golem';
        if (this.wave >= 3 && r < 0.34) return 'caster';
        if (this.wave >= 2 && r < 0.56) return 'imp';
        return 'goblin';
    }

    private _triggerMicroHitstop(sec = MT_HITSTOP_CRIT_SEC): void {
        if (this._microHitstopCd > 0) return;
        this._microHitstopCd = 0.45;
        this.hitstopTimer = Math.max(this.hitstopTimer, sec);
    }

    private _triggerThermalShatter(origin: MtEnemy, baseHitDmg: number, profile: MtProfileData | null, rng: () => number): void {
        origin.chillTimer = 0;
        const shatterDmg = baseHitDmg * 1.5;
        for (let k = 0; k < this.enemies.length; k++) {
            const other = this.enemies[k];
            if (!other.alive) continue;
            if (Math.hypot(other.x - origin.x, other.z - origin.z) <= 3.2 + other.radius) {
                this._damageEnemy(other, shatterDmg, true, 'spell', 1.15, profile, rng);
            }
        }
        this._triggerMicroHitstop(MT_HITSTOP_CRIT_SEC);
        if (this.drops.length < 40) {
            this.drops.push({ x: origin.x, y: 2.15, z: origin.z, text: '冰火裂变!', kind: 'crit', timer: 0.95, maxTimer: 0.95 });
        }
        this.events.push({ type: 'shatter', x: origin.x, z: origin.z, value: shatterDmg, label: '冰火裂变!' });
    }

    private _spawnEnemy(kind: MtEnemyKind, rng: () => number, elite = false, posOverride?: { x: number; z: number }): void {
        const w = this.wave;
        const ws = this.worldSpec;
        // Subtle bounded DDA adjustment (-10% to +8% speed/hp)
        const ddaMult = 1 - Math.max(-0.08, Math.min(0.10, this._ddaPressure * 0.1));

        const hpGrowth = Math.pow(1.21, w - 1) * (1 + (w - 1) * 0.16) * ws.enemyHpScale * ddaMult;
        const dmgGrowth = Math.pow(1.13, w - 1) * ws.enemyDmgScale * ddaMult;

        let x: number;
        let z: number;
        if (posOverride) {
            x = posOverride.x;
            z = posOverride.z;
        } else {
            const angle = rng() * Math.PI * 2;
            const dist = MT_SPAWN_RADIUS + rng() * 1.4;
            x = Math.cos(angle) * dist;
            z = Math.sin(angle) * dist;
        }

        let hp = 28 * hpGrowth;
        let speed = 2.05 + Math.min(1.1, w * 0.03);
        let damage = 11 * dmgGrowth;
        let radius = 0.55;
        let attackRange = MT_TOWER_RADIUS + 0.55;
        let attackCd = 1.05;
        let goldReward = 3 + w * 0.55;
        let soulReward = w >= 2 ? 0.55 + w * 0.12 : 0.35;

        if (kind === 'imp') {
            hp *= 0.68;
            speed *= 1.45;
            damage *= 0.8;
            radius = 0.45;
            goldReward *= 1.1;
        } else if (kind === 'caster') {
            hp *= 0.92;
            speed *= 0.95;
            damage *= 1.05;
            attackRange = 6.2;
            attackCd = 1.9;
            goldReward *= 1.35;
            soulReward *= 1.35;
        } else if (kind === 'golem') {
            hp *= 2.85;
            speed *= 0.62;
            damage *= 1.65;
            radius = 0.85;
            goldReward *= 2.4;
            soulReward *= 2.2;
        } else if (kind === 'boss') {
            hp = 290 * hpGrowth;
            speed = 1.15;
            damage = 34 * dmgGrowth;
            radius = 1.25;
            attackRange = MT_TOWER_RADIUS + 1.1;
            attackCd = 1.35;
            goldReward = 32 + w * 5.5;
            soulReward = 9 + w * 2.1;
        }

        if (elite && kind !== 'boss') {
            hp *= 1.75;
            damage *= 1.2;
            radius *= 1.18;
            goldReward *= 2.4;
            soulReward += 3.0;
        }

        this.enemies.push({
            id: this._nextId++,
            kind,
            x,
            z,
            prevX: x,
            prevZ: z,
            vx: 0,
            vz: 0,
            yawRad: Math.atan2(-x, -z),
            hp,
            maxHp: hp,
            speed,
            damage,
            radius,
            attackRange,
            attackCd,
            attackTimer: 0.4,
            attackWindup: 0,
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
            bossSlamCounter: 0,
            bossSlamWindup: 0,
            bossSlamSmiteHits: 0,
            alive: true,
            wobblePhase: rng() * Math.PI * 2,
        });
    }

    private _completeWave(st: MtDerivedStats, rng: () => number): void {
        const interestGain = Math.min(st.interestCap, Math.round(this.gold * st.interestRate));
        const waveGold = st.goldPerWave + interestGain;
        this.gold += waveGold;
        this.totalGoldEarned += waveGold;

        const waveSouls = Math.max(1, Math.round((1.5 + this.wave * 0.65) * st.soulMult));
        this.soulsEarned += waveSouls;

        // Milestone Gems every 5 waves so TapTap players feel generous free progression
        if (this.wave % 5 === 0) {
            const milestoneGems = 12 + this.worldIndex * 6;
            this.gemsEarned += milestoneGems;
            this.drops.push({ x: 0, y: 2.9, z: 0, text: `+${milestoneGems} 宝石`, kind: 'gem', timer: 1.35, maxTimer: 1.35 });
        }

        // Free Upgrade proc
        if (st.freeUpgradeChance > 0 && rng() < st.freeUpgradeChance) {
            const cands = MT_UPGRADES.filter((u) => (this.upgradeLevels[u.id] ?? 0) < u.maxLevel);
            if (cands.length > 0) {
                const picked = cands[Math.floor(rng() * cands.length)];
                this.upgradeLevels[picked.id] = (this.upgradeLevels[picked.id] ?? 0) + 1;
                this._statsDirty = true;
                this.drops.push({ x: 0.6, y: 2.6, z: 0, text: `免费进阶：${picked.nameZh}`, kind: 'info', timer: 1.3, maxTimer: 1.3 });
            }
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

        // Update best wave live so unlocks/achievements trigger smoothly
        if (this._profileRef && this.wave > (this._profileRef.bestWaveByWorld[this.worldIndex] ?? 0)) {
            this._profileRef.bestWaveByWorld[this.worldIndex] = this.wave;
            checkAndGrantAchievements(this._profileRef, this.wave);
        }

        // Early-run Wave 2 starter draft + every 5 waves (Wave 5, 10, 15...) offer Roguelite 3-Choice Boons!
        if (this.wave === 2 || this.wave % 5 === 0) {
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
        if (this.focusTargetId !== null && !focusAlive) {
            this.focusTargetId = null;
        }
        if (inRange.length === 0) return false;

        const focusId = this.focusTargetId;
        const prio = this.targetPriority;
        const rankBoss = (e: MtEnemy): number => (e.kind === 'boss' ? 3 : e.elite ? 2 : e.kind === 'golem' ? 1 : 0);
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

        for (let i = 0; i < targetCount; i++) {
            const target = inRange[i].enemy;
            const isCrit = rng() < effCritChance;
            const dist = Math.sqrt(inRange[i].distSq);
            let dmg = st.damage * (1 + dist * st.dmgPerMeter);
            if (focusId !== null && target.id === focusId) dmg *= 1.15;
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
                this.flameRingTimer = 3.6 * st.spellCdMult;
                const boonFlame = this.boonStacks.boon_inferno_ring ?? 0;
                const radius = (4.6 + flameLv * 0.28) * (1 + boonFlame * 0.25);
                const dmg = st.damage * (1.35 + flameLv * 0.32) * (1 + boonFlame * 0.75);
                this.rings.push({ radius: 1.5, maxRadius: radius, timer: 0.45, maxTimer: 0.45, kind: 'flame' });
                for (let i = 0; i < this.enemies.length; i++) {
                    const e = this.enemies[i];
                    if (!e.alive) continue;
                    if (Math.hypot(e.x, e.z) <= radius + e.radius) {
                        const wasChilled = e.chillTimer > 0;
                        e.burnTimer = Math.max(e.burnTimer, 2.2);
                        this._damageEnemy(e, dmg, false, 'spell', 0.45, profile, rng);
                        if (wasChilled) {
                            this._triggerThermalShatter(e, dmg, profile, rng);
                        }
                    }
                }
                this.events.push({ type: 'flame_ring', x: 0, z: 0 });
            }
        }

        const meteorLv = profile.skillLevels.sky_meteor ?? 0;
        if (meteorLv > 0) {
            this.skyMeteorTimer -= dt;
            if (this.skyMeteorTimer <= 0 && this.getAliveEnemyCount() > 0) {
                this.skyMeteorTimer = 4.8 * st.spellCdMult;
                const beams = 1 + Math.floor(meteorLv / 4) + (this.boonStacks.boon_meteor_cascade ?? 0);
                const targets = this.enemies
                    .filter((e) => e.alive && Math.hypot(e.x, e.z) <= st.range + 2.5)
                    .sort((a, b) => b.hp - a.hp);
                if (targets.length > 0) {
                    const dmg = st.damage * (2.6 + meteorLv * 0.52);
                    for (let i = 0; i < Math.min(beams, targets.length); i++) {
                        this._triggerMeteorAt(targets[i].x, targets[i].z, dmg, 2.2, rng);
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
                const shieldAmt = Math.round(st.maxHp * (0.14 + frostLv * 0.025));
                this.shield = Math.min(this.maxHp, this.shield + shieldAmt);
                this._triggerFrostDomePulse(Math.min(st.range * 0.72, 6.2 + frostLv * 0.22), st.damage * (1.1 + frostLv * 0.25), 2.4, 3.0, rng);
            }
        }
    }

    private _triggerMeteorAt(tx: number, tz: number, dmg: number, radius: number, rng: () => number = Math.random): void {
        this.beams.push({ x: tx, z: tz, radius, timer: 0.42, maxTimer: 0.42, colorHex: '#FBBF24' });
        const profile = this._profileRef;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.alive) continue;
            if (Math.hypot(e.x - tx, e.z - tz) <= radius + e.radius) {
                const wasChilled = e.chillTimer > 0;
                const hitDmg = dmg * (e.kind === 'boss' ? this.stats.bossDmgMult : 1);
                this._damageEnemy(e, hitDmg, false, 'spell', 0.8, profile, rng);
                if (wasChilled) {
                    this._triggerThermalShatter(e, hitDmg, profile, rng);
                }
            }
        }
        // Storm Meteor Fusion: if both Sky Meteor and Chain Nova are unlocked, fork 2 lightning arcs from impact!
        if (profile && (profile.skillLevels.sky_meteor ?? 0) > 0 && (profile.skillLevels.chain_nova ?? 0) > 0) {
            const candidates: Array<{ enemy: MtEnemy; dist: number }> = [];
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                const d = Math.hypot(e.x - tx, e.z - tz);
                if (d <= radius + 4.8) {
                    candidates.push({ enemy: e, dist: d });
                }
            }
            candidates.sort((a, b) => a.dist - b.dist);
            const forkCount = Math.min(2, candidates.length);
            for (let f = 0; f < forkCount; f++) {
                const t = candidates[f].enemy;
                if (!t.alive) continue;
                this.chains.push({ x1: tx, z1: tz, x2: t.x, z2: t.z, timer: 0.24, colorHex: '#38BDF8' });
                this._damageEnemy(t, dmg * 0.45, false, 'spell', 0.25, profile, rng);
                this.events.push({ type: 'chain', x: t.x, z: t.z });
            }
        }
    }

    private _triggerFrostDomePulse(radius: number, dmg: number, knockForce: number, chillSec: number, rng: () => number = Math.random): void {
        this.rings.push({ radius: 1.6, maxRadius: radius, timer: 0.55, maxTimer: 0.55, kind: 'frost' });
        const profile = this._profileRef;
        for (let i = 0; i < this.enemies.length; i++) {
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
        for (let i = 0; i < this.orbs.length; i++) {
            const o = this.orbs[i];
            o.angle = (o.angle + st.orbSpeedRad * dt) % (Math.PI * 2);
            o.x = Math.cos(o.angle) * orbitR;
            o.z = Math.sin(o.angle) * orbitR;

            const blazingOrbs = (profile.skillLevels.arcane_orbs ?? 0) > 0 && (profile.skillLevels.flame_ring ?? 0) > 0;
            for (let j = 0; j < this.enemies.length; j++) {
                const e = this.enemies[j];
                if (!e.alive || e.orbHitCd > 0) continue;
                const d = Math.hypot(e.x - o.x, e.z - o.z);
                if (d <= e.radius + 0.72) {
                    e.orbHitCd = 0.42;
                    if (blazingOrbs) {
                        e.burnTimer = Math.max(e.burnTimer, 2.0);
                    }
                    this._damageEnemy(e, st.orbDamage, false, 'orb', 0.85, profile, rng);
                }
            }
        }
    }

    private _stepProjectiles(dt: number, st: MtDerivedStats, profile: MtProfileData, rng: () => number): void {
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
                    // Player-favored hurtbox: slightly smaller than visual tower (Game-Feel 4.1)
                    const angle = Math.atan2(p.z, p.x);
                    this._damageTower(p.damage, null, angle, profile, rng);
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            // Homing assist toward target if still alive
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

            // Player-favored attack hitbox (+20% forgiveness)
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
                this._damageEnemy(hitEnemy, p.damage, p.isCrit, 'primary', p.knockbackForce, profile, rng);

                // Chain Nova skill on Crit
                const chainLv = profile.skillLevels.chain_nova ?? 0;
                if (p.isCrit && chainLv > 0) {
                    this._triggerChainLightning(hitEnemy, p.damage * (0.48 + chainLv * 0.1), chainLv, profile, rng);
                }

                // Bounce shot ricochet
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
                if (this.drops.length < 40) {
                    this.drops.push({ x: target.x, y: 1.85, z: target.z, text: '雷链引爆!', kind: 'crit', timer: 0.75, maxTimer: 0.75 });
                }
                this.events.push({ type: 'chain', x: target.x, z: target.z, value: blastDmg, label: 'chain_blast' });
                for (let k = 0; k < this.enemies.length; k++) {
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

        const maxHops = 1 + Math.floor(chainLv / 3);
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
            e.wobblePhase += dt * (e.kind === 'boss' ? 4.2 : 8.5);
            e.prevX = e.x;
            e.prevZ = e.z;

            // Burn DoT tick (discrete 4Hz cadence without bleaching flashTimer / hitSquash / 60Hz hit spam)
            if (e.burnTimer > 0) {
                e.burnTimer = Math.max(0, e.burnTimer - dt);
                const accum = (e.burnTickAccum ?? 0) + dt;
                if (accum >= 0.25 || e.burnTimer <= 0) {
                    const ticks = accum >= 0.25 ? Math.floor(accum / 0.25) : 0;
                    const tickDt = ticks > 0 ? ticks * 0.25 : accum;
                    e.burnTickAccum = ticks > 0 ? accum - tickDt : 0;
                    if (tickDt > 0) {
                        this._damageEnemy(e, st.damage * 0.45 * tickDt, false, 'spell', 0, profile, rng, true);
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

            // Boss Phase 2 enrage at 50% HP: summon 3 imp flankers + fire 3-bolt spread!
            if (e.kind === 'boss' && !e.phase2 && e.hp <= e.maxHp * 0.5) {
                e.phase2 = true;
                e.speed *= 1.25;
                this.rings.push({ radius: 1.0, maxRadius: 4.5, timer: 0.5, maxTimer: 0.5, kind: 'boss_slam' });
                this.drops.push({ x: e.x, y: 2.8, z: e.z, text: '首领狂暴！', kind: 'crit', timer: 1.2, maxTimer: 1.2 });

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
                    const rx = ux * ca - uz * sa;
                    const rz = ux * sa + uz * ca;
                    this.projectiles.push({
                        id: this._nextId++,
                        fromEnemy: true,
                        x: e.x,
                        y: 1.45,
                        z: e.z,
                        prevX: e.x,
                        prevZ: e.z,
                        vx: rx * 8.4,
                        vz: rz * 8.4,
                        targetId: -1,
                        damage: e.damage * 0.45,
                        isCrit: false,
                        bouncesLeft: 0,
                        knockbackForce: 0,
                        colorHex: '#F43F5E',
                        life: 2.4,
                        alive: true,
                    });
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
                // Face strictly along inward march vector toward the Castle (never flip backward on knockback!)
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
                // R73: Boss heavy slam telegraph windup (0.85s warning ring every 3rd Boss strike!)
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
                    // Standard anticipation telegraph windup in the final 0.32s before strike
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
                        if (e.kind === 'caster') {
                            const len = Math.max(0.001, Math.hypot(e.x, e.z));
                            this.projectiles.push({
                                id: this._nextId++,
                                fromEnemy: true,
                                x: e.x,
                                y: 1.2,
                                z: e.z,
                                prevX: e.x,
                                prevZ: e.z,
                                vx: (-e.x / len) * 7.8,
                                vz: (-e.z / len) * 7.8,
                                targetId: -1,
                                damage: e.damage,
                                isCrit: false,
                                bouncesLeft: 0,
                                knockbackForce: 0,
                                colorHex: '#38BDF8',
                                life: 2.2,
                                alive: true,
                            });
                        } else {
                            this._damageTower(e.damage, e, angle, profile, rng);
                        }
                    }
                }
            }

            // Decay knockback velocity smoothly
            const damp = Math.max(0, 1 - dt * 6.5);
            e.vx *= damp;
            e.vz *= damp;
        }
    }

    private _damageEnemy(
        e: MtEnemy,
        amount: number,
        isCrit: boolean,
        source: 'primary' | 'spell' | 'orb',
        knockForce: number,
        profile: MtProfileData | null,
        rng: () => number,
        silentTick = false
    ): void {
        if (!e.alive || amount <= 0) return;

        e.hp -= amount;
        if (!silentTick) {
            e.flashTimer = 0.11;
            e.hitSquash = Math.min(1.0, e.hitSquash + (isCrit ? 1.0 : 0.72));
        }

        if (source === 'primary') this.dmgFromPrimary += amount;
        else if (source === 'spell') this.dmgFromSpells += amount;
        else this.dmgFromOrbsThorns += amount;
        this._dpsBucket += amount;

        // Pyro execute boon (below 18% HP non-boss instant execute + real fiery 2.8u AoE chain blast!)
        const pyroExec = this.boonStacks.boon_pyro_execute ?? 0;
        let pyroBlasted = false;
        const execThreshold = 0.18 + Math.max(0, pyroExec - 1) * 0.05;
        if (pyroExec > 0 && e.kind !== 'boss' && e.hp > 0 && e.hp / Math.max(1, e.maxHp) <= execThreshold) {
            e.hp = 0;
            pyroBlasted = true;
        }

        // Lifesteal heal
        const st = this.stats;
        if (st.lifestealPct > 0 && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + amount * st.lifestealPct);
        }

        // Knockback push radially away from tower
        if (knockForce > 0) {
            const resist = e.kind === 'boss' ? 0.18 : e.kind === 'golem' ? 0.45 : 1.0;
            const len = Math.max(0.001, Math.hypot(e.x, e.z));
            e.vx += (e.x / len) * knockForce * resist * 4.4;
            e.vz += (e.z / len) * knockForce * resist * 4.4;
        }

        if (!silentTick) {
            if (isCrit && this.drops.length < 38) {
                this.drops.push({ x: e.x, y: 1.5, z: e.z, text: `${Math.round(amount)}!`, kind: 'crit', timer: 0.55, maxTimer: 0.55 });
            }
            this.events.push({ type: isCrit ? 'crit' : 'hit', x: e.x, z: e.z, value: amount });
        }

        if (e.hp <= 0) {
            this._killEnemy(e, profile, rng);
            if (pyroBlasted && this._detonationDepth < 3) {
                this._detonationDepth++;
                try {
                    const blastDmg = Math.max(st.damage * 1.4, e.maxHp * 0.28);
                    if (this.drops.length < 40) {
                        this.drops.push({ x: e.x, y: 1.85, z: e.z, text: '余烬引爆!', kind: 'crit', timer: 0.75, maxTimer: 0.75 });
                    }
                    this.events.push({ type: 'crit', x: e.x, z: e.z, value: blastDmg, label: 'pyro_blast' });
                    for (let k = 0; k < this.enemies.length; k++) {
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

    private _killEnemy(e: MtEnemy, profile: MtProfileData | null, rng: () => number): void {
        if (!e.alive) return;
        e.alive = false;
        this.enemiesSlain++;
        this.killStreak++;
        this.killStreakTimer = MT_STREAK_WINDOW_SEC;
        if (this.killStreak > this.maxKillStreak) this.maxKillStreak = this.killStreak;

        const st = this.stats;
        const streakBonus = 1 + Math.min(0.4, this.killStreak * 0.015);
        const overdriveGold = this.overdriveTimer > 0 ? 1.2 : 1.0;
        const goldGain = Math.max(1, Math.round(e.goldReward * st.goldKillMult * streakBonus * overdriveGold));
        if (this.killStreak > 0 && this.killStreak % 12 === 0) {
            this.triggerOverdrive(4.5);
        }
        this.gold += goldGain;
        this.totalGoldEarned += goldGain;

        const soulExact = e.soulReward * st.soulMult;
        const soulGain = Math.floor(soulExact) + (rng() < soulExact - Math.floor(soulExact) ? 1 : 0);
        if (soulGain > 0) this.soulsEarned += soulGain;

        this.drops.push({ x: e.x, y: 1.1, z: e.z, text: `+${goldGain}`, kind: 'gold', timer: 0.72, maxTimer: 0.72 });
        if (soulGain > 0) {
            this.drops.push({ x: e.x + 0.45, y: 1.55, z: e.z, text: `+${soulGain}`, kind: 'soul', timer: 0.85, maxTimer: 0.85 });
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
            const gemGain = (16 + this.worldIndex * 8 + hunterBonus) * soulBoonMult;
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

    private _damageTower(rawDmg: number, attacker: MtEnemy | null, angleRad: number, profile: MtProfileData, rng: () => number = Math.random): void {
        if (this.gutsInvulnTimer > 0 || this.runOver || this.awaitingRevive) return;

        const st = this.stats;
        // Nonlinear last-stand armor bonus below 20% HP (Game-Feel 4.2)
        const lowHpMercy = this.hp / Math.max(1, this.maxHp) < 0.20 ? 0.76 : 1.0;
        let dmg = Math.max(1, rawDmg * (1 - st.defensePct) * lowHpMercy);

        // Directional subtle edge threat arc (never ugly full-screen red)
        this.edgeThreats.push({ angleRad, timer: 0.42, maxTimer: 0.42, intensity: Math.min(1, dmg / Math.max(25, this.maxHp * 0.14)) });

        // Thorns reflection keeps Defense builds viable even against high-world Bosses!
        if (attacker && attacker.alive && st.thornsPct > 0) {
            const thornDmg = attacker.maxHp * st.thornsPct * (attacker.kind === 'boss' ? 0.35 : 0.72);
            const extraKb = (this.boonStacks.boon_thorn_bastion ?? 0) > 0 ? 2.4 : 0.4;
            this._damageEnemy(attacker, thornDmg, false, 'orb', extraKb, profile, rng);
        }

        // Absorb with Shield first
        if (this.shield > 0) {
            const absorbed = Math.min(this.shield, dmg);
            this.shield -= absorbed;
            dmg -= absorbed;
        }

        if (dmg > 0) {
            const prevHpRatio = this.hp / Math.max(1, this.maxHp);
            this.hp -= dmg;
            this._ddaPressure = Math.min(1.0, this._ddaPressure + 0.16);
            this.events.push({ type: 'tower_hit', value: dmg });

            // Guts Last-Stand protection (triggers once per cooldown if hit from >15% HP)
            if (this.hp <= 0 && prevHpRatio > 0.15 && this.gutsCooldown <= 0) {
                const aegisLv = profile.skillLevels.aegis_guts ?? 0;
                this.hp = aegisLv > 0 ? Math.round(this.maxHp * (0.28 + aegisLv * 0.05)) : 1;
                this.gutsCooldown = MT_GUTS_COOLDOWN_SEC;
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
                    this.finishRun(profile);
                }
            }
        }
    }
}

// ============================================================================
// Pure Meta-Progression Controllers (Skill Tree / Runes / Labs / Quests / Ranks)
// ============================================================================

export function upgradeSkillTreeNode(profile: MtProfileData, skillId: MtSkillId): { ok: boolean; reasonZh: string; newLevel: number } {
    const check = canUpgradeSkill(profile, skillId);
    if (!check.ok) return { ok: false, reasonZh: check.reasonZh, newLevel: profile.skillLevels[skillId] ?? 0 };
    profile.souls -= check.cost;
    profile.skillLevels[skillId] = (profile.skillLevels[skillId] ?? 0) + 1;
    checkAndGrantAchievements(profile, Math.max(...profile.bestWaveByWorld));
    return { ok: true, reasonZh: '升级成功', newLevel: profile.skillLevels[skillId] };
}

export function pullRunesGacha(
    profile: MtProfileData,
    count: 1 | 5,
    rng: () => number = Math.random,
    freeSupply = false
): { ok: boolean; results: MtRunePullItem[]; reasonZh: string } {
    const cost = freeSupply ? 0 : count === 5 ? RUNE_PULL_5_COST : RUNE_PULL_1_COST;
    if (profile.gems < cost) return { ok: false, results: [], reasonZh: '绿宝石不足' };
    profile.gems -= cost;

    const commons = MT_RUNES.filter((r) => r.rarity === 'common');
    const rares = MT_RUNES.filter((r) => r.rarity === 'rare');
    const epics = MT_RUNES.filter((r) => r.rarity === 'epic');

    const results: MtRunePullItem[] = [];
    for (let i = 0; i < count; i++) {
        const roll = rng();
        const pool = roll < 0.14 ? epics : roll < 0.44 ? rares : commons;
        const picked = pool[Math.floor(rng() * pool.length)];
        const prevLv = profile.runeLevels[picked.id] ?? 0;
        let isNew = false;
        let leveledUp = false;
        if (prevLv <= 0) {
            profile.runeLevels[picked.id] = 1;
            profile.runeCopies[picked.id] = 0;
            isNew = true;
            if (profile.equippedRunes.length < profile.unlockedRuneSlots && !profile.equippedRunes.includes(picked.id)) {
                profile.equippedRunes.push(picked.id);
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
    checkAndGrantAchievements(profile, Math.max(...profile.bestWaveByWorld));
    return { ok: true, results, reasonZh: '抽取成功' };
}

export function toggleEquipRune(profile: MtProfileData, runeId: MtRuneId): { ok: boolean; equipped: boolean; reasonZh: string } {
    if ((profile.runeLevels[runeId] ?? 0) <= 0) return { ok: false, equipped: false, reasonZh: '尚未解锁该符文' };
    const idx = profile.equippedRunes.indexOf(runeId);
    if (idx >= 0) {
        profile.equippedRunes.splice(idx, 1);
        return { ok: true, equipped: false, reasonZh: '已卸下' };
    }
    if (profile.equippedRunes.length >= profile.unlockedRuneSlots) {
        return { ok: false, equipped: false, reasonZh: '装备槽已满' };
    }
    profile.equippedRunes.push(runeId);
    return { ok: true, equipped: true, reasonZh: '已装备' };
}

export function unlockNextRuneSlot(profile: MtProfileData): { ok: boolean; cost: number; reasonZh: string } {
    if (profile.unlockedRuneSlots >= 6) return { ok: false, cost: 0, reasonZh: '槽位已全部解锁' };
    const cost = RUNE_SLOT_COSTS[profile.unlockedRuneSlots] ?? 400;
    if (profile.gems < cost) return { ok: false, cost, reasonZh: '绿宝石不足' };
    profile.gems -= cost;
    profile.unlockedRuneSlots += 1;
    return { ok: true, cost, reasonZh: `已解锁第 ${profile.unlockedRuneSlots} 符文槽` };
}

export function tickLabQueue(profile: MtProfileData, nowMs = Date.now()): MtLabId[] {
    const completed: MtLabId[] = [];
    for (let i = profile.labQueue.length - 1; i >= 0; i--) {
        const job = profile.labQueue[i];
        const elapsedSec = (nowMs - job.startedAtMs) / 1000;
        if (elapsedSec >= job.durationSec) {
            const spec = MT_LAB_MAP[job.labId];
            profile.labLevels[job.labId] = Math.min(spec.maxLevel, (profile.labLevels[job.labId] ?? 0) + 1);
            completed.push(job.labId);
            profile.labQueue.splice(i, 1);
        }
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
    profile.labQueue.push({
        labId,
        startedAtMs: nowMs,
        durationSec: getLabDurationSec(profile, labId),
    });
    return { ok: true, reasonZh: `开始研究：${spec.nameZh}` };
}

export function unlockLabAssistant(profile: MtProfileData): { ok: boolean; reasonZh: string } {
    if (profile.labSlotsUnlocked >= 2) return { ok: false, reasonZh: '已解锁助手槽位' };
    if (profile.gems < LAB_ASSISTANT_GEM_COST) return { ok: false, reasonZh: '绿宝石不足' };
    profile.gems -= LAB_ASSISTANT_GEM_COST;
    profile.labSlotsUnlocked = 2;
    return { ok: true, reasonZh: '炼金助手就位！可并行研究 2 项' };
}

export function claimDailyQuest(profile: MtProfileData, questId: 'q_slay' | 'q_boss' | 'q_upgrade'): { ok: boolean; gems: number; souls: number } {
    const q = profile.dailyQuests.find((x) => x.id === questId);
    if (!q || q.claimed || q.progress < q.target) return { ok: false, gems: 0, souls: 0 };
    q.claimed = true;
    profile.gems += q.rewardGems;
    profile.souls += q.rewardSouls;
    return { ok: true, gems: q.rewardGems, souls: q.rewardSouls };
}

export function buyOrEquipSkin(profile: MtProfileData, skinId: MtSkinId): { ok: boolean; reasonZh: string } {
    const spec = MT_SKIN_MAP[skinId];
    if (profile.unlockedSkins.includes(skinId)) {
        profile.equippedSkin = skinId;
        return { ok: true, reasonZh: `已穿戴：${spec.nameZh}` };
    }
    if (profile.souls < spec.unlockSouls) return { ok: false, reasonZh: '灵魂不足' };
    profile.souls -= spec.unlockSouls;
    profile.unlockedSkins.push(skinId);
    profile.equippedSkin = skinId;
    return { ok: true, reasonZh: `已解锁并穿戴：${spec.nameZh}` };
}

export function computeOfflineSouls(profile: MtProfileData, nowMs = Date.now()): { elapsedMin: number; souls: number } {
    const diffSec = Math.max(0, (nowMs - (profile.lastActiveMs || nowMs)) / 1000);
    const cappedMin = Math.min(480, Math.floor(diffSec / 60)); // Up to 8h offline cap
    if (cappedMin < 2) return { elapsedMin: cappedMin, souls: 0 };
    const highestWave = Math.max(1, ...profile.bestWaveByWorld);
    const ratePerMin = 0.7 + highestWave * 0.22 + (profile.skillLevels.soul_pendant ?? 0) * 0.35;
    return { elapsedMin: cappedMin, souls: Math.round(cappedMin * ratePerMin) };
}

export function checkAndGrantAchievements(profile: MtProfileData, currentWave: number): MtAchievementId[] {
    const newly: MtAchievementId[] = [];
    const totalSkillLv = Object.values(profile.skillLevels).reduce((a, b) => a + b, 0);
    const unlockedRunesCount = Object.values(profile.runeLevels).filter((lv) => lv > 0).length;
    const maxWave = Math.max(currentWave, ...profile.bestWaveByWorld);

    const checks: Array<[MtAchievementId, boolean]> = [
        ['first_wave_5', maxWave >= 5],
        ['boss_slayer_1', profile.totalBossKills >= 1],
        ['boss_slayer_10', profile.totalBossKills >= 10],
        ['world_2_unlock', isWorldUnlocked(profile, 1)],
        ['world_3_unlock', isWorldUnlocked(profile, 2)],
        ['skill_tree_5', totalSkillLv >= 5],
        ['rune_collector_5', unlockedRunesCount >= 5],
        ['wave_25_survivor', maxWave >= 25],
    ];

    for (const [id, met] of checks) {
        if (met && !profile.achievements.includes(id)) {
            profile.achievements.push(id);
            profile.gems += MT_ACHIEVEMENT_MAP[id].rewardGems;
            newly.push(id);
        }
    }
    return newly;
}

export function buildBossLeaderboard(profile: MtProfileData): MtLeaderboardRow[] {
    const highestWorldIdx = [3, 2, 1, 0].find((i) => isWorldUnlocked(profile, i)) ?? 0;
    const bestWave = Math.max(0, ...profile.bestWaveByWorld);
    const rows: MtLeaderboardRow[] = [
        ...SEEDED_TAPTAP_RIVALS.map((r) => ({ ...r, isPlayer: false })),
        {
            name: profile.playerTag || 'TAPTAP_MAGE',
            bossKills: profile.totalBossKills,
            bestWave,
            worldTag: `世界${highestWorldIdx + 1}`,
            isPlayer: true,
        },
    ];
    rows.sort((a, b) => b.bossKills - a.bossKills || b.bestWave - a.bestWave);
    return rows.slice(0, 7);
}
