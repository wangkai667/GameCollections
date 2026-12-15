/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Cozy Room Meta, Clutter Codex & Ethical IAA Ad Manager (GDD §7).
 * Gives earned coins real, delightful progression utility (4 Room Themes + 4 Desk Companions + 22-item Codex)
 * and manages high-value, non-intrusive Rewarded Video placements with anti-fatigue caps & audio hooks.
 */

import { IPlatformAdapter, RewardAdPlacement } from '../framework/interfaces/IPlatformAdapter';
import { ALL_PROP_KINDS, PropKind, TidyItemType } from './ChainTidyConfig';

export type DeskThemeId =
    | 'warm_oak'
    | 'nordic'
    | 'kitchen'
    | 'vanity'
    | 'sakura'
    | 'cafe'
    | 'studio'
    | 'attic';

export type DeskCompanionId =
    | 'none'
    | 'desk_succulent'
    | 'desk_cat'
    | 'desk_lamp'
    | 'desk_charm'
    | 'desk_shiba'
    | 'desk_bunny'
    | 'desk_musicbox'
    | 'desk_maneki';

export type RoomAmbientMood = 'dust' | 'sakura' | 'stars' | 'cozy';

export interface RoomThemeItem {
    id: DeskThemeId;
    nameZh: string;
    subtitleZh: string;
    costCoins: number;
    texFile: string;
    woodBase: string;
    woodLight: string;
    woodGrain: string;
    hudBg: string;
    accentHex: string;
    ambientMood: RoomAmbientMood;
}

export const ROOM_THEMES: readonly RoomThemeItem[] = [
    {
        id: 'warm_oak',
        nameZh: '暖阳书桌',
        subtitleZh: '午后橡木与柔和台灯光晕',
        costCoins: 0,
        texFile: 'desk_warm_oak.jpg',
        woodBase: '#C89B6E',
        woodLight: '#DFB68B',
        woodGrain: '#A97A4F',
        hudBg: '#FFF3E0',
        accentHex: '#F59E0B',
        ambientMood: 'dust',
    },
    {
        id: 'nordic',
        nameZh: '北欧客厅',
        subtitleZh: '浅色白桦木与治愈日光',
        costCoins: 180,
        texFile: 'desk_nordic.jpg',
        woodBase: '#D6C2A8',
        woodLight: '#E8D8C3',
        woodGrain: '#B8A084',
        hudBg: '#FBF5EC',
        accentHex: '#10B981',
        ambientMood: 'cozy',
    },
    {
        id: 'kitchen',
        nameZh: '烘焙厨房',
        subtitleZh: '奶油水磨石与焦糖烘焙台',
        costCoins: 360,
        texFile: 'desk_kitchen.jpg',
        woodBase: '#E3D1B8',
        woodLight: '#F3E7D4',
        woodGrain: '#C7AE8D',
        hudBg: '#FFF4E6',
        accentHex: '#FB923C',
        ambientMood: 'dust',
    },
    {
        id: 'vanity',
        nameZh: '星光化妆台',
        subtitleZh: '柔粉大理石与香槟金饰线',
        costCoins: 580,
        texFile: 'desk_vanity.jpg',
        woodBase: '#E7CCC5',
        woodLight: '#F5E1DB',
        woodGrain: '#CFA99F',
        hudBg: '#FFF0F3',
        accentHex: '#F43F5E',
        ambientMood: 'cozy',
    },
    {
        id: 'sakura',
        nameZh: '樱花和室',
        subtitleZh: '桧木茶几与飘落绯樱榻榻米',
        costCoins: 420,
        texFile: 'desk_sakura.jpg',
        woodBase: '#E5CFAF',
        woodLight: '#F3E3CA',
        woodGrain: '#C5AC88',
        hudBg: '#FFF2F5',
        accentHex: '#FB7185',
        ambientMood: 'sakura',
    },
    {
        id: 'cafe',
        nameZh: '午后咖啡馆',
        subtitleZh: '焦糖胡桃吧台与复古瓷砖边',
        costCoins: 520,
        texFile: 'desk_cafe.jpg',
        woodBase: '#9F693E',
        woodLight: '#BE8454',
        woodGrain: '#7E4F2C',
        hudBg: '#FDF1E2',
        accentHex: '#D97706',
        ambientMood: 'dust',
    },
    {
        id: 'studio',
        nameZh: '手账画室',
        subtitleZh: '奶油点阵垫板与清晨日光束',
        costCoins: 640,
        texFile: 'desk_studio.jpg',
        woodBase: '#EFE6D5',
        woodLight: '#FAF5EC',
        woodGrain: '#D8C9B1',
        hudBg: '#F4F7FB',
        accentHex: '#38BDF8',
        ambientMood: 'cozy',
    },
    {
        id: 'attic',
        nameZh: '星空阁楼',
        subtitleZh: '暮蓝星象镶金与暖黄灯池',
        costCoins: 780,
        texFile: 'desk_attic.jpg',
        woodBase: '#5C4B48',
        woodLight: '#8E6D55',
        woodGrain: '#3C333F',
        hudBg: '#F4F0FA',
        accentHex: '#A855F7',
        ambientMood: 'stars',
    },
];

export const ROOM_THEME_MAP: Record<DeskThemeId, RoomThemeItem> = {
    warm_oak: ROOM_THEMES[0],
    nordic: ROOM_THEMES[1],
    kitchen: ROOM_THEMES[2],
    vanity: ROOM_THEMES[3],
    sakura: ROOM_THEMES[4],
    cafe: ROOM_THEMES[5],
    studio: ROOM_THEMES[6],
    attic: ROOM_THEMES[7],
};

export interface DeskCompanionItem {
    id: Exclude<DeskCompanionId, 'none'>;
    nameZh: string;
    perkZh: string;
    costCoins: number;
    bonusCoinsPct: number;
    bonusTimeSec: number;
    bonusFeverPct: number;
    chainFeverMult: number;
    comboDecayBonusSec: number;
    binClearBonusCoins: number;
    freePropEvery3Levels: boolean;
}

export const DESK_COMPANIONS: readonly DeskCompanionItem[] = [
    {
        id: 'desk_succulent',
        nameZh: '治愈多肉盆栽',
        perkZh: '每关倒计时 +2 秒',
        costCoins: 160,
        bonusCoinsPct: 0,
        bonusTimeSec: 2,
        bonusFeverPct: 0,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_cat',
        nameZh: '呼噜三花桌猫',
        perkZh: '开局自带 +12% 黄金蓄力',
        costCoins: 320,
        bonusCoinsPct: 0,
        bonusTimeSec: 0,
        bonusFeverPct: 12,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_lamp',
        nameZh: '黄铜护眼台灯',
        perkZh: '通关金币收益 +15%',
        costCoins: 280,
        bonusCoinsPct: 15,
        bonusTimeSec: 0,
        bonusFeverPct: 0,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_charm',
        nameZh: '招财金铃挂饰',
        perkZh: '金币 +10% 且每关 +1.5 秒',
        costCoins: 450,
        bonusCoinsPct: 10,
        bonusTimeSec: 1.5,
        bonusFeverPct: 6,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_shiba',
        nameZh: '打盹暖橘柴犬',
        perkZh: '点连锁黄金蓄力效率 +20%',
        costCoins: 480,
        bonusCoinsPct: 0,
        bonusTimeSec: 0,
        bonusFeverPct: 0,
        chainFeverMult: 1.2,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_bunny',
        nameZh: '茶杯奶油小兔',
        perkZh: '连击保持时间 +1.0 秒',
        costCoins: 390,
        bonusCoinsPct: 0,
        bonusTimeSec: 0,
        bonusFeverPct: 0,
        chainFeverMult: 1,
        comboDecayBonusSec: 1.0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_musicbox',
        nameZh: '复古留声八音盒',
        perkZh: '每次分类清空额外 +10 金币',
        costCoins: 540,
        bonusCoinsPct: 0,
        bonusTimeSec: 0,
        bonusFeverPct: 0,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 10,
        freePropEvery3Levels: false,
    },
    {
        id: 'desk_maneki',
        nameZh: '招福陶瓷招财猫',
        perkZh: '金币 +22% · 每3关赠随机道具',
        costCoins: 720,
        bonusCoinsPct: 22,
        bonusTimeSec: 0,
        bonusFeverPct: 8,
        chainFeverMult: 1,
        comboDecayBonusSec: 0,
        binClearBonusCoins: 0,
        freePropEvery3Levels: true,
    },
];

export const DESK_COMPANION_MAP: Record<Exclude<DeskCompanionId, 'none'>, DeskCompanionItem> = {
    desk_succulent: DESK_COMPANIONS[0],
    desk_cat: DESK_COMPANIONS[1],
    desk_lamp: DESK_COMPANIONS[2],
    desk_charm: DESK_COMPANIONS[3],
    desk_shiba: DESK_COMPANIONS[4],
    desk_bunny: DESK_COMPANIONS[5],
    desk_musicbox: DESK_COMPANIONS[6],
    desk_maneki: DESK_COMPANIONS[7],
};

export interface CodexMilestone {
    id: string;
    requiredUnique: number;
    rewardCoins: number;
    titleZh: string;
}

export const CODEX_MILESTONES: readonly CodexMilestone[] = [
    { id: 'codex_6', requiredUnique: 6, rewardCoins: 80, titleZh: '收纳新手 · 图鉴收集 6 种' },
    { id: 'codex_12', requiredUnique: 12, rewardCoins: 160, titleZh: '整理达人 · 图鉴收集 12 种' },
    { id: 'codex_18', requiredUnique: 18, rewardCoins: 280, titleZh: '桌面大师 · 图鉴收集 18 种' },
    { id: 'codex_21', requiredUnique: 21, rewardCoins: 450, titleZh: '收藏专家 · 图鉴收集 21 种' },
    { id: 'codex_25', requiredUnique: 25, rewardCoins: 560, titleZh: '万物归位 · 图鉴收集 25 种' },
    { id: 'codex_28', requiredUnique: 28, rewardCoins: 780, titleZh: '传奇图鉴宗师 · 28 种达成' },
];

export type DailyQuestKind =
    | 'chains_pulled'
    | 'fever_triggers'
    | 'bins_cleared'
    | 'obstacles_broken'
    | 'levels_won'
    | 'max_combo';

export interface DailyQuestItem {
    id: string;
    kind: DailyQuestKind;
    titleZh: string;
    target: number;
    progress: number;
    rewardCoins: number;
    claimed: boolean;
}

const DAILY_QUEST_TEMPLATES: readonly Omit<DailyQuestItem, 'progress' | 'claimed'>[] = [
    { id: 'q_chains', kind: 'chains_pulled', titleZh: '单局或累计点击 4 次连锁关键件', target: 4, rewardCoins: 80 },
    { id: 'q_fever', kind: 'fever_triggers', titleZh: '触发 2 次黄金时刻', target: 2, rewardCoins: 90 },
    { id: 'q_bins', kind: 'bins_cleared', titleZh: '达成 3 次分类收纳筐清空', target: 3, rewardCoins: 85 },
    { id: 'q_obs', kind: 'obstacles_broken', titleZh: '撕开胶带或震碎霜冻共 2 次', target: 2, rewardCoins: 90 },
    { id: 'q_wins', kind: 'levels_won', titleZh: '成功通关 2 关桌面整理', target: 2, rewardCoins: 100 },
    { id: 'q_combo', kind: 'max_combo', titleZh: '单局达成 10 连击以上', target: 10, rewardCoins: 95 },
];

export const DAILY_ALL_QUEST_BONUS_COINS = 160;

export interface TidyProfileV2 {
    currentLevel: number;
    highestLevel: number;
    coins: number;
    totalScore: number;
    totalStars: number;
    bestCombo: number;
    totalItemsTidied: number;
    muted: boolean;
    bgmEnabled: boolean;
    hapticsEnabled: boolean;
    winStreak: number;
    bestWinStreak: number;
    /** Quiet Adaptive Flow Assist (DDA): tracks retries on same level to prevent rage-quit walls! */
    consecutiveFailsOnLevel: number;
    lastFailedLevel: number;
    tutorialDone: boolean;
    // Daily Challenge (GDD §7.2 v1.3)
    dailyDateKey: string;
    dailyBestScore: number;
    dailyCleared: boolean;
    dailyGiftClaimedDate: string;
    // Cozy Room Decor & Themes
    unlockedThemes: DeskThemeId[];
    equippedTheme: DeskThemeId;
    autoRotateThemes: boolean;
    unlockedCompanions: Exclude<DeskCompanionId, 'none'>[];
    equippedCompanion: DeskCompanionId;
    // Clutter Codex
    codexCounts: Partial<Record<TidyItemType, number>>;
    claimedMilestones: string[];
    // v4.0 3-Slot Active Booster Loadout (pick any 3 from 6 boosters!)
    propLoadout: [PropKind, PropKind, PropKind];
    // v4.0 Daily Mini-Missions
    questDateKey: string;
    dailyQuests: DailyQuestItem[];
    dailyQuestBonusClaimed: boolean;
    eventsClearedCount: number;
    // Ethical IAA daily pacing counter
    adDayKey: string;
    adsWatchedToday: number;
}

export function getTodayKey(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
}

export function getDailySeedFromKey(dateKey: string): number {
    let h = 2166136261;
    for (let i = 0; i < dateKey.length; i++) {
        h ^= dateKey.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 20261212;
}

export function createDefaultProfileV2(): TidyProfileV2 {
    return {
        currentLevel: 1,
        highestLevel: 1,
        coins: 60,
        totalScore: 0,
        totalStars: 0,
        bestCombo: 0,
        totalItemsTidied: 0,
        muted: false,
        bgmEnabled: true,
        hapticsEnabled: true,
        winStreak: 0,
        bestWinStreak: 0,
        consecutiveFailsOnLevel: 0,
        lastFailedLevel: 0,
        tutorialDone: false,
        dailyDateKey: '',
        dailyBestScore: 0,
        dailyCleared: false,
        dailyGiftClaimedDate: '',
        unlockedThemes: ['warm_oak'],
        equippedTheme: 'warm_oak',
        autoRotateThemes: false,
        unlockedCompanions: [],
        equippedCompanion: 'none',
        codexCounts: {},
        claimedMilestones: [],
        propLoadout: ['xray', 'hold_clear', 'scatter'],
        questDateKey: '',
        dailyQuests: [],
        dailyQuestBonusClaimed: false,
        eventsClearedCount: 0,
        adDayKey: '',
        adsWatchedToday: 0,
    };
}

export function migrateProfileV2(raw: unknown): TidyProfileV2 {
    const def = createDefaultProfileV2();
    if (!raw || typeof raw !== 'object') return def;
    const p = raw as Partial<TidyProfileV2>;
    const validThemes = new Set<DeskThemeId>(ROOM_THEMES.map((t) => t.id));
    const unlockedThemes: DeskThemeId[] = Array.isArray(p.unlockedThemes)
        ? p.unlockedThemes.filter((t): t is DeskThemeId => validThemes.has(t as DeskThemeId))
        : ['warm_oak'];
    if (!unlockedThemes.includes('warm_oak')) unlockedThemes.unshift('warm_oak');

    const equippedTheme: DeskThemeId =
        p.equippedTheme && unlockedThemes.includes(p.equippedTheme) ? p.equippedTheme : 'warm_oak';

    const validComps = new Set<Exclude<DeskCompanionId, 'none'>>(DESK_COMPANIONS.map((c) => c.id));
    const unlockedCompanions: Array<Exclude<DeskCompanionId, 'none'>> = Array.isArray(p.unlockedCompanions)
        ? p.unlockedCompanions.filter((c): c is Exclude<DeskCompanionId, 'none'> =>
              validComps.has(c as Exclude<DeskCompanionId, 'none'>)
          )
        : [];
    const equippedCompanion: DeskCompanionId =
        p.equippedCompanion && p.equippedCompanion !== 'none' && unlockedCompanions.includes(p.equippedCompanion)
            ? p.equippedCompanion
            : 'none';

    const validProps = new Set<PropKind>(ALL_PROP_KINDS);
    let propLoadout: [PropKind, PropKind, PropKind] = ['xray', 'hold_clear', 'scatter'];
    if (Array.isArray(p.propLoadout) && p.propLoadout.length === 3) {
        const mapped = (p.propLoadout as string[]).map((k) => (k === 'vacuum' ? 'hold_clear' : k));
        const cleaned = mapped.filter((k): k is PropKind => validProps.has(k as PropKind));
        if (cleaned.length === 3 && new Set(cleaned).size === 3) {
            propLoadout = [cleaned[0], cleaned[1], cleaned[2]];
        }
    }

    return {
        currentLevel: Math.max(1, Number(p.currentLevel) || 1),
        highestLevel: Math.max(1, Number(p.highestLevel) || 1),
        coins: Math.max(0, Number(p.coins) || 0),
        totalScore: Math.max(0, Number(p.totalScore) || 0),
        totalStars: Math.max(0, Number(p.totalStars) || 0),
        bestCombo: Math.max(0, Number(p.bestCombo) || 0),
        totalItemsTidied: Math.max(0, Number(p.totalItemsTidied) || 0),
        muted: Boolean(p.muted),
        bgmEnabled: p.bgmEnabled !== undefined ? Boolean(p.bgmEnabled) : true,
        hapticsEnabled: p.hapticsEnabled !== undefined ? Boolean(p.hapticsEnabled) : true,
        winStreak: Math.max(0, Number(p.winStreak) || 0),
        bestWinStreak: Math.max(0, Number(p.bestWinStreak) || 0),
        consecutiveFailsOnLevel: Math.max(0, Number(p.consecutiveFailsOnLevel) || 0),
        lastFailedLevel: Math.max(0, Number(p.lastFailedLevel) || 0),
        tutorialDone: Boolean(p.tutorialDone),
        dailyDateKey: typeof p.dailyDateKey === 'string' ? p.dailyDateKey : '',
        dailyBestScore: Math.max(0, Number(p.dailyBestScore) || 0),
        dailyCleared: Boolean(p.dailyCleared),
        dailyGiftClaimedDate: typeof p.dailyGiftClaimedDate === 'string' ? p.dailyGiftClaimedDate : '',
        unlockedThemes,
        equippedTheme,
        autoRotateThemes: Boolean(p.autoRotateThemes),
        unlockedCompanions,
        equippedCompanion,
        codexCounts: p.codexCounts && typeof p.codexCounts === 'object' ? { ...p.codexCounts } : {},
        claimedMilestones: Array.isArray(p.claimedMilestones) ? p.claimedMilestones.filter((x) => typeof x === 'string') : [],
        propLoadout,
        questDateKey: typeof p.questDateKey === 'string' ? p.questDateKey : '',
        dailyQuests: Array.isArray(p.dailyQuests) ? p.dailyQuests.map((q) => ({ ...q })) : [],
        dailyQuestBonusClaimed: Boolean(p.dailyQuestBonusClaimed),
        eventsClearedCount: Math.max(0, Number(p.eventsClearedCount) || 0),
        adDayKey: typeof p.adDayKey === 'string' ? p.adDayKey : '',
        adsWatchedToday: Math.max(0, Number(p.adsWatchedToday) || 0),
    };
}

export function getUniqueCodexCount(profile: TidyProfileV2): number {
    let n = 0;
    for (const k of Object.keys(profile.codexCounts) as TidyItemType[]) {
        if ((profile.codexCounts[k] ?? 0) > 0) n++;
    }
    return n;
}

export function getActiveCompanionPerks(profile: TidyProfileV2): {
    bonusCoinsPct: number;
    bonusTimeSec: number;
    bonusFeverPct: number;
    chainFeverMult: number;
    comboDecayBonusSec: number;
    binClearBonusCoins: number;
    freePropEvery3Levels: boolean;
} {
    if (profile.equippedCompanion === 'none') {
        return {
            bonusCoinsPct: 0,
            bonusTimeSec: 0,
            bonusFeverPct: 0,
            chainFeverMult: 1,
            comboDecayBonusSec: 0,
            binClearBonusCoins: 0,
            freePropEvery3Levels: false,
        };
    }
    const spec = DESK_COMPANION_MAP[profile.equippedCompanion];
    return {
        bonusCoinsPct: spec.bonusCoinsPct,
        bonusTimeSec: spec.bonusTimeSec,
        bonusFeverPct: spec.bonusFeverPct,
        chainFeverMult: spec.chainFeverMult,
        comboDecayBonusSec: spec.comboDecayBonusSec,
        binClearBonusCoins: spec.binClearBonusCoins,
        freePropEvery3Levels: spec.freePropEvery3Levels,
    };
}

/** Equip any of the 6 boosters into the player's active 3-slot dock loadout cleanly (zero duplicates). */
export function equipPropToLoadout(profile: TidyProfileV2, prop: PropKind, slotIdx?: 0 | 1 | 2): boolean {
    const cur = profile.propLoadout;
    const existingIdx = cur.indexOf(prop);
    if (existingIdx >= 0) {
        if (slotIdx !== undefined && slotIdx !== existingIdx) {
            const tmp = cur[slotIdx];
            cur[slotIdx] = prop;
            cur[existingIdx] = tmp;
            return true;
        }
        return false;
    }
    const targetSlot = slotIdx ?? 2;
    cur[targetSlot] = prop;
    return true;
}

/** Deterministic daily 3-quest board (refreshes cleanly each calendar day). */
export function ensureDailyQuests(profile: TidyProfileV2, todayKey = getTodayKey()): DailyQuestItem[] {
    if (profile.questDateKey === todayKey && profile.dailyQuests.length === 3) {
        return profile.dailyQuests;
    }
    const seed = getDailySeedFromKey(todayKey);
    const total = DAILY_QUEST_TEMPLATES.length;
    const start = seed % total;
    const picked: DailyQuestItem[] = [];
    for (let i = 0; i < 3; i++) {
        const tpl = DAILY_QUEST_TEMPLATES[(start + i * 2) % total];
        picked.push({ ...tpl, progress: 0, claimed: false });
    }
    profile.questDateKey = todayKey;
    profile.dailyQuests = picked;
    profile.dailyQuestBonusClaimed = false;
    return picked;
}

export function recordQuestProgress(
    profile: TidyProfileV2,
    kind: DailyQuestKind,
    amount: number,
    isMaxMode = false,
    todayKey = getTodayKey()
): void {
    const list = ensureDailyQuests(profile, todayKey);
    for (let i = 0; i < list.length; i++) {
        const q = list[i];
        if (q.kind !== kind || q.claimed) continue;
        if (isMaxMode) {
            q.progress = Math.min(q.target, Math.max(q.progress, amount));
        } else {
            q.progress = Math.min(q.target, q.progress + amount);
        }
    }
}

export function claimDailyQuest(profile: TidyProfileV2, questId: string, todayKey = getTodayKey()): number {
    const list = ensureDailyQuests(profile, todayKey);
    const q = list.find((item) => item.id === questId);
    if (!q || q.claimed || q.progress < q.target) return 0;
    q.claimed = true;
    profile.coins += q.rewardCoins;
    return q.rewardCoins;
}

export function claimDailyAllQuestBonus(profile: TidyProfileV2, todayKey = getTodayKey()): number {
    const list = ensureDailyQuests(profile, todayKey);
    if (profile.dailyQuestBonusClaimed) return 0;
    if (!list.every((q) => q.claimed)) return 0;
    profile.dailyQuestBonusClaimed = true;
    profile.coins += DAILY_ALL_QUEST_BONUS_COINS;
    return DAILY_ALL_QUEST_BONUS_COINS;
}

export function hasClaimableDailyQuest(profile: TidyProfileV2, todayKey = getTodayKey()): boolean {
    const list = ensureDailyQuests(profile, todayKey);
    if (list.some((q) => !q.claimed && q.progress >= q.target)) return true;
    return !profile.dailyQuestBonusClaimed && list.every((q) => q.claimed);
}

export function buyOrEquipTheme(profile: TidyProfileV2, themeId: DeskThemeId): 'equipped' | 'bought' | 'insufficient' {
    if (profile.unlockedThemes.includes(themeId)) {
        profile.equippedTheme = themeId;
        profile.autoRotateThemes = false;
        return 'equipped';
    }
    const spec = ROOM_THEME_MAP[themeId];
    if (profile.coins < spec.costCoins) return 'insufficient';
    profile.coins -= spec.costCoins;
    profile.unlockedThemes.push(themeId);
    profile.equippedTheme = themeId;
    profile.autoRotateThemes = false;
    return 'bought';
}

export function buyOrEquipCompanion(
    profile: TidyProfileV2,
    compId: Exclude<DeskCompanionId, 'none'>
): 'equipped' | 'unequipped' | 'bought' | 'insufficient' {
    if (profile.unlockedCompanions.includes(compId)) {
        if (profile.equippedCompanion === compId) {
            profile.equippedCompanion = 'none';
            return 'unequipped';
        }
        profile.equippedCompanion = compId;
        return 'equipped';
    }
    const spec = DESK_COMPANION_MAP[compId];
    if (profile.coins < spec.costCoins) return 'insufficient';
    profile.coins -= spec.costCoins;
    profile.unlockedCompanions.push(compId);
    profile.equippedCompanion = compId;
    return 'bought';
}

export function claimCodexMilestone(profile: TidyProfileV2, milestoneId: string): number {
    if (profile.claimedMilestones.includes(milestoneId)) return 0;
    const ms = CODEX_MILESTONES.find((m) => m.id === milestoneId);
    if (!ms) return 0;
    if (getUniqueCodexCount(profile) < ms.requiredUnique) return 0;
    profile.claimedMilestones.push(milestoneId);
    profile.coins += ms.rewardCoins;
    return ms.rewardCoins;
}

export function claimDailyFreeGift(profile: TidyProfileV2, todayKey = getTodayKey()): number {
    if (profile.dailyGiftClaimedDate === todayKey) return 0;
    profile.dailyGiftClaimedDate = todayKey;
    const reward = 60;
    profile.coins += reward;
    return reward;
}

export type TidyAdPlacement =
    | 'prop_refill'
    | 'clutch_revive'
    | 'double_coins'
    | 'fever_headstart'
    | 'daily_bonus';

const MAX_REWARDED_ADS_PER_DAY = 18;

/**
 * Ethical, Player-First IAA Ad Manager (GDD §7.1):
 * - Zero forced interstitial spam; 100% opt-in high-value help (props, clutch rescue, 2x coins, headstart)
 * - Clean audio pause/resume hooks + daily anti-fatigue guard + graceful Web/Offline fallback
 */
export class ChainTidyAdManager {
    private readonly _platform: IPlatformAdapter;
    private readonly _onPauseAudio: () => void;
    private readonly _onResumeAudio: () => void;
    private _busy = false;

    constructor(platform: IPlatformAdapter, onPauseAudio: () => void, onResumeAudio: () => void) {
        this._platform = platform;
        this._onPauseAudio = onPauseAudio;
        this._onResumeAudio = onResumeAudio;
    }

    public get isBusy(): boolean {
        return this._busy;
    }

    public canWatchRewarded(profile: TidyProfileV2, todayKey = getTodayKey()): boolean {
        const count = profile.adDayKey === todayKey ? profile.adsWatchedToday : 0;
        return count < MAX_REWARDED_ADS_PER_DAY;
    }

    public getRemainingToday(profile: TidyProfileV2, todayKey = getTodayKey()): number {
        const count = profile.adDayKey === todayKey ? profile.adsWatchedToday : 0;
        return Math.max(0, MAX_REWARDED_ADS_PER_DAY - count);
    }

    public async requestReward(
        placement: TidyAdPlacement,
        profile: TidyProfileV2,
        todayKey = getTodayKey()
    ): Promise<'rewarded' | 'cancelled' | 'capped' | 'busy'> {
        if (this._busy) return 'busy';
        if (!this.canWatchRewarded(profile, todayKey)) return 'capped';

        const mapped: RewardAdPlacement =
            placement === 'clutch_revive'
                ? 'boss_continue'
                : placement === 'double_coins' || placement === 'daily_bonus'
                  ? 'run_double'
                  : 'overdrive_trial';

        this._busy = true;
        this._onPauseAudio();
        try {
            const ok = await this._platform.showRewardAd(mapped);
            if (ok) {
                if (profile.adDayKey !== todayKey) {
                    profile.adDayKey = todayKey;
                    profile.adsWatchedToday = 0;
                }
                profile.adsWatchedToday++;
                return 'rewarded';
            }
            return 'cancelled';
        } catch {
            return 'cancelled';
        } finally {
            this._busy = false;
            this._onResumeAudio();
        }
    }
}
