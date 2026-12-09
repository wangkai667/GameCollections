/**
 * Commercial Meta Systems for 《彩虹引力画线 / Rainbow Orbit Draw》:
 * - 4 Unlockable Buddy Cosmetic Themes (Hat, Verlet Rainbow Cape, Aura & Trail Palettes)
 * - 12 Unlockable Milestones / Steam & TapTap Achievements
 * - Deterministic Style Grade Evaluator (B -> A -> S -> S+)
 * - Persisted User Settings (BGM/SFX Volumes, Screen Shake, Haptics, Quality Tier, ZH/EN Language)
 * - 3-Tier Sliding-Window FPS Auto-Quality Guard (game-feel-polish §6.4)
 *
 * Pure TypeScript (zero Laya dependency) for deterministic headless testing!
 */

import type { OrbitLang } from './OrbitLocale';

export type BuddyThemeId = 'classic' | 'sakura' | 'aurora' | 'celestial';
export type QualitySetting = 'auto' | 'high' | 'medium' | 'low';
export type EffectiveQuality = 'high' | 'medium' | 'low';
export type OrbitStyleGrade = 'S+' | 'S' | 'A' | 'B';

export interface BuddyThemeSpec {
    readonly id: BuddyThemeId;
    readonly nameZh: string;
    readonly nameEn: string;
    readonly unlockHintZh: string;
    readonly unlockHintEn: string;
    readonly reqTotalStars: number;
    readonly reqTotalCrowns: number;
    readonly bodyFill: string;
    readonly bodyShadeA: string;
    readonly bodyShadeB: string;
    readonly footFill: string;
    readonly hatFill: string;
    readonly hatBrimFill: string;
    readonly hatHighlight: string;
    readonly hatShadow: string;
    readonly hatStarCol: string;
    readonly capeBands: readonly [string, string, string];
    readonly capeTrim: string;
    readonly trailStops: readonly [string, string, string, string];
    readonly auraCol: string;
}

export const BUDDY_THEMES: readonly BuddyThemeSpec[] = [
    {
        id: 'classic',
        nameZh: '星云小法师',
        nameEn: 'Star-Cloud Mage',
        unlockHintZh: '初始自带',
        unlockHintEn: 'Default',
        reqTotalStars: 0,
        reqTotalCrowns: 0,
        bodyFill: '#FFFBF0',
        bodyShadeA: '#FDE2D2',
        bodyShadeB: '#E9D5FF',
        footFill: '#FBC5B8',
        hatFill: '#4F46E5',
        hatBrimFill: '#4338CA',
        hatHighlight: '#818CF8',
        hatShadow: '#312E81',
        hatStarCol: '#FDE047',
        capeBands: ['#7DD3FC', '#A5B4FC', '#F9A8D4'],
        capeTrim: '#FDE047',
        trailStops: ['#7DD3FC', '#A5B4FC', '#F9A8D4', '#FDE047'],
        auraCol: '#E0E7FF',
    },
    {
        id: 'sakura',
        nameZh: '樱云甜梦',
        nameEn: 'Sakura Dream',
        unlockHintZh: '累计 12 颗星星解锁',
        unlockHintEn: 'Unlock at 12 Stars',
        reqTotalStars: 12,
        reqTotalCrowns: 0,
        bodyFill: '#FFF5F7',
        bodyShadeA: '#FBCFE8',
        bodyShadeB: '#FDE68A',
        footFill: '#F9A8D4',
        hatFill: '#DB2777',
        hatBrimFill: '#BE185D',
        hatHighlight: '#F472B6',
        hatShadow: '#9D174D',
        hatStarCol: '#FEF08A',
        capeBands: ['#FBCFE8', '#F9A8D4', '#FEF08A'],
        capeTrim: '#FFFFFF',
        trailStops: ['#FDA4AF', '#F9A8D4', '#FDE68A', '#FFFBEB'],
        auraCol: '#FCE7F3',
    },
    {
        id: 'aurora',
        nameZh: '极光薄荷',
        nameEn: 'Mint Aurora',
        unlockHintZh: '累计 30 星或 5 皇冠解锁',
        unlockHintEn: '30 Stars or 5 Crowns',
        reqTotalStars: 30,
        reqTotalCrowns: 5,
        bodyFill: '#F0FDFA',
        bodyShadeA: '#CCFBF1',
        bodyShadeB: '#BAE6FD',
        footFill: '#6EE7B7',
        hatFill: '#0D9488',
        hatBrimFill: '#0F766E',
        hatHighlight: '#5EEAD4',
        hatShadow: '#115E59',
        hatStarCol: '#A5F3FC',
        capeBands: ['#5EEAD4', '#38BDF8', '#A78BFA'],
        capeTrim: '#CCFBF1',
        trailStops: ['#5EEAD4', '#38BDF8', '#818CF8', '#E0F2FE'],
        auraCol: '#CCFBF1',
    },
    {
        id: 'celestial',
        nameZh: '圣星金冕',
        nameEn: 'Royal Celestial',
        unlockHintZh: '累计 60 星或 12 皇冠解锁',
        unlockHintEn: '60 Stars or 12 Crowns',
        reqTotalStars: 60,
        reqTotalCrowns: 12,
        bodyFill: '#FFFDF2',
        bodyShadeA: '#FEF08A',
        bodyShadeB: '#DDD6FE',
        footFill: '#FCD34D',
        hatFill: '#B45309',
        hatBrimFill: '#92400E',
        hatHighlight: '#FACC15',
        hatShadow: '#78350F',
        hatStarCol: '#FFFFFF',
        capeBands: ['#FDE047', '#FB923C', '#C084FC'],
        capeTrim: '#FFFFFF',
        trailStops: ['#FEF08A', '#FACC15', '#F472B6', '#C084FC'],
        auraCol: '#FEF9C3',
    },
];

export function getBuddyTheme(id: BuddyThemeId): BuddyThemeSpec {
    return BUDDY_THEMES.find((t) => t.id === id) ?? BUDDY_THEMES[0];
}

export function isBuddyThemeUnlocked(theme: BuddyThemeSpec, totalStars: number, totalCrowns: number): boolean {
    if (theme.reqTotalStars <= 0 && theme.reqTotalCrowns <= 0) return true;
    if (theme.reqTotalCrowns > 0) {
        return totalStars >= theme.reqTotalStars || totalCrowns >= theme.reqTotalCrowns;
    }
    return totalStars >= theme.reqTotalStars;
}

export type OrbitAchievementId =
    | 'first_flight'
    | 'perfect_three'
    | 'par_artist'
    | 'graze_master'
    | 'portal_hopper'
    | 'cloud_acrobat'
    | 'zero_ink_zen'
    | 'speed_comet'
    | 'chapter_one'
    | 'endless_10'
    | 'endless_25'
    | 'daily_hero';

export interface OrbitAchievementSpec {
    readonly id: OrbitAchievementId;
    readonly nameZh: string;
    readonly nameEn: string;
    readonly descZh: string;
    readonly descEn: string;
    readonly accent: string;
    readonly icon: 'star' | 'crown' | 'portal' | 'bounce' | 'boost' | 'sun';
}

export const ORBIT_ACHIEVEMENTS: readonly OrbitAchievementSpec[] = [
    {
        id: 'first_flight',
        nameZh: '初次归星',
        nameEn: 'First Orbit',
        descZh: '首次带星云小云团成功着陆暖黄星球',
        descEn: 'Complete your first orbit landing.',
        accent: '#10B981',
        icon: 'star',
    },
    {
        id: 'perfect_three',
        nameZh: '满星画师',
        nameEn: 'Triple Star',
        descZh: '单关收集全部 3 颗星星并着陆',
        descEn: 'Clear a stage with all 3 stars.',
        accent: '#F59E0B',
        icon: 'star',
    },
    {
        id: 'par_artist',
        nameZh: '精省大师',
        nameEn: 'PAR Economist',
        descZh: '剩余星墨达到皇冠线赢得精墨皇冠',
        descEn: 'Earn a PAR Ink Mastery Crown.',
        accent: '#D97706',
        icon: 'crown',
    },
    {
        id: 'graze_master',
        nameZh: '擦晶惊鸿',
        nameEn: 'Crystal Grazer',
        descZh: '单次飞行贴身擦过紫晶石并安然着陆',
        descEn: 'Clear a stage after a daring crystal graze.',
        accent: '#EC4899',
        icon: 'boost',
    },
    {
        id: 'portal_hopper',
        nameZh: '星门旅者',
        nameEn: 'Wormhole Hopper',
        descZh: '穿越虫洞星门并成功抵达终点星球',
        descEn: 'Teleport through a wormhole and land.',
        accent: '#8B5CF6',
        icon: 'portal',
    },
    {
        id: 'cloud_acrobat',
        nameZh: '粉云杂技师',
        nameEn: 'Cloud Acrobat',
        descZh: '借弹性粉云或弹力垫完成 2 次以上弹跳通关',
        descEn: 'Land after 2+ strong bounces in one flight.',
        accent: '#F472B6',
        icon: 'bounce',
    },
    {
        id: 'zero_ink_zen',
        nameZh: '零墨禅心',
        nameEn: 'Zero-Ink Zen',
        descZh: '不画一笔完美顺滑抵达终点星球',
        descEn: 'Clear a stage without drawing any strokes.',
        accent: '#14B8A6',
        icon: 'crown',
    },
    {
        id: 'speed_comet',
        nameZh: '极速彗星',
        nameEn: 'Comet Sprint',
        descZh: '在 2.6 秒内满星完成一次着陆',
        descEn: 'Land with 3 stars in under 2.6 seconds.',
        accent: '#0EA5E9',
        icon: 'boost',
    },
    {
        id: 'chapter_one',
        nameZh: '晨露圣灯',
        nameEn: 'Dawn Lantern',
        descZh: '通关剧情图鉴第一章全部 12 关',
        descEn: 'Clear Story Chapter 1 (Stage 12).',
        accent: '#6366F1',
        icon: 'star',
    },
    {
        id: 'endless_10',
        nameZh: '无尽新锐',
        nameEn: 'Endless Explorer',
        descZh: '在无尽星途模式突破第 ∞10 关',
        descEn: 'Clear Endless Journey Stage ∞10.',
        accent: '#8B5CF6',
        icon: 'portal',
    },
    {
        id: 'endless_25',
        nameZh: '星渊宗师',
        nameEn: 'Orbit Grandmaster',
        descZh: '在无尽星途模式通关 T5 宗师试炼 ∞25',
        descEn: 'Conquer Endless Master Trial ∞25.',
        accent: '#D97706',
        icon: 'crown',
    },
    {
        id: 'daily_hero',
        nameZh: '每日摘星手',
        nameEn: 'Daily Stargazer',
        descZh: '完成任意一期离线每日挑战',
        descEn: 'Complete an offline Daily Challenge.',
        accent: '#F59E0B',
        icon: 'sun',
    },
];

export interface OrbitStyleEvalInput {
    stars: number;
    parEarned: boolean;
    flightSec: number;
    grazes: number;
    bounces: number;
    warps: number;
    zeroInk: boolean;
    trickScore?: number;
    maxCombo?: number;
    usedHint?: boolean;
}

export interface OrbitStyleGradeResult {
    grade: OrbitStyleGrade;
    score: number;
    accent: string;
    fill: string;
    rim: string;
}

export function computeOrbitStyleGrade(input: OrbitStyleEvalInput): OrbitStyleGradeResult {
    let score = input.stars * 28; // max 84
    if (input.parEarned) score += 18;
    if (input.zeroInk) score += 12;
    score += Math.min(16, input.grazes * 8);
    score += Math.min(10, input.warps * 5);
    if (input.bounces >= 2) score += 6;
    if (input.flightSec > 0 && input.flightSec <= 3.0) score += 8;
    else if (input.flightSec <= 4.5) score += 4;
    if (typeof input.trickScore === 'number' && input.trickScore > 0) {
        score += Math.min(12, Math.floor(input.trickScore / 180));
    }

    const carnivalComboPromo = !input.usedHint && input.stars >= 2 && (input.maxCombo ?? 0) >= 5;
    if (input.stars >= 3 && input.parEarned && score >= 106) {
        return { grade: 'S+', score, accent: '#B45309', fill: '#FEF08A', rim: '#F59E0B' };
    }
    if (score >= 92 || carnivalComboPromo) {
        return { grade: 'S', score: Math.max(score, carnivalComboPromo ? 92 : score), accent: '#7C3AED', fill: '#EDE9FE', rim: '#8B5CF6' };
    }
    if (score >= 66) {
        return { grade: 'A', score, accent: '#047857', fill: '#D1FAE5', rim: '#10B981' };
    }
    return { grade: 'B', score, accent: '#0369A1', fill: '#E0F2FE', rim: '#38BDF8' };
}

export interface OrbitSettings {
    bgmVolume: number; // 0..1
    sfxVolume: number; // 0..1
    screenShake: boolean;
    quickShape: boolean;
    haptics: boolean;
    quality: QualitySetting;
    language: OrbitLang;
    fastForward: 1 | 2;
}

export interface DailyOfflineRecord {
    dateKey: string;
    stars: number;
    inkUsedPct: number;
    oneStroke: boolean;
}

export interface OfflineCustomLevelSlot {
    id: string;
    name: string;
    code: string;
    verified: boolean;
    createdAt: number;
}

export interface OrbitMetaSnapshot {
    themeId: BuddyThemeId;
    achievements: OrbitAchievementId[];
    settings: OrbitSettings;
    bestInkUsedPct?: Record<string, number>;
    oneStrokeStages?: string[];
    bestBlueprints?: Record<string, string>;
    dailyHistory?: DailyOfflineRecord[];
    customLevels?: OfflineCustomLevelSlot[];
}

/**
 * Pure 100% offline ink-efficiency percentile estimator (zero cloud/network calls).
 * Maps ink used % relative to the stage's PAR target to an intuitive 50%..99% mastery percentile.
 */
export function computeOfflineInkPercentile(inkUsedPct: number, parInkRatio = 0.4): number {
    const clampedUsed = Math.max(0, Math.min(100, inkUsedPct));
    const parUsed = Math.max(15, Math.min(85, Math.round((1 - parInkRatio) * 100)));
    if (clampedUsed <= parUsed * 0.35) return 99;
    if (clampedUsed <= parUsed) {
        const u = (parUsed - clampedUsed) / Math.max(1, parUsed * 0.65);
        return Math.max(82, Math.min(98, Math.round(82 + u * 16)));
    }
    const over = (clampedUsed - parUsed) / Math.max(1, 100 - parUsed);
    return Math.max(50, Math.min(81, Math.round(81 - over * 31)));
}

export const DEFAULT_ORBIT_SETTINGS: OrbitSettings = {
    bgmVolume: 0.85,
    sfxVolume: 0.95,
    screenShake: false,
    quickShape: true,
    haptics: true,
    quality: 'auto',
    language: 'zh',
    fastForward: 1,
};

const META_STORAGE_KEY = 'sb_rainbow_orbit_meta_v1';

export class OrbitMetaStore {
    public themeId: BuddyThemeId = 'classic';
    public unlockedAchievements: Set<OrbitAchievementId> = new Set();
    public settings: OrbitSettings = { ...DEFAULT_ORBIT_SETTINGS };
    public bestInkUsedPct: Record<string, number> = {};
    public oneStrokeStages: Set<string> = new Set();
    public bestBlueprints: Record<string, string> = {};
    public dailyHistory: DailyOfflineRecord[] = [];
    public customLevels: OfflineCustomLevelSlot[] = [];
    private readonly _persist: boolean;

    constructor(persist = true) {
        this._persist = persist;
        if (persist) this.load();
    }

    public load(): void {
        if (!this._persist) return;
        try {
            if (typeof localStorage === 'undefined') return;
            const raw = localStorage.getItem(META_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw) as Partial<OrbitMetaSnapshot>;
            if (parsed.themeId && BUDDY_THEMES.some((t) => t.id === parsed.themeId)) {
                this.themeId = parsed.themeId;
            }
            if (Array.isArray(parsed.achievements)) {
                this.unlockedAchievements.clear();
                for (const a of parsed.achievements) {
                    if (ORBIT_ACHIEVEMENTS.some((spec) => spec.id === a)) {
                        this.unlockedAchievements.add(a);
                    }
                }
            }
            if (parsed.settings && typeof parsed.settings === 'object') {
                const s = parsed.settings;
                if (typeof s.bgmVolume === 'number' && Number.isFinite(s.bgmVolume)) {
                    this.settings.bgmVolume = Math.max(0, Math.min(1, s.bgmVolume));
                }
                if (typeof s.sfxVolume === 'number' && Number.isFinite(s.sfxVolume)) {
                    this.settings.sfxVolume = Math.max(0, Math.min(1, s.sfxVolume));
                }
                if (typeof s.screenShake === 'boolean') this.settings.screenShake = s.screenShake;
                if (typeof s.quickShape === 'boolean') this.settings.quickShape = s.quickShape;
                if (typeof s.haptics === 'boolean') this.settings.haptics = s.haptics;
                if (s.quality === 'auto' || s.quality === 'high' || s.quality === 'medium' || s.quality === 'low') {
                    this.settings.quality = s.quality;
                }
                if (s.language === 'zh' || s.language === 'en') {
                    this.settings.language = s.language;
                }
                if (s.fastForward === 1 || s.fastForward === 2) {
                    this.settings.fastForward = s.fastForward;
                }
            }
            if (parsed.bestInkUsedPct && typeof parsed.bestInkUsedPct === 'object') {
                this.bestInkUsedPct = {};
                for (const [k, v] of Object.entries(parsed.bestInkUsedPct)) {
                    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100) {
                        this.bestInkUsedPct[k] = Math.round(v);
                    }
                }
            }
            if (Array.isArray(parsed.oneStrokeStages)) {
                this.oneStrokeStages = new Set(parsed.oneStrokeStages.filter((x): x is string => typeof x === 'string'));
            }
            if (parsed.bestBlueprints && typeof parsed.bestBlueprints === 'object') {
                this.bestBlueprints = {};
                for (const [k, v] of Object.entries(parsed.bestBlueprints)) {
                    if (typeof v === 'string' && v.startsWith('RO1-') && v.length <= 1024) {
                        this.bestBlueprints[k] = v;
                    }
                }
            }
            if (Array.isArray(parsed.dailyHistory)) {
                this.dailyHistory = parsed.dailyHistory
                    .filter((d): d is DailyOfflineRecord => Boolean(d && typeof d.dateKey === 'string' && typeof d.stars === 'number'))
                    .slice(0, 30);
            }
            if (Array.isArray(parsed.customLevels)) {
                this.customLevels = parsed.customLevels
                    .filter((c): c is OfflineCustomLevelSlot => Boolean(c && typeof c.id === 'string' && typeof c.code === 'string'))
                    .slice(0, 12);
            }
        } catch {
            // ignore storage parse failure
        }
    }

    public save(): void {
        if (!this._persist) return;
        try {
            if (typeof localStorage === 'undefined') return;
            const payload: OrbitMetaSnapshot = {
                themeId: this.themeId,
                achievements: Array.from(this.unlockedAchievements),
                settings: this.settings,
                bestInkUsedPct: this.bestInkUsedPct,
                oneStrokeStages: Array.from(this.oneStrokeStages),
                bestBlueprints: this.bestBlueprints,
                dailyHistory: this.dailyHistory.slice(0, 30),
                customLevels: this.customLevels.slice(0, 12),
            };
            localStorage.setItem(META_STORAGE_KEY, JSON.stringify(payload));
        } catch {
            // ignore storage quota errors
        }
    }

    /** Records an offline stage victory: personal-best ink %, One-Stroke medal, blueprint replay & daily history. */
    public recordOfflineVictory(input: {
        stageKey: string;
        stars: number;
        inkUsedPct: number;
        parInkRatio?: number;
        oneStroke: boolean;
        blueprintCode?: string | null;
        dailyDateKey?: string | null;
    }): { isNewBestInk: boolean; isNewOneStroke: boolean; percentile: number } {
        const used = Math.max(0, Math.min(100, Math.round(input.inkUsedPct)));
        const prevBest = this.bestInkUsedPct[input.stageKey];
        const isNewBestInk = prevBest === undefined || used < prevBest;
        if (isNewBestInk) {
            this.bestInkUsedPct[input.stageKey] = used;
            if (input.blueprintCode) {
                this.bestBlueprints[input.stageKey] = input.blueprintCode;
            }
        } else if (input.blueprintCode && !this.bestBlueprints[input.stageKey]) {
            this.bestBlueprints[input.stageKey] = input.blueprintCode;
        }
        const isNewOneStroke = input.oneStroke && !this.oneStrokeStages.has(input.stageKey);
        if (input.oneStroke) {
            this.oneStrokeStages.add(input.stageKey);
        }
        if (input.dailyDateKey) {
            const idx = this.dailyHistory.findIndex((d) => d.dateKey === input.dailyDateKey);
            const rec: DailyOfflineRecord = {
                dateKey: input.dailyDateKey,
                stars: Math.max(1, Math.min(3, input.stars)),
                inkUsedPct: used,
                oneStroke: input.oneStroke,
            };
            if (idx >= 0) {
                const old = this.dailyHistory[idx];
                this.dailyHistory[idx] = {
                    dateKey: old.dateKey,
                    stars: Math.max(old.stars, rec.stars),
                    inkUsedPct: Math.min(old.inkUsedPct, rec.inkUsedPct),
                    oneStroke: old.oneStroke || rec.oneStroke,
                };
            } else {
                this.dailyHistory.unshift(rec);
                if (this.dailyHistory.length > 30) this.dailyHistory.length = 30;
            }
        }
        this.save();
        return {
            isNewBestInk,
            isNewOneStroke,
            percentile: computeOfflineInkPercentile(used, input.parInkRatio ?? 0.4),
        };
    }

    public saveCustomLevel(slot: OfflineCustomLevelSlot): void {
        const idx = this.customLevels.findIndex((c) => c.id === slot.id);
        if (idx >= 0) {
            this.customLevels[idx] = slot;
        } else {
            this.customLevels.unshift(slot);
            if (this.customLevels.length > 12) this.customLevels.length = 12;
        }
        this.save();
    }

    public deleteCustomLevel(id: string): void {
        this.customLevels = this.customLevels.filter((c) => c.id !== id);
        this.save();
    }

    public unlockAchievement(id: OrbitAchievementId): OrbitAchievementSpec | null {
        if (this.unlockedAchievements.has(id)) return null;
        const spec = ORBIT_ACHIEVEMENTS.find((a) => a.id === id) ?? null;
        if (!spec) return null;
        this.unlockedAchievements.add(id);
        this.save();
        return spec;
    }

    public setTheme(id: BuddyThemeId, totalStars: number, totalCrowns: number): boolean {
        const spec = getBuddyTheme(id);
        if (!isBuddyThemeUnlocked(spec, totalStars, totalCrowns)) return false;
        this.themeId = spec.id;
        this.save();
        return true;
    }

    public resetAll(): void {
        this.themeId = 'classic';
        this.unlockedAchievements.clear();
        this.settings = { ...DEFAULT_ORBIT_SETTINGS };
        this.bestInkUsedPct = {};
        this.oneStrokeStages.clear();
        this.bestBlueprints = {};
        this.dailyHistory = [];
        this.customLevels = [];
        this.save();
    }
}

/**
 * 3-Tier Sliding-Window Auto-Quality FPS Guard (game-feel-polish §6.4):
 * - Samples frame durations over 2.0s windows
 * - 2 consecutive windows < 45 FPS -> High -> Medium
 * - 2 consecutive windows < 36 FPS -> Medium -> Low
 * - 12s cooldown prevents oscillation; respects manual High/Med/Low overrides!
 */
export class OrbitQualityGuard {
    public autoTier: EffectiveQuality = 'high';
    private _sampleTime = 0;
    private _sampleFrames = 0;
    private _lowStreak = 0;
    private _cooldown = 0;

    public getEffective(setting: QualitySetting): EffectiveQuality {
        return setting === 'auto' ? this.autoTier : setting;
    }

    public getParticleBudgetScale(setting: QualitySetting): number {
        const eff = this.getEffective(setting);
        return eff === 'low' ? 0.35 : eff === 'medium' ? 0.65 : 1.0;
    }

    public tick(rawDt: number, setting: QualitySetting): EffectiveQuality {
        const dt = Math.max(0.001, Math.min(0.25, Number.isFinite(rawDt) ? rawDt : 1 / 60));
        if (this._cooldown > 0) this._cooldown = Math.max(0, this._cooldown - dt);
        if (setting !== 'auto') {
            this._sampleTime = 0;
            this._sampleFrames = 0;
            this._lowStreak = 0;
            return setting;
        }
        this._sampleTime += dt;
        this._sampleFrames++;
        if (this._sampleTime >= 2.0) {
            const avgFps = this._sampleFrames / this._sampleTime;
            this._sampleTime = 0;
            this._sampleFrames = 0;
            if (this._cooldown <= 0) {
                const threshold = this.autoTier === 'high' ? 45 : 36;
                if (avgFps < threshold && this.autoTier !== 'low') {
                    this._lowStreak++;
                    if (this._lowStreak >= 2) {
                        this.autoTier = this.autoTier === 'high' ? 'medium' : 'low';
                        this._lowStreak = 0;
                        this._cooldown = 12.0;
                    }
                } else {
                    this._lowStreak = 0;
                }
            }
        }
        return this.autoTier;
    }
}
