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
export const MOSQ_HITSTOP_COUNTER_SEC = 0.115;
export const MOSQ_SLAP_BUFFER_SEC = 0.125;
export const FOCUS_TIME_SCALE = 0.28;
export const FOCUS_DRAIN_PER_SEC = 38;
export const FOCUS_REGEN_PER_SEC = 18;
export const COMBO_WINDOW_SEC = 4.6;

// Study windowsill cactus position in world coords (comedy hazard!)
export const CACTUS_WORLD_X = 695;
export const CACTUS_WORLD_Y = 595;
export const CACTUS_RADIUS = 56;

// Warm lamp lure anchor positions aligned to actual painted fixtures in both rooms
export const STUDY_LAMP_X = 124;
export const STUDY_LAMP_Y = 568;
export const DINING_LAMP_X = 1545;
export const DINING_LAMP_Y = 230;
export const FEVER_DURATION_SEC = 6.0;
export const ZAPPER_CHAIN_RADIUS = 235;
export const ZAPPER_CHAIN_MAX = 2;

export type SlapWeaponId = 'hands' | 'book' | 'zapper';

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
        damage: 2,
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
    | 'iron_skin';

export type MosqPerkIcon = 'bolt' | 'hand' | 'book' | 'coil' | 'eye' | 'flame' | 'fan' | 'drop';

export interface MosqPerkSpec {
    id: MosqPerkId;
    name: string;
    shortStat: string;
    color: string;
    maxStacks: number;
    icon: MosqPerkIcon;
}

export const MOSQ_PERKS: readonly MosqPerkSpec[] = [
    { id: 'chain_surge', name: '高压跳弧', shortStat: '电拍连锁 +2 · 范围 +70', color: '#38BDF8', maxStacks: 3, icon: 'bolt' },
    { id: 'silent_palm', name: '无声如来掌', shortStat: '徒手 +22% · 暗杀止痒 -5%', color: '#FDE047', maxStacks: 3, icon: 'hand' },
    { id: 'heavy_tome', name: '震天辞海', shortStat: '厚书震波 +35% · 噪音 -40%', color: '#F59E0B', maxStacks: 3, icon: 'book' },
    { id: 'coil_nova', name: '蚊香新星', shortStat: '蚊香 +1 · 燃尽全屋眩晕', color: '#4ADE80', maxStacks: 3, icon: 'coil' },
    { id: 'zen_focus', name: '屏息入定', shortStat: '专注回复 +65% · 反杀 -6%痒', color: '#67E8F9', maxStacks: 3, icon: 'eye' },
    { id: 'fever_spark', name: '血脉沸腾', shortStat: '2连进狂热 · 狂热 +3秒', color: '#FB923C', maxStacks: 3, icon: 'flame' },
    { id: 'gale_master', name: '静音飓风', shortStat: '吊扇 0 噪音 · 俯冲减速 55%', color: '#818CF8', maxStacks: 2, icon: 'fan' },
    { id: 'iron_skin', name: '花露水护体', shortStat: '立刻 -25%痒 · 叮咬减伤 22%', color: '#F472B6', maxStacks: 3, icon: 'drop' },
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
    headline: string;
    subline: string;
    counterKill: boolean;
    silentKill: boolean;
    feverTriggered: boolean;
    prickedCactus: boolean;
    shockedCampers: number;
    chainArcs: Array<{ x1: number; y1: number; x2: number; y2: number }>;
    comboAfter: number;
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
    public totalKills = 0;
    public noteText = 'Listen for the buzz... Shh.';
    public mosquitoes: MosquitoEntity[] = [];
    public highestUnlockedNight = 0;
    public nightGrades: string[] = NIGHT_SPECS.map(() => '-');
    public muted = false;
    public endlessMode = false;
    public endlessNight = 6;
    public bestEndlessNight = 0;
    public activeMutator: NightMutatorId = 'none';
    public activeMutators: NightMutatorId[] = [];
    public endlessThreat: EndlessThreatProfile | null = null;
    public reinforcementsPending = 0;
    public perkStacks: Partial<Record<MosqPerkId, number>> = {};
    public pendingPerkDraft: MosqPerkSpec[] | null = null;
    public customSpec: NightSpec | null = null;
    private _nextId = 1;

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
        const pool = (eligible.length >= 3 ? eligible : MOSQ_PERKS).slice();
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = pool[i];
            pool[i] = pool[j];
            pool[j] = tmp;
        }
        const picks = pool.slice(0, 3);
        this.pendingPerkDraft = picks;
        return picks;
    }

    public applyPerk(id: MosqPerkId): boolean {
        const found = MOSQ_PERKS.find((p) => p.id === id);
        if (!found) return false;
        const cur = this.perkStacks[id] ?? 0;
        this.perkStacks[id] = Math.min(found.maxStacks, cur + 1);
        this.pendingPerkDraft = null;
        if (id === 'iron_skin') {
            this.bitePercent = Math.max(0, this.bitePercent - 25);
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
                    })
                );
            }
        } catch {
            // ignore storage quota errors
        }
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
        if (resetPerks) this.perkStacks = {};
        this.nightIndex = Math.max(0, Math.min(NIGHT_SPECS.length - 1, index));
        const sp = this.spec;
        this._initNightEntities(sp, this.nightIndex === 0 ? 15 : 10, rng);
    }

    public startEndlessNight(nightNum: number, resetRun = false, rng: () => number = Math.random): void {
        this.endlessMode = true;
        this.endlessNight = Math.max(6, Math.floor(nightNum));
        this.pendingPerkDraft = null;
        if (resetRun) this.perkStacks = {};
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
        this.bitePercent = initialBite;
        this.noisePercent = 0;
        this.noisePenaltyTimer = 0;
        this.focusEnergy = 100;
        this.focusing = false;
        this.handStunTimer = 0;
        this.comboCount = 0;
        this.comboTimer = 0;
        this.maxComboThisNight = 0;
        this.counterKillsThisNight = 0;
        this.coilsLeft = sp.coilsGranted + this.getPerkStacks('coil_nova');
        this.coil = { active: false, x: 0, y: 0, life: 0, maxLife: 6.0, radius: 270 };
        this.fanOn = false;
        this.feverTimer = 0;
        this.gutsUsed = false;
        this.silentKillsThisNight = 0;
        this.elapsedRealSec = 0;
        this.bonusSleepMin = 0;
        this.killsThisNight = 0;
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

    /** Resolve a player slap at world coordinates (wx, wy) with Silent Kill, Zapper Chain, Fever & Counter-Slap! */
    public performSlap(wx: number, wy: number): SlapResolution {
        const w = SLAP_WEAPONS[this.weapon];
        const hits: MosquitoEntity[] = [];
        const kills: MosquitoEntity[] = [];
        const chainArcs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        let counterKill = false;
        let silentKill = false;
        let feverTriggered = false;
        let prickedCactus = false;
        let shockedCampers = 0;

        // Comedy prop check: slapping bare-handed onto the windowsill cactus pricks your hand!
        if (this.weapon === 'hands' && Math.hypot(wx - CACTUS_WORLD_X, wy - CACTUS_WORLD_Y) <= CACTUS_RADIUS) {
            prickedCactus = true;
            this.handStunTimer = 0.65;
            this.bitePercent = Math.min(99, this.bitePercent + 4);
            this.noteText = 'OUCH!! Dont bare-hand slap the cactus!';
            return {
                hits,
                kills,
                noiseAdded: 18,
                headline: 'OUCH! 仙人掌!',
                subline: '徒手拍仙人掌扎手啦！快换厚书！',
                counterKill: false,
                silentKill: false,
                feverTriggered: false,
                prickedCactus: true,
                shockedCampers: 0,
                chainArcs,
                comboAfter: this.comboCount,
            };
        }

        const feverBoost = this.feverTimer > 0 ? 1.25 : 1.0;
        const silentStacks = this.getPerkStacks('silent_palm');
        const tomeStacks = this.getPerkStacks('heavy_tome');
        const chainStacks = this.getPerkStacks('chain_surge');
        const zenStacks = this.getPerkStacks('zen_focus');
        const feverStacks = this.getPerkStacks('fever_spark');
        const weaponRadiusMult = this.weapon === 'hands' ? 1 + 0.22 * silentStacks : 1.0;

        for (const m of this.mosquitoes) {
            if (!m.alive) continue;
            const dist = Math.hypot(m.x - wx, m.y - wy);
            const sizeBonus = m.kind === 'queen' ? 28 : m.kind === 'armored' ? 12 : 0;
            const stateMult = m.state === 'perch' || m.state === 'dive' || m.state === 'stunned' ? 1.22 : 1.08;
            if (dist <= (w.radius * weaponRadiusMult * feverBoost + sizeBonus) * stateMult) {
                const wasDiving = m.state === 'dive' && m.diveProgress >= 0.32;
                const wasPerched = m.state === 'perch';
                const vulnCrit = m.kind === 'queen' && (m.state === 'perch' || m.state === 'stunned') && this.weapon !== 'hands';
                const dmg = vulnCrit ? w.damage + 1 : w.damage;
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
                } else {
                    m.state = 'dart';
                    m.stateTimer = 0.65;
                    m.vx = (m.x >= wx ? 1 : -1) * 310;
                    m.vy = -170;
                }
            }
        }

        // Electric Zapper High-Voltage Chain Lightning (amplified by chain_surge perk + thunderstorm mutator!)
        if (this.weapon === 'zapper' && hits.length > 0) {
            const anchor = hits[0];
            const isStorm = this.hasMutator('thunderstorm');
            const chainMax = ZAPPER_CHAIN_MAX + 2 * chainStacks + (isStorm ? 2 : 0);
            const chainRadius = ZAPPER_CHAIN_RADIUS + 70 * chainStacks + (isStorm ? 60 : 0);
            let chained = 0;
            for (const m of this.mosquitoes) {
                if (chained >= chainMax) break;
                if (!m.alive || hits.includes(m)) continue;
                const d = Math.hypot(m.x - anchor.x, m.y - anchor.y);
                if (d <= chainRadius) {
                    chained++;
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
                    } else {
                        m.state = 'stunned';
                        m.stateTimer = 1.45;
                        m.vx = 0;
                        m.vy = 0;
                        shockedCampers++;
                    }
                }
            }
        }

        // Book slam & Zapper shockwave knocks nearby wall-campers into dizzy stunned float!
        if (this.weapon === 'book' || this.weapon === 'zapper' || this.feverTimer > 0) {
            const shockMult = this.weapon === 'book' ? 2.15 + 0.35 * tomeStacks : 2.15;
            for (const m of this.mosquitoes) {
                if (!m.alive || hits.includes(m)) continue;
                if (Math.hypot(m.x - wx, m.y - wy) <= w.radius * shockMult && (m.state === 'perch' || this.weapon === 'zapper' || this.feverTimer > 0)) {
                    m.state = 'stunned';
                    m.stateTimer = 1.65;
                    m.vx = 0;
                    m.vy = 0;
                    shockedCampers++;
                }
            }
        }

        // Silent bare-hand perch execution & Fever suppress noise completely! Heavy Tome reduces Book noise!
        const rawNoise = hits.length > 0 ? w.noiseHit : w.noiseMiss;
        const tomeNoiseScale = this.weapon === 'book' && tomeStacks > 0 ? Math.max(0.2, 1 - 0.4 * tomeStacks) : 1.0;
        const noiseAdded = silentKill || this.feverTimer > 0 ? 0 : Math.round(rawNoise * tomeNoiseScale);
        if (silentKill) {
            this.noisePercent = Math.max(0, this.noisePercent - 4);
            this.focusEnergy = Math.min(100, this.focusEnergy + 18);
            if (silentStacks > 0) {
                this.bitePercent = Math.max(0, this.bitePercent - 5 * silentStacks);
            }
        } else {
            this.noisePercent = Math.min(100, this.noisePercent + noiseAdded);
        }
        if (this.noisePercent >= 100) {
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

        // Combo Streak, Clap Fever & Counter-Slap Rewards!
        if (kills.length > 0) {
            const prevFever = this.feverTimer > 0;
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
            const feverThreshold = feverStacks > 0 ? 2 : 3;
            if (this.comboCount >= feverThreshold || counterKill) {
                this.feverTimer = FEVER_DURATION_SEC + 3.0 * feverStacks + (this.hasMutator('blood_moon') ? 2.5 : 0);
                if (!prevFever) feverTriggered = true;
            }
        }

        let headline = '';
        let subline = '';
        if (counterKill) {
            headline = 'COUNTER SLAP!!';
            subline = '极限反杀 · 止痒 -8% · 血脉狂热！';
            this.noteText = 'INSANE COUNTER! That felt SO good!';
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
                    : silentKill
                      ? 'SILENT KILL!'
                      : this.comboCount === 2
                        ? 'DOUBLE KILL!'
                        : rem === 0
                          ? 'SWEET DREAMS!'
                          : 'SWATTED!';
            subline = rem === 0 ? '全屋清净 · 安心入眠！' : `还剩 ${rem} 只蚊子`;
            this.noteText = rem === 0 ? 'Peace and quiet at last...' : rem === 1 ? 'GOT IT. One last bug. Shh.' : 'GOT IT. Now the next. Shh.';
        } else if (hits.length > 0) {
            const boss = hits.find((h) => h.kind === 'queen');
            headline = boss ? `母皇受创 (${boss.hp}/${boss.maxHp})` : 'ARMOR CRACKED!';
            subline = boss ? '趁停歇用厚书/电拍暴击！' : '再来一掌或换厚书秒杀！';
            this.noteText = 'Tough shell! Try the BOOK!';
        } else if (shockedCampers > 0) {
            headline = '震晕伏壁蚊!';
            subline = '趁眩晕快拍！';
        }

        return {
            hits,
            kills,
            noiseAdded,
            headline,
            subline,
            counterKill,
            silentKill,
            feverTriggered,
            prickedCactus,
            shockedCampers,
            chainArcs,
            comboAfter: this.comboCount,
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
        won: boolean;
        lost: boolean;
        nearestDist: number;
        nearestDx: number;
        effectiveTimeScale: number;
    } {
        const zenStacks = this.getPerkStacks('zen_focus');
        const galeStacks = this.getPerkStacks('gale_master');
        const ironStacks = this.getPerkStacks('iron_skin');
        const coilNovaStacks = this.getPerkStacks('coil_nova');
        const threat = this.endlessThreat;

        // Focus Bullet-Time management ("屏息凝神")
        if (wantsFocus && this.focusEnergy > 5) {
            this.focusing = true;
            this.focusEnergy = Math.max(0, this.focusEnergy - FOCUS_DRAIN_PER_SEC * rawDt);
            if (this.focusEnergy <= 0) this.focusing = false;
        } else {
            this.focusing = false;
            const regen = FOCUS_REGEN_PER_SEC * (1 + 0.65 * zenStacks);
            this.focusEnergy = Math.min(100, this.focusEnergy + regen * rawDt);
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

        for (const m of this.mosquitoes) {
            if (!m.alive) continue;
            const queenPhase2 = m.kind === 'queen' && m.hp <= Math.max(2, Math.floor(m.maxHp * 0.45));
            m.wingPhase += dt * (m.state === 'perch' ? 4 : m.state === 'stunned' ? 8 : m.kind === 'swift' || queenPhase2 ? 46 : 32);
            if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - rawDt);
            m.stateTimer -= dt;

            // Queen Boss periodically summons mini-gnats (faster in Phase 2 Blood Frenzy & deep Endless tiers!)
            if (m.kind === 'queen' && this.getAliveCount() + spawnedGnats.length < summonCap) {
                m.summonTimer -= dt;
                if (m.summonTimer <= 0) {
                    const tierTrim = threat ? threat.tier * 0.35 : 0;
                    m.summonTimer = Math.max(3.6, (queenPhase2 ? 5.2 : 7.2) - tierTrim);
                    spawnedGnats.push(this._makeMosquito('gnat', m.x + (rng() - 0.5) * 90, m.y + 40, false, rng));
                    if (queenPhase2 && this.getAliveCount() + spawnedGnats.length < summonCap) {
                        spawnedGnats.push(this._makeMosquito('gnat', m.x + (rng() - 0.5) * 110, m.y - 30, false, rng));
                    }
                    this.noteText = queenPhase2 ? 'QUEEN FRENZY! Double gnat swarm!' : 'Queen summoned a mini-gnat! Swat it!';
                }
            }

            // Interactive Ceiling Fan [F]: gentle diagonal breeze sweeps mosquitoes into calm wind lane & slows dives!
            if (this.fanOn && m.state !== 'perch' && m.state !== 'stunned') {
                m.x += fanSweepSpeed * dt;
                m.y += (560 - m.y) * 0.45 * dt;
                if (m.x > MOSQ_WORLD_W - 140) m.x = 180;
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
                    coilSlow;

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
                m.x += (dx / d) * 255 * speedMult * coilSlow * fanDiveSlow * dt;
                m.y += (dy / d) * 255 * speedMult * coilSlow * fanDiveSlow * dt;
                m.diveProgress = Math.min(1, m.diveProgress + dt * (0.4 * speedMult * fanDiveSlow * (queenPhase2 ? 1.18 : 1)));
                if (m.diveProgress >= 1) {
                    bitten = true;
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

            const dist = Math.hypot(m.x - viewCenterX, m.y - viewCenterY);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestDx = m.x - viewCenterX;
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
                this.nightGrades[this.nightIndex] = this.computeNightGrade();
                if (this.nightIndex + 1 > this.highestUnlockedNight) {
                    this.highestUnlockedNight = Math.min(NIGHT_SPECS.length - 1, this.nightIndex + 1);
                }
            }
            this.saveProgress();
        }
        return { bitten, gutsTriggered, coilNovaBurst, reinforcementsSpawned, won, lost, nearestDist, nearestDx, effectiveTimeScale: timeScale };
    }
}

/** Stereo-panned buzzing + Focus slow-mo lowpass + Pentatonic combo chime WebAudio synth. */
export class MosquitoAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _buzzOsc: OscillatorNode | null = null;
    private _buzzGain: GainNode | null = null;
    private _buzzPan: StereoPannerNode | null = null;
    private _buzzFilter: BiquadFilterNode | null = null;

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) {
            this._ctx = new Ctx();
            this._buzzOsc = this._ctx.createOscillator();
            this._buzzGain = this._ctx.createGain();
            this._buzzOsc.type = 'sawtooth';
            this._buzzOsc.frequency.value = 510;
            this._buzzGain.gain.value = 0.0;

            this._buzzFilter = this._ctx.createBiquadFilter();
            this._buzzFilter.type = 'bandpass';
            this._buzzFilter.frequency.value = 920;
            this._buzzFilter.Q.value = 2.4;

            if (typeof this._ctx.createStereoPanner === 'function') {
                this._buzzPan = this._ctx.createStereoPanner();
                this._buzzOsc.connect(this._buzzFilter);
                this._buzzFilter.connect(this._buzzGain);
                this._buzzGain.connect(this._buzzPan);
                this._buzzPan.connect(this._ctx.destination);
            } else {
                this._buzzOsc.connect(this._buzzFilter);
                this._buzzFilter.connect(this._buzzGain);
                this._buzzGain.connect(this._ctx.destination);
            }
            this._buzzOsc.start();
        }
        if (this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
    }

    public updateBuzz(active: boolean, dist: number, dx: number, time: number, focusing = false): void {
        if (!this._ctx || !this._buzzGain || !this._buzzOsc) return;
        const now = this._ctx.currentTime;
        if (this.muted || !active || dist > 1400) {
            this._buzzGain.gain.setTargetAtTime(0, now, 0.08);
            return;
        }
        const closeness = Math.max(0, 1 - dist / 980);
        const vol = (0.016 + closeness * closeness * 0.12) * (focusing ? 1.4 : 1.0);
        this._buzzGain.gain.setTargetAtTime(vol, now, 0.05);
        const pitchMult = focusing ? 0.62 : 1.0;
        this._buzzOsc.frequency.setTargetAtTime((495 + closeness * 125 + Math.sin(time * 24) * 18) * pitchMult, now, 0.03);
        if (this._buzzPan) {
            this._buzzPan.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, dx / 520)), now, 0.05);
        }
    }

    public playSlap(weapon: SlapWeaponId, hit: boolean, combo = 1, counter = false, chained = false): void {
        if (this.muted || !this._ctx) return;
        const ctx = this._ctx;
        const now = ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12; // ±6% anti-fatigue pitch jitter!

        // Sidechain Buzz Ducking on kill/hit so the visceral impact punch cuts right through!
        if (hit && this._buzzGain) {
            this._buzzGain.gain.setTargetAtTime(0.002, now, 0.015);
        }

        // Layer 1: Low-Frequency Meat/Body Punch (65..140Hz drop for physical weight!)
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = weapon === 'book' ? 'triangle' : 'sine';
        body.frequency.setValueAtTime((weapon === 'book' ? 148 : 118) * jitter, now);
        body.frequency.exponentialRampToValueAtTime(weapon === 'book' ? 46 : 58, now + (weapon === 'book' ? 0.12 : 0.08));
        bg.gain.setValueAtTime(weapon === 'book' ? 0.38 : hit ? 0.28 : 0.18, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.13 : 0.09));
        body.connect(bg);
        bg.connect(ctx.destination);
        body.start(now);
        body.stop(now + 0.14);

        // Layer 2: High-Frequency Transient Crack / Electric Snap
        const len = Math.floor(ctx.sampleRate * (weapon === 'book' ? 0.13 : 0.075));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            const env = Math.pow(1 - i / len, weapon === 'book' ? 1.8 : 2.8);
            data[i] = (Math.random() * 2 - 1) * env;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = (weapon === 'book' ? 760 : weapon === 'zapper' ? 3200 : 1650) * jitter;
        const g = ctx.createGain();
        g.gain.setValueAtTime(weapon === 'book' ? 0.44 : 0.34, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'book' ? 0.14 : 0.08));
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now);

        if (hit) {
            // Layer 3: Ascending pentatonic combo chime (+ harmonic 5th on Counter/Fever!)
            const semis = [0, 2, 4, 7, 9, 12, 14, 16];
            const semi = semis[Math.min(semis.length - 1, Math.max(0, combo - 1))];
            const baseF = (counter ? 660 : 523.25) * Math.pow(2, semi / 12);
            const osc = ctx.createOscillator();
            const og = ctx.createGain();
            osc.type = weapon === 'zapper' ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(baseF, now + 0.02);
            osc.frequency.exponentialRampToValueAtTime(baseF * 1.5, now + 0.22);
            og.gain.setValueAtTime(counter ? 0.28 : 0.22, now + 0.02);
            og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(og);
            og.connect(ctx.destination);
            osc.start(now + 0.02);
            osc.stop(now + 0.26);

            if (counter || combo >= 3) {
                const harm = ctx.createOscillator();
                const hg = ctx.createGain();
                harm.type = 'sine';
                harm.frequency.setValueAtTime(baseF * 1.5, now + 0.05);
                harm.frequency.exponentialRampToValueAtTime(baseF * 2.0, now + 0.28);
                hg.gain.setValueAtTime(0.16, now + 0.05);
                hg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                harm.connect(hg);
                hg.connect(ctx.destination);
                harm.start(now + 0.05);
                harm.stop(now + 0.31);
            }
        }

        if (chained) {
            const zOsc = ctx.createOscillator();
            const zg = ctx.createGain();
            zOsc.type = 'sawtooth';
            zOsc.frequency.setValueAtTime(1950 * jitter, now + 0.03);
            zOsc.frequency.exponentialRampToValueAtTime(3400, now + 0.16);
            zg.gain.setValueAtTime(0.15, now + 0.03);
            zg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            zOsc.connect(zg);
            zg.connect(ctx.destination);
            zOsc.start(now + 0.03);
            zOsc.stop(now + 0.19);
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

    public playBite(): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(185, now + 0.18);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    public playCoilLight(): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.22);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
    }

    public dispose(): void {
        try {
            this._buzzOsc?.stop();
            this._ctx?.close();
        } catch {
            // ignore
        }
        this._ctx = null;
    }
}
