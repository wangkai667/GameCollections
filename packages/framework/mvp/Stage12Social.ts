/**
 * Stage 12: Asynchronous 3D Ghost Replay Racer, Shareable Ghost Codes & S1 Tactical Season Pass + Daily Bounties
 *
 * Bridges single-player 60Hz deterministic gameplay into rich asynchronous multiplayer competition:
 * - Zero-GC GhostRecorder (6.25 Hz) + quantized compact Shareable Ghost Codes (GH-AFPS-... / GH-ZR-...)
 * - Smooth 3D Holographic GhostPlayback with live split-delta telemetry (±0.xx s AHEAD / BEHIND)
 * - Built-in official Dev Par Ghosts ("DEV ACE" & "NIGHT SHADOW") for instant day-one racing
 * - 15-Tier Tactical Season Pass (S1 · CYBER ECLIPSE) + 3 deterministic Daily Bounties persisted via Cloud Save
 */

import type { GameLocale } from './Stage6Commercial';

export type SocialGameId = 'afps' | 'zr';

// ==================== 1. Asynchronous 3D Ghost Replay & Shareable Codes ====================

export const GHOST_SAMPLE_INTERVAL_SEC = 0.16;
export const GHOST_MAX_SAMPLES = 280;

export const GHOST_FLAG_AIR_OR_DASH = 1;
export const GHOST_FLAG_HOOK_OR_NOVA = 2;
export const GHOST_FLAG_FIRING = 4;

export interface GhostSample {
    t: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    flag: number;
}

export interface GhostRecording {
    game: SocialGameId;
    label: string;
    totalSec: number;
    score: number;
    samples: GhostSample[];
}

export interface GhostPose {
    active: boolean;
    finished: boolean;
    x: number;
    y: number;
    z: number;
    yaw: number;
    flag: number;
    progress: number;
}

export class GhostRecorder {
    private readonly _game: SocialGameId;
    private _samples: GhostSample[] = [];
    private _elapsed = 0;
    private _sampleAcc = 0;
    private _active = false;

    constructor(game: SocialGameId) {
        this._game = game;
    }

    public start(): void {
        this._samples = [];
        this._elapsed = 0;
        this._sampleAcc = GHOST_SAMPLE_INTERVAL_SEC; // capture initial frame immediately
        this._active = true;
    }

    public stop(): void {
        this._active = false;
    }

    public record(dt: number, x: number, y: number, z: number, yaw: number, flag: number): void {
        if (!this._active) return;
        this._elapsed += dt;
        this._sampleAcc += dt;
        if (this._sampleAcc >= GHOST_SAMPLE_INTERVAL_SEC && this._samples.length < GHOST_MAX_SAMPLES) {
            this._sampleAcc -= GHOST_SAMPLE_INTERVAL_SEC;
            this._samples.push({
                t: Math.round(this._elapsed * 100) / 100,
                x: Math.round(x * 10) / 10,
                y: Math.round(y * 10) / 10,
                z: Math.round(z * 10) / 10,
                yaw: Math.round(yaw * 100) / 100,
                flag: flag & 7,
            });
        }
    }

    public finalize(label: string, score: number): GhostRecording {
        this._active = false;
        const cleanLabel = label.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 14) || 'RUNNER';
        return {
            game: this._game,
            label: cleanLabel,
            totalSec: Math.max(0.1, Math.round(this._elapsed * 100) / 100),
            score: Math.max(0, Math.round(score)),
            samples: this._samples.slice(),
        };
    }

    public getSampleCount(): number {
        return this._samples.length;
    }
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(bytes: Uint8Array): string {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const tri = (b0 << 16) | (b1 << 8) | b2;
        out += B64URL[(tri >> 18) & 63];
        out += B64URL[(tri >> 12) & 63];
        if (i + 1 < bytes.length) out += B64URL[(tri >> 6) & 63];
        if (i + 2 < bytes.length) out += B64URL[tri & 63];
    }
    return out;
}

function fromBase64Url(str: string): Uint8Array | null {
    try {
        const clean = str.replace(/=+$/, '');
        if (clean.length % 4 === 1) return null;
        const byteLen = Math.floor((clean.length * 3) / 4);
        const out = new Uint8Array(byteLen);
        let p = 0;
        for (let i = 0; i < clean.length; i += 4) {
            const c0 = B64URL.indexOf(clean[i]);
            const c1 = B64URL.indexOf(clean[i + 1]);
            const c2 = i + 2 < clean.length ? B64URL.indexOf(clean[i + 2]) : 0;
            const c3 = i + 3 < clean.length ? B64URL.indexOf(clean[i + 3]) : 0;
            if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
            const tri = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
            out[p++] = (tri >> 16) & 0xff;
            if (p < byteLen) out[p++] = (tri >> 8) & 0xff;
            if (p < byteLen) out[p++] = tri & 0xff;
        }
        return out;
    } catch {
        return null;
    }
}

/**
 * Compact deterministic friend-shareable Ghost Code codec:
 * Format: GH-AFPS-<base64url> or GH-ZR-<base64url>
 * Downsamples to at most 96 keyframes if longer so codes stay compact (< 1.1 KB) for clipboard sharing.
 */
export function encodeGhostCode(rec: GhostRecording): string {
    const prefix = rec.game === 'afps' ? 'GH-AFPS-' : 'GH-ZR-';
    const src = rec.samples;
    const maxKept = 96;
    const stride = src.length > maxKept ? src.length / maxKept : 1;
    const kept: GhostSample[] = [];
    if (src.length <= maxKept) {
        for (let i = 0; i < src.length; i++) kept.push(src[i]);
    } else {
        for (let i = 0; i < maxKept; i++) {
            kept.push(src[Math.min(src.length - 1, Math.floor(i * stride))]);
        }
        kept[kept.length - 1] = src[src.length - 1];
    }

    const labelBytes = new Uint8Array(12);
    const clean = (rec.label || 'ACE').slice(0, 12);
    for (let i = 0; i < clean.length; i++) labelBytes[i] = clean.charCodeAt(i) & 0x7f;

    // Header: 1(ver) + 12(label) + 2(totalSec*100) + 4(score) + 2(count) = 21 bytes
    // Each sample: 2(t*100) + 2(x*10) + 2(y*10) + 2(z*10) + 2(yaw*100) + 1(flag) = 11 bytes
    const buf = new ArrayBuffer(21 + kept.length * 11);
    const dv = new DataView(buf);
    const u8 = new Uint8Array(buf);
    dv.setUint8(0, 1);
    u8.set(labelBytes, 1);
    dv.setUint16(13, Math.min(65535, Math.max(1, Math.round(rec.totalSec * 100))), true);
    dv.setUint32(15, Math.max(0, Math.round(rec.score)), true);
    dv.setUint16(19, kept.length, true);

    let off = 21;
    for (let i = 0; i < kept.length; i++) {
        const s = kept[i];
        dv.setUint16(off, Math.min(65535, Math.max(0, Math.round(s.t * 100))), true);
        dv.setInt16(off + 2, Math.max(-32760, Math.min(32760, Math.round(s.x * 10))), true);
        dv.setInt16(off + 4, Math.max(-32760, Math.min(32760, Math.round(s.y * 10))), true);
        dv.setInt16(off + 6, Math.max(-32760, Math.min(32760, Math.round(s.z * 10))), true);
        dv.setInt16(off + 8, Math.max(-32760, Math.min(32760, Math.round(s.yaw * 100))), true);
        dv.setUint8(off + 10, s.flag & 7);
        off += 11;
    }

    return prefix + toBase64Url(u8);
}

export function decodeGhostCode(raw: string): GhostRecording | null {
    const trimmed = (raw || '').trim();
    let game: SocialGameId | null = null;
    let payload = '';
    if (trimmed.startsWith('GH-AFPS-')) {
        game = 'afps';
        payload = trimmed.slice(8);
    } else if (trimmed.startsWith('GH-ZR-')) {
        game = 'zr';
        payload = trimmed.slice(6);
    } else {
        return null;
    }
    const bytes = fromBase64Url(payload);
    if (!bytes || bytes.length < 21) return null;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (dv.getUint8(0) !== 1) return null;
    let label = '';
    for (let i = 1; i < 13; i++) {
        const ch = bytes[i];
        if (ch >= 32 && ch <= 126) label += String.fromCharCode(ch);
    }
    label = label.trim() || 'GHOST';
    const totalSec = dv.getUint16(13, true) / 100;
    const score = dv.getUint32(15, true);
    const count = dv.getUint16(19, true);
    if (bytes.length < 21 + count * 11 || count === 0) return null;

    const samples: GhostSample[] = [];
    let off = 21;
    for (let i = 0; i < count; i++) {
        samples.push({
            t: dv.getUint16(off, true) / 100,
            x: dv.getInt16(off + 2, true) / 10,
            y: dv.getInt16(off + 4, true) / 10,
            z: dv.getInt16(off + 6, true) / 10,
            yaw: dv.getInt16(off + 8, true) / 100,
            flag: dv.getUint8(off + 10) & 7,
        });
        off += 11;
    }
    return { game, label, totalSec, score, samples };
}

function lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
}

export class GhostPlayback {
    public recording: GhostRecording | null = null;
    private _cursor = 0;

    public load(rec: GhostRecording | null): void {
        this.recording = rec;
        this._cursor = 0;
    }

    public sampleAt(elapsedSec: number): GhostPose {
        const rec = this.recording;
        if (!rec || rec.samples.length === 0) {
            return { active: false, finished: false, x: 0, y: 0, z: 0, yaw: 0, flag: 0, progress: 0 };
        }
        const s = rec.samples;
        const t = Math.max(0, elapsedSec);
        if (t <= s[0].t) {
            return { active: true, finished: false, x: s[0].x, y: s[0].y, z: s[0].z, yaw: s[0].yaw, flag: s[0].flag, progress: 0 };
        }
        const last = s[s.length - 1];
        if (t >= last.t) {
            return { active: true, finished: true, x: last.x, y: last.y, z: last.z, yaw: last.yaw, flag: last.flag, progress: 1 };
        }
        if (this._cursor >= s.length - 1 || s[this._cursor].t > t) {
            this._cursor = 0;
        }
        while (this._cursor < s.length - 2 && s[this._cursor + 1].t < t) {
            this._cursor++;
        }
        const a = s[this._cursor];
        const b = s[this._cursor + 1];
        const span = Math.max(0.0001, b.t - a.t);
        const f = Math.max(0, Math.min(1, (t - a.t) / span));
        return {
            active: true,
            finished: false,
            x: a.x + (b.x - a.x) * f,
            y: a.y + (b.y - a.y) * f,
            z: a.z + (b.z - a.z) * f,
            yaw: lerpAngle(a.yaw, b.yaw, f),
            flag: f < 0.5 ? a.flag : b.flag,
            progress: Math.min(1, t / Math.max(0.1, rec.totalSec)),
        };
    }
}

/**
 * Computes real-time split delta in seconds vs Ghost Rival:
 * Negative = player is AHEAD of ghost (good, green); Positive = player is BEHIND (red).
 */
export function computeGhostSplitDelta(playerProgress01: number, playerElapsedSec: number, ghost: GhostRecording | null): number {
    if (!ghost || ghost.totalSec <= 0) return 0;
    const clampedP = Math.max(0, Math.min(1, playerProgress01));
    const ghostTimeAtSameProgress = clampedP * ghost.totalSec;
    return Math.round((playerElapsedSec - ghostTimeAtSameProgress) * 100) / 100;
}

/**
 * Generates authentic pre-baked official Dev Par Ghosts so every player has an immediate 3D holographic rival!
 */
export function createDevParGhost(game: SocialGameId): GhostRecording {
    const samples: GhostSample[] = [];
    if (game === 'afps') {
        const totalSec = 22.4;
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
            const p = i / steps;
            const t = Math.round(p * totalSec * 100) / 100;
            // Start at spawn (0, 0, 14), grapple-vault up ramp & weave across mid-arena to finish z=-19!
            const z = 14 - p * 33;
            const x = Math.sin(p * Math.PI * 2.5) * 4.2;
            const vaultArc1 = Math.exp(-Math.pow((p - 0.34) / 0.12, 2)) * 5.2;
            const vaultArc2 = Math.exp(-Math.pow((p - 0.72) / 0.11, 2)) * 4.8;
            const rampLift = p > 0.14 && p < 0.85 ? 1.8 : 0.0;
            const y = Math.round((rampLift + vaultArc1 + vaultArc2) * 10) / 10;
            const dx = Math.cos(p * Math.PI * 2.5) * 4.2 * Math.PI * 2.5;
            const dz = -33;
            const yaw = Math.round(Math.atan2(dx, dz) * 100) / 100;
            let flag = 0;
            if (vaultArc1 > 1.2 || vaultArc2 > 1.2) flag |= GHOST_FLAG_AIR_OR_DASH | GHOST_FLAG_HOOK_OR_NOVA;
            if (i % 4 === 0) flag |= GHOST_FLAG_FIRING;
            samples.push({ t, x: Math.round(x * 10) / 10, y, z: Math.round(z * 10) / 10, yaw, flag });
        }
        return { game: 'afps', label: 'DEV ACE', totalSec, score: 4250, samples };
    }
    const totalSec = 36.0;
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
        const p = i / steps;
        const t = Math.round(p * totalSec * 100) / 100;
        // Tactical midnight street sweep from left flank to center-right & looping rescue lanes
        const x = -7.2 + Math.sin(p * Math.PI * 2.0) * 6.8 + p * 6.4;
        const z = Math.cos(p * Math.PI * 3.0) * 2.6;
        const dx = Math.cos(p * Math.PI * 2.0) * 6.8 * Math.PI * 2 + 6.4;
        const dz = -Math.sin(p * Math.PI * 3.0) * 2.6 * Math.PI * 3;
        const yaw = Math.round(Math.atan2(dx, dz) * 100) / 100;
        let flag = 0;
        if (i % 9 === 0 || i % 9 === 1) flag |= GHOST_FLAG_AIR_OR_DASH;
        if (i % 18 === 0) flag |= GHOST_FLAG_HOOK_OR_NOVA;
        if (i % 3 !== 0) flag |= GHOST_FLAG_FIRING;
        samples.push({ t, x: Math.round(x * 10) / 10, y: 0, z: Math.round(z * 10) / 10, yaw, flag });
    }
    return { game: 'zr', label: 'NIGHT SHADOW', totalSec, score: 3820, samples };
}

// ==================== 2. S1 Tactical Season Pass (15 Tiers) & Daily Bounties ====================

export const SEASON_PASS_ID = 's1_cyber_eclipse';
export const SEASON_NAME_ZH = 'S1 · 赛博日蚀';
export const SEASON_NAME_EN = 'S1 · CYBER ECLIPSE';
export const SEASON_XP_PER_TIER = 100;
export const SEASON_MAX_TIER = 15;

export interface SeasonTitleSpec {
    id: string;
    nameZh: string;
    nameEn: string;
    color: string;
}

export const SEASON_TITLES: readonly SeasonTitleSpec[] = [
    { id: 'none', nameZh: '标准特勤', nameEn: 'OPERATIVE', color: '#94A3B8' },
    { id: 'ghostchaser', nameZh: '追影猎手', nameEn: 'GHOSTCHASER', color: '#38BDF8' },
    { id: 'neon_vanguard', nameZh: '霓虹先锋', nameEn: 'NEON VANGUARD', color: '#22D3EE' },
    { id: 'shadow_runner', nameZh: '暗影疾行者', nameEn: 'SHADOW RUNNER', color: '#C084FC' },
    { id: 'phantom_slayer', nameZh: '幻影终结者', nameEn: 'PHANTOM SLAYER', color: '#F43F5E' },
    { id: 's1_apex', nameZh: 'S1 巅峰主宰', nameEn: 'S1 APEX', color: '#FACC15' },
];

export interface SeasonTierSpec {
    tier: number;
    xpRequired: number;
    credits: number;
    titleId?: string;
    labelZh: string;
    labelEn: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    color: string;
}

export const SEASON_PASS_TIERS: readonly SeasonTierSpec[] = [
    { tier: 1, xpRequired: 100, credits: 60, labelZh: '+60 补给', labelEn: '+60 CREDITS', rarity: 'common', color: '#38BDF8' },
    { tier: 2, xpRequired: 200, credits: 40, titleId: 'ghostchaser', labelZh: '称号·追影猎手', labelEn: '✦ GHOSTCHASER', rarity: 'rare', color: '#38BDF8' },
    { tier: 3, xpRequired: 300, credits: 90, labelZh: '+90 补给', labelEn: '+90 CREDITS', rarity: 'common', color: '#22D3EE' },
    { tier: 4, xpRequired: 400, credits: 110, labelZh: '+110 补给', labelEn: '+110 CREDITS', rarity: 'common', color: '#22D3EE' },
    { tier: 5, xpRequired: 500, credits: 100, titleId: 'neon_vanguard', labelZh: '称号·霓虹先锋', labelEn: '✦ NEON VANGUARD', rarity: 'epic', color: '#22D3EE' },
    { tier: 6, xpRequired: 600, credits: 120, labelZh: '+120 补给', labelEn: '+120 CREDITS', rarity: 'common', color: '#38BDF8' },
    { tier: 7, xpRequired: 700, credits: 140, labelZh: '+140 补给', labelEn: '+140 CREDITS', rarity: 'rare', color: '#A855F7' },
    { tier: 8, xpRequired: 800, credits: 120, titleId: 'shadow_runner', labelZh: '称号·暗影疾行', labelEn: '✦ SHADOW RUNNER', rarity: 'epic', color: '#C084FC' },
    { tier: 9, xpRequired: 900, credits: 150, labelZh: '+150 补给', labelEn: '+150 CREDITS', rarity: 'rare', color: '#A855F7' },
    { tier: 10, xpRequired: 1000, credits: 260, labelZh: '日蚀秘匣 +260', labelEn: 'ECLIPSE +260', rarity: 'epic', color: '#F59E0B' },
    { tier: 11, xpRequired: 1100, credits: 160, labelZh: '+160 补给', labelEn: '+160 CREDITS', rarity: 'rare', color: '#EC4899' },
    { tier: 12, xpRequired: 1200, credits: 160, titleId: 'phantom_slayer', labelZh: '称号·幻影终结', labelEn: '✦ PHANTOM SLAYER', rarity: 'epic', color: '#F43F5E' },
    { tier: 13, xpRequired: 1300, credits: 180, labelZh: '+180 补给', labelEn: '+180 CREDITS', rarity: 'rare', color: '#F43F5E' },
    { tier: 14, xpRequired: 1400, credits: 220, labelZh: '+220 补给', labelEn: '+220 CREDITS', rarity: 'epic', color: '#F59E0B' },
    { tier: 15, xpRequired: 1500, credits: 400, titleId: 's1_apex', labelZh: '终极·S1 巅峰主宰', labelEn: '✦ S1 APEX +400', rarity: 'legendary', color: '#FACC15' },
];

export type DailyBountyKind =
    | 'kills'
    | 'aerial_or_crit'
    | 'parry_or_rescue'
    | 'boss_clear'
    | 'ghost_race'
    | 'style_or_combo';

export interface DailyBountySpec {
    id: string;
    kind: DailyBountyKind;
    target: number;
    xpReward: number;
    creditsReward: number;
    titleZh: string;
    titleEn: string;
    color: string;
}

const AFPS_BOUNTY_POOL: readonly DailyBountySpec[] = [
    { id: 'afps_kills', kind: 'kills', target: 15, xpReward: 85, creditsReward: 45, titleZh: '淘汰 15 名竞技场敌兵', titleEn: 'Eliminate 15 Arena Bots', color: '#38BDF8' },
    { id: 'afps_air', kind: 'aerial_or_crit', target: 6, xpReward: 95, creditsReward: 50, titleZh: '达成 6 次滞空或爆头击杀', titleEn: 'Score 6 Aerial / Headshots', color: '#FACC15' },
    { id: 'afps_parry', kind: 'parry_or_rescue', target: 3, xpReward: 90, creditsReward: 50, titleZh: '蓝拳弹反 3 枚能量弹或飞钩技', titleEn: 'Parry 3 Orbs / Tech Hits', color: '#EC4899' },
    { id: 'afps_boss', kind: 'boss_clear', target: 1, xpReward: 120, creditsReward: 70, titleZh: '击败 1 名首领泰坦或冰镜领主', titleEn: 'Defeat 1 Arena Boss', color: '#F43F5E' },
    { id: 'afps_ghost', kind: 'ghost_race', target: 1, xpReward: 100, creditsReward: 55, titleZh: '开启全息幽灵完成 1 场竞速', titleEn: 'Complete 1 Ghost Rival Run', color: '#22D3EE' },
    { id: 'afps_style', kind: 'style_or_combo', target: 1, xpReward: 95, creditsReward: 50, titleZh: '单局达成 A 级以上风格评价', titleEn: 'Reach Style Rank A+ in Run', color: '#C084FC' },
];

const ZR_BOUNTY_POOL: readonly DailyBountySpec[] = [
    { id: 'zr_kills', kind: 'kills', target: 35, xpReward: 85, creditsReward: 45, titleZh: '清除 35 只暗夜感染者', titleEn: 'Eliminate 35 Night Infected', color: '#38BDF8' },
    { id: 'zr_rescue', kind: 'parry_or_rescue', target: 5, xpReward: 95, creditsReward: 55, titleZh: '营救 5 枚受困市民灵魂', titleEn: 'Rescue 5 Trapped Souls', color: '#67E8F9' },
    { id: 'zr_crit', kind: 'aerial_or_crit', target: 12, xpReward: 90, creditsReward: 50, titleZh: '触发 12 次手术刀精准暴击', titleEn: 'Land 12 Precision Crits', color: '#FACC15' },
    { id: 'zr_boss', kind: 'boss_clear', target: 1, xpReward: 120, creditsReward: 70, titleZh: '击破 1 名暗夜街区首领', titleEn: 'Defeat 1 Street Boss', color: '#F43F5E' },
    { id: 'zr_ghost', kind: 'ghost_race', target: 1, xpReward: 100, creditsReward: 55, titleZh: '开启全息幽灵完成 1 场撤离', titleEn: 'Complete 1 Ghost Rival Run', color: '#22D3EE' },
    { id: 'zr_combo', kind: 'style_or_combo', target: 1, xpReward: 95, creditsReward: 50, titleZh: '单局达成 15 连杀以上', titleEn: 'Reach 15x Combo Streak', color: '#C084FC' },
];

export function getTodayDateKey(now = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function getDailyBounties(game: SocialGameId, dateKey = getTodayDateKey()): DailyBountySpec[] {
    const pool = game === 'afps' ? AFPS_BOUNTY_POOL : ZR_BOUNTY_POOL;
    let hash = 2166136261;
    for (let i = 0; i < dateKey.length; i++) {
        hash ^= dateKey.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const start = Math.abs(hash) % pool.length;
    return [pool[start % pool.length], pool[(start + 2) % pool.length], pool[(start + 4) % pool.length]];
}

export interface SeasonPassState {
    seasonId: string;
    xp: number;
    claimedTiers: number[];
    equippedTitleId: string;
    unlockedTitles: string[];
    bountyDate: string;
    bountyProgress: Record<string, number>;
    claimedBounties: string[];
    ghostEnabled: boolean;
    ghostSource: 'dev' | 'pb' | 'friend';
    pbGhostCode: string;
    pbGhostSec: number;
    friendGhostCode: string;
}

export function createDefaultSeasonState(dateKey = getTodayDateKey()): SeasonPassState {
    return {
        seasonId: SEASON_PASS_ID,
        xp: 0,
        claimedTiers: [],
        equippedTitleId: 'none',
        unlockedTitles: ['none'],
        bountyDate: dateKey,
        bountyProgress: {},
        claimedBounties: [],
        ghostEnabled: true,
        ghostSource: 'dev',
        pbGhostCode: '',
        pbGhostSec: 0,
        friendGhostCode: '',
    };
}

export function normalizeSeasonState(raw: unknown, dateKey = getTodayDateKey()): SeasonPassState {
    const base = createDefaultSeasonState(dateKey);
    if (!raw || typeof raw !== 'object') return base;
    const o = raw as Partial<SeasonPassState>;
    const sameDay = o.bountyDate === dateKey;
    return {
        seasonId: SEASON_PASS_ID,
        xp: Math.max(0, Math.min(SEASON_MAX_TIER * SEASON_XP_PER_TIER, Math.floor(Number(o.xp) || 0))),
        claimedTiers: Array.isArray(o.claimedTiers) ? o.claimedTiers.filter((n) => typeof n === 'number' && n >= 1 && n <= SEASON_MAX_TIER) : [],
        equippedTitleId: typeof o.equippedTitleId === 'string' ? o.equippedTitleId : 'none',
        unlockedTitles: Array.isArray(o.unlockedTitles) && o.unlockedTitles.length > 0 ? Array.from(new Set(['none', ...o.unlockedTitles])) : ['none'],
        bountyDate: dateKey,
        bountyProgress: sameDay && o.bountyProgress && typeof o.bountyProgress === 'object' ? { ...o.bountyProgress } : {},
        claimedBounties: sameDay && Array.isArray(o.claimedBounties) ? [...o.claimedBounties] : [],
        ghostEnabled: typeof o.ghostEnabled === 'boolean' ? o.ghostEnabled : true,
        ghostSource: o.ghostSource === 'pb' || o.ghostSource === 'friend' ? o.ghostSource : 'dev',
        pbGhostCode: typeof o.pbGhostCode === 'string' ? o.pbGhostCode : '',
        pbGhostSec: Math.max(0, Number(o.pbGhostSec) || 0),
        friendGhostCode: typeof o.friendGhostCode === 'string' ? o.friendGhostCode : '',
    };
}

export function getSeasonTier(xp: number): { tier: number; intoTierXp: number; nextTierXp: number; progress01: number } {
    const clamped = Math.max(0, Math.min(SEASON_MAX_TIER * SEASON_XP_PER_TIER, Math.floor(xp)));
    const tier = Math.min(SEASON_MAX_TIER, Math.floor(clamped / SEASON_XP_PER_TIER));
    const intoTierXp = tier >= SEASON_MAX_TIER ? SEASON_XP_PER_TIER : clamped % SEASON_XP_PER_TIER;
    return {
        tier,
        intoTierXp,
        nextTierXp: SEASON_XP_PER_TIER,
        progress01: tier >= SEASON_MAX_TIER ? 1 : intoTierXp / SEASON_XP_PER_TIER,
    };
}

export function grantSeasonXp(state: SeasonPassState, deltaXp: number): { prevTier: number; nextTier: number; leveledUp: boolean } {
    const prevTier = getSeasonTier(state.xp).tier;
    state.xp = Math.min(SEASON_MAX_TIER * SEASON_XP_PER_TIER, state.xp + Math.max(0, Math.round(deltaXp)));
    const nextTier = getSeasonTier(state.xp).tier;
    return { prevTier, nextTier, leveledUp: nextTier > prevTier };
}

export function claimSeasonTier(state: SeasonPassState, tier: number): { ok: boolean; credits: number; titleId?: string } {
    const spec = SEASON_PASS_TIERS.find((t) => t.tier === tier);
    if (!spec) return { ok: false, credits: 0 };
    if (state.xp < spec.xpRequired) return { ok: false, credits: 0 };
    if (state.claimedTiers.includes(tier)) return { ok: false, credits: 0 };
    state.claimedTiers.push(tier);
    if (spec.titleId && !state.unlockedTitles.includes(spec.titleId)) {
        state.unlockedTitles.push(spec.titleId);
        state.equippedTitleId = spec.titleId;
    }
    return { ok: true, credits: spec.credits, titleId: spec.titleId };
}

export function advanceDailyBounty(
    game: SocialGameId,
    state: SeasonPassState,
    kind: DailyBountyKind,
    amount = 1,
    dateKey = getTodayDateKey()
): DailyBountySpec[] {
    if (state.bountyDate !== dateKey) {
        state.bountyDate = dateKey;
        state.bountyProgress = {};
        state.claimedBounties = [];
    }
    const active = getDailyBounties(game, dateKey);
    const newlyCompleted: DailyBountySpec[] = [];
    for (let i = 0; i < active.length; i++) {
        const b = active[i];
        if (b.kind !== kind) continue;
        const prev = state.bountyProgress[b.id] ?? 0;
        if (prev >= b.target) continue;
        const next = Math.min(b.target, prev + Math.max(1, Math.round(amount)));
        state.bountyProgress[b.id] = next;
        if (next >= b.target) newlyCompleted.push(b);
    }
    return newlyCompleted;
}

export function claimDailyBounty(
    game: SocialGameId,
    state: SeasonPassState,
    bountyId: string,
    dateKey = getTodayDateKey()
): { ok: boolean; xp: number; credits: number; leveledUp: boolean } {
    const active = getDailyBounties(game, dateKey);
    const spec = active.find((b) => b.id === bountyId);
    if (!spec) return { ok: false, xp: 0, credits: 0, leveledUp: false };
    if (state.claimedBounties.includes(bountyId)) return { ok: false, xp: 0, credits: 0, leveledUp: false };
    if ((state.bountyProgress[bountyId] ?? 0) < spec.target) return { ok: false, xp: 0, credits: 0, leveledUp: false };
    state.claimedBounties.push(bountyId);
    const res = grantSeasonXp(state, spec.xpReward);
    return { ok: true, xp: spec.xpReward, credits: spec.creditsReward, leveledUp: res.leveledUp };
}

export function getUnclaimedSeasonCount(game: SocialGameId, state: SeasonPassState, dateKey = getTodayDateKey()): number {
    let count = 0;
    const curTier = getSeasonTier(state.xp).tier;
    for (let t = 1; t <= curTier; t++) {
        if (!state.claimedTiers.includes(t)) count++;
    }
    const bounties = getDailyBounties(game, dateKey);
    for (let i = 0; i < bounties.length; i++) {
        const b = bounties[i];
        if ((state.bountyProgress[b.id] ?? 0) >= b.target && !state.claimedBounties.includes(b.id)) count++;
    }
    return count;
}

export function getSeasonTitleSpec(titleId: string): SeasonTitleSpec {
    return SEASON_TITLES.find((t) => t.id === titleId) ?? SEASON_TITLES[0];
}

export function getSeasonTitleLabel(loc: GameLocale, titleId: string): string {
    const sp = getSeasonTitleSpec(titleId);
    return loc === 'en' ? sp.nameEn : sp.nameZh;
}

export function resolveActiveGhost(game: SocialGameId, state: SeasonPassState): GhostRecording | null {
    if (!state.ghostEnabled) return null;
    if (state.ghostSource === 'friend' && state.friendGhostCode) {
        const dec = decodeGhostCode(state.friendGhostCode);
        if (dec && dec.game === game) return dec;
    }
    if (state.ghostSource === 'pb' && state.pbGhostCode) {
        const dec = decodeGhostCode(state.pbGhostCode);
        if (dec && dec.game === game) return dec;
    }
    return createDevParGhost(game);
}
