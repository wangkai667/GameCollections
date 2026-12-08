import { SfxBank } from '../framework/mvp/SfxBank';

/**
 * Deeply Polished Pure TypeScript Model for 《深夜拍蚊子》 (00:13–00:14 @lifemademe):
 * Features:
 *  - Phototaxis Lamp Lure (toggling warm study lamp vs dining pendant lures mosquitoes!)
 *  - Focus Bullet-Time ("屏息凝神" 0.28x tactical slow-mo bar on Right-Click / Shift)
 *  - Counter-Slap ("极限反杀" slapping a diving mosquito relieves -8% BITE & refills Focus!)
 *  - Combo Streak Escalation (FIRST BLOOD -> DOUBLE KILL -> TRIPLE KILL -> GODLIKE + pentatonic pitch)
 *  - 4 Tactical Tools: [1] HANDS, [2] BOOK (wall shock stuns campers!), [3] ELECTRIC ZAPPER, [4] MOSQUITO COIL BAIT (蚊香诱聚!)
 *  - Comedy Room Prop Interaction (slapping the windowsill cactus pricks your hand!)
 *  - Night 3 & Night 5 Queen Mosquito Boss (5 HP, summons mini-gnats!) + Persistent 5-Night Save
 */

export const MOSQ_FIXED_DT = 1 / 60;
export const MOSQ_MAX_FRAME_DT = 0.05;
export const MOSQ_WORLD_W = 2040;
export const MOSQ_WORLD_H = 1020;
export const MOSQ_HITSTOP_KILL_SEC = 0.072;
export const MOSQ_HITSTOP_COUNTER_SEC = 0.095;
export const COUNTER_WINDOW_PROGRESS = 0.32;
export const MOSQ_SLAP_BUFFER_SEC = 0.11;
export const FOCUS_TIME_SCALE = 0.28;
export const FOCUS_DRAIN_PER_SEC = 38;
export const FOCUS_REGEN_PER_SEC = 18;
export const COMBO_WINDOW_SEC = 4.6;

// Study windowsill cactus position in world coords (comedy hazard!)
export const CACTUS_WORLD_X = 695;
export const CACTUS_WORLD_Y = 595;
export const CACTUS_RADIUS = 56;

/** Unified honest cactus silhouette hit test: covers both the center/arms radius and the full upright stem! */
export function isPointOnCactus(wx: number, wy: number): boolean {
    const inRadius = Math.hypot(wx - CACTUS_WORLD_X, wy - CACTUS_WORLD_Y) <= CACTUS_RADIUS;
    const inStem =
        Math.abs(wx - CACTUS_WORLD_X) < 42 &&
        wy >= CACTUS_WORLD_Y - 115 &&
        wy <= CACTUS_WORLD_Y + 56;
    return inRadius || inStem;
}

// Warm lamp lure anchor positions aligned to actual painted fixtures in both rooms
export const STUDY_LAMP_X = 124;
export const STUDY_LAMP_Y = 568;
export const DINING_LAMP_X = 1545;
export const DINING_LAMP_Y = 230;
export const FEVER_DURATION_SEC = 6.0;
export const ZAPPER_CHAIN_RADIUS = 235;
export const ZAPPER_CHAIN_MAX = 2;

export type SlapWeaponId = 'hands' | 'book' | 'zapper';
export type MosqGearId = 'radius' | 'chain' | 'focus' | 'quiet';

export interface MosqGearSpec {
    id: MosqGearId;
    name: string;
    shortDesc: string;
    baseCost: number;
    maxLevel: number;
}

export const MOSQ_GEAR_SPECS: readonly MosqGearSpec[] = [
    { id: 'radius', name: '掌风扩容', shortDesc: '+8% 拍击范围', baseCost: 30, maxLevel: 4 },
    { id: 'chain', name: '高压电容', shortDesc: '+1 电拍连锁', baseCost: 40, maxLevel: 4 },
    { id: 'focus', name: '薄荷提神', shortDesc: '+20% 屏息回能', baseCost: 35, maxLevel: 4 },
    { id: 'quiet', name: '静音软垫', shortDesc: '-12% 拍击噪音', baseCost: 30, maxLevel: 4 },
];

export interface SlapWeaponSpec {
    id: SlapWeaponId;
    label: string;
    cnLabel: string;
    radius: number;
    damage: number;
    cooldown: number;
    noiseHit: number;
    noiseMiss: number;
}

export const SLAP_WEAPONS: Record<SlapWeaponId, SlapWeaponSpec> = {
    hands: {
        id: 'hands',
        label: 'HANDS',
        cnLabel: '徒手合拍',
        radius: 60,
        damage: 1,
        cooldown: 0.32,
        noiseHit: 9,
        noiseMiss: 15,
    },
    book: {
        id: 'book',
        label: 'BOOK',
        cnLabel: '厚书猛拍',
        radius: 98,
        damage: 3,
        cooldown: 0.54,
        noiseHit: 22,
        noiseMiss: 34,
    },
    zapper: {
        id: 'zapper',
        label: 'ZAPPER',
        cnLabel: '电蚊拍',
        radius: 84,
        damage: 2,
        cooldown: 0.42,
        noiseHit: 15,
        noiseMiss: 20,
    },
};

export type MosquitoKind = 'normal' | 'swift' | 'camper' | 'armored' | 'queen' | 'gnat';
export type MosquitoAIState = 'dart' | 'perch' | 'dive' | 'stunned';
export type RoomPropId = 'tea_mug' | 'bookshelf' | 'porcelain_vase';

export interface RoomPropEntity {
    id: RoomPropId;
    name: string;
    x: number;
    y: number;
    radius: number;
    breakable: boolean;
    shattered: boolean;
    cooldown: number;
    wobble: number;
}

export const ROOM_PROP_SPECS: ReadonlyArray<{
    id: RoomPropId;
    name: string;
    x: number;
    y: number;
    radius: number;
    breakable: boolean;
}> = [
    { id: 'tea_mug', name: '书桌茶杯', x: 285, y: 728, radius: 44, breakable: false },
    { id: 'bookshelf', name: '书架书堆', x: 395, y: 408, radius: 56, breakable: false },
    { id: 'porcelain_vase', name: '餐厅瓷瓶', x: 1545, y: 708, radius: 50, breakable: true },
];

export interface MosquitoEntity {
    id: number;
    kind: MosquitoKind;
    alive: boolean;
    hp: number;
    maxHp: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    targetX: number;
    targetY: number;
    state: MosquitoAIState;
    stateTimer: number;
    wingPhase: number;
    flashTimer: number;
    diveProgress: number;
    summonTimer: number;
    phase2Triggered: boolean;
    bloated?: boolean;
    raidTimer?: number;
}

export interface MosquitoCoil {
    active: boolean;
    x: number;
    y: number;
    life: number;
    maxLife: number;
    radius: number;
}

export interface NightSpec {
    night: number;
    title: string;
    startHour: number;
    startMin: number;
    sleepMinutesLeft: number;
    mosquitoes: readonly MosquitoKind[];
    biteSpeedMult: number;
    coilsGranted: number;
}

export type NightMutatorId = 'none' | 'blackout' | 'gale_wind' | 'thunderstorm' | 'blood_moon';

export interface NightMutatorSpec {
    id: NightMutatorId;
    label: string;
    shortTag: string;
    hint: string;
    color: string;
}

export const NIGHT_MUTATORS: Record<NightMutatorId, NightMutatorSpec> = {
    none: { id: 'none', label: '静谧子夜', shortTag: '', hint: '标准深夜节奏', color: '#94A3B8' },
    blackout: { id: 'blackout', label: '停电夜', shortTag: '停电', hint: '全屋漆黑 · 蚊群强趋光聚拢', color: '#F59E0B' },
    gale_wind: { id: 'gale_wind', label: '仲夏强风', shortTag: '强风', hint: '吊扇常开 0 噪音 · 强风带横扫', color: '#38BDF8' },
    thunderstorm: { id: 'thunderstorm', label: '雷雨闷夜', shortTag: '雷雨', hint: '空气导电 · 电蚊拍连锁 +2 范围强化', color: '#60A5FA' },
    blood_moon: { id: 'blood_moon', label: '血月蚊潮', shortTag: '血月', hint: '蚊群疾速 · 血脉狂热额外 +2.5s', color: '#F43F5E' },
};

const MUTATOR_ROTATION: readonly NightMutatorId[] = ['blackout', 'gale_wind', 'thunderstorm', 'blood_moon'];

export type MosqPerkId =
    | 'chain_surge'
    | 'silent_palm'
    | 'heavy_tome'
    | 'coil_nova'
    | 'zen_focus'
    | 'fever_spark'
    | 'gale_master'
    | 'iron_skin'
    | 'supply_coil'
    | 'supply_balm'
    | 'supply_fever';

export type MosqPerkIcon = 'bolt' | 'hand' | 'book' | 'coil' | 'eye' | 'flame' | 'fan' | 'drop';

export interface MosqPerkSpec {
    id: MosqPerkId;
    name: string;
    shortStat: string;
    color: string;
    maxStacks: number;
    icon: MosqPerkIcon;
    isBonusSupply?: boolean;
}

export const MOSQ_PERKS: readonly MosqPerkSpec[] = [
    { id: 'chain_surge', name: '高压跳弧', shortStat: '电拍连锁 +2 · 范围 +70', color: '#38BDF8', maxStacks: 3, icon: 'bolt' },
    { id: 'silent_palm', name: '无声如来掌', shortStat: '徒手 +22% · 暗杀止痒 -5%', color: '#FDE047', maxStacks: 3, icon: 'hand' },
    { id: 'heavy_tome', name: '震天辞海', shortStat: '厚书震波 +35% · 噪音 -40%', color: '#F59E0B', maxStacks: 3, icon: 'book' },
    { id: 'coil_nova', name: '蚊香新星', shortStat: '蚊香 +1 · 燃尽全屋眩晕', color: '#4ADE80', maxStacks: 3, icon: 'coil' },
    { id: 'zen_focus', name: '屏息入定', shortStat: '专注回复 +65% · 反杀 -6%痒', color: '#67E8F9', maxStacks: 3, icon: 'eye' },
    { id: 'fever_spark', name: '血脉沸腾', shortStat: '2连进狂热 · 狂热 +3秒', color: '#FB923C', maxStacks: 3, icon: 'flame' },
    { id: 'gale_master', name: '静音飓风', shortStat: '吊扇 0 噪音 · 俯冲减速 55%', color: '#818CF8', maxStacks: 2, icon: 'fan' },
    { id: 'iron_skin', name: '花露水护体', shortStat: '下夜零痒开局 · 叮咬减伤 22%', color: '#F472B6', maxStacks: 3, icon: 'drop' },
];

export const BONUS_SUPPLY_PERKS: readonly MosqPerkSpec[] = [
    {
        id: 'supply_coil',
        name: '满级补给 · 双盘蚊香',
        shortStat: '下夜额外 +2 蚊香 · 诱聚拉满',
        color: '#4ADE80',
        maxStacks: 1,
        icon: 'coil',
        isBonusSupply: true,
    },
    {
        id: 'supply_balm',
        name: '满级补给 · 清凉花露',
        shortStat: '下夜零痒开局 · 睡眠 +30m',
        color: '#F472B6',
        maxStacks: 1,
        icon: 'drop',
        isBonusSupply: true,
    },
    {
        id: 'supply_fever',
        name: '满级补给 · 冰镇浓缩',
        shortStat: '下夜 8 秒血脉狂热开局',
        color: '#FBBF24',
        maxStacks: 1,
        icon: 'flame',
        isBonusSupply: true,
    },
];

export interface EndlessThreatProfile {
    night: number;
    tier: 1 | 2 | 3 | 4;
    label: string;
    color: string;
    isMilestoneBoss: boolean;
    threatScore: number; // 15..100
    mutators: NightMutatorId[];
    queenMaxHp: number;
    armoredMaxHp: number;
    speedMult: number;
    diveChanceBonus: number;
    perchDurationMult: number;
    biteDamageMult: number;
    queenSummonCap: number;
    reinforcementCount: number;
}

/**
 * 4-Tier Sawtooth Escalation Curve for Endless Midnight Swat (Night 6..∞):
 * - N6..8  (I  燥热): 1 mutator, 5-6 HP Queen, gentle speed ramp
 * - N9..11 (II 蚊潮): faster dives, shorter perches, N10 Milestone Twin-Queen Blood Moon Boss!
 * - N12..15(III双煞): DUAL SIMULTANEOUS MUTATORS, 0 normal bugs, 3-HP heavy armored shells from N14+!
 * - N16+   (IV 噩梦): DUAL MUTATORS + mid-night Reinforcement Wave + high-HP Blood Queens + heavy dive aggression!
 */
export function computeEndlessThreat(nightNum: number): EndlessThreatProfile {
    const n = Math.max(6, Math.floor(nightNum));
    const idx = n - 6; // 0, 1, 2...
    const isMilestoneBoss = n >= 10 && n % 5 === 0;
    const postBossEase = n > 10 && n % 5 === 1 ? -0.5 : 0;
    const eff = Math.max(0, idx + (isMilestoneBoss ? 1.8 : 0) + postBossEase);
    const t = Math.min(1, eff / 16);

    const tier: 1 | 2 | 3 | 4 = n <= 8 ? 1 : n <= 11 ? 2 : n <= 15 ? 3 : 4;
    const tierMeta: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
        1: { label: '燥热', color: '#38BDF8' },
        2: { label: '蚊潮', color: '#A855F7' },
        3: { label: '双煞', color: '#F59E0B' },
        4: { label: '噩梦', color: '#F43F5E' },
    };

    // Mutator schedule: N6..N11 = 1 mutator (preserving exact N6..N9 rotation!); N12+ = DUAL simultaneous mutators!
    const primary: NightMutatorId = isMilestoneBoss
        ? 'blood_moon'
        : MUTATOR_ROTATION[idx % MUTATOR_ROTATION.length];
    const mutators: NightMutatorId[] = [primary];
    if (n >= 12) {
        const secondIdx = (idx + 1 + Math.floor(idx / 4)) % MUTATOR_ROTATION.length;
        const secondary = MUTATOR_ROTATION[secondIdx] === primary
            ? MUTATOR_ROTATION[(secondIdx + 1) % MUTATOR_ROTATION.length]
            : MUTATOR_ROTATION[secondIdx];
        mutators.push(secondary);
    }

    return {
        night: n,
        tier,
        label: isMilestoneBoss ? '血月大劫' : tierMeta[tier].label,
        color: isMilestoneBoss ? '#F43F5E' : tierMeta[tier].color,
        isMilestoneBoss,
        threatScore: Math.round(18 + t * 82),
        mutators,
        queenMaxHp: Math.min(14, 5 + Math.floor(idx / 2) + (isMilestoneBoss ? 1 : 0)),
        armoredMaxHp: n >= 14 ? 3 : 2,
        speedMult: Number(Math.min(2.28, 1.34 + idx * 0.055 + (isMilestoneBoss ? 0.08 : 0)).toFixed(3)),
        diveChanceBonus: Number((t * 0.22).toFixed(3)),
        perchDurationMult: Number(Math.max(0.58, 1 - t * 0.42).toFixed(3)),
        biteDamageMult: Number((1 + Math.max(0, (n - 10) * 0.032)).toFixed(3)),
        queenSummonCap: 10 + Math.min(4, Math.floor(idx / 3)),
        reinforcementCount: n >= 15 ? Math.min(5, 2 + Math.floor((n - 14) / 2)) : 0,
    };
}

/** Endless Wave Director: procedurally composes escalated Night 6..∞ mosquito rosters + Mutators + Threat Profile! */
export function generateEndlessNightSpec(
    nightNum: number,
    rng: () => number = Math.random
): { spec: NightSpec; mutator: NightMutatorId; mutators: NightMutatorId[]; threat: EndlessThreatProfile } {
    const n = Math.max(6, Math.floor(nightNum));
    const tierStep = n - 5; // 1, 2, 3, ...
    const threat = computeEndlessThreat(n);
    const primaryMut = threat.mutators[0];
    const totalCount = Math.min(18, 6 + Math.floor(tierStep * 1.2) + (threat.isMilestoneBoss ? 1 : 0));
    const queenCount =
        threat.isMilestoneBoss
            ? 2
            : n >= 12 && n % 2 === 0
              ? 2
              : n % 2 === 0 || n >= 9
                ? 1
                : 0;

    const roster: MosquitoKind[] = [];
    for (let q = 0; q < queenCount; q++) roster.push('queen');
    const allowNormal = n < 12;
    while (roster.length < totalCount) {
        const r = rng();
        const armorThresh = Math.min(0.46, 0.24 + tierStep * 0.025);
        const swiftThresh = Math.min(0.78, armorThresh + 0.34);
        if (r < armorThresh) roster.push('armored');
        else if (r < swiftThresh) roster.push('swift');
        else if (!allowNormal || r < 0.9) roster.push('camper');
        else roster.push('normal');
    }
    // Keep non-queen as index 0 so the player's opening study view has a snappy FIRST BLOOD target!
    const firstNonQueen = roster.findIndex((k) => k !== 'queen');
    if (firstNonQueen > 0) {
        const tmp = roster[0];
        roster[0] = roster[firstNonQueen];
        roster[firstNonQueen] = tmp;
    }

    const startTotal = Math.max(45, 120 - (tierStep % 7) * 10);
    const mutTag = threat.mutators.map((id) => NIGHT_MUTATORS[id].label).join(' · ');
    const spec: NightSpec = {
        night: n,
        title: `第 ${n} 夜 · ${mutTag}`,
        startHour: Math.floor(startTotal / 60),
        startMin: startTotal % 60,
        sleepMinutesLeft: 300 + Math.min(110, tierStep * 10),
        mosquitoes: roster,
        biteSpeedMult: threat.speedMult,
        coilsGranted: n >= 10 ? 3 : 2,
    };
    return { spec, mutator: primaryMut, mutators: threat.mutators, threat };
}

export const NIGHT_SPECS: readonly NightSpec[] = [
    {
        night: 1,
        title: '第一夜 · 初闻嗡嗡',
        startHour: 2,
        startMin: 49,
        sleepMinutesLeft: 252,
        mosquitoes: ['normal', 'normal', 'normal', 'normal'],
        biteSpeedMult: 1.0,
        coilsGranted: 1,
    },
    {
        night: 2,
        title: '第二夜 · 疾风花蚊',
        startHour: 2,
        startMin: 35,
        sleepMinutesLeft: 265,
        mosquitoes: ['normal', 'normal', 'swift', 'swift', 'camper', 'swift'],
        biteSpeedMult: 1.12,
        coilsGranted: 2,
    },
    {
        night: 3,
        title: '第三夜 · 血蚊母皇初临',
        startHour: 2,
        startMin: 20,
        sleepMinutesLeft: 280,
        mosquitoes: ['camper', 'swift', 'normal', 'armored', 'queen'],
        biteSpeedMult: 1.18,
        coilsGranted: 2,
    },
    {
        night: 4,
        title: '第四夜 · 铁壳突袭',
        startHour: 2,
        startMin: 5,
        sleepMinutesLeft: 295,
        mosquitoes: ['armored', 'swift', 'camper', 'normal', 'armored', 'swift', 'camper', 'armored'],
        biteSpeedMult: 1.26,
        coilsGranted: 2,
    },
    {
        night: 5,
        title: '第五夜 · 仲夏双皇之劫',
        startHour: 1,
        startMin: 50,
        sleepMinutesLeft: 310,
        mosquitoes: ['armored', 'swift', 'camper', 'queen', 'swift', 'armored', 'camper', 'queen'],
        biteSpeedMult: 1.34,
        coilsGranted: 3,
    },
];

export interface SlapResolution {
    hits: MosquitoEntity[];
    kills: MosquitoEntity[];
    noiseAdded: number;
    noiseScatter: boolean;
    headline: string;
    subline: string;
    counterKill: boolean;
    counterParry: boolean;
    silentKill: boolean;
    feverTriggered: boolean;
    feverExtended: boolean;
    prickedCactus: boolean;
    shockedCampers: number;
    shockedTargets: MosquitoEntity[];
    chainArcs: Array<{ x1: number; y1: number; x2: number; y2: number }>;
    comboAfter: number;
    chargedPower: boolean;
    bloatedPopped: boolean;
    bloatedPopCount: number;
    bloatedTargets: MosquitoEntity[];
    propHit: RoomPropId | null;
    propShattered: boolean;
    cooldownRefund: number;
    coinGain: number;
}

const SAVE_KEY = 'sb_mosquito_slap_v2';

export class MosquitoNightModel {
    public nightIndex = 0;
    public weapon: SlapWeaponId = 'hands';
    public bitePercent = 15;
    public noisePercent = 0;
    public noisePenaltyTimer = 0;
    public focusEnergy = 100;         // 0..100 slow-mo Focus gauge ("屏息凝神")
    public focusing = false;
    public focusLockout = false;      // Hysteresis lockout until focusEnergy >= 18 after draining to 0
    public handStunTimer = 0;         // Brief comedy stun if player slaps the potted cactus!
    public comboCount = 0;
    public comboTimer = 0;
    public maxComboThisNight = 0;
    public counterKillsThisNight = 0;
    public coilsLeft = 1;
    public coil: MosquitoCoil = { active: false, x: 0, y: 0, life: 0, maxLife: 6.0, radius: 270 };
    public lampWarmOn = true;         // True = Study desk lamp lures; False = Dining lamp lures!
    public fanOn = false;             // Interactive Ceiling Fan [F]: sweeps bugs into wind lane & slows dives!
    public feverTimer = 0;            // Clap Fever ("血脉觉醒"): +25% radius + 0 noise penalty!
    public gutsUsed = false;          // Once-per-night Last-Stand clutch protection (clamps lethal bite to 95%)!
    public silentKillsThisNight = 0;

    public elapsedRealSec = 0;
    public bonusSleepMin = 0;
    public killsThisNight = 0;
    public coinsEarnedThisNight = 0;
    public totalKills = 0;
    public noteText = 'Listen for the buzz... Shh.';
    public mosquitoes: MosquitoEntity[] = [];
    public props: RoomPropEntity[] = [];
    public highestUnlockedNight = 0;
    public nightGrades: string[] = NIGHT_SPECS.map(() => '-');
    public muted = false;
    public endlessMode = false;
    public endlessNight = 6;
    public bestEndlessNight = 0;
    public coins = 0;
    public gearLevels: Record<MosqGearId, number> = { radius: 0, chain: 0, focus: 0, quiet: 0 };
    public activeMutator: NightMutatorId = 'none';
    public activeMutators: NightMutatorId[] = [];
    public endlessThreat: EndlessThreatProfile | null = null;
    public reinforcementsPending = 0;
    public perkStacks: Partial<Record<MosqPerkId, number>> = {};
    public pendingPerkDraft: MosqPerkSpec[] | null = null;
    public customSpec: NightSpec | null = null;
    private _nextId = 1;
    private _ironSkinStartBonus = 0;
    private _bonusStartCoils = 0;
    private _bonusStartSleep = 0;
    private _bonusStartFever = 0;
    private _pendingRaidVolley: Array<{ delay: number; qx: number; qy: number; offsetX: number; offsetY: number }> = [];

    public get focusActive(): boolean {
        return this.focusing;
    }

    public getChargeThreshold(weapon: SlapWeaponId = this.weapon): number {
        return weapon === 'hands' ? 0.7 : weapon === 'book' ? 0.6 : 0.55;
    }

    public isChargedPower(weapon: SlapWeaponId = this.weapon, chargeRatio = 0): boolean {
        return chargeRatio >= this.getChargeThreshold(weapon);
    }

    /** Unified effective slap radius combining weapon base radius, Clap Fever, silent_palm perk, Gear Shop & Charged Power. */
    public getEffectiveSlapRadius(weapon: SlapWeaponId = this.weapon, chargeRatio = 0): number {
        const w = SLAP_WEAPONS[weapon];
        const feverBoost = this.feverTimer > 0 ? 1.25 : 1.0;
        const silentStacks = this.getPerkStacks('silent_palm');
        const gearRadMult = 1 + 0.08 * (this.gearLevels.radius ?? 0);
        const chargedPower = this.isChargedPower(weapon, chargeRatio);
        const chargeRadMult = chargedPower && weapon === 'hands' ? 1.42 : chargedPower ? 1.18 : 1.0;
        const weaponRadiusMult = (weapon === 'hands' ? 1 + 0.22 * silentStacks : 1.0) * gearRadMult * chargeRadMult;
        return w.radius * weaponRadiusMult * feverBoost;
    }

    /** Effective slap cooldown: Clap Fever unleashes 0.62x rapid-slap frenzy! */
    public getEffectiveCooldown(weapon: SlapWeaponId = this.weapon): number {
        return SLAP_WEAPONS[weapon].cooldown * (this.feverTimer > 0 ? 0.62 : 1.0);
    }

    public hasAffordableGear(): boolean {
        for (const sp of MOSQ_GEAR_SPECS) {
            const lv = this.gearLevels[sp.id] ?? 0;
            if (lv < sp.maxLevel && this.coins >= this.getGearUpgradeCost(sp.id)) {
                return true;
            }
        }
        return false;
    }

    public hasMutator(id: NightMutatorId): boolean {
        if (id === 'none') return this.activeMutators.length === 0;
        return this.activeMutators.includes(id) || this.activeMutator === id;
    }

    public get spec(): NightSpec {
        if (this.customSpec) return this.customSpec;
        return NIGHT_SPECS[Math.min(NIGHT_SPECS.length - 1, Math.max(0, this.nightIndex))];
    }

    public getPerkStacks(id: MosqPerkId): number {
        return this.perkStacks[id] ?? 0;
    }

    public getActivePerks(): Array<{ spec: MosqPerkSpec; stacks: number }> {
        const list: Array<{ spec: MosqPerkSpec; stacks: number }> = [];
        for (const p of MOSQ_PERKS) {
            const st = this.perkStacks[p.id] ?? 0;
            if (st > 0) list.push({ spec: p, stacks: st });
        }
        return list;
    }

    public rollPerkDraft(rng: () => number = Math.random): MosqPerkSpec[] {
        const eligible = MOSQ_PERKS.filter((p) => this.getPerkStacks(p.id) < p.maxStacks);
        for (let i = eligible.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = eligible[i];
            eligible[i] = eligible[j];
            eligible[j] = tmp;
        }
        const picks = eligible.slice(0, 3);
        if (picks.length < 3) {
            const supplies = BONUS_SUPPLY_PERKS.slice();
            for (let i = supplies.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                const tmp = supplies[i];
                supplies[i] = supplies[j];
                supplies[j] = tmp;
            }
            while (picks.length < 3 && supplies.length > 0) {
                picks.push(supplies.shift()!);
            }
        }
        this.pendingPerkDraft = picks;
        return picks;
    }

    public applyPerk(id: MosqPerkId): boolean {
        const supply = BONUS_SUPPLY_PERKS.find((p) => p.id === id);
        if (supply) {
            this.pendingPerkDraft = null;
            if (id === 'supply_coil') {
                this.coilsLeft += 2;
                this._bonusStartCoils += 2;
            } else if (id === 'supply_balm') {
                this.bitePercent = Math.max(0, this.bitePercent - 25);
                this._ironSkinStartBonus = Math.min(25, this._ironSkinStartBonus + 25);
                this._bonusStartSleep += 30;
            } else if (id === 'supply_fever') {
                this._bonusStartFever = Math.max(this._bonusStartFever, 8.0);
                this.feverTimer = Math.max(this.feverTimer, 8.0);
            }
            return true;
        }
        const found = MOSQ_PERKS.find((p) => p.id === id);
        if (!found) return false;
        const cur = this.perkStacks[id] ?? 0;
        this.perkStacks[id] = Math.min(found.maxStacks, cur + 1);
        this.pendingPerkDraft = null;
        if (id === 'iron_skin') {
            this.bitePercent = Math.max(0, this.bitePercent - 25);
            this._ironSkinStartBonus = Math.min(25, this._ironSkinStartBonus + 25);
        } else if (id === 'coil_nova') {
            this.coilsLeft += 1;
        }
        return true;
    }

    public loadSave(): void {
        try {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
            if (!raw) return;
            const parsed = JSON.parse(raw) as {
                highestUnlockedNight?: number;
                totalKills?: number;
                nightGrades?: string[];
                muted?: boolean;
                bestEndlessNight?: number;
                coins?: number;
                gearLevels?: Partial<Record<MosqGearId, number>>;
            };
            if (typeof parsed.highestUnlockedNight === 'number') {
                this.highestUnlockedNight = Math.max(0, Math.min(NIGHT_SPECS.length - 1, parsed.highestUnlockedNight));
            }
            if (typeof parsed.totalKills === 'number') this.totalKills = parsed.totalKills;
            if (Array.isArray(parsed.nightGrades) && parsed.nightGrades.length === NIGHT_SPECS.length) {
                this.nightGrades = parsed.nightGrades;
            }
            if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
            if (typeof parsed.bestEndlessNight === 'number' && parsed.bestEndlessNight >= 0) {
                this.bestEndlessNight = Math.floor(parsed.bestEndlessNight);
            }
            if (typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)) {
                this.coins = Math.max(0, Math.floor(parsed.coins));
            }
            if (parsed.gearLevels && typeof parsed.gearLevels === 'object') {
                for (const sp of MOSQ_GEAR_SPECS) {
                    const lv = parsed.gearLevels[sp.id];
                    if (typeof lv === 'number' && Number.isFinite(lv)) {
                        this.gearLevels[sp.id] = Math.max(0, Math.min(sp.maxLevel, Math.floor(lv)));
                    }
                }
            }
        } catch {
            // ignore corrupt save
        }
    }

    public saveProgress(): void {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(
                    SAVE_KEY,
                    JSON.stringify({
                        highestUnlockedNight: this.highestUnlockedNight,
                        totalKills: this.totalKills,
                        nightGrades: this.nightGrades,
                        muted: this.muted,
                        bestEndlessNight: this.bestEndlessNight,
                        coins: this.coins,
                        gearLevels: this.gearLevels,
                    })
                );
            }
        } catch {
            // ignore storage quota errors
        }
    }

    public getGearUpgradeCost(id: MosqGearId): number {
        const spec = MOSQ_GEAR_SPECS.find((s) => s.id === id);
        if (!spec) return 9999;
        const lv = this.gearLevels[id] ?? 0;
        return spec.baseCost * (lv + 1);
    }

    public buyGearUpgrade(id: MosqGearId): { ok: boolean; cost: number; level: number } {
        const spec = MOSQ_GEAR_SPECS.find((s) => s.id === id);
        if (!spec) return { ok: false, cost: 0, level: 0 };
        const cur = this.gearLevels[id] ?? 0;
        if (cur >= spec.maxLevel) return { ok: false, cost: 0, level: cur };
        const cost = this.getGearUpgradeCost(id);
        if (this.coins < cost) return { ok: false, cost, level: cur };
        this.coins -= cost;
        this.gearLevels[id] = cur + 1;
        this.saveProgress();
        return { ok: true, cost, level: cur + 1 };
    }

    public getOffscreenBuzzSummary(camX: number, halfViewW = 560): {
        leftCount: number;
        rightCount: number;
        leftDiving: boolean;
        rightDiving: boolean;
    } {
        let leftCount = 0;
        let rightCount = 0;
        let leftDiving = false;
        let rightDiving = false;
        for (let i = 0; i < this.mosquitoes.length; i++) {
            const m = this.mosquitoes[i];
            if (!m.alive) continue;
            if (m.x < camX - halfViewW) {
                leftCount++;
                if (m.state === 'dive' || m.kind === 'queen') leftDiving = true;
            } else if (m.x > camX + halfViewW) {
                rightCount++;
                if (m.state === 'dive' || m.kind === 'queen') rightDiving = true;
            }
        }
        return { leftCount, rightCount, leftDiving, rightDiving };
    }

    public isWeaponUnlocked(w: SlapWeaponId): boolean {
        if (this.endlessMode) return true;
        if (w === 'hands' || w === 'book') return true;
        return this.highestUnlockedNight >= 1 || this.nightIndex >= 1;
    }

    public startNight(index: number, rng: () => number = Math.random, resetPerks = true): void {
        this.endlessMode = false;
        this.customSpec = null;
        this.activeMutator = 'none';
        this.activeMutators = [];
        this.endlessThreat = null;
        this.reinforcementsPending = 0;
        this.pendingPerkDraft = null;
        if (resetPerks) {
            this.perkStacks = {};
            this._ironSkinStartBonus = 0;
            this._bonusStartCoils = 0;
            this._bonusStartSleep = 0;
            this._bonusStartFever = 0;
        }
        this.nightIndex = Math.max(0, Math.min(NIGHT_SPECS.length - 1, index));
        if (!this.isWeaponUnlocked(this.weapon)) {
            this.weapon = 'hands';
        }
        const sp = this.spec;
        this._initNightEntities(sp, this.nightIndex === 0 ? 15 : 10, rng);
    }

    public startEndlessNight(nightNum: number, resetRun = false, rng: () => number = Math.random): void {
        this.endlessMode = true;
        this.endlessNight = Math.max(6, Math.floor(nightNum));
        this.pendingPerkDraft = null;
        if (resetRun) {
            this.perkStacks = {};
            this._ironSkinStartBonus = 0;
            this._bonusStartCoils = 0;
            this._bonusStartSleep = 0;
            this._bonusStartFever = 0;
        }
        const generated = generateEndlessNightSpec(this.endlessNight, rng);
        this.customSpec = generated.spec;
        this.activeMutator = generated.mutator;
        this.activeMutators = generated.mutators.slice();
        this.endlessThreat = generated.threat;
        this.reinforcementsPending = generated.threat.reinforcementCount;
        this._initNightEntities(generated.spec, 10, rng);
        if (this.hasMutator('gale_wind')) {
            this.fanOn = true;
        }
        const labels = this.activeMutators.map((id) => NIGHT_MUTATORS[id].label).join(' + ');
        this.noteText = `${labels} · ${NIGHT_MUTATORS[this.activeMutator].hint}`;
    }

    private _initNightEntities(sp: NightSpec, initialBite: number, rng: () => number): void {
        this.bitePercent = Math.max(0, initialBite - this._ironSkinStartBonus);
        this._ironSkinStartBonus = 0;
        this.noisePercent = 0;
        this.noisePenaltyTimer = 0;
        this.focusEnergy = 100;
        this.focusing = false;
        this.focusLockout = false;
        this.handStunTimer = 0;
        this.comboCount = 0;
        this.comboTimer = 0;
        this.maxComboThisNight = 0;
        this.counterKillsThisNight = 0;
        this.coilsLeft = sp.coilsGranted + this.getPerkStacks('coil_nova') + this._bonusStartCoils;
        this._bonusStartCoils = 0;
        this.coil = { active: false, x: 0, y: 0, life: 0, maxLife: 6.0, radius: 270 };
        this.lampWarmOn = true;
        this.fanOn = false;
        this.feverTimer = this._bonusStartFever;
        this._bonusStartFever = 0;
        this.gutsUsed = false;
        this.silentKillsThisNight = 0;
        this.elapsedRealSec = 0;
        this.bonusSleepMin = this._bonusStartSleep;
        this._bonusStartSleep = 0;
        this.killsThisNight = 0;
        this.coinsEarnedThisNight = 0;
        this._pendingRaidVolley = [];
        this.props = ROOM_PROP_SPECS.map((p) => ({
            id: p.id,
            name: p.name,
            x: p.x,
            y: p.y,
            radius: p.radius,
            breakable: p.breakable,
            shattered: false,
            cooldown: 0,
            wobble: 0,
        }));
        this.noteText = 'Find the buzz. Shift = Slow-Mo. Shh.';
        this.mosquitoes = [];

        for (let i = 0; i < sp.mosquitoes.length; i++) {
            const kind = sp.mosquitoes[i];
            const x = 220 + rng() * (MOSQ_WORLD_W - 440);
            const y = 160 + rng() * (MOSQ_WORLD_H - 340);
            this.mosquitoes.push(this._makeMosquito(kind, x, y, i === 0, rng));
        }
        // Place first mosquito cleanly inside initial study view for instant gratifying FIRST BLOOD!
        if (this.mosquitoes.length > 0) {
            this.mosquitoes[0].x = 540;
            this.mosquitoes[0].y = 415;
            this.mosquitoes[0].targetX = 540;
            this.mosquitoes[0].targetY = 415;
        }
    }

    private _makeMosquito(kind: MosquitoKind, x: number, y: number, startPerch: boolean, rng: () => number): MosquitoEntity {
        const queenHp = this.endlessThreat ? this.endlessThreat.queenMaxHp : 5;
        const armoredHp = this.endlessThreat ? this.endlessThreat.armoredMaxHp : 2;
        const maxHp = kind === 'queen' ? queenHp : kind === 'armored' ? armoredHp : 1;
        const perchScale = this.endlessThreat ? this.endlessThreat.perchDurationMult : 1.0;
        return {
            id: this._nextId++,
            kind,
            alive: true,
            hp: maxHp,
            maxHp,
            x,
            y,
            vx: 0,
            vy: 0,
            targetX: x,
            targetY: y,
            state: startPerch ? 'perch' : 'dart',
            stateTimer: startPerch ? 2.4 * perchScale : (1.0 + rng() * 1.6) * perchScale,
            wingPhase: rng() * 6.28,
            flashTimer: 0,
            diveProgress: 0,
            summonTimer: kind === 'queen' ? Math.max(4.2, 6.5 - (this.endlessThreat ? this.endlessThreat.tier * 0.55 : 0)) : 0,
            phase2Triggered: false,
            bloated: false,
            raidTimer: kind === 'queen' ? 3.2 : 0,
        };
    }

    public deployCoil(wx: number, wy: number): boolean {
        if (this.coilsLeft <= 0 || this.coil.active) return false;
        this.coilsLeft--;
        this.coil = {
            active: true,
            x: Math.max(120, Math.min(MOSQ_WORLD_W - 120, wx)),
            y: Math.max(120, Math.min(MOSQ_WORLD_H - 120, wy)),
            life: 6.2,
            maxLife: 6.2,
            radius: 300,
        };
        this.noteText = 'Mosquito Coil lit! Luring bugs in...';
        return true;
    }

    public toggleLamp(): void {
        this.lampWarmOn = !this.lampWarmOn;
        this.noteText = this.lampWarmOn ? 'Study lamp ON — bugs drawn to Study!' : 'Study lamp OFF — bugs drawn to Dining!';
    }

    public toggleFan(): void {
        this.fanOn = !this.fanOn;
        this.noteText = this.fanOn ? 'Ceiling fan ON — wind lane sweeps dives!' : 'Ceiling fan OFF — dead silent.';
    }

    public getActiveQueen(): MosquitoEntity | null {
        for (let i = 0; i < this.mosquitoes.length; i++) {
            const mq = this.mosquitoes[i];
            if (mq.alive && mq.kind === 'queen') return mq;
        }
        return null;
    }

    public getActiveQueens(): MosquitoEntity[] {
        const list: MosquitoEntity[] = [];
        for (let i = 0; i < this.mosquitoes.length; i++) {
            const mq = this.mosquitoes[i];
            if (mq.alive && mq.kind === 'queen') list.push(mq);
        }
        return list;
    }

    public getNearestActiveQueen(wx: number, wy: number): MosquitoEntity | null {
        let best: MosquitoEntity | null = null;
        let bestD = Infinity;
        for (let i = 0; i < this.mosquitoes.length; i++) {
            const mq = this.mosquitoes[i];
            if (!mq.alive || mq.kind !== 'queen') continue;
            const d = Math.hypot(mq.x - wx, mq.y - wy);
            if (d < bestD) {
                bestD = d;
                best = mq;
            }
        }
        return best;
    }

    public getAliveCount(): number {
        let c = 0;
        for (const m of this.mosquitoes) if (m.alive) c++;
        return c;
    }

    public formatClock(): { timeText: string; sleepText: string } {
        const sp = this.spec;
        const addedMins = Math.floor(this.elapsedRealSec * 0.65);
        const totalMin = sp.startHour * 60 + sp.startMin + addedMins;
        const hh = Math.floor(totalMin / 60) % 12 || 12;
        const mm = totalMin % 60;
        const sleepLeft = Math.max(0, sp.sleepMinutesLeft - addedMins + this.bonusSleepMin);
        const sh = Math.floor(sleepLeft / 60);
        const sm = sleepLeft % 60;
        return {
            timeText: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} AM`,
            sleepText: `${sh}h ${String(sm).padStart(2, '0')}m`,
        };
    }

    public computeNightGrade(): string {
        if (this.bitePercent <= 25 && this.maxComboThisNight >= 2) return 'S';
        if (this.bitePercent <= 55) return 'A';
        return 'B';
    }

    /** Resolve a player slap at world coordinates (wx, wy) with Charged Thunder-Clap, Zapper Overcharge, Bloated Pinatas & Slapstick Props! */
    public performSlap(wx: number, wy: number, chargeRatio = 0): SlapResolution {
        const w = SLAP_WEAPONS[this.weapon];
        const chargedPower = this.isChargedPower(this.weapon, chargeRatio);
        const hits: MosquitoEntity[] = [];
        const kills: MosquitoEntity[] = [];
        const chainArcs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        let counterKill = false;
        let counterParry = false;
        let silentKill = false;
        let feverTriggered = false;
        let feverExtended = false;
        let prickedCactus = false;
        let shockedCampers = 0;
        const shockedTargets: MosquitoEntity[] = [];
        const bloatedTargets: MosquitoEntity[] = [];
        let propHit: RoomPropId | null = null;
        let propShattered = false;
        let coinGain = 0;

        // Comedy prop check: slapping bare-handed onto the windowsill cactus pricks your hand!
        if (this.weapon === 'hands' && isPointOnCactus(wx, wy)) {
            prickedCactus = true;
            this.handStunTimer = 0.65;
            this.bitePercent = Math.min(99, this.bitePercent + 4);
            this.noisePercent = Math.min(100, this.noisePercent + 18);
            let cactusScatter = false;
            if (this.noisePercent >= 100) {
                cactusScatter = true;
                this.noisePenaltyTimer = 2.4;
                this.noisePercent = 66;
                this.noteText = 'OUCH!! TOO LOUD! Bugs scattered!';
                for (const m of this.mosquitoes) {
                    if (m.alive) {
                        m.state = 'dart';
                        m.stateTimer = 1.5;
                        m.diveProgress = 0;
                    }
                }
            } else {
                this.noteText = 'OUCH!! Dont bare-hand slap the cactus!';
            }
            return {
                hits,
                kills,
                noiseAdded: 18,
                noiseScatter: cactusScatter,
                headline: 'OUCH! 仙人掌!',
                subline: cactusScatter ? '惨叫太响 · 吵到邻居蚊群惊散！' : '徒手拍仙人掌扎手啦！快换厚书！',
                counterKill: false,
                counterParry: false,
                silentKill: false,
                feverTriggered: false,
                feverExtended: false,
                prickedCactus: true,
                shockedCampers: 0,
                shockedTargets,
                chainArcs,
                comboAfter: this.comboCount,
                chargedPower: false,
                bloatedPopped: false,
                bloatedPopCount: 0,
                bloatedTargets,
                propHit: null,
                propShattered: false,
                cooldownRefund: 0,
                coinGain: 0,
            };
        }

        const silentStacks = this.getPerkStacks('silent_palm');
        const tomeStacks = this.getPerkStacks('heavy_tome');
        const chainStacks = this.getPerkStacks('chain_surge');
        const zenStacks = this.getPerkStacks('zen_focus');
        const feverStacks = this.getPerkStacks('fever_spark');
        const effRadius = this.getEffectiveSlapRadius(this.weapon, chargeRatio);

        for (const m of this.mosquitoes) {
            if (!m.alive) continue;
            const dist = Math.hypot(m.x - wx, m.y - wy);
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : m.bloated ? 10 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            if (dist <= (effRadius + sizeBonus) * stateMult) {
                const wasDiving = m.state === 'dive' && m.diveProgress >= COUNTER_WINDOW_PROGRESS;
                const wasPerched = m.state === 'perch';
                const vulnCrit = m.kind === 'queen' && (m.state === 'perch' || m.state === 'stunned') && this.weapon !== 'hands';
                const parryCrit = wasDiving && m.maxHp > 1;
                const baseDmg = m.kind === 'queen' && this.weapon === 'book' ? 2 : w.damage;
                const chargeBonusDmg = chargedPower ? 1 : 0;
                const dmg = baseDmg + chargeBonusDmg + (vulnCrit || parryCrit ? 1 : 0);
                hits.push(m);
                m.hp -= dmg;
                m.flashTimer = 0.14;
                m.diveProgress = 0;
                if (m.hp <= 0) {
                    m.alive = false;
                    kills.push(m);
                    this.killsThisNight++;
                    this.totalKills++;
                    if (wasDiving) counterKill = true;
                    if (wasPerched && this.weapon === 'hands') {
                        silentKill = true;
                        this.silentKillsThisNight++;
                    }
                } else if (parryCrit) {
                    counterParry = true;
                    m.state = 'stunned';
                    m.stateTimer = 1.6;
                    m.vx = 0;
                    m.vy = 0;
                } else {
                    m.state = 'dart';
                    m.stateTimer = 0.65;
                    m.vx = (m.x >= wx ? 1 : -1) * 310;
                    m.vy = -170;
                }
            }
        }

        // Electric Zapper High-Voltage Chain Lightning (nearest-first, amplified by chain_surge, Gear Capacitor, Charged Surge & thunderstorm!)
        if (this.weapon === 'zapper' && hits.length > 0) {
            const anchor = hits[0];
            const isStorm = this.hasMutator('thunderstorm');
            const gearChain = this.gearLevels.chain ?? 0;
            const chargeChain = chargedPower ? 1 : 0;
            const chainMax = ZAPPER_CHAIN_MAX + 2 * chainStacks + gearChain + chargeChain + (isStorm ? 2 : 0);
            const chainRadius = ZAPPER_CHAIN_RADIUS + 70 * chainStacks + (chargedPower ? 80 : 0) + (isStorm ? 60 : 0);
            const candidates: Array<{ m: MosquitoEntity; d: number }> = [];
            for (const m of this.mosquitoes) {
                if (!m.alive || hits.includes(m)) continue;
                const d = Math.hypot(m.x - anchor.x, m.y - anchor.y);
                if (d <= chainRadius) candidates.push({ m, d });
            }
            candidates.sort((a, b) => a.d - b.d);
            const limit = Math.min(chainMax, candidates.length);
            for (let i = 0; i < limit; i++) {
                const m = candidates[i].m;
                const wasDiving = m.state === 'dive' && m.diveProgress >= COUNTER_WINDOW_PROGRESS;
                chainArcs.push({ x1: anchor.x, y1: anchor.y, x2: m.x, y2: m.y });
                hits.push(m);
                m.hp -= 1;
                m.flashTimer = 0.18;
                m.diveProgress = 0;
                if (m.hp <= 0) {
                    m.alive = false;
                    kills.push(m);
                    this.killsThisNight++;
                    this.totalKills++;
                    if (wasDiving) counterKill = true;
                } else {
                    if (wasDiving && m.maxHp > 1) counterParry = true;
                    m.state = 'stunned';
                    m.stateTimer = wasDiving && m.maxHp > 1 ? 1.6 : 1.45;
                    m.vx = 0;
                    m.vy = 0;
                    shockedCampers++;
                }
            }
        }

        // Blood-Bloated Pinata Pop: -10% bite heal, +6 bonus coins, splash-stuns nearby bugs (1.1s)!
        for (let ki = 0; ki < kills.length; ki++) {
            const km = kills[ki];
            if (!km.bloated) continue;
            km.bloated = false;
            bloatedTargets.push(km);
            this.bitePercent = Math.max(0, this.bitePercent - 10);
            coinGain += 6;
            for (const other of this.mosquitoes) {
                if (!other.alive || kills.includes(other)) continue;
                if (Math.hypot(other.x - km.x, other.y - km.y) <= 175) {
                    other.state = 'stunned';
                    other.stateTimer = Math.max(other.stateTimer, 1.1);
                    other.diveProgress = 0;
                    other.vx = 0;
                    other.vy = 0;
                    if (!shockedTargets.includes(other)) {
                        shockedTargets.push(other);
                        shockedCampers++;
                    }
                }
            }
        }
        const bloatedPopped = bloatedTargets.length > 0;

        // 3 Interactive Slapstick Room Props (Study Tea Mug, Study Bookshelf Stack, Dining Porcelain Vase)
        // Flushes perched campers within 240px into stunned flight + awards +2 bonus coins; shattering vase spikes +14% noise!
        for (let pi = 0; pi < this.props.length; pi++) {
            const prop = this.props[pi];
            if (prop.shattered || prop.cooldown > 0) continue;
            const hitReach = prop.radius + Math.min(28, effRadius * 0.35);
            if (Math.hypot(wx - prop.x, wy - prop.y) <= hitReach) {
                propHit = prop.id;
                prop.wobble = 1.0;
                prop.cooldown = prop.breakable ? 999 : 2.2;
                coinGain += 2;
                if (prop.breakable) {
                    prop.shattered = true;
                    propShattered = true;
                }
                for (const m of this.mosquitoes) {
                    if (!m.alive || hits.includes(m)) continue;
                    if (m.state === 'perch' && Math.hypot(m.x - prop.x, m.y - prop.y) <= 240) {
                        m.state = 'stunned';
                        m.stateTimer = Math.max(m.stateTimer, 1.85);
                        m.diveProgress = 0;
                        m.vx = (m.x >= prop.x ? 1 : -1) * 42;
                        m.vy = -28;
                        if (!shockedTargets.includes(m)) {
                            shockedTargets.push(m);
                            shockedCampers++;
                        }
                    }
                }
                break;
            }
        }

        // Book Seismic Slam, Zapper shockwave & Charged Hands Thunder-Clap knock nearby campers into dizzy stunned float!
        if (this.weapon === 'book' || this.weapon === 'zapper' || this.feverTimer > 0 || (this.weapon === 'hands' && chargedPower)) {
            const shockMult =
                this.weapon === 'book'
                    ? (chargedPower ? 2.75 : 2.35) + 0.35 * tomeStacks
                    : this.weapon === 'hands'
                      ? 3.35
                      : 2.15;
            const shockDur = this.weapon === 'book' ? (chargedPower ? 2.25 : 1.85) : 1.65;
            for (const m of this.mosquitoes) {
                if (!m.alive || hits.includes(m)) continue;
                if (Math.hypot(m.x - wx, m.y - wy) <= w.radius * shockMult && (m.state === 'perch' || this.weapon === 'zapper' || this.feverTimer > 0 || chargedPower)) {
                    m.state = 'stunned';
                    m.stateTimer = Math.max(m.stateTimer, shockDur);
                    m.vx = 0;
                    m.vy = 0;
                    if (!shockedTargets.includes(m)) {
                        shockedCampers++;
                        shockedTargets.push(m);
                    }
                }
            }
        }

        // Shattering the porcelain vase is ALWAYS noisy slapstick risk-reward (cannot be silent!)
        if (propShattered) silentKill = false;

        // Silent bare-hand perch execution & Fever suppress noise completely! Heavy Tome & Silent Pads reduce noise!
        const rawNoise = hits.length > 0 ? w.noiseHit : w.noiseMiss;
        const tomeNoiseScale = this.weapon === 'book' && tomeStacks > 0 ? Math.max(0.2, 1 - 0.4 * tomeStacks) : 1.0;
        const gearQuietScale = Math.max(0.45, 1 - 0.12 * (this.gearLevels.quiet ?? 0));
        const baseNoise = silentKill || this.feverTimer > 0 ? 0 : Math.round(rawNoise * tomeNoiseScale * gearQuietScale);
        const vaseNoise = propShattered ? 14 : 0;
        const noiseAdded = baseNoise + vaseNoise;
        if (silentKill) {
            this.noisePercent = Math.max(0, this.noisePercent - 4);
            this.focusEnergy = Math.min(100, this.focusEnergy + 18);
            if (this.focusEnergy >= 18) this.focusLockout = false;
            if (silentStacks > 0) {
                this.bitePercent = Math.max(0, this.bitePercent - 5 * silentStacks);
            }
        } else {
            this.noisePercent = Math.min(100, this.noisePercent + noiseAdded);
        }
        let noiseScatter = false;
        if (this.noisePercent >= 100) {
            noiseScatter = true;
            this.noisePenaltyTimer = 2.4;
            this.noisePercent = 66;
            this.noteText = 'SHH!! TOO LOUD! Bugs scattered!';
            for (const m of this.mosquitoes) {
                if (m.alive) {
                    m.state = 'dart';
                    m.stateTimer = 1.5;
                    m.diveProgress = 0;
                }
            }
        }

        // Combo Streak, Clap Fever Frenzy, Bounty Coins & Counter-Slap / Parry Rewards!
        const prevFever = this.feverTimer > 0;
        let cooldownRefund = 0;
        if (kills.length > 0) {
            for (let ki = 0; ki < kills.length; ki++) {
                coinGain += kills[ki].kind === 'queen' ? 24 : 8;
            }
            if (counterKill) coinGain += 12;
            if (chargedPower) coinGain += 4;
            this.comboCount = this.comboTimer > 0 ? this.comboCount + kills.length : kills.length;
            this.comboTimer = COMBO_WINDOW_SEC;
            if (this.comboCount > this.maxComboThisNight) this.maxComboThisNight = this.comboCount;
            this.focusEnergy = Math.min(100, this.focusEnergy + 22 * kills.length);
            if (this.comboCount >= 2) this.bonusSleepMin += 6 * kills.length;
            if (counterKill) {
                this.counterKillsThisNight++;
                const counterHeal = 8 + 6 * zenStacks + (this.hasMutator('blood_moon') ? 4 : 0);
                this.bitePercent = Math.max(0, this.bitePercent - counterHeal);
                this.focusEnergy = Math.min(100, this.focusEnergy + 35);
            }
            if (this.focusEnergy >= 18) this.focusLockout = false;
            const feverThreshold = feverStacks > 0 ? 2 : 3;
            const baseFeverDur = FEVER_DURATION_SEC + 3.0 * feverStacks + (this.hasMutator('blood_moon') ? 2.5 : 0);
            if (prevFever || kills.length >= 2) {
                cooldownRefund = 0.45;
            }
            if (prevFever) {
                // Fever kills extend Fever (+0.7s up to 8s cap, preserving higher fever_spark/blood_moon durations!)
                const extCap = Math.max(8.0, this.feverTimer, baseFeverDur);
                const nextTimer = Math.min(extCap, this.feverTimer + 0.7);
                if (nextTimer > this.feverTimer + 0.01) feverExtended = true;
                this.feverTimer = nextTimer;
            } else if (this.comboCount >= feverThreshold || counterKill) {
                this.feverTimer = baseFeverDur;
                feverTriggered = true;
            } else if (kills.length >= 2 && this.feverTimer > 0) {
                this.feverTimer = Math.min(8.0, this.feverTimer + 0.7);
                feverExtended = true;
            }
            // Double Bounty Coins (2x) during active Clap Fever!
            if (prevFever || this.feverTimer > 0) {
                coinGain *= 2;
            }
        }
        if (coinGain > 0) {
            this.coins += coinGain;
            this.coinsEarnedThisNight += coinGain;
        }
        if (counterParry && !counterKill) {
            const parryHeal = 4 + 2 * zenStacks;
            this.bitePercent = Math.max(0, this.bitePercent - parryHeal);
            this.focusEnergy = Math.min(100, this.focusEnergy + 25);
            if (this.focusEnergy >= 18) this.focusLockout = false;
            if (this.comboCount > 0) this.comboTimer = Math.max(this.comboTimer, COMBO_WINDOW_SEC);
        }

        let headline = '';
        let subline = '';
        if (counterKill) {
            headline = 'COUNTER SLAP!!';
            subline = '极限反杀 · 止痒 -8% · 血脉狂热！';
            this.noteText = 'INSANE COUNTER! That felt SO good!';
        } else if (chargedPower && kills.length > 0) {
            headline = this.weapon === 'hands' ? 'THUNDER CLAP!!' : this.weapon === 'zapper' ? 'ZAPPER SURGE!!' : 'SEISMIC SLAM!!';
            subline = '蓄力重击 · 范围破甲震撼全屋！';
            this.noteText = 'CHARGED STRIKE!! Pure midnight mastery!';
        } else if (counterParry && kills.length === 0) {
            headline = 'PARRY!!';
            subline = '完美弹反 · 止痒 -4% · 眩晕破防！';
            this.noteText = 'PARRY!! Stunned wide open — finish it!';
        } else if (kills.some((k) => k.kind === 'queen')) {
            headline = 'QUEEN SLAYER!!';
            subline = '巨型血蚊母皇伏诛！';
            this.noteText = 'THE QUEEN IS DOWN! Shh... almost done!';
        } else if (chainArcs.length > 0 && kills.length >= 2) {
            headline = `CHAIN ZAP ×${kills.length}!!`;
            subline = '高压电弧连锁秒杀！';
            this.noteText = 'HIGH VOLTAGE CHAIN!!';
        } else if (this.comboCount >= 4) {
            headline = `GODLIKE ×${this.comboCount}!`;
            subline = '连拍超神 · 睡眠时间奖励！';
            this.noteText = 'UNSTOPPABLE! Clean sweep!';
        } else if (kills.length >= 2 || this.comboCount === 3) {
            headline = kills.length >= 2 ? 'MULTI-KILL!!' : 'TRIPLE KILL!';
            subline = '一拍双杀 · 蚊香绝配！';
            this.noteText = 'NICE MULTI! Shh... keep going.';
        } else if (kills.length === 1) {
            const rem = this.getAliveCount();
            headline =
                this.killsThisNight === 1
                    ? 'FIRST BLOOD!'
                    : rem === 0
                      ? 'SWEET DREAMS!'
                      : silentKill
                        ? 'SILENT KILL!'
                        : bloatedPopped
                          ? 'BLOOD POP!!'
                          : this.comboCount === 2
                            ? 'DOUBLE KILL!'
                            : 'SWATTED!';
            subline = rem === 0 ? '全屋清净 · 安心入眠！' : `还剩 ${rem} 只蚊子`;
            this.noteText = rem === 0 ? 'Peace and quiet at last...' : rem === 1 ? 'GOT IT. One last bug. Shh.' : 'GOT IT. Now the next. Shh.';
        } else if (hits.length > 0) {
            const boss = hits.find((h) => h.kind === 'queen');
            headline = boss ? `母皇受创 (${boss.hp}/${boss.maxHp})` : 'ARMOR CRACKED!';
            subline = boss ? '趁停歇用厚书/电拍暴击！' : '再来一掌或换厚书秒杀！';
            this.noteText = 'Tough shell! Try the BOOK!';
        } else if (propShattered) {
            headline = '糟糕! 碎了!';
            subline = '瓷瓶打碎惊起伏蚊 · 噪音 +14%！';
            this.noteText = 'CRASH!! Porcelain vase shattered!';
        } else if (shockedCampers > 0) {
            headline = '震晕伏壁蚊!';
            subline = '趁眩晕快拍！';
        } else if (noiseScatter) {
            headline = 'SHH!! 邻居敲墙!';
            subline = '动静太大 · 蚊群受惊四散！';
        }

        return {
            hits,
            kills,
            noiseAdded,
            noiseScatter,
            headline,
            subline,
            counterKill,
            counterParry,
            silentKill,
            feverTriggered,
            feverExtended,
            prickedCactus,
            shockedCampers,
            shockedTargets,
            chainArcs,
            comboAfter: this.comboCount,
            chargedPower,
            bloatedPopped,
            bloatedPopCount: bloatedTargets.length,
            bloatedTargets,
            propHit,
            propShattered,
            cooldownRefund,
            coinGain,
        };
    }

    /** Advance Focus energy, Coil lure, Phototaxis attraction, Queen summons, Reinforcements & mosquito AI. */
    public step(
        rawDt: number,
        viewCenterX: number,
        viewCenterY: number,
        wantsFocus: boolean,
        rng: () => number = Math.random
    ): {
        bitten: boolean;
        gutsTriggered: boolean;
        coilNovaBurst: boolean;
        reinforcementsSpawned: number;
        queenFrenzyTriggered: boolean;
        queenFrenzyPos: { x: number; y: number } | null;
        queenRaidTriggered: boolean;
        queenRaidPos: { x: number; y: number } | null;
        summonedGnats: Array<{ x: number; y: number; qx: number; qy: number }>;
        won: boolean;
        lost: boolean;
        nearestDist: number;
        nearestDx: number;
        nearestIsQueen: boolean;
        nearestSputtering: boolean;
        maxDiveProgress: number;
        divingDx: number;
        divingIsQueen: boolean;
        effectiveTimeScale: number;
    } {
        const zenStacks = this.getPerkStacks('zen_focus');
        const galeStacks = this.getPerkStacks('gale_master');
        const ironStacks = this.getPerkStacks('iron_skin');
        const coilNovaStacks = this.getPerkStacks('coil_nova');
        const threat = this.endlessThreat;

        // Focus Bullet-Time management with hysteresis lockout ("屏息凝神")
        if (wantsFocus && !this.focusLockout && this.focusEnergy > 0) {
            this.focusing = true;
            this.focusEnergy = Math.max(0, this.focusEnergy - FOCUS_DRAIN_PER_SEC * rawDt);
            if (this.focusEnergy <= 0) {
                this.focusing = false;
                this.focusLockout = true;
            }
        } else {
            this.focusing = false;
            const regen = FOCUS_REGEN_PER_SEC * (1 + 0.65 * zenStacks + 0.20 * (this.gearLevels.focus ?? 0));
            this.focusEnergy = Math.min(100, this.focusEnergy + regen * rawDt);
            if (this.focusLockout && this.focusEnergy >= 18) {
                this.focusLockout = false;
            }
        }

        const timeScale = this.focusing ? FOCUS_TIME_SCALE : 1.0;
        const dt = rawDt * timeScale;

        this.elapsedRealSec += rawDt;
        const silentFan = galeStacks > 0 || this.hasMutator('gale_wind');
        const noiseFloor = this.fanOn && !silentFan ? 18 : 0;
        const noiseDecay = threat && threat.tier >= 3 ? 9.5 : 12;
        if (this.noisePercent > noiseFloor) {
            this.noisePercent = Math.max(noiseFloor, this.noisePercent - rawDt * noiseDecay);
        } else if (this.fanOn && noiseFloor > 0) {
            this.noisePercent = Math.min(noiseFloor, this.noisePercent + rawDt * 14);
        }
        if (this.feverTimer > 0) this.feverTimer = Math.max(0, this.feverTimer - rawDt);
        if (this.noisePenaltyTimer > 0) this.noisePenaltyTimer = Math.max(0, this.noisePenaltyTimer - rawDt);
        if (this.handStunTimer > 0) this.handStunTimer = Math.max(0, this.handStunTimer - rawDt);
        for (let pi = 0; pi < this.props.length; pi++) {
            const p = this.props[pi];
            if (p.cooldown > 0 && !p.shattered) p.cooldown = Math.max(0, p.cooldown - rawDt);
            if (p.wobble > 0) p.wobble = Math.max(0, p.wobble - rawDt * 1.65);
        }
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - rawDt);
            if (this.comboTimer === 0) this.comboCount = 0;
        }
        let coilNovaBurst = false;
        if (this.coil.active) {
            this.coil.life -= dt;
            if (this.coil.life <= 0) {
                this.coil.active = false;
                if (coilNovaStacks > 0) {
                    coilNovaBurst = true;
                    const stunDur = 2.2 + 0.6 * coilNovaStacks;
                    for (const mq of this.mosquitoes) {
                        if (!mq.alive) continue;
                        mq.state = 'stunned';
                        mq.stateTimer = Math.max(mq.stateTimer, stunDur);
                        mq.diveProgress = 0;
                        mq.vx = 0;
                        mq.vy = 0;
                    }
                    this.noteText = 'COIL NOVA!! All mosquitoes stunned!';
                }
            }
        }

        let bitten = false;
        let gutsTriggered = false;
        let nearestDist = 9999;
        let nearestDx = 0;
        let nearestIsQueen = false;
        let nearestSputtering = false;
        let maxDiveProgress = 0;
        let divingDx = 0;
        let divingIsQueen = false;
        const speedMult = this.spec.biteSpeedMult * (this.hasMutator('blood_moon') ? 1.12 : 1.0);
        const activeLampX = this.lampWarmOn ? STUDY_LAMP_X : DINING_LAMP_X;
        const activeLampY = this.lampWarmOn ? STUDY_LAMP_Y : DINING_LAMP_Y;
        const lampPullProb = this.hasMutator('blackout') ? 0.82 : 0.55;
        const fanSweepSpeed = this.hasMutator('gale_wind') ? 86 : 58;
        const summonCap = threat ? threat.queenSummonCap : 10;
        const perchScale = threat ? threat.perchDurationMult : 1.0;
        const diveBonus = threat ? threat.diveChanceBonus : 0;
        const biteScale = threat ? threat.biteDamageMult : 1.0;

        const spawnedGnats: MosquitoEntity[] = [];
        const summonedGnats: Array<{ x: number; y: number; qx: number; qy: number }> = [];
        let queenFrenzyTriggered = false;
        let queenFrenzyPos: { x: number; y: number } | null = null;
        let queenRaidTriggered = false;
        let queenRaidPos: { x: number; y: number } | null = null;

        // Dispatch staggered Queen Phase 2 V-Formation dive raid gnats (0.30s spacing!)
        if (this._pendingRaidVolley.length > 0) {
            for (let ri = this._pendingRaidVolley.length - 1; ri >= 0; ri--) {
                const entry = this._pendingRaidVolley[ri];
                entry.delay -= dt;
                if (entry.delay <= 0) {
                    this._pendingRaidVolley.splice(ri, 1);
                    if (this.getAliveCount() + spawnedGnats.length < summonCap + 3) {
                        const gx = Math.max(110, Math.min(MOSQ_WORLD_W - 110, entry.qx + entry.offsetX));
                        const gy = Math.max(120, Math.min(MOSQ_WORLD_H - 160, entry.qy + entry.offsetY));
                        const raidGnat = this._makeMosquito('gnat', gx, gy, false, rng);
                        raidGnat.state = 'dive';
                        raidGnat.stateTimer = 2.8;
                        raidGnat.diveProgress = 0.12;
                        spawnedGnats.push(raidGnat);
                        summonedGnats.push({ x: gx, y: gy, qx: entry.qx, qy: entry.qy });
                    }
                }
            }
        }

        for (const m of this.mosquitoes) {
            if (!m.alive) continue;
            const queenPhase2 = m.kind === 'queen' && m.hp <= Math.max(2, Math.floor(m.maxHp * 0.45));
            if (queenPhase2 && !m.phase2Triggered) {
                m.phase2Triggered = true;
                m.raidTimer = 2.6;
                queenFrenzyTriggered = true;
                queenFrenzyPos = { x: m.x, y: m.y };
                this.noteText = 'BLOOD FRENZY!! Queen enraged!';
            }
            // Queen Phase 2 V-Formation Staggered Dive Raid (3 gnats at 0.0s, 0.30s, 0.60s for COUNTER SLAP!! chains!)
            if (queenPhase2 && this._pendingRaidVolley.length === 0) {
                m.raidTimer = (m.raidTimer ?? 3.2) - dt;
                if (m.raidTimer <= 0 && this.getAliveCount() + spawnedGnats.length < summonCap + 2) {
                    m.raidTimer = 7.4;
                    queenRaidTriggered = true;
                    queenRaidPos = { x: m.x, y: m.y };
                    this._pendingRaidVolley.push(
                        { delay: 0.0, qx: m.x, qy: m.y, offsetX: 0, offsetY: -22 },
                        { delay: 0.3, qx: m.x, qy: m.y, offsetX: -78, offsetY: -54 },
                        { delay: 0.6, qx: m.x, qy: m.y, offsetX: 78, offsetY: -54 }
                    );
                    this.noteText = 'QUEEN V-RAID!! Chain COUNTER SLAP!!';
                }
            }
            m.wingPhase += dt * (m.state === 'perch' ? 4 : m.state === 'stunned' ? 8 : m.kind === 'swift' || queenPhase2 ? 46 : 32);
            if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - rawDt);
            m.stateTimer -= dt;

            // Queen Boss periodically summons mini-gnats (faster in Phase 2 Blood Frenzy & deep Endless tiers!)
            if (m.kind === 'queen' && this.getAliveCount() + spawnedGnats.length < summonCap) {
                m.summonTimer -= dt;
                if (m.summonTimer <= 0) {
                    const tierTrim = threat ? threat.tier * 0.35 : 0;
                    m.summonTimer = Math.max(3.6, (queenPhase2 ? 5.2 : 7.2) - tierTrim);
                    const g1 = this._makeMosquito('gnat', m.x + (rng() - 0.5) * 90, m.y + 40, false, rng);
                    spawnedGnats.push(g1);
                    summonedGnats.push({ x: g1.x, y: g1.y, qx: m.x, qy: m.y });
                    if (queenPhase2 && this.getAliveCount() + spawnedGnats.length < summonCap) {
                        const g2 = this._makeMosquito('gnat', m.x + (rng() - 0.5) * 110, m.y - 30, false, rng);
                        spawnedGnats.push(g2);
                        summonedGnats.push({ x: g2.x, y: g2.y, qx: m.x, qy: m.y });
                    }
                    this.noteText = queenPhase2 ? 'QUEEN FRENZY! Double gnat swarm!' : 'Queen summoned a mini-gnat! Swat it!';
                }
            }

            // Interactive Ceiling Fan [F]: gentle breeze sweeps bugs into wind lane & softly rebounds inside [160, MOSQ_WORLD_W - 160]!
            if (this.fanOn && m.state !== 'perch' && m.state !== 'stunned') {
                const rightBrake = m.x > MOSQ_WORLD_W - 260 ? Math.max(0, (MOSQ_WORLD_W - 160 - m.x) / 100) : 1;
                m.x += fanSweepSpeed * rightBrake * dt;
                m.y += (560 - m.y) * 0.45 * dt;
                if (m.x >= MOSQ_WORLD_W - 160) {
                    m.x = MOSQ_WORLD_W - 160;
                    m.vx = -Math.max(145, Math.abs(m.vx) * 0.8);
                    if (m.state === 'dart') {
                        m.targetX = 220 + rng() * (MOSQ_WORLD_W - 560);
                        m.targetY = 200 + rng() * 520;
                    }
                } else if (m.x <= 160) {
                    m.x = 160;
                    m.vx = Math.max(115, Math.abs(m.vx) * 0.8);
                }
            }

            // Mosquito Coil Pull & Slow ("蚊香诱聚"!)
            let coilSlow = 1.0;
            if (this.coil.active && m.state !== 'stunned') {
                const cdx = this.coil.x - m.x;
                const cdy = this.coil.y - m.y;
                const cdist = Math.hypot(cdx, cdy) || 1;
                if (cdist < this.coil.radius) {
                    coilSlow = 0.45;
                    if (m.state === 'dive') {
                        m.state = 'dart';
                        m.diveProgress = 0;
                    }
                    m.x += (cdx / cdist) * 145 * dt;
                    m.y += (cdy / cdist) * 145 * dt;
                }
            }

            if (m.state === 'stunned') {
                // Dizzy hover wiggle — prime slapping target!
                m.x += Math.sin(m.wingPhase * 2) * 28 * dt;
                if (m.stateTimer <= 0) {
                    m.state = 'dart';
                    m.stateTimer = 1.4;
                }
            } else if (m.state === 'dart') {
                const dx = m.targetX - m.x;
                const dy = m.targetY - m.y;
                const d = Math.hypot(dx, dy) || 1;
                const bloatedSlow = m.bloated ? 0.62 : 1.0;
                const baseSpd =
                    (m.kind === 'swift' || m.kind === 'gnat'
                        ? 320
                        : m.kind === 'queen'
                          ? queenPhase2
                              ? 220
                              : 165
                          : m.kind === 'armored'
                            ? 195
                            : 235) *
                    speedMult *
                    coilSlow *
                    bloatedSlow;

                if (d < 36 || m.stateTimer <= 0) {
                    const roll = rng();
                    const perchProb = (m.kind === 'camper' ? 0.54 : m.kind === 'queen' ? 0.32 : 0.3) * (0.72 + 0.28 * perchScale);
                    const diveCap = Math.min(0.86, (queenPhase2 ? 0.72 : 0.6) + diveBonus);
                    if (roll < perchProb) {
                        m.state = 'perch';
                        m.stateTimer = (m.kind === 'camper' ? 2.6 : 1.9) * perchScale;
                        m.vx = 0;
                        m.vy = 0;
                    } else if (roll < diveCap && this.elapsedRealSec > (threat && threat.tier >= 3 ? 1.4 : 2.2)) {
                        m.state = 'dive';
                        m.stateTimer = 2.6;
                        m.diveProgress = 0;
                    } else {
                        // Phototaxis Lure! Mosquitoes gravitate toward whichever room lamp is warm (82% during blackout!)
                        if (rng() < lampPullProb) {
                            m.targetX = activeLampX + (rng() - 0.5) * 440;
                            m.targetY = activeLampY + (rng() - 0.5) * 260;
                        } else {
                            m.targetX = 180 + rng() * (MOSQ_WORLD_W - 360);
                            m.targetY = 140 + rng() * (MOSQ_WORLD_H - 310);
                        }
                        m.stateTimer = (1.3 + rng() * 1.4) * perchScale;
                    }
                } else {
                    const wobbleX = Math.sin(m.wingPhase * 0.45) * 90 * coilSlow;
                    const wobbleY = Math.cos(m.wingPhase * 0.37) * 70 * coilSlow;
                    m.vx += (((dx / d) * baseSpd + wobbleX) - m.vx) * Math.min(1, dt * 6);
                    m.vy += (((dy / d) * baseSpd + wobbleY) - m.vy) * Math.min(1, dt * 6);
                    m.x += m.vx * dt;
                    m.y += m.vy * dt;
                }
            } else if (m.state === 'perch') {
                if (m.stateTimer <= 0) {
                    m.state = 'dart';
                    m.targetX = activeLampX + (rng() - 0.5) * 520;
                    m.targetY = activeLampY + (rng() - 0.5) * 320;
                    m.stateTimer = 1.6 * perchScale;
                }
            } else if (m.state === 'dive') {
                const dx = viewCenterX - m.x;
                const dy = viewCenterY - m.y;
                const d = Math.hypot(dx, dy) || 1;
                const fanDiveSlow = this.fanOn ? (galeStacks > 0 ? 0.45 : 0.65) : 1.0;
                const bloatedSlow = m.bloated ? 0.62 : 1.0;
                const diveSpeed = 255 * speedMult * coilSlow * fanDiveSlow * bloatedSlow;
                m.vx = (dx / d) * diveSpeed;
                m.vy = (dy / d) * diveSpeed;
                m.x += m.vx * dt;
                m.y += m.vy * dt;
                const postDx = viewCenterX - m.x;
                const postDy = viewCenterY - m.y;
                const offScreen = Math.abs(postDx) > 620 || Math.abs(postDy) > 350;
                const offScreenSlow = offScreen ? 0.55 : 1.0;
                const nextProgress =
                    m.diveProgress + dt * (0.4 * speedMult * fanDiveSlow * offScreenSlow * (queenPhase2 ? 1.18 : 1));
                // Must physically enter the viewport before landing a bite (holds at 0.92 off-screen)
                m.diveProgress = offScreen ? Math.min(0.92, nextProgress) : Math.min(1, nextProgress);
                if (m.diveProgress >= 1) {
                    bitten = true;
                    // Any non-queen bug that lands a bite becomes a ruby-bellied Blood-Bloated Pinata!
                    if (m.kind !== 'queen') {
                        m.bloated = true;
                    }
                    const rawBite = (m.kind === 'queen' ? 22 : m.kind === 'armored' ? 16 : m.kind === 'gnat' ? 8 : 12) * biteScale;
                    const biteReduction = Math.max(0.4, 1 - 0.22 * ironStacks);
                    const biteAmt = Math.max(4, Math.round(rawBite * biteReduction));
                    // Last-Stand Guts Protection (once per night when bite would kill from < 88%)!
                    if (!this.gutsUsed && this.bitePercent < 88 && this.bitePercent + biteAmt >= 100) {
                        this.gutsUsed = true;
                        gutsTriggered = true;
                        this.bitePercent = 95;
                        m.state = 'stunned';
                        m.stateTimer = 1.5;
                        m.vx = 0;
                        m.vy = 0;
                        this.noteText = 'LAST STAND! Counter now!';
                    } else {
                        this.bitePercent = Math.min(100, this.bitePercent + biteAmt);
                        this.noteText = 'OUCH! Swat diving bugs for COUNTER!';
                        m.state = 'dart';
                        m.stateTimer = 1.5;
                        m.targetX = 180 + rng() * (MOSQ_WORLD_W - 360);
                        m.targetY = 150 + rng() * (MOSQ_WORLD_H - 320);
                    }
                    m.diveProgress = 0;
                }
            }

            m.x = Math.max(90, Math.min(MOSQ_WORLD_W - 90, m.x));
            m.y = Math.max(100, Math.min(MOSQ_WORLD_H - 130, m.y));

            // Authentic midnight bedroom silence: stationary perched bugs emit ZERO buzz until their 0.45s takeoff shiver!
            const takingOff = m.state === 'perch' && m.stateTimer <= 0.45;
            if (m.state !== 'perch' || takingOff) {
                const dist = Math.hypot(m.x - viewCenterX, m.y - viewCenterY);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestDx = m.x - viewCenterX;
                    nearestIsQueen = m.kind === 'queen';
                    nearestSputtering = takingOff;
                }
            }
            if (m.state === 'dive' && m.diveProgress > maxDiveProgress) {
                maxDiveProgress = m.diveProgress;
                divingDx = m.x - viewCenterX;
                divingIsQueen = m.kind === 'queen';
            }
        }

        for (const g of spawnedGnats) this.mosquitoes.push(g);

        // Deep Endless Night (N15+) Mid-Night Reinforcement Wave once half the room is cleared!
        let reinforcementsSpawned = 0;
        if (this.reinforcementsPending > 0 && this.getAliveCount() <= Math.ceil(this.spec.mosquitoes.length * 0.45)) {
            reinforcementsSpawned = this.reinforcementsPending;
            this.reinforcementsPending = 0;
            for (let r = 0; r < reinforcementsSpawned; r++) {
                const kind: MosquitoKind = r % 2 === 0 ? 'armored' : 'swift';
                const edgeX = r % 2 === 0 ? 150 + rng() * 140 : MOSQ_WORLD_W - 150 - rng() * 140;
                const edgeY = 160 + rng() * (MOSQ_WORLD_H - 360);
                this.mosquitoes.push(this._makeMosquito(kind, edgeX, edgeY, false, rng));
            }
            this.noteText = `REINFORCEMENTS!! +${reinforcementsSpawned} elite bugs entered!`;
        }

        const won = this.getAliveCount() === 0 && this.reinforcementsPending === 0;
        const lost = this.bitePercent >= 100;
        if (won) {
            if (this.endlessMode) {
                if (this.endlessNight > this.bestEndlessNight) {
                    this.bestEndlessNight = this.endlessNight;
                }
            } else {
                const nextGrade = this.computeNightGrade();
                const gradeRank = (gr: string): number => (gr === 'S' ? 3 : gr === 'A' ? 2 : gr === 'B' ? 1 : 0);
                if (gradeRank(nextGrade) > gradeRank(this.nightGrades[this.nightIndex] ?? '-')) {
                    this.nightGrades[this.nightIndex] = nextGrade;
                }
                if (this.nightIndex + 1 > this.highestUnlockedNight) {
                    this.highestUnlockedNight = Math.min(NIGHT_SPECS.length - 1, this.nightIndex + 1);
                }
            }
            const clearBonus = 40 + (this.endlessMode ? this.endlessNight * 5 : this.nightIndex * 10);
            this.coins += clearBonus;
            this.coinsEarnedThisNight += clearBonus;
            this.saveProgress();
        } else if (lost) {
            this.saveProgress();
        }
        return {
            bitten,
            gutsTriggered,
            coilNovaBurst,
            reinforcementsSpawned,
            queenFrenzyTriggered,
            queenFrenzyPos,
            queenRaidTriggered,
            queenRaidPos,
            summonedGnats,
            won,
            lost,
            nearestDist,
            nearestDx,
            nearestIsQueen,
            nearestSputtering,
            maxDiveProgress,
            divingDx,
            divingIsQueen,
            effectiveTimeScale: timeScale,
        };
    }
}

export type MosqBgmState = 'title' | 'play' | 'focus' | 'fever' | 'muted';
type MosqAudioKey = 'mosq_bgm' | 'mosq_slap' | 'mosq_book' | 'mosq_zap' | 'mosq_coil' | 'mosq_win';

/** Stereo-panned buzzing + ComfyUI Studio BGM & foley bank + Focus slow-mo lowpass + Pentatonic combo chime WebAudio synth. */
export class MosquitoAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _buzzOsc: OscillatorNode | null = null;
    private _buzzGain: GainNode | null = null;
    private _buzzPan: StereoPannerNode | null = null;
    private _buzzFilter: BiquadFilterNode | null = null;
    private _queenBuzzOsc: OscillatorNode | null = null;
    private _queenBuzzFilter: BiquadFilterNode | null = null;
    private _queenBuzzGain: GainNode | null = null;
    private _fanOsc: OscillatorNode | null = null;
    private _fanNoise: AudioBufferSourceNode | null = null;
    private _fanGain: GainNode | null = null;
    private _fanLfo: OscillatorNode | null = null;
    private _slapBufShort: AudioBuffer | null = null;
    private _slapBufBook: AudioBuffer | null = null;
    private _buzzDuckUntil = 0;
    private readonly _bank = new SfxBank<MosqAudioKey>({
        mosq_bgm: './assets/audio/mosq_bgm.m4a',
        mosq_slap: './assets/audio/mosq_slap.m4a',
        mosq_book: './assets/audio/mosq_book.m4a',
        mosq_zap: './assets/audio/mosq_zap.m4a',
        mosq_coil: './assets/audio/mosq_coil.m4a',
        mosq_win: './assets/audio/mosq_win.m4a',
    });
    private _bgmState: MosqBgmState = 'title';
    private _appliedBgmState: MosqBgmState | null = null;

    constructor() {
        this._bank.prefetch();
    }

    public getContext(): AudioContext | null {
        return this._ctx;
    }

    public isUnlocked(): boolean {
        return this._ctx !== null && this._ctx.state === 'running';
    }

    private _bgmGainFor(state: MosqBgmState): number {
        if (state === 'title') return 0.13;
        if (state === 'play') return 0.22;
        if (state === 'focus') return 0.10;
        if (state === 'fever') return 0.28;
        return 0;
    }

    public setBgmState(state: MosqBgmState): void {
        this._bgmState = state;
        this._syncBgmNow(false);
    }

    private _syncBgmNow(forceStart: boolean): void {
        const effective: MosqBgmState = this.muted ? 'muted' : this._bgmState;
        if (!this._ctx) {
            if (effective === 'muted') {
                this._bank.stopLoop(null, 0);
                this._appliedBgmState = 'muted';
            }
            return;
        }
        if (effective === 'muted') {
            if (this._appliedBgmState !== 'muted' || this._bank.isLoopPlaying()) {
                this._bank.stopLoop(this._ctx, 0.2);
                this._appliedBgmState = 'muted';
            }
            return;
        }
        const targetGain = this._bgmGainFor(effective);
        const loopPlaying = this._bank.isLoopPlaying();
        const bgmDecoded = this._bank.has('mosq_bgm');
        if (!forceStart && this._appliedBgmState === effective && (loopPlaying || !bgmDecoded)) {
            return;
        }
        const rampSec = effective === 'focus' ? 0.18 : effective === 'fever' ? 0.28 : 0.36;
        if (loopPlaying) {
            this._bank.setLoopGain(this._ctx, targetGain, rampSec);
        } else {
            this._bank.playLoop(this._ctx, this._ctx.destination, 'mosq_bgm', targetGain, 0.45);
        }
        this._appliedBgmState = effective;
    }

    private _bakeNoiseBuffer(ctx: AudioContext, durSec: number, decayPow: number): AudioBuffer {
        const len = Math.max(1, Math.floor(ctx.sampleRate * durSec));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            const env = Math.pow(1 - i / len, decayPow);
            data[i] = (Math.random() * 2 - 1) * env;
        }
        return buf;
    }

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        const wasRunning = this._ctx !== null && this._ctx.state === 'running';
        if (!this._ctx) {
            this._ctx = new Ctx();
            this._ctx.onstatechange = () => {
                if (!this.muted && this._ctx && this._ctx.state === 'running') {
                    this._bank.decodeAll(this._ctx);
                    if (!this._bank.isLoopPlaying()) {
                        this._syncBgmNow(true);
                    }
                }
            };
            this._slapBufShort = this._bakeNoiseBuffer(this._ctx, 0.08, 2.8);
            this._slapBufBook = this._bakeNoiseBuffer(this._ctx, 0.135, 1.8);
            this._buzzOsc = this._ctx.createOscillator();
            this._buzzGain = this._ctx.createGain();
            this._buzzOsc.type = 'sawtooth';
            this._buzzOsc.frequency.value = 510;
            this._buzzGain.gain.value = 0.0;

            this._buzzFilter = this._ctx.createBiquadFilter();
            this._buzzFilter.type = 'bandpass';
            this._buzzFilter.frequency.value = 920;
            this._buzzFilter.Q.value = 2.4;

            // Deep menacing Queen buzz undertone routed into the same stereo panner
            this._queenBuzzOsc = this._ctx.createOscillator();
            this._queenBuzzOsc.type = 'sawtooth';
            this._queenBuzzOsc.frequency.value = 180;
            this._queenBuzzFilter = this._ctx.createBiquadFilter();
            this._queenBuzzFilter.type = 'lowpass';
            this._queenBuzzFilter.frequency.value = 440;
            this._queenBuzzFilter.Q.value = 1.9;
            this._queenBuzzGain = this._ctx.createGain();
            this._queenBuzzGain.gain.value = 0.0;

            if (typeof this._ctx.createStereoPanner === 'function') {
                this._buzzPan = this._ctx.createStereoPanner();
                this._buzzOsc.connect(this._buzzFilter);
                this._buzzFilter.connect(this._buzzGain);
                this._buzzGain.connect(this._buzzPan);
                this._queenBuzzOsc.connect(this._queenBuzzFilter);
                this._queenBuzzFilter.connect(this._queenBuzzGain);
                this._queenBuzzGain.connect(this._buzzPan);
                this._buzzPan.connect(this._ctx.destination);
            } else {
                this._buzzOsc.connect(this._buzzFilter);
                this._buzzFilter.connect(this._buzzGain);
                this._buzzGain.connect(this._ctx.destination);
                this._queenBuzzOsc.connect(this._queenBuzzFilter);
                this._queenBuzzFilter.connect(this._queenBuzzGain);
                this._queenBuzzGain.connect(this._ctx.destination);
            }
            this._buzzOsc.start();
            this._queenBuzzOsc.start();

            // Soft ambient bedroom ceiling-fan hum (warm low drone + filtered air noise + 3.2Hz blade flutter)
            this._fanGain = this._ctx.createGain();
            this._fanGain.gain.value = 0.0;
            this._fanOsc = this._ctx.createOscillator();
            this._fanOsc.type = 'sine';
            this._fanOsc.frequency.value = 64;
            const fanDroneGain = this._ctx.createGain();
            fanDroneGain.gain.value = 0.42;
            this._fanOsc.connect(fanDroneGain);
            fanDroneGain.connect(this._fanGain);

            const fanAirBuf = this._bakeNoiseBuffer(this._ctx, 1.5, 0.0);
            this._fanNoise = this._ctx.createBufferSource();
            this._fanNoise.buffer = fanAirBuf;
            this._fanNoise.loop = true;
            const fanLp = this._ctx.createBiquadFilter();
            fanLp.type = 'lowpass';
            fanLp.frequency.value = 210;
            const fanAirGain = this._ctx.createGain();
            fanAirGain.gain.value = 0.58;
            this._fanNoise.connect(fanLp);
            fanLp.connect(fanAirGain);
            fanAirGain.connect(this._fanGain);

            // Subtle ceiling-fan blade-pass amplitude flutter
            this._fanLfo = this._ctx.createOscillator();
            this._fanLfo.type = 'sine';
            this._fanLfo.frequency.value = 3.2;
            const lfoDepth = this._ctx.createGain();
            lfoDepth.gain.value = 0.14;
            this._fanLfo.connect(lfoDepth);
            lfoDepth.connect(fanAirGain.gain);

            this._fanGain.connect(this._ctx.destination);
            this._fanOsc.start();
            this._fanNoise.start();
            this._fanLfo.start();
        }
        if (this._ctx.state === 'suspended') {
            this._ctx
                .resume()
                .then(() => {
                    if (!this.muted && this._ctx && this._ctx.state === 'running') {
                        this._bank.decodeAll(this._ctx);
                        this._syncBgmNow(true);
                    }
                })
                .catch(() => {});
        }
        this._bank.decodeAll(this._ctx);
        this._syncBgmNow(!wasRunning || !this._bank.isLoopPlaying());
    }

    public updateBuzz(
        active: boolean,
        dist: number,
        dx: number,
        time: number,
        focusing = false,
        maxDiveProgress = 0,
        divingDx = 0,
        nearestIsQueen = false,
        sputtering = false
    ): void {
        if (!this._ctx || !this._buzzGain || !this._buzzOsc) return;
        const now = this._ctx.currentTime;
        const diveP = Math.max(0, Math.min(1, maxDiveProgress));
        if (this.muted || !active || (dist > 1400 && diveP <= 0.01)) {
            this._buzzGain.gain.setTargetAtTime(0, now, 0.06);
            this._queenBuzzGain?.gain.setTargetAtTime(0, now, 0.06);
            return;
        }
        if (now < this._buzzDuckUntil) {
            return;
        }
        const closeness = Math.max(0, 1 - dist / 980);
        // Rapid wing-flutter AM during dive + choppy takeoff sputter during 0.45s perch shiver!
        const flutterAm =
            diveP > 0.02
                ? 1 + diveP * 0.28 * Math.sin(time * (46 + diveP * 44))
                : sputtering
                  ? 0.26 + 0.74 * Math.max(0, Math.sin(time * 54))
                  : 1 + 0.07 * Math.sin(time * 34);
        const baseVol = (0.016 + closeness * closeness * 0.12 + diveP * 0.065) * (focusing ? 1.38 : 1.0);
        const vol = Math.max(0, baseVol * (sputtering && diveP <= 0.02 ? 0.52 : 1.0) * flutterAm);
        this._buzzGain.gain.setTargetAtTime(vol, now, 0.032);

        // Continuous Doppler pitch climb (+240 Hz) during dives + nasal formant resonance ramp!
        const pitchMult = focusing ? 0.62 : 1.0;
        const queenPitchScale = nearestIsQueen ? 0.88 : 1.0;
        const baseFreq = sputtering && diveP <= 0.02
            ? 435 + Math.sin(time * 48) * 34
            : (495 + closeness * 125 + Math.sin(time * 24) * 18) * queenPitchScale + diveP * 240;
        this._buzzOsc.frequency.setTargetAtTime(baseFreq * pitchMult, now, 0.026);
        if (this._buzzFilter) {
            const filterFreq = focusing ? 490 + diveP * 280 : 920 + diveP * 680;
            const filterQ = 2.4 + diveP * 2.8;
            this._buzzFilter.frequency.setTargetAtTime(filterFreq, now, 0.038);
            this._buzzFilter.Q.setTargetAtTime(filterQ, now, 0.045);
        }
        if (this._queenBuzzOsc && this._queenBuzzGain) {
            if (nearestIsQueen && (closeness > 0.02 || diveP > 0.04)) {
                const qFreq = (172 + closeness * 38 + diveP * 96 + Math.sin(time * 19) * 9) * pitchMult;
                const qVol =
                    (0.022 + closeness * closeness * 0.075 + diveP * 0.05) *
                    (focusing ? 1.25 : 1.0) *
                    (sputtering && diveP <= 0.02 ? 0.5 : 1.0);
                this._queenBuzzOsc.frequency.setTargetAtTime(qFreq, now, 0.03);
                this._queenBuzzGain.gain.setTargetAtTime(qVol, now, 0.04);
            } else {
                this._queenBuzzGain.gain.setTargetAtTime(0, now, 0.06);
            }
        }
        if (this._buzzPan) {
            const panDx = diveP > 0.06 ? divingDx : dx;
            this._buzzPan.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, panDx / 520)), now, 0.045);
        }
    }

    /** Soft continuous ambient ceiling-fan air hum while Ceiling Fan [F] is running! */
    public updateFanHum(active: boolean, focusing = false): void {
        if (!this._ctx || !this._fanGain) return;
        const now = this._ctx.currentTime;
        const target = this.muted || !active ? 0.0 : focusing ? 0.018 : 0.036;
        this._fanGain.gain.setTargetAtTime(target, now, 0.12);
    }

    public playSlap(
        weapon: SlapWeaponId,
        hit: boolean,
        combo = 1,
        counter = false,
        chained: boolean | number = false,
        killed = true
    ): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        // Subtle ±4% anti-fatigue pitch jitter on misses; crisp ±3% organic transient jitter on hits
        const missJitter = 0.96 + Math.random() * 0.08;
        const hitJitter = 0.97 + Math.random() * 0.06;
        const jitter = hit ? hitJitter : missJitter;
        const chainCount = typeof chained === 'number' ? chained : chained ? 1 : 0;

        // Sidechain Buzz Ducking on kill/hit so the visceral impact punch cuts right through!
        if (hit && this._buzzGain) {
            this._buzzDuckUntil = now + (counter ? 0.28 : 0.18);
            this._buzzGain.gain.cancelScheduledValues(now);
            this._buzzGain.gain.setTargetAtTime(0.002, now, 0.012);
            if (this._queenBuzzGain) {
                this._queenBuzzGain.gain.cancelScheduledValues(now);
                this._queenBuzzGain.gain.setTargetAtTime(0.001, now, 0.012);
            }
        }

        if (!hit) {
            // Subtle ComfyUI foley layer on empty swing + crisp muffled "poof" / airy swoosh
            const missKey: MosqAudioKey = weapon === 'book' ? 'mosq_book' : weapon === 'zapper' ? 'mosq_zap' : 'mosq_slap';
            const missFoleyGain = weapon === 'book' ? 0.24 : weapon === 'zapper' ? 0.18 : 0.22;
            const playedMissFoley = this._bank.play(ctx, ctx.destination, missKey, missFoleyGain, 0.9, 0.045);
            const missScale = playedMissFoley ? 0.52 : 1.0;

            const puff = ctx.createOscillator();
            const pg = ctx.createGain();
            puff.type = weapon === 'book' ? 'triangle' : 'sine';
            const f0 = (weapon === 'book' ? 118 : weapon === 'zapper' ? 142 : 162) * missJitter;
            const f1 = weapon === 'book' ? 48 : 74;
            puff.frequency.setValueAtTime(f0, now);
            puff.frequency.exponentialRampToValueAtTime(f1, now + (weapon === 'book' ? 0.095 : 0.068));
            pg.gain.setValueAtTime((weapon === 'book' ? 0.22 : 0.13) * missScale, now);
            pg.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.105 : 0.075));
            puff.connect(pg);
            pg.connect(ctx.destination);
            puff.start(now);
            puff.stop(now + 0.115);

            const buf = weapon === 'book' ? this._slapBufBook : this._slapBufShort;
            if (buf) {
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.playbackRate.value = (weapon === 'book' ? 0.82 : 1.08) * missJitter;
                const lp = ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime((weapon === 'book' ? 540 : weapon === 'zapper' ? 920 : 660) * missJitter, now);
                lp.frequency.exponentialRampToValueAtTime(210, now + 0.07);
                const ng = ctx.createGain();
                ng.gain.setValueAtTime((weapon === 'book' ? 0.26 : 0.19) * missScale, now);
                ng.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.1 : 0.072));
                src.connect(lp);
                lp.connect(ng);
                ng.connect(ctx.destination);
                src.start(now);
            }

            if (weapon === 'zapper') {
                // Subtle dry static tick on empty electric racket swing
                const tick = ctx.createOscillator();
                const tg = ctx.createGain();
                tick.type = 'sawtooth';
                tick.frequency.setValueAtTime(2550 * missJitter, now + 0.01);
                tick.frequency.exponentialRampToValueAtTime(1400, now + 0.042);
                tg.gain.setValueAtTime(0.045 * missScale, now + 0.01);
                tg.gain.exponentialRampToValueAtTime(0.001, now + 0.046);
                tick.connect(tg);
                tg.connect(ctx.destination);
                tick.start(now + 0.01);
                tick.stop(now + 0.05);
            }
            return;
        }

        // Layer 0: ComfyUI Studio Foley Sample with Combo Pitch Climb! (Gracefully falls back to 100% synth if not decoded)
        const foleyKey: MosqAudioKey = weapon === 'book' ? 'mosq_book' : weapon === 'zapper' ? 'mosq_zap' : 'mosq_slap';
        const comboClimb = Math.min(1.42, 1.0 + Math.min(7, Math.max(0, combo - 1)) * 0.045 + (counter ? 0.06 : 0));
        const foleyGain = (weapon === 'book' ? 0.68 : weapon === 'zapper' ? 0.62 : 0.64) + (counter ? 0.08 : 0);
        const playedFoley = this._bank.play(ctx, ctx.destination, foleyKey, foleyGain, comboClimb, 0.035);
        const bodyScale = playedFoley ? 0.45 : 1.0;
        const crackScale = playedFoley ? 0.42 : 1.0;

        // Layer 1: Low-Frequency Meat/Body Punch (Book gets double-layer heavy THWACK!)
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = weapon === 'book' ? 'triangle' : 'sine';
        body.frequency.setValueAtTime((weapon === 'book' ? 172 : weapon === 'zapper' ? 132 : 138) * jitter, now);
        body.frequency.exponentialRampToValueAtTime(weapon === 'book' ? 40 : 56, now + (weapon === 'book' ? 0.13 : 0.082));
        bg.gain.setValueAtTime((weapon === 'book' ? 0.44 : 0.3) * bodyScale, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.145 : 0.092));
        body.connect(bg);
        bg.connect(ctx.destination);
        body.start(now);
        body.stop(now + 0.155);

        if (weapon === 'book') {
            // Extra sub-thump weight for heavy hardcover THWACK!
            const sub = ctx.createOscillator();
            const sg = ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(92 * jitter, now);
            sub.frequency.exponentialRampToValueAtTime(34, now + 0.15);
            sg.gain.setValueAtTime(0.32 * bodyScale, now);
            sg.gain.exponentialRampToValueAtTime(0.001, now + 0.165);
            sub.connect(sg);
            sg.connect(ctx.destination);
            sub.start(now);
            sub.stop(now + 0.175);
        }

        // Layer 2: Pre-baked High-Frequency Transient Crack / Hardcover Slam / Electric Snap
        const buf = weapon === 'book' ? this._slapBufBook : this._slapBufShort;
        if (buf) {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = jitter;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = weapon === 'zapper' ? 2.2 : 1.1;
            bp.frequency.value = (weapon === 'book' ? 880 : weapon === 'zapper' ? 3350 : 1780) * jitter;
            const g = ctx.createGain();
            g.gain.setValueAtTime((weapon === 'book' ? 0.5 : 0.36) * crackScale, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.145 : 0.082));
            src.connect(bp);
            bp.connect(g);
            g.connect(ctx.destination);
            src.start(now);

            if (weapon === 'hands' && this._slapBufShort) {
                // 12ms double-transient fleshy skin-clap snap ("PA-KAP!")
                const tSkin = now + 0.012;
                const skin = ctx.createBufferSource();
                skin.buffer = this._slapBufShort;
                skin.playbackRate.value = 1.28 * jitter;
                const sbp = ctx.createBiquadFilter();
                sbp.type = 'bandpass';
                sbp.Q.value = 1.5;
                sbp.frequency.value = 2480 * jitter;
                const sg = ctx.createGain();
                sg.gain.setValueAtTime(0.32 * crackScale, tSkin);
                sg.gain.exponentialRampToValueAtTime(0.001, tSkin + 0.048);
                skin.connect(sbp);
                sbp.connect(sg);
                sg.connect(ctx.destination);
                skin.start(tSkin);
            }

            if (weapon === 'book' && this._slapBufShort) {
                // Crisp hardcover page-snap transient atop the deep thud
                const snap = ctx.createBufferSource();
                snap.buffer = this._slapBufShort;
                snap.playbackRate.value = 1.15 * jitter;
                const sbp = ctx.createBiquadFilter();
                sbp.type = 'bandpass';
                sbp.frequency.value = 2150 * jitter;
                const sg = ctx.createGain();
                sg.gain.setValueAtTime(0.28 * crackScale, now);
                sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
                snap.connect(sbp);
                sbp.connect(sg);
                sg.connect(ctx.destination);
                snap.start(now);
            }
        }

        if (weapon === 'zapper') {
            // Immediate primary high-voltage arc snap on zapper contact
            const zap = ctx.createOscillator();
            const zg = ctx.createGain();
            zap.type = 'sawtooth';
            zap.frequency.setValueAtTime(1480 * jitter, now);
            zap.frequency.exponentialRampToValueAtTime(2650, now + 0.065);
            zg.gain.setValueAtTime(0.14 * crackScale, now);
            zg.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
            zap.connect(zg);
            zg.connect(ctx.destination);
            zap.start(now);
            zap.stop(now + 0.08);
        }

        // Layer 3: Non-lethal Armor/Queen Chitin "TINK-CRACK!" (NO kill chime) vs Musical Kill Combo Chime!
        if (!killed) {
            const tCrack = now + 0.008;
            // Crisp chitin shell ping ("TINK!")
            const tink = ctx.createOscillator();
            const tg = ctx.createGain();
            tink.type = 'triangle';
            tink.frequency.setValueAtTime(2040 * jitter, tCrack);
            tink.frequency.exponentialRampToValueAtTime(1260 * jitter, tCrack + 0.055);
            tg.gain.setValueAtTime(0.22, tCrack);
            tg.gain.exponentialRampToValueAtTime(0.001, tCrack + 0.072);
            tink.connect(tg);
            tg.connect(ctx.destination);
            tink.start(tCrack);
            tink.stop(tCrack + 0.08);

            // Hollow shell knock resonance ("CRACK!")
            const knock = ctx.createOscillator();
            const kg = ctx.createGain();
            knock.type = 'sine';
            knock.frequency.setValueAtTime(660 * jitter, tCrack);
            knock.frequency.exponentialRampToValueAtTime(290, tCrack + 0.068);
            kg.gain.setValueAtTime(0.18, tCrack);
            kg.gain.exponentialRampToValueAtTime(0.001, tCrack + 0.078);
            knock.connect(kg);
            kg.connect(ctx.destination);
            knock.start(tCrack);
            knock.stop(tCrack + 0.085);

            // Crisp high-freq carapace splinter crackle
            if (this._slapBufShort) {
                const cSrc = ctx.createBufferSource();
                cSrc.buffer = this._slapBufShort;
                cSrc.playbackRate.value = 1.65 * jitter;
                const cBp = ctx.createBiquadFilter();
                cBp.type = 'bandpass';
                cBp.Q.value = 2.8;
                cBp.frequency.value = 3900 * jitter;
                const cg = ctx.createGain();
                cg.gain.setValueAtTime(0.28, tCrack + 0.006);
                cg.gain.exponentialRampToValueAtTime(0.001, tCrack + 0.052);
                cSrc.connect(cBp);
                cBp.connect(cg);
                cg.connect(ctx.destination);
                cSrc.start(tCrack + 0.006);
            }

            // Heroic golden PARRY deflect clang when parrying a diving multi-HP bug!
            if (counter) {
                const p1 = ctx.createOscillator();
                const pg1 = ctx.createGain();
                p1.type = 'triangle';
                p1.frequency.setValueAtTime(1174.66, now + 0.015);
                p1.frequency.exponentialRampToValueAtTime(1760, now + 0.12);
                pg1.gain.setValueAtTime(0.22, now + 0.015);
                pg1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
                p1.connect(pg1);
                pg1.connect(ctx.destination);
                p1.start(now + 0.015);
                p1.stop(now + 0.26);

                const p2 = ctx.createOscillator();
                const pg2 = ctx.createGain();
                p2.type = 'sine';
                p2.frequency.setValueAtTime(2349.32, now + 0.028);
                pg2.gain.setValueAtTime(0.14, now + 0.028);
                pg2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                p2.connect(pg2);
                pg2.connect(ctx.destination);
                p2.start(now + 0.028);
                p2.stop(now + 0.24);
            }
        } else {
            // Rich Marimba/Woodblock (1..2) -> Bright Fifth Chime (3..4) -> Sparkling Bell (5..7) -> Radiant Bell Chord (8+ / Counter!)
            const semis = [0, 2, 4, 7, 9, 12, 14, 16, 19];
            const tier = Math.max(1, combo);
            const semi = semis[Math.min(semis.length - 1, tier - 1)];
            const rootF = (counter ? 587.33 : 523.25) * Math.pow(2, semi / 12);
            const t0 = now + 0.016;

            // Woody marimba/woodblock mallet attack partial (4x harmonic, ultra-crisp 26ms decay!)
            const mallet = ctx.createOscillator();
            const mg = ctx.createGain();
            mallet.type = 'sine';
            mallet.frequency.setValueAtTime(rootF * 4.0, t0);
            mg.gain.setValueAtTime(tier <= 4 ? 0.11 : 0.075, t0);
            mg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.028);
            mallet.connect(mg);
            mg.connect(ctx.destination);
            mallet.start(t0);
            mallet.stop(t0 + 0.034);

            // Core musical tone evolving from warm woody marimba (sine) -> resonant chime (triangle) -> crystalline bell
            const mainOsc = ctx.createOscillator();
            const mainG = ctx.createGain();
            mainOsc.type = tier <= 2 ? 'sine' : tier <= 4 ? 'triangle' : 'sine';
            const mainDur = tier <= 2 ? 0.165 : tier <= 4 ? 0.22 : 0.3;
            mainOsc.frequency.setValueAtTime(rootF, t0);
            if (tier <= 2) {
                mainOsc.frequency.exponentialRampToValueAtTime(rootF * 1.015, t0 + 0.04);
            }
            mainG.gain.setValueAtTime(counter ? 0.25 : 0.21, t0);
            mainG.gain.exponentialRampToValueAtTime(0.001, t0 + mainDur);
            mainOsc.connect(mainG);
            mainG.connect(ctx.destination);
            mainOsc.start(t0);
            mainOsc.stop(t0 + mainDur + 0.015);

            // Warm octave wood resonance on low combos (1..4)
            if (tier <= 4) {
                const wood2 = ctx.createOscillator();
                const wg = ctx.createGain();
                wood2.type = 'sine';
                wood2.frequency.setValueAtTime(rootF * 2.0, t0);
                wg.gain.setValueAtTime(0.09, t0);
                wg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.072);
                wood2.connect(wg);
                wg.connect(ctx.destination);
                wood2.start(t0);
                wood2.stop(t0 + 0.08);
            }

            // Combo 3+ or Counter: sparkling harmonic fifth shimmer!
            if (tier >= 3 || counter) {
                const fifth = ctx.createOscillator();
                const fg = ctx.createGain();
                const t5 = t0 + 0.026;
                fifth.type = 'sine';
                fifth.frequency.setValueAtTime(rootF * 1.5, t5);
                fg.gain.setValueAtTime(counter ? 0.17 : 0.135, t5);
                fg.gain.exponentialRampToValueAtTime(0.001, t5 + 0.26);
                fifth.connect(fg);
                fg.connect(ctx.destination);
                fifth.start(t5);
                fifth.stop(t5 + 0.275);
            }

            // Combo 5+ or Counter: crystalline metallic glockenspiel/bell partial (2.756x) + octave sparkle!
            if (tier >= 5 || counter) {
                const bell = ctx.createOscillator();
                const bellG = ctx.createGain();
                bell.type = 'sine';
                bell.frequency.setValueAtTime(rootF * 2.756, t0);
                bellG.gain.setValueAtTime(0.065, t0);
                bellG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
                bell.connect(bellG);
                bellG.connect(ctx.destination);
                bell.start(t0);
                bell.stop(t0 + 0.175);

                const oct = ctx.createOscillator();
                const octG = ctx.createGain();
                const tOct = t0 + 0.048;
                oct.type = 'sine';
                oct.frequency.setValueAtTime(rootF * 2.0, tOct);
                octG.gain.setValueAtTime(counter || tier >= 8 ? 0.15 : 0.11, tOct);
                octG.gain.exponentialRampToValueAtTime(0.001, tOct + 0.34);
                oct.connect(octG);
                octG.connect(ctx.destination);
                oct.start(tOct);
                oct.stop(tOct + 0.36);
            }

            // Combo 8+ or Counter: radiant top sparkle shimmer note!
            if (tier >= 8 || counter) {
                const top = ctx.createOscillator();
                const topG = ctx.createGain();
                const tTop = t0 + 0.072;
                top.type = 'sine';
                top.frequency.setValueAtTime(rootF * 3.0, tTop);
                topG.gain.setValueAtTime(0.085, tTop);
                topG.gain.exponentialRampToValueAtTime(0.001, tTop + 0.32);
                top.connect(topG);
                topG.connect(ctx.destination);
                top.start(tTop);
                top.stop(tTop + 0.34);
            }
        }

        // Layer 4: Staggered Electric Zapper Chain-Crackles (exact 35ms per chained victim!)
        const hops = Math.min(6, Math.max(0, chainCount));
        for (let i = 0; i < hops; i++) {
            const tHop = now + 0.035 * (i + 1);
            const hopPitch = 1780 * Math.pow(1.13, i) * jitter;
            const zOsc = ctx.createOscillator();
            const zg = ctx.createGain();
            zOsc.type = 'sawtooth';
            zOsc.frequency.setValueAtTime(hopPitch, tHop);
            zOsc.frequency.exponentialRampToValueAtTime(hopPitch * 1.65, tHop + 0.058);
            zg.gain.setValueAtTime(0.145, tHop);
            zg.gain.exponentialRampToValueAtTime(0.001, tHop + 0.068);
            zOsc.connect(zg);
            zg.connect(ctx.destination);
            zOsc.start(tHop);
            zOsc.stop(tHop + 0.075);

            if (this._slapBufShort) {
                const cSrc = ctx.createBufferSource();
                cSrc.buffer = this._slapBufShort;
                cSrc.playbackRate.value = 1.45 + i * 0.12;
                const cBp = ctx.createBiquadFilter();
                cBp.type = 'bandpass';
                cBp.Q.value = 2.6;
                cBp.frequency.value = Math.min(6200, 3400 + i * 420);
                const cg = ctx.createGain();
                cg.gain.setValueAtTime(0.22, tHop);
                cg.gain.exponentialRampToValueAtTime(0.001, tHop + 0.038);
                cSrc.connect(cBp);
                cBp.connect(cg);
                cg.connect(ctx.destination);
                cSrc.start(tHop);
            }
        }
    }

    /** Crisp rising comic warning chirp when a diving mosquito enters the golden Counter-Slap window! */
    public playCounterGlintChirp(dx = 0): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        const out: AudioNode =
            typeof ctx.createStereoPanner === 'function'
                ? (() => {
                      const p = ctx.createStereoPanner();
                      p.pan.value = Math.max(-0.92, Math.min(0.92, dx / 520));
                      p.connect(ctx.destination);
                      return p;
                  })()
                : ctx.destination;

        // Sharp rising glint ping (shing!)
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1380, now);
        osc.frequency.exponentialRampToValueAtTime(2640, now + 0.095);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.115, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.14);

        // Secondary razor sparkle harmonic
        const hi = ctx.createOscillator();
        const hg = ctx.createGain();
        hi.type = 'triangle';
        hi.frequency.setValueAtTime(2760, now + 0.018);
        hi.frequency.exponentialRampToValueAtTime(3620, now + 0.09);
        hg.gain.setValueAtTime(0.06, now + 0.018);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        hi.connect(hg);
        hg.connect(out);
        hi.start(now + 0.018);
        hi.stop(now + 0.12);
    }

    /** Tactile physical bedroom wall-switch mechanical click-clack for Lamp [L] and Fan [F]! */
    public playWallSwitch(on: boolean): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // Impulse 1: Plastic rocker release "click"
        const c1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        c1.type = 'triangle';
        c1.frequency.setValueAtTime(on ? 1280 : 1020, now);
        c1.frequency.exponentialRampToValueAtTime(480, now + 0.015);
        g1.gain.setValueAtTime(0.14, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
        c1.connect(g1);
        g1.connect(ctx.destination);
        c1.start(now);
        c1.stop(now + 0.022);

        if (this._slapBufShort) {
            const n1 = ctx.createBufferSource();
            n1.buffer = this._slapBufShort;
            n1.playbackRate.value = 1.9;
            const hp = ctx.createBiquadFilter();
            hp.type = 'bandpass';
            hp.Q.value = 1.8;
            hp.frequency.value = 3200;
            const ng1 = ctx.createGain();
            ng1.gain.setValueAtTime(0.16, now);
            ng1.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
            n1.connect(hp);
            hp.connect(ng1);
            ng1.connect(ctx.destination);
            n1.start(now);
        }

        // Impulse 2: Spring-latch snap "CLACK" (+24ms later)
        const t2 = now + 0.024;
        const c2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        c2.type = 'square';
        c2.frequency.setValueAtTime(on ? 1860 : 1360, t2);
        c2.frequency.exponentialRampToValueAtTime(on ? 840 : 580, t2 + 0.022);
        const bp2 = ctx.createBiquadFilter();
        bp2.type = 'bandpass';
        bp2.frequency.value = on ? 2200 : 1550;
        bp2.Q.value = 1.6;
        g2.gain.setValueAtTime(0.16, t2);
        g2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.028);
        c2.connect(bp2);
        bp2.connect(g2);
        g2.connect(ctx.destination);
        c2.start(t2);
        c2.stop(t2 + 0.032);

        if (this._slapBufShort) {
            const n2 = ctx.createBufferSource();
            n2.buffer = this._slapBufShort;
            n2.playbackRate.value = on ? 1.55 : 1.25;
            const bpN = ctx.createBiquadFilter();
            bpN.type = 'bandpass';
            bpN.frequency.value = on ? 2600 : 1850;
            const ng2 = ctx.createGain();
            ng2.gain.setValueAtTime(0.22, t2);
            ng2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.02);
            n2.connect(bpN);
            bpN.connect(ng2);
            ng2.connect(ctx.destination);
            n2.start(t2);
        }
    }

    /** Slapstick cartoon spring "OUCH!" boing + spiky prick sting for bare-hand cactus slap! */
    public playCactusBoing(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // Sharp spiky needle prick at frame 0
        const prick = ctx.createOscillator();
        const pg = ctx.createGain();
        prick.type = 'sawtooth';
        prick.frequency.setValueAtTime(2950, now);
        prick.frequency.exponentialRampToValueAtTime(1180, now + 0.04);
        pg.gain.setValueAtTime(0.13, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
        prick.connect(pg);
        pg.connect(ctx.destination);
        prick.start(now);
        prick.stop(now + 0.055);

        // Classic comic spring BOING wobble (165 -> 520 -> 235 -> 440 -> 305 Hz)
        const boing = ctx.createOscillator();
        const bg = ctx.createGain();
        boing.type = 'triangle';
        boing.frequency.setValueAtTime(165, now + 0.015);
        boing.frequency.exponentialRampToValueAtTime(520, now + 0.09);
        boing.frequency.exponentialRampToValueAtTime(235, now + 0.165);
        boing.frequency.exponentialRampToValueAtTime(440, now + 0.24);
        boing.frequency.exponentialRampToValueAtTime(305, now + 0.34);
        bg.gain.setValueAtTime(0.24, now + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        boing.connect(bg);
        bg.connect(ctx.destination);
        boing.start(now + 0.015);
        boing.stop(now + 0.4);
    }

    /** Crisp muffled stealth "thwip" + hushed chime for 0-noise bare-hand perch kills! */
    public playSilentThwip(combo = 1): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const jitter = 0.95 + Math.random() * 0.1;

        if (this._buzzGain) {
            this._buzzDuckUntil = now + 0.22;
            this._buzzGain.gain.cancelScheduledValues(now);
            this._buzzGain.gain.setTargetAtTime(0.002, now, 0.012);
            if (this._queenBuzzGain) {
                this._queenBuzzGain.gain.cancelScheduledValues(now);
                this._queenBuzzGain.gain.setTargetAtTime(0.001, now, 0.012);
            }
        }

        // Muffled palm-cup air puff
        if (this._slapBufShort) {
            const src = ctx.createBufferSource();
            src.buffer = this._slapBufShort;
            src.playbackRate.value = 1.25 * jitter;
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(920, now);
            lp.frequency.exponentialRampToValueAtTime(320, now + 0.055);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.24, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
            src.connect(lp);
            lp.connect(ng);
            ng.connect(ctx.destination);
            src.start(now);
        }

        // Tactile soft "thwip" body
        const thw = ctx.createOscillator();
        const tg = ctx.createGain();
        thw.type = 'sine';
        thw.frequency.setValueAtTime(340 * jitter, now);
        thw.frequency.exponentialRampToValueAtTime(145, now + 0.05);
        tg.gain.setValueAtTime(0.18, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
        thw.connect(tg);
        tg.connect(ctx.destination);
        thw.start(now);
        thw.stop(now + 0.065);

        // Whisper-clean emerald stealth harmonic
        const semis = [0, 2, 4, 7, 9, 12, 14, 16];
        const semi = semis[Math.min(semis.length - 1, Math.max(0, combo - 1))];
        const chimeF = 659.25 * Math.pow(2, semi / 12);
        const ch = ctx.createOscillator();
        const cg = ctx.createGain();
        ch.type = 'sine';
        ch.frequency.setValueAtTime(chimeF, now + 0.025);
        ch.frequency.exponentialRampToValueAtTime(chimeF * 1.25, now + 0.17);
        cg.gain.setValueAtTime(0.14, now + 0.025);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        ch.connect(cg);
        cg.connect(ctx.destination);
        ch.start(now + 0.025);
        ch.stop(now + 0.2);
    }

    /** Rising stereo dive-whine telegraph when a mosquito dives close to the player! */
    public playDiveWhine(dx = 0, isQueen = false): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'sawtooth';
        const startF = isQueen ? 440 : 620;
        const endF = isQueen ? 980 : 1380;
        osc.frequency.setValueAtTime(startF, now);
        osc.frequency.exponentialRampToValueAtTime(endF, now + 0.26);

        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(startF * 1.4, now);
        bp.frequency.exponentialRampToValueAtTime(endF * 1.25, now + 0.26);
        bp.Q.value = 3.2;

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(isQueen ? 0.13 : 0.095, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

        osc.connect(bp);
        bp.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
            const pan = ctx.createStereoPanner();
            pan.pan.value = Math.max(-0.95, Math.min(0.95, dx / 520));
            g.connect(pan);
            pan.connect(ctx.destination);
        } else {
            g.connect(ctx.destination);
        }
        osc.start(now);
        osc.stop(now + 0.3);
    }

    /** Muffled double wall-bang thump from an annoyed neighbor on 100% noise scatter! */
    public playNeighborThump(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const delays = [0.06, 0.23];
        for (let k = 0; k < delays.length; k++) {
            const t = now + delays[k];
            const osc = ctx.createOscillator();
            const og = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(k === 0 ? 112 : 98, t);
            osc.frequency.exponentialRampToValueAtTime(36, t + 0.13);
            og.gain.setValueAtTime(k === 0 ? 0.42 : 0.48, t);
            og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            osc.connect(og);
            og.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.16);

            if (this._slapBufBook) {
                const src = ctx.createBufferSource();
                src.buffer = this._slapBufBook;
                src.playbackRate.value = 0.65;
                const lp = ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.value = 260;
                const ng = ctx.createGain();
                ng.gain.setValueAtTime(0.32, t);
                ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
                src.connect(lp);
                lp.connect(ng);
                ng.connect(ctx.destination);
                src.start(t);
            }
        }
    }

    public playFanToggle(on: boolean): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(on ? 180 : 320, now);
        osc.frequency.exponentialRampToValueAtTime(on ? 380 : 140, now + 0.18);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    /** Rich layered mosquito bite SFX: sharp needle prick + descending nasal whine + skin itch throb! */
    public playBite(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // Layer 1: Sharp piercing needle prick transient
        const sting = ctx.createOscillator();
        const sg = ctx.createGain();
        sting.type = 'sawtooth';
        sting.frequency.setValueAtTime(2480, now);
        sting.frequency.exponentialRampToValueAtTime(1180, now + 0.048);
        sg.gain.setValueAtTime(0.14, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        sting.connect(sg);
        sg.connect(ctx.destination);
        sting.start(now);
        sting.stop(now + 0.062);

        // Layer 2: Bandpass-shaped descending nasal buzz-gliss
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(680, now + 0.01);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.2);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1240, now + 0.01);
        bp.frequency.exponentialRampToValueAtTime(420, now + 0.2);
        bp.Q.value = 2.4;
        g.gain.setValueAtTime(0.22, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        osc.start(now + 0.01);
        osc.stop(now + 0.23);

        // Layer 3: Low tactile skin-itch throb pulse
        const throb = ctx.createOscillator();
        const tg = ctx.createGain();
        throb.type = 'sine';
        throb.frequency.setValueAtTime(142, now + 0.015);
        throb.frequency.exponentialRampToValueAtTime(56, now + 0.17);
        tg.gain.setValueAtTime(0.24, now + 0.015);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.185);
        throb.connect(tg);
        tg.connect(ctx.destination);
        throb.start(now + 0.015);
        throb.stop(now + 0.195);
    }

    /** Rising golden synth fanfare when Clap Fever ("血脉觉醒") activates! */
    public playFeverFanfare(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const t = now + i * 0.052;
            const f = notes[i];
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i >= 3 ? 'triangle' : 'sawtooth';
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(2400 + i * 500, t);
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.015, t + 0.14);
            const dur = i === notes.length - 1 ? 0.34 : 0.16;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.18 : 0.13, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            osc.connect(lp);
            lp.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        }
        // Warm sub swell underneath the golden burst
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(130.81, now);
        sub.frequency.exponentialRampToValueAtTime(261.63, now + 0.24);
        sg.gain.setValueAtTime(0.16, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        sub.connect(sg);
        sg.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.38);
    }

    /** Aromatic shockwave boom + shimmering stun chime when Coil Nova detonates! */
    public playCoilNova(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // 1. Deep radial smoke-burst sub boom
        const boom = ctx.createOscillator();
        const bg = ctx.createGain();
        boom.type = 'triangle';
        boom.frequency.setValueAtTime(148, now);
        boom.frequency.exponentialRampToValueAtTime(40, now + 0.32);
        bg.gain.setValueAtTime(0.32, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        boom.connect(bg);
        bg.connect(ctx.destination);
        boom.start(now);
        boom.stop(now + 0.36);

        // 2. Sweeping herbal incense whoosh wave
        if (this._slapBufBook) {
            const whoosh = ctx.createBufferSource();
            whoosh.buffer = this._slapBufBook;
            whoosh.playbackRate.value = 0.55;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 1.4;
            bp.frequency.setValueAtTime(420, now);
            bp.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
            bp.frequency.exponentialRampToValueAtTime(340, now + 0.36);
            const wg = ctx.createGain();
            wg.gain.setValueAtTime(0.3, now);
            wg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
            whoosh.connect(bp);
            bp.connect(wg);
            wg.connect(ctx.destination);
            whoosh.start(now);
        }

        // 3. Emerald stun-chime triad
        const chord = [587.33, 739.99, 1174.66];
        for (let i = 0; i < chord.length; i++) {
            const t = now + 0.03 + i * 0.032;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(chord[i], t);
            g.gain.setValueAtTime(0.12, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
        }
    }

    /** Heroic Last-Stand Guts clutch survival SFX: visceral bite sting + heart-stop thump + radiant grit chord! */
    public playGutsSave(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // 1. Deep heart-stop clutch sub thump
        const thump = ctx.createOscillator();
        const tg = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(104, now);
        thump.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        tg.gain.setValueAtTime(0.38, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        thump.connect(tg);
        tg.connect(ctx.destination);
        thump.start(now);
        thump.stop(now + 0.3);

        // 2. Crisp grit-deflect metallic ring + adrenaline resolve chord
        const ring = ctx.createOscillator();
        const rg = ctx.createGain();
        ring.type = 'triangle';
        ring.frequency.setValueAtTime(880, now + 0.02);
        ring.frequency.exponentialRampToValueAtTime(1318.51, now + 0.16);
        rg.gain.setValueAtTime(0.2, now + 0.02);
        rg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        ring.connect(rg);
        rg.connect(ctx.destination);
        ring.start(now + 0.02);
        ring.stop(now + 0.4);

        const hi = ctx.createOscillator();
        const hg = ctx.createGain();
        hi.type = 'sine';
        hi.frequency.setValueAtTime(1760, now + 0.055);
        hg.gain.setValueAtTime(0.13, now + 0.055);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        hi.connect(hg);
        hg.connect(ctx.destination);
        hi.start(now + 0.055);
        hi.stop(now + 0.44);
    }

    /** Heavy resonant wall-thud + brief dizzy shimmer when a slam shocks nearby wall-campers without direct hits! */
    public playWallThud(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        const thud = ctx.createOscillator();
        const tg = ctx.createGain();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(138, now);
        thud.frequency.exponentialRampToValueAtTime(42, now + 0.15);
        tg.gain.setValueAtTime(0.36, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        thud.connect(tg);
        tg.connect(ctx.destination);
        thud.start(now);
        thud.stop(now + 0.18);

        if (this._slapBufBook) {
            const src = ctx.createBufferSource();
            src.buffer = this._slapBufBook;
            src.playbackRate.value = 0.72;
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 420;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.34, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            src.connect(lp);
            lp.connect(ng);
            ng.connect(ctx.destination);
            src.start(now);
        }

        // Playful dizzy-stars warble confirming campers were stunned!
        const dizzy = ctx.createOscillator();
        const dg = ctx.createGain();
        dizzy.type = 'sine';
        dizzy.frequency.setValueAtTime(660, now + 0.035);
        dizzy.frequency.exponentialRampToValueAtTime(920, now + 0.095);
        dizzy.frequency.exponentialRampToValueAtTime(740, now + 0.175);
        dg.gain.setValueAtTime(0.11, now + 0.035);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        dizzy.connect(dg);
        dg.connect(ctx.destination);
        dizzy.start(now + 0.035);
        dizzy.stop(now + 0.2);
    }

    /** Tactile match-strike friction + warm ignition puff + ember sizzle for lighting Mosquito Coil! */
    public playCoilLight(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const playedFoley = this._bank.play(ctx, ctx.destination, 'mosq_coil', 0.62, 1.0, 0.03);
        const synthScale = playedFoley ? 0.34 : 1.0;

        // 1. Gritty match-strike friction scratch (0..55ms)
        if (this._slapBufShort) {
            const strike = ctx.createBufferSource();
            strike.buffer = this._slapBufShort;
            strike.playbackRate.value = 1.4;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 2.0;
            bp.frequency.setValueAtTime(1850, now);
            bp.frequency.exponentialRampToValueAtTime(4200, now + 0.055);
            const g1 = ctx.createGain();
            g1.gain.setValueAtTime(0.28 * synthScale, now);
            g1.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
            strike.connect(bp);
            bp.connect(g1);
            g1.connect(ctx.destination);
            strike.start(now);
        }

        // 2. Soft ignition flame "fwoosh" + ember sizzle crackle (+55ms)
        if (this._slapBufBook) {
            const tIgn = now + 0.052;
            const puff = ctx.createBufferSource();
            puff.buffer = this._slapBufBook;
            puff.playbackRate.value = 0.85;
            const lp = ctx.createBiquadFilter();
            lp.type = 'bandpass';
            lp.Q.value = 0.9;
            lp.frequency.setValueAtTime(520, tIgn);
            lp.frequency.exponentialRampToValueAtTime(220, tIgn + 0.11);
            const g2 = ctx.createGain();
            g2.gain.setValueAtTime(0.24 * synthScale, tIgn);
            g2.gain.exponentialRampToValueAtTime(0.001, tIgn + 0.13);
            puff.connect(lp);
            lp.connect(g2);
            g2.connect(ctx.destination);
            puff.start(tIgn);

            const tSiz = now + 0.085;
            const siz = ctx.createBufferSource();
            siz.buffer = this._slapBufBook;
            siz.playbackRate.value = 1.7;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 4600;
            const g3 = ctx.createGain();
            g3.gain.setValueAtTime(0.16 * synthScale, tSiz);
            g3.gain.exponentialRampToValueAtTime(0.001, tSiz + 0.2);
            siz.connect(hp);
            hp.connect(g3);
            g3.connect(ctx.destination);
            siz.start(tSiz);
        }

        // 3. Cozy warm harmonic confirmation
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now + 0.06);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.24);
        g.gain.setValueAtTime(0.11 * synthScale, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + 0.06);
        osc.stop(now + 0.28);
    }

    /** Breath-muffle air whoosh when entering or leaving Focus Bullet-Time! */
    public playFocusWhoosh(entering: boolean): void {
        if (this.muted || !this._ctx || !this._slapBufBook) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this._slapBufBook;
        src.playbackRate.value = entering ? 0.65 : 0.92;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.5;
        bp.frequency.setValueAtTime(entering ? 1350 : 360, now);
        bp.frequency.exponentialRampToValueAtTime(entering ? 300 : 1220, now + 0.14);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(entering ? 0.16 : 0.11, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now);
    }

    /** Subtle warm low-frequency heartbeat lub-dub pulse while holding Focus! */
    public playFocusHeartbeat(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const beats: Array<[number, number, number]> = [
            [0, 62, 0.13],
            [0.165, 52, 0.09],
        ];
        for (const [delay, freq, vol] of beats) {
            const t = now + delay;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            osc.frequency.exponentialRampToValueAtTime(34, t + 0.11);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.14);
        }
    }

    /** Dramatic descending distorted boss buzz-shriek when Blood Queen triggers Phase 2 Blood Frenzy! */
    public playQueenFrenzyShriek(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        const shriek = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const sg = ctx.createGain();
        shriek.type = 'sawtooth';
        shriek.frequency.setValueAtTime(1180, now);
        shriek.frequency.exponentialRampToValueAtTime(310, now + 0.42);
        bp.type = 'bandpass';
        bp.Q.value = 3.0;
        bp.frequency.setValueAtTime(1600, now);
        bp.frequency.exponentialRampToValueAtTime(480, now + 0.42);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.24, now + 0.03);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        shriek.connect(bp);
        bp.connect(sg);
        sg.connect(ctx.destination);
        shriek.start(now);
        shriek.stop(now + 0.46);

        // Menacing low crimson drop punch beneath the shriek
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(165, now);
        sub.frequency.exponentialRampToValueAtTime(46, now + 0.34);
        subG.gain.setValueAtTime(0.26, now);
        subG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        sub.connect(subG);
        subG.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.38);
    }

    /** Stereo-panned rapid spawn chirp when Blood Queen summons mini-gnats! */
    public playQueenSummonChirp(dx = 0): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const out: AudioNode =
            typeof ctx.createStereoPanner === 'function'
                ? (() => {
                      const p = ctx.createStereoPanner();
                      p.pan.value = Math.max(-0.92, Math.min(0.92, dx / 520));
                      p.connect(ctx.destination);
                      return p;
                  })()
                : ctx.destination;

        for (let i = 0; i < 2; i++) {
            const t = now + i * 0.07;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(760 + i * 180, t);
            osc.frequency.exponentialRampToValueAtTime(1420 + i * 220, t + 0.065);
            g.gain.setValueAtTime(0.085, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.09);
        }
    }

    /** Rising multi-bug buzz swell when Endless Reinforcements enter the room! */
    public playReinforcementSwarm(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const voices: Array<[number, number, number]> = [
            [0.0, 440, 780],
            [0.06, 515, 910],
            [0.12, 590, 1060],
        ];
        for (const [delay, f0, f1] of voices) {
            const t = now + delay;
            const osc = ctx.createOscillator();
            const bp = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f0, t);
            osc.frequency.exponentialRampToValueAtTime(f1, t + 0.36);
            bp.type = 'bandpass';
            bp.Q.value = 2.6;
            bp.frequency.setValueAtTime(f0 * 1.4, t);
            bp.frequency.exponentialRampToValueAtTime(f1 * 1.35, t + 0.36);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.095, t + 0.14);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
            osc.connect(bp);
            bp.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.42);
        }
    }

    /** Playful vibraphone dawn victory jingle (ComfyUI 'mosq_win' + warm vibraphone synth fallback!). */
    public playVictory(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        if (this._bank.play(ctx, ctx.destination, 'mosq_win', 0.66, 1.0, 0.015)) {
            return;
        }
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        for (let i = 0; i < notes.length; i++) {
            const t = now + i * 0.085;
            const f = notes[i];
            const osc = ctx.createOscillator();
            const overtone = ctx.createOscillator();
            const g = ctx.createGain();
            const og = ctx.createGain();
            osc.type = 'sine';
            overtone.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            overtone.frequency.setValueAtTime(f * 4.0, t);
            const dur = i === notes.length - 1 ? 0.72 : 0.36;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.19 : 0.14, t + 0.014);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            og.gain.setValueAtTime(0.045, t);
            og.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
            osc.connect(g);
            overtone.connect(og);
            g.connect(ctx.destination);
            og.connect(ctx.destination);
            osc.start(t);
            overtone.start(t);
            osc.stop(t + dur + 0.02);
            overtone.stop(t + 0.09);
        }
    }

    /** Distant rolling bedroom thunder rumble synced to Thunderstorm double-flash lightning! */
    public playThunder(intensity = 1.0): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const power = Math.max(0.45, Math.min(1.25, intensity));

        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(72 * (0.92 + Math.random() * 0.16), now);
        sub.frequency.exponentialRampToValueAtTime(30, now + 0.88);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.22 * power, now + 0.09);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
        sub.connect(sg);
        sg.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 1.02);

        const buf = this._bakeNoiseBuffer(ctx, 1.35, 0.85);
        const bursts: Array<[number, number, number]> = [
            [0.0, 260, 0.28 * power],
            [0.24, 185, 0.20 * power],
        ];
        for (const [delay, cutoff, vol] of bursts) {
            const t = now + delay;
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = 0.62 + Math.random() * 0.14;
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(cutoff, t);
            lp.frequency.exponentialRampToValueAtTime(82, t + 1.12);
            lp.Q.value = 1.1;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.001, t);
            ng.gain.linearRampToValueAtTime(vol, t + 0.11);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
            src.connect(lp);
            lp.connect(ng);
            ng.connect(ctx.destination);
            src.start(t);
        }
    }

    /** Visceral Charged Thunder-Clap / Overcharge Zapper / Seismic Book Slam: 90Hz sub punch + crisp thunder crack! */
    public playChargedThunder(weapon: SlapWeaponId): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // 1. Deep 90Hz sub punch dropping smoothly to 32Hz
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = weapon === 'book' ? 'triangle' : 'sine';
        sub.frequency.setValueAtTime(weapon === 'book' ? 96 : 90, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + 0.24);
        sg.gain.setValueAtTime(0.46, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        sub.connect(sg);
        sg.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.29);

        // 2. Crisp high-energy sonic thunder crack burst
        const crackBuf = this._slapBufBook ?? this._bakeNoiseBuffer(ctx, 0.16, 1.9);
        const src = ctx.createBufferSource();
        src.buffer = crackBuf;
        src.playbackRate.value = weapon === 'zapper' ? 1.55 : weapon === 'book' ? 0.88 : 1.18;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = weapon === 'zapper' ? 2.4 : 1.15;
        bp.frequency.setValueAtTime(weapon === 'zapper' ? 3600 : weapon === 'book' ? 1250 : 2350, now);
        bp.frequency.exponentialRampToValueAtTime(620, now + 0.16);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.48, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        src.connect(bp);
        bp.connect(cg);
        cg.connect(ctx.destination);
        src.start(now);

        // 3. Bright golden/electric thunder-flare harmonic chord
        const chord = weapon === 'zapper' ? [880, 1318.5, 1760] : [523.25, 783.99, 1046.5];
        for (let i = 0; i < chord.length; i++) {
            const t = now + 0.012 + i * 0.016;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = weapon === 'zapper' ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(chord[i], t);
            osc.frequency.exponentialRampToValueAtTime(chord[i] * 1.06, t + 0.16);
            g.gain.setValueAtTime(0.11, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.24);
        }
    }

    /** Slapstick ceramic mug clink / bookshelf thud / porcelain vase shatter cascade! */
    public playGlassClatter(shattered = false): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const freqs = shattered
            ? [2980, 3640, 2240, 4120, 2610, 3320]
            : [1680, 2260, 1420];
        for (let i = 0; i < freqs.length; i++) {
            const t = now + i * (shattered ? 0.028 : 0.036);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i % 2 === 0 ? 'triangle' : 'sine';
            const f = freqs[i] * (0.94 + Math.random() * 0.12);
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 0.86, t + (shattered ? 0.13 : 0.09));
            g.gain.setValueAtTime(shattered ? 0.15 : 0.12, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + (shattered ? 0.16 : 0.1));
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + (shattered ? 0.18 : 0.12));
        }
        if (shattered && this._slapBufShort) {
            const src = ctx.createBufferSource();
            src.buffer = this._slapBufShort;
            src.playbackRate.value = 1.85;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 3400;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.34, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
            src.connect(hp);
            hp.connect(ng);
            ng.connect(ctx.destination);
            src.start(now);
        }
    }

    /** Juicy blood-bloated pinata pop + crisp emerald relief chime! */
    public playBloatedPop(): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;

        // Rising wet bubble snap ("BLOOP-POP!")
        const pop = ctx.createOscillator();
        const pg = ctx.createGain();
        pop.type = 'sine';
        pop.frequency.setValueAtTime(220, now);
        pop.frequency.exponentialRampToValueAtTime(720, now + 0.045);
        pop.frequency.exponentialRampToValueAtTime(92, now + 0.11);
        pg.gain.setValueAtTime(0.32, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        pop.connect(pg);
        pg.connect(ctx.destination);
        pop.start(now);
        pop.stop(now + 0.14);

        if (this._slapBufShort) {
            const spl = ctx.createBufferSource();
            spl.buffer = this._slapBufShort;
            spl.playbackRate.value = 1.35;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 1.6;
            bp.frequency.setValueAtTime(1600, now + 0.02);
            bp.frequency.exponentialRampToValueAtTime(620, now + 0.09);
            const sg = ctx.createGain();
            sg.gain.setValueAtTime(0.28, now + 0.02);
            sg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
            spl.connect(bp);
            bp.connect(sg);
            sg.connect(ctx.destination);
            spl.start(now + 0.02);
        }

        // Crisp healing relief chime
        const notes = [659.25, 987.77];
        for (let i = 0; i < notes.length; i++) {
            const t = now + 0.045 + i * 0.042;
            const ch = ctx.createOscillator();
            const cg = ctx.createGain();
            ch.type = 'sine';
            ch.frequency.setValueAtTime(notes[i], t);
            cg.gain.setValueAtTime(0.13, t);
            cg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
            ch.connect(cg);
            cg.connect(ctx.destination);
            ch.start(t);
            ch.stop(t + 0.22);
        }
    }

    /** Crisp rhythmic hi-hat percussion pulse driving Clap Fever frenzy tempo! */
    public playFeverHiHat(accent = false): void {
        if (this.muted || !this._ctx || !this._slapBufShort) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this._slapBufShort;
        src.playbackRate.value = accent ? 2.4 : 2.9;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = accent ? 6800 : 8400;
        const g = ctx.createGain();
        g.gain.setValueAtTime(accent ? 0.085 : 0.048, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (accent ? 0.048 : 0.028));
        src.connect(hp);
        hp.connect(g);
        g.connect(ctx.destination);
        src.start(now);
    }

    public dispose(): void {
        this._bank.stopLoop(this._ctx, 0);
        this._appliedBgmState = null;
        try {
            if (this._ctx) this._ctx.onstatechange = null;
            this._buzzOsc?.stop();
            this._queenBuzzOsc?.stop();
            this._fanOsc?.stop();
            this._fanNoise?.stop();
            this._fanLfo?.stop();
            this._ctx?.close();
        } catch {
            // ignore
        }
        this._ctx = null;
        this._buzzOsc = null;
        this._buzzGain = null;
        this._buzzPan = null;
        this._buzzFilter = null;
        this._queenBuzzOsc = null;
        this._queenBuzzFilter = null;
        this._queenBuzzGain = null;
        this._fanOsc = null;
        this._fanNoise = null;
        this._fanGain = null;
        this._fanLfo = null;
        this._slapBufShort = null;
        this._slapBufBook = null;
        this._buzzDuckUntil = 0;
    }
}
