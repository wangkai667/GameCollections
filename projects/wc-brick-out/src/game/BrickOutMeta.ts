/**
 * 《积木滑出局：Brick Out》 — Meta Progression, Artisan Workshop Themes, Codex, Daily Quests & Dual-End IAA Manager.
 * Strictly zero Laya dependency for 100% headless Node unit testing.
 */

import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { BoosterKind, BRICK_RULES } from './BrickOutConfig';

export type WorkshopThemeId =
    | 'lego_midnight'
    | 'walnut_brass'
    | 'nordic_oak'
    | 'emerald_atelier'
    | 'obsidian_star'
    | 'sakura_hinoki';

export type BrickFinishId = 'lego_stud' | 'satin_wood' | 'amber_glaze' | 'ivory_enamel' | 'royal_gilt';

export type CodexEntryId =
    | 'cube_1x1'
    | 'bar_1x2'
    | 'beam_1x3'
    | 'corner_l3'
    | 'heavy_2x2'
    | 'stone_pillar'
    | 'ice_crystal'
    | 'brass_key_lock'
    | 'segmented_gate'
    | 'slide_rail';

export type DailyQuestId = 'clear_bricks' | 'chokepoint_bursts' | 'win_levels';

export type BrickAdPlacement = 'revive_plus3' | 'double_coins' | 'booster_refill' | 'headstart_flow';

export interface WorkshopThemeSpec {
    id: WorkshopThemeId;
    nameZh: string;
    subtitleZh: string;
    priceCoins: number;
    perkZh: string;
    bonusStartFlow: number;
    bonusCoinPct: number;
    backdropTop: string;
    backdropBot: string;
    boardFrameOuter: string;
    boardFrameInner: string;
    boardWellBg: string;
    cellEven: string;
    cellOdd: string;
    brassAccent: string;
    brassLight: string;
    panelTop: string;
    panelBot: string;
}

export const WORKSHOP_THEMES: readonly WorkshopThemeSpec[] = [
    {
        id: 'lego_midnight',
        nameZh: '星夜乐高工坊',
        subtitleZh: '旗舰高对比深空蓝曜底板与鎏金粉碎框',
        priceCoins: 0,
        perkZh: '高对比立体凸粒旗舰默认棋匣',
        bonusStartFlow: 0,
        bonusCoinPct: 0,
        backdropTop: '#16204A',
        backdropBot: '#070B1E',
        boardFrameOuter: '#253166',
        boardFrameInner: '#3B4B8E',
        boardWellBg: '#0E1330',
        cellEven: '#171F4A',
        cellOdd: '#13193F',
        brassAccent: '#DEB668',
        brassLight: '#FFF0C4',
        panelTop: '#1B2652',
        panelBot: '#0E1430',
    },
    {
        id: 'walnut_brass',
        nameZh: '经典胡桃鎏金',
        subtitleZh: '百年木工坊深胡桃棋匣与拉丝古铜',
        priceCoins: 0,
        perkZh: '免费双生典藏木匣',
        bonusStartFlow: 0,
        bonusCoinPct: 0,
        backdropTop: '#241711',
        backdropBot: '#120B08',
        boardFrameOuter: '#3B261B',
        boardFrameInner: '#563827',
        boardWellBg: '#1B120D',
        cellEven: '#281B14',
        cellOdd: '#231711',
        brassAccent: '#D9AE62',
        brassLight: '#F6DCA0',
        panelTop: '#2D1E16',
        panelBot: '#1A110C',
    },
    {
        id: 'nordic_oak',
        nameZh: '北欧暖橡阳光',
        subtitleZh: '午后暖阳白橡木桌与香槟金铆钉',
        priceCoins: 180,
        perkZh: '开局初始流光能量 +8%',
        bonusStartFlow: 8,
        bonusCoinPct: 0,
        backdropTop: '#312319',
        backdropBot: '#1A120C',
        boardFrameOuter: '#5E412B',
        boardFrameInner: '#7A563B',
        boardWellBg: '#271B13',
        cellEven: '#38271B',
        cellOdd: '#312217',
        brassAccent: '#E7BE74',
        brassLight: '#FFF0C2',
        panelTop: '#3A281C',
        panelBot: '#211610',
    },
    {
        id: 'emerald_atelier',
        nameZh: '翡翠博物棋盘',
        subtitleZh: '皇家绿绒镶铜典藏解谜木匣',
        priceCoins: 260,
        perkZh: '通关结算金币收益 +10%',
        bonusStartFlow: 5,
        bonusCoinPct: 10,
        backdropTop: '#122620',
        backdropBot: '#091411',
        boardFrameOuter: '#1D3B32',
        boardFrameInner: '#295246',
        boardWellBg: '#0E1F1A',
        cellEven: '#162E27',
        cellOdd: '#122721',
        brassAccent: '#DFB668',
        brassLight: '#F9E3AE',
        panelTop: '#18322A',
        panelBot: '#0D1C18',
    },
    {
        id: 'obsidian_star',
        nameZh: '星夜曜石棋局',
        subtitleZh: '深海蓝曜石与星盘鎏金导轨',
        priceCoins: 340,
        perkZh: '开局流光 +12% · 金币 +10%',
        bonusStartFlow: 12,
        bonusCoinPct: 10,
        backdropTop: '#172136',
        backdropBot: '#0B101C',
        boardFrameOuter: '#22304D',
        boardFrameInner: '#30436B',
        boardWellBg: '#101726',
        cellEven: '#182338',
        cellOdd: '#141D30',
        brassAccent: '#E2B86B',
        brassLight: '#FCE5B1',
        panelTop: '#1E2B45',
        panelBot: '#111829',
    },
    {
        id: 'sakura_hinoki',
        nameZh: '樱花桧木和匣',
        subtitleZh: '京都桧木清香配玫瑰暖铜细工',
        priceCoins: 420,
        perkZh: '开局流光 +15% · 金币 +15%',
        bonusStartFlow: 15,
        bonusCoinPct: 15,
        backdropTop: '#2E1B22',
        backdropBot: '#170D11',
        boardFrameOuter: '#4D2D37',
        boardFrameInner: '#693E4C',
        boardWellBg: '#201217',
        cellEven: '#301C23',
        cellOdd: '#29171E',
        brassAccent: '#E8B49A',
        brassLight: '#FFE1D1',
        panelTop: '#382129',
        panelBot: '#201217',
    },
];

export const WORKSHOP_THEME_MAP: Record<WorkshopThemeId, WorkshopThemeSpec> = {
    lego_midnight: WORKSHOP_THEMES[0],
    walnut_brass: WORKSHOP_THEMES[1],
    nordic_oak: WORKSHOP_THEMES[2],
    emerald_atelier: WORKSHOP_THEMES[3],
    obsidian_star: WORKSHOP_THEMES[4],
    sakura_hinoki: WORKSHOP_THEMES[5],
};

export interface BrickFinishSpec {
    id: BrickFinishId;
    nameZh: string;
    descZh: string;
    priceCoins: number;
    glossAlpha: number;
    woodGrainAlpha: number;
    giltInlay: boolean;
    hasLegoStuds: boolean;
}

export const BRICK_FINISHES: readonly BrickFinishSpec[] = [
    {
        id: 'lego_stud',
        nameZh: '经典立体凸粒',
        descZh: '高饱和 3D 塑胶圆凸粒与高光倒角（原版触感）',
        priceCoins: 0,
        glossAlpha: 0.34,
        woodGrainAlpha: 0.0,
        giltInlay: false,
        hasLegoStuds: true,
    },
    {
        id: 'satin_wood',
        nameZh: '温润缎木',
        descZh: '细腻天然木纹与柔和缎面反光',
        priceCoins: 0,
        glossAlpha: 0.24,
        woodGrainAlpha: 0.14,
        giltInlay: false,
        hasLegoStuds: false,
    },
    {
        id: 'amber_glaze',
        nameZh: '琉璃琥珀凸粒',
        descZh: '果冻高透双层清漆凸粒与亮边反光',
        priceCoins: 160,
        glossAlpha: 0.46,
        woodGrainAlpha: 0.0,
        giltInlay: false,
        hasLegoStuds: true,
    },
    {
        id: 'ivory_enamel',
        nameZh: '象牙珐琅',
        descZh: '温润骨瓷凸粒配鎏金方向浮雕',
        priceCoins: 240,
        glossAlpha: 0.36,
        woodGrainAlpha: 0.0,
        giltInlay: true,
        hasLegoStuds: true,
    },
    {
        id: 'royal_gilt',
        nameZh: '皇家黑金凸粒',
        descZh: '璀璨鎏金内嵌箭头与高光凸粒细工',
        priceCoins: 360,
        glossAlpha: 0.4,
        woodGrainAlpha: 0.06,
        giltInlay: true,
        hasLegoStuds: true,
    },
];

export interface CodexEntrySpec {
    id: CodexEntryId;
    nameZh: string;
    categoryZh: '积木造型' | '棋盘机关';
    descZh: string;
    accentHex: string;
}

export const CODEX_ENTRIES: readonly CodexEntrySpec[] = [
    { id: 'cube_1x1', nameZh: '方印单块 (1×1)', categoryZh: '积木造型', descZh: '轻巧灵活的单格积木，常作为破局第一手突破口。', accentHex: '#42E695' },
    { id: 'bar_1x2', nameZh: '双格短梁 (1×2)', categoryZh: '积木造型', descZh: '横纵成对咬合的基础滑块，构建双层阶梯锁链。', accentHex: '#4CC2FF' },
    { id: 'beam_1x3', nameZh: '三格重梁 (1×3)', categoryZh: '积木造型', descZh: '横跨半座棋盘的咽喉核心，拔除后往往触发大片连消。', accentHex: '#FF6B6B' },
    { id: 'corner_l3', nameZh: '鲁班拐角 (L-3)', categoryZh: '积木造型', descZh: '凹角包夹异色积木，最易制造 1 格边角微差遮挡。', accentHex: '#FFD447' },
    { id: 'heavy_2x2', nameZh: '四方重印 (2×2)', categoryZh: '积木造型', descZh: '需双列通道同时净空方可滑出的重型镇盘积木。', accentHex: '#C084FC' },
    { id: 'stone_pillar', nameZh: '黑曜石柱', categoryZh: '棋盘机关', descZh: '锚死于棋盘的永久障碍，迫使玩家绕道剥离。', accentHex: '#94A3B8' },
    { id: 'ice_crystal', nameZh: '寒晶冰封', categoryZh: '棋盘机关', descZh: '场上每滑出 1 块积木消融 1 层，归零瞬间破冰觉醒。', accentHex: '#38BDF8' },
    { id: 'brass_key_lock', nameZh: '铜钥与铁锁', categoryZh: '棋盘机关', descZh: '滑出嵌钥积木后飞钥断链，解开深层核心锁扣。', accentHex: '#FBBF24' },
    { id: 'segmented_gate', nameZh: '黄铜分段门', categoryZh: '棋盘机关', descZh: '边界局部由黄铜实墙封堵，宽砖须全截面吻合门槽。', accentHex: '#F97316' },
    { id: 'slide_rail', nameZh: '滑停导轨砖', categoryZh: '棋盘机关', descZh: '受阻时沿导轨滑行并停靠在障碍前，主动腾出侧翼通道。', accentHex: '#34D399' },
];

export interface CodexMilestoneSpec {
    id: string;
    requiredCount: number;
    rewardCoins: number;
    titleZh: string;
}

export const CODEX_MILESTONES: readonly CodexMilestoneSpec[] = [
    { id: 'codex_3', requiredCount: 3, rewardCoins: 80, titleZh: '初识木艺 (3/10)' },
    { id: 'codex_6', requiredCount: 6, rewardCoins: 150, titleZh: '机关巧匠 (6/10)' },
    { id: 'codex_10', requiredCount: 10, rewardCoins: 280, titleZh: '博物宗师 (10/10)' },
];

export interface DailyQuestState {
    id: DailyQuestId;
    titleZh: string;
    target: number;
    progress: number;
    rewardCoins: number;
    claimed: boolean;
}

export const DAILY_ALL_QUEST_BONUS_COINS = 100;
export const DAILY_FREE_GIFT_COINS = 60;

export interface BrickOutProfileV1 {
    version: 1;
    currentLevel: number;
    highestLevelCleared: number;
    coins: number;
    boosters: Record<BoosterKind, number>;
    winStreak: number;
    bestCombo: number;
    totalBricksCleared: number;
    totalChokepointBursts: number;
    muted: boolean;
    bgmEnabled: boolean;
    hapticsEnabled: boolean;
    tutorialDone: boolean;
    equippedTheme: WorkshopThemeId;
    unlockedThemes: WorkshopThemeId[];
    equippedFinish: BrickFinishId;
    unlockedFinishes: BrickFinishId[];
    codexCounts: Record<CodexEntryId, number>;
    claimedCodexMilestones: string[];
    dailyBestByDate: Record<string, number>;
    dailyGiftClaimDate: string;
    dailyQuestsDate: string;
    dailyQuests: DailyQuestState[];
    dailyAllBonusClaimed: boolean;
    adsWatchedDate: string;
    adsWatchedToday: number;
    lastFailedLevelId: number;
    consecutiveFailsOnLevel: number;
}

export function getTodayDateKey(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
}

export function createDefaultDailyQuests(): DailyQuestState[] {
    return [
        { id: 'clear_bricks', titleZh: '累计滑出 35 块彩木积木', target: 35, progress: 0, rewardCoins: 55, claimed: false },
        { id: 'chokepoint_bursts', titleZh: '触发 3 次咽喉破局爆发', target: 3, progress: 0, rewardCoins: 65, claimed: false },
        { id: 'win_levels', titleZh: '成功通关 3 局任意棋局', target: 3, progress: 0, rewardCoins: 80, claimed: false },
    ];
}

export function createDefaultProfile(): BrickOutProfileV1 {
    return {
        version: 1,
        currentLevel: 1,
        highestLevelCleared: 0,
        coins: 120,
        boosters: {
            hint: 3,
            hammer: 2,
            sweep: 2,
        },
        winStreak: 0,
        bestCombo: 0,
        totalBricksCleared: 0,
        totalChokepointBursts: 0,
        muted: false,
        bgmEnabled: true,
        hapticsEnabled: true,
        tutorialDone: false,
        equippedTheme: 'lego_midnight',
        unlockedThemes: ['lego_midnight', 'walnut_brass'],
        equippedFinish: 'lego_stud',
        unlockedFinishes: ['lego_stud', 'satin_wood'],
        codexCounts: {
            cube_1x1: 0,
            bar_1x2: 0,
            beam_1x3: 0,
            corner_l3: 0,
            heavy_2x2: 0,
            stone_pillar: 0,
            ice_crystal: 0,
            brass_key_lock: 0,
            segmented_gate: 0,
            slide_rail: 0,
        },
        claimedCodexMilestones: [],
        dailyBestByDate: {},
        dailyGiftClaimDate: '',
        dailyQuestsDate: getTodayDateKey(),
        dailyQuests: createDefaultDailyQuests(),
        dailyAllBonusClaimed: false,
        adsWatchedDate: getTodayDateKey(),
        adsWatchedToday: 0,
        lastFailedLevelId: 0,
        consecutiveFailsOnLevel: 0,
    };
}

export function migrateBrickProfile(raw: unknown): BrickOutProfileV1 {
    const def = createDefaultProfile();
    if (!raw || typeof raw !== 'object') return def;
    const src = raw as Partial<BrickOutProfileV1>;

    const num = (v: unknown, fallback: number, min = 0): number =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fallback;

    const validTheme = (t: unknown): t is WorkshopThemeId =>
        typeof t === 'string' && WORKSHOP_THEMES.some((w) => w.id === t);
    const validFinish = (f: unknown): f is BrickFinishId =>
        typeof f === 'string' && BRICK_FINISHES.some((b) => b.id === f);

    const unlockedThemes: WorkshopThemeId[] = Array.isArray(src.unlockedThemes)
        ? src.unlockedThemes.filter(validTheme)
        : ['lego_midnight', 'walnut_brass'];
    if (!unlockedThemes.includes('lego_midnight')) unlockedThemes.unshift('lego_midnight');
    if (!unlockedThemes.includes('walnut_brass')) unlockedThemes.push('walnut_brass');

    const unlockedFinishes: BrickFinishId[] = Array.isArray(src.unlockedFinishes)
        ? src.unlockedFinishes.filter(validFinish)
        : ['lego_stud', 'satin_wood'];
    if (!unlockedFinishes.includes('lego_stud')) unlockedFinishes.unshift('lego_stud');
    if (!unlockedFinishes.includes('satin_wood')) unlockedFinishes.push('satin_wood');

    const codexCounts = { ...def.codexCounts };
    if (src.codexCounts && typeof src.codexCounts === 'object') {
        for (const entry of CODEX_ENTRIES) {
            const val = (src.codexCounts as Record<string, unknown>)[entry.id];
            codexCounts[entry.id] = num(val, 0);
        }
    }

    return {
        version: 1,
        currentLevel: num(src.currentLevel, 1, 1),
        highestLevelCleared: num(src.highestLevelCleared, 0),
        coins: num(src.coins, def.coins),
        boosters: {
            hint: num(src.boosters?.hint, def.boosters.hint),
            hammer: num(src.boosters?.hammer, def.boosters.hammer),
            sweep: num(src.boosters?.sweep, def.boosters.sweep),
        },
        winStreak: num(src.winStreak, 0),
        bestCombo: num(src.bestCombo, 0),
        totalBricksCleared: num(src.totalBricksCleared, 0),
        totalChokepointBursts: num(src.totalChokepointBursts, 0),
        muted: typeof src.muted === 'boolean' ? src.muted : false,
        bgmEnabled: typeof src.bgmEnabled === 'boolean' ? src.bgmEnabled : true,
        hapticsEnabled: typeof src.hapticsEnabled === 'boolean' ? src.hapticsEnabled : true,
        tutorialDone: typeof src.tutorialDone === 'boolean' ? src.tutorialDone : false,
        equippedTheme: validTheme(src.equippedTheme) && unlockedThemes.includes(src.equippedTheme)
            ? src.equippedTheme
            : 'lego_midnight',
        unlockedThemes,
        equippedFinish: validFinish(src.equippedFinish) && unlockedFinishes.includes(src.equippedFinish)
            ? src.equippedFinish
            : 'lego_stud',
        unlockedFinishes,
        codexCounts,
        claimedCodexMilestones: Array.isArray(src.claimedCodexMilestones)
            ? src.claimedCodexMilestones.filter((s): s is string => typeof s === 'string')
            : [],
        dailyBestByDate:
            src.dailyBestByDate && typeof src.dailyBestByDate === 'object'
                ? { ...(src.dailyBestByDate as Record<string, number>) }
                : {},
        dailyGiftClaimDate: typeof src.dailyGiftClaimDate === 'string' ? src.dailyGiftClaimDate : '',
        dailyQuestsDate: typeof src.dailyQuestsDate === 'string' ? src.dailyQuestsDate : def.dailyQuestsDate,
        dailyQuests: Array.isArray(src.dailyQuests) && src.dailyQuests.length === 3 ? src.dailyQuests : def.dailyQuests,
        dailyAllBonusClaimed: typeof src.dailyAllBonusClaimed === 'boolean' ? src.dailyAllBonusClaimed : false,
        adsWatchedDate: typeof src.adsWatchedDate === 'string' ? src.adsWatchedDate : def.adsWatchedDate,
        adsWatchedToday: num(src.adsWatchedToday, 0),
        lastFailedLevelId: num(src.lastFailedLevelId, 0),
        consecutiveFailsOnLevel: num(src.consecutiveFailsOnLevel, 0),
    };
}

export function ensureDailyQuestsFresh(profile: BrickOutProfileV1, dateKey = getTodayDateKey()): void {
    if (profile.dailyQuestsDate !== dateKey || profile.dailyQuests.length !== 3) {
        profile.dailyQuestsDate = dateKey;
        profile.dailyQuests = createDefaultDailyQuests();
        profile.dailyAllBonusClaimed = false;
    }
}

export function advanceDailyQuest(profile: BrickOutProfileV1, id: DailyQuestId, delta: number, dateKey = getTodayDateKey()): void {
    ensureDailyQuestsFresh(profile, dateKey);
    const q = profile.dailyQuests.find((it) => it.id === id);
    if (q && !q.claimed) {
        q.progress = Math.min(q.target, q.progress + Math.max(0, delta));
    }
}

export function claimDailyQuestReward(profile: BrickOutProfileV1, id: DailyQuestId): number {
    const q = profile.dailyQuests.find((it) => it.id === id);
    if (!q || q.claimed || q.progress < q.target) return 0;
    q.claimed = true;
    profile.coins += q.rewardCoins;
    return q.rewardCoins;
}

export function claimDailyAllQuestsBonus(profile: BrickOutProfileV1): number {
    if (profile.dailyAllBonusClaimed) return 0;
    if (!profile.dailyQuests.every((q) => q.claimed)) return 0;
    profile.dailyAllBonusClaimed = true;
    profile.coins += DAILY_ALL_QUEST_BONUS_COINS;
    return DAILY_ALL_QUEST_BONUS_COINS;
}

export function claimDailyFreeGift(profile: BrickOutProfileV1, dateKey = getTodayDateKey()): number {
    if (profile.dailyGiftClaimDate === dateKey) return 0;
    profile.dailyGiftClaimDate = dateKey;
    profile.coins += DAILY_FREE_GIFT_COINS;
    return DAILY_FREE_GIFT_COINS;
}

export function buyOrEquipWorkshopTheme(
    profile: BrickOutProfileV1,
    themeId: WorkshopThemeId
): 'equipped' | 'bought' | 'insufficient' {
    const spec = WORKSHOP_THEME_MAP[themeId];
    if (!spec) return 'insufficient';
    if (profile.unlockedThemes.includes(themeId)) {
        profile.equippedTheme = themeId;
        return 'equipped';
    }
    if (profile.coins < spec.priceCoins) return 'insufficient';
    profile.coins -= spec.priceCoins;
    profile.unlockedThemes.push(themeId);
    profile.equippedTheme = themeId;
    return 'bought';
}

export function buyOrEquipBrickFinish(
    profile: BrickOutProfileV1,
    finishId: BrickFinishId
): 'equipped' | 'bought' | 'insufficient' {
    const spec = BRICK_FINISHES.find((f) => f.id === finishId);
    if (!spec) return 'insufficient';
    if (profile.unlockedFinishes.includes(finishId)) {
        profile.equippedFinish = finishId;
        return 'equipped';
    }
    if (profile.coins < spec.priceCoins) return 'insufficient';
    profile.coins -= spec.priceCoins;
    profile.unlockedFinishes.push(finishId);
    profile.equippedFinish = finishId;
    return 'bought';
}

export function getUnlockedCodexCount(profile: BrickOutProfileV1): number {
    let count = 0;
    for (const entry of CODEX_ENTRIES) {
        if ((profile.codexCounts[entry.id] ?? 0) > 0) count++;
    }
    return count;
}

export function claimCodexMilestone(profile: BrickOutProfileV1, milestoneId: string): number {
    if (profile.claimedCodexMilestones.includes(milestoneId)) return 0;
    const ms = CODEX_MILESTONES.find((m) => m.id === milestoneId);
    if (!ms) return 0;
    if (getUnlockedCodexCount(profile) < ms.requiredCount) return 0;
    profile.claimedCodexMilestones.push(milestoneId);
    profile.coins += ms.rewardCoins;
    return ms.rewardCoins;
}

export function hasAnyClaimableMetaReward(profile: BrickOutProfileV1, dateKey = getTodayDateKey()): {
    dailyGift: boolean;
    quests: boolean;
    codex: boolean;
} {
    ensureDailyQuestsFresh(profile, dateKey);
    const dailyGift = profile.dailyGiftClaimDate !== dateKey;
    const quests =
        profile.dailyQuests.some((q) => !q.claimed && q.progress >= q.target) ||
        (!profile.dailyAllBonusClaimed && profile.dailyQuests.every((q) => q.claimed));
    const unlocked = getUnlockedCodexCount(profile);
    const codex = CODEX_MILESTONES.some(
        (m) => unlocked >= m.requiredCount && !profile.claimedCodexMilestones.includes(m.id)
    );
    return { dailyGift, quests, codex };
}

/**
 * Dual-End Decoupled IAA Ad & Steam-Premium Reward Manager (`AGENT.md` §4).
 * - Pauses/resumes game audio cleanly around ad playback
 * - Enforces daily anti-fatigue cap (18 ads/day)
 * - In `steam-premium` (`!platform.supportsRewardAd`), never displays ads
 */
export class BrickOutAdManager {
    private readonly _platform: IPlatformAdapter;
    private readonly _onPauseAudio: () => void;
    private readonly _onResumeAudio: () => void;
    private _busy = false;

    constructor(platform: IPlatformAdapter, onPauseAudio: () => void, onResumeAudio: () => void) {
        this._platform = platform;
        this._onPauseAudio = onPauseAudio;
        this._onResumeAudio = onResumeAudio;
    }

    public get isSteamPremium(): boolean {
        return this._platform.defaultMode === 'steam-premium' || !this._platform.supportsRewardAd;
    }

    public async requestRewardAd(
        placement: BrickAdPlacement,
        profile: BrickOutProfileV1,
        dateKey = getTodayDateKey()
    ): Promise<'rewarded' | 'cancelled' | 'capped' | 'busy' | 'unsupported'> {
        if (this._busy) return 'busy';
        if (this.isSteamPremium) return 'unsupported';

        if (profile.adsWatchedDate !== dateKey) {
            profile.adsWatchedDate = dateKey;
            profile.adsWatchedToday = 0;
        }
        if (profile.adsWatchedToday >= BRICK_RULES.dailyAdCap) {
            return 'capped';
        }

        this._busy = true;
        this._onPauseAudio();
        try {
            const platformSlot =
                placement === 'double_coins'
                    ? 'run_double'
                    : placement === 'revive_plus3'
                      ? 'boss_continue'
                      : 'overdrive_trial';
            const ok = await this._platform.showRewardAd(platformSlot);
            if (ok) {
                profile.adsWatchedToday++;
                return 'rewarded';
            }
            return 'cancelled';
        } catch {
            return 'cancelled';
        } finally {
            this._onResumeAudio();
            this._busy = false;
        }
    }
}
