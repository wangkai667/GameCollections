/**
 * Stage 6 Commercial PC (Steam / Steam Deck) & Mobile (TapTap) Publishing Layer:
 * 1. Bilingual Localization (中文 / English) + Persistent Commercial Prefs
 * 2. Ergonomic PC Keybind Presets (Standard WASD / ESDF / Pro Arena)
 * 3. Persistent Ranked Leaderboards with Seeded Global Rivals (Endless, Gauntlet, Boss Rush)
 * 4. Steamworks / TapTap SDK Bridge Adapter (Cloud Save, Achievements & Score Sync)
 */

import { IStorageLike, ProfileStore } from './ProfileStore';

export type GameLocale = 'zh' | 'en';
export type KeybindPresetId = 'standard' | 'esdf' | 'pro';
export type LeaderboardBoardId =
    | 'afps_endless'
    | 'afps_gauntlet'
    | 'afps_weekly'
    | 'zr_endless'
    | 'zr_boss_rush'
    | 'zr_weekly';

export interface KeybindSpec {
    id: KeybindPresetId;
    labelZh: string;
    labelEn: string;
    descZh: string;
    descEn: string;
    up: string;
    down: string;
    left: string;
    right: string;
    branch: string;
    slide: string;
    grapple: string;
    dash: string;
    wingman: string;
}

export const KEYBIND_PRESETS: Record<KeybindPresetId, KeybindSpec> = {
    standard: {
        id: 'standard',
        labelZh: '标准 WASD',
        labelEn: 'Standard WASD',
        descZh: 'WASD移动 · B切分支 · C滑铲/下砸',
        descEn: 'WASD Move · B Branch · C Slide/Slam',
        up: 'KeyW',
        down: 'KeyS',
        left: 'KeyA',
        right: 'KeyD',
        branch: 'KeyB',
        slide: 'KeyC',
        grapple: 'KeyE',
        dash: 'KeyF',
        wingman: 'KeyG',
    },
    esdf: {
        id: 'esdf',
        labelZh: '竞技 ESDF',
        labelEn: 'Arena ESDF',
        descZh: 'ESDF移动 · T切分支 · A滑铲/闪避',
        descEn: 'ESDF Move · T Branch · A Slide/Dash',
        up: 'KeyE',
        down: 'KeyD',
        left: 'KeyS',
        right: 'KeyF',
        branch: 'KeyT',
        slide: 'KeyA',
        grapple: 'KeyR',
        dash: 'KeyA',
        wingman: 'KeyG',
    },
    pro: {
        id: 'pro',
        labelZh: '极速速通 Pro',
        labelEn: 'Speedrun Pro',
        descZh: 'WASD移动 · Tab/B分支 · Ctrl滑铲',
        descEn: 'WASD Move · B Branch · Ctrl Slide',
        up: 'KeyW',
        down: 'KeyS',
        left: 'KeyA',
        right: 'KeyD',
        branch: 'KeyB',
        slide: 'ControlLeft',
        grapple: 'KeyQ',
        dash: 'ShiftLeft',
        wingman: 'KeyG',
    },
};

export const KEYBIND_PRESET_ORDER: readonly KeybindPresetId[] = ['standard', 'esdf', 'pro'];

export interface CommercialPrefsData {
    locale: GameLocale;
    keybindPreset: KeybindPresetId;
    playerTag: string;
    lastCloudSyncIso: string;
}

export const COMMERCIAL_PREFS_KEY = 'sb_shooters_commercial_prefs';
export const COMMERCIAL_PREFS_VERSION = 1;

export function createDefaultCommercialPrefs(): CommercialPrefsData {
    return {
        locale: 'zh',
        keybindPreset: 'standard',
        playerTag: 'PLAYER-01',
        lastCloudSyncIso: 'LOCAL',
    };
}

export const CommercialPrefsStore = {
    load(platform: IStorageLike | null | undefined): CommercialPrefsData {
        return ProfileStore.load(platform, COMMERCIAL_PREFS_KEY, COMMERCIAL_PREFS_VERSION, createDefaultCommercialPrefs);
    },
    save(platform: IStorageLike | null | undefined, prefs: CommercialPrefsData): void {
        ProfileStore.save(platform, COMMERCIAL_PREFS_KEY, COMMERCIAL_PREFS_VERSION, prefs);
    },
};

export function tLoc(locale: GameLocale, zh: string, en: string): string {
    return locale === 'en' ? en : zh;
}

export interface LeaderboardEntry {
    name: string;
    score: number; // Higher is better for Endless; Lower seconds is better for Speedrun/Boss Rush
    meta: string;
    isPlayer?: boolean;
}

interface LeaderboardStoreData {
    boards: Partial<Record<LeaderboardBoardId, LeaderboardEntry[]>>;
}

const LEADERBOARD_KEY = 'sb_shooters_leaderboards';
const LEADERBOARD_VERSION = 1;

const SEEDED_BOARDS: Record<LeaderboardBoardId, { lowerIsBetter: boolean; unitZh: string; unitEn: string; rows: readonly LeaderboardEntry[] }> = {
    afps_endless: {
        lowerIsBetter: false,
        unitZh: '层',
        unitEn: 'F',
        rows: [
            { name: 'VALKYRIE_CN', score: 18, meta: 'SSS · 技师' },
            { name: 'DECK_RUNNER', score: 14, meta: 'SS · 幻影' },
            { name: 'OMEGA_SLAYER', score: 11, meta: 'S · 泰坦' },
            { name: 'GRAPPLE_ACE', score: 8, meta: 'A · 先锋' },
        ],
    },
    afps_gauntlet: {
        lowerIsBetter: true,
        unitZh: '秒',
        unitEn: 's',
        rows: [
            { name: 'SPEED_DEMON', score: 16.4, meta: 'PLATINUM' },
            { name: 'WALLKICK_99', score: 19.2, meta: 'GOLD' },
            { name: 'RAIL_FLICK', score: 22.8, meta: 'GOLD' },
            { name: 'ROOKIE_PRO', score: 27.5, meta: 'SILVER' },
        ],
    },
    afps_weekly: {
        lowerIsBetter: false,
        unitZh: '分',
        unitEn: 'pts',
        rows: [
            { name: 'CUP_TITAN', score: 8650, meta: '白金 · 技师' },
            { name: 'DECK_PRO', score: 6240, meta: '金牌 · 幻影' },
            { name: 'AIR_STRIKE', score: 4180, meta: '银牌 · 泰坦' },
            { name: 'WALL_ACE', score: 2560, meta: '铜牌 · 先锋' },
        ],
    },
    zr_endless: {
        lowerIsBetter: false,
        unitZh: '区',
        unitEn: 'D',
        rows: [
            { name: 'MIDNIGHT_K', score: 16, meta: '暗影飞刃·B' },
            { name: 'TAPTAP_VIP', score: 13, meta: '冰霜双束·C' },
            { name: 'ZERO_COLL', score: 10, meta: '灵魂左轮·C' },
            { name: 'STREET_OPS', score: 8, meta: '连锁电弧·B' },
        ],
    },
    zr_boss_rush: {
        lowerIsBetter: true,
        unitZh: '秒',
        unitEn: 's',
        rows: [
            { name: 'BOSS_MELTER', score: 62.5, meta: '3/3 · 幽影' },
            { name: 'TESLA_BAN', score: 78.4, meta: '3/3 · 工兵' },
            { name: 'SAFE_MEDIC', score: 94.0, meta: '3/3 · 医疗官' },
            { name: 'WARDEN_01', score: 112.2, meta: '3/3 · 特勤' },
        ],
    },
    zr_weekly: {
        lowerIsBetter: false,
        unitZh: '分',
        unitEn: 'pts',
        rows: [
            { name: 'WEEK_REAPER', score: 9820, meta: '白金 · 幽影' },
            { name: 'TAPTAP_KING', score: 7150, meta: '金牌 · 工兵' },
            { name: 'CLEAN_OPS', score: 4820, meta: '银牌 · 医疗官' },
            { name: 'MID_GUARD', score: 2740, meta: '铜牌 · 特勤' },
        ],
    },
};

export const LeaderboardStore = {
    getBoard(platform: IStorageLike | null | undefined, boardId: LeaderboardBoardId): LeaderboardEntry[] {
        const data = ProfileStore.load<LeaderboardStoreData>(platform, LEADERBOARD_KEY, LEADERBOARD_VERSION, () => ({ boards: {} }));
        const saved = Array.isArray(data.boards?.[boardId]) ? data.boards[boardId]! : [];
        const cfg = SEEDED_BOARDS[boardId];
        const merged = [...cfg.rows.map((r) => ({ ...r })), ...saved];
        merged.sort((a, b) => (cfg.lowerIsBetter ? a.score - b.score : b.score - a.score));
        return merged.slice(0, 5);
    },

    submitScore(
        platform: IStorageLike | null | undefined,
        boardId: LeaderboardBoardId,
        name: string,
        score: number,
        meta: string
    ): LeaderboardEntry[] {
        const data = ProfileStore.load<LeaderboardStoreData>(platform, LEADERBOARD_KEY, LEADERBOARD_VERSION, () => ({ boards: {} }));
        if (!data.boards) data.boards = {};
        const prev = Array.isArray(data.boards[boardId]) ? data.boards[boardId]! : [];
        const cleanScore = Number(score.toFixed(1));
        const cfg = SEEDED_BOARDS[boardId];
        const filtered = prev.filter((e) => !e.isPlayer);
        const existingPlayer = prev.find((e) => e.isPlayer);
        const isBetter =
            !existingPlayer || (cfg.lowerIsBetter ? cleanScore < existingPlayer.score : cleanScore > existingPlayer.score);
        if (isBetter) {
            filtered.push({ name, score: cleanScore, meta, isPlayer: true });
        } else if (existingPlayer) {
            filtered.push(existingPlayer);
        }
        data.boards[boardId] = filtered;
        ProfileStore.save(platform, LEADERBOARD_KEY, LEADERBOARD_VERSION, data);
        return this.getBoard(platform, boardId);
    },

    formatScore(boardId: LeaderboardBoardId, score: number, locale: GameLocale): string {
        const cfg = SEEDED_BOARDS[boardId];
        if (cfg.lowerIsBetter) return `${score.toFixed(1)}${locale === 'en' ? cfg.unitEn : cfg.unitZh}`;
        if (boardId === 'afps_weekly' || boardId === 'zr_weekly') {
            return `${Math.round(score)}${locale === 'en' ? ' pts' : '分'}`;
        }
        return locale === 'en' ? `${cfg.unitEn}${Math.round(score)}` : `第${Math.round(score)}${cfg.unitZh}`;
    },
};

/** Native desktop Steamworks bridge injected by Electron preload.cjs (or Tauri shim) into window.__STEAMWORKS__. */
export interface ISteamworksNativeApi {
    getAppId?(): number;
    getPersonaName?(): string;
    isSteamDeck?(): boolean;
    isCloudEnabled?(): boolean;
    cloudWrite?(filename: string, content: string): boolean;
    cloudRead?(filename: string): string | null;
    unlockAchievement?(apiName: string): boolean;
    isAchievementUnlocked?(apiName: string): boolean;
    uploadLeaderboardScore?(boardName: string, score: number, keepBest?: boolean): boolean;
    setRichPresence?(key: string, value: string): boolean;
    toggleFullscreen?(): boolean;
    quitApp?(): void;
}

/** Native mobile TapTap SDK bridge injected by Capacitor / AndroidTapBridge into window.__TAPTAP_SDK__. */
export interface ITapTapNativeApi {
    getClientId?(): string;
    getPlayerName?(): string;
    isLoggedIn?(): boolean;
    isAntiAddictionVerified?(): boolean;
    isGamepadConnected?(): boolean;
    getPreferredOrientation?(): 'portrait' | 'landscape';
    initAfterPrivacyConsent?(): void;
    showRewardAd?(placement: string): Promise<boolean>;
    trackEvent?(name: string, payloadJson: string): void;
    cloudSave?(key: string, payloadJson: string): boolean;
    cloudLoad?(key: string): string | null;
    unlockAchievement?(achId: string): boolean;
    submitLeaderboard?(boardId: string, score: number): boolean;
    vibrate?(durationMs: number, intensity?: number): void;
    lockLandscape?(): void;
    lockOrientation?(mode: 'portrait' | 'landscape'): void;
    showPrivacyCompliance?(): void;
}

export interface ISteamTapTapBridge {
    readonly sdkChannel: 'steam' | 'taptap' | 'web';
    getPlayerDisplayName(): string | null;
    isHandheldOrDeck(): boolean;
    syncCloudSave(storageKey: string, payloadJson: string): string;
    pullCloudSave(storageKey: string): string | null;
    submitLeaderboard(boardId: LeaderboardBoardId, score: number): boolean;
    unlockPlatformAchievement(achId: string): boolean;
    setRichPresence(status: string): void;
    toggleFullscreen(): boolean;
    vibrateNative(durationMs: number, intensity?: number): void;
    quitNativeApp(): boolean;
}

function formatSyncStamp(prefix: string): string {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${prefix} ${hh}:${mm}`;
}

export function createCommercialBridge(): ISteamTapTapBridge {
    const g = (typeof globalThis !== 'undefined' ? globalThis : {}) as {
        __STEAMWORKS__?: ISteamworksNativeApi;
        __TAPTAP_SDK__?: ITapTapNativeApi;
    };
    const steam = g.__STEAMWORKS__;
    const tap = g.__TAPTAP_SDK__;
    const sdkChannel: 'steam' | 'taptap' | 'web' = steam ? 'steam' : tap ? 'taptap' : 'web';

    if (tap) {
        try {
            const pref = typeof tap.getPreferredOrientation === 'function' ? tap.getPreferredOrientation() : 'landscape';
            if (typeof tap.lockOrientation === 'function') {
                tap.lockOrientation(pref);
            } else if (pref !== 'portrait' && typeof tap.lockLandscape === 'function') {
                tap.lockLandscape();
            }
        } catch {
            // ignore non-fatal orientation lock rejection on desktop emulators
        }
    }

    return {
        sdkChannel,

        getPlayerDisplayName(): string | null {
            try {
                if (steam?.getPersonaName) {
                    const n = steam.getPersonaName();
                    if (n && n.trim()) return n.trim().slice(0, 14);
                }
                if (tap?.getPlayerName) {
                    const n = tap.getPlayerName();
                    if (n && n.trim()) return n.trim().slice(0, 14);
                }
            } catch {
                // fall through
            }
            return null;
        },

        isHandheldOrDeck(): boolean {
            try {
                if (steam?.isSteamDeck) return Boolean(steam.isSteamDeck());
                if (tap) return true;
            } catch {
                // fall through
            }
            return false;
        },

        syncCloudSave(storageKey: string, payloadJson: string): string {
            try {
                if (steam?.cloudWrite) {
                    const ok = steam.cloudWrite(`${storageKey}.json`, payloadJson);
                    return formatSyncStamp(ok ? 'STEAM' : 'STEAM-LOCAL');
                }
                if (tap?.cloudSave) {
                    const ok = tap.cloudSave(storageKey, payloadJson);
                    return formatSyncStamp(ok ? 'TAPTAP' : 'TAPTAP-LOCAL');
                }
            } catch {
                // graceful fallback to local marker
            }
            return formatSyncStamp(sdkChannel.toUpperCase());
        },

        pullCloudSave(storageKey: string): string | null {
            try {
                if (steam?.cloudRead) {
                    return steam.cloudRead(`${storageKey}.json`) ?? null;
                }
                if (tap?.cloudLoad) {
                    return tap.cloudLoad(storageKey) ?? null;
                }
            } catch {
                // graceful fallback
            }
            return null;
        },

        submitLeaderboard(boardId: LeaderboardBoardId, score: number): boolean {
            try {
                if (steam?.uploadLeaderboardScore) {
                    return Boolean(steam.uploadLeaderboardScore(boardId, score, true));
                }
                if (tap?.submitLeaderboard) {
                    return Boolean(tap.submitLeaderboard(boardId, score));
                }
            } catch {
                return false;
            }
            return true;
        },

        unlockPlatformAchievement(achId: string): boolean {
            try {
                if (steam?.unlockAchievement) {
                    return Boolean(steam.unlockAchievement(achId));
                }
                if (tap?.unlockAchievement) {
                    return Boolean(tap.unlockAchievement(achId));
                }
            } catch {
                return false;
            }
            return true;
        },

        setRichPresence(status: string): void {
            try {
                if (steam?.setRichPresence) {
                    steam.setRichPresence('status', status);
                }
            } catch {
                // optional
            }
        },

        toggleFullscreen(): boolean {
            try {
                if (steam?.toggleFullscreen) return Boolean(steam.toggleFullscreen());
                if (typeof document !== 'undefined') {
                    if (!document.fullscreenElement && document.documentElement?.requestFullscreen) {
                        document.documentElement.requestFullscreen().catch(() => {});
                        return true;
                    }
                    if (document.fullscreenElement && document.exitFullscreen) {
                        document.exitFullscreen().catch(() => {});
                        return true;
                    }
                }
            } catch {
                // ignore
            }
            return false;
        },

        vibrateNative(durationMs: number, intensity = 0.7): void {
            try {
                if (tap?.vibrate) {
                    tap.vibrate(durationMs, intensity);
                }
            } catch {
                // optional
            }
        },

        quitNativeApp(): boolean {
            try {
                if (steam?.quitApp) {
                    steam.quitApp();
                    return true;
                }
            } catch {
                // ignore
            }
            return false;
        },
    };
}
