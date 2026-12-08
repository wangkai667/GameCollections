/**
 * 100% Offline Compact Blueprint & Workshop Level Codec (ZERO network / ZERO cloud APIs).
 *
 * - `RO1-...`  : Compact stroke replay blueprint (save/replay/copy/paste winning paths locally)
 * - `ROL1-...` : Compact custom Workshop level code (save/share/import offline puzzles via clipboard)
 */
import type {
    InkKind,
    InkStroke,
    OrbitLevelSpec,
    PhysicsSeesaw,
    PlatformBlock,
    GravityPlanet,
    RollingBoulder,
    CrystalHazard,
    TwinBuddySpec,
    Vec2,
} from './RainbowOrbitModel';

const CODEC_INK_KINDS: readonly InkKind[] = ['normal', 'bounce', 'boost', 'magnet'];
const CODEC_INK_COLORS: Record<InkKind, string> = {
    normal: '#6366F1',
    bounce: '#EC4899',
    boost: '#14B8A6',
    magnet: '#F59E0B',
};
const CODEC_INK_MULT: Record<InkKind, number> = {
    normal: 1.0,
    bounce: 1.15,
    boost: 1.6,
    magnet: 1.75,
};

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const n = (b0 << 16) | (b1 << 8) | b2;
        out += B64_CHARS[(n >>> 18) & 63];
        out += B64_CHARS[(n >>> 12) & 63];
        if (i + 1 < bytes.length) out += B64_CHARS[(n >>> 6) & 63];
        if (i + 2 < bytes.length) out += B64_CHARS[n & 63];
    }
    return out;
}

function base64UrlToBytes(str: string): Uint8Array | null {
    const clean = str.trim();
    if (!clean.length || clean.length > 8192 || clean.length % 4 === 1) return null;
    const out: number[] = [];
    let buf = 0;
    let bits = 0;
    for (let i = 0; i < clean.length; i++) {
        const idx = B64_CHARS.indexOf(clean[i]);
        if (idx < 0) return null;
        buf = (buf << 6) | idx;
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out.push((buf >>> bits) & 0xff);
        }
    }
    if (bits > 0 && (buf & ((1 << bits) - 1)) !== 0) return null;
    return new Uint8Array(out);
}

function utf8Encode(str: string): Uint8Array {
    const out: number[] = [];
    for (let i = 0; i < str.length; i++) {
        let code = str.charCodeAt(i);
        if (code < 0x80) {
            out.push(code);
        } else if (code < 0x800) {
            out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
            const next = str.charCodeAt(++i);
            const cp = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
            out.push(
                0xf0 | (cp >> 18),
                0x80 | ((cp >> 12) & 0x3f),
                0x80 | ((cp >> 6) & 0x3f),
                0x80 | (cp & 0x3f)
            );
        } else {
            out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
    }
    return new Uint8Array(out);
}

function utf8Decode(bytes: Uint8Array): string | null {
    let out = '';
    let i = 0;
    while (i < bytes.length) {
        const b0 = bytes[i++];
        if (b0 < 0x80) {
            out += String.fromCharCode(b0);
        } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
            const b1 = bytes[i++];
            out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
        } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
            const b1 = bytes[i++];
            const b2 = bytes[i++];
            out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
        } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
            const b1 = bytes[i++];
            const b2 = bytes[i++];
            const b3 = bytes[i++];
            const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
            const adj = cp - 0x10000;
            out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
        } else {
            return null;
        }
    }
    return out;
}

function checksum16(bytes: Uint8Array): number {
    let h = 0x5a3d;
    for (let i = 0; i < bytes.length; i++) {
        h = ((h << 5) - h + bytes[i]) & 0xffff;
    }
    return h;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.max(min, Math.min(max, n));
}

function downsampleStrokePoints(pts: readonly Vec2[], maxPts = 36): Vec2[] {
    if (pts.length <= maxPts) return pts.map((p) => ({ x: p.x, y: p.y }));
    const out: Vec2[] = [];
    for (let i = 0; i < maxPts; i++) {
        const idx = Math.round((i * (pts.length - 1)) / (maxPts - 1));
        out.push({ x: pts[idx].x, y: pts[idx].y });
    }
    return out;
}

/**
 * Encodes player strokes into a compact, checksummed offline code (`RO1-...`).
 */
export function encodeStrokesBlueprint(strokes: readonly InkStroke[]): string {
    const valid = strokes.filter((s) => !s.isLiveRescue && s.points.length >= 2).slice(0, 14);
    const bytes: number[] = [1, valid.length];
    for (const st of valid) {
        const kindIdx = Math.max(0, CODEC_INK_KINDS.indexOf(st.kind));
        const pts = downsampleStrokePoints(st.points, 36);
        bytes.push(kindIdx & 0x0f, pts.length & 0xff);
        for (const p of pts) {
            const qx = Math.max(0, Math.min(640, Math.round(p.x * 0.5)));
            const qy = Math.max(0, Math.min(360, Math.round(p.y * 0.5)));
            bytes.push((qx >> 8) & 0xff, qx & 0xff, (qy >> 8) & 0xff, qy & 0xff);
        }
    }
    const payload = new Uint8Array(bytes);
    const csum = checksum16(payload);
    const full = new Uint8Array(payload.length + 2);
    full[0] = (csum >> 8) & 0xff;
    full[1] = csum & 0xff;
    full.set(payload, 2);
    return `RO1-${bytesToBase64Url(full)}`;
}

/**
 * Decodes an offline `RO1-...` stroke blueprint code back into validated `InkStroke[]`.
 */
export function decodeStrokesBlueprint(code: string): InkStroke[] | null {
    const trimmed = String(code || '').trim();
    if (!trimmed.startsWith('RO1-')) return null;
    const raw = base64UrlToBytes(trimmed.slice(4));
    if (!raw || raw.length < 4) return null;
    const expected = (raw[0] << 8) | raw[1];
    const payload = raw.subarray(2);
    if (checksum16(payload) !== expected) return null;
    if (payload[0] !== 1) return null;
    const count = payload[1];
    if (count > 14) return null;

    const out: InkStroke[] = [];
    let pos = 2;
    for (let s = 0; s < count; s++) {
        if (pos + 2 > payload.length) return null;
        const kindIdx = payload[pos++];
        const nPts = payload[pos++];
        if (kindIdx >= CODEC_INK_KINDS.length || nPts < 2 || nPts > 64) return null;
        if (pos + nPts * 4 > payload.length) return null;
        const kind = CODEC_INK_KINDS[kindIdx];
        const pts: Vec2[] = [];
        for (let i = 0; i < nPts; i++) {
            const qx = (payload[pos++] << 8) | payload[pos++];
            const qy = (payload[pos++] << 8) | payload[pos++];
            if (qx > 645 || qy > 365) return null;
            pts.push({ x: qx * 2, y: qy * 2 });
        }
        let length = 0;
        for (let i = 1; i < pts.length; i++) {
            length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        }
        out.push({
            points: pts,
            kind,
            color: CODEC_INK_COLORS[kind],
            length,
            cost: length * CODEC_INK_MULT[kind],
        });
    }
    return out;
}

interface CompactWorkshopPayload {
    v: 1;
    n: string;
    b: [number, number];
    i: number;
    p: [number, number, number, number, number, number][]; // x, y, r, gr, str/1e6, isGoal(0|1)
    s: [number, number][]; // stars
    c?: [number, number, number, number][]; // crystals: x, y, r, breakable(0|1)
    pl?: [number, number, number, number, number, number][]; // platforms: x, y, w, h, ang*100, bouncy(0|1)
    sw?: [number, number, number, number][]; // seesaws: x, y, w, initAng*100
    bd?: [number, number, number, number][]; // boulders: x, y, r, vx
    tw?: [number, number, number]; // twin: x, y, delay*10
}

/**
 * Encodes a custom Workshop `OrbitLevelSpec` into a compact checksummed offline code (`ROL1-...`).
 */
export function encodeWorkshopLevel(spec: OrbitLevelSpec): string {
    const payload: CompactWorkshopPayload = {
        v: 1,
        n: String(spec.name || '工坊自制关').slice(0, 18),
        b: [Math.round(spec.ballStart.x), Math.round(spec.ballStart.y)],
        i: Math.round(clampNum(spec.inkBudget, 450, 2200, 1000)),
        p: spec.planets.slice(0, 4).map((pl) => [
            Math.round(pl.x),
            Math.round(pl.y),
            Math.round(pl.radius),
            Math.round(pl.gravityRadius),
            Math.round((pl.strength / 1e6) * 10) / 10,
            pl.isGoal ? 1 : 0,
        ]),
        s: spec.stars.slice(0, 3).map((st) => [Math.round(st.x), Math.round(st.y)]),
    };
    if (spec.crystals.length > 0) {
        payload.c = spec.crystals.slice(0, 8).map((cr) => [
            Math.round(cr.x),
            Math.round(cr.y),
            Math.round(cr.radius),
            cr.breakable ? 1 : 0,
        ]);
    }
    if (spec.platforms.length > 0) {
        payload.pl = spec.platforms.slice(0, 8).map((pl) => [
            Math.round(pl.x),
            Math.round(pl.y),
            Math.round(pl.w),
            Math.round(pl.h),
            Math.round((pl.angle ?? 0) * 100),
            pl.bouncy ? 1 : 0,
        ]);
    }
    if (spec.seesaws && spec.seesaws.length > 0) {
        payload.sw = spec.seesaws.slice(0, 4).map((sw) => [
            Math.round(sw.x),
            Math.round(sw.y),
            Math.round(sw.w),
            Math.round((sw.initialAngle ?? 0) * 100),
        ]);
    }
    if (spec.boulders && spec.boulders.length > 0) {
        payload.bd = spec.boulders.slice(0, 3).map((bd) => [
            Math.round(bd.x),
            Math.round(bd.y),
            Math.round(bd.radius),
            Math.round(bd.vx ?? 40),
        ]);
    }
    if (spec.twin) {
        payload.tw = [
            Math.round(spec.twin.x),
            Math.round(spec.twin.y),
            Math.round((spec.twin.delaySec ?? 0.65) * 10),
        ];
    }
    const jsonBytes = utf8Encode(JSON.stringify(payload));
    const csum = checksum16(jsonBytes);
    const full = new Uint8Array(jsonBytes.length + 2);
    full[0] = (csum >> 8) & 0xff;
    full[1] = csum & 0xff;
    full.set(jsonBytes, 2);
    return `ROL1-${bytesToBase64Url(full)}`;
}

/**
 * Decodes an offline `ROL1-...` custom Workshop level code back into a fully sanitized `OrbitLevelSpec`.
 */
export function decodeWorkshopLevel(code: string): OrbitLevelSpec | null {
    const trimmed = String(code || '').trim();
    if (!trimmed.startsWith('ROL1-')) return null;
    const raw = base64UrlToBytes(trimmed.slice(5));
    if (!raw || raw.length < 6) return null;
    const expected = (raw[0] << 8) | raw[1];
    const jsonBytes = raw.subarray(2);
    if (checksum16(jsonBytes) !== expected) return null;
    const jsonText = utf8Decode(jsonBytes);
    if (!jsonText) return null;

    let parsed: CompactWorkshopPayload;
    try {
        parsed = JSON.parse(jsonText) as CompactWorkshopPayload;
    } catch {
        return null;
    }
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.b) || !Array.isArray(parsed.p) || !Array.isArray(parsed.s)) {
        return null;
    }

    const planets: GravityPlanet[] = [];
    for (const row of parsed.p.slice(0, 4)) {
        if (!Array.isArray(row) || row.length < 6) continue;
        const isGoal = row[5] === 1;
        const strM = clampNum(row[4], -25, 25, isGoal ? 16.8 : 13);
        const isRepel = !isGoal && strM < 0;
        planets.push({
            x: clampNum(row[0], 90, 1190, 1020),
            y: clampNum(row[1], 110, 590, 360),
            radius: clampNum(row[2], 32, 76, isGoal ? 60 : 44),
            gravityRadius: clampNum(row[3], 120, 320, isGoal ? 245 : 210),
            strength: strM * 1e6,
            isGoal,
            bodyColor: isGoal ? '#FFE169' : isRepel ? '#FDA4AF' : '#A5F3FC',
            patchColorA: isGoal ? '#FDA4AF' : isRepel ? '#FED7AA' : '#C4B5FD',
            patchColorB: isGoal ? '#93C5FD' : '#FFFFFF',
        });
    }
    if (!planets.some((p) => p.isGoal)) {
        planets.push({
            x: 1030,
            y: 360,
            radius: 60,
            gravityRadius: 245,
            strength: 16800000,
            isGoal: true,
            bodyColor: '#FFE169',
            patchColorA: '#FDA4AF',
            patchColorB: '#93C5FD',
        });
    }

    const stars: Vec2[] = parsed.s
        .slice(0, 3)
        .filter((row) => Array.isArray(row) && row.length >= 2)
        .map((row) => ({
            x: clampNum(row[0], 80, 1200, 640),
            y: clampNum(row[1], 100, 610, 360),
        }));
    if (stars.length === 0) {
        stars.push({ x: 520, y: 340 }, { x: 660, y: 340 }, { x: 800, y: 340 });
    }

    const crystals: CrystalHazard[] = (parsed.c ?? [])
        .slice(0, 8)
        .filter((row) => Array.isArray(row) && row.length >= 3)
        .map((row) => ({
            x: clampNum(row[0], 80, 1200, 640),
            y: clampNum(row[1], 100, 620, 480),
            radius: clampNum(row[2], 22, 46, 32),
            breakable: row[3] === 1,
        }));

    const platforms: PlatformBlock[] = (parsed.pl ?? [])
        .slice(0, 8)
        .filter((row) => Array.isArray(row) && row.length >= 5)
        .map((row) => {
            const bouncy = row[5] === 1;
            return {
                x: clampNum(row[0], 80, 1200, 200),
                y: clampNum(row[1], 110, 630, 320),
                w: clampNum(row[2], 70, 320, 180),
                h: clampNum(row[3], 24, 60, 44),
                angle: clampNum(row[4] / 100, -0.65, 0.65, 0.12),
                color: bouncy ? '#F9A8D4' : '#8A7BFF',
                sideColor: bouncy ? '#EC4899' : '#6957E5',
                bouncy,
            };
        });

    const seesaws: PhysicsSeesaw[] = (parsed.sw ?? [])
        .slice(0, 4)
        .filter((row) => Array.isArray(row) && row.length >= 4)
        .map((row) => ({
            x: clampNum(row[0], 120, 1160, 600),
            y: clampNum(row[1], 140, 580, 410),
            w: clampNum(row[2], 140, 340, 260),
            h: 22,
            initialAngle: clampNum(row[3] / 100, -0.4, 0.4, 0.08),
            maxAngle: 0.45,
            restoring: 0.35,
            color: '#F59E0B',
        }));

    const boulders: RollingBoulder[] = (parsed.bd ?? [])
        .slice(0, 3)
        .filter((row) => Array.isArray(row) && row.length >= 4)
        .map((row) => ({
            x: clampNum(row[0], 90, 1190, 460),
            y: clampNum(row[1], 90, 580, 200),
            radius: clampNum(row[2], 16, 30, 22),
            vx: clampNum(row[3], -140, 140, 42),
            mass: 2.0,
            color: '#64748B',
        }));

    let twin: TwinBuddySpec | undefined;
    if (Array.isArray(parsed.tw) && parsed.tw.length >= 3) {
        twin = {
            x: clampNum(parsed.tw[0], 80, 1200, 195),
            y: clampNum(parsed.tw[1], 100, 600, 260),
            delaySec: clampNum(parsed.tw[2] / 10, 0.1, 2.0, 0.65),
            launchVx: 32,
            color: '#F472B6',
        };
    }

    return {
        id: 900,
        name: String(parsed.n || '工坊自制关').slice(0, 18),
        hint: '离线关卡工坊作品 — 用彩虹笔画出通往太阳星的路！',
        ballStart: {
            x: clampNum(parsed.b[0], 80, 1200, 195),
            y: clampNum(parsed.b[1], 100, 600, 260),
        },
        inkBudget: clampNum(parsed.i, 450, 2200, 1000),
        parInkRatio: 0.35,
        planets,
        stars,
        crystals,
        platforms,
        seesaws: seesaws.length > 0 ? seesaws : undefined,
        boulders: boulders.length > 0 ? boulders : undefined,
        twin,
    };
}
