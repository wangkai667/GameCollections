/**
 * 《解开耳机线》 Commercial IAA Soft-Currency Economy, 6-Material Cord Workshop & 7-Day Offline Check-In Store.
 * Pure TypeScript (zero Laya dependency) so every reward formula, double-claim guard, skin unlock,
 * coin refill, and offline calendar check-in is 100% unit-testable in Node!
 */
import {
    AchievementId,
    ACHIEVEMENTS,
    CheckInRewardDef,
    CORD_SKINS,
    CordSkinDef,
    CordSkinId,
    DAILY_CHECKIN_REWARDS,
    ECONOMY_CONFIG,
    getTodayDateKey,
    SCENE_THEME_UNLOCKS,
    SKIN_CYCLE_ORDER,
    SkinPreference,
    SkinThemeId,
} from './UntangleConfig';

export interface MetaSavePayload {
    bestLevel: number;
    skinPref: SkinPreference;
    unlockedSceneThemes?: SkinThemeId[];
    cordSkin: CordSkinId;
    ownedCordSkins: CordSkinId[];
    skinAdProgress?: Partial<Record<CordSkinId, number>>;
    coins: number;
    hintStock?: number;
    snipStock?: number;
    currentStreak?: number;
    sfxEnabled: boolean;
    musicEnabled: boolean;
    hapticsEnabled: boolean;
    dailyDoneDate: string | null;
    dailyBestMoves: number | null;
    checkInCount: number;
    lastCheckInDate: string | null;
    unlockedBadges: AchievementId[];
    claimedBadges?: AchievementId[];
    totalClears: number;
    total3Stars: number;
    maxCombo: number;
    maxStreak: number;
    /** Legacy fields kept readable for smooth migration */
    skin?: string;
    muted?: boolean;
}

export interface VictoryCoinBreakdown {
    base: number;
    starBonus: number;
    comboBonus: number;
    specialBonus: number;
    total: number;
}

export class UntangleMetaStore {
    public bestLevel = 1;
    public skinPref: SkinPreference = 'auto';
    public unlockedSceneThemes = new Set<SkinThemeId>(['toy']);
    public cordSkin: CordSkinId = 'silicone';
    public ownedCordSkins = new Set<CordSkinId>(['silicone']);
    /** Cumulative rewarded-video watch counts per locked cord skin (persisted!) */
    public skinAdProgress: Partial<Record<CordSkinId, number>> = {};
    /** Ephemeral 1-level free/ad trial cord skin (cleared on next level load) */
    public trialCordSkin: CordSkinId | null = null;
    public coins: number = ECONOMY_CONFIG.START_COINS;
    /** Persistent helper inventory so Check-In, Tier Chest & Refill charges never vanish across levels */
    public hintStock: number = ECONOMY_CONFIG.START_HINTS;
    public snipStock: number = ECONOMY_CONFIG.START_SNIPS;
    /** Persisted active endless win streak so relaunching WeChat never silently resets streak */
    public currentStreak = 0;

    public sfxEnabled = true;
    public musicEnabled = true;
    public hapticsEnabled = true;

    public dailyDoneDate: string | null = null;
    public dailyBestMoves: number | null = null;

    /** 0..7 claimed days in current 7-day cycle */
    public checkInCount = 0;
    public lastCheckInDate: string | null = null;

    public unlockedBadges = new Set<AchievementId>();
    public claimedBadges = new Set<AchievementId>();
    public totalClears = 0;
    public total3Stars = 0;
    public maxCombo = 1;
    public maxStreak = 0;

    /** Guards against double-claiming multiplier coins on the same victory modal */
    public lastVictoryCoinsAwarded = 0;
    public victoryDoubleClaimed = false;
    public lastVictoryMultiplier = 1;

    public loadFromJson(raw: string | null): void {
        if (!raw) return;
        try {
            const data = JSON.parse(raw) as Partial<MetaSavePayload>;
            if (typeof data.bestLevel === 'number' && Number.isFinite(data.bestLevel) && data.bestLevel >= 1) {
                this.bestLevel = Math.floor(data.bestLevel);
            }
            if (data.skinPref && SKIN_CYCLE_ORDER.includes(data.skinPref)) {
                this.skinPref = data.skinPref;
            } else if (data.skin === 'toy' || data.skin === 'wood') {
                this.skinPref = data.skin;
            }
            if (Array.isArray(data.unlockedSceneThemes)) {
                for (const th of data.unlockedSceneThemes) {
                    if (SCENE_THEME_UNLOCKS.some((u) => u.id === th)) this.unlockedSceneThemes.add(th);
                }
            }
            if (this.skinPref !== 'auto') {
                this.unlockedSceneThemes.add(this.skinPref);
            }
            this.syncTierSceneUnlocks();
            if (data.cordSkin && CORD_SKINS.some((s) => s.id === data.cordSkin)) {
                this.cordSkin = data.cordSkin;
            }
            if (Array.isArray(data.ownedCordSkins)) {
                for (const id of data.ownedCordSkins) {
                    if (CORD_SKINS.some((s) => s.id === id)) this.ownedCordSkins.add(id);
                }
            }
            this.ownedCordSkins.add('silicone');
            if (!this.ownedCordSkins.has(this.cordSkin)) this.cordSkin = 'silicone';
            if (data.skinAdProgress && typeof data.skinAdProgress === 'object') {
                for (const sk of CORD_SKINS) {
                    const v = data.skinAdProgress[sk.id];
                    if (typeof v === 'number' && Number.isFinite(v) && v > 0 && !this.ownedCordSkins.has(sk.id)) {
                        this.skinAdProgress[sk.id] = Math.min(sk.adUnlockSteps, Math.floor(v));
                    }
                }
            }

            if (typeof data.coins === 'number' && Number.isFinite(data.coins) && data.coins >= 0) {
                this.coins = Math.floor(data.coins);
            }
            if (typeof data.hintStock === 'number' && Number.isFinite(data.hintStock) && data.hintStock >= 0) {
                this.hintStock = Math.floor(data.hintStock);
            }
            if (typeof data.snipStock === 'number' && Number.isFinite(data.snipStock) && data.snipStock >= 0) {
                this.snipStock = Math.floor(data.snipStock);
            }
            if (typeof data.currentStreak === 'number' && Number.isFinite(data.currentStreak) && data.currentStreak >= 0) {
                this.currentStreak = Math.floor(data.currentStreak);
            }
            if (typeof data.sfxEnabled === 'boolean') this.sfxEnabled = data.sfxEnabled;
            else if (typeof data.muted === 'boolean') this.sfxEnabled = !data.muted;

            if (typeof data.musicEnabled === 'boolean') this.musicEnabled = data.musicEnabled;
            else if (typeof data.muted === 'boolean') this.musicEnabled = !data.muted;

            if (typeof data.hapticsEnabled === 'boolean') this.hapticsEnabled = data.hapticsEnabled;

            if (typeof data.dailyDoneDate === 'string') this.dailyDoneDate = data.dailyDoneDate;
            if (typeof data.dailyBestMoves === 'number' && Number.isFinite(data.dailyBestMoves) && data.dailyBestMoves >= 1) {
                this.dailyBestMoves = Math.floor(data.dailyBestMoves);
            }
            if (
                typeof data.checkInCount === 'number' &&
                Number.isFinite(data.checkInCount) &&
                data.checkInCount >= 0 &&
                data.checkInCount <= 7
            ) {
                this.checkInCount = Math.floor(data.checkInCount);
            }
            if (typeof data.lastCheckInDate === 'string') this.lastCheckInDate = data.lastCheckInDate;

            if (Array.isArray(data.unlockedBadges)) {
                for (const id of data.unlockedBadges) {
                    if (ACHIEVEMENTS.some((a) => a.id === id)) this.unlockedBadges.add(id);
                }
            }
            if (Array.isArray(data.claimedBadges)) {
                for (const id of data.claimedBadges) {
                    if (ACHIEVEMENTS.some((a) => a.id === id)) this.claimedBadges.add(id);
                }
            }
            if (typeof data.totalClears === 'number' && Number.isFinite(data.totalClears) && data.totalClears >= 0) {
                this.totalClears = Math.floor(data.totalClears);
            }
            if (typeof data.total3Stars === 'number' && Number.isFinite(data.total3Stars) && data.total3Stars >= 0) {
                this.total3Stars = Math.floor(data.total3Stars);
            }
            if (typeof data.maxCombo === 'number' && Number.isFinite(data.maxCombo) && data.maxCombo >= 1) {
                this.maxCombo = Math.floor(data.maxCombo);
            }
            if (typeof data.maxStreak === 'number' && Number.isFinite(data.maxStreak) && data.maxStreak >= 0) {
                this.maxStreak = Math.floor(data.maxStreak);
            }
        } catch {
            // Ignore malformed local save
        }
    }

    public serialize(): string {
        const payload: MetaSavePayload = {
            bestLevel: this.bestLevel,
            skinPref: this.skinPref,
            unlockedSceneThemes: Array.from(this.unlockedSceneThemes),
            cordSkin: this.cordSkin,
            ownedCordSkins: Array.from(this.ownedCordSkins),
            skinAdProgress: { ...this.skinAdProgress },
            coins: this.coins,
            hintStock: this.hintStock,
            snipStock: this.snipStock,
            currentStreak: this.currentStreak,
            sfxEnabled: this.sfxEnabled,
            musicEnabled: this.musicEnabled,
            hapticsEnabled: this.hapticsEnabled,
            dailyDoneDate: this.dailyDoneDate,
            dailyBestMoves: this.dailyBestMoves,
            checkInCount: this.checkInCount,
            lastCheckInDate: this.lastCheckInDate,
            unlockedBadges: Array.from(this.unlockedBadges),
            claimedBadges: Array.from(this.claimedBadges),
            totalClears: this.totalClears,
            total3Stars: this.total3Stars,
            maxCombo: this.maxCombo,
            maxStreak: this.maxStreak,
        };
        return JSON.stringify(payload);
    }

    /** Computes & credits soft-currency coin reward on level clear */
    public awardVictoryCoins(
        stars: 1 | 2 | 3,
        maxCombo: number,
        isBoss: boolean,
        isDaily: boolean
    ): VictoryCoinBreakdown {
        const base = ECONOMY_CONFIG.COIN_BASE_WIN;
        const starBonus = stars * ECONOMY_CONFIG.COIN_PER_STAR;
        const comboBonus = Math.max(0, maxCombo - 1) * ECONOMY_CONFIG.COIN_PER_COMBO;
        const specialBonus = isDaily
            ? ECONOMY_CONFIG.COIN_DAILY_BONUS
            : isBoss
              ? ECONOMY_CONFIG.COIN_BOSS_BONUS
              : 0;
        const total = base + starBonus + comboBonus + specialBonus;
        this.coins += total;
        this.lastVictoryCoinsAwarded = total;
        this.victoryDoubleClaimed = false;
        this.lastVictoryMultiplier = 1;
        return { base, starBonus, comboBonus, specialBonus, total };
    }

    /**
     * Credits the extra `(multiplier - 1) × baseVictoryCoins` for dynamic 2×~5× Victory Multiplier Gauge
     * (strictly once per victory!).
     */
    public claimVictoryMultiplierCoins(multiplier: 2 | 3 | 5): number {
        if (this.victoryDoubleClaimed || this.lastVictoryCoinsAwarded <= 0) return 0;
        const mult = multiplier === 5 ? 5 : multiplier === 3 ? 3 : 2;
        this.victoryDoubleClaimed = true;
        this.lastVictoryMultiplier = mult;
        const extra = this.lastVictoryCoinsAwarded * (mult - 1);
        this.coins += extra;
        return extra;
    }

    /** Backwards-compatible 2× helper */
    public claimVictoryDoubleCoins(): number {
        return this.claimVictoryMultiplierCoins(2);
    }

    /** Spend coins to refill Smart Hints, Snip Scissors, Extra Socket, or +3 Moves (offline F2P path!) */
    public spendCoinsForHelper(
        kind: 'hint' | 'snip' | 'extra_socket' | 'add_moves'
    ): { ok: boolean; cost: number; granted: number } {
        const cost =
            kind === 'hint'
                ? ECONOMY_CONFIG.HINT_REFILL_COINS
                : kind === 'snip'
                  ? ECONOMY_CONFIG.SNIP_REFILL_COINS
                  : kind === 'add_moves'
                    ? ECONOMY_CONFIG.ADD_MOVES_COINS
                    : ECONOMY_CONFIG.EXTRA_SOCKET_COINS;
        const granted =
            kind === 'hint'
                ? ECONOMY_CONFIG.HINT_REFILL_AMOUNT
                : kind === 'snip'
                  ? ECONOMY_CONFIG.SNIP_REFILL_AMOUNT
                  : kind === 'add_moves'
                    ? 3
                    : 1;
        if (this.coins < cost) return { ok: false, cost, granted: 0 };
        this.coins -= cost;
        return { ok: true, cost, granted };
    }

    /** Effective rendered cord skin (active 1-level trial overrides owned skin for current level!) */
    public getEffectiveCordSkin(): CordSkinId {
        return this.trialCordSkin ?? this.cordSkin;
    }

    public startSkinTrial(id: CordSkinId): void {
        if (this.ownedCordSkins.has(id)) {
            this.cordSkin = id;
            this.trialCordSkin = null;
        } else {
            this.trialCordSkin = id;
        }
    }

    public clearSkinTrial(): void {
        this.trialCordSkin = null;
    }

    public getSkinAdProgress(id: CordSkinId): number {
        return this.skinAdProgress[id] ?? 0;
    }

    /**
     * Records 1 rewarded video view toward permanently unlocking a locked Cord Skin (`progress / adUnlockSteps`).
     * Even before final unlock, activates an immediate 1-level trial so every single video delivers instant gratification!
     */
    public recordSkinAdWatch(id: CordSkinId): { progress: number; required: number; unlocked: boolean } {
        const def = CORD_SKINS.find((s) => s.id === id);
        if (!def) return { progress: 0, required: 0, unlocked: false };
        if (this.ownedCordSkins.has(id)) {
            this.cordSkin = id;
            this.trialCordSkin = null;
            return { progress: def.adUnlockSteps, required: def.adUnlockSteps, unlocked: true };
        }
        const required = Math.max(1, def.adUnlockSteps);
        const next = Math.min(required, (this.skinAdProgress[id] ?? 0) + 1);
        if (next >= required) {
            delete this.skinAdProgress[id];
            this.grantAndEquipCordSkin(id);
            return { progress: required, required, unlocked: true };
        }
        this.skinAdProgress[id] = next;
        this.trialCordSkin = id;
        return { progress: next, required, unlocked: false };
    }

    /** Suggests a flashy unowned cord skin for an optional non-blocking 1-level trial ribbon (Lv 3+) */
    public getSuggestedTrialSkin(level: number): CordSkinDef | null {
        if (level < 3 || this.trialCordSkin !== null) return null;
        const pool: CordSkinId[] = ['neon', 'pearl', 'rainbow', 'braided', 'metallic'];
        const unowned = pool
            .filter((id) => !this.ownedCordSkins.has(id))
            .map((id) => CORD_SKINS.find((s) => s.id === id)!)
            .filter(Boolean);
        if (unowned.length === 0) return null;
        return unowned[(level - 3) % unowned.length];
    }

    /** Purchase (with coins) or equip an owned Cord Material Skin */
    public buyOrEquipCordSkin(id: CordSkinId): { status: 'equipped' | 'bought_and_equipped' | 'insufficient_coins'; cost: number } {
        const def = CORD_SKINS.find((s) => s.id === id);
        if (!def) return { status: 'insufficient_coins', cost: 0 };
        if (this.ownedCordSkins.has(id)) {
            this.cordSkin = id;
            this.trialCordSkin = null;
            return { status: 'equipped', cost: 0 };
        }
        if (this.coins < def.costCoins) {
            return { status: 'insufficient_coins', cost: def.costCoins };
        }
        this.coins -= def.costCoins;
        this.ownedCordSkins.add(id);
        delete this.skinAdProgress[id];
        this.cordSkin = id;
        this.trialCordSkin = null;
        return { status: 'bought_and_equipped', cost: def.costCoins };
    }

    /** Auto-unlocks real-life tabletop themes earned by reaching Big Tiers (Lv10/15/20/25) */
    public syncTierSceneUnlocks(): SkinThemeId[] {
        const newlyUnlocked: SkinThemeId[] = [];
        for (const u of SCENE_THEME_UNLOCKS) {
            if (this.bestLevel >= u.unlockLv && !this.unlockedSceneThemes.has(u.id)) {
                this.unlockedSceneThemes.add(u.id);
                newlyUnlocked.push(u.id);
            }
        }
        this.unlockedSceneThemes.add('toy');
        return newlyUnlocked;
    }

    public isSceneThemeUnlocked(id: SkinThemeId): boolean {
        const def = SCENE_THEME_UNLOCKS.find((u) => u.id === id);
        if (!def) return false;
        return this.unlockedSceneThemes.has(id) || this.bestLevel >= def.unlockLv;
    }

    /** Purchase (early unlock with Coins) or select an unlocked Scene Tabletop Theme */
    public buyOrSelectSceneTheme(
        id: SkinThemeId
    ): { status: 'selected' | 'bought_and_selected' | 'insufficient_coins'; cost: number } {
        const def = SCENE_THEME_UNLOCKS.find((u) => u.id === id);
        if (!def) return { status: 'insufficient_coins', cost: 0 };
        if (this.isSceneThemeUnlocked(id)) {
            this.unlockedSceneThemes.add(id);
            this.skinPref = id;
            return { status: 'selected', cost: 0 };
        }
        if (this.coins < def.earlyCostCoins) {
            return { status: 'insufficient_coins', cost: def.earlyCostCoins };
        }
        this.coins -= def.earlyCostCoins;
        this.unlockedSceneThemes.add(id);
        this.skinPref = id;
        return { status: 'bought_and_selected', cost: def.earlyCostCoins };
    }

    /** First-clear Tier Boss Supply Chest: keeps F2P players supplied with persistent Hints & Snips! */
    public awardBossSupplyChest(tier: number): { hints: number; snips: number } {
        const hints = ECONOMY_CONFIG.BOSS_CHEST_HINTS;
        const snips = tier >= 2 && tier % 2 === 0 ? ECONOMY_CONFIG.BOSS_EVEN_CHEST_SNIPS : 0;
        this.hintStock += hints;
        this.snipStock += snips;
        return { hints, snips };
    }

    /** Instant unlock & equip via IAA Rewarded Video or Day-6/7 Check-In reward */
    public grantAndEquipCordSkin(id: CordSkinId): void {
        this.ownedCordSkins.add(id);
        delete this.skinAdProgress[id];
        this.cordSkin = id;
        this.trialCordSkin = null;
    }

    /** Offline 7-Day Daily Check-In status (blocks same-day and backwards-clock-skew double claims!) */
    public canCheckInToday(todayKey: string = getTodayDateKey()): boolean {
        if (!this.lastCheckInDate) return true;
        if (/^\d{8}$/.test(todayKey) && /^\d{8}$/.test(this.lastCheckInDate)) {
            return todayKey > this.lastCheckInDate;
        }
        return this.lastCheckInDate !== todayKey;
    }

    public getNextCheckInDayIndex(): number {
        return this.checkInCount >= 7 ? 0 : this.checkInCount;
    }

    public claimDailyCheckIn(
        todayKey: string = getTodayDateKey(),
        multiplier: 1 | 2 = 1
    ): (CheckInRewardDef & { grantedCoins: number; grantedHints: number; grantedSnips: number; multiplier: 1 | 2 }) | null {
        if (!this.canCheckInToday(todayKey)) return null;
        const mult: 1 | 2 = multiplier === 2 ? 2 : 1;
        const idx = this.getNextCheckInDayIndex();
        const reward = DAILY_CHECKIN_REWARDS[idx];
        this.lastCheckInDate = todayKey;
        this.checkInCount = idx + 1;
        const grantedCoins = reward.coins * mult;
        const grantedHints = (reward.bonusHints ?? 0) * mult;
        const grantedSnips = (reward.bonusSnips ?? 0) * mult;
        this.coins += grantedCoins;
        if (grantedHints > 0) this.hintStock += grantedHints;
        if (grantedSnips > 0) this.snipStock += grantedSnips;
        if (reward.unlockSkin) {
            this.ownedCordSkins.add(reward.unlockSkin);
            delete this.skinAdProgress[reward.unlockSkin];
            this.cordSkin = reward.unlockSkin;
            this.trialCordSkin = null;
        }
        return {
            ...reward,
            grantedCoins,
            grantedHints,
            grantedSnips,
            multiplier: mult,
        };
    }

    /** Count of unlocked achievements whose Gold Coin bounty has not yet been claimed */
    public getUnclaimedBadgeCount(): number {
        let count = 0;
        for (const a of ACHIEVEMENTS) {
            if (this.unlockedBadges.has(a.id) && !this.claimedBadges.has(a.id)) count++;
        }
        return count;
    }

    /** Claims the one-time Gold Coin bounty for an unlocked achievement (returns 0 if locked or already claimed) */
    public claimBadgeReward(id: AchievementId): number {
        if (!this.unlockedBadges.has(id) || this.claimedBadges.has(id)) return 0;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def || def.rewardCoins <= 0) return 0;
        this.claimedBadges.add(id);
        this.coins += def.rewardCoins;
        return def.rewardCoins;
    }

    /** 1-Click claim all available unlocked achievement Gold Coin bounties in the Hall of Honor */
    public claimAllBadgeRewards(): { count: number; totalCoins: number } {
        let count = 0;
        let totalCoins = 0;
        for (const a of ACHIEVEMENTS) {
            const c = this.claimBadgeReward(a.id);
            if (c > 0) {
                count++;
                totalCoins += c;
            }
        }
        return { count, totalCoins };
    }
}
