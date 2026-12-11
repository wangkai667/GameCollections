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
    SKIN_CYCLE_ORDER,
    SkinPreference,
} from './UntangleConfig';

export interface MetaSavePayload {
    bestLevel: number;
    skinPref: SkinPreference;
    cordSkin: CordSkinId;
    ownedCordSkins: CordSkinId[];
    skinAdProgress?: Partial<Record<CordSkinId, number>>;
    coins: number;
    sfxEnabled: boolean;
    musicEnabled: boolean;
    hapticsEnabled: boolean;
    dailyDoneDate: string | null;
    dailyBestMoves: number | null;
    checkInCount: number;
    lastCheckInDate: string | null;
    unlockedBadges: AchievementId[];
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
    public cordSkin: CordSkinId = 'silicone';
    public ownedCordSkins = new Set<CordSkinId>(['silicone']);
    /** Cumulative rewarded-video watch counts per locked cord skin (persisted!) */
    public skinAdProgress: Partial<Record<CordSkinId, number>> = {};
    /** Ephemeral 1-level free/ad trial cord skin (cleared on next level load) */
    public trialCordSkin: CordSkinId | null = null;
    public coins: number = ECONOMY_CONFIG.START_COINS;

    public sfxEnabled = true;
    public musicEnabled = true;
    public hapticsEnabled = true;

    public dailyDoneDate: string | null = null;
    public dailyBestMoves: number | null = null;

    /** 0..7 claimed days in current 7-day cycle */
    public checkInCount = 0;
    public lastCheckInDate: string | null = null;

    public unlockedBadges = new Set<AchievementId>();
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
            if (typeof data.bestLevel === 'number' && data.bestLevel >= 1) this.bestLevel = Math.floor(data.bestLevel);
            if (data.skinPref && SKIN_CYCLE_ORDER.includes(data.skinPref)) {
                this.skinPref = data.skinPref;
            } else if (data.skin === 'toy' || data.skin === 'wood') {
                this.skinPref = data.skin;
            }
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
                    if (typeof v === 'number' && v > 0 && !this.ownedCordSkins.has(sk.id)) {
                        this.skinAdProgress[sk.id] = Math.min(sk.adUnlockSteps, Math.floor(v));
                    }
                }
            }

            if (typeof data.coins === 'number' && Number.isFinite(data.coins) && data.coins >= 0) {
                this.coins = Math.floor(data.coins);
            }
            if (typeof data.sfxEnabled === 'boolean') this.sfxEnabled = data.sfxEnabled;
            else if (typeof data.muted === 'boolean') this.sfxEnabled = !data.muted;

            if (typeof data.musicEnabled === 'boolean') this.musicEnabled = data.musicEnabled;
            else if (typeof data.muted === 'boolean') this.musicEnabled = !data.muted;

            if (typeof data.hapticsEnabled === 'boolean') this.hapticsEnabled = data.hapticsEnabled;

            if (typeof data.dailyDoneDate === 'string') this.dailyDoneDate = data.dailyDoneDate;
            if (typeof data.dailyBestMoves === 'number' && data.dailyBestMoves >= 1) {
                this.dailyBestMoves = Math.floor(data.dailyBestMoves);
            }
            if (typeof data.checkInCount === 'number' && data.checkInCount >= 0 && data.checkInCount <= 7) {
                this.checkInCount = Math.floor(data.checkInCount);
            }
            if (typeof data.lastCheckInDate === 'string') this.lastCheckInDate = data.lastCheckInDate;

            if (Array.isArray(data.unlockedBadges)) {
                for (const id of data.unlockedBadges) {
                    if (ACHIEVEMENTS.some((a) => a.id === id)) this.unlockedBadges.add(id);
                }
            }
            if (typeof data.totalClears === 'number' && data.totalClears >= 0) this.totalClears = Math.floor(data.totalClears);
            if (typeof data.total3Stars === 'number' && data.total3Stars >= 0) this.total3Stars = Math.floor(data.total3Stars);
            if (typeof data.maxCombo === 'number' && data.maxCombo >= 1) this.maxCombo = Math.floor(data.maxCombo);
            if (typeof data.maxStreak === 'number' && data.maxStreak >= 0) this.maxStreak = Math.floor(data.maxStreak);
        } catch {
            // Ignore malformed local save
        }
    }

    public serialize(): string {
        const payload: MetaSavePayload = {
            bestLevel: this.bestLevel,
            skinPref: this.skinPref,
            cordSkin: this.cordSkin,
            ownedCordSkins: Array.from(this.ownedCordSkins),
            skinAdProgress: { ...this.skinAdProgress },
            coins: this.coins,
            sfxEnabled: this.sfxEnabled,
            musicEnabled: this.musicEnabled,
            hapticsEnabled: this.hapticsEnabled,
            dailyDoneDate: this.dailyDoneDate,
            dailyBestMoves: this.dailyBestMoves,
            checkInCount: this.checkInCount,
            lastCheckInDate: this.lastCheckInDate,
            unlockedBadges: Array.from(this.unlockedBadges),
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

    /** Spend coins to refill Smart Hints, Snip Scissors, or Board Extra Reserve Socket (offline F2P path!) */
    public spendCoinsForHelper(kind: 'hint' | 'snip' | 'extra_socket'): { ok: boolean; cost: number; granted: number } {
        const cost =
            kind === 'hint'
                ? ECONOMY_CONFIG.HINT_REFILL_COINS
                : kind === 'snip'
                  ? ECONOMY_CONFIG.SNIP_REFILL_COINS
                  : ECONOMY_CONFIG.EXTRA_SOCKET_COINS;
        const granted =
            kind === 'hint'
                ? ECONOMY_CONFIG.HINT_REFILL_AMOUNT
                : kind === 'snip'
                  ? ECONOMY_CONFIG.SNIP_REFILL_AMOUNT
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

    /** Instant unlock & equip via IAA Rewarded Video or Day-6/7 Check-In reward */
    public grantAndEquipCordSkin(id: CordSkinId): void {
        this.ownedCordSkins.add(id);
        delete this.skinAdProgress[id];
        this.cordSkin = id;
        this.trialCordSkin = null;
    }

    /** Offline 7-Day Daily Check-In status */
    public canCheckInToday(todayKey: string = getTodayDateKey()): boolean {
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
}
