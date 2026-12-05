/**
 * Pure TypeScript physics & puzzle engine for 1:1 Video Prototype Recreation #2:
 * 《彩虹引力画线》 (00:02–00:03 @RicardoDeZoete) — Draw-to-guide pastel rainbow planet-gravity puzzler!
 *
 * Upgraded Gameplay Suite:
 * - 3 Pastel Ink Brushes: 'normal' (Indigo bridge), 'bounce' (Pink trampoline), 'boost' (Mint directional conveyor)
 * - Bidirectional Pastel Wormhole Portals with momentum preservation & anti-pingpong cooldown
 * - Moving Oscillating Crystal Asteroid Hazards with deterministic sine patrol rails
 * - Ghost Previous-Run Trail & Pure Side-Effect-Free Launch Trajectory Preview
 * - 0.55s Joyful Victory Orbit Celebration around the Sunny Goal Planet
 * - 10 Handcrafted Levels + localStorage star persistence
 */

export const ORBIT_FIXED_DT = 1 / 60;
export const ORBIT_MAX_FRAME_DT = 0.05;
export const ORBIT_PHYSICS_SUBSTEPS = 4;
export const ORBIT_BALL_RADIUS = 22;
export const ORBIT_GRAVITY_Y = 420;
export const ORBIT_VICTORY_ORBIT_DURATION = 0.55;
export const ORBIT_PAR_INK_RATIO = 0.4;

export type InkKind = 'normal' | 'bounce' | 'boost';
export type DrawTool = 'draw' | 'erase';

export const INK_COLORS: Record<InkKind, string> = {
    normal: '#6366F1',
    bounce: '#EC4899',
    boost: '#14B8A6',
};

export const INK_COST_MULT: Record<InkKind, number> = {
    normal: 1.0,
    bounce: 1.15,
    boost: 1.15,
};

export interface Vec2 {
    x: number;
    y: number;
}

export interface PlatformBlock {
    x: number;       // center X
    y: number;       // center Y
    w: number;
    h: number;
    angle: number;   // radians
    color: string;
    sideColor: string;
    bouncy?: boolean;
}

export interface GravityPlanet {
    x: number;
    y: number;
    radius: number;
    gravityRadius: number;
    strength: number; // positive = attract, negative = repel
    isGoal: boolean;
    bodyColor: string;
    patchColorA: string;
    patchColorB: string;
}

export interface CrystalHazard {
    x: number;
    y: number;
    radius: number;
    ampX?: number;
    ampY?: number;
    speed?: number;
    phase?: number;
}

export interface WormholePair {
    id: string;
    a: Vec2;
    b: Vec2;
    radius: number;
    color: string;
    /** Optional exit launch angle (radians) when exiting portal B (from A -> B) */
    exitAngleB?: number;
    /** Optional exit launch angle (radians) when exiting portal A (from B -> A) */
    exitAngleA?: number;
}

export interface WindZone {
    x: number;
    y: number;
    w: number;
    h: number;
    fx: number;
    fy: number;
    color: string;
}

export interface SwitchGate {
    id: string;
    switchPos: Vec2;
    switchRadius: number;
    gateA: Vec2;
    gateB: Vec2;
    color: string;
}

export interface CollectStar {
    x: number;
    y: number;
    collected: boolean;
}

export interface InkStroke {
    points: Vec2[];
    kind: InkKind;
    color: string;
    length: number;
    cost: number;
    /** Live spring boing energy (0..1) triggered when Buddy bounces off this stroke! */
    bounceFlash?: number;
}

export interface OrbitLevelSpec {
    id: number;
    name: string;
    hint: string;
    ballStart: Vec2;
    inkBudget: number;
    platforms: readonly PlatformBlock[];
    planets: readonly GravityPlanet[];
    crystals: readonly CrystalHazard[];
    portals?: readonly WormholePair[];
    winds?: readonly WindZone[];
    gates?: readonly SwitchGate[];
    stars: readonly Vec2[];
}

export const ORBIT_LEVELS: readonly OrbitLevelSpec[] = [
    {
        id: 1,
        name: '第 1 关 · 彩虹启航',
        hint: '点右下角 Play 直接顺坡滑进暖黄小星球，也可画线试手感！',
        ballStart: { x: 520, y: 292 },
        inkBudget: 900,
        platforms: [
            { x: 465, y: 365, w: 360, h: 66, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 875, y: 375, radius: 64, gravityRadius: 235, strength: 13500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [],
        stars: [{ x: 645, y: 356 }, { x: 735, y: 374 }, { x: 790, y: 340 }],
    },
    {
        id: 2,
        name: '第 2 关 · 云端造桥',
        hint: '选 [1] 彩虹桥在断崖间画一道顺滑弧线，把小蓝送进太阳星！',
        ballStart: { x: 290, y: 270 },
        inkBudget: 950,
        platforms: [
            { x: 275, y: 340, w: 250, h: 58, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 960, y: 410, radius: 62, gravityRadius: 245, strength: 15000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [{ x: 630, y: 540, radius: 34 }],
        stars: [{ x: 495, y: 375 }, { x: 645, y: 405 }, { x: 805, y: 415 }],
    },
    {
        id: 3,
        name: '第 3 关 · 薄荷加速道',
        hint: '选 [3] 薄荷加速道从左往右画上坡滑道，箭头方向会喷射加速冲上太阳星！',
        ballStart: { x: 215, y: 435 },
        inkBudget: 1050,
        platforms: [
            { x: 220, y: 495, w: 220, h: 50, angle: 0.08, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 995, y: 240, radius: 60, gravityRadius: 240, strength: 15000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [{ x: 660, y: 535, radius: 36 }],
        stars: [{ x: 465, y: 445 }, { x: 680, y: 370 }, { x: 855, y: 295 }],
    },
    {
        id: 4,
        name: '第 4 关 · 粉红弹力垫',
        hint: '选 [2] 弹力粉在水晶墙前画一小段蹦床线，高高弹跃障碍墙！',
        ballStart: { x: 210, y: 245 },
        inkBudget: 950,
        platforms: [
            { x: 210, y: 306, w: 210, h: 48, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1005, y: 325, radius: 60, gravityRadius: 240, strength: 15500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 685, y: 470, radius: 36 },
            { x: 685, y: 388, radius: 34 },
        ],
        stars: [{ x: 460, y: 420 }, { x: 685, y: 250 }, { x: 860, y: 295 }],
    },
    {
        id: 5,
        name: '第 5 关 · 引力弹弓',
        hint: '借助上方浅蓝引力星球的弯道吸力，把小蓝甩向右侧太阳星！',
        ballStart: { x: 240, y: 410 },
        inkBudget: 1050,
        platforms: [
            { x: 260, y: 472, w: 230, h: 52, angle: 0.18, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 640, y: 255, radius: 48, gravityRadius: 240, strength: 12000000, isGoal: false, bodyColor: '#A5F3FC', patchColorA: '#C4B5FD', patchColorB: '#FFFFFF' },
            { x: 1015, y: 345, radius: 60, gravityRadius: 235, strength: 14500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [{ x: 645, y: 525, radius: 38 }],
        stars: [{ x: 470, y: 430 }, { x: 650, y: 375 }, { x: 845, y: 345 }],
    },
    {
        id: 6,
        name: '第 6 关 · 粉云蹦床',
        hint: '粉色厚云弹性极高！画个短引流坡落上云朵，直接跃过晶石墙！',
        ballStart: { x: 215, y: 235 },
        inkBudget: 950,
        platforms: [
            { x: 215, y: 296, w: 210, h: 48, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 525, y: 535, w: 210, h: 44, angle: -0.06, color: '#F9A8D4', sideColor: '#EC4899', bouncy: true },
        ],
        planets: [
            { x: 1020, y: 315, radius: 60, gravityRadius: 240, strength: 15500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 745, y: 465, radius: 36 },
            { x: 745, y: 382, radius: 34 },
        ],
        winds: [
            { x: 645, y: 175, w: 195, h: 175, fx: 260, fy: -320, color: '#38BDF8' },
        ],
        stars: [{ x: 495, y: 435 }, { x: 745, y: 270 }, { x: 895, y: 295 }],
    },
    {
        id: 7,
        name: '第 7 关 · 晶开关与排斥星',
        hint: '触碰下方菱形晶石开关解锁星门屏障，借粉星排斥弧线直抵太阳星！',
        ballStart: { x: 225, y: 220 },
        inkBudget: 1100,
        platforms: [
            { x: 240, y: 282, w: 220, h: 48, angle: 0.2, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 640, y: 390, radius: 52, gravityRadius: 210, strength: -11500000, isGoal: false, bodyColor: '#FBCFE8', patchColorA: '#F472B6', patchColorB: '#FFFFFF' },
            { x: 1030, y: 430, radius: 58, gravityRadius: 230, strength: 15500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [{ x: 640, y: 185, radius: 34 }],
        gates: [
            {
                id: 'g7',
                switchPos: { x: 755, y: 505 },
                switchRadius: 26,
                gateA: { x: 878, y: 285 },
                gateB: { x: 878, y: 560 },
                color: '#F59E0B',
            },
        ],
        stars: [{ x: 465, y: 325 }, { x: 645, y: 525 }, { x: 860, y: 455 }],
    },
    {
        id: 8,
        name: '第 8 关 · 虫洞星门',
        hint: '紫水晶墙挡住了去路！把小蓝引导进左侧梦幻虫洞，直接穿墙飞抵太阳星！',
        ballStart: { x: 205, y: 235 },
        inkBudget: 950,
        platforms: [
            { x: 205, y: 296, w: 200, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1045, y: 365, radius: 60, gravityRadius: 245, strength: 15500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 640, y: 200, radius: 38 },
            { x: 640, y: 320, radius: 38 },
            { x: 640, y: 440, radius: 38 },
            { x: 640, y: 555, radius: 38 },
        ],
        portals: [
            {
                id: 'p1',
                a: { x: 475, y: 430 },
                b: { x: 805, y: 245 },
                radius: 34,
                color: '#A855F7',
                exitAngleB: 0.28,
            },
        ],
        stars: [{ x: 375, y: 355 }, { x: 880, y: 285 }, { x: 960, y: 330 }],
    },
    {
        id: 9,
        name: '第 9 关 · 巡逻晶阵',
        hint: '注意虚线轨道上的移动水晶！用弹力粉或薄荷加速道抢拍穿过空档！',
        ballStart: { x: 205, y: 255 },
        inkBudget: 1150,
        platforms: [
            { x: 205, y: 316, w: 200, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 610, y: 240, radius: 44, gravityRadius: 200, strength: 10500000, isGoal: false, bodyColor: '#93C5FD', patchColorA: '#E0E7FF', patchColorB: '#67E8F9' },
            { x: 1045, y: 375, radius: 58, gravityRadius: 240, strength: 16000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 525, y: 440, radius: 32, ampY: 88, speed: 2.1, phase: 0 },
            { x: 815, y: 350, radius: 32, ampY: 96, speed: 2.3, phase: Math.PI },
        ],
        stars: [{ x: 420, y: 355 }, { x: 660, y: 365 }, { x: 915, y: 375 }],
    },
    {
        id: 10,
        name: '第 10 关 · 银河大满贯',
        hint: '终极彩虹星轨！善用 3 种画笔 + 虫洞星门 + 引力弹弓，收齐 3 颗星！',
        ballStart: { x: 195, y: 455 },
        inkBudget: 1350,
        platforms: [
            { x: 195, y: 515, w: 195, h: 46, angle: 0.08, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 545, y: 320, radius: 44, gravityRadius: 205, strength: 11500000, isGoal: false, bodyColor: '#A5F3FC', patchColorA: '#C4B5FD', patchColorB: '#FFFFFF' },
            { x: 855, y: 470, radius: 44, gravityRadius: 195, strength: -9500000, isGoal: false, bodyColor: '#FBCFE8', patchColorA: '#F472B6', patchColorB: '#FFFFFF' },
            { x: 1065, y: 240, radius: 58, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 695, y: 265, radius: 32, ampY: 72, speed: 2.0, phase: 0.7 },
        ],
        portals: [
            {
                id: 'p_finale',
                a: { x: 525, y: 515 },
                b: { x: 830, y: 225 },
                radius: 34,
                color: '#14B8A6',
                exitAngleB: 0.05,
            },
        ],
        winds: [
            { x: 315, y: 390, w: 155, h: 175, fx: 210, fy: -120, color: '#38BDF8' },
        ],
        stars: [{ x: 390, y: 495 }, { x: 755, y: 215 }, { x: 945, y: 235 }],
    },
];

export interface BallState {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vx: number;
    vy: number;
    rot: number;
    alive: boolean;
    captured: boolean;
    orbitAngle: number;
    orbitRadius: number;
    portalCooldown: number;
    trail: Vec2[];
}

export interface StepPhysicsResult {
    bounced: boolean;
    bounceStrong: boolean;
    boosted: boolean;
    inWind: boolean;
    switchTriggered: boolean;
    switchPos?: Vec2;
    warped: boolean;
    warpFrom?: Vec2;
    warpTo?: Vec2;
    warpColor?: string;
    starPicked: boolean;
    won: boolean;
    crashed: boolean;
}

export interface PreviewData {
    points: Vec2[];
    bouncePoints: Vec2[];
    starHits: number[];
    willWin: boolean;
    willCrash: boolean;
    crashPos?: Vec2;
}

export function getCrystalPos(cr: CrystalHazard, time: number): Vec2 {
    const phase = (cr.phase ?? 0) + time * (cr.speed ?? 0);
    return {
        x: cr.x + (cr.ampX ? Math.sin(phase) * cr.ampX : 0),
        y: cr.y + (cr.ampY ? Math.sin(phase) * cr.ampY : 0),
    };
}

export function pointToSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): {
    dist: number;
    cx: number;
    cy: number;
} {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0.0001) {
        t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    }
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

const STORAGE_KEY = 'sb_rainbow_orbit_v2';

export type OrbitPlayMode = 'campaign' | 'endless' | 'daily';

export class RainbowOrbitModel {
    public levelIndex = 0;
    public playMode: OrbitPlayMode = 'campaign';
    public endlessStage = 1;
    public bestEndlessStage = 0;
    public dailyDateKey = '';
    public dailyCompletedDates: string[] = [];
    public customSpec: OrbitLevelSpec | null = null;
    public solutionHint: InkStroke | null = null;
    public hintRevealed = false;
    public tool: DrawTool = 'draw';
    public inkKind: InkKind = 'normal';
    public simulating = false;
    public simTime = 0;
    public strokes: InkStroke[] = [];
    public stars: CollectStar[] = [];
    public gateUnlocked: boolean[] = [];
    public ball: BallState = this._makeBall(520, 292);
    public ghostTrail: Vec2[] = [];
    public lastCrashPos: Vec2 | null = null;
    public bestStars: number[] = ORBIT_LEVELS.map(() => 0);
    public bestParMastery: boolean[] = ORBIT_LEVELS.map(() => false);
    public levelWon = false;
    public levelFailed = false;
    public victoryTimer = 0;

    constructor() {
        this._loadProgress();
    }

    public get spec(): OrbitLevelSpec {
        if (this.customSpec) return this.customSpec;
        return ORBIT_LEVELS[Math.max(0, Math.min(ORBIT_LEVELS.length - 1, this.levelIndex))];
    }

    public isDailyCompleted(dateKey: string): boolean {
        return this.dailyCompletedDates.includes(dateKey);
    }

    public getTotalBestStars(): number {
        let sum = 0;
        for (const s of this.bestStars) sum += s;
        return sum;
    }

    private _makeBall(x: number, y: number): BallState {
        return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: 0,
            vy: 0,
            rot: 0,
            alive: true,
            captured: false,
            orbitAngle: 0,
            orbitRadius: 86,
            portalCooldown: 0,
            trail: [],
        };
    }

    private _loadProgress(): void {
        try {
            if (typeof localStorage === 'undefined') return;
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw) as {
                bestStars?: unknown;
                bestParMastery?: unknown;
                bestEndlessStage?: unknown;
                dailyCompletedDates?: unknown;
            };
            if (Array.isArray(parsed.bestStars)) {
                for (let i = 0; i < Math.min(parsed.bestStars.length, this.bestStars.length); i++) {
                    const v = parsed.bestStars[i];
                    if (typeof v === 'number' && v >= 0 && v <= 3) this.bestStars[i] = v;
                }
            }
            if (Array.isArray(parsed.bestParMastery)) {
                for (let i = 0; i < Math.min(parsed.bestParMastery.length, this.bestParMastery.length); i++) {
                    if (typeof parsed.bestParMastery[i] === 'boolean') this.bestParMastery[i] = parsed.bestParMastery[i];
                }
            }
            if (typeof parsed.bestEndlessStage === 'number' && parsed.bestEndlessStage >= 0) {
                this.bestEndlessStage = Math.floor(parsed.bestEndlessStage);
            }
            if (Array.isArray(parsed.dailyCompletedDates)) {
                this.dailyCompletedDates = parsed.dailyCompletedDates.filter((x): x is string => typeof x === 'string').slice(-30);
            }
        } catch {
            // ignore storage failures
        }
    }

    private _saveProgress(): void {
        try {
            if (typeof localStorage === 'undefined') return;
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    bestStars: this.bestStars,
                    bestParMastery: this.bestParMastery,
                    bestEndlessStage: this.bestEndlessStage,
                    dailyCompletedDates: this.dailyCompletedDates,
                })
            );
        } catch {
            // ignore storage failures
        }
    }

    public loadLevel(idx: number, keepStrokes = false): void {
        this.playMode = 'campaign';
        this.customSpec = null;
        this.solutionHint = null;
        this.hintRevealed = false;
        this.levelIndex = Math.max(0, Math.min(ORBIT_LEVELS.length - 1, idx));
        const sp = this.spec;
        if (!keepStrokes) {
            this.strokes = [];
            this.ghostTrail = [];
            this.lastCrashPos = null;
        }
        this.resetBall(false);
        this.stars = sp.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
    }

    public loadCustomSpec(
        spec: OrbitLevelSpec,
        solution: InkStroke | null,
        mode: 'endless' | 'daily',
        stageNumber = 1,
        dateKey = ''
    ): void {
        this.playMode = mode;
        this.customSpec = spec;
        this.solutionHint = solution;
        this.hintRevealed = false;
        if (mode === 'endless') this.endlessStage = stageNumber;
        if (mode === 'daily') this.dailyDateKey = dateKey;
        this.strokes = [];
        this.ghostTrail = [];
        this.lastCrashPos = null;
        this.resetBall(false);
        this.stars = spec.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
    }

    public toggleHint(): boolean {
        if (!this.solutionHint) return false;
        this.hintRevealed = !this.hintRevealed;
        return this.hintRevealed;
    }

    public resetBall(saveGhost = true): void {
        if (saveGhost && this.ball.trail.length >= 4) {
            this.ghostTrail = this.ball.trail.map((p) => ({ x: p.x, y: p.y }));
        }
        const sp = this.spec;
        this.simulating = false;
        this.simTime = 0;
        this.levelWon = false;
        this.levelFailed = false;
        this.victoryTimer = 0;
        this.ball = this._makeBall(sp.ballStart.x, sp.ballStart.y);
        this.stars = sp.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
        this.gateUnlocked = (sp.gates ?? []).map(() => false);
    }

    public isParInkEarned(): boolean {
        return this.getRemainingInk() / Math.max(1, this.spec.inkBudget) >= ORBIT_PAR_INK_RATIO;
    }

    /** Gentle 2-pass Laplacian smoothing so hand-drawn bridges become silky curves! */
    public smoothStroke(stroke: InkStroke): void {
        const pts = stroke.points;
        if (pts.length < 4) return;
        for (let pass = 0; pass < 2; pass++) {
            const next: Vec2[] = [{ x: pts[0].x, y: pts[0].y }];
            for (let i = 1; i < pts.length - 1; i++) {
                next.push({
                    x: pts[i - 1].x * 0.22 + pts[i].x * 0.56 + pts[i + 1].x * 0.22,
                    y: pts[i - 1].y * 0.22 + pts[i].y * 0.56 + pts[i + 1].y * 0.22,
                });
            }
            next.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
            stroke.points = next;
        }
    }

    public getUsedInk(): number {
        let sum = 0;
        for (const s of this.strokes) sum += s.cost;
        return sum;
    }

    public getRemainingInk(): number {
        return Math.max(0, this.spec.inkBudget - this.getUsedInk());
    }

    public setBrush(kind: InkKind): void {
        this.inkKind = kind;
        this.tool = 'draw';
    }

    public startStroke(x: number, y: number, kindOverride?: InkKind): InkStroke | null {
        if (this.simulating || this.getRemainingInk() < 12) return null;
        const kind = kindOverride ?? this.inkKind;
        const stroke: InkStroke = {
            points: [{ x, y }],
            kind,
            color: INK_COLORS[kind],
            length: 0,
            cost: 0,
        };
        this.strokes.push(stroke);
        return stroke;
    }

    public extendStroke(stroke: InkStroke, x: number, y: number): boolean {
        const last = stroke.points[stroke.points.length - 1];
        const segLen = Math.hypot(x - last.x, y - last.y);
        if (segLen < 10) return false;
        const segCost = segLen * INK_COST_MULT[stroke.kind];
        if (this.getUsedInk() + segCost > this.spec.inkBudget) return false;
        stroke.points.push({ x, y });
        stroke.length += segLen;
        stroke.cost += segCost;
        return true;
    }

    public eraseNear(x: number, y: number, radius = 28): boolean {
        if (this.simulating) return false;
        for (let i = this.strokes.length - 1; i >= 0; i--) {
            const pts = this.strokes[i].points;
            for (let j = 0; j < pts.length - 1; j++) {
                const d = pointToSegmentDistance(x, y, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y).dist;
                if (d <= radius) {
                    this.strokes.splice(i, 1);
                    return true;
                }
            }
        }
        return false;
    }

    public undoStroke(): boolean {
        if (this.simulating || this.strokes.length === 0) return false;
        this.strokes.pop();
        return true;
    }

    public togglePlay(): boolean {
        if (this.simulating) {
            this.resetBall(true);
            return false;
        }
        this.resetBall(false);
        this.simulating = true;
        // Gentle initial nudge so tilted ramp rolls immediately & smoothly!
        this.ball.vx = 32;
        return true;
    }

    public getCollectedStarCount(): number {
        let c = 0;
        for (const s of this.stars) if (s.collected) c++;
        return c;
    }

    /**
     * Pure non-mutating shadow simulation of the first ~1.2s of flight from ballStart!
     * Returns points, bounce impact diamonds, star-hit indices & win/crash outcome preview!
     */
    public computePreviewData(maxSteps = 180): PreviewData {
        const shadow = new RainbowOrbitModel();
        shadow.levelIndex = this.levelIndex;
        shadow.customSpec = this.customSpec;
        shadow.playMode = this.playMode;
        // Shallow clone stroke wrappers so bounceFlash doesn't mutate live strokes during preview
        shadow.strokes = this.strokes.map((s) => ({ ...s }));
        shadow.resetBall(false);
        shadow.simulating = true;
        shadow.ball.vx = 32;

        const points: Vec2[] = [{ x: shadow.ball.x, y: shadow.ball.y }];
        const bouncePoints: Vec2[] = [];
        let willWin = false;
        let willCrash = false;
        let crashPos: Vec2 | undefined;

        for (let i = 0; i < maxSteps; i++) {
            const ev = shadow.stepPhysics(ORBIT_FIXED_DT);
            points.push({ x: shadow.ball.x, y: shadow.ball.y });
            if ((ev.bounced || ev.bounceStrong) && bouncePoints.length < 4) {
                const last = bouncePoints[bouncePoints.length - 1];
                if (!last || Math.hypot(last.x - shadow.ball.x, last.y - shadow.ball.y) > 28) {
                    bouncePoints.push({ x: shadow.ball.x, y: shadow.ball.y });
                }
            }
            if (ev.won) {
                willWin = true;
                break;
            }
            if (ev.crashed) {
                willCrash = true;
                crashPos = { x: shadow.ball.x, y: shadow.ball.y };
                break;
            }
        }
        const starHits: number[] = [];
        for (let i = 0; i < shadow.stars.length; i++) {
            if (shadow.stars[i].collected) starHits.push(i);
        }
        return { points, bouncePoints, starHits, willWin, willCrash, crashPos };
    }

    public computePreviewTrail(maxSteps = 44): Vec2[] {
        return this.computePreviewData(maxSteps).points;
    }

    /** Advances celebratory orbit around the Sunny Goal Planet right after capture! */
    public stepVictoryOrbit(dt: number): void {
        if (!this.levelWon) return;
        const b = this.ball;
        b.prevX = b.x;
        b.prevY = b.y;
        this.victoryTimer = Math.max(0, this.victoryTimer - dt);
        const goal = this.spec.planets.find((p) => p.isGoal);
        if (!goal) return;
        b.orbitAngle += dt * 7.2;
        b.orbitRadius = Math.max(goal.radius + ORBIT_BALL_RADIUS * 0.7, b.orbitRadius - dt * 18);
        b.x = goal.x + Math.cos(b.orbitAngle) * b.orbitRadius;
        b.y = goal.y + Math.sin(b.orbitAngle) * b.orbitRadius;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 32) b.trail.shift();
    }

    /** Sub-stepped continuous rigid-segment + Newtonian multi-planet gravity + portal simulation! */
    public stepPhysics(dt: number): StepPhysicsResult {
        const b = this.ball;
        b.prevX = b.x;
        b.prevY = b.y;
        const empty: StepPhysicsResult = {
            bounced: false,
            bounceStrong: false,
            boosted: false,
            inWind: false,
            switchTriggered: false,
            warped: false,
            starPicked: false,
            won: false,
            crashed: false,
        };
        if (!this.simulating || this.levelWon || this.levelFailed) {
            return empty;
        }

        let bounced = false;
        let bounceStrong = false;
        let boosted = false;
        let inWind = false;
        let switchTriggered = false;
        let switchPos: Vec2 | undefined;
        let warped = false;
        let warpFrom: Vec2 | undefined;
        let warpTo: Vec2 | undefined;
        let warpColor: string | undefined;
        let starPicked = false;
        const subDt = dt / ORBIT_PHYSICS_SUBSTEPS;
        const sp = this.spec;

        for (const st of this.strokes) {
            if (st.bounceFlash && st.bounceFlash > 0) {
                st.bounceFlash = Math.max(0, st.bounceFlash - dt * 3.8);
            }
        }

        for (let step = 0; step < ORBIT_PHYSICS_SUBSTEPS; step++) {
            this.simTime += subDt;
            if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - subDt);

            // 1. Ambient gentle sky gravity + Cosmic Wind Gusts + Newtonian planet gravity wells!
            let ax = 0;
            let ay = ORBIT_GRAVITY_Y;

            if (sp.winds) {
                for (const wz of sp.winds) {
                    if (b.x >= wz.x && b.x <= wz.x + wz.w && b.y >= wz.y && b.y <= wz.y + wz.h) {
                        ax += wz.fx;
                        ay += wz.fy;
                        inWind = true;
                    }
                }
            }

            for (const pl of sp.planets) {
                const dx = pl.x - b.x;
                const dy = pl.y - b.y;
                const dist = Math.hypot(dx, dy) || 1;
                if (dist < pl.gravityRadius) {
                    const clampedD = Math.max(pl.radius + 18, dist);
                    const force = pl.strength / (clampedD * clampedD);
                    ax += (dx / dist) * force;
                    ay += (dy / dist) * force;
                }
                // Check Planet Surface Contact!
                if (dist <= pl.radius + ORBIT_BALL_RADIUS) {
                    if (pl.isGoal) {
                        this.levelWon = true;
                        this.victoryTimer = ORBIT_VICTORY_ORBIT_DURATION;
                        b.captured = true;
                        b.orbitAngle = Math.atan2(b.y - pl.y, b.x - pl.x);
                        b.orbitRadius = pl.radius + ORBIT_BALL_RADIUS + 4;
                        const starsNow = Math.max(1, this.getCollectedStarCount());
                        let dirty = false;
                        if (this.playMode === 'campaign') {
                            if (starsNow > this.bestStars[this.levelIndex]) {
                                this.bestStars[this.levelIndex] = starsNow;
                                dirty = true;
                            }
                            if (this.isParInkEarned() && !this.bestParMastery[this.levelIndex]) {
                                this.bestParMastery[this.levelIndex] = true;
                                dirty = true;
                            }
                        } else if (this.playMode === 'endless') {
                            if (this.endlessStage > this.bestEndlessStage) {
                                this.bestEndlessStage = this.endlessStage;
                                dirty = true;
                            }
                        } else if (this.playMode === 'daily' && this.dailyDateKey) {
                            if (!this.dailyCompletedDates.includes(this.dailyDateKey)) {
                                this.dailyCompletedDates.push(this.dailyDateKey);
                                dirty = true;
                            }
                        }
                        if (dirty) this._saveProgress();
                        return {
                            bounced,
                            bounceStrong,
                            boosted,
                            inWind,
                            switchTriggered,
                            switchPos,
                            warped,
                            warpFrom,
                            warpTo,
                            warpColor,
                            starPicked,
                            won: true,
                            crashed: false,
                        };
                    }
                    // Elastic deflection off non-goal planets
                    const nx = -dx / dist;
                    const ny = -dy / dist;
                    b.x = pl.x + nx * (pl.radius + ORBIT_BALL_RADIUS + 1);
                    b.y = pl.y + ny * (pl.radius + ORBIT_BALL_RADIUS + 1);
                    const vn = b.vx * nx + b.vy * ny;
                    if (vn < 0) {
                        const rest = pl.strength < 0 ? 1.18 : 0.72;
                        b.vx -= (1 + rest) * vn * nx;
                        b.vy -= (1 + rest) * vn * ny;
                        bounced = true;
                        if (pl.strength < 0) bounceStrong = true;
                    }
                }
            }

            b.vx += ax * subDt;
            b.vy += ay * subDt;
            // Terminal speed cap
            const spd = Math.hypot(b.vx, b.vy);
            if (spd > 980) {
                b.vx = (b.vx / spd) * 980;
                b.vy = (b.vy / spd) * 980;
            }
            b.x += b.vx * subDt;
            b.y += b.vy * subDt;
            b.rot += (b.vx / ORBIT_BALL_RADIUS) * subDt;

            // 2. Collide with tilted static PlatformBlocks (transformed into local OBB space!)
            for (const plat of sp.platforms) {
                const hitPlat = this._resolveOBBCollision(plat);
                if (hitPlat) {
                    bounced = true;
                    if (plat.bouncy) bounceStrong = true;
                }
            }

            // 2b. Orbital Switch Orbs & Prismatic Barrier Gates!
            if (sp.gates) {
                for (let gi = 0; gi < sp.gates.length; gi++) {
                    const gt = sp.gates[gi];
                    if (!this.gateUnlocked[gi]) {
                        if (Math.hypot(b.x - gt.switchPos.x, b.y - gt.switchPos.y) <= gt.switchRadius + ORBIT_BALL_RADIUS) {
                            this.gateUnlocked[gi] = true;
                            switchTriggered = true;
                            switchPos = { x: gt.switchPos.x, y: gt.switchPos.y };
                        } else {
                            // Solid elastic prismatic gate segment while locked!
                            const hitG = pointToSegmentDistance(b.x, b.y, gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y);
                            const minR = ORBIT_BALL_RADIUS + 8;
                            if (hitG.dist < minR && hitG.dist > 0.0001) {
                                const nx = (b.x - hitG.cx) / hitG.dist;
                                const ny = (b.y - hitG.cy) / hitG.dist;
                                b.x = hitG.cx + nx * minR;
                                b.y = hitG.cy + ny * minR;
                                const vn = b.vx * nx + b.vy * ny;
                                if (vn < 0) {
                                    b.vx -= 1.82 * vn * nx;
                                    b.vy -= 1.82 * vn * ny;
                                    bounced = true;
                                }
                            }
                        }
                    }
                }
            }

            // 3. Collide with every player-drawn InkStroke polyline segment (normal / bounce / boost!)
            for (const st of this.strokes) {
                const pts = st.points;
                for (let i = 0; i < pts.length - 1; i++) {
                    const x1 = pts[i].x;
                    const y1 = pts[i].y;
                    const x2 = pts[i + 1].x;
                    const y2 = pts[i + 1].y;
                    const hit = pointToSegmentDistance(b.x, b.y, x1, y1, x2, y2);
                    const minR = ORBIT_BALL_RADIUS + 6;
                    if (hit.dist < minR && hit.dist > 0.0001) {
                        const nx = (b.x - hit.cx) / hit.dist;
                        const ny = (b.y - hit.cy) / hit.dist;
                        b.x = hit.cx + nx * minR;
                        b.y = hit.cy + ny * minR;
                        const vn = b.vx * nx + b.vy * ny;
                        if (vn < 0) {
                            if (st.kind === 'bounce') {
                                const restitution = 1.38;
                                b.vx -= (1 + restitution) * vn * nx;
                                b.vy -= (1 + restitution) * vn * ny;
                                // Guarantee joyous trampoline spring launch even from slow roll!
                                const outN = b.vx * nx + b.vy * ny;
                                if (outN < 460) {
                                    b.vx += nx * (460 - outN);
                                    b.vy += ny * (460 - outN);
                                }
                                st.bounceFlash = 1.0;
                                bounced = true;
                                bounceStrong = true;
                            } else if (st.kind === 'boost') {
                                const restitution = 0.16;
                                b.vx -= (1 + restitution) * vn * nx;
                                b.vy -= (1 + restitution) * vn * ny;
                                const segLen = Math.hypot(x2 - x1, y2 - y1) || 1;
                                const tx = (x2 - x1) / segLen;
                                const ty = (y2 - y1) / segLen;
                                const vt = b.vx * tx + b.vy * ty;
                                const targetVt = Math.max(540, vt + 150);
                                b.vx += tx * (targetVt - vt) * 0.45;
                                b.vy += ty * (targetVt - vt) * 0.45;
                                st.bounceFlash = 0.65;
                                boosted = true;
                            } else {
                                const restitution = 0.28;
                                b.vx -= (1 + restitution) * vn * nx;
                                b.vy -= (1 + restitution) * vn * ny;
                                b.vx *= 0.996;
                                b.vy *= 0.996;
                                if (Math.abs(vn) > 120) {
                                    st.bounceFlash = 0.45;
                                    bounced = true;
                                }
                            }
                        } else if (st.kind === 'boost') {
                            // Continuous tangential propulsion while gliding on Mint Boost ink!
                            const segLen = Math.hypot(x2 - x1, y2 - y1) || 1;
                            const tx = (x2 - x1) / segLen;
                            const ty = (y2 - y1) / segLen;
                            b.vx += tx * 1100 * subDt;
                            b.vy += ty * 1100 * subDt;
                            boosted = true;
                        }
                    }
                }
            }

            // 4. Bidirectional Pastel Wormhole Portals!
            if (sp.portals && b.portalCooldown <= 0) {
                for (const p of sp.portals) {
                    const hitA = Math.hypot(b.x - p.a.x, b.y - p.a.y) < p.radius + ORBIT_BALL_RADIUS * 0.55;
                    const hitB = !hitA && Math.hypot(b.x - p.b.x, b.y - p.b.y) < p.radius + ORBIT_BALL_RADIUS * 0.55;
                    if (hitA || hitB) {
                        const from = hitA ? p.a : p.b;
                        const dest = hitA ? p.b : p.a;
                        const exitAngle = hitA ? p.exitAngleB : p.exitAngleA;
                        const spdNow = Math.max(380, Math.hypot(b.vx, b.vy));
                        let dirX = b.vx / (Math.hypot(b.vx, b.vy) || 1);
                        let dirY = b.vy / (Math.hypot(b.vx, b.vy) || 1);
                        if (exitAngle !== undefined) {
                            dirX = Math.cos(exitAngle);
                            dirY = Math.sin(exitAngle);
                        }
                        b.x = dest.x + dirX * (p.radius + ORBIT_BALL_RADIUS * 0.65);
                        b.y = dest.y + dirY * (p.radius + ORBIT_BALL_RADIUS * 0.65);
                        b.prevX = b.x;
                        b.prevY = b.y;
                        b.vx = dirX * spdNow;
                        b.vy = dirY * spdNow;
                        b.portalCooldown = 0.42;
                        warped = true;
                        warpFrom = { x: from.x, y: from.y };
                        warpTo = { x: dest.x, y: dest.y };
                        warpColor = p.color;
                        break;
                    }
                }
            }

            // 5. Collectible Floating Stars
            for (const st of this.stars) {
                if (!st.collected && Math.hypot(b.x - st.x, b.y - st.y) < ORBIT_BALL_RADIUS + 26) {
                    st.collected = true;
                    starPicked = true;
                }
            }

            // 6. Static & Moving Oscillating Crystal Asteroid Hazards & Out-of-Bounds
            for (const cr of sp.crystals) {
                const cp = getCrystalPos(cr, this.simTime);
                if (Math.hypot(b.x - cp.x, b.y - cp.y) < cr.radius * 0.78 + ORBIT_BALL_RADIUS * 0.8) {
                    this.levelFailed = true;
                    b.alive = false;
                    this.lastCrashPos = { x: b.x, y: b.y };
                    if (b.trail.length >= 4) {
                        this.ghostTrail = b.trail.map((p) => ({ x: p.x, y: p.y }));
                    }
                    return {
                        bounced,
                        bounceStrong,
                        boosted,
                        inWind,
                        switchTriggered,
                        switchPos,
                        warped,
                        warpFrom,
                        warpTo,
                        warpColor,
                        starPicked,
                        won: false,
                        crashed: true,
                    };
                }
            }
            if (b.x < -80 || b.x > 1360 || b.y > 820 || b.y < -200) {
                this.levelFailed = true;
                b.alive = false;
                this.lastCrashPos = { x: Math.max(24, Math.min(1256, b.x)), y: Math.max(24, Math.min(696, b.y)) };
                if (b.trail.length >= 4) {
                    this.ghostTrail = b.trail.map((p) => ({ x: p.x, y: p.y }));
                }
                return {
                    bounced,
                    bounceStrong,
                    boosted,
                    inWind,
                    switchTriggered,
                    switchPos,
                    warped,
                    warpFrom,
                    warpTo,
                    warpColor,
                    starPicked,
                    won: false,
                    crashed: true,
                };
            }
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 44) b.trail.shift();

        return {
            bounced,
            bounceStrong,
            boosted,
            inWind,
            switchTriggered,
            switchPos,
            warped,
            warpFrom,
            warpTo,
            warpColor,
            starPicked,
            won: false,
            crashed: false,
        };
    }

    private _resolveOBBCollision(plat: PlatformBlock): boolean {
        const b = this.ball;
        const cos = Math.cos(-plat.angle);
        const sin = Math.sin(-plat.angle);
        const dx = b.x - plat.x;
        const dy = b.y - plat.y;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;

        const hw = plat.w * 0.5;
        const hh = plat.h * 0.5;
        const clampedX = Math.max(-hw, Math.min(hw, lx));
        const clampedY = Math.max(-hh, Math.min(hh, ly));
        const dLx = lx - clampedX;
        const dLy = ly - clampedY;
        const dist = Math.hypot(dLx, dLy);

        if (dist >= ORBIT_BALL_RADIUS || dist < 0.0001) return false;

        const lnx = dLx / dist;
        const lny = dLy / dist;
        const wCos = Math.cos(plat.angle);
        const wSin = Math.sin(plat.angle);
        const nx = lnx * wCos - lny * wSin;
        const ny = lnx * wSin + lny * wCos;

        const pen = ORBIT_BALL_RADIUS - dist;
        b.x += nx * pen;
        b.y += ny * pen;

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
            const rest = plat.bouncy ? 1.22 : 0.24;
            b.vx -= (1 + rest) * vn * nx;
            b.vy -= (1 + rest) * vn * ny;
            if (plat.bouncy) {
                b.vy = Math.min(b.vy, -560);
                b.vx += 85;
            }
            return plat.bouncy === true || Math.abs(vn) > 130;
        }
        return false;
    }
}

export class RainbowOrbitAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _boostCooldown = 0;
    private _windCooldown = 0;
    private _drawCooldown = 0;

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) this._ctx = new Ctx();
        if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
    }

    public tick(dt: number): void {
        if (this._boostCooldown > 0) this._boostCooldown = Math.max(0, this._boostCooldown - dt);
        if (this._windCooldown > 0) this._windCooldown = Math.max(0, this._windCooldown - dt);
        if (this._drawCooldown > 0) this._drawCooldown = Math.max(0, this._drawCooldown - dt);
    }

    /** Gentle pentatonic marimba/kalimba tick while sketching an ink arc! */
    public playStrokeNote(kind: InkKind, segIdx: number): void {
        if (this.muted || !this._ctx || this._drawCooldown > 0) return;
        this._drawCooldown = 0.055;
        const semis = [0, 2, 4, 7, 9, 12, 14, 16];
        const base = kind === 'bounce' ? 587.33 : kind === 'boost' ? 659.25 : 523.25;
        const freq = base * Math.pow(2, semis[segIdx % semis.length] / 12);
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.045, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.095);
    }

    /** Warm dual-voice harp + octave sparkle for each collected Star (C5 -> E5 -> G5)! */
    public playStarPickup(count: number): void {
        if (this.muted || !this._ctx) return;
        const freqs = [523.25, 659.25, 783.99];
        const f = freqs[Math.max(0, Math.min(2, count - 1))];
        const now = this._ctx.currentTime;
        for (const mult of [1, 2]) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = mult === 1 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f * mult, now);
            osc.frequency.exponentialRampToValueAtTime(f * mult * 1.03, now + 0.24);
            g.gain.setValueAtTime(mult === 1 ? 0.16 : 0.09, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        }
    }

    public playSwitchUnlock(): void {
        if (this.muted || !this._ctx) return;
        const notes = [587.33, 739.99, 880, 1174.66];
        notes.forEach((f, i) => {
            if (!this._ctx) return;
            const t = this._ctx.currentTime + i * 0.045;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.14, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.24);
        });
    }

    public playWindWhoosh(): void {
        if (this.muted || !this._ctx || this._windCooldown > 0) return;
        this._windCooldown = 0.28;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.2);
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    public playChime(freq: number, dur = 0.16, vol = 0.14): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + dur);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
    }

    public playBoing(): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    public playBoostZip(): void {
        if (this.muted || !this._ctx || this._boostCooldown > 0) return;
        this._boostCooldown = 0.16;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
    }

    public playWarp(): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        [440, 660, 990].forEach((f, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            const t = now + idx * 0.04;
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.16);
            g.gain.setValueAtTime(0.13, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.2);
        });
    }

    public playVictory(): void {
        if (this.muted || !this._ctx) return;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
            if (!this._ctx) return;
            const t = this._ctx.currentTime + i * 0.075;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.16, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
        });
    }
}
