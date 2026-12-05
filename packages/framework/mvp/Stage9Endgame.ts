/**
 * Stage 9 Endgame & Combat Telemetry Shared Framework (Steam + TapTap):
 * 1. Global ISO-Week Weekly Mutator Cup Engine (6 rule-bending cups per game, deterministic seed, Platinum/Gold/Silver/Bronze medals)
 * 2. Real-Time Zero-GC DPS & Build Telemetry Meter (3.0s rolling DPS, Peak DPS, Crit%, Headshots, Max Hit, TTK, 24-bin waveform)
 * 3. Arcade Multi-Kill Streak Announcer (Double / Triple / Quad / Ultra / Godlike)
 * 4. Directional Damage Arc Tracker (screen-space directional hit feedback around crosshair / hero)
 */

export type WeeklyMedalRank = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export type AfpsWeeklyCupId =
    | 'hyper_grav'
    | 'blade_parry'
    | 'vortex_overforge'
    | 'speed_daemon'
    | 'titan_gauntlet'
    | 'pure_headshot';

export type ZrWeeklyCupId =
    | 'blood_surge'
    | 'zero_collateral'
    | 'cryo_shatter'
    | 'arc_overload'
    | 'phantom_dance'
    | 'boss_nightmare';

export interface AfpsWeeklyModifiers {
    playerDmgMult: number;
    enemyDmgMult: number;
    gravityMult: number;
    moveSpeedMult: number;
    grappleCooldownMult: number;
    parryWindowMult: number;
    parryReflectMult: number;
    headshotMult: number;
    nonHeadshotMult: number;
    reloadSpeedMult: number;
    forceBranchC: boolean;
    vortexRadiusMult: number;
    alwaysCritOnSlideOrWall: boolean;
    bulletTimeRegenMult: number;
    forceBossEveryFloor: boolean;
    heavyWeaponBonusMult: number;
    scoreMult: number;
}

export interface ZrWeeklyModifiers {
    playerDmgMult: number;
    enemyCountMult: number;
    enemySpeedMult: number;
    startingBoons: number;
    collateralLimitPct: number;
    zeroCollBonusMult: number;
    critBonusMult: number;
    cryoAllWeapons: boolean;
    autoArcEveryNHits: number;
    dashCooldownMult: number;
    postDashCritSec: number;
    soulGainMult: number;
    forceBossRushWave: boolean;
    scoreMult: number;
}

export interface WeeklyCupSpec<TId extends string, TMod> {
    id: TId;
    nameZh: string;
    nameEn: string;
    badgeZh: string;
    badgeEn: string;
    rulesZh: string;
    rulesEn: string;
    accentColor: string;
    scoreThresholds: {
        bronze: number;
        silver: number;
        gold: number;
        platinum: number;
    };
    modifiers: TMod;
}

export type AfpsWeeklyCupSpec = WeeklyCupSpec<AfpsWeeklyCupId, AfpsWeeklyModifiers>;
export type ZrWeeklyCupSpec = WeeklyCupSpec<ZrWeeklyCupId, ZrWeeklyModifiers>;

const BASE_AFPS_MODS: AfpsWeeklyModifiers = {
    playerDmgMult: 1.0,
    enemyDmgMult: 1.0,
    gravityMult: 1.0,
    moveSpeedMult: 1.0,
    grappleCooldownMult: 1.0,
    parryWindowMult: 1.0,
    parryReflectMult: 1.0,
    headshotMult: 1.0,
    nonHeadshotMult: 1.0,
    reloadSpeedMult: 1.0,
    forceBranchC: false,
    vortexRadiusMult: 1.0,
    alwaysCritOnSlideOrWall: false,
    bulletTimeRegenMult: 1.0,
    forceBossEveryFloor: false,
    heavyWeaponBonusMult: 1.0,
    scoreMult: 1.0,
};

export const AFPS_WEEKLY_CUPS: readonly AfpsWeeklyCupSpec[] = [
    {
        id: 'hyper_grav',
        nameZh: '零重力玻璃炮杯',
        nameEn: 'ZERO-G GLASS CANNON CUP',
        badgeZh: '失重秒杀',
        badgeEn: 'ZERO-G 2.2x',
        rulesZh: '低重力 55% · 钩索零冷却 · 敌我双方伤害 2.2x',
        rulesEn: '55% Gravity · Zero-CD Grapple · 2.2x Glass-Cannon Dmg',
        accentColor: '#38BDF8',
        scoreThresholds: { bronze: 1500, silver: 3200, gold: 5200, platinum: 7800 },
        modifiers: {
            ...BASE_AFPS_MODS,
            playerDmgMult: 2.2,
            enemyDmgMult: 2.1,
            gravityMult: 0.55,
            grappleCooldownMult: 0.15,
            scoreMult: 1.35,
        },
    },
    {
        id: 'blade_parry',
        nameZh: '蓝拳弹反大师杯',
        nameEn: 'BLUE-FIST PARRY CUP',
        badgeZh: '弹反3x',
        badgeEn: 'PARRY 3x',
        rulesZh: '弹反窗口 1.8x · 弹反反伤 3x 并满弹匣 · 敌群高压弹幕',
        rulesEn: '1.8x Parry Window · 3x Reflect + Instant Reload',
        accentColor: '#EC4899',
        scoreThresholds: { bronze: 1600, silver: 3400, gold: 5600, platinum: 8200 },
        modifiers: {
            ...BASE_AFPS_MODS,
            parryWindowMult: 1.8,
            parryReflectMult: 3.0,
            enemyDmgMult: 1.25,
            scoreMult: 1.4,
        },
    },
    {
        id: 'vortex_overforge',
        nameZh: '奇点超锻狂潮杯',
        nameEn: 'OVERFORGE SINGULARITY CUP',
        badgeZh: '全武器C支',
        badgeEn: 'ALL BRANCH-C',
        rulesZh: '全武器锁定分支 C · 奇点引力半径 +45% · 高密精英潮',
        rulesEn: 'All Weapons Locked Branch C · +45% Vortex Radius',
        accentColor: '#A855F7',
        scoreThresholds: { bronze: 1800, silver: 3600, gold: 6000, platinum: 8800 },
        modifiers: {
            ...BASE_AFPS_MODS,
            forceBranchC: true,
            vortexRadiusMult: 1.45,
            playerDmgMult: 1.15,
            enemyDmgMult: 1.25,
            scoreMult: 1.45,
        },
    },
    {
        id: 'speed_daemon',
        nameZh: '极速滑铲蹬墙杯',
        nameEn: 'KINETIC WALL-KICK CUP',
        badgeZh: '滑铲必暴',
        badgeEn: 'SLIDE CRIT',
        rulesZh: '移速 +28% · 滑铲/蹬墙必暴击 · 子弹时间恢复 2x',
        rulesEn: '+28% Speed · 100% Slide/Wall Crit · 2x Bullet-Time',
        accentColor: '#22D3EE',
        scoreThresholds: { bronze: 1600, silver: 3300, gold: 5500, platinum: 8000 },
        modifiers: {
            ...BASE_AFPS_MODS,
            moveSpeedMult: 1.28,
            alwaysCritOnSlideOrWall: true,
            bulletTimeRegenMult: 2.0,
            scoreMult: 1.35,
        },
    },
    {
        id: 'titan_gauntlet',
        nameZh: '泰坦机甲猎杀杯',
        nameEn: 'TITAN SLAYER CUP',
        badgeZh: '全层BOSS',
        badgeEn: 'ALL-BOSS',
        rulesZh: '每层刷新泰坦级 Boss · 轨炮/火箭炮 +50% 伤 · 芯片双倍',
        rulesEn: 'Boss Every Floor · +50% Rail/Rocket Dmg · 2x Chips',
        accentColor: '#F97316',
        scoreThresholds: { bronze: 2000, silver: 4000, gold: 6500, platinum: 9500 },
        modifiers: {
            ...BASE_AFPS_MODS,
            forceBossEveryFloor: true,
            heavyWeaponBonusMult: 1.5,
            scoreMult: 1.55,
        },
    },
    {
        id: 'pure_headshot',
        nameZh: '神枪手精准杯',
        nameEn: 'HEADHUNTER PRECISION CUP',
        badgeZh: '爆头3.2x',
        badgeEn: 'HS 3.2x',
        rulesZh: '爆头倍率飙至 3.2x · 躯干 0.6x · 全体换弹提速 50%',
        rulesEn: '3.2x Headshots · 0.6x Body · +50% Reload Speed',
        accentColor: '#FACC15',
        scoreThresholds: { bronze: 1700, silver: 3500, gold: 5800, platinum: 8500 },
        modifiers: {
            ...BASE_AFPS_MODS,
            headshotMult: 1.85,
            nonHeadshotMult: 0.6,
            reloadSpeedMult: 1.5,
            scoreMult: 1.4,
        },
    },
];

const BASE_ZR_MODS: ZrWeeklyModifiers = {
    playerDmgMult: 1.0,
    enemyCountMult: 1.0,
    enemySpeedMult: 1.0,
    startingBoons: 0,
    collateralLimitPct: 100,
    zeroCollBonusMult: 1.0,
    critBonusMult: 1.0,
    cryoAllWeapons: false,
    autoArcEveryNHits: 0,
    dashCooldownMult: 1.0,
    postDashCritSec: 0,
    soulGainMult: 1.0,
    forceBossRushWave: false,
    scoreMult: 1.0,
};

export const ZR_WEEKLY_CUPS: readonly ZrWeeklyCupSpec[] = [
    {
        id: 'blood_surge',
        nameZh: '血月双倍潮汐杯',
        nameEn: 'BLOOD MOON TIDE CUP',
        badgeZh: '开局双赐福',
        badgeEn: '2x HORDE',
        rulesZh: '开局自带 2 层灵魂祝福 · 尸潮 +55% · 积分倍率 1.4x',
        rulesEn: 'Start w/ 2 Boons · +55% Horde Density · 1.4x Score',
        accentColor: '#F43F5E',
        scoreThresholds: { bronze: 1800, silver: 3600, gold: 6000, platinum: 9000 },
        modifiers: {
            ...BASE_ZR_MODS,
            startingBoons: 2,
            enemyCountMult: 1.55,
            soulGainMult: 1.35,
            scoreMult: 1.4,
        },
    },
    {
        id: 'zero_collateral',
        nameZh: '零误伤手术刀杯',
        nameEn: 'SURGICAL PRECISION CUP',
        badgeZh: '25%红线',
        badgeEn: 'STRICT 25%',
        rulesZh: '财产红线压至 25% · 精准暴击伤害 +65% · 零误伤巨奖',
        rulesEn: '25% Collateral Cap · +65% Crit Dmg · Huge Clean Bonus',
        accentColor: '#FACC15',
        scoreThresholds: { bronze: 1700, silver: 3500, gold: 5800, platinum: 8600 },
        modifiers: {
            ...BASE_ZR_MODS,
            collateralLimitPct: 25,
            zeroCollBonusMult: 2.2,
            critBonusMult: 1.65,
            scoreMult: 1.45,
        },
    },
    {
        id: 'cryo_shatter',
        nameZh: '绝对零度碎冰杯',
        nameEn: 'ABSOLUTE ZERO SHATTER CUP',
        badgeZh: '全武冰霜',
        badgeEn: 'ALL CRYO',
        rulesZh: '全武器附加极寒冻结 · 丧尸疾速 +28% · 冻伤额外增伤',
        rulesEn: 'All Weapons Chill/Freeze · +28% Foe Speed · Bonus Shatter',
        accentColor: '#38BDF8',
        scoreThresholds: { bronze: 1800, silver: 3700, gold: 6200, platinum: 9200 },
        modifiers: {
            ...BASE_ZR_MODS,
            cryoAllWeapons: true,
            enemySpeedMult: 1.28,
            playerDmgMult: 1.2,
            scoreMult: 1.4,
        },
    },
    {
        id: 'arc_overload',
        nameZh: '雷霆过载链爆杯',
        nameEn: 'TESLA OVERLOAD CUP',
        badgeZh: '三击落雷',
        badgeEn: '3-HIT ARC',
        rulesZh: '每 3 次命中自动触发链式雷击 · 尸潮 +35% · 魂能 +40%',
        rulesEn: 'Auto Chain Lightning Every 3 Hits · +35% Horde',
        accentColor: '#22D3EE',
        scoreThresholds: { bronze: 1900, silver: 3800, gold: 6400, platinum: 9400 },
        modifiers: {
            ...BASE_ZR_MODS,
            autoArcEveryNHits: 3,
            enemyCountMult: 1.35,
            soulGainMult: 1.4,
            scoreMult: 1.45,
        },
    },
    {
        id: 'phantom_dance',
        nameZh: '幻影飞刃狂舞杯',
        nameEn: 'PHANTOM DASH DANCE CUP',
        badgeZh: '闪避必暴',
        badgeEn: 'DASH CRIT',
        rulesZh: '冲刺冷却减半 · 冲刺后 2.2 秒必暴击 · 移速与射速飞升',
        rulesEn: '50% Dash CD · 2.2s Guaranteed Crit Post-Dash',
        accentColor: '#A855F7',
        scoreThresholds: { bronze: 1800, silver: 3600, gold: 6000, platinum: 8800 },
        modifiers: {
            ...BASE_ZR_MODS,
            dashCooldownMult: 0.5,
            postDashCritSec: 2.2,
            critBonusMult: 1.45,
            scoreMult: 1.35,
        },
    },
    {
        id: 'boss_nightmare',
        nameZh: '三王梦魇速攻杯',
        nameEn: 'TRI-BOSS NIGHTMARE CUP',
        badgeZh: '梦魇三王',
        badgeEn: '3x BOSS',
        rulesZh: '直面强化三巨头 Boss · 魂爆充能 2x · 全武器伤害 +25%',
        rulesEn: 'Empowered Tri-Boss Gauntlet · 2x Soul Charge · +25% Dmg',
        accentColor: '#FB923C',
        scoreThresholds: { bronze: 2200, silver: 4400, gold: 7000, platinum: 10500 },
        modifiers: {
            ...BASE_ZR_MODS,
            forceBossRushWave: true,
            soulGainMult: 2.0,
            playerDmgMult: 1.25,
            scoreMult: 1.6,
        },
    },
];

/** Compute ISO-8601 week key (`YYYY-Www`) & integer week index for deterministic worldwide rotation. */
export function getIsoWeekInfo(date: Date = new Date()): { weekKey: string; weekNumber: number; year: number } {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNumber = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    const year = d.getUTCFullYear();
    const weekKey = `${year}-W${String(weekNumber).padStart(2, '0')}`;
    return { weekKey, weekNumber, year };
}

function hashSeedString(input: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1337;
}

export function getAfpsWeeklyCup(
    date: Date = new Date(),
    forceCupIndex?: number
): { weekKey: string; seed: number; cup: AfpsWeeklyCupSpec } {
    const info = getIsoWeekInfo(date);
    const idx =
        typeof forceCupIndex === 'number'
            ? ((forceCupIndex % AFPS_WEEKLY_CUPS.length) + AFPS_WEEKLY_CUPS.length) % AFPS_WEEKLY_CUPS.length
            : (info.year * 53 + info.weekNumber) % AFPS_WEEKLY_CUPS.length;
    const cup = AFPS_WEEKLY_CUPS[idx];
    return {
        weekKey: info.weekKey,
        seed: hashSeedString(`afps:${info.weekKey}:${cup.id}`),
        cup,
    };
}

export function getZrWeeklyCup(
    date: Date = new Date(),
    forceCupIndex?: number
): { weekKey: string; seed: number; cup: ZrWeeklyCupSpec } {
    const info = getIsoWeekInfo(date);
    const idx =
        typeof forceCupIndex === 'number'
            ? ((forceCupIndex % ZR_WEEKLY_CUPS.length) + ZR_WEEKLY_CUPS.length) % ZR_WEEKLY_CUPS.length
            : (info.year * 53 + info.weekNumber + 2) % ZR_WEEKLY_CUPS.length;
    const cup = ZR_WEEKLY_CUPS[idx];
    return {
        weekKey: info.weekKey,
        seed: hashSeedString(`zr:${info.weekKey}:${cup.id}`),
        cup,
    };
}

export function evaluateWeeklyMedal<TId extends string, TMod>(
    cup: WeeklyCupSpec<TId, TMod>,
    score: number
): WeeklyMedalRank {
    if (score >= cup.scoreThresholds.platinum) return 'platinum';
    if (score >= cup.scoreThresholds.gold) return 'gold';
    if (score >= cup.scoreThresholds.silver) return 'silver';
    if (score >= cup.scoreThresholds.bronze) return 'bronze';
    return 'none';
}

export function formatWeeklyMedalLabel(rank: WeeklyMedalRank, locale: 'zh' | 'en'): { label: string; color: string } {
    switch (rank) {
        case 'platinum':
            return { label: locale === 'en' ? 'PLATINUM' : '白金杯', color: '#38BDF8' };
        case 'gold':
            return { label: locale === 'en' ? 'GOLD' : '金牌杯', color: '#FACC15' };
        case 'silver':
            return { label: locale === 'en' ? 'SILVER' : '银牌杯', color: '#E2E8F0' };
        case 'bronze':
            return { label: locale === 'en' ? 'BRONZE' : '铜牌杯', color: '#FB923C' };
        default:
            return { label: locale === 'en' ? 'UNRANKED' : '未定级', color: '#94A3B8' };
    }
}

export interface DpsTelemetrySnapshot {
    currentDps: number;
    peakDps: number;
    totalDamage: number;
    hits: number;
    crits: number;
    critRatePct: number;
    headshots: number;
    kills: number;
    maxHit: number;
    lastTtkSeconds: number;
    sparkline: readonly number[];
    maxBinDps: number;
}

const SPARKLINE_BINS = 24;
const BIN_SEC = 0.25;
const ROLLING_WINDOW_SEC = 3.0;
const RING_CAP = 192;

/** Zero-GC real-time DPS & build telemetry meter for Firing Range and live combat HUD. */
export class DpsTelemetryMeter {
    private readonly _evTimes = new Float64Array(RING_CAP);
    private readonly _evDmg = new Float32Array(RING_CAP);
    private _evHead = 0;
    private _evCount = 0;
    private _now = 0;

    private readonly _bins: number[] = new Array(SPARKLINE_BINS).fill(0);
    private _binAccum = 0;
    private _binDmgAccum = 0;

    public totalDamage = 0;
    public hits = 0;
    public crits = 0;
    public headshots = 0;
    public kills = 0;
    public maxHit = 0;
    public peakDps = 0;
    public lastTtkSeconds = 0;
    private _currentDps = 0;

    public reset(): void {
        this._evHead = 0;
        this._evCount = 0;
        this._now = 0;
        this._binAccum = 0;
        this._binDmgAccum = 0;
        this._bins.fill(0);
        this.totalDamage = 0;
        this.hits = 0;
        this.crits = 0;
        this.headshots = 0;
        this.kills = 0;
        this.maxHit = 0;
        this.peakDps = 0;
        this.lastTtkSeconds = 0;
        this._currentDps = 0;
    }

    public recordHit(damage: number, opts?: { crit?: boolean; headshot?: boolean; kill?: boolean }): void {
        if (!(damage > 0)) return;
        this.totalDamage += damage;
        this.hits++;
        if (opts?.crit || opts?.headshot) this.crits++;
        if (opts?.headshot) this.headshots++;
        if (opts?.kill) this.kills++;
        if (damage > this.maxHit) this.maxHit = damage;

        const idx = (this._evHead + this._evCount) % RING_CAP;
        if (this._evCount === RING_CAP) {
            this._evHead = (this._evHead + 1) % RING_CAP;
        } else {
            this._evCount++;
        }
        this._evTimes[idx] = this._now;
        this._evDmg[idx] = damage;
        this._binDmgAccum += damage;

        this._recomputeRolling();
    }

    public recordDummyClear(ttkSeconds: number): void {
        if (ttkSeconds > 0.01) {
            this.lastTtkSeconds = Number(ttkSeconds.toFixed(2));
        }
    }

    public tick(dt: number): void {
        if (!(dt > 0)) return;
        this._now += dt;
        this._binAccum += dt;
        while (this._binAccum >= BIN_SEC) {
            this._binAccum -= BIN_SEC;
            const binDps = Math.round(this._binDmgAccum / BIN_SEC);
            this._binDmgAccum = 0;
            this._bins.shift();
            this._bins.push(binDps);
        }
        this._recomputeRolling();
    }

    private _recomputeRolling(): void {
        const cutoff = this._now - ROLLING_WINDOW_SEC;
        while (this._evCount > 0 && this._evTimes[this._evHead] < cutoff) {
            this._evHead = (this._evHead + 1) % RING_CAP;
            this._evCount--;
        }
        let sum = 0;
        for (let i = 0; i < this._evCount; i++) {
            sum += this._evDmg[(this._evHead + i) % RING_CAP];
        }
        const span = Math.max(0.65, Math.min(ROLLING_WINDOW_SEC, this._now > 0.05 ? this._now : 1.0));
        this._currentDps = Math.round(sum / span);
        if (this._currentDps > this.peakDps) {
            this.peakDps = this._currentDps;
        }
    }

    public getSnapshot(): DpsTelemetrySnapshot {
        let maxBinDps = 120;
        for (let i = 0; i < this._bins.length; i++) {
            if (this._bins[i] > maxBinDps) maxBinDps = this._bins[i];
        }
        return {
            currentDps: this._currentDps,
            peakDps: this.peakDps,
            totalDamage: Math.round(this.totalDamage),
            hits: this.hits,
            crits: this.crits,
            critRatePct: this.hits > 0 ? Math.round((this.crits / this.hits) * 100) : 0,
            headshots: this.headshots,
            kills: this.kills,
            maxHit: Math.round(this.maxHit),
            lastTtkSeconds: this.lastTtkSeconds,
            sparkline: this._bins,
            maxBinDps,
        };
    }
}

export interface MultiKillAnnouncement {
    count: number;
    titleZh: string;
    titleEn: string;
    color: string;
    pitchScale: number;
}

/** Arcade multi-kill streak tracker (Double -> Triple -> Quad -> Ultra -> Godlike). */
export class MultiKillTracker {
    public count = 0;
    public windowTimer = 0;
    public bannerTimer = 0;
    public bestStreak = 0;
    public currentBanner: MultiKillAnnouncement | null = null;

    public reset(): void {
        this.count = 0;
        this.windowTimer = 0;
        this.bannerTimer = 0;
        this.bestStreak = 0;
        this.currentBanner = null;
    }

    public tick(dt: number): void {
        if (this.windowTimer > 0) {
            this.windowTimer = Math.max(0, this.windowTimer - dt);
            if (this.windowTimer <= 0) this.count = 0;
        }
        if (this.bannerTimer > 0) {
            this.bannerTimer = Math.max(0, this.bannerTimer - dt);
            if (this.bannerTimer <= 0) this.currentBanner = null;
        }
    }

    public registerKills(killDelta: number): MultiKillAnnouncement | null {
        if (killDelta <= 0) return null;
        this.count = this.windowTimer > 0 ? this.count + killDelta : killDelta;
        this.windowTimer = 3.6;
        if (this.count > this.bestStreak) this.bestStreak = this.count;
        if (this.count < 2) return null;

        let ann: MultiKillAnnouncement;
        if (this.count >= 6) {
            ann = { count: this.count, titleZh: `${this.count}连杀 · 超神主宰`, titleEn: `${this.count}x GODLIKE`, color: '#F43F5E', pitchScale: 1.48 };
        } else if (this.count === 5) {
            ann = { count: 5, titleZh: '五连杀 · 毁灭超凡', titleEn: 'ULTRA KILL', color: '#EC4899', pitchScale: 1.38 };
        } else if (this.count === 4) {
            ann = { count: 4, titleZh: '四连绝杀', titleEn: 'QUAD KILL', color: '#A855F7', pitchScale: 1.28 };
        } else if (this.count === 3) {
            ann = { count: 3, titleZh: '三连击破', titleEn: 'TRIPLE KILL', color: '#FACC15', pitchScale: 1.18 };
        } else {
            ann = { count: 2, titleZh: '双杀连斩', titleEn: 'DOUBLE KILL', color: '#38BDF8', pitchScale: 1.08 };
        }
        this.currentBanner = ann;
        this.bannerTimer = 1.65;
        return ann;
    }
}

export interface DamageArcItem {
    angleRad: number;
    life: number;
    maxLife: number;
    intensity: number;
}

/** Screen-space directional hit threat arc tracker (up to 4 simultaneous arcs). */
export class DamageArcTracker {
    public readonly arcs: DamageArcItem[] = [];

    public reset(): void {
        this.arcs.length = 0;
    }

    public push(angleRad: number, intensity = 1.0): void {
        if (this.arcs.length >= 4) this.arcs.shift();
        this.arcs.push({
            angleRad,
            life: 0.72,
            maxLife: 0.72,
            intensity: Math.max(0.4, Math.min(1.5, intensity)),
        });
    }

    public tick(dt: number): void {
        for (let i = this.arcs.length - 1; i >= 0; i--) {
            this.arcs[i].life -= dt;
            if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
        }
    }
}
