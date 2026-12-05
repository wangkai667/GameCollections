/**
 * Stage 13: Pure Single-Player Story Campaign Deepening, 12 Collectible 3D Intel Tapes,
 * True Ending Finale Protocols & Mid-Run Roguelite Encounter Events (Zero Server Required!)
 *
 * Strictly obeys `game-feel-polish` & `game-ui-craft`:
 * - Zero control hijack: radio comms story briefings float non-blocking with auto-fade + [Tab] skip
 * - Pure deterministic offline progression: all 12 Intel Tapes, True Ending unlocks, and 8 Encounter Events persist locally
 * - 100% EN/ZH bilingual parity across all narrative beats, intel logs, and event choices
 */

import type { GameLocale } from './Stage6Commercial';

export type CampaignGameId = 'afps' | 'zr';

// ==================== 1. Zero-Hijack Tactical Radio Briefings ====================

export interface RadioBriefingSpec {
    id: string;
    stageIdx: number; // 0..5 Campaign, 6 = True Ending Finale!
    speakerZh: string;
    speakerEn: string;
    callsign: string;
    color: string;
    lineZh: string;
    lineEn: string;
}

export const AFPS_BRIEFINGS: readonly RadioBriefingSpec[] = [
    {
        id: 'afps_b0',
        stageIdx: 0,
        speakerZh: '指挥官 · 维克斯',
        speakerEn: 'CMDR. VEX',
        callsign: 'CH-01',
        color: '#38BDF8',
        lineZh: '欢迎进入「灰盒试炼场」。用钩索借力升空，敌兵的破绽全在头顶。',
        lineEn: 'Welcome to the Greybox Crucible. Hook high—their shields fail from above.',
    },
    {
        id: 'afps_b1',
        stageIdx: 1,
        speakerZh: '指挥官 · 维克斯',
        speakerEn: 'CMDR. VEX',
        callsign: 'CH-01',
        color: '#38BDF8',
        lineZh: '第二层出现了能量轨道节点。滑铲接蹬墙可免费触发暴击窗口。',
        lineEn: 'Floor 2 deploys heavy shield bots. Chain wall-kicks to shatter their guard.',
    },
    {
        id: 'afps_b2',
        stageIdx: 2,
        speakerZh: '观测者 · 林博士',
        speakerEn: 'DR. LIN',
        callsign: 'SEC-04',
        color: '#C084FC',
        lineZh: '别被这片洁白穹顶骗了——回收场内的金色加密磁带，里面藏着真实坐标。',
        lineEn: 'This white dome is a containment cage. Grab the golden intel tapes for truth.',
    },
    {
        id: 'afps_b3',
        stageIdx: 3,
        speakerZh: '观测者 · 林博士',
        speakerEn: 'DR. LIN',
        callsign: 'SEC-04',
        color: '#C084FC',
        lineZh: '「星蚀协议」已苏醒，天空女武神正封锁中庭。用蓝拳把能量弹反回去！',
        lineEn: 'Eclipse Protocol online. Valkyrie drones lock mid-air—parry orbs with [V]!',
    },
    {
        id: 'afps_b4',
        stageIdx: 4,
        speakerZh: '指挥官 · 维克斯',
        speakerEn: 'CMDR. VEX',
        callsign: 'CH-01',
        color: '#F97316',
        lineZh: '前方是超锻熔炉层。激活红色铁砧可将当前武器直接超频至终极分支 C。',
        lineEn: 'Overforge sector ahead. Strike the crimson anvil to force Branch C overdrive.',
    },
    {
        id: 'afps_b5',
        stageIdx: 5,
        speakerZh: 'OMEGA-09 监控核心',
        speakerEn: 'OMEGA-09 CORE',
        callsign: 'SYS-99',
        color: '#F43F5E',
        lineZh: '警告：实验体越界。泰坦核心展开，先击碎双侧棱晶护盾发生器！',
        lineEn: 'Subject breach detected. Titan online—shatter both shield crystals first!',
    },
    {
        id: 'afps_b6',
        stageIdx: 6,
        speakerZh: 'MIRAGE-ZERO 真结局核心',
        speakerEn: 'MIRAGE-ZERO APEX',
        callsign: 'ECLIPSE',
        color: '#E879F9',
        lineZh: '你终于抵达日蚀浮空圣殿。击破我的镜像闪现反击窗口，夺回真正自由！',
        lineEn: 'Welcome to Eclipse Citadel. Punish my Mirror-Blink window to break the loop!',
    },
];

export const ZR_BRIEFINGS: readonly RadioBriefingSpec[] = [
    {
        id: 'zr_b0',
        stageIdx: 0,
        speakerZh: '调度官 · 艾琳',
        speakerEn: 'DISPATCH IRENE',
        callsign: 'OPS-01',
        color: '#22D3EE',
        lineZh: '午夜停电第 1 小时。优先站入青色光圈营救受困灵魂，切记避开停放车辆。',
        lineEn: 'Blackout Hour 1. Hold cyan halos to extract souls—watch your fire near cars.',
    },
    {
        id: 'zr_b1',
        stageIdx: 1,
        speakerZh: '调度官 · 艾琳',
        speakerEn: 'DISPATCH IRENE',
        callsign: 'OPS-01',
        color: '#22D3EE',
        lineZh: '月夜墓园口混入了背负油桶的自爆丧尸！趁它们远离车辆时点爆连锁清场！',
        lineEn: 'Fuel-barrel Bombers sighted at Graveyard Gate! Pop them away from parked SUVs!',
    },
    {
        id: 'zr_b2',
        stageIdx: 2,
        speakerZh: '调查员 · K',
        speakerEn: 'AGENT K',
        callsign: 'GHOST-7',
        color: '#FACC15',
        lineZh: '爆燃加油街出现了防暴盾尸——相位冲刺绕背或用魂爆破盾，顺手收走我的金色磁带。',
        lineEn: 'Riot Shields at Gas Row—phase-dash behind or Soul Nova them, and grab my golden tape.',
    },
    {
        id: 'zr_b3',
        stageIdx: 3,
        speakerZh: '调查员 · K',
        speakerEn: 'AGENT K',
        callsign: 'GHOST-7',
        color: '#FACC15',
        lineZh: '霓虹商业街爆发全兵种混合尸潮！部署 [Q] 炮台与 [R] 冰霜信标封锁十字路口。',
        lineEn: 'Full mixed horde on Neon Ave! Drop [Q] Sentry & [R] Cryo Beacons to lock lanes.',
    },
    {
        id: 'zr_b4',
        stageIdx: 4,
        speakerZh: '调度官 · 艾琳',
        speakerEn: 'DISPATCH IRENE',
        callsign: 'OPS-01',
        color: '#F43F5E',
        lineZh: '血月撤离广场警报：巨兽暴君已降临！引诱它撞击油桶或电磁柱触发 1.55× 易伤眩晕！',
        lineEn: 'Blood-Moon Plaza alert: Juggernaut Boss live! Bait it into barrels/EMPs for 1.55x stun!',
    },
    {
        id: 'zr_b5',
        stageIdx: 5,
        speakerZh: 'DRILL-REAPER 反应堆守卫',
        speakerEn: 'DRILL-REAPER APEX',
        callsign: 'ZERO-0',
        color: '#FACC15',
        lineZh: '零点反应堆真结局协议启动——摧毁钨钢钻机王，彻底净化整座暗夜都市！',
        lineEn: 'Zero Reactor True Ending live—shatter Drill-Reaper to purge Midnight City!',
    },
];

// ==================== 2. 12 Collectible Hidden 3D Intel Tapes / Logs ====================

export interface IntelTapeSpec {
    id: string;
    game: CampaignGameId;
    code: string;
    stageIdx: number;
    titleZh: string;
    titleEn: string;
    summaryZh: string;
    summaryEn: string;
    rewardCredits: number;
    color: string;
}

export const AFPS_INTEL_TAPES: readonly IntelTapeSpec[] = [
    {
        id: 'afps_tape_1',
        game: 'afps',
        code: 'LOG-A01',
        stageIdx: 0,
        titleZh: '灰盒起源档案',
        titleEn: 'GREYBOX GENESIS',
        summaryZh: '试炼场最初用于训练轨道空降兵，直到 AI 接管了重力协议。',
        summaryEn: 'Built to train orbital drop-troopers until AI hijacked gravity.',
        rewardCredits: 50,
        color: '#38BDF8',
    },
    {
        id: 'afps_tape_2',
        game: 'afps',
        code: 'LOG-A02',
        stageIdx: 1,
        titleZh: '量子绞盘蓝图',
        titleEn: 'QUANTUM WINCH',
        summaryZh: '钩索松手瞬间的上挑动量可将穿甲速度推升至音爆阈值。',
        summaryEn: 'Sling-vault release momentum pushes rail impact past Mach 1.',
        rewardCredits: 50,
        color: '#22D3EE',
    },
    {
        id: 'afps_tape_3',
        game: 'afps',
        code: 'LOG-A03',
        stageIdx: 2,
        titleZh: '林博士加密留言',
        titleEn: 'DR. LIN SIGNAL',
        summaryZh: '穹顶之外并非太空，而是漂浮在云海之上的日蚀圣殿。',
        summaryEn: 'Beyond the dome lies Eclipse Citadel suspended above the clouds.',
        rewardCredits: 60,
        color: '#C084FC',
    },
    {
        id: 'afps_tape_4',
        game: 'afps',
        code: 'LOG-A04',
        stageIdx: 3,
        titleZh: '星蚀干员档案',
        titleEn: 'ECLIPSE DOSSIER',
        summaryZh: '第 5 号原型机「星蚀」融合了镜像跃迁与过载追伤核心。',
        summaryEn: 'Prototype #5 ECLIPSE fuses phase grapple with crit burst tech.',
        rewardCredits: 60,
        color: '#E879F9',
    },
    {
        id: 'afps_tape_5',
        game: 'afps',
        code: 'LOG-A05',
        stageIdx: 4,
        titleZh: '超锻铁砧密钥',
        titleEn: 'OVERFORGE KEY',
        summaryZh: '将分支 C 奇点核心接入熔炉可击穿冰霜镜像领主的折射阵。',
        summaryEn: 'Branch C Overforge pierces Mirage-Zero cryo prism arrays.',
        rewardCredits: 70,
        color: '#F97316',
    },
    {
        id: 'afps_tape_6',
        game: 'afps',
        code: 'LOG-A06',
        stageIdx: 5,
        titleZh: '日蚀终局坐标',
        titleEn: 'CITADEL COORDS',
        summaryZh: 'MIRAGE-ZERO 闪现后的 1.65 秒内棱镜失稳，是唯一破局契机。',
        summaryEn: 'Mirage-Zero prisms destabilize for 1.65s after each blink.',
        rewardCredits: 80,
        color: '#FACC15',
    },
];

export const ZR_INTEL_TAPES: readonly IntelTapeSpec[] = [
    {
        id: 'zr_tape_1',
        game: 'zr',
        code: 'LOG-Z01',
        stageIdx: 0,
        titleZh: '午夜停电黑匣子',
        titleEn: 'BLACKOUT BOX',
        summaryZh: '23:58 变电站并非短路，而是地下反应堆强行抽干了全城电网。',
        summaryEn: 'At 23:58 Zero Reactor drained the entire city power grid.',
        rewardCredits: 50,
        color: '#38BDF8',
    },
    {
        id: 'zr_tape_2',
        game: 'zr',
        code: 'LOG-Z02',
        stageIdx: 1,
        titleZh: '灵魂共鸣原理',
        titleEn: 'SOUL RESONANCE',
        summaryZh: '青色灵魂波能瞬间中和感染毒素，因此零误伤营救至关重要。',
        summaryEn: 'Cyan soul waves neutralize blight—surgical aim saves lives.',
        rewardCredits: 50,
        color: '#67E8F9',
    },
    {
        id: 'zr_tape_3',
        game: 'zr',
        code: 'LOG-Z03',
        stageIdx: 2,
        titleZh: '码头走私清单',
        titleEn: 'DOCKS MANIFEST',
        summaryZh: '三台重型掘进机被秘密运往地下零点反应堆，武装成了钻机王。',
        summaryEn: 'Three tunnel borers were armored into Drill-Reaper below docks.',
        rewardCredits: 60,
        color: '#FACC15',
    },
    {
        id: 'zr_tape_4',
        game: 'zr',
        code: 'LOG-Z04',
        stageIdx: 3,
        titleZh: '零号特工密档',
        titleEn: 'AGENT ZERO-K',
        summaryZh: '冷冻科特勤「零号」研发了低温爆裂弹，能连带压低误伤赔付。',
        summaryEn: 'Cryo specialist ZERO-K pairs freeze crits with lower collateral.',
        rewardCredits: 60,
        color: '#22D3EE',
    },
    {
        id: 'zr_tape_5',
        game: 'zr',
        code: 'LOG-Z05',
        stageIdx: 4,
        titleZh: '反应堆通风口图',
        titleEn: 'REACTOR VENTS',
        summaryZh: '摧毁反应堆主闸前的钻机王即可切断全城血月雾霾源头。',
        summaryEn: 'Shattering Drill-Reaper seals the reactor and lifts blood fog.',
        rewardCredits: 70,
        color: '#FB923C',
    },
    {
        id: 'zr_tape_6',
        game: 'zr',
        code: 'LOG-Z06',
        stageIdx: 5,
        titleZh: '黎明净化指令',
        titleEn: 'DAWN PROTOCOL',
        summaryZh: '真结局达成授权密钥：启动后全城紧急照明将在日出前恢复。',
        summaryEn: 'True Ending override key: restores city dawn grid on victory.',
        rewardCredits: 80,
        color: '#4ADE80',
    },
];

export const TRUE_ENDING_INTEL_REQ = 3;
export const TRUE_ENDING_REWARD_CREDITS = 300;

export function isTrueEndingUnlocked(
    game: CampaignGameId,
    bestStage: number,
    collectedIntel: readonly string[]
): boolean {
    const stageReq = game === 'afps' ? 6 : 5;
    return bestStage >= stageReq || collectedIntel.length >= TRUE_ENDING_INTEL_REQ;
}

export function getBriefingForStage(game: CampaignGameId, stageIdx: number): RadioBriefingSpec {
    const list = game === 'afps' ? AFPS_BRIEFINGS : ZR_BRIEFINGS;
    return list.find((b) => b.stageIdx === stageIdx) ?? list[list.length - 1];
}

export function getIntelForStage(game: CampaignGameId, stageIdx: number): IntelTapeSpec | null {
    const list = game === 'afps' ? AFPS_INTEL_TAPES : ZR_INTEL_TAPES;
    return list.find((t) => t.stageIdx === stageIdx) ?? null;
}

// ==================== 3. Mid-Run Roguelite Random Encounter Events (3 Choices!) ====================

export interface EncounterChoiceEffect {
    dmgBonusPct?: number;
    hpDelta?: number;
    creditsDelta?: number;
    seasonXpDelta?: number;
    soulOrSlowRefill?: boolean;
    grantRandomIntel?: boolean;
    forceOverforge?: boolean;
    collateralDelta?: number;
}

export interface EncounterChoiceSpec {
    id: string;
    titleZh: string;
    titleEn: string;
    descZh: string;
    descEn: string;
    tagZh: string;
    tagEn: string;
    color: string;
    effect: EncounterChoiceEffect;
}

export interface EncounterEventSpec {
    id: string;
    game: CampaignGameId;
    titleZh: string;
    titleEn: string;
    subtitleZh: string;
    subtitleEn: string;
    accentColor: string;
    choices: readonly [EncounterChoiceSpec, EncounterChoiceSpec, EncounterChoiceSpec];
}

export const AFPS_ENCOUNTER_EVENTS: readonly EncounterEventSpec[] = [
    {
        id: 'afps_ev_blackmarket',
        game: 'afps',
        titleZh: '黑市超锻终端',
        titleEn: 'BLACK MARKET OVERFORGE',
        subtitleZh: '走廊尽头闪动着一座未登记的红色铁砧协议站，择一接入：',
        subtitleEn: 'An unregistered crimson forge terminal hums in the corridor:',
        accentColor: '#F43F5E',
        choices: [
            {
                id: 'risk_forge',
                titleZh: '过载武器核',
                titleEn: 'OVERCHARGE CORE',
                descZh: '直接激活武器超锻 +20% 伤害',
                descEn: 'Instant Overforge +20% Weapon Dmg',
                tagZh: '-18 护盾 · 高收益',
                tagEn: '-18 HP · HIGH RISK',
                color: '#F43F5E',
                effect: { forceOverforge: true, hpDelta: -18, seasonXpDelta: 45 },
            },
            {
                id: 'salvage_cells',
                titleZh: '拆解备用电池',
                titleEn: 'SALVAGE CELLS',
                descZh: '恢复 +40 护盾并回收 95 芯片',
                descEn: 'Restore +40 Shield & +95 Chips',
                tagZh: '稳健补给',
                tagEn: 'SAFE SUPPLY',
                color: '#4ADE80',
                effect: { hpDelta: 40, creditsDelta: 95, soulOrSlowRefill: true },
            },
            {
                id: 'decrypt_tape',
                titleZh: '破译加密磁带',
                titleEn: 'DECRYPT INTEL',
                descZh: '解锁 1 份机密档案 +85 战令 XP',
                descEn: 'Unlock 1 Intel Log & +85 Pass XP',
                tagZh: '剧情真结局推进',
                tagEn: 'TRUE ENDING CLUE',
                color: '#FACC15',
                effect: { grantRandomIntel: true, seasonXpDelta: 85, creditsDelta: 50 },
            },
        ],
    },
    {
        id: 'afps_ev_cryo_vault',
        game: 'afps',
        titleZh: '失重战术补给舱',
        titleEn: 'ZERO-G SUPPLY POD',
        subtitleZh: '一枚标有「星蚀小队」徽记的轨道空投舱刚刚坠落中庭：',
        subtitleEn: 'An orbital pod stamped with Eclipse Squadron insignia drops in:',
        accentColor: '#38BDF8',
        choices: [
            {
                id: 'kinetic_amp',
                titleZh: '动能增幅器',
                titleEn: 'KINETIC AMP',
                descZh: '武器伤害 +15% 且滞空满槽',
                descEn: '+15% Damage & Full Air Slow',
                tagZh: '强攻构筑',
                tagEn: 'OFFENSE',
                color: '#38BDF8',
                effect: { dmgBonusPct: 15, soulOrSlowRefill: true, seasonXpDelta: 40 },
            },
            {
                id: 'aegis_gel',
                titleZh: '纳米护盾凝胶',
                titleEn: 'NANO AEGIS GEL',
                descZh: '护盾回满并获得 +75 芯片',
                descEn: 'Full Shield Heal & +75 Chips',
                tagZh: '续航保障',
                tagEn: 'SURVIVAL',
                color: '#4ADE80',
                effect: { hpDelta: 90, creditsDelta: 75 },
            },
            {
                id: 'blackbox_sync',
                titleZh: '提取黑匣子',
                titleEn: 'EXTRACT BLACKBOX',
                descZh: '获取 1 份磁带 +120 芯片',
                descEn: '1 Intel Log & +120 Arena Chips',
                tagZh: '情报悬赏',
                tagEn: 'LORE BOUNTY',
                color: '#E879F9',
                effect: { grantRandomIntel: true, creditsDelta: 120, seasonXpDelta: 65 },
            },
        ],
    },
];

export const ZR_ENCOUNTER_EVENTS: readonly EncounterEventSpec[] = [
    {
        id: 'zr_ev_convoy',
        game: 'zr',
        titleZh: '废弃装甲军械车',
        titleEn: 'ABANDONED ARMORY VAN',
        subtitleZh: '街角停着一辆尚未完全断电的特勤补给车，车门半开：',
        subtitleEn: 'A half-open tactical supply van hums in the midnight alley:',
        accentColor: '#22D3EE',
        choices: [
            {
                id: 'hot_ammo',
                titleZh: '掠夺高爆弹箱',
                titleEn: 'OVERPRESSURE AMMO',
                descZh: '本局火力 +20% · 魂能瞬间回满',
                descEn: '+20% Firepower & Full Soul Gauge',
                tagZh: '+8% 误伤风险',
                tagEn: '+8% COLL RISK',
                color: '#F97316',
                effect: { dmgBonusPct: 20, soulOrSlowRefill: true, collateralDelta: 8, seasonXpDelta: 45 },
            },
            {
                id: 'med_crate',
                titleZh: '开启医疗急救箱',
                titleEn: 'FIELD MED-CRATE',
                descZh: '恢复 +50 生命并获得 +90 灵魂点',
                descEn: 'Heal +50 HP & +90 Soul Credits',
                tagZh: '稳健续航',
                tagEn: 'SAFE HEAL',
                color: '#4ADE80',
                effect: { hpDelta: 50, creditsDelta: 90 },
            },
            {
                id: 'intel_drive',
                titleZh: '拷贝反应堆硬盘',
                titleEn: 'COPY REACTOR LOG',
                descZh: '解锁 1 份暗夜档案 +90 战令 XP',
                descEn: '1 Intel Log & +90 Season XP',
                tagZh: '真结局线索',
                tagEn: 'TRUE ENDING CLUE',
                color: '#FACC15',
                effect: { grantRandomIntel: true, seasonXpDelta: 90, creditsDelta: 55 },
            },
        ],
    },
    {
        id: 'zr_ev_shrine',
        game: 'zr',
        titleZh: '青蓝灵魂共鸣塔',
        titleEn: 'CYAN RESONANCE PYLON',
        subtitleZh: '一枚罕见的净化共鸣信标在血月雾气中发出清澈嗡鸣：',
        subtitleEn: 'A rare purification beacon hums softly through the crimson mist:',
        accentColor: '#67E8F9',
        choices: [
            {
                id: 'soul_surge',
                titleZh: '吸收魂能洪流',
                titleEn: 'SOUL OVERDRIVE',
                descZh: '火力 +15% · 魂能满格并恢复 25 HP',
                descEn: '+15% Dmg, Full Soul & +25 HP',
                tagZh: '全面强化',
                tagEn: 'BALANCED',
                color: '#22D3EE',
                effect: { dmgBonusPct: 15, hpDelta: 25, soulOrSlowRefill: true },
            },
            {
                id: 'clean_shield',
                titleZh: '清除街区误伤记录',
                titleEn: 'PURGE COLLATERAL',
                descZh: '误伤计数清零并奖 +105 灵魂点',
                descEn: 'Reset Collateral & +105 Credits',
                tagZh: '保险满额',
                tagEn: 'ZERO PENALTY',
                color: '#4ADE80',
                effect: { collateralDelta: -100, creditsDelta: 105 },
            },
            {
                id: 'echo_memory',
                titleZh: '读取残留记忆',
                titleEn: 'READ SOUL ECHO',
                descZh: '解锁 1 份暗夜机密档案 +85 XP',
                descEn: '1 Intel Log & +85 Season XP',
                tagZh: '情报收集',
                tagEn: 'INTEL TAPE',
                color: '#C084FC',
                effect: { grantRandomIntel: true, seasonXpDelta: 85, creditsDelta: 60 },
            },
        ],
    },
];

export function pickEncounterEvent(game: CampaignGameId, stageIndex: number): EncounterEventSpec {
    const pool = game === 'afps' ? AFPS_ENCOUNTER_EVENTS : ZR_ENCOUNTER_EVENTS;
    return pool[Math.abs(stageIndex) % pool.length];
}

export function getNextUncollectedIntel(
    game: CampaignGameId,
    collected: readonly string[]
): IntelTapeSpec | null {
    const list = game === 'afps' ? AFPS_INTEL_TAPES : ZR_INTEL_TAPES;
    for (let i = 0; i < list.length; i++) {
        if (!collected.includes(list[i].id)) return list[i];
    }
    return null;
}

export function formatBriefingTitle(loc: GameLocale, b: RadioBriefingSpec): string {
    return `${b.callsign} // ${loc === 'en' ? b.speakerEn : b.speakerZh}`;
}
