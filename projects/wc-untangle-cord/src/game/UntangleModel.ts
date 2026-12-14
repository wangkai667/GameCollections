/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.0) — Headless Real-Time Verlet Engine & BFS Solver Model.
 * Pure TypeScript (zero Laya dependency):
 * - 5 Pegboard decks (Dual Rail, Staggered Studio Grid, Circle Ring, Double Ring, Hex Frame)
 * - 4 Signature Audio-Cable Mechanics:
 *   1. ⚡ Matching Colored Audio Jacks (gray holes = staging buffer; colored jack + 0 crossings = chord clear!)
 *   2. 🎧 True 3-End Y-Splitter Earphones (Main 3.5mm + L + R joined by live physical floating Verlet Y-hub!)
 *   3. 🔌 Coiled Short Cables (physical max-reach clamping + elastic stretch tension + interior grid inchworming!)
 *   4. 💍 Coupled Brass Rings (two ropes clasped together must both become clearable simultaneously to burst!)
 * - Exact Bounded BFS Anti-Cheese + A* Shortest-Path Solver for guaranteed depth & smart multi-step Hints!
 */
import {
    BoardShape,
    buildDailyKnotConfig,
    buildLevelConfig,
    DESIGN_W,
    getTodayDateKey,
    HELPER_LIMITS,
    LAYOUT,
    PLUG_STYLES,
    PlugStyle,
    ROPE_COLORS,
    ROPE_FEEL,
    RopeColorId,
    RopeEndId,
    RopeKind,
    TangleLevelConfig,
} from './UntangleConfig';

export interface Vec2 {
    x: number;
    y: number;
}

export interface VerletNode {
    x: number;
    y: number;
    ox: number;
    oy: number;
}

export interface SocketSlot {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    /** Row or ring index for layout hints */
    readonly group: number;
    /** Colored target Audio Jack (⚡); null = gray neutral staging buffer */
    targetColor: RopeColorId | null;
    /** Currently plugged rope ID, or null if empty */
    occupantRopeId: number | null;
    occupantEnd: RopeEndId | null;
    /** True when unlocked via the Board Extra Reserve Socket (🔓 +1 空孔) slot */
    isExtraSocket?: boolean;
    /** Dust-Cap Locked Socket (🔐): requires `clearedCount >= unlockAfterClears` before plugs can enter! */
    unlockAfterClears?: number;
    /** Spring flip-open celebration timer (1 -> 0) played when a dust-cap socket pops open */
    capPopAnim?: number;
    /** Tactile locked rattle timer (1 -> 0) when player taps a sealed Dust-Cap socket */
    capShake?: number;
}

export type RopeState = 'active' | 'snapping' | 'zipping' | 'cleared';

export interface RopeEntity {
    readonly id: number;
    readonly kind: RopeKind;
    readonly color: RopeColorId;
    readonly plugStyleA: PlugStyle;
    readonly plugStyleB: PlugStyle;
    readonly plugStyleC: PlugStyle;
    socketA: number;
    socketB: number;
    /** Non-null only for 3-end 'y_earphone' cables */
    socketC: number | null;
    pinnedA: boolean;
    pinnedB: boolean;
    pinnedC: boolean;
    /** If true, at least one end must be seated in a matching colored target Audio Jack to clear */
    requiresTargetJack: boolean;
    /** If non-null, physical max distance (px) between endpoints (Coiled Short Cable) */
    maxStretch: number | null;
    /** If non-null, shares a Coupled Brass Ring (💍) with another rope of the same group ID */
    ringGroupId: number | null;
    zOrder: number;
    /** Smooth 0..1 lift height when grabbed by player */
    lift: number;
    /** Plug drop squash timers (1 -> 0) */
    squashA: number;
    squashB: number;
    squashC: number;
    /** Metallic bolted anchor rattle timers (1 -> 0) when tapped */
    pinShakeA: number;
    pinShakeB: number;
    pinShakeC: number;
    /** Real-time Verlet chain: full cord (standard) or Trunk A -> Hub (y_earphone) */
    nodes: VerletNode[];
    /** Extra Verlet chains for Y-Earphone branches: Hub -> B (L) and Hub -> C (R) */
    branchB: VerletNode[];
    branchC: VerletNode[];
    /** Floating physical Y-splitter hub node (y_earphone only) */
    hub: VerletNode;
    restLength: number;
    /** Gameplay state */
    state: RopeState;
    clearDelay: number;
    animTimer: number;
    crossingCount: number;
    /** Cached live status flags for crisp renderer cues */
    jackSatisfied: boolean;
    waitingOnRingPartner: boolean;
    /** True while hovering an empty socket whose drop will cascade-clear this rope! */
    willClearPreview: boolean;
    /** Snapshot endpoints for zip-out slingshot animation */
    zipStartA: Vec2;
    zipStartB: Vec2;
    zipStartC: Vec2 | null;
    zipStartHub: Vec2 | null;
    zipTarget: Vec2;
}

export interface CrossingPoint {
    x: number;
    y: number;
    ropeA: number;
    ropeB: number;
}

export interface RingRenderState {
    groupId: number;
    ropeA: number;
    ropeB: number;
    colorA: RopeColorId;
    colorB: RopeColorId;
    x: number;
    y: number;
    oneReady: boolean;
}

export interface DragState {
    ropeId: number;
    end: RopeEndId;
    fromSocket: number;
    x: number;
    y: number;
    rawX: number;
    rawY: number;
    hoverSocket: number | null;
    /** Live count of ropes that will cascade-clear if dropped on hoverSocket right now! */
    hoverClearCount: number;
    /** True if dropping on hoverSocket right now will burst a Coupled Brass Ring (💍) */
    hoverRingBreak: boolean;
    /** True when pulling a short coiled cable past maxStretch */
    overstretched: boolean;
    /** Current stretch ratio (0..1.1) for short coiled cords */
    stretchRatio: number;
    /** Anchor point of the fixed end for rendering max-reach radius on short cords */
    stretchAnchor: Vec2 | null;
    stretchMax: number | null;
}

/** One-handed Tap-to-Select state: tap a plug briefly, then tap any glowing empty socket! */
export interface SelectedPlugState {
    ropeId: number;
    end: RopeEndId;
    fromSocket: number;
    stretchAnchor: Vec2 | null;
    stretchMax: number | null;
}

/** Smooth parabolic mid-air plug hop for one-handed Tap-Select & Free Undo! */
export interface PlugFlightState {
    ropeId: number;
    end: RopeEndId;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    t: number;
    dur: number;
}

export type HintSuggestion =
    | {
          kind: 'move';
          ropeId: number;
          end: RopeEndId;
          fromSocket: number;
          toSocket: number;
      }
    | {
          kind: 'rotate_dial';
          dir: 1 | -1;
      };

export interface PhysicsStepEvents {
    snappedRopes: Array<{
        ropeId: number;
        color: RopeColorId;
        kind: RopeKind;
        combo: number;
        ringBroken: boolean;
        ringPlatinum: boolean;
        ringX: number;
        ringY: number;
        midX: number;
        midY: number;
    }>;
    zippedRopes: Array<{ ropeId: number; color: RopeColorId; midX: number; midY: number }>;
    /** Dust-cap sockets that just popped open as clearedCount hit their threshold! */
    unlockedSockets: Array<{ socketId: number; x: number; y: number }>;
    won: boolean;
    outOfMoves: boolean;
}

export type GameStatus = 'playing' | 'won' | 'failed';

interface RestoredRopeSnapshot {
    ropeId: number;
    socketA: number;
    socketB: number;
    socketC: number | null;
    ringGroupId: number | null;
}

type UndoRecord =
    | {
          kind: 'move';
          ropeId: number;
          end: RopeEndId;
          fromSocket: number;
          toSocket: number;
          prevMovesUsed: number;
          restoredRopes: RestoredRopeSnapshot[];
      }
    | {
          kind: 'rotate_dial';
          dir: 1 | -1;
          prevMovesUsed: number;
          restoredRopes: RestoredRopeSnapshot[];
      };

interface SimRope {
    id: number;
    kind: RopeKind;
    color: RopeColorId;
    a: number;
    b: number;
    c: number | null;
    pinnedA: boolean;
    pinnedB: boolean;
    pinnedC: boolean;
    requiresTargetJack: boolean;
    maxStretch: number | null;
    ringGroupId: number | null;
}

type SolverStep = HintSuggestion;

// ============================================================================
// Pure Math & Geometry Helpers
// ============================================================================

export function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Strict interior segment-segment intersection (ignores shared endpoints so adjacent plugs never false-cross).
 */
export function segmentIntersectStrict(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Vec2 | null {
    const rX = b.x - a.x;
    const rY = b.y - a.y;
    const sX = d.x - c.x;
    const sY = d.y - c.y;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) < 1e-6) return null;

    const qpX = c.x - a.x;
    const qpY = c.y - a.y;
    const t = (qpX * sY - qpY * sX) / denom;
    const u = (qpX * rY - qpY * rX) / denom;

    const eps = 0.015;
    if (t > eps && t < 1 - eps && u > eps && u < 1 - eps) {
        return { x: a.x + t * rX, y: a.y + t * rY };
    }
    return null;
}

/**
 * Full rope-segment collision check between two DIFFERENT ropes:
 * 1. Strict interior X-intersection (segmentIntersectStrict)
 * 2. Plug/node-through-interior overlap (catches collinear same-row chords passing straight across another rope's plug!)
 */
export function segmentsCollide(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Vec2 | null {
    const strict = segmentIntersectStrict(a, b, c, d);
    if (strict) return strict;

    const threshSq = 22 * 22;
    const checkPtOnSeg = (p: Vec2, s0: Vec2, s1: Vec2): Vec2 | null => {
        const dx = s1.x - s0.x;
        const dy = s1.y - s0.y;
        const l2 = dx * dx + dy * dy;
        if (l2 < 1e-4) return null;
        const t = ((p.x - s0.x) * dx + (p.y - s0.y) * dy) / l2;
        if (t <= 0.04 || t >= 0.96) return null;
        const px = s0.x + t * dx;
        const py = s0.y + t * dy;
        const ex = p.x - px;
        const ey = p.y - py;
        return ex * ex + ey * ey < threshSq ? { x: p.x, y: p.y } : null;
    };

    return (
        checkPtOnSeg(c, a, b) ??
        checkPtOnSeg(d, a, b) ??
        checkPtOnSeg(a, c, d) ??
        checkPtOnSeg(b, c, d)
    );
}

function pointToSegmentDistSq(p: Vec2, a: Vec2, b: Vec2): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) {
        const ex = p.x - a.x;
        const ey = p.y - a.y;
        return ex * ex + ey * ey;
    }
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    return (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
}

function computeYCentroid(a: Vec2, b: Vec2, c: Vec2): Vec2 {
    return {
        x: (a.x + b.x + c.x) / 3,
        y: (a.y + b.y + c.y) / 3,
    };
}

function getSegmentsForPositions(a: Vec2, b: Vec2, c: Vec2 | null): Array<[Vec2, Vec2]> {
    if (!c) return [[a, b]];
    const h = computeYCentroid(a, b, c);
    return [
        [a, h],
        [b, h],
        [c, h],
    ];
}

const Y_HUB_COLLIDE_SQ = 22 * 22;

/**
 * Full collision check between two ropes' segment lists.
 * Also catches coincident/overlapping Y-Earphone hubs (e.g. symmetric triangles `(0,4,8)` & `(2,6,10)`
 * on `hex_frame`/`circle_ring`), where all 6 rays meet at `t=1, u=1` and would bypass strict interior eps!
 */
function ropeSegmentsCollide(
    s1: readonly [Vec2, Vec2][],
    s2: readonly [Vec2, Vec2][]
): Vec2 | null {
    const len1 = s1.length;
    const len2 = s2.length;
    if (len1 === 3 && len2 === 3) {
        const h1 = s1[0][1];
        const h2 = s2[0][1];
        const dx = h1.x - h2.x;
        const dy = h1.y - h2.y;
        if (dx * dx + dy * dy < Y_HUB_COLLIDE_SQ) {
            return { x: (h1.x + h2.x) * 0.5, y: (h1.y + h2.y) * 0.5 };
        }
    }
    for (let u = 0; u < len1; u++) {
        const a0 = s1[u][0];
        const a1 = s1[u][1];
        for (let v = 0; v < len2; v++) {
            const hit = segmentsCollide(a0, a1, s2[v][0], s2[v][1]);
            if (hit) return hit;
        }
    }
    return null;
}

// ============================================================================
// Main Audio Patchbay Soft-Body Physics & BFS-Verified Puzzle Model
// ============================================================================

const CODEC_SHAPES: readonly BoardShape[] = [
    'dual_rail',
    'studio_grid',
    'circle_ring',
    'double_ring',
    'hex_frame',
];

const CODEC_COLORS: readonly RopeColorId[] = [
    'coral',
    'cobalt',
    'sun',
    'mint',
    'tangerine',
    'violet',
    'sky',
    'berry',
];

export type CustomKnotKind = 'friend' | 'help';

export type CreatorVerifyResult =
    | { ok: true; code: string; minMoves: number; crossings: number }
    | { ok: false; reasonZh: string };

export class UntangleModel {
    public config: TangleLevelConfig = buildLevelConfig(1);
    public sockets: SocketSlot[] = [];
    public ropes: RopeEntity[] = [];
    public crossings: CrossingPoint[] = [];
    public drag: DragState | null = null;
    public selectedPlug: SelectedPlugState | null = null;
    public plugFlight: PlugFlightState | null = null;
    public activeHint: HintSuggestion | null = null;
    public lastMoveWasDial = false;

    public status: GameStatus = 'playing';
    public snipMode = false;
    public movesUsed = 0;
    public moveBudget = 4;
    public parMoves = 1;
    /** Exact solver-verified shortest solution depth for the loaded level */
    public verifiedMinMoves = 1;
    public clearedCount = 0;
    public totalRopes = 0;
    public cascadeCombo = 0;
    public maxCascadeCombo = 0;
    public reviveUsed = false;
    /** Brief peak-tension micro-hitstop (32–52ms) freezing snap release without ever stalling UI! */
    public hitstopTimer = 0;

    /** Daily Knot offline mode state */
    public isDailyMode = false;
    public dailyDateKey: string | null = null;

    /** Zero-Server Viral Mode: UGC Creator Studio ("拧结出题") & Custom Knot Play ("好友结 / 求助残局") */
    public isCreatorMode = false;
    public isCustomKnotMode = false;
    public customKnotCode: string | null = null;
    public customKnotKind: CustomKnotKind | null = null;

    /** Center DJ Turntable Rotary Inner Dial (🔄) state */
    public hasRotaryDial = false;
    public innerSocketStart = 0;
    public innerSocketCount = 0;
    public dialAngleOffset = 0;
    public dialTotalTurns = 0;
    public dialBounce = 0;
    public dialBlockedShake = 0;

    /** Board-edge Locked Reserve Extra Socket (🔓 +1 空孔) — high-conversion IAA & coin relief slot (Lv 3+) */
    public extraSocketPos: Vec2 | null = null;
    public extraSocketUnlocked = false;
    /** Mid-game +3 bonus moves lifeline (1x per level when low on moves!) */
    public bonusMovesUsed = false;
    /** True if the player used Snip Scissors on this level (caps max star rating at 2★ to preserve pure-logic 3★ prestige) */
    public snipUsed = false;

    public helpersRemaining = {
        hint: HELPER_LIMITS.hint,
        snip: HELPER_LIMITS.snip,
    };

    private _zCounter = 10;
    private _settleTimer = 0;
    private _pendingClearCheck = false;
    private _undoStack: UndoRecord[] = [];
    private _pendingUndoRecord: UndoRecord | null = null;
    private _pendingRingBrokenInfo = new Map<number, { x: number; y: number; platinum: boolean }>();
    private _dialAnimTimer = 0;
    private _dialStartOffset = 0;
    private _innerBaseAngles: number[] = [];
    /** Reusable zero-GC scratch containers for 60Hz Verlet physics stepping */
    private readonly _stepEvents: PhysicsStepEvents = {
        snappedRopes: [],
        zippedRopes: [],
        unlockedSockets: [],
        won: false,
        outOfMoves: false,
    };
    private _pendingUnlockedSockets: Array<{ socketId: number; x: number; y: number }> = [];
    private readonly _scratchPosA: Vec2 = { x: 0, y: 0 };
    private readonly _scratchPosB: Vec2 = { x: 0, y: 0 };
    private readonly _scratchPosC: Vec2 = { x: 0, y: 0 };
    private readonly _scratchHub: Vec2 = { x: 0, y: 0 };
    /** Zero-GC scratch buffers for 60/120Hz drag recomputeCrossings() */
    private readonly _activeRopesScratch: RopeEntity[] = [];
    private readonly _segsScratch: Array<Array<[Vec2, Vec2]>> = [];
    private readonly _dragAnchorScratch: Vec2 = { x: 0, y: 0 };
    private readonly _crossingsBufA: CrossingPoint[] = [];
    private readonly _crossingsBufB: CrossingPoint[] = [];
    private _crossingsFlip = false;

    constructor(level = 1, customSeed?: number) {
        this.loadLevel(level, customSeed);
    }

    public loadLevel(level: number, customSeed?: number, ddaBonusMoves = 0): void {
        this._loadWithConfig(buildLevelConfig(level, customSeed), ddaBonusMoves);
    }

    /** Loads today's deterministic 100% offline Daily Master Knot (📅 每日一结)! */
    public loadDailyKnot(dateKey: string = getTodayDateKey(), ddaBonusMoves = 0): void {
        this._loadWithConfig(buildDailyKnotConfig(dateKey), ddaBonusMoves);
    }

    // ============================================================================
    // Zero-Server Custom Knot Codec & UGC Creator Studio ("拧结出题" / "求助残局")
    // ============================================================================

    /**
     * Encodes the current active board state into a compact, URL-safe, 100% lossless knot code:
     * `k1-<shapeIdx><baseSockHex><flagsHex><reachHex2>-<jacks>-<ropes>`
     * Zero server required — works natively inside WeChat share query & Web URL `?knot=<code>`!
     */
    public encodeCurrentBoardAsKnot(): string {
        if (!this.isCreatorMode) {
            this._flushPendingClearCheckIfNeeded();
        }
        const shapeIdx = Math.max(0, CODEC_SHAPES.indexOf(this.config.shape));
        let baseSockCount = 0;
        for (let i = 0; i < this.sockets.length; i++) {
            if (!this.sockets[i].isExtraSocket) baseSockCount++;
        }
        baseSockCount = Math.max(8, Math.min(14, baseSockCount));
        const flags = (this.hasRotaryDial ? 1 : 0) | (this.extraSocketUnlocked ? 2 : 0);

        let shortReach = this.config.shortMaxReach || ROPE_FEEL.SHORT_CORD_MAX_REACH;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state === 'active' && r.maxStretch !== null) {
                shortReach = r.maxStretch;
                break;
            }
        }
        const reachOffset = Math.max(0, Math.min(255, Math.round(shortReach - 300)));
        const reachHex = reachOffset.toString(16).padStart(2, '0');
        const header = `${shapeIdx.toString(16)}${baseSockCount.toString(16)}${flags.toString(16)}${reachHex}`;

        let jacks = '';
        for (let i = 0; i < this.sockets.length; i++) {
            const tc = this.sockets[i].targetColor;
            if (!tc) continue;
            const cIdx = CODEC_COLORS.indexOf(tc);
            if (cIdx >= 0) {
                jacks += `${i.toString(16)}${cIdx.toString(16)}`;
            }
        }
        if (jacks.length === 0) jacks = '_';

        let ropesStr = '';
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state !== 'active') continue;
            const cIdx = Math.max(0, CODEC_COLORS.indexOf(r.color));
            const aHex = r.socketA.toString(16);
            const bHex = r.socketB.toString(16);
            const cHex = r.kind === 'y_earphone' && r.socketC !== null ? r.socketC.toString(16) : 'z';
            const f1 =
                (r.pinnedA ? 1 : 0) |
                (r.pinnedB ? 2 : 0) |
                (r.pinnedC ? 4 : 0) |
                (r.requiresTargetJack ? 8 : 0);
            const f2 = (r.maxStretch !== null ? 1 : 0) | (((r.ringGroupId ?? 0) & 3) << 1);
            ropesStr += `${cIdx.toString(16)}${aHex}${bHex}${cHex}${f1.toString(16)}${f2.toString(16)}`;
        }

        let capsStr = '';
        for (let i = 0; i < this.sockets.length; i++) {
            const need = this.sockets[i].unlockAfterClears ?? 0;
            const remNeed = Math.max(0, need - this.clearedCount);
            if (remNeed > 0 && remNeed <= 9) {
                capsStr += `${i.toString(16)}${remNeed.toString(16)}`;
            }
        }

        return capsStr.length > 0
            ? `k1-${header}-${jacks}-${ropesStr}-${capsStr}`
            : `k1-${header}-${jacks}-${ropesStr}`;
    }

    /**
     * Validates and loads a shared Custom Knot code (`friend` challenge or `help` rescue board).
     * Returns `false` safely without mutating the current board if the code is malformed.
     */
    public loadCustomKnot(code: string, kind: CustomKnotKind = 'friend'): boolean {
        if (typeof code !== 'string') return false;
        const trimmed = code.trim();
        const parts = trimmed.split('-');
        if ((parts.length !== 4 && parts.length !== 5) || parts[0] !== 'k1') return false;

        const [, header, jacksPart, ropesPart, capsPart] = parts;
        if (header.length !== 5 || !/^[0-9a-f]{5}$/i.test(header)) return false;

        const shapeIdx = parseInt(header[0], 16);
        const baseSockCount = parseInt(header[1], 16);
        const flags = parseInt(header[2], 16);
        const reachOffset = parseInt(header.slice(3, 5), 16);

        if (shapeIdx < 0 || shapeIdx >= CODEC_SHAPES.length) return false;
        if (baseSockCount < 8 || baseSockCount > 14) return false;
        if (flags < 0 || flags > 3) return false;

        const shape = CODEC_SHAPES[shapeIdx];
        const hasRotaryDial = (flags & 1) !== 0 && shape === 'double_ring';
        const extraUnlocked = (flags & 2) !== 0;
        const shortMaxReach = 300 + reachOffset;

        let expectedBaseSockets = baseSockCount;
        if (shape === 'dual_rail') expectedBaseSockets = Math.max(4, Math.floor(baseSockCount / 2)) * 2;
        else if (shape === 'studio_grid') expectedBaseSockets = Math.max(8, Math.min(14, baseSockCount));
        else if (shape === 'double_ring') expectedBaseSockets = Math.max(9, Math.min(14, baseSockCount));
        else if (shape === 'hex_frame') expectedBaseSockets = Math.max(12, baseSockCount);
        const totalSockets = expectedBaseSockets + (extraUnlocked ? 1 : 0);

        // Parse and validate target jacks before touching model state
        const parsedJacks: Array<{ socketId: number; color: RopeColorId }> = [];
        if (jacksPart !== '_') {
            if (jacksPart.length === 0 || jacksPart.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(jacksPart)) {
                return false;
            }
            for (let i = 0; i < jacksPart.length; i += 2) {
                const sockId = parseInt(jacksPart[i], 16);
                const cIdx = parseInt(jacksPart[i + 1], 16);
                if (sockId < 0 || sockId >= totalSockets || cIdx < 0 || cIdx >= CODEC_COLORS.length) {
                    return false;
                }
                parsedJacks.push({ socketId: sockId, color: CODEC_COLORS[cIdx] });
            }
        }

        // Parse and validate ropes before touching model state
        if (ropesPart.length === 0 || ropesPart.length % 6 !== 0) return false;
        const ropeCount = ropesPart.length / 6;
        if (ropeCount < 1 || ropeCount > 8) return false;

        const occupied = new Set<number>();
        const parsedSim: SimRope[] = [];
        let yCount = 0;
        let shortCount = 0;
        let pinnedCount = 0;
        let maxRingGroup = 0;

        for (let i = 0; i < ropeCount; i++) {
            const blk = ropesPart.slice(i * 6, i * 6 + 6);
            if (!/^[0-9a-f]{3}[0-9a-fz][0-9a-f]{2}$/i.test(blk)) return false;
            const cIdx = parseInt(blk[0], 16);
            const a = parseInt(blk[1], 16);
            const b = parseInt(blk[2], 16);
            const cChar = blk[3].toLowerCase();
            const c = cChar === 'z' ? null : parseInt(cChar, 16);
            const f1 = parseInt(blk[4], 16);
            const f2 = parseInt(blk[5], 16);

            if (cIdx < 0 || cIdx >= CODEC_COLORS.length) return false;
            if (a < 0 || a >= totalSockets || b < 0 || b >= totalSockets || a === b) return false;
            if (c !== null && (c < 0 || c >= totalSockets || c === a || c === b)) return false;
            if (occupied.has(a) || occupied.has(b) || (c !== null && occupied.has(c))) return false;
            occupied.add(a);
            occupied.add(b);
            if (c !== null) occupied.add(c);

            const pinnedA = (f1 & 1) !== 0;
            const pinnedB = (f1 & 2) !== 0;
            const pinnedC = c !== null && (f1 & 4) !== 0;
            const requiresTargetJack = (f1 & 8) !== 0;
            const isShort = c === null && (f2 & 1) !== 0;
            const ringRaw = (f2 >> 1) & 3;
            const ringGroupId = ringRaw > 0 ? ringRaw : null;

            if (c !== null) yCount++;
            if (isShort) shortCount++;
            if (pinnedA) pinnedCount++;
            if (pinnedB) pinnedCount++;
            if (pinnedC) pinnedCount++;
            if (ringGroupId && ringGroupId > maxRingGroup) maxRingGroup = ringGroupId;

            parsedSim.push({
                id: i + 1,
                kind: c !== null ? 'y_earphone' : 'standard',
                color: CODEC_COLORS[cIdx],
                a,
                b,
                c,
                pinnedA,
                pinnedB,
                pinnedC,
                requiresTargetJack,
                maxStretch: isShort ? shortMaxReach : null,
                ringGroupId,
            });
        }

        // Require at least 1 empty socket unless a rotary dial is active
        if (occupied.size >= totalSockets && !hasRotaryDial) return false;

        // Parse optional 5th segment: Dust-Cap Locked Sockets `<socketHex><clearsHex>`
        const parsedCaps: Array<{ socketId: number; clears: number }> = [];
        if (capsPart !== undefined) {
            if (capsPart.length === 0 || capsPart.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(capsPart)) {
                return false;
            }
            const capSeen = new Set<number>();
            for (let i = 0; i < capsPart.length; i += 2) {
                const sId = parseInt(capsPart[i], 16);
                const clears = parseInt(capsPart[i + 1], 16);
                if (sId < 0 || sId >= totalSockets || clears < 1 || clears > 9 || capSeen.has(sId) || occupied.has(sId)) {
                    return false;
                }
                capSeen.add(sId);
                parsedCaps.push({ socketId: sId, clears });
            }
            // Must still leave at least 1 open unlocked empty socket unless a rotary dial is active
            if (occupied.size + parsedCaps.length >= totalSockets && !hasRotaryDial) return false;
        }

        // Validate semantic invariants before mutating live board state:
        // 1) Every target-jack rope must have at least one matching colored jack on the board
        const jackColorSet = new Set<RopeColorId>();
        for (let i = 0; i < parsedJacks.length; i++) jackColorSet.add(parsedJacks[i].color);
        for (let i = 0; i < parsedSim.length; i++) {
            if (parsedSim[i].requiresTargetJack && !jackColorSet.has(parsedSim[i].color)) {
                return false;
            }
        }
        // 2) Sanitize orphan single-rope ring groups (a brass ring must couple >= 2 ropes)
        const ringCounts = new Map<number, number>();
        for (let i = 0; i < parsedSim.length; i++) {
            const rg = parsedSim[i].ringGroupId;
            if (rg !== null) ringCounts.set(rg, (ringCounts.get(rg) ?? 0) + 1);
        }
        for (let i = 0; i < parsedSim.length; i++) {
            const rg = parsedSim[i].ringGroupId;
            if (rg !== null && (ringCounts.get(rg) ?? 0) < 2) {
                parsedSim[i].ringGroupId = null;
            }
        }
        // 3) Validate short coiled cables & Dust-Cap invariants without mutating live rotary dial state!
        const savedInnerStart = this.innerSocketStart;
        const savedInnerCount = this.innerSocketCount;
        const savedInnerAngles = this._innerBaseAngles;
        const tempSockets = this._buildBoardSockets(shape, baseSockCount);
        this.innerSocketStart = savedInnerStart;
        this.innerSocketCount = savedInnerCount;
        this._innerBaseAngles = savedInnerAngles;

        if (extraUnlocked) {
            const savedSockets = this.sockets;
            const savedDial = this.hasRotaryDial;
            this.sockets = tempSockets;
            this.hasRotaryDial = hasRotaryDial;
            const extraPos = this._computeReserveSocketPos();
            this.sockets = savedSockets;
            this.hasRotaryDial = savedDial;
            tempSockets.push({
                id: tempSockets.length,
                x: extraPos.x,
                y: extraPos.y,
                group: 99,
                targetColor: null,
                occupantRopeId: null,
                occupantEnd: null,
                isExtraSocket: true,
            });
        }
        // Dust-Cap sockets must never sit on a rotating inner dial socket or require more clears than ropes exist!
        for (let i = 0; i < parsedCaps.length; i++) {
            const cap = parsedCaps[i];
            if (cap.clears >= parsedSim.length) return false;
            if (hasRotaryDial && tempSockets[cap.socketId]?.group === 1) return false;
        }
        for (let i = 0; i < parsedSim.length; i++) {
            const sr = parsedSim[i];
            if (sr.maxStretch !== null) {
                const sa = tempSockets[sr.a];
                const sb = tempSockets[sr.b];
                if (!sa || !sb || Math.hypot(sa.x - sb.x, sa.y - sb.y) > sr.maxStretch + 6) {
                    return false;
                }
            }
        }

        // Validation succeeded — commit cleanly to model!
        this._resetBoardRuntimeState();
        this.isDailyMode = false;
        this.dailyDateKey = null;
        this.isCreatorMode = false;
        this.isCustomKnotMode = true;
        this.customKnotCode = trimmed;
        this.customKnotKind = kind;
        this.hasRotaryDial = hasRotaryDial;

        this.config = {
            level: 10,
            seed: 0,
            tier: 1,
            subStep: 1,
            shape,
            badgeZh: kind === 'help' ? '🤝 帮好友解残局' : '😈 好友亲手拧的结',
            isBoss: false,
            hasRotaryDial,
            mechanicTipZh: null,
            socketCount: expectedBaseSockets,
            ropeCount: parsedSim.length,
            yCableCount: yCount,
            targetJackCount: parsedJacks.length,
            shortCordCount: shortCount,
            shortMaxReach,
            ringPairCount: maxRingGroup,
            pinnedEnds: pinnedCount,
            scrambleMoves: 4,
            minMoves: 1,
            maxMoves: 10,
            moveSlack: 3,
            minCrossings: 1,
        };

        this.sockets = this._buildBoardSockets(shape, baseSockCount);
        if (extraUnlocked) {
            this.extraSocketPos = this._computeReserveSocketPos();
            this.unlockExtraSocket();
        }
        for (let i = 0; i < parsedJacks.length; i++) {
            const j = parsedJacks[i];
            if (this.sockets[j.socketId]) {
                this.sockets[j.socketId].targetColor = j.color;
            }
        }
        for (let i = 0; i < parsedCaps.length; i++) {
            const c = parsedCaps[i];
            if (this.sockets[c.socketId]) {
                this.sockets[c.socketId].unlockAfterClears = c.clears;
            }
        }

        this.totalRopes = parsedSim.length;
        this._materializeSimRopes(parsedSim);
        // _finalizeLevelBudget runs exact solveCurrentBoard() once and calibrates verifiedMinMoves, parMoves & budget!
        this._finalizeLevelBudget(Math.max(2, parsedSim.length), 1);
        return true;
    }

    /**
     * Enters UGC Knot Creator Studio ("亲手拧结出题"):
     * Loads a clean 0-crossing 4-rope board where plugs can be freely dragged & braided without auto-clearing!
     */
    public loadCreatorCanvas(shape: BoardShape = 'studio_grid'): void {
        const cleanShape: BoardShape =
            shape === 'double_ring' || shape === 'dual_rail' ? shape : 'studio_grid';
        const hasDial = cleanShape === 'double_ring';

        this._resetBoardRuntimeState();
        this.isDailyMode = false;
        this.dailyDateKey = null;
        this.isCreatorMode = true;
        this.isCustomKnotMode = false;
        this.customKnotCode = null;
        this.customKnotKind = null;
        this.hasRotaryDial = hasDial;

        this.config = {
            level: 10,
            seed: 0,
            tier: 1,
            subStep: 1,
            shape: cleanShape,
            badgeZh: '拧结出题工坊',
            isBoss: false,
            hasRotaryDial: hasDial,
            mechanicTipZh: null,
            socketCount: 10,
            ropeCount: 4,
            yCableCount: 0,
            targetJackCount: cleanShape === 'studio_grid' ? 2 : cleanShape === 'double_ring' ? 1 : 0,
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 0,
            scrambleMoves: 0,
            minMoves: 1,
            maxMoves: 10,
            moveSlack: 99,
            minCrossings: 2,
        };

        this.sockets = this._buildBoardSockets(cleanShape, 10);

        let sim: SimRope[];
        if (cleanShape === 'double_ring') {
            // 7 outer [0..6] + 3 inner [7..9]; clean 0-crossing radial spokes + bottom chord, 2 empty outer holes (1, 6)!
            this.sockets[0].targetColor = 'coral';
            sim = [
                {
                    id: 1,
                    kind: 'standard',
                    color: 'coral',
                    a: 0,
                    b: 7,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: true,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 2,
                    kind: 'standard',
                    color: 'cobalt',
                    a: 2,
                    b: 8,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 3,
                    kind: 'standard',
                    color: 'sun',
                    a: 5,
                    b: 9,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 4,
                    kind: 'standard',
                    color: 'mint',
                    a: 3,
                    b: 4,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
            ];
        } else if (cleanShape === 'dual_rail') {
            // 5 top [0..4] + 5 bottom [5..9]; 4 parallel vertical cords + 2 right-edge empty sockets (4, 9)!
            sim = [
                {
                    id: 1,
                    kind: 'standard',
                    color: 'coral',
                    a: 0,
                    b: 5,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 2,
                    kind: 'standard',
                    color: 'cobalt',
                    a: 1,
                    b: 6,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 3,
                    kind: 'standard',
                    color: 'sun',
                    a: 2,
                    b: 7,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 4,
                    kind: 'standard',
                    color: 'mint',
                    a: 3,
                    b: 8,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
            ];
        } else {
            // studio_grid [4, 2, 4] = 10 sockets: top [0..3], mid [4, 5] empty, bot [6..9]; 2 colored jacks on top!
            this.sockets[0].targetColor = 'coral';
            this.sockets[1].targetColor = 'cobalt';
            sim = [
                {
                    id: 1,
                    kind: 'standard',
                    color: 'coral',
                    a: 0,
                    b: 6,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: true,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 2,
                    kind: 'standard',
                    color: 'cobalt',
                    a: 1,
                    b: 7,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: true,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 3,
                    kind: 'standard',
                    color: 'sun',
                    a: 2,
                    b: 8,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
                {
                    id: 4,
                    kind: 'standard',
                    color: 'mint',
                    a: 3,
                    b: 9,
                    c: null,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                },
            ];
        }

        this.totalRopes = sim.length;
        this.moveBudget = 999;
        this.parMoves = 3;
        this.verifiedMinMoves = 1;
        this.extraSocketPos = null;
        this._materializeSimRopes(sim);
        for (let k = 0; k < 25; k++) {
            this.stepPhysics(1 / 60);
        }
        this.recomputeCrossings();
    }

    /**
     * Runs A* solvability & entanglement verification on the creator's knot before exporting a shareable code!
     */
    public verifyAndExportCreatorKnot(): CreatorVerifyResult {
        this.recomputeCrossings();
        if (this.crossings.length < 2) {
            return { ok: false, reasonZh: '再多拧几下！至少制造 2 处交叉才能出题' };
        }
        const sim = this._snapshotSimRopes();
        if (sim.length === 0) {
            return { ok: false, reasonZh: '盘面上还没有可解的线缆' };
        }
        const ev = this._evaluateSimState(sim);
        if (ev.clearableIds.size > 0) {
            return { ok: false, reasonZh: '还有线没缠进去，把它也交叉拧上吧！' };
        }
        const solved = this.solveCurrentBoard(10);
        if (!solved) {
            return { ok: false, reasonZh: '这个结太死啦（超过 10 步解不开），松一两下再试' };
        }
        return {
            ok: true,
            code: this.encodeCurrentBoardAsKnot(),
            minMoves: solved.depth,
            crossings: this.crossings.length,
        };
    }

    private _resetBoardRuntimeState(): void {
        this.innerSocketStart = 0;
        this.innerSocketCount = 0;
        this.dialAngleOffset = 0;
        this.dialTotalTurns = 0;
        this.dialBounce = 0;
        this.dialBlockedShake = 0;
        this._dialAnimTimer = 0;
        this._dialStartOffset = 0;
        this._innerBaseAngles = [];

        this.status = 'playing';
        this.snipMode = false;
        this.drag = null;
        this.selectedPlug = null;
        this.plugFlight = null;
        this.activeHint = null;
        this.lastMoveWasDial = false;
        this.movesUsed = 0;
        this.clearedCount = 0;
        this.cascadeCombo = 0;
        this.maxCascadeCombo = 0;
        this.reviveUsed = false;
        this.extraSocketPos = null;
        this.extraSocketUnlocked = false;
        this.bonusMovesUsed = false;
        this.snipUsed = false;
        this.hitstopTimer = 0;
        this._zCounter = 10;
        this._settleTimer = 0;
        this._pendingClearCheck = false;
        this._undoStack = [];
        this._pendingUndoRecord = null;
        this._pendingRingBrokenInfo.clear();
        this._pendingUnlockedSockets = [];
        this.helpersRemaining = {
            hint: HELPER_LIMITS.hint,
            snip: HELPER_LIMITS.snip,
        };
    }

    private _loadWithConfig(cfg: TangleLevelConfig, ddaBonusMoves = 0): void {
        this.config = cfg;
        this.isDailyMode = Boolean(cfg.isDaily);
        this.dailyDateKey = cfg.dailyDateKey ?? null;
        this.isCreatorMode = false;
        this.isCustomKnotMode = false;
        this.customKnotCode = null;
        this.customKnotKind = null;
        this.hasRotaryDial = Boolean(cfg.hasRotaryDial && cfg.shape === 'double_ring');
        this._resetBoardRuntimeState();

        this._generateLevel(Math.max(0, Math.min(ROPE_FEEL.DDA_MAX_BONUS_MOVES, Math.floor(ddaBonusMoves))));
    }

    public getRemainingMoves(): number {
        return Math.max(0, this.moveBudget - this.movesUsed);
    }

    public getActiveRopeCount(): number {
        let count = 0;
        for (let i = 0; i < this.ropes.length; i++) {
            if (this.ropes[i].state === 'active') count++;
        }
        return count;
    }

    public getUnsatisfiedJackCount(): number {
        let count = 0;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state === 'active' && r.requiresTargetJack && !r.jackSatisfied) count++;
        }
        return count;
    }

    public getStarsEarned(): 1 | 2 | 3 {
        let stars: 1 | 2 | 3 = 1;
        if (this.movesUsed <= this.parMoves) stars = 3;
        else if (this.movesUsed <= this.parMoves + 2) stars = 2;
        // Using Snip Scissors caps star rating at 2★ so pure-logic 3★ stays earned & prestigious!
        if (this.snipUsed && stars === 3) return 2;
        return stars;
    }

    /** True if a socket is currently sealed under a Dust-Cap awaiting `unlockAfterClears` cleared ropes */
    public isSocketCapped(socketId: number, clearedOverride?: number): boolean {
        const s = this.sockets[socketId];
        if (!s || !s.unlockAfterClears || s.unlockAfterClears <= 0) return false;
        const cleared = clearedOverride !== undefined ? clearedOverride : this.clearedCount;
        return cleared < s.unlockAfterClears;
    }

    /** Remaining rope clears required to flip open a Dust-Cap socket (0 if already open) */
    public getSocketCapRemaining(socketId: number): number {
        const s = this.sockets[socketId];
        if (!s || !s.unlockAfterClears || s.unlockAfterClears <= 0) return 0;
        return Math.max(0, s.unlockAfterClears - this.clearedCount);
    }

    /** Checks if player tapped directly on a sealed Dust-Cap socket and triggers tactile lid rattle! */
    public tryTapCappedSocket(
        x: number,
        y: number
    ): { socketId: number; x: number; y: number; remaining: number } | null {
        if (this.status !== 'playing' || this.snipMode) return null;
        for (let i = 0; i < this.sockets.length; i++) {
            const s = this.sockets[i];
            const rem = this.getSocketCapRemaining(s.id);
            if (rem <= 0) continue;
            const vp = this.getSocketVisualPos(s.id);
            if (Math.hypot(x - vp.x, y - vp.y) <= ROPE_FEEL.PLUG_PICK_RADIUS) {
                s.capShake = 1;
                return { socketId: s.id, x: vp.x, y: vp.y, remaining: rem };
            }
        }
        return null;
    }

    public canUndo(): boolean {
        return this.status === 'playing' && !this.drag && this._undoStack.length > 0;
    }

    public canRevive(): boolean {
        return this.status === 'failed' && !this.reviveUsed;
    }

    public canUnlockExtraSocket(): boolean {
        return this.status === 'playing' && !this.extraSocketUnlocked && this.extraSocketPos !== null;
    }

    /** Unlocks the board-edge Reserve Extra Socket (🔓 +1 空孔) as a real interactive staging hole for this level! */
    public unlockExtraSocket(): number | null {
        if (!this.canUnlockExtraSocket() || !this.extraSocketPos) return null;
        const id = this.sockets.length;
        this.sockets.push({
            id,
            x: this.extraSocketPos.x,
            y: this.extraSocketPos.y,
            group: 99,
            targetColor: null,
            occupantRopeId: null,
            occupantEnd: null,
            isExtraSocket: true,
        });
        this.extraSocketUnlocked = true;
        this.activeHint = null;
        return id;
    }

    public getRopeById(id: number): RopeEntity | undefined {
        for (let i = 0; i < this.ropes.length; i++) {
            if (this.ropes[i].id === id) return this.ropes[i];
        }
        return undefined;
    }

    public getSocketPos(socketId: number): Vec2 {
        const s = this.sockets[socketId];
        return s ? { x: s.x, y: s.y } : { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY };
    }

    /** Returns live animated visual coordinates for sockets (smoothly tracks DJ inner platter spin!) */
    public getSocketVisualPos(socketId: number): Vec2 {
        const out: Vec2 = { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY };
        this._writeSocketVisualPos(socketId, out);
        return out;
    }

    /** Zero-GC socket visual position writer used inside 60Hz Verlet loops */
    private _writeSocketVisualPos(socketId: number, out: Vec2): void {
        const s = this.sockets[socketId];
        if (!s) {
            out.x = LAYOUT.boardCenterX;
            out.y = LAYOUT.boardCenterY;
            return;
        }
        if (
            this.hasRotaryDial &&
            this.innerSocketCount > 0 &&
            socketId >= this.innerSocketStart &&
            socketId < this.innerSocketStart + this.innerSocketCount &&
            Math.abs(this.dialAngleOffset) > 0.001
        ) {
            const idx = socketId - this.innerSocketStart;
            const baseAng = this._innerBaseAngles[idx] ?? 0;
            const ang = baseAng + this.dialAngleOffset;
            out.x = LAYOUT.boardCenterX + Math.cos(ang) * 114;
            out.y = LAYOUT.boardCenterY + Math.sin(ang) * 136;
            return;
        }
        out.x = s.x;
        out.y = s.y;
    }

    /** Zero-GC helper populating which of the 6 musical audio stems are currently electrified live! */
    public fillActiveStemMask(outMask: boolean[], outColors?: Array<RopeColorId | null>): number {
        for (let i = 0; i < outMask.length; i++) {
            outMask[i] = false;
            if (outColors) outColors[i] = null;
        }
        let activeCount = 0;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            const stemIdx = (r.id - 1) % outMask.length;
            if (outColors && outColors[stemIdx] === null) {
                outColors[stemIdx] = r.color;
            }
            const electrified = r.state !== 'active' || (r.requiresTargetJack && r.jackSatisfied);
            if (electrified && !outMask[stemIdx]) {
                outMask[stemIdx] = true;
                activeCount++;
            }
        }
        return activeCount;
    }

    /** Returns live coordinates of all active Coupled Brass Rings (💍) for rendering */
    public getActiveRings(): RingRenderState[] {
        const groups = new Map<number, RopeEntity[]>();
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state !== 'active' || r.ringGroupId === null) continue;
            let list = groups.get(r.ringGroupId);
            if (!list) {
                list = [];
                groups.set(r.ringGroupId, list);
            }
            list.push(r);
        }

        const out: RingRenderState[] = [];
        groups.forEach((list, groupId) => {
            if (list.length < 2) return;
            const rA = list[0];
            const rB = list[1];
            const hit = this._findVisualCrossingBetween(rA, rB);
            const mA = this._getRopeVisualMidpoint(rA);
            const mB = this._getRopeVisualMidpoint(rB);
            const x = hit ? hit.x : (mA.x + mB.x) * 0.5;
            const y = hit ? hit.y : (mA.y + mB.y) * 0.5;
            const readyA = rA.crossingCount === 0 && rA.jackSatisfied;
            const readyB = rB.crossingCount === 0 && rB.jackSatisfied;
            out.push({
                groupId,
                ropeA: rA.id,
                ropeB: rB.id,
                colorA: rA.color,
                colorB: rB.color,
                x,
                y,
                oneReady: readyA !== readyB,
            });
        });
        return out;
    }

    /** Checks whether an empty socket is within physical reach of the currently dragged OR tap-selected short coiled cord */
    public isSocketReachableForCurrentDrag(socketId: number): boolean {
        const anchor = this.drag?.stretchAnchor ?? this.selectedPlug?.stretchAnchor ?? null;
        const max = this.drag?.stretchMax ?? this.selectedPlug?.stretchMax ?? null;
        if (anchor === null || max === null) return true;
        const s = this.sockets[socketId];
        if (!s) return false;
        const d = Math.hypot(s.x - anchor.x, s.y - anchor.y);
        return d <= max + 1;
    }

    /** Activates one-handed Tap-to-Select mode on a plug so the player can simply tap an empty socket next! */
    public selectPlug(ropeId: number, end: RopeEndId): boolean {
        if (this.status !== 'playing' || this.drag || this.snipMode) return false;
        this._flushPendingClearCheckIfNeeded();
        if (this.movesUsed >= this.moveBudget || this.getActiveRopeCount() === 0) return false;
        const rope = this.getRopeById(ropeId);
        if (!rope || rope.state !== 'active' || this._isRopeEndPinned(rope, end)) return false;
        const fromSocket = this._getRopeEndSocket(rope, end);
        let stretchAnchor: Vec2 | null = null;
        let stretchMax: number | null = null;
        if (rope.kind === 'standard' && rope.maxStretch !== null) {
            const otherSock = end === 'A' ? rope.socketB : rope.socketA;
            const os = this.sockets[otherSock];
            stretchAnchor = { x: os.x, y: os.y };
            stretchMax = rope.maxStretch;
        }
        rope.zOrder = ++this._zCounter;
        this.selectedPlug = { ropeId, end, fromSocket, stretchAnchor, stretchMax };
        return true;
    }

    public clearSelectedPlug(): void {
        this.selectedPlug = null;
    }

    /** If a plug is tap-selected and user taps an empty socket, snaps it smoothly there! */
    public tryTapEmptySocketForSelected(
        x: number,
        y: number
    ):
        | { kind: 'none' }
        | { kind: 'out_of_reach'; x: number; y: number }
        | { kind: 'capped'; x: number; y: number; remaining: number }
        | {
              kind: 'moved';
              ropeId: number;
              color: RopeColorId;
              fromSocket: number;
              toSocket: number;
              crossingsBefore: number;
              crossingsAfter: number;
              jackPoweredNow: boolean;
          } {
        if (!this.selectedPlug || this.status !== 'playing' || this.drag || this.snipMode) {
            return { kind: 'none' };
        }
        this._flushPendingClearCheckIfNeeded();
        if (this.movesUsed >= this.moveBudget || this.getActiveRopeCount() === 0) {
            this.selectedPlug = null;
            return { kind: 'none' };
        }
        const sel = this.selectedPlug;
        const rope = this.getRopeById(sel.ropeId);
        if (!rope || rope.state !== 'active') {
            this.selectedPlug = null;
            return { kind: 'none' };
        }

        // Find nearest empty socket within generous tap radius (and report tactile rattle if capped!)
        let nearest: SocketSlot | null = null;
        let bestDist: number = ROPE_FEEL.SOCKET_SNAP_RADIUS;
        let hitCapped: { x: number; y: number; remaining: number; sock: SocketSlot } | null = null;
        for (let i = 0; i < this.sockets.length; i++) {
            const s = this.sockets[i];
            if (s.occupantRopeId !== null || s.id === sel.fromSocket) continue;
            const vp = this.getSocketVisualPos(s.id);
            const d = Math.hypot(x - vp.x, y - vp.y);
            if (d < bestDist) {
                const capRem = this.getSocketCapRemaining(s.id);
                if (capRem > 0) {
                    hitCapped = { x: vp.x, y: vp.y, remaining: capRem, sock: s };
                } else {
                    bestDist = d;
                    nearest = s;
                }
            }
        }
        if (!nearest) {
            if (hitCapped) {
                hitCapped.sock.capShake = 1;
                return { kind: 'capped', x: hitCapped.x, y: hitCapped.y, remaining: hitCapped.remaining };
            }
            return { kind: 'none' };
        }

        if (sel.stretchAnchor && sel.stretchMax !== null) {
            if (Math.hypot(nearest.x - sel.stretchAnchor.x, nearest.y - sel.stretchAnchor.y) > sel.stretchMax + 1) {
                return { kind: 'out_of_reach', x: nearest.x, y: nearest.y };
            }
        }

        const crossingsBefore = this.crossings.length;
        const wasJackSat = rope.jackSatisfied;
        const prevMovesUsed = this.movesUsed;
        this.selectedPlug = null;
        this.lastMoveWasDial = false;
        this._startPlugFlight(rope.id, sel.end, sel.fromSocket, nearest.id);
        this._moveRopeEndInternal(rope, sel.end, nearest.id, false);
        if (!this.isCreatorMode) this.movesUsed++;
        this.activeHint = null;
        this.cascadeCombo = 0;

        this._pendingUndoRecord = {
            kind: 'move',
            ropeId: rope.id,
            end: sel.end,
            fromSocket: sel.fromSocket,
            toSocket: nearest.id,
            prevMovesUsed,
            restoredRopes: [],
        };
        this._undoStack.push(this._pendingUndoRecord);
        if (this._undoStack.length > 36) this._undoStack.shift();

        this.recomputeCrossings();
        const jackPoweredNow = rope.requiresTargetJack && !wasJackSat && rope.jackSatisfied;
        this._pendingClearCheck = true;
        this._settleTimer = Math.max(ROPE_FEEL.SETTLE_CHECK_SEC, ROPE_FEEL.PLUG_FLIGHT_SEC * 0.9);

        return {
            kind: 'moved',
            ropeId: rope.id,
            color: rope.color,
            fromSocket: sel.fromSocket,
            toSocket: nearest.id,
            crossingsBefore,
            crossingsAfter: this.crossings.length,
            jackPoweredNow,
        };
    }

    // ============================================================================
    // Tactile Drag-and-Drop Plug Interaction
    // ============================================================================

    public beginDrag(
        x: number,
        y: number
    ):
        | { kind: 'none' }
        | { kind: 'pinned'; x: number; y: number }
        | { kind: 'picked'; ropeId: number; end: RopeEndId; fromSocket: number }
        | { kind: 'snipped'; ropeId: number; color: RopeColorId; midX: number; midY: number } {
        if (this.status !== 'playing' || this.drag) return { kind: 'none' };
        this._flushPendingClearCheckIfNeeded();
        if (this.getActiveRopeCount() === 0) return { kind: 'none' };

        if (this.snipMode) {
            const rope = this._pickRopeBodyAt(x, y, 32);
            if (!rope) return { kind: 'none' };
            return this._executeSnip(rope);
        }

        if (this.movesUsed >= this.moveBudget) return { kind: 'none' };

        let bestRope: RopeEntity | null = null;
        let bestEnd: RopeEndId = 'A';
        let bestDist: number = ROPE_FEEL.PLUG_PICK_RADIUS;
        let hitPinned: { x: number; y: number; rope: RopeEntity; end: RopeEndId } | null = null;

        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state !== 'active') continue;
            const ends: Array<{ end: RopeEndId; sock: number; pinned: boolean }> = [
                { end: 'A', sock: r.socketA, pinned: r.pinnedA },
                { end: 'B', sock: r.socketB, pinned: r.pinnedB },
            ];
            if (r.kind === 'y_earphone' && r.socketC !== null) {
                ends.push({ end: 'C', sock: r.socketC, pinned: r.pinnedC });
            }

            for (let k = 0; k < ends.length; k++) {
                const item = ends[k];
                const vp = this.getSocketVisualPos(item.sock);
                const d = Math.hypot(x - vp.x, y - vp.y);
                if (d < bestDist) {
                    if (item.pinned) {
                        hitPinned = { x: vp.x, y: vp.y, rope: r, end: item.end };
                    } else {
                        bestDist = d;
                        bestRope = r;
                        bestEnd = item.end;
                    }
                }
            }
        }

        if (!bestRope) {
            if (hitPinned) {
                if (hitPinned.end === 'A') hitPinned.rope.pinShakeA = 1;
                else if (hitPinned.end === 'B') hitPinned.rope.pinShakeB = 1;
                else hitPinned.rope.pinShakeC = 1;
                return { kind: 'pinned', x: hitPinned.x, y: hitPinned.y };
            }
            return { kind: 'none' };
        }

        this.selectedPlug = null;
        this.plugFlight = null;
        const fromSocket = this._getRopeEndSocket(bestRope, bestEnd);
        bestRope.zOrder = ++this._zCounter;

        let stretchAnchor: Vec2 | null = null;
        let stretchMax: number | null = null;
        if (bestRope.kind === 'standard' && bestRope.maxStretch !== null) {
            const otherSock = bestEnd === 'A' ? bestRope.socketB : bestRope.socketA;
            const os = this.sockets[otherSock];
            stretchAnchor = { x: os.x, y: os.y };
            stretchMax = bestRope.maxStretch;
        }

        this.drag = {
            ropeId: bestRope.id,
            end: bestEnd,
            fromSocket,
            x,
            y,
            rawX: x,
            rawY: y,
            hoverSocket: null,
            hoverClearCount: 0,
            hoverRingBreak: false,
            overstretched: false,
            stretchRatio: 0,
            stretchAnchor,
            stretchMax,
        };
        this._triggerPlugPickupPluck(bestRope, bestEnd);
        this._applyDragCoords(x, y);
        this._updateHoverClearPreview();
        this.recomputeCrossings();
        return { kind: 'picked', ropeId: bestRope.id, end: bestEnd, fromSocket };
    }

    public updateDrag(
        x: number,
        y: number
    ): {
        hoverChanged: boolean;
        hoverSocket: number | null;
        hoverClearCount: number;
        hoverRingBreak: boolean;
        newlyOverstretched: boolean;
        stretchRatio: number;
        crossingDelta: number;
        dissolvedCrossings: Vec2[];
        brushedNewCord: boolean;
    } {
        if (!this.drag) {
            return {
                hoverChanged: false,
                hoverSocket: null,
                hoverClearCount: 0,
                hoverRingBreak: false,
                newlyOverstretched: false,
                stretchRatio: 0,
                crossingDelta: 0,
                dissolvedCrossings: [],
                brushedNewCord: false,
            };
        }
        const prevHover = this.drag.hoverSocket;
        const prevOver = this.drag.overstretched;
        const prevRawX = this.drag.rawX;
        const prevRawY = this.drag.rawY;
        const prevCrossingsList = this.crossings;
        this._applyDragCoords(x, y);
        const hoverChanged = prevHover !== this.drag.hoverSocket;
        if (hoverChanged) {
            this._updateHoverClearPreview();
        }
        this.recomputeCrossings();

        // Collect exact (x, y) coordinates where red crossing knots just dissolved while sweeping!
        const dissolvedCrossings: Vec2[] = [];
        if (prevCrossingsList.length > 0) {
            for (let i = 0; i < prevCrossingsList.length; i++) {
                const oldCp = prevCrossingsList[i];
                let stillExists = false;
                for (let j = 0; j < this.crossings.length; j++) {
                    const curCp = this.crossings[j];
                    if (
                        (curCp.ropeA === oldCp.ropeA && curCp.ropeB === oldCp.ropeB) ||
                        (curCp.ropeA === oldCp.ropeB && curCp.ropeB === oldCp.ropeA)
                    ) {
                        stillExists = true;
                        break;
                    }
                }
                if (!stillExists) {
                    dissolvedCrossings.push({ x: oldCp.x, y: oldCp.y });
                }
            }
        }

        // Detect ANY newly crossed cord (even if another crossing dissolved in the same frame!)
        // and inject a velocity-aligned physical rubber nudge along the player's drag direction!
        let brushedNewCord = false;
        const dragVx = Math.max(-4.8, Math.min(4.8, (this.drag.rawX - prevRawX) * 0.28));
        const dragVy = Math.max(-4.8, Math.min(4.8, (this.drag.rawY - prevRawY) * 0.28));
        const hasVel = dragVx * dragVx + dragVy * dragVy > 0.08;
        for (let j = 0; j < this.crossings.length; j++) {
            const curCp = this.crossings[j];
            let existed = false;
            for (let i = 0; i < prevCrossingsList.length; i++) {
                const oldCp = prevCrossingsList[i];
                if (
                    (curCp.ropeA === oldCp.ropeA && curCp.ropeB === oldCp.ropeB) ||
                    (curCp.ropeA === oldCp.ropeB && curCp.ropeB === oldCp.ropeA)
                ) {
                    existed = true;
                    break;
                }
            }
            if (!existed) {
                brushedNewCord = true;
                const otherId = curCp.ropeA === this.drag.ropeId ? curCp.ropeB : curCp.ropeA;
                const otherRope = this.getRopeById(otherId);
                if (otherRope && otherRope.state === 'active') {
                    const midIdx = Math.floor(otherRope.nodes.length * 0.5);
                    const nd = otherRope.nodes[midIdx];
                    if (nd) {
                        // In Verlet (x - ox) is velocity, so subtracting dragV pushes node in +dragV direction!
                        nd.ox -= hasVel ? dragVx : 2.2;
                        nd.oy -= hasVel ? dragVy : 2.2;
                    }
                }
            }
        }

        return {
            hoverChanged,
            hoverSocket: this.drag.hoverSocket,
            hoverClearCount: this.drag.hoverClearCount,
            hoverRingBreak: this.drag.hoverRingBreak,
            newlyOverstretched: !prevOver && this.drag.overstretched,
            stretchRatio: this.drag.stretchRatio,
            crossingDelta: this.crossings.length - prevCrossingsList.length,
            dissolvedCrossings,
            brushedNewCord,
        };
    }

    /** Computes live cascade preview when hovering an empty socket so player feels clear opportunities BEFORE release! */
    private _updateHoverClearPreview(): void {
        for (let i = 0; i < this.ropes.length; i++) {
            this.ropes[i].willClearPreview = false;
        }
        if (this.isCreatorMode || !this.drag || this.drag.hoverSocket === null) {
            if (this.drag) {
                this.drag.hoverClearCount = 0;
                this.drag.hoverRingBreak = false;
            }
            return;
        }
        const sim = this._snapshotSimRopes();
        const after = this._applySimMoveWithCascade(sim, {
            kind: 'move',
            ropeId: this.drag.ropeId,
            end: this.drag.end,
            fromSocket: this.drag.fromSocket,
            toSocket: this.drag.hoverSocket,
        });
        const afterIds = new Set<number>(after.map((r) => r.id));
        let cleared = 0;
        let ringBroken = false;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state === 'active' && !afterIds.has(r.id)) {
                r.willClearPreview = true;
                cleared++;
                if (r.ringGroupId !== null) ringBroken = true;
            }
        }
        this.drag.hoverClearCount = cleared;
        this.drag.hoverRingBreak = ringBroken;
    }

    /** Injects a gentle upward silicone unplug pluck wave when lifting a plug out of a socket */
    private _triggerPlugPickupPluck(rope: RopeEntity, end: RopeEndId): void {
        const chain =
            rope.kind === 'y_earphone'
                ? end === 'A'
                    ? rope.nodes
                    : end === 'B'
                      ? rope.branchB
                      : rope.branchC
                : rope.nodes;
        const n = chain.length;
        for (let k = 1; k < n - 1; k++) {
            const t = k / (n - 1);
            const bias = end === 'A' ? 1 - t : t;
            chain[k].oy += 3.4 * Math.sin(t * Math.PI) * (0.4 + 0.6 * bias);
        }
    }

    private _applyDragCoords(rawX: number, rawY: number): void {
        if (!this.drag) return;
        const cx = Math.max(40, Math.min(710, rawX));
        const cy = Math.max(196, Math.min(1090, rawY));
        this.drag.rawX = cx;
        this.drag.rawY = cy;

        if (this.drag.stretchAnchor && this.drag.stretchMax !== null) {
            const ax = this.drag.stretchAnchor.x;
            const ay = this.drag.stretchAnchor.y;
            const dx = cx - ax;
            const dy = cy - ay;
            const dist = Math.hypot(dx, dy);
            this.drag.stretchRatio = Math.min(1.12, dist / Math.max(1, this.drag.stretchMax));
            if (dist > this.drag.stretchMax + 3) {
                this.drag.overstretched = true;
                const extra = Math.min(ROPE_FEEL.SHORT_CORD_OVERPULL_PX, (dist - this.drag.stretchMax) * 0.18);
                const clamped = this.drag.stretchMax + extra;
                this.drag.x = ax + (dx / dist) * clamped;
                this.drag.y = ay + (dy / dist) * clamped;
            } else {
                this.drag.overstretched = false;
                this.drag.x = cx;
                this.drag.y = cy;
            }
        } else {
            this.drag.overstretched = false;
            this.drag.stretchRatio = 0;
            this.drag.x = cx;
            this.drag.y = cy;
        }

        this.drag.hoverSocket = this._findSnapEmptySocket(
            this.drag.rawX,
            this.drag.rawY,
            this.drag.fromSocket,
            this.drag.stretchAnchor,
            this.drag.stretchMax
        );
    }

    public endDrag():
        | { kind: 'none' }
        | { kind: 'returned'; ropeId: number; socketId: number; overstretched: boolean }
        | {
              kind: 'moved';
              ropeId: number;
              end: RopeEndId;
              fromSocket: number;
              toSocket: number;
              crossingsAfter: number;
              jackPoweredNow: boolean;
          } {
        if (!this.drag) return { kind: 'none' };
        const d = this.drag;
        const rope = this.getRopeById(d.ropeId);
        this.drag = null;
        this.selectedPlug = null;
        for (let i = 0; i < this.ropes.length; i++) {
            this.ropes[i].willClearPreview = false;
        }

        if (!rope || rope.state !== 'active') return { kind: 'none' };

        const targetSocket = d.hoverSocket;
        if (
            targetSocket === null ||
            targetSocket === d.fromSocket ||
            this.sockets[targetSocket].occupantRopeId !== null ||
            this.isSocketCapped(targetSocket)
        ) {
            if (d.end === 'A') rope.squashA = 1;
            else if (d.end === 'B') rope.squashB = 1;
            else rope.squashC = 1;
            this._triggerPlugDropWave(rope, d.end);
            this.recomputeCrossings();
            return { kind: 'returned', ropeId: rope.id, socketId: d.fromSocket, overstretched: d.overstretched };
        }

        const wasJackSat = rope.jackSatisfied;
        const prevMovesUsed = this.movesUsed;
        this.lastMoveWasDial = false;
        this._moveRopeEndInternal(rope, d.end, targetSocket);
        if (!this.isCreatorMode) this.movesUsed++;
        this.activeHint = null;
        this.cascadeCombo = 0;

        this._pendingUndoRecord = {
            kind: 'move',
            ropeId: rope.id,
            end: d.end,
            fromSocket: d.fromSocket,
            toSocket: targetSocket,
            prevMovesUsed,
            restoredRopes: [],
        };
        this._undoStack.push(this._pendingUndoRecord);
        if (this._undoStack.length > 36) this._undoStack.shift();

        this._triggerPlugDropWave(rope, d.end);
        this.recomputeCrossings();
        const jackPoweredNow = rope.requiresTargetJack && !wasJackSat && rope.jackSatisfied;

        this._pendingClearCheck = true;
        this._settleTimer = ROPE_FEEL.SETTLE_CHECK_SEC;

        return {
            kind: 'moved',
            ropeId: rope.id,
            end: d.end,
            fromSocket: d.fromSocket,
            toSocket: targetSocket,
            crossingsAfter: this.crossings.length,
            jackPoweredNow,
        };
    }

    /** Programmatic move helper for automated verification & solver playback */
    public movePlugToSocket(ropeId: number, end: RopeEndId, targetSocket: number): boolean {
        if (this.status !== 'playing') return false;
        this._flushPendingClearCheckIfNeeded();
        if (this.movesUsed >= this.moveBudget) return false;
        const rope = this.getRopeById(ropeId);
        if (!rope || rope.state !== 'active') return false;
        if (this._isRopeEndPinned(rope, end)) return false;
        if (end === 'C' && rope.kind !== 'y_earphone') return false;

        const fromSocket = this._getRopeEndSocket(rope, end);
        const sFrom = this.sockets[fromSocket];
        const sTo = this.sockets[targetSocket];
        if (!sTo || sTo.occupantRopeId !== null || targetSocket === fromSocket || this.isSocketCapped(targetSocket)) return false;

        if (rope.kind === 'standard' && rope.maxStretch !== null) {
            const other = this.sockets[end === 'A' ? rope.socketB : rope.socketA];
            if (Math.hypot(sTo.x - other.x, sTo.y - other.y) > rope.maxStretch + 1) return false;
        }

        this.beginDrag(sFrom.x, sFrom.y);
        this.updateDrag(sTo.x, sTo.y);
        const res = this.endDrag();
        return res.kind === 'moved';
    }

    // ============================================================================
    // Interactive DJ Turntable Rotary Inner Dial (🔄)
    // ============================================================================

    public rotateInnerDial(
        dir: 1 | -1 = 1
    ):
        | { kind: 'disabled' }
        | { kind: 'empty' }
        | { kind: 'blocked_short' }
        | { kind: 'rotated'; movedEnds: number; crossingsAfter: number } {
        if (!this.hasRotaryDial || this.innerSocketCount < 2 || this.status !== 'playing' || this.drag || this.snipMode) {
            return { kind: 'disabled' };
        }
        if (this._dialAnimTimer > 0.06) return { kind: 'disabled' };
        this._flushPendingClearCheckIfNeeded();
        if (this.movesUsed >= this.moveBudget || this.getActiveRopeCount() === 0) {
            return { kind: 'disabled' };
        }

        const sim = this._snapshotSimRopes();
        let hasInnerPlug = false;
        for (let i = 0; i < sim.length; i++) {
            const r = sim[i];
            if (
                this._isInnerSocket(r.a) ||
                this._isInnerSocket(r.b) ||
                (r.c !== null && this._isInnerSocket(r.c))
            ) {
                hasInnerPlug = true;
                break;
            }
        }
        if (!hasInnerPlug) {
            this.dialBlockedShake = 1;
            return { kind: 'empty' };
        }
        if (!this._canRotateSimDial(sim, dir)) {
            this.dialBlockedShake = 1;
            return { kind: 'blocked_short' };
        }

        this.selectedPlug = null;
        this.lastMoveWasDial = true;
        const prevMovesUsed = this.movesUsed;
        const movedEnds = this._applyInnerDialPermutation(dir);
        if (!this.isCreatorMode) this.movesUsed++;
        this.activeHint = null;
        this.cascadeCombo = 0;

        this._pendingUndoRecord = {
            kind: 'rotate_dial',
            dir,
            prevMovesUsed,
            restoredRopes: [],
        };
        this._undoStack.push(this._pendingUndoRecord);
        if (this._undoStack.length > 36) this._undoStack.shift();

        const stepAng = (Math.PI * 2) / this.innerSocketCount;
        this._dialStartOffset = -dir * stepAng;
        this.dialAngleOffset = this._dialStartOffset;
        this._dialAnimTimer = ROPE_FEEL.DIAL_SPIN_SEC;
        this.dialTotalTurns += dir;
        this.dialBounce = 1;

        this.recomputeCrossings();
        this._pendingClearCheck = true;
        this._settleTimer = ROPE_FEEL.DIAL_SPIN_SEC * 0.72;

        return { kind: 'rotated', movedEnds, crossingsAfter: this.crossings.length };
    }

    private _isInnerSocket(socketId: number): boolean {
        return (
            this.hasRotaryDial &&
            this.innerSocketCount > 0 &&
            socketId >= this.innerSocketStart &&
            socketId < this.innerSocketStart + this.innerSocketCount
        );
    }

    private _rotateSocketIndex(socketId: number, dir: 1 | -1): number {
        if (!this._isInnerSocket(socketId)) return socketId;
        const local = socketId - this.innerSocketStart;
        const nextLocal = (local + dir + this.innerSocketCount) % this.innerSocketCount;
        return this.innerSocketStart + nextLocal;
    }

    private _applyInnerDialPermutation(dir: 1 | -1): number {
        // Clear occupancy of inner sockets first so bijection reassignment is 100% clean
        for (let s = this.innerSocketStart; s < this.innerSocketStart + this.innerSocketCount; s++) {
            this.sockets[s].occupantRopeId = null;
            this.sockets[s].occupantEnd = null;
        }

        let movedEnds = 0;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state !== 'active') continue;
            let touched = false;
            if (this._isInnerSocket(r.socketA)) {
                r.socketA = this._rotateSocketIndex(r.socketA, dir);
                r.squashA = 0.75;
                touched = true;
                movedEnds++;
            }
            if (this._isInnerSocket(r.socketB)) {
                r.socketB = this._rotateSocketIndex(r.socketB, dir);
                r.squashB = 0.75;
                touched = true;
                movedEnds++;
            }
            if (r.kind === 'y_earphone' && r.socketC !== null && this._isInnerSocket(r.socketC)) {
                r.socketC = this._rotateSocketIndex(r.socketC, dir);
                r.squashC = 0.75;
                touched = true;
                movedEnds++;
            }
            if (touched) {
                r.zOrder = ++this._zCounter;
                this._occupyRopeSockets(r);
                this._injectTangentialWhip(r, dir);
            }
        }
        return movedEnds;
    }

    private _injectTangentialWhip(rope: RopeEntity, dir: 1 | -1): void {
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;
        const chains = rope.kind === 'y_earphone' ? [rope.nodes, rope.branchB, rope.branchC] : [rope.nodes];
        for (let c = 0; c < chains.length; c++) {
            const ch = chains[c];
            for (let k = 1; k < ch.length - 1; k++) {
                const nd = ch[k];
                const dx = nd.x - cx;
                const dy = nd.y - cy;
                const len = Math.hypot(dx, dy) || 1;
                // Tangential impulse perpendicular to radius so cords sling smoothly with turntable!
                const tx = (-dy / len) * dir;
                const ty = (dx / len) * dir;
                const env = Math.sin((k / (ch.length - 1)) * Math.PI);
                nd.ox -= tx * 4.5 * env;
                nd.oy -= ty * 4.5 * env;
            }
        }
    }

    // ============================================================================
    // Helpers: Free Undo, Smart Multi-Step Solver Hint, Snip Rope, Revive
    // ============================================================================

    public useUndo(): boolean {
        if (!this.canUndo()) return false;
        const rec = this._undoStack.pop()!;
        this.selectedPlug = null;
        this.plugFlight = null;
        this._pendingClearCheck = false;
        this._pendingUndoRecord = null;
        this._pendingRingBrokenInfo.clear();
        this._pendingUnlockedSockets.length = 0;
        this.activeHint = null;

        for (const rr of rec.restoredRopes) {
            const r = this.getRopeById(rr.ropeId);
            if (!r) continue;
            r.state = 'active';
            r.clearDelay = 0;
            r.animTimer = 0;
            r.socketA = rr.socketA;
            r.socketB = rr.socketB;
            r.socketC = rr.socketC;
            r.ringGroupId = rr.ringGroupId;
            this._occupyRopeSockets(r);
            this._initVerletNodes(r);
            this.clearedCount = Math.max(0, this.clearedCount - 1);
        }
        // Any Dust-Cap socket that just re-sealed after Undo snaps its lid cleanly shut
        for (let s = 0; s < this.sockets.length; s++) {
            const sk = this.sockets[s];
            if (this.isSocketCapped(sk.id)) {
                sk.capPopAnim = 0;
            }
        }

        if (rec.kind === 'rotate_dial') {
            const invDir: 1 | -1 = rec.dir === 1 ? -1 : 1;
            this._applyInnerDialPermutation(invDir);
            const stepAng = (Math.PI * 2) / Math.max(1, this.innerSocketCount);
            this._dialStartOffset = -invDir * stepAng;
            this.dialAngleOffset = this._dialStartOffset;
            this._dialAnimTimer = ROPE_FEEL.DIAL_SPIN_SEC;
            this.dialTotalTurns += invDir;
            this.dialBounce = 0.8;
        } else {
            const movedRope = this.getRopeById(rec.ropeId);
            if (movedRope && movedRope.state === 'active') {
                this._startPlugFlight(movedRope.id, rec.end, rec.toSocket, rec.fromSocket);
                this._moveRopeEndInternal(movedRope, rec.end, rec.fromSocket, false);
            }
        }

        this.movesUsed = rec.prevMovesUsed;
        this.recomputeCrossings();
        return true;
    }

    public useHint(): HintSuggestion | null {
        if (this.status !== 'playing' || this.drag) return null;
        this._flushPendingClearCheckIfNeeded();
        if (this.status !== 'playing' || this.getActiveRopeCount() === 0) return null;
        if (this.activeHint) return this.activeHint;
        if (this.helpersRemaining.hint <= 0) return null;

        const best = this.computeBestHintMove();
        if (!best) return null;
        this.helpersRemaining.hint--;
        this.activeHint = best;
        return best;
    }

    /**
     * Intelligent Multi-Step Hint: runs exact short-path BFS (up to depth 3) then Guided A*
     * so even Huarongdao staging moves (parking a blocking plug into a gray hole first!) are found accurately!
     */
    public computeBestHintMove(): HintSuggestion | null {
        const sim = this._snapshotSimRopes();
        if (sim.length === 0) return null;

        const exactShort = this._findWinWithinDepthBFS(sim, 3, 1800);
        if (exactShort && exactShort.firstMove) {
            return exactShort.firstMove;
        }

        const solved = this._solveAStar(sim, 11, 2800);
        if (solved && solved.firstMove) {
            return solved.firstMove;
        }

        // Fallback 1-step heuristic if board is deeper than A* budget (with anti-oscillation reversal penalty!)
        const moves = this._enumerateSimMoves(sim);
        if (moves.length === 0) return null;
        let bestMove: HintSuggestion | null = null;
        let bestScore = -1e9;
        const baseMetrics = this._evaluateSimState(sim);
        const lastUndo = this._undoStack.length > 0 ? this._undoStack[this._undoStack.length - 1] : null;

        for (let i = 0; i < moves.length; i++) {
            const mv = moves[i];
            const { next, evalState } = this._applySimMoveWithCascadeEval(sim, mv);
            const cleared = sim.length - next.length;
            const totalCrossings = evalState ? evalState.totalCrossings : 0;
            const unsatisfiedJacks = evalState ? evalState.unsatisfiedJacks : 0;
            let score =
                cleared * 150 +
                (baseMetrics.totalCrossings - totalCrossings) * 22 +
                (baseMetrics.unsatisfiedJacks - unsatisfiedJacks) * 35;
            if (
                lastUndo &&
                lastUndo.kind === 'move' &&
                mv.kind === 'move' &&
                mv.ropeId === lastUndo.ropeId &&
                mv.end === lastUndo.end &&
                mv.toSocket === lastUndo.fromSocket
            ) {
                score -= 120;
            }
            if (score > bestScore) {
                bestScore = score;
                bestMove = mv;
            }
        }
        return bestMove;
    }

    public toggleSnipMode(): boolean {
        if (this.status !== 'playing' || this.drag) return false;
        if (this.snipMode) {
            this.snipMode = false;
            return true;
        }
        if (this.movesUsed >= this.moveBudget) return false;
        if (this.helpersRemaining.snip <= 0) return false;
        this.selectedPlug = null;
        this.snipMode = true;
        return true;
    }

    private _executeSnip(rope: RopeEntity): {
        kind: 'snipped';
        ropeId: number;
        color: RopeColorId;
        midX: number;
        midY: number;
    } {
        this.snipMode = false;
        this.snipUsed = true;
        this.selectedPlug = null;
        this.helpersRemaining.snip = Math.max(0, this.helpersRemaining.snip - 1);
        this.activeHint = null;
        this._undoStack = [];
        this._pendingUndoRecord = null;

        // If snipped rope belonged to a Coupled Brass Ring, free its surviving partner cleanly!
        if (rope.ringGroupId !== null) {
            const gid = rope.ringGroupId;
            for (let i = 0; i < this.ropes.length; i++) {
                if (this.ropes[i].ringGroupId === gid) {
                    this.ropes[i].ringGroupId = null;
                }
            }
        }

        const mid = this._getRopeVisualMidpoint(rope);
        this._releaseRopeSockets(rope);
        const prevCleared = this.clearedCount;
        this._beginZipFromCurrent(rope, { x: mid.x, y: LAYOUT.boardY - 120 });
        this.clearedCount++;
        this._checkDustCapUnlocks(prevCleared, this.clearedCount);
        this.recomputeCrossings();

        this._pendingClearCheck = true;
        this._settleTimer = 0.08;

        return { kind: 'snipped', ropeId: rope.id, color: rope.color, midX: mid.x, midY: mid.y };
    }

    public canAddBonusMoves(): boolean {
        return this.status === 'playing' && !this.bonusMovesUsed;
    }

    public useAddBonusMoves(bonus: number = ROPE_FEEL.ADD_MOVES_BONUS): boolean {
        if (!this.canAddBonusMoves() || bonus <= 0) return false;
        this.bonusMovesUsed = true;
        this.moveBudget += Math.floor(bonus);
        return true;
    }

    public useRevive(): boolean {
        if (!this.canRevive()) return false;
        this.reviveUsed = true;
        this.moveBudget += ROPE_FEEL.REVIVE_BONUS_MOVES;
        this.status = 'playing';
        // Value-added rescue pack: +1 bonus free Smart Hint & auto-illuminate the next winning move!
        this.helpersRemaining.hint += 1;
        if (!this.activeHint) {
            this.useHint();
        }
        return true;
    }

    /** Refills Smart Hints or Snip Scissors mid-level via Soft-Currency Coins or IAA Rewarded Video! */
    public refillHelper(kind: 'hint' | 'snip', amount: number): void {
        if (amount <= 0) return;
        this.helpersRemaining[kind] += Math.floor(amount);
    }

    /** Concise human-readable instruction for the active Smart Hint (zero jargon!) */
    public getActiveHintCopyZh(): string | null {
        const h = this.activeHint;
        if (!h) return null;
        if (h.kind === 'rotate_dial') return '💡 提示：点击中央或右下 DJ 旋钮顺时针转内盘 ↻';
        const r = this.getRopeById(h.ropeId);
        const colName = r ? (ROPE_COLORS.find((c) => c.id === r.color)?.nameZh ?? '彩色') : '彩色';
        return `💡 提示：将【${colName}】插头拖入绿色脉动空孔`;
    }

    // ============================================================================
    // Fixed-Clamped 60Hz Soft-Body Verlet Physics & Cascade Animation Loop
    // ============================================================================

    public stepPhysics(rawDt: number): PhysicsStepEvents {
        const dt = Math.min(ROPE_FEEL.MAX_DT_SEC, Math.max(0.001, rawDt));
        const events = this._stepEvents;
        events.snappedRopes.length = 0;
        events.zippedRopes.length = 0;
        events.unlockedSockets.length = 0;
        events.won = false;
        events.outOfMoves = false;
        for (let s = 0; s < this.sockets.length; s++) {
            const sk = this.sockets[s];
            if (sk.capPopAnim && sk.capPopAnim > 0) {
                sk.capPopAnim = Math.max(0, sk.capPopAnim - dt / 0.36);
            }
            if (sk.capShake && sk.capShake > 0) {
                sk.capShake = Math.max(0, sk.capShake - dt / 0.24);
            }
        }

        // Update smooth DJ turntable platter rotation spring & tactile knob bounce!
        if (this._dialAnimTimer > 0) {
            this._dialAnimTimer = Math.max(0, this._dialAnimTimer - dt);
            const p = 1 - this._dialAnimTimer / Math.max(0.01, ROPE_FEEL.DIAL_SPIN_SEC);
            // Smooth cubic ease-out with subtle magnetic detent settle
            const inv = 1 - p;
            this.dialAngleOffset = this._dialStartOffset * inv * inv * inv;
            if (this._dialAnimTimer <= 0.001) {
                this.dialAngleOffset = 0;
            }
        } else {
            this.dialAngleOffset = 0;
        }
        if (this.dialBounce > 0) this.dialBounce = Math.max(0, this.dialBounce - dt / 0.22);
        if (this.dialBlockedShake > 0) this.dialBlockedShake = Math.max(0, this.dialBlockedShake - dt / 0.24);

        // Update smooth parabolic plug hop flight (one-handed Tap-Select & Free Undo!)
        if (this.plugFlight) {
            this.plugFlight.t += dt;
            if (this.plugFlight.t >= this.plugFlight.dur) {
                const landed = this.getRopeById(this.plugFlight.ropeId);
                if (landed && landed.state === 'active') {
                    if (this.plugFlight.end === 'A') landed.squashA = 1;
                    else if (this.plugFlight.end === 'B') landed.squashB = 1;
                    else landed.squashC = 1;
                    this._triggerPlugDropWave(landed, this.plugFlight.end);
                }
                this.plugFlight = null;
            }
        }

        const subDt = dt / ROPE_FEEL.VERLET_SUBSTEPS;
        const gravStep = ROPE_FEEL.ROPE_GRAVITY * subDt * subDt;
        const damp = Math.pow(ROPE_FEEL.ROPE_DAMPING, subDt * 60);

        for (let step = 0; step < ROPE_FEEL.VERLET_SUBSTEPS; step++) {
            for (let i = 0; i < this.ropes.length; i++) {
                const r = this.ropes[i];
                if (r.state !== 'active' && r.state !== 'snapping') continue;

                const isDragged = this.drag !== null && this.drag.ropeId === r.id;
                if (r.kind === 'y_earphone' && r.socketC !== null) {
                    this._stepYEarphoneVerlet(r, isDragged, gravStep, damp);
                } else {
                    this._writeRopeEndVisualAnchor(r, 'A', isDragged, this._scratchPosA);
                    this._writeRopeEndVisualAnchor(r, 'B', isDragged, this._scratchPosB);
                    this._stepChainVerlet(
                        r.nodes,
                        this._scratchPosA,
                        this._scratchPosB,
                        r.state === 'snapping',
                        isDragged,
                        r.maxStretch !== null,
                        gravStep,
                        damp
                    );
                }
            }

            if (step === ROPE_FEEL.VERLET_SUBSTEPS - 1) {
                this._applySoftRopeRepulsion();
            }
        }

        // Smooth lift, squash & bolted rattle timers + micro-hitstop gated snap/zip animations
        const inHitstop = this.hitstopTimer > 0;
        if (inHitstop) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        }
        const animDt = inHitstop ? 0 : dt;

        let anyAnimating = false;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            const isDragged = this.drag !== null && this.drag.ropeId === r.id;
            const isSelected = this.selectedPlug !== null && this.selectedPlug.ropeId === r.id;
            const flightLift =
                this.plugFlight !== null && this.plugFlight.ropeId === r.id
                    ? Math.sin(Math.min(1, this.plugFlight.t / Math.max(0.01, this.plugFlight.dur)) * Math.PI) * 0.85
                    : 0;
            const targetLift = isDragged ? 1 : flightLift > 0 ? flightLift : isSelected ? 0.62 : 0;
            r.lift += (targetLift - r.lift) * Math.min(1, dt * 18);
            if (r.squashA > 0) r.squashA = Math.max(0, r.squashA - dt / ROPE_FEEL.PLUG_SQUASH_SEC);
            if (r.squashB > 0) r.squashB = Math.max(0, r.squashB - dt / ROPE_FEEL.PLUG_SQUASH_SEC);
            if (r.squashC > 0) r.squashC = Math.max(0, r.squashC - dt / ROPE_FEEL.PLUG_SQUASH_SEC);
            if (r.pinShakeA > 0) r.pinShakeA = Math.max(0, r.pinShakeA - dt / ROPE_FEEL.PIN_SHAKE_SEC);
            if (r.pinShakeB > 0) r.pinShakeB = Math.max(0, r.pinShakeB - dt / ROPE_FEEL.PIN_SHAKE_SEC);
            if (r.pinShakeC > 0) r.pinShakeC = Math.max(0, r.pinShakeC - dt / ROPE_FEEL.PIN_SHAKE_SEC);

            if (r.state === 'snapping') {
                anyAnimating = true;
                if (r.clearDelay > 0) {
                    r.clearDelay -= animDt;
                } else if (animDt > 0) {
                    const wasZero = r.animTimer === 0;
                    r.animTimer += animDt;
                    if (wasZero) {
                        this.cascadeCombo++;
                        if (this.cascadeCombo > this.maxCascadeCombo) {
                            this.maxCascadeCombo = this.cascadeCombo;
                        }
                        const mid = this._getRopeVisualMidpoint(r);
                        const ringInfo = this._pendingRingBrokenInfo.get(r.id);
                        const ringBroken = Boolean(ringInfo);
                        this._pendingRingBrokenInfo.delete(r.id);
                        // Trigger crisp tactile micro-hitstop (32ms single / 52ms cascade or ring burst!)
                        this.hitstopTimer = Math.max(
                            this.hitstopTimer,
                            ringBroken || this.cascadeCombo >= 2
                                ? ROPE_FEEL.HITSTOP_CASCADE_SEC
                                : ROPE_FEEL.HITSTOP_SNAP_SEC
                        );
                        events.snappedRopes.push({
                            ropeId: r.id,
                            color: r.color,
                            kind: r.kind,
                            combo: this.cascadeCombo,
                            ringBroken,
                            ringPlatinum: ringInfo?.platinum ?? false,
                            ringX: ringInfo?.x ?? mid.x,
                            ringY: ringInfo?.y ?? mid.y,
                            midX: mid.x,
                            midY: mid.y,
                        });
                    }
                    if (r.animTimer >= ROPE_FEEL.CLEAR_SNAP_SEC) {
                        const mid = this._getRopeVisualMidpoint(r);
                        const dirX = mid.x < LAYOUT.boardCenterX ? -1 : 1;
                        this._beginZipFromCurrent(r, {
                            x: LAYOUT.boardCenterX + dirX * (DESIGN_W * 0.68),
                            y: LAYOUT.boardY - 120,
                        });
                    }
                }
            } else if (r.state === 'zipping') {
                anyAnimating = true;
                r.animTimer += animDt;
                if (r.animTimer >= ROPE_FEEL.CLEAR_ZIP_SEC) {
                    r.state = 'cleared';
                    events.zippedRopes.push({
                        ropeId: r.id,
                        color: r.color,
                        midX: (r.zipStartA.x + r.zipStartB.x) * 0.5,
                        midY: (r.zipStartA.y + r.zipStartB.y) * 0.5,
                    });
                }
            }
        }

        if (this._pendingClearCheck && !this.drag) {
            this._settleTimer -= dt;
            if (this._settleTimer <= 0) {
                this._pendingClearCheck = false;
                this._checkAndTriggerCascadeClears();
            }
        }
        if (this._pendingUnlockedSockets.length > 0) {
            for (let u = 0; u < this._pendingUnlockedSockets.length; u++) {
                events.unlockedSockets.push(this._pendingUnlockedSockets[u]);
            }
            this._pendingUnlockedSockets.length = 0;
        }

        // Re-check animating state AFTER cascade clears so snapping/zipping animations always play out!
        let anyAnimatingNow = anyAnimating;
        if (!anyAnimatingNow) {
            for (let i = 0; i < this.ropes.length; i++) {
                const st = this.ropes[i].state;
                if (st === 'snapping' || st === 'zipping') {
                    anyAnimatingNow = true;
                    break;
                }
            }
        }

        if (!this.isCreatorMode && this.status === 'playing' && !this._pendingClearCheck && !anyAnimatingNow) {
            const activeCount = this.getActiveRopeCount();
            if (activeCount === 0) {
                this.status = 'won';
                events.won = true;
            } else if (this.movesUsed >= this.moveBudget && !this.drag && this._dialAnimTimer <= 0.001) {
                this.status = 'failed';
                events.outOfMoves = true;
            }
        }

        return events;
    }

    private _stepChainVerlet(
        nodes: VerletNode[],
        aPos: Vec2,
        bPos: Vec2,
        isSnapping: boolean,
        isDragged: boolean,
        isCoiled: boolean,
        gravStep: number,
        damp: number
    ): void {
        const n = nodes.length;
        if (n < 2) return;
        const dxSpan = bPos.x - aPos.x;
        const dySpan = bPos.y - aPos.y;
        const span = Math.hypot(dxSpan, dySpan) || 1;
        const horizFactor = Math.abs(dxSpan) / span;
        const baseSlack = isCoiled ? 1.012 : ROPE_FEEL.ROPE_SLACK_RATIO;
        const restSlack = 1.006 + (baseSlack - 1.006) * (0.22 + 0.78 * horizFactor);
        const slack = isSnapping ? 0.992 : isDragged ? (isCoiled ? 1.005 : ROPE_FEEL.DRAG_SLACK_RATIO) : restSlack;
        const segLen = Math.max(24, span * slack) / (n - 1);

        const gScale = isSnapping ? 0 : isCoiled ? 0.14 : isDragged ? 0.25 : 0.26 + 0.74 * horizFactor;
        for (let k = 1; k < n - 1; k++) {
            const nd = nodes[k];
            const vx = (nd.x - nd.ox) * damp;
            const vy = (nd.y - nd.oy) * damp;
            nd.ox = nd.x;
            nd.oy = nd.y;
            nd.x += vx;
            nd.y += vy + gravStep * gScale;
        }

        nodes[0].x = aPos.x;
        nodes[0].y = aPos.y;
        nodes[n - 1].x = bPos.x;
        nodes[n - 1].y = bPos.y;

        const bendStiff = isSnapping ? 0.34 : isCoiled ? 0.32 : 0.22;
        for (let iter = 0; iter < ROPE_FEEL.CONSTRAINT_ITERS; iter++) {
            nodes[0].x = aPos.x;
            nodes[0].y = aPos.y;
            nodes[n - 1].x = bPos.x;
            nodes[n - 1].y = bPos.y;

            for (let k = 0; k < n - 1; k++) {
                const p1 = nodes[k];
                const p2 = nodes[k + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy) || 0.0001;
                const diff = (dist - segLen) / dist;

                if (k === 0) {
                    p2.x -= dx * diff;
                    p2.y -= dy * diff;
                } else if (k === n - 2) {
                    p1.x += dx * diff;
                    p1.y += dy * diff;
                } else {
                    const hx = dx * diff * 0.5;
                    const hy = dy * diff * 0.5;
                    p1.x += hx;
                    p1.y += hy;
                    p2.x -= hx;
                    p2.y -= hy;
                }
            }

            for (let k = 1; k < n - 1; k++) {
                const prev = nodes[k - 1];
                const cur = nodes[k];
                const next = nodes[k + 1];
                cur.x += ((prev.x + next.x) * 0.5 - cur.x) * bendStiff;
                cur.y += ((prev.y + next.y) * 0.5 - cur.y) * bendStiff;
            }
        }
    }

    private _stepYEarphoneVerlet(r: RopeEntity, isDragged: boolean, gravStep: number, damp: number): void {
        this._writeRopeEndVisualAnchor(r, 'A', isDragged, this._scratchPosA);
        this._writeRopeEndVisualAnchor(r, 'B', isDragged, this._scratchPosB);
        this._writeRopeEndVisualAnchor(r, 'C', isDragged, this._scratchPosC);

        const targetHubX = (this._scratchPosA.x + this._scratchPosB.x + this._scratchPosC.x) / 3;
        const targetHubY = (this._scratchPosA.y + this._scratchPosB.y + this._scratchPosC.y) / 3;
        const h = r.hub;
        const hvx = (h.x - h.ox) * damp;
        const hvy = (h.y - h.oy) * damp;
        h.ox = h.x;
        h.oy = h.y;
        const pull = r.state === 'snapping' ? 0.35 : 0.2;
        h.x += hvx + (targetHubX - h.x) * pull;
        h.y += hvy + (targetHubY - h.y) * pull + (r.state === 'snapping' ? 0 : gravStep * 0.08);

        this._scratchHub.x = h.x;
        this._scratchHub.y = h.y;
        this._stepChainVerlet(r.nodes, this._scratchPosA, this._scratchHub, r.state === 'snapping', isDragged, false, gravStep, damp);
        this._stepChainVerlet(r.branchB, this._scratchHub, this._scratchPosB, r.state === 'snapping', isDragged, false, gravStep, damp);
        this._stepChainVerlet(r.branchC, this._scratchHub, this._scratchPosC, r.state === 'snapping', isDragged, false, gravStep, damp);
    }

    /** Exact Domino Cascade Evaluation supporting Target Jacks (⚡), Y-Cables (🎧), and Coupled Brass Rings (💍)! */
    private _checkAndTriggerCascadeClears(): void {
        if (this.isCreatorMode) {
            this.recomputeCrossings();
            return;
        }
        let waveIdx = 0;
        const clearedInThisTurn = new Set<number>();

        while (true) {
            const remaining = this.ropes.filter((r) => r.state === 'active' && !clearedInThisTurn.has(r.id));
            if (remaining.length === 0) break;

            const simRem = remaining.map((r) => this._ropeToSim(r));
            const clearIds = this._findClearableIds(simRem);
            if (clearIds.size === 0) break;

            // Snapshot exact live positions of any Coupled Brass Rings about to shatter so metallic shards burst from the ring!
            const liveRings = this.getActiveRings();
            const brokenGroupMeta = new Map<number, { x: number; y: number; platinum: boolean }>();
            for (const r of remaining) {
                if (clearIds.has(r.id) && r.ringGroupId !== null && !brokenGroupMeta.has(r.ringGroupId)) {
                    const lr = liveRings.find((item) => item.groupId === r.ringGroupId);
                    const mid = this._getRopeVisualMidpoint(r);
                    brokenGroupMeta.set(r.ringGroupId, {
                        x: lr ? lr.x : mid.x,
                        y: lr ? lr.y : mid.y,
                        platinum: r.ringGroupId >= 2,
                    });
                }
            }

            const toClear = remaining.filter((r) => clearIds.has(r.id));
            const ringWaveByGroup = new Map<number, number>();
            const ringMetaAssigned = new Set<number>();
            for (let i = 0; i < toClear.length; i++) {
                const r = toClear[i];
                clearedInThisTurn.add(r.id);
                if (this._pendingUndoRecord) {
                    this._pendingUndoRecord.restoredRopes.push({
                        ropeId: r.id,
                        socketA: r.socketA,
                        socketB: r.socketB,
                        socketC: r.socketC,
                        ringGroupId: r.ringGroupId,
                    });
                }
                let delayWave: number;
                if (r.ringGroupId !== null && brokenGroupMeta.has(r.ringGroupId)) {
                    if (!ringMetaAssigned.has(r.ringGroupId)) {
                        ringMetaAssigned.add(r.ringGroupId);
                        this._pendingRingBrokenInfo.set(r.id, brokenGroupMeta.get(r.ringGroupId)!);
                        ringWaveByGroup.set(r.ringGroupId, waveIdx);
                        delayWave = waveIdx++;
                    } else {
                        delayWave = ringWaveByGroup.get(r.ringGroupId)!;
                    }
                } else {
                    delayWave = waveIdx++;
                }
                const prevCleared = this.clearedCount;
                this._releaseRopeSockets(r);
                r.state = 'snapping';
                r.clearDelay = delayWave * ROPE_FEEL.CASCADE_STAGGER_SEC;
                r.animTimer = 0;
                this.clearedCount++;
                this._checkDustCapUnlocks(prevCleared, this.clearedCount);
            }
        }

        this.recomputeCrossings();
    }

    private _flushPendingClearCheckIfNeeded(): void {
        if (!this._pendingClearCheck) return;
        this._pendingClearCheck = false;
        this._settleTimer = 0;
        this._checkAndTriggerCascadeClears();
    }

    /** Recomputes logical crossings, target-jack satisfaction & ring-partner waiting flags live (zero-GC hot drag path)! */
    public recomputeCrossings(): void {
        const active = this._activeRopesScratch;
        active.length = 0;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            r.crossingCount = 0;
            r.waitingOnRingPartner = false;
            if (r.state === 'active') active.push(r);
        }

        // Double-buffer crossings list so updateDrag() can diff against prevCrossingsList with zero array allocation!
        this._crossingsFlip = !this._crossingsFlip;
        const outCrossings = this._crossingsFlip ? this._crossingsBufA : this._crossingsBufB;
        outCrossings.length = 0;
        this.crossings = outCrossings;

        const n = active.length;
        const segsList = this._segsScratch;
        segsList.length = n;

        const d = this.drag;
        if (d) this._writeActiveDragAnchor(this._dragAnchorScratch);

        for (let i = 0; i < n; i++) {
            const r = active[i];
            const isDragged = d !== null && d.ropeId === r.id;
            const pA = isDragged && d!.end === 'A' ? this._dragAnchorScratch : this.sockets[r.socketA];
            const pB = isDragged && d!.end === 'B' ? this._dragAnchorScratch : this.sockets[r.socketB];
            const pC =
                r.kind === 'y_earphone' && r.socketC !== null
                    ? isDragged && d!.end === 'C'
                        ? this._dragAnchorScratch
                        : this.sockets[r.socketC]
                    : null;

            // Live target-jack satisfaction (counts hovered socket while dragging!)
            const sockA = isDragged && d!.end === 'A' ? d!.hoverSocket : r.socketA;
            const sockB = isDragged && d!.end === 'B' ? d!.hoverSocket : r.socketB;
            const sockC =
                r.kind === 'y_earphone'
                    ? isDragged && d!.end === 'C'
                        ? d!.hoverSocket
                        : r.socketC
                    : null;
            r.jackSatisfied = !r.requiresTargetJack || this._anySocketMatchesColor(r.color, sockA, sockB, sockC);
            segsList[i] = getSegmentsForPositions(pA, pB, pC);
        }

        for (let i = 0; i < n; i++) {
            const r1 = active[i];
            const s1 = segsList[i];
            for (let j = i + 1; j < n; j++) {
                const r2 = active[j];
                const hit = ropeSegmentsCollide(s1, segsList[j]);
                if (hit) {
                    r1.crossingCount++;
                    r2.crossingCount++;
                    const visualHit = this._findVisualCrossingBetween(r1, r2) ?? hit;
                    outCrossings.push({
                        x: visualHit.x,
                        y: visualHit.y,
                        ropeA: r1.id,
                        ropeB: r2.id,
                    });
                }
            }
        }

        // Mark ring-group ropes that are individually ready but waiting on their coupled partner (zero Map alloc!)
        for (let i = 0; i < n; i++) {
            const r = active[i];
            const rg = r.ringGroupId;
            if (rg === null || r.crossingCount !== 0 || !r.jackSatisfied) continue;
            for (let j = 0; j < n; j++) {
                if (i === j) continue;
                const partner = active[j];
                if (partner.ringGroupId === rg && (partner.crossingCount !== 0 || !partner.jackSatisfied)) {
                    r.waitingOnRingPartner = true;
                    break;
                }
            }
        }
    }

    // ============================================================================
    // Exact Bounded BFS Anti-Cheese & A* Shortest-Path Solver
    // ============================================================================

    private _snapshotSimRopes(): SimRope[] {
        return this.ropes.filter((r) => r.state === 'active').map((r) => this._ropeToSim(r));
    }

    private _ropeToSim(r: RopeEntity): SimRope {
        return {
            id: r.id,
            kind: r.kind,
            color: r.color,
            a: r.socketA,
            b: r.socketB,
            c: r.socketC,
            pinnedA: r.pinnedA,
            pinnedB: r.pinnedB,
            pinnedC: r.pinnedC,
            requiresTargetJack: r.requiresTargetJack,
            maxStretch: r.maxStretch,
            ringGroupId: r.ringGroupId,
        };
    }

    private _anySocketMatchesColor(
        color: RopeColorId,
        a: number | null,
        b: number | null,
        c: number | null
    ): boolean {
        if (a !== null && this.sockets[a]?.targetColor === color) return true;
        if (b !== null && this.sockets[b]?.targetColor === color) return true;
        if (c !== null && this.sockets[c]?.targetColor === color) return true;
        return false;
    }

    private _evaluateSimState(ropes: readonly SimRope[]): {
        totalCrossings: number;
        unsatisfiedJacks: number;
        clearableIds: Set<number>;
    } {
        const len = ropes.length;
        const crossCounts = new Int32Array(len);
        const jackReady = new Uint8Array(len);
        const segLists: Array<Array<[Vec2, Vec2]>> = new Array(len);
        let unsatisfiedJacks = 0;

        for (let i = 0; i < len; i++) {
            const r = ropes[i];
            const pA = this.sockets[r.a];
            const pB = this.sockets[r.b];
            const pC = r.kind === 'y_earphone' && r.c !== null ? this.sockets[r.c] : null;
            segLists[i] = getSegmentsForPositions(pA, pB, pC);
            const jOk = !r.requiresTargetJack || this._anySocketMatchesColor(r.color, r.a, r.b, r.c);
            jackReady[i] = jOk ? 1 : 0;
            if (!jOk) unsatisfiedJacks++;
        }

        let totalCrossings = 0;
        for (let i = 0; i < len; i++) {
            const s1 = segLists[i];
            for (let j = i + 1; j < len; j++) {
                if (ropeSegmentsCollide(s1, segLists[j])) {
                    totalCrossings++;
                    crossCounts[i]++;
                    crossCounts[j]++;
                }
            }
        }

        const clearableIds = new Set<number>();
        for (let i = 0; i < len; i++) {
            if (crossCounts[i] !== 0 || jackReady[i] === 0) continue;
            const r = ropes[i];
            const rg = r.ringGroupId;
            if (rg !== null) {
                let allRingReady = true;
                for (let k = 0; k < len; k++) {
                    if (ropes[k].ringGroupId === rg && (crossCounts[k] !== 0 || jackReady[k] === 0)) {
                        allRingReady = false;
                        break;
                    }
                }
                if (allRingReady) clearableIds.add(r.id);
            } else {
                clearableIds.add(r.id);
            }
        }

        return { totalCrossings, unsatisfiedJacks, clearableIds };
    }

    private _findClearableIds(ropes: readonly SimRope[]): Set<number> {
        return this._evaluateSimState(ropes).clearableIds;
    }

    private _canRotateSimDial(ropes: readonly SimRope[], dir: 1 | -1): boolean {
        if (!this.hasRotaryDial || this.innerSocketCount < 2) return false;
        let hasAnyInner = false;
        for (let i = 0; i < ropes.length; i++) {
            const r = ropes[i];
            const inA = this._isInnerSocket(r.a);
            const inB = this._isInnerSocket(r.b);
            const inC = r.c !== null && this._isInnerSocket(r.c);
            if (inA || inB || inC) {
                hasAnyInner = true;
                if (r.kind === 'standard' && r.maxStretch !== null) {
                    const na = inA ? this._rotateSocketIndex(r.a, dir) : r.a;
                    const nb = inB ? this._rotateSocketIndex(r.b, dir) : r.b;
                    const pA = this.sockets[na];
                    const pB = this.sockets[nb];
                    if (Math.hypot(pB.x - pA.x, pB.y - pA.y) > r.maxStretch + 1) return false;
                }
            }
        }
        return hasAnyInner;
    }

    private _checkDustCapUnlocks(prevCleared: number, nextCleared: number): void {
        for (let i = 0; i < this.sockets.length; i++) {
            const s = this.sockets[i];
            const need = s.unlockAfterClears ?? 0;
            if (need > 0 && prevCleared < need && nextCleared >= need) {
                s.capPopAnim = 1;
                const vp = this.getSocketVisualPos(s.id);
                this._pendingUnlockedSockets.push({ socketId: s.id, x: vp.x, y: vp.y });
            }
        }
    }

    private _enumerateSimMoves(ropes: readonly SimRope[], respectDustCaps = true): SolverStep[] {
        const occ = new Uint8Array(this.sockets.length);
        for (let i = 0; i < ropes.length; i++) {
            occ[ropes[i].a] = 1;
            occ[ropes[i].b] = 1;
            if (ropes[i].c !== null) occ[ropes[i].c!] = 1;
        }
        const simCleared = Math.max(0, this.totalRopes - ropes.length);
        const empty: number[] = [];
        for (let s = 0; s < this.sockets.length; s++) {
            if (occ[s]) continue;
            if (respectDustCaps && this.isSocketCapped(s, simCleared)) continue;
            empty.push(s);
        }

        const moves: SolverStep[] = [];
        // Center DJ Turntable Rotary Inner Dial action (+1 clockwise step)
        if (this.hasRotaryDial && this._canRotateSimDial(ropes, 1)) {
            moves.push({ kind: 'rotate_dial', dir: 1 });
        }

        if (empty.length === 0) return moves;

        for (let i = 0; i < ropes.length; i++) {
            const r = ropes[i];
            const ends: Array<{ end: RopeEndId; from: number; pinned: boolean }> = [
                { end: 'A', from: r.a, pinned: r.pinnedA },
                { end: 'B', from: r.b, pinned: r.pinnedB },
            ];
            if (r.kind === 'y_earphone' && r.c !== null) {
                ends.push({ end: 'C', from: r.c, pinned: r.pinnedC });
            }

            for (let e = 0; e < ends.length; e++) {
                const info = ends[e];
                if (info.pinned) continue;
                for (let k = 0; k < empty.length; k++) {
                    const to = empty[k];
                    if (r.kind === 'standard' && r.maxStretch !== null) {
                        const otherIdx = info.end === 'A' ? r.b : r.a;
                        const pO = this.sockets[otherIdx];
                        const pT = this.sockets[to];
                        if (Math.hypot(pT.x - pO.x, pT.y - pO.y) > r.maxStretch + 1) continue;
                    }
                    moves.push({ kind: 'move', ropeId: r.id, end: info.end, fromSocket: info.from, toSocket: to });
                }
            }
        }
        return moves;
    }

    private _applySimMoveWithCascadeEval(
        ropes: readonly SimRope[],
        mv: SolverStep
    ): {
        next: SimRope[];
        evalState: { totalCrossings: number; unsatisfiedJacks: number; clearableIds: Set<number> } | null;
    } {
        let next: SimRope[];
        if (mv.kind === 'rotate_dial') {
            next = new Array(ropes.length);
            for (let i = 0; i < ropes.length; i++) {
                const r = ropes[i];
                next[i] = {
                    ...r,
                    a: this._rotateSocketIndex(r.a, mv.dir),
                    b: this._rotateSocketIndex(r.b, mv.dir),
                    c: r.c !== null ? this._rotateSocketIndex(r.c, mv.dir) : null,
                };
            }
        } else {
            next = new Array(ropes.length);
            for (let i = 0; i < ropes.length; i++) {
                const r = ropes[i];
                if (r.id !== mv.ropeId) {
                    next[i] = r;
                } else {
                    next[i] = {
                        ...r,
                        a: mv.end === 'A' ? mv.toSocket : r.a,
                        b: mv.end === 'B' ? mv.toSocket : r.b,
                        c: mv.end === 'C' ? mv.toSocket : r.c,
                    };
                }
            }
        }

        let lastEval: { totalCrossings: number; unsatisfiedJacks: number; clearableIds: Set<number> } | null = null;
        while (next.length > 0) {
            lastEval = this._evaluateSimState(next);
            if (lastEval.clearableIds.size === 0) break;
            const filtered: SimRope[] = [];
            for (let i = 0; i < next.length; i++) {
                if (!lastEval.clearableIds.has(next[i].id)) filtered.push(next[i]);
            }
            next = filtered;
        }
        return { next, evalState: next.length > 0 ? lastEval : null };
    }

    private _applySimMoveWithCascade(ropes: readonly SimRope[], mv: SolverStep): SimRope[] {
        return this._applySimMoveWithCascadeEval(ropes, mv).next;
    }

    private _encodeSimKey(ropes: readonly SimRope[]): string {
        let s = '';
        for (let i = 0; i < ropes.length; i++) {
            const r = ropes[i];
            if (r.c !== null) {
                // Canonicalize symmetric unpinned Y-earphone ends (up to 6x state-space reduction per Y-cable!)
                if (!r.pinnedA && !r.pinnedB && !r.pinnedC) {
                    let x = r.a;
                    let y = r.b;
                    let z = r.c;
                    if (x > y) {
                        const t = x;
                        x = y;
                        y = t;
                    }
                    if (y > z) {
                        const t = y;
                        y = z;
                        z = t;
                    }
                    if (x > y) {
                        const t = x;
                        x = y;
                        y = t;
                    }
                    s += `${r.id}:${x},${y},${z}|`;
                } else if (r.pinnedA && !r.pinnedB && !r.pinnedC) {
                    const lo = r.b < r.c ? r.b : r.c;
                    const hi = r.b < r.c ? r.c : r.b;
                    s += `${r.id}:A${r.a},${lo},${hi}|`;
                } else if (r.pinnedB && !r.pinnedA && !r.pinnedC) {
                    const lo = r.a < r.c ? r.a : r.c;
                    const hi = r.a < r.c ? r.c : r.a;
                    s += `${r.id}:B${r.b},${lo},${hi}|`;
                } else if (r.pinnedC && !r.pinnedA && !r.pinnedB) {
                    const lo = r.a < r.b ? r.a : r.b;
                    const hi = r.a < r.b ? r.b : r.a;
                    s += `${r.id}:C${r.c},${lo},${hi}|`;
                } else {
                    s += `${r.id}:${r.a},${r.b},${r.c}|`;
                }
            } else {
                const lo = r.a < r.b ? r.a : r.b;
                const hi = r.a < r.b ? r.b : r.a;
                // Preserve pin orientation if pinned!
                if (r.pinnedA || r.pinnedB) {
                    s += `${r.id}:${r.a},${r.b}|`;
                } else {
                    s += `${r.id}:${lo},${hi}|`;
                }
            }
        }
        return s;
    }

    /**
     * Exact Depth-Limited Breadth-First Search: proves whether ANY shortcut win exists in <= maxDepth moves!
     */
    private _findWinWithinDepthBFS(
        start: readonly SimRope[],
        maxDepth: number,
        maxNodes: number
    ): { depth: number; firstMove: SolverStep } | null {
        if (maxDepth <= 0 || start.length === 0) return null;
        const visited = new Set<string>([this._encodeSimKey(start)]);
        const queue: Array<{ state: SimRope[]; depth: number; firstMove: SolverStep | null }> = [
            { state: [...start], depth: 0, firstMove: null },
        ];
        let head = 0;

        while (head < queue.length && visited.size < maxNodes) {
            const cur = queue[head++];
            if (cur.depth >= maxDepth) continue;

            const moves = this._enumerateSimMoves(cur.state);
            for (let i = 0; i < moves.length; i++) {
                const mv = moves[i];
                const next = this._applySimMoveWithCascade(cur.state, mv);
                const firstMove = cur.firstMove ?? mv;
                if (next.length === 0) {
                    return { depth: cur.depth + 1, firstMove };
                }
                if (cur.depth + 1 < maxDepth && visited.size < maxNodes) {
                    const key = this._encodeSimKey(next);
                    if (!visited.has(key)) {
                        visited.add(key);
                        queue.push({ state: next, depth: cur.depth + 1, firstMove });
                    }
                }
            }
        }
        return null;
    }

    /**
     * Fast Guided A* Solver with O(log N) binary min-heap & single-pass cascade evaluation:
     * finds winning paths up to 11 moves deep in minimal time for both verification & Smart Hint!
     */
    private _solveAStar(
        start: readonly SimRope[],
        maxDepth: number,
        maxExpansions: number
    ): { depth: number; firstMove: SolverStep } | null {
        if (start.length === 0) return null;

        // First check ultra-fast exact 1..2 step win
        const quick = this._findWinWithinDepthBFS(start, Math.min(2, maxDepth), 450);
        if (quick) {
            return { depth: quick.depth, firstMove: quick.firstMove };
        }

        interface Node {
            state: SimRope[];
            key: string;
            depth: number;
            score: number;
            firstMove: SolverStep | null;
        }

        const startKey = this._encodeSimKey(start);
        // Binary min-heap keyed by `score` (O(log N) push/pop vs O(N) linear scan!)
        const heap: Node[] = [{ state: [...start], key: startKey, depth: 0, score: 0, firstMove: null }];
        const heapPush = (node: Node): void => {
            heap.push(node);
            let idx = heap.length - 1;
            while (idx > 0) {
                const parent = (idx - 1) >> 1;
                if (heap[parent].score <= heap[idx].score) break;
                const tmp = heap[parent];
                heap[parent] = heap[idx];
                heap[idx] = tmp;
                idx = parent;
            }
        };
        const heapPop = (): Node => {
            const top = heap[0];
            const last = heap.pop()!;
            if (heap.length > 0) {
                heap[0] = last;
                let idx = 0;
                const n = heap.length;
                while (true) {
                    const left = (idx << 1) + 1;
                    const right = left + 1;
                    let smallest = idx;
                    if (left < n && heap[left].score < heap[smallest].score) smallest = left;
                    if (right < n && heap[right].score < heap[smallest].score) smallest = right;
                    if (smallest === idx) break;
                    const tmp = heap[idx];
                    heap[idx] = heap[smallest];
                    heap[smallest] = tmp;
                    idx = smallest;
                }
            }
            return top;
        };

        const bestDepth = new Map<string, number>([[startKey, 0]]);
        let expansions = 0;

        while (heap.length > 0 && expansions < maxExpansions) {
            const cur = heapPop();
            if (cur.depth > (bestDepth.get(cur.key) ?? Infinity)) continue;
            expansions++;

            if (cur.depth >= maxDepth) continue;
            const moves = this._enumerateSimMoves(cur.state);

            for (let i = 0; i < moves.length; i++) {
                const mv = moves[i];
                const { next, evalState } = this._applySimMoveWithCascadeEval(cur.state, mv);
                const nd = cur.depth + 1;
                const firstMove = cur.firstMove ?? mv;
                if (next.length === 0) {
                    return { depth: nd, firstMove };
                }
                if (nd >= maxDepth) continue;
                const key = this._encodeSimKey(next);
                const prevD = bestDepth.get(key);
                if (prevD !== undefined && prevD <= nd) continue;
                bestDepth.set(key, nd);

                const totalCrossings = evalState ? evalState.totalCrossings : 0;
                const unsatisfiedJacks = evalState ? evalState.unsatisfiedJacks : 0;
                const h = next.length * 7 + totalCrossings * 3.5 + unsatisfiedJacks * 6;
                heapPush({
                    state: next,
                    key,
                    depth: nd,
                    score: nd * 10 + h,
                    firstMove,
                });
            }
        }
        return null;
    }

    /** Public diagnostic helper for automated tests: computes exact solver solution for the current board! */
    public solveCurrentBoard(maxDepth = 11): { depth: number; firstMove: HintSuggestion } | null {
        const sim = this._snapshotSimRopes();
        if (sim.length === 0) return null;
        // Exact BFS up to depth 4 first for true optimality, then A* up to maxDepth
        const bfs = this._findWinWithinDepthBFS(sim, Math.min(4, maxDepth), 2600);
        if (bfs) return bfs;
        const astar = this._solveAStar(sim, maxDepth, 3600);
        return astar ? { depth: astar.depth, firstMove: astar.firstMove } : null;
    }

    // ============================================================================
    // Internal Physics & Socket Helpers
    // ============================================================================

    private _getRopeEndSocket(rope: RopeEntity, end: RopeEndId): number {
        if (end === 'A') return rope.socketA;
        if (end === 'B') return rope.socketB;
        return rope.socketC ?? rope.socketB;
    }

    private _isRopeEndPinned(rope: RopeEntity, end: RopeEndId): boolean {
        if (end === 'A') return rope.pinnedA;
        if (end === 'B') return rope.pinnedB;
        return rope.pinnedC;
    }

    private _startPlugFlight(ropeId: number, end: RopeEndId, fromSocket: number, toSocket: number): void {
        const from = this.getSocketVisualPos(fromSocket);
        const to = this.getSocketVisualPos(toSocket);
        this.plugFlight = {
            ropeId,
            end,
            fromX: from.x,
            fromY: from.y,
            toX: to.x,
            toY: to.y,
            t: 0,
            dur: ROPE_FEEL.PLUG_FLIGHT_SEC,
        };
    }

    private _writeRopeEndVisualAnchor(r: RopeEntity, end: RopeEndId, isDragged: boolean, out: Vec2): void {
        if (isDragged && this.drag && this.drag.end === end) {
            this._writeActiveDragAnchor(out);
            return;
        }
        const f = this.plugFlight;
        if (f && f.ropeId === r.id && f.end === end) {
            const p = Math.min(1, f.t / Math.max(0.01, f.dur));
            const ease = p * p * (3 - 2 * p);
            const arcY = -Math.sin(p * Math.PI) * ROPE_FEEL.PLUG_FLIGHT_ARC_PX;
            out.x = f.fromX + (f.toX - f.fromX) * ease;
            out.y = f.fromY + (f.toY - f.fromY) * ease + arcY;
            return;
        }
        const sockId = end === 'A' ? r.socketA : end === 'B' ? r.socketB : r.socketC!;
        this._writeSocketVisualPos(sockId, out);
    }

    private _writeActiveDragAnchor(out: Vec2): void {
        if (!this.drag) {
            out.x = LAYOUT.boardCenterX;
            out.y = LAYOUT.boardCenterY;
            return;
        }
        if (this.drag.hoverSocket !== null) {
            this._writeSocketVisualPos(this.drag.hoverSocket, out);
            out.x = this.drag.x * 0.25 + out.x * 0.75;
            out.y = this.drag.y * 0.25 + out.y * 0.75;
            return;
        }
        out.x = this.drag.x;
        out.y = this.drag.y;
    }

    private _getActiveDragAnchor(): Vec2 {
        const out: Vec2 = { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY };
        this._writeActiveDragAnchor(out);
        return out;
    }

    private _findSnapEmptySocket(
        x: number,
        y: number,
        excludeSocket: number,
        stretchAnchor: Vec2 | null,
        stretchMax: number | null
    ): number | null {
        let best: number | null = null;
        let bestDist: number = ROPE_FEEL.SOCKET_SNAP_RADIUS;
        for (let i = 0; i < this.sockets.length; i++) {
            const s = this.sockets[i];
            if (s.id === excludeSocket || s.occupantRopeId !== null || this.isSocketCapped(s.id)) continue;
            if (stretchAnchor && stretchMax !== null) {
                if (Math.hypot(s.x - stretchAnchor.x, s.y - stretchAnchor.y) > stretchMax + 1) continue;
            }
            const vp = this.getSocketVisualPos(s.id);
            const d = Math.hypot(x - vp.x, y - vp.y);
            if (d < bestDist) {
                bestDist = d;
                best = s.id;
            }
        }
        return best;
    }

    private _pickRopeBodyAt(x: number, y: number, maxRadius: number): RopeEntity | null {
        const pt: Vec2 = { x, y };
        let best: RopeEntity | null = null;
        let bestD2 = maxRadius * maxRadius;
        const directHitSq = 18 * 18;
        for (let i = 0; i < this.ropes.length; i++) {
            const r = this.ropes[i];
            if (r.state !== 'active') continue;
            let ropeMinD2 = Infinity;
            const chains = r.kind === 'y_earphone' ? [r.nodes, r.branchB, r.branchC] : [r.nodes];
            for (let c = 0; c < chains.length; c++) {
                const chain = chains[c];
                for (let k = 0; k < chain.length - 1; k++) {
                    const d2 = pointToSegmentDistSq(pt, chain[k], chain[k + 1]);
                    if (d2 < ropeMinD2) ropeMinD2 = d2;
                }
            }
            if (ropeMinD2 > maxRadius * maxRadius) continue;
            // WYSIWYG Snip: when tapping directly on overlapping crossing cables, prefer the visually topmost rope!
            if (best && ropeMinD2 <= directHitSq && bestD2 <= directHitSq) {
                if (r.zOrder > best.zOrder) {
                    best = r;
                    bestD2 = ropeMinD2;
                }
            } else if (ropeMinD2 < bestD2) {
                best = r;
                bestD2 = ropeMinD2;
            }
        }
        return best;
    }

    private _moveRopeEndInternal(rope: RopeEntity, end: RopeEndId, toSocket: number, applySquash = true): void {
        const oldSocket = this._getRopeEndSocket(rope, end);
        if (this.sockets[oldSocket].occupantRopeId === rope.id) {
            this.sockets[oldSocket].occupantRopeId = null;
            this.sockets[oldSocket].occupantEnd = null;
        }
        if (end === 'A') {
            rope.socketA = toSocket;
            if (applySquash) rope.squashA = 1;
        } else if (end === 'B') {
            rope.socketB = toSocket;
            if (applySquash) rope.squashB = 1;
        } else {
            rope.socketC = toSocket;
            if (applySquash) rope.squashC = 1;
        }
        this.sockets[toSocket].occupantRopeId = rope.id;
        this.sockets[toSocket].occupantEnd = end;
        rope.zOrder = ++this._zCounter;
    }

    private _occupyRopeSockets(rope: RopeEntity): void {
        this.sockets[rope.socketA].occupantRopeId = rope.id;
        this.sockets[rope.socketA].occupantEnd = 'A';
        this.sockets[rope.socketB].occupantRopeId = rope.id;
        this.sockets[rope.socketB].occupantEnd = 'B';
        if (rope.kind === 'y_earphone' && rope.socketC !== null) {
            this.sockets[rope.socketC].occupantRopeId = rope.id;
            this.sockets[rope.socketC].occupantEnd = 'C';
        }
    }

    private _releaseRopeSockets(rope: RopeEntity): void {
        const ids = rope.socketC !== null ? [rope.socketA, rope.socketB, rope.socketC] : [rope.socketA, rope.socketB];
        for (const id of ids) {
            const s = this.sockets[id];
            if (s && s.occupantRopeId === rope.id) {
                s.occupantRopeId = null;
                s.occupantEnd = null;
            }
        }
    }

    private _beginZipFromCurrent(rope: RopeEntity, target: Vec2): void {
        rope.state = 'zipping';
        rope.animTimer = 0;
        rope.clearDelay = 0;
        rope.zipStartA = { x: rope.nodes[0].x, y: rope.nodes[0].y };
        if (rope.kind === 'y_earphone' && rope.branchB.length > 0 && rope.branchC.length > 0) {
            rope.zipStartB = {
                x: rope.branchB[rope.branchB.length - 1].x,
                y: rope.branchB[rope.branchB.length - 1].y,
            };
            rope.zipStartC = {
                x: rope.branchC[rope.branchC.length - 1].x,
                y: rope.branchC[rope.branchC.length - 1].y,
            };
            rope.zipStartHub = { x: rope.hub.x, y: rope.hub.y };
        } else {
            rope.zipStartB = { x: rope.nodes[rope.nodes.length - 1].x, y: rope.nodes[rope.nodes.length - 1].y };
            rope.zipStartC = null;
            rope.zipStartHub = null;
        }
        rope.zipTarget = target;
    }

    private _getRopeVisualMidpoint(rope: RopeEntity): Vec2 {
        if (rope.kind === 'y_earphone') {
            return { x: rope.hub.x, y: rope.hub.y };
        }
        const m = rope.nodes[Math.floor(rope.nodes.length * 0.5)];
        return m ? { x: m.x, y: m.y } : { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY };
    }

    private _triggerPlugDropWave(rope: RopeEntity, end: RopeEndId): void {
        const chain =
            rope.kind === 'y_earphone'
                ? end === 'A'
                    ? rope.nodes
                    : end === 'B'
                      ? rope.branchB
                      : rope.branchC
                : rope.nodes;
        const n = chain.length;
        if (n < 3) return;
        const a = chain[0];
        const b = chain[n - 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const dir = end === 'A' ? 1 : -1;

        for (let k = 1; k < n - 1; k++) {
            const frac = k / (n - 1);
            const env = Math.sin(frac * Math.PI) * 5.0 * dir;
            chain[k].ox -= nx * env;
            chain[k].oy -= ny * env;
        }
    }

    private _applySoftRopeRepulsion(): void {
        const minDist = ROPE_FEEL.ROPE_REPEL_DIST;
        const minD2 = minDist * minDist;
        const str = ROPE_FEEL.ROPE_REPEL_STRENGTH;
        const ropes = this.ropes;
        const rLen = ropes.length;
        const draggedId = this.drag ? this.drag.ropeId : -1;

        for (let i = 0; i < rLen; i++) {
            const rA = ropes[i];
            if (rA.state !== 'active' || rA.id === draggedId) continue;
            const cALen = rA.kind === 'y_earphone' ? 3 : 1;
            for (let j = i + 1; j < rLen; j++) {
                const rB = ropes[j];
                if (rB.state !== 'active' || rB.id === draggedId) continue;
                const cBLen = rB.kind === 'y_earphone' ? 3 : 1;

                for (let u = 0; u < cALen; u++) {
                    const nA = u === 0 ? rA.nodes : u === 1 ? rA.branchB : rA.branchC;
                    for (let v = 0; v < cBLen; v++) {
                        const nB = v === 0 ? rB.nodes : v === 1 ? rB.branchB : rB.branchC;
                        for (let a = 2; a < nA.length - 2; a += 2) {
                            for (let b = 2; b < nB.length - 2; b += 2) {
                                const dx = nB[b].x - nA[a].x;
                                const dy = nB[b].y - nA[a].y;
                                const d2 = dx * dx + dy * dy;
                                if (d2 > 1 && d2 < minD2) {
                                    const d = Math.sqrt(d2);
                                    const push = ((minDist - d) / d) * str;
                                    nA[a].x -= dx * push;
                                    nA[a].y -= dy * push;
                                    nB[b].x += dx * push;
                                    nB[b].y += dy * push;
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private _findVisualCrossingBetween(rA: RopeEntity, rB: RopeEntity): Vec2 | null {
        const cA = rA.kind === 'y_earphone' ? [rA.nodes, rA.branchB, rA.branchC] : [rA.nodes];
        const cB = rB.kind === 'y_earphone' ? [rB.nodes, rB.branchB, rB.branchC] : [rB.nodes];
        for (let u = 0; u < cA.length; u++) {
            const nA = cA[u];
            for (let v = 0; v < cB.length; v++) {
                const nB = cB[v];
                for (let a = 0; a < nA.length - 1; a += 2) {
                    const a2 = Math.min(nA.length - 1, a + 2);
                    for (let b = 0; b < nB.length - 1; b += 2) {
                        const b2 = Math.min(nB.length - 1, b + 2);
                        const hit = segmentIntersectStrict(nA[a], nA[a2], nB[b], nB[b2]);
                        if (hit) return hit;
                    }
                }
            }
        }
        return null;
    }

    private _buildLineChain(a: Vec2, b: Vec2, count: number, sagScale: number): VerletNode[] {
        const nodes: VerletNode[] = new Array(count);
        const span = Math.hypot(b.x - a.x, b.y - a.y);
        const sag = Math.min(36, span * sagScale);
        for (let i = 0; i < count; i++) {
            const t = i / (count - 1);
            const x = a.x + (b.x - a.x) * t;
            const y = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * sag;
            nodes[i] = { x, y, ox: x, oy: y };
        }
        return nodes;
    }

    private _initVerletNodes(rope: RopeEntity): void {
        const a = this.sockets[rope.socketA];
        const b = this.sockets[rope.socketB];
        if (rope.kind === 'y_earphone' && rope.socketC !== null) {
            const c = this.sockets[rope.socketC];
            const h = computeYCentroid(a, b, c);
            rope.hub = { x: h.x, y: h.y, ox: h.x, oy: h.y };
            rope.nodes = this._buildLineChain(a, h, ROPE_FEEL.Y_BRANCH_NODES, 0.06);
            rope.branchB = this._buildLineChain(h, b, ROPE_FEEL.Y_BRANCH_NODES, 0.06);
            rope.branchC = this._buildLineChain(h, c, ROPE_FEEL.Y_BRANCH_NODES, 0.06);
            rope.restLength = 160;
        } else {
            rope.nodes = this._buildLineChain(a, b, ROPE_FEEL.VERLET_NODES, rope.maxStretch ? 0.02 : 0.1);
            rope.branchB = [];
            rope.branchC = [];
            const mid = rope.nodes[Math.floor(rope.nodes.length * 0.5)];
            rope.hub = { x: mid.x, y: mid.y, ox: mid.x, oy: mid.y };
            rope.restLength = Math.max(90, Math.hypot(b.x - a.x, b.y - a.y) * ROPE_FEEL.ROPE_SLACK_RATIO);
        }
    }

    // ============================================================================
    // Pegboard Layout + Hand-Crafted Debuts + Solver-Verified Generator
    // ============================================================================

    private _generateLevel(ddaBonusMoves = 0): void {
        const cfg = this.config;
        this.sockets = this._buildBoardSockets(cfg.shape, cfg.socketCount);
        this.totalRopes = cfg.ropeCount;

        // Hand-tuned Signature Debut Levels (all 100% solver-verified!)
        if (cfg.level === 1) {
            this._buildLv1Onboarding();
            this._finalizeLevelBudget(1, ddaBonusMoves);
            return;
        }
        if (cfg.level === 2) {
            this._buildLv2Warmup();
            this._finalizeLevelBudget(2, ddaBonusMoves);
            return;
        }
        if (cfg.level === 3) {
            this._buildLv3TargetJackDebut();
            this._finalizeLevelBudget(2, ddaBonusMoves);
            return;
        }
        if (cfg.level === 4) {
            this._buildLv4HuarongdaoSwap();
            this._finalizeLevelBudget(3, ddaBonusMoves);
            return;
        }
        if (cfg.level === 5) {
            this._buildLv5YEarphoneDebut();
            this._finalizeLevelBudget(3, ddaBonusMoves);
            return;
        }
        if (cfg.level === 7) {
            this._buildLv7RotaryDialDebut();
            this._finalizeLevelBudget(3, ddaBonusMoves);
            return;
        }
        if (cfg.level === 9) {
            this._buildLv9TwinYBoss();
            this._finalizeLevelBudget(4, ddaBonusMoves);
            return;
        }
        if (cfg.level === 10) {
            this._buildLv8ShortCoilDebut();
            this._finalizeLevelBudget(3, ddaBonusMoves);
            return;
        }
        if (cfg.level === 15) {
            this._buildLv11BrassRingDebut();
            this._finalizeLevelBudget(3, ddaBonusMoves);
            return;
        }

        // General Solver-Verified Reverse-Scramble Generator (fast bounded search, guaranteed solvable!)
        const rng = mulberry32(cfg.seed);
        const colorOrder = ROPE_COLORS.map((c) => c.id);
        for (let i = colorOrder.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = colorOrder[i];
            colorOrder[i] = colorOrder[j];
            colorOrder[j] = tmp;
        }

        let bestCandidate: {
            ropes: SimRope[];
            targetColors: Array<RopeColorId | null>;
            cappedSockets: number[];
            minDepth: number;
            score: number;
        } | null = null;

        const baseRetries = cfg.yCableCount >= 2 ? 12 : 22;
        const maxRetries = baseRetries + 10;
        for (let retry = 0; retry < maxRetries; retry++) {
            // Stop after baseRetries if we already secured a valid solver-verified board
            if (retry >= baseRetries && bestCandidate) break;

            const built = this._buildPlanarSolvedCandidate(cfg, colorOrder, rng);
            if (!built) continue;

            // Install targetColors temporarily on this.sockets so evaluation/BFS uses exact board rules
            for (let s = 0; s < this.sockets.length; s++) {
                this.sockets[s].targetColor = built.targetColors[s];
            }

            // Adaptive scramble easing on late rescue retries so deep T8+/Lv45+ boss boards ALWAYS find a fast A*-verified solution!
            const needRescue = !bestCandidate && retry >= 10;
            const effScramble = needRescue
                ? Math.max(cfg.minMoves + 1, Math.round(cfg.scrambleMoves * Math.max(0.38, 1 - (retry - 9) * 0.06)))
                : cfg.scrambleMoves;
            const scrambleCfg = effScramble === cfg.scrambleMoves ? cfg : { ...cfg, scrambleMoves: effScramble };

            // Assign optional Dust-Cap Locked Sockets (🔐) onto neutral unoccupied staging sockets BEFORE scrambling!
            for (let s = 0; s < this.sockets.length; s++) {
                this.sockets[s].unlockAfterClears = undefined;
                this.sockets[s].capPopAnim = 0;
            }
            const capCount = cfg.cappedSocketCount ?? 0;
            const cappedSocketIds: number[] = [];
            if (capCount > 0) {
                const usedInBuilt = new Uint8Array(this.sockets.length);
                for (let bi = 0; bi < built.ropes.length; bi++) {
                    const br = built.ropes[bi];
                    usedInBuilt[br.a] = 1;
                    usedInBuilt[br.b] = 1;
                    if (br.c !== null) usedInBuilt[br.c] = 1;
                }
                const freeNeutrals: number[] = [];
                for (let s = 0; s < this.sockets.length; s++) {
                    if (!usedInBuilt[s] && built.targetColors[s] === null && !this._isInnerSocket(s)) {
                        freeNeutrals.push(s);
                    }
                }
                // Keep at least 1 open unlocked empty socket so initial moves are always playable!
                const maxCaps = Math.min(capCount, Math.max(0, freeNeutrals.length - 1));
                for (let ci = 0; ci < maxCaps; ci++) {
                    const pickIdx = Math.floor(rng() * freeNeutrals.length);
                    const capSid = freeNeutrals.splice(pickIdx, 1)[0];
                    this.sockets[capSid].unlockAfterClears = 1;
                    cappedSocketIds.push(capSid);
                }
            }

            const scrambled = this._reverseScramble(built.ropes, scrambleCfg, rng);
            const initEval = this._evaluateSimState(scrambled);
            if (initEval.clearableIds.size > 0) continue;

            // 1. Fast Exact Anti-Cheese BFS: reject trivial boards solvable in < cfg.minMoves!
            let solvedDepth = -1;
            const tooEasy =
                cfg.minMoves > 1 ? this._findWinWithinDepthBFS(scrambled, cfg.minMoves - 1, 800) : null;
            if (tooEasy) {
                solvedDepth = tooEasy.depth;
            } else {
                // 2. Verify forward solvability & depth via fast A*!
                const astarBudget = needRescue ? 2400 : 1500;
                const astar = this._solveAStar(scrambled, Math.max(cfg.maxMoves, cfg.minMoves + 3), astarBudget);
                if (!astar) continue;
                solvedDepth = astar.depth;
            }

            // Count how many colored Target Jacks are occupied by WRONG-colored plugs (peak Huarongdao fun!)
            let blockedTargetJacks = 0;
            for (const r of scrambled) {
                const ends = r.c !== null ? [r.a, r.b, r.c] : [r.a, r.b];
                for (const sId of ends) {
                    const tc = this.sockets[sId].targetColor;
                    if (tc && tc !== r.color) blockedTargetJacks++;
                }
            }

            const meetsMin = solvedDepth >= cfg.minMoves;
            const meetsMax = solvedDepth <= cfg.maxMoves;
            const score =
                (meetsMin ? 1000 : solvedDepth * 140) +
                (meetsMax ? 240 : -Math.abs(solvedDepth - cfg.maxMoves) * 55) +
                initEval.totalCrossings * 20 +
                initEval.unsatisfiedJacks * 42 +
                blockedTargetJacks * 55;

            if (!bestCandidate || score > bestCandidate.score) {
                bestCandidate = {
                    ropes: scrambled.map((r) => ({ ...r })),
                    targetColors: [...built.targetColors],
                    cappedSockets: [...cappedSocketIds],
                    minDepth: solvedDepth,
                    score,
                };
            }

            // Early exit once target band is cleanly hit (keeps mobile generation < 50ms!)
            if (
                meetsMin &&
                meetsMax &&
                (initEval.totalCrossings >= cfg.minCrossings || retry >= (cfg.yCableCount >= 2 ? 2 : 6))
            ) {
                break;
            }
        }

        if (bestCandidate) {
            for (let s = 0; s < this.sockets.length; s++) {
                this.sockets[s].targetColor = bestCandidate.targetColors[s];
                this.sockets[s].unlockAfterClears = undefined;
                this.sockets[s].capPopAnim = 0;
            }
            for (let ci = 0; ci < bestCandidate.cappedSockets.length; ci++) {
                this.sockets[bestCandidate.cappedSockets[ci]].unlockAfterClears = 1;
            }
            this._materializeSimRopes(bestCandidate.ropes);
            this._finalizeLevelBudget(bestCandidate.minDepth, ddaBonusMoves);
        } else {
            this.config = {
                ...this.config,
                shape: 'studio_grid',
                hasRotaryDial: false,
                socketCount: 8,
                ropeCount: 3,
                yCableCount: 0,
                targetJackCount: 2,
                shortCordCount: 0,
                ringPairCount: 0,
                pinnedEnds: 0,
                moveSlack: 3,
            };
            this.sockets = this._buildBoardSockets('studio_grid', 8);
            this.hasRotaryDial = false;
            this.innerSocketStart = 0;
            this.innerSocketCount = 0;
            this.totalRopes = 3;
            this._buildLv4HuarongdaoSwap();
            this._finalizeLevelBudget(3, ddaBonusMoves);
        }
    }

    private _finalizeLevelBudget(solverEstimate: number, ddaBonusMoves = 0): void {
        // Settle Verlet ropes cleanly before frame 0
        for (let k = 0; k < 25; k++) {
            this.stepPhysics(1 / 60);
        }
        this.recomputeCrossings();

        // Run final verification on materialized board to calibrate exact par & balanced moveBudget
        const finalSolved = this.solveCurrentBoard(Math.max(10, this.config.maxMoves + 2));
        const exactMin = finalSolved ? finalSolved.depth : Math.max(1, solverEstimate);
        this.verifiedMinMoves = exactMin;
        // 3-star par: exactMin on short/medium (<=4) OR tight Bosses (moveSlack <= 1), exactMin + 1 otherwise!
        this.parMoves = exactMin >= 5 && this.config.moveSlack >= 2 ? exactMin + 1 : exactMin;
        this.moveBudget = exactMin + this.config.moveSlack + ddaBonusMoves;
        // Position the optional locked Reserve Extra Socket cleanly away from all sockets & corner buttons (Lv 3+)
        if (!this.extraSocketUnlocked) {
            this.extraSocketPos =
                this.config.level >= 3 || this.isDailyMode || this.isCustomKnotMode
                    ? this._computeReserveSocketPos()
                    : null;
        }
    }

    private _computeReserveSocketPos(): Vec2 {
        const candidates: Vec2[] = [
            { x: 648, y: 330 }, // Top-right architectural corner (clears top tutorial strip & -30° target jack badges!)
            { x: 102, y: 330 }, // Top-left architectural corner
            { x: 658, y: 637 }, // Mid-right apron (ideal on dual_rail / studio_grid!)
            { x: 92, y: 637 },  // Mid-left apron
        ];
        if (!this.hasRotaryDial) {
            candidates.push({ x: 648, y: 952 }); // Bottom-right when DJ button isn't occupying it
        }
        let best = candidates[0];
        let bestScore = -1e9;
        for (let i = 0; i < candidates.length; i++) {
            const c = candidates[i];
            let minD = 9999;
            let badgePenalty = 0;
            for (let s = 0; s < this.sockets.length; s++) {
                const sock = this.sockets[s];
                const d = Math.hypot(c.x - sock.x, c.y - sock.y);
                if (d < minD) minD = d;
                // Avoid placing the reserve socket's bottom pill directly above a Target Audio Jack's top ⚡ badge
                if (sock.targetColor !== null && sock.y > c.y && sock.y - c.y < 145 && Math.abs(sock.x - c.x) < 95) {
                    badgePenalty += 45;
                }
            }
            const score = minD - badgePenalty;
            if (score > bestScore) {
                bestScore = score;
                best = c;
            }
        }
        return best;
    }

    /** Builds a strictly 0-crossing solved planar state supporting Y-cables, Short Cords, Target Jacks & Rings */
    private _buildPlanarSolvedCandidate(
        cfg: TangleLevelConfig,
        colorOrder: readonly RopeColorId[],
        rng: () => number
    ): { ropes: SimRope[]; targetColors: Array<RopeColorId | null> } | null {
        const S = this.sockets.length;
        const R = cfg.ropeCount;
        const targetColors = new Array<RopeColorId | null>(S).fill(null);

        // Order sockets around the board centroid by polar angle (for convex & double-ring decks)
        // or top-to-bottom spatial sweep (for studio_grid) so disjoint chunks are guaranteed planar!
        const indices = Array.from({ length: S }, (_, i) => i);
        const startOffset = Math.floor(rng() * S);
        if (cfg.shape === 'dual_rail') {
            // Parallel pairs top[i] <-> bot[i] are guaranteed 0 crossings; Y-cables grab 2 top + 1 bot
            const half = Math.floor(S / 2);
            const used = new Set<number>();
            const ropes: SimRope[] = [];
            let colCursor = 0;
            for (let i = 0; i < R; i++) {
                const isY = i < cfg.yCableCount;
                const a = (colCursor + Math.floor(startOffset / 2)) % half;
                const b = half + a;
                let c: number | null = null;
                if (isY) {
                    const aNext = (a + 1) % half;
                    c = aNext;
                    colCursor += 2;
                } else {
                    colCursor += 1;
                }
                if (used.has(a) || used.has(b) || (c !== null && used.has(c))) return null;
                used.add(a);
                used.add(b);
                if (c !== null) used.add(c);
                ropes.push({
                    id: i + 1,
                    kind: isY ? 'y_earphone' : 'standard',
                    color: colorOrder[i % colorOrder.length],
                    a,
                    b,
                    c,
                    pinnedA: false,
                    pinnedB: false,
                    pinnedC: false,
                    requiresTargetJack: false,
                    maxStretch: null,
                    ringGroupId: null,
                });
            }
            return this._decorateSolvedRopes(ropes, targetColors, cfg, rng);
        }

        // For studio_grid, circle_ring, double_ring, hex_frame:
        // Sort sockets angularly around board center (with slight randomized rotation) and greedily pack
        // non-crossing local pairs & triples!
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;
        const rot = rng() * Math.PI * 2;
        indices.sort((u, v) => {
            const au = (Math.atan2(this.sockets[u].y - cy, this.sockets[u].x - cx) + rot + Math.PI * 4) % (Math.PI * 2);
            const av = (Math.atan2(this.sockets[v].y - cy, this.sockets[v].x - cx) + rot + Math.PI * 4) % (Math.PI * 2);
            return au - av;
        });

        const used = new Set<number>();
        const ropes: SimRope[] = [];

        // 1. Place Y-Earphones first (3 locally close sockets with 0 crossings against existing ropes)
        for (let yIdx = 0; yIdx < cfg.yCableCount; yIdx++) {
            const avail = indices.filter((id) => !used.has(id));
            let picked: [number, number, number] | null = null;
            for (let i = 0; i < avail.length && !picked; i++) {
                const a = avail[i];
                // Pick 2 closest remaining sockets to 'a' that form a non-degenerate triangle with 0 crossings
                const others = avail
                    .filter((id) => id !== a)
                    .sort(
                        (u, v) =>
                            Math.hypot(this.sockets[u].x - this.sockets[a].x, this.sockets[u].y - this.sockets[a].y) -
                            Math.hypot(this.sockets[v].x - this.sockets[a].x, this.sockets[v].y - this.sockets[a].y)
                    );
                for (let j = 0; j < Math.min(5, others.length) && !picked; j++) {
                    for (let k = j + 1; k < Math.min(6, others.length) && !picked; k++) {
                        const b = others[j];
                        const c = others[k];
                        const pA = this.sockets[a];
                        const pB = this.sockets[b];
                        const pC = this.sockets[c];
                        // Ensure crisp non-collinear Y-triangle area (adapt cleanly to denser 14-socket rings!)
                        const area2 = Math.abs((pB.x - pA.x) * (pC.y - pA.y) - (pC.x - pA.x) * (pB.y - pA.y));
                        const minArea2 = S >= 13 ? 3800 : 9000;
                        if (area2 < minArea2) continue;
                        const trial: SimRope = {
                            id: ropes.length + 1,
                            kind: 'y_earphone',
                            color: colorOrder[ropes.length % colorOrder.length],
                            a,
                            b,
                            c,
                            pinnedA: false,
                            pinnedB: false,
                            pinnedC: false,
                            requiresTargetJack: false,
                            maxStretch: null,
                            ringGroupId: null,
                        };
                        if (this._evaluateSimState([...ropes, trial]).totalCrossings === 0) {
                            picked = [a, b, c];
                        }
                    }
                }
            }
            if (!picked) return null;
            used.add(picked[0]);
            used.add(picked[1]);
            used.add(picked[2]);
            ropes.push({
                id: ropes.length + 1,
                kind: 'y_earphone',
                color: colorOrder[ropes.length % colorOrder.length],
                a: picked[0],
                b: picked[1],
                c: picked[2],
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            });
        }

        // 2. Place remaining Standard & Short Coiled Ropes with 0 crossings
        const stdNeeded = R - cfg.yCableCount;
        for (let sIdx = 0; sIdx < stdNeeded; sIdx++) {
            const isShort = sIdx < cfg.shortCordCount;
            const maxLen = isShort ? cfg.shortMaxReach * 0.92 : 9999;
            const avail = indices.filter((id) => !used.has(id));
            let picked: [number, number] | null = null;

            for (let i = 0; i < avail.length && !picked; i++) {
                const a = avail[i];
                const others = avail
                    .filter((id) => id !== a)
                    .sort((u, v) => {
                        const du = Math.hypot(
                            this.sockets[u].x - this.sockets[a].x,
                            this.sockets[u].y - this.sockets[a].y
                        );
                        const dv = Math.hypot(
                            this.sockets[v].x - this.sockets[a].x,
                            this.sockets[v].y - this.sockets[a].y
                        );
                        return du - dv;
                    });
                for (let j = 0; j < others.length && !picked; j++) {
                    const b = others[j];
                    const d = Math.hypot(
                        this.sockets[b].x - this.sockets[a].x,
                        this.sockets[b].y - this.sockets[a].y
                    );
                    const minChordLen = S >= 13 ? 92 : 130;
                    if (d < minChordLen || d > maxLen) continue;
                    const trial: SimRope = {
                        id: ropes.length + 1,
                        kind: 'standard',
                        color: colorOrder[ropes.length % colorOrder.length],
                        a,
                        b,
                        c: null,
                        pinnedA: false,
                        pinnedB: false,
                        pinnedC: false,
                        requiresTargetJack: false,
                        maxStretch: isShort ? cfg.shortMaxReach : null,
                        ringGroupId: null,
                    };
                    if (this._evaluateSimState([...ropes, trial]).totalCrossings === 0) {
                        picked = [a, b];
                    }
                }
            }
            if (!picked) return null;
            used.add(picked[0]);
            used.add(picked[1]);
            ropes.push({
                id: ropes.length + 1,
                kind: 'standard',
                color: colorOrder[ropes.length % colorOrder.length],
                a: picked[0],
                b: picked[1],
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: isShort ? cfg.shortMaxReach : null,
                ringGroupId: null,
            });
        }

        return this._decorateSolvedRopes(ropes, targetColors, cfg, rng);
    }

    /** Assigns Target Jacks (⚡), Bolted Metal Anchors (🔩), and Coupled Brass Rings (💍) cleanly */
    private _decorateSolvedRopes(
        ropes: SimRope[],
        targetColors: Array<RopeColorId | null>,
        cfg: TangleLevelConfig,
        rng: () => number
    ): { ropes: SimRope[]; targetColors: Array<RopeColorId | null> } {
        // 1. Assign Colored Target Audio Jacks (⚡): on rotary double_ring boards, keep jacks strictly on OUTER ring!
        const jackOrder = ropes.map((_, idx) => idx);
        for (let i = jackOrder.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = jackOrder[i];
            jackOrder[i] = jackOrder[j];
            jackOrder[j] = tmp;
        }
        let jacksAssigned = 0;
        for (let k = 0; k < jackOrder.length && jacksAssigned < cfg.targetJackCount; k++) {
            const idx = jackOrder[k];
            const r = ropes[idx];
            let targetSock: number | null = r.a;
            if (this.hasRotaryDial && this._isInnerSocket(targetSock)) {
                if (!this._isInnerSocket(r.b)) targetSock = r.b;
                else if (r.c !== null && !this._isInnerSocket(r.c)) targetSock = r.c;
                else targetSock = null;
            }
            if (targetSock === null) continue;
            r.requiresTargetJack = true;
            targetColors[targetSock] = r.color;
            jacksAssigned++;
        }

        // 2. Assign Bolted Metal Anchors (🔩) — prefer end without target jack so jack end can scramble out!
        // Never bolt a short cord (keeps short cords super fun to inchworm!)
        let pinsLeft = cfg.pinnedEnds;
        for (let i = 0; i < ropes.length && pinsLeft > 0; i++) {
            const r = ropes[(i + 1) % ropes.length];
            if (r.maxStretch !== null) continue;
            if (r.requiresTargetJack) {
                if (targetColors[r.a] === r.color) r.pinnedB = true;
                else r.pinnedA = true;
            } else {
                r.pinnedA = true;
            }
            pinsLeft--;
        }

        // 3. Assign Coupled Brass Ring Pairs (💍): supports 1 pair (Gold) or 2 pairs (Gold + Platinum on T6+!)
        if (cfg.ringPairCount >= 1 && ropes.length >= 2) {
            ropes[ropes.length - 1].ringGroupId = 1;
            ropes[ropes.length - 2].ringGroupId = 1;
        }
        if (cfg.ringPairCount >= 2 && ropes.length >= 4) {
            ropes[ropes.length - 3].ringGroupId = 2;
            ropes[ropes.length - 4].ringGroupId = 2;
        }

        return { ropes, targetColors };
    }

    /** Reversible Reverse-Scramble creating rich crossings AND Huarongdao target-jack swaps! */
    private _reverseScramble(start: readonly SimRope[], cfg: TangleLevelConfig, rng: () => number): SimRope[] {
        const work: SimRope[] = start.map((r) => ({ ...r }));
        const S = this.sockets.length;
        let lastMovedId = -1;

        for (let step = 0; step < cfg.scrambleMoves; step++) {
            const moves = this._enumerateSimMoves(work);
            if (moves.length === 0) break;

            const curEval = this._evaluateSimState(work);
            const scored: Array<{ mv: SolverStep; score: number }> = [];

            // On DJ Rotary Dial boards, also consider counter-clockwise platter twist so forward twist solves it!
            if (this.hasRotaryDial && this._canRotateSimDial(work, -1)) {
                const rotNext = work.map((r) => ({
                    ...r,
                    a: this._rotateSocketIndex(r.a, -1),
                    b: this._rotateSocketIndex(r.b, -1),
                    c: r.c !== null ? this._rotateSocketIndex(r.c, -1) : null,
                }));
                const nextEval = this._evaluateSimState(rotNext);
                const deltaX = nextEval.totalCrossings - curEval.totalCrossings;
                const score =
                    deltaX * 18 +
                    (deltaX > 0 ? 28 : 4) -
                    nextEval.clearableIds.size * 38 +
                    (lastMovedId === -99 ? -18 : 0) +
                    rng() * 10;
                scored.push({ mv: { kind: 'rotate_dial', dir: -1 }, score });
            }

            for (let i = 0; i < moves.length; i++) {
                const mv = moves[i];
                if (mv.kind !== 'move') continue;
                const ropeIdx = work.findIndex((r) => r.id === mv.ropeId);
                const r = work[ropeIdx];
                const orig = mv.end === 'A' ? r.a : mv.end === 'B' ? r.b : r.c!;

                // Avoid ultra-short degenerate visual chords
                const otherRef = mv.end === 'A' ? r.b : r.a;
                if (
                    Math.hypot(
                        this.sockets[mv.toSocket].x - this.sockets[otherRef].x,
                        this.sockets[mv.toSocket].y - this.sockets[otherRef].y
                    ) < 125
                ) {
                    continue;
                }

                // Temporarily apply raw move WITHOUT clearing (reverse walk!)
                if (mv.end === 'A') r.a = mv.toSocket;
                else if (mv.end === 'B') r.b = mv.toSocket;
                else r.c = mv.toSocket;

                const nextEval = this._evaluateSimState(work);

                if (mv.end === 'A') r.a = orig;
                else if (mv.end === 'B') r.b = orig;
                else r.c = orig;

                const deltaX = nextEval.totalCrossings - curEval.totalCrossings;
                const deltaJacks = nextEval.unsatisfiedJacks - curEval.unsatisfiedJacks;
                const destTargetColor = this.sockets[mv.toSocket].targetColor;
                const blocksOtherJack = destTargetColor !== null && destTargetColor !== r.color ? 26 : 0;
                const repeatPen = mv.ropeId === lastMovedId ? -6 : 0;

                const score =
                    deltaX * 15 +
                    deltaJacks * 34 +
                    blocksOtherJack -
                    nextEval.clearableIds.size * 38 +
                    repeatPen +
                    rng() * 10;
                scored.push({ mv, score });
            }

            if (scored.length === 0) break;
            scored.sort((u, v) => v.score - u.score);
            const pick = scored[Math.floor(rng() * Math.min(3, scored.length))].mv;
            if (pick.kind === 'rotate_dial') {
                for (let w = 0; w < work.length; w++) {
                    work[w].a = this._rotateSocketIndex(work[w].a, pick.dir);
                    work[w].b = this._rotateSocketIndex(work[w].b, pick.dir);
                    if (work[w].c !== null) work[w].c = this._rotateSocketIndex(work[w].c!, pick.dir);
                }
                lastMovedId = -99;
            } else {
                const r = work.find((w) => w.id === pick.ropeId)!;
                if (pick.end === 'A') r.a = pick.toSocket;
                else if (pick.end === 'B') r.b = pick.toSocket;
                else r.c = pick.toSocket;
                lastMovedId = pick.ropeId;
            }

            // Stop early only if board is heavily tangled? No, complete full scrambleMoves for depth!
            void S;
        }
        return work;
    }

    private _materializeSimRopes(simList: readonly SimRope[]): void {
        this.ropes = [];
        for (let s = 0; s < this.sockets.length; s++) {
            this.sockets[s].occupantRopeId = null;
            this.sockets[s].occupantEnd = null;
        }

        for (let i = 0; i < simList.length; i++) {
            const st = simList[i];
            const rope: RopeEntity = {
                id: st.id,
                kind: st.kind,
                color: st.color,
                plugStyleA: PLUG_STYLES[(i * 2) % PLUG_STYLES.length],
                plugStyleB: PLUG_STYLES[(i * 2 + 1) % PLUG_STYLES.length],
                plugStyleC: 'earbud',
                socketA: st.a,
                socketB: st.b,
                socketC: st.c,
                pinnedA: st.pinnedA,
                pinnedB: st.pinnedB,
                pinnedC: st.pinnedC,
                requiresTargetJack: st.requiresTargetJack,
                maxStretch: st.maxStretch,
                ringGroupId: st.ringGroupId,
                zOrder: i + 1,
                lift: 0,
                squashA: 0,
                squashB: 0,
                squashC: 0,
                pinShakeA: 0,
                pinShakeB: 0,
                pinShakeC: 0,
                nodes: [],
                branchB: [],
                branchC: [],
                hub: { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY, ox: LAYOUT.boardCenterX, oy: LAYOUT.boardCenterY },
                restLength: 200,
                state: 'active',
                clearDelay: 0,
                animTimer: 0,
                crossingCount: 0,
                jackSatisfied: !st.requiresTargetJack,
                waitingOnRingPartner: false,
                willClearPreview: false,
                zipStartA: { x: 0, y: 0 },
                zipStartB: { x: 0, y: 0 },
                zipStartC: null,
                zipStartHub: null,
                zipTarget: { x: 375, y: 120 },
            };
            this._occupyRopeSockets(rope);
            this._initVerletNodes(rope);
            this.ropes.push(rope);
        }
    }

    // ============================================================================
    // Hand-Crafted Iconic Debut Levels (Lv 1, Lv 3 ⚡, Lv 5 🎧)
    // ============================================================================

    /** Lv 1: 3 plump cords on dual_rail -> 1 drag triggers instant triple domino cascade! */
    private _buildLv1Onboarding(): void {
        const sim: SimRope[] = [
            {
                id: 1,
                kind: 'standard',
                color: 'cobalt',
                a: 1,
                b: 5,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 2,
                kind: 'standard',
                color: 'sun',
                a: 2,
                b: 6,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 3,
                kind: 'standard',
                color: 'coral',
                a: 0,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
        this.activeHint = { kind: 'move', ropeId: 3, end: 'B', fromSocket: 7, toSocket: 4 };
    }

    /**
     * Lv 2 (Clean 4-rope dual_rail warm-up — 3 visually distinct non-stacked X crossings, 0 collinear tricks!):
     * Top: [0(sky), 1(cobalt), 2(sun), 3(EMPTY), 4(coral)]
     * Bot: [5(EMPTY), 6(sun), 7(sky), 8(coral), 9(cobalt)]
     * - Natural vertical solution (3 moves): Sky 7->5 (pops), Sun 2->0 (pops), Cobalt 9->7 (Cobalt+Coral double pop!)
     * - Clever 2-move 3-star combo: Coral 8->3 (adjacent top pop!), Sun 6->4 (triple cascade!)
     */
    private _buildLv2Warmup(): void {
        const sim: SimRope[] = [
            {
                id: 1,
                kind: 'standard',
                color: 'sky',
                a: 0,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 1,
                b: 9,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 3,
                kind: 'standard',
                color: 'sun',
                a: 2,
                b: 6,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 4,
                kind: 'standard',
                color: 'coral',
                a: 4,
                b: 8,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 3 (⚡ Target Audio Jack Crystal-Clear Debut on studio_grid [3, 2, 3] = 8 sockets):
     * Top: [0(RED⚡ EMPTY!), 1(Mint), 2(BLUE⚡ occupied by Red)]
     * Mid: [3(Blue), 4(EMPTY gray buffer)]
     * Bot: [5(Red), 6(Blue), 7(Mint)]
     * - 2 clearly separated crossings (zero stacked dots!).
     * - Top-Left RED⚡ Audio Jack starts OPEN so player immediately recognizes what a Colored Target Jack is!
     * - Move 1: Drag Red (2 -> 0) into the glowing Red Jack -> Red & Mint pop in ×2 cascade!
     * - Blue now sits alone with 0 crossings in gray holes & visibly beacons to the newly vacated BLUE⚡ Jack (2)!
     * - Move 2: Drag Blue (3 -> 2) into the Blue Jack -> Blue powers on & pops -> instant Aha! mastery before Lv 4!
     */
    private _buildLv3TargetJackDebut(): void {
        this.sockets[0].targetColor = 'coral';
        this.sockets[2].targetColor = 'cobalt';
        const sim: SimRope[] = [
            // Coral wants RED⚡ Jack (0, currently OPEN!), sits in BLUE⚡ Jack (2) -> Bot-Left (5)
            {
                id: 1,
                kind: 'standard',
                color: 'coral',
                a: 2,
                b: 5,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            // Cobalt wants BLUE⚡ Jack (2, blocked by Coral!), sits in gray holes Mid-Left (3) -> Bot-Mid (6)
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 3,
                b: 6,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            // Mint neutral cord slices diagonally Top-Mid (1) -> Bot-Right (7) crossing Coral cleanly!
            {
                id: 3,
                kind: 'standard',
                color: 'mint',
                a: 1,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 4 (⚡ Classic Huarongdao Buffer Swap on studio_grid [3, 2, 3] = 8 sockets):
     * - Top-Left (0) = RED⚡ Jack occupied by Blue! Top-Right (2) = BLUE⚡ Jack occupied by Red!
     * - 2 cleanly separated crossings (zero stacked dots!).
     * - Exact 3-move solution: park Red in gray Mid-Right (4) -> plug Blue into Blue⚡ (2) [×2 cascade!] -> plug Red into Red⚡ (0)!
     */
    private _buildLv4HuarongdaoSwap(): void {
        this.sockets[0].targetColor = 'coral';
        this.sockets[2].targetColor = 'cobalt';
        const sim: SimRope[] = [
            // Coral occupies BLUE⚡ Jack (2) -> Bot-Mid (6)
            {
                id: 1,
                kind: 'standard',
                color: 'coral',
                a: 2,
                b: 6,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            // Cobalt occupies RED⚡ Jack (0) -> Bot-Right (7) (crosses both Mint & Coral cleanly!)
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 0,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            // Mint neutral cord slices Top-Mid (1) -> Bot-Left (5)
            {
                id: 3,
                kind: 'standard',
                color: 'mint',
                a: 1,
                b: 5,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 5 (🏆 Ch.1 Boss — 🎧 Y-Splitter 3-End Earphone Debut on double_ring 6 outer [0..5] + 3 inner [6..8]):
     * Coral Y-Earphone (Main + L + R) wraps around Cobalt (bolted at outer 3) and Sun (with target jack ⚡ at outer 0)!
     */
    private _buildLv5YEarphoneDebut(): void {
        this.sockets[0].targetColor = 'coral';
        const sim: SimRope[] = [
            // Coral Y-Earphone (wants Coral Jack ⚡ at 0, currently scrambled across 2, 5, 7!)
            {
                id: 1,
                kind: 'y_earphone',
                color: 'coral',
                a: 2,
                b: 5,
                c: 7,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            // Cobalt occupies Coral's jack (0) and bolts to outer 3!
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 0,
                b: 3,
                c: null,
                pinnedA: false,
                pinnedB: true,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            // Sun threads between outer 1 and inner 8, crossing both!
            {
                id: 3,
                kind: 'standard',
                color: 'sun',
                a: 1,
                b: 8,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 7 (T1·3 — 🔄 DJ Turntable Rotary Inner Dial Signature Debut on double_ring 7 outer [0..6] + 3 inner [7..9]):
     * - Coral (bolted at outer 0 <-> inner 9), Cobalt (bolted at outer 3 <-> inner 7), Sun (outer 1 <-> inner 8)
     *   form a dramatic pinwheel knot around the center DJ knob while Mint (outer 2 <-> outer 4) wants outer 1 (MINT⚡)!
     * - Tapping the center 🔄 DJ Rotary Knob ONCE clockwise whips all 3 inner plugs simultaneously (9->7, 7->8, 8->9),
     *   immediately snapping Coral free & setting up a super crisp 3-move showcase!
     */
    private _buildLv7RotaryDialDebut(): void {
        this.sockets[2].targetColor = 'mint';
        const sim: SimRope[] = [
            {
                id: 1,
                kind: 'standard',
                color: 'coral',
                a: 0,
                b: 9,
                c: null,
                pinnedA: true,
                pinnedB: true,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 3,
                b: 7,
                c: null,
                pinnedA: true,
                pinnedB: true,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 3,
                kind: 'standard',
                color: 'sun',
                a: 2,
                b: 8,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 4,
                kind: 'standard',
                color: 'mint',
                a: 1,
                b: 4,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 9 (🏆 T1·5 Climax Boss — Symmetrical Twin 3-End Y-Earphone Musical-Chairs on hex_frame 12 sockets):
     * - Colored Audio Jacks: 0 (Coral⚡), 4 (Cobalt⚡), 8 (Mint⚡) — forming a 3-way cyclic Huarongdao swap!
     * - Coral Y-Earphone (bolted 11) blocks Cobalt⚡ (4); Cobalt Y-Earphone (bolted 5) blocks Mint⚡ (8);
     *   Mint blocks Coral⚡ (0); neutral Sun slices across (2 <-> 9).
     * - Exact 5-move tactical climax, instant <1.5ms generation!
     */
    private _buildLv9TwinYBoss(): void {
        this.sockets[0].targetColor = 'coral';
        this.sockets[4].targetColor = 'cobalt';
        this.sockets[8].targetColor = 'mint';
        const sim: SimRope[] = [
            {
                id: 1,
                kind: 'y_earphone',
                color: 'coral',
                a: 4,
                b: 11,
                c: 1,
                pinnedA: false,
                pinnedB: true,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 2,
                kind: 'y_earphone',
                color: 'cobalt',
                a: 8,
                b: 5,
                c: 3,
                pinnedA: false,
                pinnedB: true,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 3,
                kind: 'standard',
                color: 'mint',
                a: 0,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: null,
            },
            {
                id: 4,
                kind: 'standard',
                color: 'sun',
                a: 2,
                b: 9,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 10 (🔌 Coiled Short Cable Inchworm Debut on studio_grid [4, 2, 4] = 10 sockets):
     * - Top-Left (0) = RED⚡ Jack (OPEN!), 622px away from bottom coiled Coral cord (maxStretch = 375px)!
     * - Coral (6 <-> 7) CANNOT leap directly to (0); player MUST clear Sun blocking Mid-Left (4), then inchworm 7->4->0!
     * - Exact 3-move Eureka puzzle!
     */
    private _buildLv8ShortCoilDebut(): void {
        this.sockets[0].targetColor = 'coral';
        const sim: SimRope[] = [
            // Coral Coiled Short Cable sitting at Bot-Left (6) <-> Bot-2 (7), longing for Top-Left RED⚡ Jack (0)!
            {
                id: 1,
                kind: 'standard',
                color: 'coral',
                a: 6,
                b: 7,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: this.config.shortMaxReach,
                ringGroupId: null,
            },
            // Cobalt normal cord: Top-2 (1) -> Bot-3 (8)
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 1,
                b: 8,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
            // Sun normal cord occupies the crucial Mid-Left stepping stone (4) -> Top-3 (2), crossing Cobalt!
            {
                id: 3,
                kind: 'standard',
                color: 'sun',
                a: 2,
                b: 4,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    /**
     * Lv 11 (💍 Coupled Brass Ring Twin-Burst Debut on double_ring 7 outer [0..6] + 3 inner [7..9]):
     * - Outer 1 = BLUE⚡ Jack & Outer 5 = RED⚡ Jack, both occupied by Sun (1 <-> 5)!
     * - Coral (0 <-> 4) & Cobalt (6 <-> 3) are clasped by Golden Brass Ring #1!
     * - Move 1: Sun (5 -> 2) clears Sun & opens both colored jacks.
     * - Move 2: Coral (0 -> 5) seats into RED⚡ (0 crossings, glows gold WAITING on partner Cobalt!).
     * - Move 3: Cobalt (6 -> 1) seats into BLUE⚡ -> CRACK!! Ring shatters & BOTH burst together in ×2!
     */
    private _buildLv11BrassRingDebut(): void {
        this.sockets[1].targetColor = 'cobalt';
        this.sockets[5].targetColor = 'coral';
        const sim: SimRope[] = [
            // Coral clasped in Brass Ring #1 (wants RED⚡ at 5)
            {
                id: 1,
                kind: 'standard',
                color: 'coral',
                a: 0,
                b: 4,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: 1,
            },
            // Cobalt clasped in Brass Ring #1 (wants BLUE⚡ at 1)
            {
                id: 2,
                kind: 'standard',
                color: 'cobalt',
                a: 6,
                b: 3,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: true,
                maxStretch: null,
                ringGroupId: 1,
            },
            // Sun blocks both colored jacks (1 <-> 5), crossing both ringed cords!
            {
                id: 3,
                kind: 'standard',
                color: 'sun',
                a: 1,
                b: 5,
                c: null,
                pinnedA: false,
                pinnedB: false,
                pinnedC: false,
                requiresTargetJack: false,
                maxStretch: null,
                ringGroupId: null,
            },
        ];
        this._materializeSimRopes(sim);
    }

    // ============================================================================
    // 5 Architectural Pegboard Socket Layouts
    // ============================================================================

    private _buildBoardSockets(shape: BoardShape, count: number): SocketSlot[] {
        const sockets: SocketSlot[] = [];
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;

        const pushSock = (x: number, y: number, group: number): void => {
            sockets.push({
                id: sockets.length,
                x: Math.round(x),
                y: Math.round(y),
                group,
                targetColor: null,
                occupantRopeId: null,
                occupantEnd: null,
            });
        };

        if (shape === 'dual_rail') {
            const half = Math.max(4, Math.floor(count / 2));
            const left = LAYOUT.boardX + 78;
            const right = LAYOUT.boardX + LAYOUT.boardW - 78;
            const topY = LAYOUT.boardY + 118;
            const botY = LAYOUT.boardY + LAYOUT.boardH - 118;
            const stepX = (right - left) / Math.max(1, half - 1);

            for (let i = 0; i < half; i++) pushSock(left + i * stepX, topY, 0);
            for (let i = 0; i < half; i++) pushSock(left + i * stepX, botY, 1);
            return sockets;
        }

        if (shape === 'studio_grid') {
            // Symmetric staggered interior patchbay matrices (zero vertical collinearity, >=160px spacing!)
            const rowsByCount: Record<number, number[][]> = {
                8: [
                    [150, 375, 600],
                    [258, 492],
                    [150, 375, 600],
                ],
                9: [
                    [152, 354, 556],
                    [194, 396, 598],
                    [152, 354, 556],
                ],
                10: [
                    [132, 294, 456, 618],
                    [246, 504],
                    [132, 294, 456, 618],
                ],
                11: [
                    [132, 294, 456, 618],
                    [213, 375, 537],
                    [132, 294, 456, 618],
                ],
                12: [
                    [150, 344, 538],
                    [212, 406, 600],
                    [150, 344, 538],
                    [212, 406, 600],
                ],
                13: [
                    [132, 294, 456, 618],
                    [213, 375, 537],
                    [258, 492],
                    [132, 294, 456, 618],
                ],
                14: [
                    [132, 294, 456, 618],
                    [184, 354, 524],
                    [226, 396, 566],
                    [132, 294, 456, 618],
                ],
            };
            const clamped = Math.max(8, Math.min(14, count));
            const rowXs = rowsByCount[clamped] ?? rowsByCount[12];
            const topY = LAYOUT.boardY + 122;
            const botY = rowXs.length === 3 ? LAYOUT.boardY + LAYOUT.boardH - 122 : LAYOUT.boardY + LAYOUT.boardH - 106;
            const stepY = (botY - topY) / Math.max(1, rowXs.length - 1);

            for (let r = 0; r < rowXs.length; r++) {
                const y = topY + r * stepY;
                for (let c = 0; c < rowXs[r].length; c++) {
                    pushSock(rowXs[r][c], y, r);
                }
            }
            return sockets;
        }

        if (shape === 'double_ring') {
            // Outer Hi-Fi turntable ring + rotated Inner patchbay ring (zero radial overlap!)
            const total = Math.max(9, Math.min(14, count));
            const innerCount = total <= 10 ? 3 : 4;
            const outerCount = total - innerCount;
            const outRx = 262;
            const outRy = 324;
            const inRx = 114;
            const inRy = 136;

            this.innerSocketStart = outerCount;
            this.innerSocketCount = innerCount;
            this._innerBaseAngles = [];

            for (let i = 0; i < outerCount; i++) {
                const ang = -Math.PI * 0.5 + (i / outerCount) * Math.PI * 2;
                pushSock(cx + Math.cos(ang) * outRx, cy + Math.sin(ang) * outRy, 0);
            }
            const phaseOffset = Math.PI / outerCount;
            for (let i = 0; i < innerCount; i++) {
                const ang = -Math.PI * 0.5 + phaseOffset + (i / innerCount) * Math.PI * 2;
                this._innerBaseAngles.push(ang);
                pushSock(cx + Math.cos(ang) * inRx, cy + Math.sin(ang) * inRy, 1);
            }
            return sockets;
        }

        if (shape === 'circle_ring') {
            const rx = 258;
            const ry = 318;
            for (let i = 0; i < count; i++) {
                const ang = -Math.PI * 0.5 + (i / count) * Math.PI * 2;
                pushSock(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, 0);
            }
            return sockets;
        }

        // 'hex_frame': clean 6-sided hexagonal pegboard perimeter
        const rx = 266;
        const ry = 328;
        const verts: Vec2[] = [];
        for (let v = 0; v < 6; v++) {
            const ang = -Math.PI * 0.5 + (v * Math.PI) / 3;
            verts.push({ x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry });
        }
        const total = Math.max(12, count);
        for (let i = 0; i < total; i++) {
            const p = (i / total) * 6;
            const edge = Math.floor(p) % 6;
            const frac = p - Math.floor(p);
            const v0 = verts[edge];
            const v1 = verts[(edge + 1) % 6];
            pushSock(v0.x + (v1.x - v0.x) * frac, v0.y + (v1.y - v0.y) * frac, edge);
        }
        return sockets;
    }
}
