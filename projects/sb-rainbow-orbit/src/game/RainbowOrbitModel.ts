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

import { SfxBank } from '../framework/mvp/SfxBank';
import {
    ORBIT_CHAPTERS,
    ORBIT_EXTRA_CAMPAIGN_LEVELS,
    getOrbitChapterForLevel,
    type OrbitChapterSpec,
} from './OrbitCampaignLevels';
import { ORBIT_PLAYGROUND_LEVELS } from './OrbitPlaygroundLevels';
import { ORBIT_CARNIVAL_LEVELS } from './OrbitCarnivalLevels';
import { ORBIT_MECHANICS_LEVELS } from './OrbitMechanicsLevels';
import type { OrbitStyleGrade } from './OrbitCosmetics';

export { ORBIT_CHAPTERS, getOrbitChapterForLevel, type OrbitChapterSpec };

export const ORBIT_FIXED_DT = 1 / 60;
export const ORBIT_MAX_FRAME_DT = 0.05;
export const ORBIT_PHYSICS_SUBSTEPS = 4;
export const ORBIT_BALL_RADIUS = 22;
export const ORBIT_GRAVITY_Y = 420;
export const ORBIT_VICTORY_ORBIT_DURATION = 0.55;
export const ORBIT_PAR_INK_RATIO = 0.4;

export type InkKind = 'normal' | 'bounce' | 'boost' | 'magnet';
export type DrawTool = 'draw' | 'erase';

export const INK_COLORS: Record<InkKind, string> = {
    normal: '#6366F1',
    bounce: '#EC4899',
    boost: '#14B8A6',
    magnet: '#F59E0B',
};

export const INK_COST_MULT: Record<InkKind, number> = {
    normal: 1.0,
    bounce: 1.15,
    boost: 4.0,
    magnet: 2.25,
};
/** Max Overdrive energy earnable purely from riding player-drawn Boost/Magnet ink (shatters fragile crystals >=0.42, cannot cheese normal purple crystals >=0.92!) */
export const ORBIT_INK_OVERDRIVE_CAP = 0.55;

/**
 * Uphill Boost Anti-Escalator Curve (Scheme B):
 * Flat / downhill boost pads deliver 100% crisp impulse; gentle uphill ramps (8°..34°) taper smoothly;
 * steep uphill walls (>= 34°, ty <= -0.56) drop to 0 thrust so Boost can NEVER act as a vertical elevator!
 */
export function computeBoostSlopeEfficiency(ty: number): number {
    const uphillSin = Math.max(0, -ty);
    if (uphillSin <= 0.14) return 1.0;
    if (uphillSin >= 0.56) return 0;
    const u = (uphillSin - 0.14) / 0.42;
    return Math.max(0.1, (1 - u) * (1 - u));
}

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
    /** Fragile cracked crystal that shatters explosively when struck at high speed or Overdrive! */
    breakable?: boolean;
}

export interface PinballBumper {
    x: number;
    y: number;
    radius: number;
    power?: number;
    color?: string;
}

export interface BoostRing {
    x: number;
    y: number;
    radius: number;
    angle: number; // exit thrust angle (radians)
    boostSpeed?: number;
    color?: string;
}

export interface GravityFlipRing {
    x: number;
    y: number;
    radius: number;
    /** Optional explicit gravity direction (+1 down, -1 up); omit to toggle current gravity! */
    targetSign?: 1 | -1;
    color?: string;
}

export interface StarCannon {
    x: number;
    y: number;
    radius: number;
    minAngle: number;
    maxAngle: number;
    sweepSpeed: number;
    fireSpeed?: number;
    autoFireDelay?: number;
    fixedAngle?: number;
    color?: string;
}

/** Rainbow Prism Splitter — duplicates Buddy into 2 or 3 playful clones fanning out across the level! */
export interface PrismSplitter {
    x: number;
    y: number;
    radius: number;
    /** Extra clones spawned on pass-through (1 => Twin Buddies, 2 => Triple Buddies!) */
    extraClones?: 1 | 2;
    /** Fan-out spread angle in radians (default 0.28 rad) */
    spreadAngle?: number;
    color?: string;
}

/** Domino StarBomb — explosive shockwave orb that shatters nearby crystals, grabs stars & chain-detonates neighboring bombs! */
export interface StarBomb {
    x: number;
    y: number;
    radius: number;
    /** Shockwave radius in world px (default 185) */
    blastRadius?: number;
    /** Radial rocket impulse imparted to Buddy on trigger (default 540) */
    boostPower?: number;
    color?: string;
}

/** Buoyant Pastel Cloud Bubble — wraps Buddy and lifts smoothly upward until hitting a drawn bridge, ceiling height, or player tap! */
export interface BubbleLift {
    x: number;
    y: number;
    radius: number;
    /** Upward buoyant climb speed in px/s (default 215) */
    riseSpeed?: number;
    /** Optional horizontal gentle carry drift while floating (px/s) */
    driftX?: number;
    /** Ceiling Y height where bubble auto-pops with an upward-forward hop (default 125) */
    burstY?: number;
    color?: string;
}

/** Kinetic Rotating Star Spinner / Windmill — continuously rotating pastel paddles that scoop, bat & catapult Buddy and boulders! */
export interface StarSpinner {
    x: number;
    y: number;
    /** Length of each blade measured from center hub to tip */
    radius: number;
    /** Blade visual & collision thickness in px (default 18) */
    bladeWidth?: number;
    /** Radial blade count: 2 (propeller), 3 (tri-windmill), or 4 (cross wheel) */
    bladeCount?: 2 | 3 | 4;
    /** Constant angular velocity in rad/s (+CW, -CCW) */
    angularSpeed: number;
    /** Initial angle at simTime=0 (radians) */
    initialAngle?: number;
    /** Bouncy candy-pink paddle blades that catapult Buddy strongly on contact */
    bouncy?: boolean;
    color?: string;
}

/** Zero-GC pre-allocated Clone Buddy slot spawned by PrismSplitter */
export interface CloneBall {
    active: boolean;
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vx: number;
    vy: number;
    rot: number;
    overdrive: number;
    portalCooldown: number;
    gravitySign?: 1 | -1;
    gravFlipCooldown?: number;
    cannonCooldown?: number;
    ringCooldown?: number;
    hueColor: string;
    trail: Vec2[];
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
    /** Purely visual plucked-string spring amplitude (px) — never mutates collision geometry! */
    wobbleAmp?: number;
    /** Purely visual plucked-string oscillation phase (radians) */
    wobblePhase?: number;
    /** Contact push-normal & normalized impact position along stroke (0..1) */
    wobbleNx?: number;
    wobbleNy?: number;
    wobbleCenterT?: number;
    /** Round 21: Wet-ink drying glaze shimmer countdown (0.48s -> 0) on newly drawn strokes */
    dryTimer?: number;
    /** Live Bullet-Time rescue stroke drawn mid-flight! */
    isLive?: boolean;
    /** Explicit mid-flight rescue tag cleared automatically on crash-retry so rescue scribbles never silently burn PAR ink! */
    isLiveRescue?: boolean;
    /** Simulation timestamp when a live stroke was started */
    createdSimTime?: number;
    /** Prevents triggering Clutch Save callout more than once per live stroke */
    clutchTriggered?: boolean;
}

/** Dynamic Pivot Seesaw Plank — tilts under real torque from Buddy, Twin Buddy & Rolling Boulders! */
export interface PhysicsSeesaw {
    x: number;
    y: number;
    w: number;
    h?: number;
    initialAngle?: number;
    maxAngle?: number;
    restoring?: number;
    color?: string;
}

/** Physics Rolling Stone Boulder — rolls on platforms/strokes/seesaws, opens switches & shatters fragile crystals! */
export interface RollingBoulder {
    x: number;
    y: number;
    radius: number;
    vx?: number;
    vy?: number;
    mass?: number;
    color?: string;
}

/** Dual-Cloud Escort Partner ("一桥两用" shared-bridge puzzle mechanic) */
export interface TwinBuddySpec {
    x: number;
    y: number;
    launchVx?: number;
    delaySec?: number;
    color?: string;
}

export interface SeesawState {
    angle: number;
    prevAngle: number;
    angVel: number;
}

export interface BoulderState {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vx: number;
    vy: number;
    rot: number;
    alive: boolean;
    radius: number;
    mass: number;
    color: string;
}

export interface TwinBuddyState {
    spawned: boolean;
    alive: boolean;
    captured: boolean;
    delayLeft: number;
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vx: number;
    vy: number;
    rot: number;
    orbitAngle: number;
    orbitRadius: number;
    portalCooldown: number;
    color: string;
    trail: Vec2[];
}

/** Forbidden storm cloud zone where player ink cannot start, pass through, or be sculpted into. */
export interface NoDrawZone {
    x: number;
    y: number;
    w: number;
    h: number;
    label?: string;
}

export type DrawBlockReason = 'none' | 'ink' | 'brush' | 'nodraw' | 'stroke_limit' | 'midflight_locked';

export interface OrbitLevelSpec {
    id: number;
    name: string;
    hint: string;
    ballStart: Vec2;
    /** Optional initial horizontal launch impulse (defaults to +32; negative for right-to-left stages) */
    launchVx?: number;
    inkBudget: number;
    /** Optional per-level brush restriction (e.g. ['normal'] or ['normal', 'bounce']) for pure-physics puzzle challenges! */
    allowedInks?: readonly InkKind[];
    /** Optional per-level PAR remaining-ink ratio (defaults to ORBIT_PAR_INK_RATIO = 0.40) */
    parInkRatio?: number;
    /** Forbidden No-Draw Storm Zones blocking direct bridge-cheese across chasms or puzzles! */
    noDrawZones?: readonly NoDrawZone[];
    /** Hard cap on total player strokes allowed (e.g. 1 or 2 strokes) */
    maxStrokes?: number;
    /** Locks mid-flight Star-Hop, Bullet-Time live draw & Guts Shield for pure pre-launch physics mastery! */
    noMidFlightAssist?: boolean;
    platforms: readonly PlatformBlock[];
    planets: readonly GravityPlanet[];
    crystals: readonly CrystalHazard[];
    portals?: readonly WormholePair[];
    winds?: readonly WindZone[];
    gates?: readonly SwitchGate[];
    bumpers?: readonly PinballBumper[];
    boostRings?: readonly BoostRing[];
    gravFlips?: readonly GravityFlipRing[];
    cannons?: readonly StarCannon[];
    splitters?: readonly PrismSplitter[];
    bombs?: readonly StarBomb[];
    bubbles?: readonly BubbleLift[];
    spinners?: readonly StarSpinner[];
    seesaws?: readonly PhysicsSeesaw[];
    boulders?: readonly RollingBoulder[];
    twin?: TwinBuddySpec;
    stars: readonly Vec2[];
}

const ORBIT_BASE_LEVELS: readonly OrbitLevelSpec[] = [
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
        allowedInks: ['normal'],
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
        allowedInks: ['normal', 'bounce'],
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
        name: '第 6 关 · 粉云禁域跃',
        hint: '第 6 关起关闭辅助线并开启禁画雷云！精准导流落入粉云，借风带避开巡逻晶石！',
        ballStart: { x: 185, y: 225 },
        inkBudget: 380,
        allowedInks: ['normal', 'bounce'],
        maxStrokes: 2,
        noMidFlightAssist: true,
        noDrawZones: [{ x: 645, y: 155, w: 225, h: 410 }],
        platforms: [
            { x: 185, y: 286, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 565, y: 545, w: 185, h: 42, angle: -0.05, color: '#F9A8D4', sideColor: '#EC4899', bouncy: true },
        ],
        planets: [
            { x: 1035, y: 315, radius: 46, gravityRadius: 186, strength: 14500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 755, y: 470, radius: 36 },
            { x: 755, y: 388, radius: 34 },
            { x: 755, y: 138, radius: 26, ampX: 60, speed: 2.7, phase: 0.4 },
        ],
        winds: [
            { x: 655, y: 175, w: 195, h: 175, fx: 260, fy: -320, color: '#38BDF8' },
        ],
        stars: [{ x: 440, y: 315 }, { x: 755, y: 270 }, { x: 905, y: 295 }],
    },
    {
        id: 7,
        name: '第 7 关 · 晶开关与排斥星',
        hint: '避开禁画雷云与排斥星，精准扫过菱形开关解锁激光门！',
        ballStart: { x: 225, y: 220 },
        inkBudget: 1180,
        maxStrokes: 2,
        noMidFlightAssist: true,
        noDrawZones: [{ x: 545, y: 135, w: 225, h: 310 }],
        platforms: [
            { x: 240, y: 282, w: 210, h: 48, angle: 0.2, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 640, y: 385, radius: 52, gravityRadius: 210, strength: -11500000, isGoal: false, bodyColor: '#FBCFE8', patchColorA: '#F472B6', patchColorB: '#FFFFFF' },
            { x: 1035, y: 430, radius: 46, gravityRadius: 188, strength: 14600000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 640, y: 185, radius: 34 },
            { x: 805, y: 205, radius: 28, ampY: 50, speed: 2.8, phase: 0.5 },
        ],
        gates: [
            {
                id: 'g7',
                switchPos: { x: 755, y: 505 },
                switchRadius: 26,
                gateA: { x: 878, y: 245 },
                gateB: { x: 878, y: 565 },
                color: '#F59E0B',
            },
        ],
        stars: [{ x: 465, y: 325 }, { x: 655, y: 475 }, { x: 860, y: 455 }],
    },
    {
        id: 8,
        name: '第 8 关 · 虫洞星门',
        hint: '高墙与右域被禁画雷云封锁！仅限 1 笔躲开巡逻晶石精准滑入虫洞！',
        ballStart: { x: 205, y: 235 },
        inkBudget: 290,
        allowedInks: ['normal', 'bounce'],
        maxStrokes: 1,
        noMidFlightAssist: true,
        noDrawZones: [{ x: 535, y: 120, w: 390, h: 465 }],
        platforms: [
            { x: 205, y: 296, w: 190, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1045, y: 365, radius: 46, gravityRadius: 184, strength: 14600000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 640, y: 170, radius: 38 },
            { x: 640, y: 264, radius: 38 },
            { x: 640, y: 358, radius: 38 },
            { x: 640, y: 452, radius: 38 },
            { x: 640, y: 546, radius: 38 },
            { x: 375, y: 535, radius: 28, ampY: 50, speed: 2.8, phase: 0.9 },
        ],
        portals: [
            {
                id: 'p1',
                a: { x: 475, y: 430 },
                b: { x: 805, y: 245 },
                radius: 29,
                color: '#A855F7',
                exitAngleB: 0.28,
            },
        ],
        stars: [{ x: 375, y: 355 }, { x: 880, y: 285 }, { x: 960, y: 330 }],
    },
    {
        id: 9,
        name: '第 9 关 · 巡逻晶阵',
        hint: '高速双晶对向巡逻且禁画云封锁中段！把握节奏靠精准弧线穿隙！',
        ballStart: { x: 205, y: 255 },
        inkBudget: 760,
        allowedInks: ['normal', 'bounce'],
        maxStrokes: 2,
        noMidFlightAssist: true,
        noDrawZones: [{ x: 645, y: 135, w: 155, h: 205 }],
        platforms: [
            { x: 205, y: 316, w: 190, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 610, y: 240, radius: 44, gravityRadius: 200, strength: 10500000, isGoal: false, bodyColor: '#93C5FD', patchColorA: '#E0E7FF', patchColorB: '#67E8F9' },
            { x: 1045, y: 375, radius: 46, gravityRadius: 184, strength: 14800000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 525, y: 440, radius: 32, ampY: 88, speed: 2.85, phase: 0 },
            { x: 815, y: 350, radius: 32, ampY: 96, speed: 3.1, phase: Math.PI },
        ],
        stars: [{ x: 420, y: 355 }, { x: 660, y: 365 }, { x: 965, y: 155 }],
    },
    {
        id: 10,
        name: '第 10 关 · ★ 银河大满贯',
        hint: '高难试炼！禁画云封锁直通航线，仅限 1 笔顺风入洞穿越双星斥力阵！',
        ballStart: { x: 195, y: 455 },
        inkBudget: 310,
        allowedInks: ['normal', 'bounce'],
        maxStrokes: 1,
        noMidFlightAssist: true,
        noDrawZones: [{ x: 575, y: 130, w: 345, h: 445 }],
        platforms: [
            { x: 195, y: 515, w: 185, h: 46, angle: 0.08, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 545, y: 320, radius: 44, gravityRadius: 205, strength: 11500000, isGoal: false, bodyColor: '#A5F3FC', patchColorA: '#C4B5FD', patchColorB: '#FFFFFF' },
            { x: 855, y: 470, radius: 44, gravityRadius: 195, strength: -9500000, isGoal: false, bodyColor: '#FBCFE8', patchColorA: '#F472B6', patchColorB: '#FFFFFF' },
            { x: 1065, y: 240, radius: 45, gravityRadius: 182, strength: 14800000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 695, y: 265, radius: 32, ampY: 74, speed: 2.95, phase: 0.7 },
        ],
        portals: [
            {
                id: 'p_finale',
                a: { x: 525, y: 515 },
                b: { x: 830, y: 225 },
                radius: 29,
                color: '#14B8A6',
                exitAngleB: 0.05,
            },
        ],
        winds: [
            { x: 315, y: 390, w: 155, h: 175, fx: 210, fy: -120, color: '#38BDF8' },
        ],
        stars: [{ x: 390, y: 495 }, { x: 895, y: 230 }, { x: 965, y: 240 }],
    },
];

export const ORBIT_LEVELS: readonly OrbitLevelSpec[] = [
    ...ORBIT_BASE_LEVELS,
    ...ORBIT_EXTRA_CAMPAIGN_LEVELS,
    ...ORBIT_PLAYGROUND_LEVELS,
    ...ORBIT_CARNIVAL_LEVELS,
    ...ORBIT_MECHANICS_LEVELS,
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
    /** 0..1 Rainbow Comet Overdrive energy (shatters fragile crystals & supernova-smashes normal crystals!) */
    overdrive: number;
    /** Consecutive pinball bumper hits in current flight */
    pinballChain: number;
    /** True while Buddy is magnetically latched to an Amber Magnet Coaster rail */
    magnetAttached: boolean;
    trail: Vec2[];
}

export interface StepPhysicsResult {
    bounced: boolean;
    bounceStrong: boolean;
    bounceSpeed?: number;
    bounceNormal?: Vec2;
    bouncedPlatIdx?: number;
    bouncedKind?: 'platform' | 'cloud' | 'gate' | 'planet' | 'bounce_ink' | 'normal_ink' | 'bumper';
    boosted: boolean;
    magnetRide?: boolean;
    clutchSave?: boolean;
    rolling?: boolean;
    rollingKind?: 'platform' | InkKind;
    rollingSpeed?: number;
    contactNormal?: Vec2;
    inWind: boolean;
    inGravityWell?: 'attract' | 'repel' | 'goal';
    gravityIntensity?: number;
    switchTriggered: boolean;
    switchPos?: Vec2;
    warped: boolean;
    warpFrom?: Vec2;
    warpTo?: Vec2;
    warpColor?: string;
    bumperHit?: { idx: number; x: number; y: number; chain: number; color: string };
    ringHit?: { idx: number; x: number; y: number; angle: number; color: string };
    gravityFlipped?: { sign: 1 | -1; x: number; y: number };
    cannonLoaded?: { idx: number; x: number; y: number };
    cannonFired?: { idx: number; x: number; y: number; angle: number; color: string };
    crystalShattered?: { x: number; y: number; wasNormal: boolean };
    splitterHit?: { idx: number; x: number; y: number; clonesSpawned: number; color: string };
    cloneRelay?: { x: number; y: number };
    cloneWon?: boolean;
    cloneBumperHit?: { idx: number; x: number; y: number; chain: number; color: string };
    cloneBoostRing?: { idx: number; x: number; y: number; angle: number; color: string };
    clonePortal?: { from: Vec2; to: Vec2; color: string };
    cloneGravityFlipped?: { sign: 1 | -1; x: number; y: number };
    cloneCannonFired?: { idx: number; x: number; y: number; angle: number; color: string };
    bombDetonated?: { idx: number; x: number; y: number; radius: number; chain: number; shatteredCount: number; color: string };
    bubbleCaptured?: { idx: number; x: number; y: number; color: string };
    bubblePopped?: { idx: number; x: number; y: number; color: string; manual?: boolean };
    spinnerHit?: { idx: number; x: number; y: number; color: string; bouncy: boolean };
    magnetLoop?: { x: number; y: number; isFullLoop: boolean };
    gutsSaved?: { x: number; y: number };
    comboCount?: number;
    trickLabel?: string;
    trickPoints?: number;
    closeCallPos?: Vec2;
    starPicked: boolean;
    starInkRefilled?: boolean;
    /** Emitted when Buddy skims Goal Planet outer rim way too fast (> 650 px/s) instead of entering orbit cleanly! */
    goalOverspeed?: boolean;
    /** Read-only audio/tactile telemetry when a Chapter 8 seesaw takes a meaningful pivot impulse. */
    seesawCreak?: { x: number; y: number; intensity: number };
    /** Read-only audio/tactile telemetry when a Chapter 8 rolling boulder impacts a surface or Buddy. */
    boulderImpact?: { x: number; y: number; speed: number; hitBuddy?: boolean };
    won: boolean;
    crashed: boolean;
    crashReason?: 'crystal' | 'bounds';
}

export interface PreviewData {
    points: Vec2[];
    bouncePoints: Vec2[];
    starHits: number[];
    switchHits: number[];
    willWin: boolean;
    willCrash: boolean;
    willStall: boolean;
    crashPos?: Vec2;
    crashTime?: number;
    nearCrystalTimes?: Record<number, number>;
}

export interface RainbowOrbitModelOptions {
    persistProgress?: boolean;
}

export interface SegDistOut {
    dist: number;
    cx: number;
    cy: number;
    t: number;
}

export function getCrystalPosInto(cr: CrystalHazard, time: number, out: Vec2): Vec2 {
    const phase = (cr.phase ?? 0) + time * (cr.speed ?? 0);
    out.x = cr.x + (cr.ampX ? Math.sin(phase) * cr.ampX : 0);
    out.y = cr.y + (cr.ampY ? Math.sin(phase) * cr.ampY : 0);
    return out;
}

export function getCrystalPos(cr: CrystalHazard, time: number): Vec2 {
    const phase = (cr.phase ?? 0) + time * (cr.speed ?? 0);
    return {
        x: cr.x + (cr.ampX ? Math.sin(phase) * cr.ampX : 0),
        y: cr.y + (cr.ampY ? Math.sin(phase) * cr.ampY : 0),
    };
}

export function pointToSegmentDistanceInto(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    out: SegDistOut
): SegDistOut {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0.0001) {
        t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    }
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    out.dist = Math.hypot(px - cx, py - cy);
    out.cx = cx;
    out.cy = cy;
    out.t = t;
    return out;
}

export function pointToSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): {
    dist: number;
    cx: number;
    cy: number;
    t: number;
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
    return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}

export interface StrokeSculptTarget {
    stroke: InkStroke;
    strokeIndex: number;
    mode: 'start' | 'end' | 'mid';
    u: number;
    pt: Vec2;
    dist: number;
}

/**
 * Finds an endpoint/midpoint sculpt target ONLY among strokes whose brush `kind` matches `activeBrush`.
 * Once the player switches to a different brush (e.g. Normal -> Bounce), pressing near or right beside
 * previous strokes will never hijack input into dragging them — it draws the newly selected brush directly.
 */
export function findSculptTargetForBrush(
    strokes: readonly InkStroke[],
    activeBrush: InkKind,
    wx: number,
    wy: number,
    endHitR: number,
    midHitR: number
): StrokeSculptTarget | null {
    let best: StrokeSculptTarget | null = null;
    for (let si = strokes.length - 1; si >= 0; si--) {
        const st = strokes[si];
        if (st.kind !== activeBrush) continue;
        const pts = st.points;
        if (pts.length < 2) continue;
        const dStart = Math.hypot(wx - pts[0].x, wy - pts[0].y);
        const dEnd = Math.hypot(wx - pts[pts.length - 1].x, wy - pts[pts.length - 1].y);
        if (dStart <= endHitR && (!best || dStart < best.dist)) {
            best = { stroke: st, strokeIndex: si, mode: 'start', u: 0, pt: { x: pts[0].x, y: pts[0].y }, dist: dStart };
        }
        if (dEnd <= endHitR && (!best || dEnd < best.dist)) {
            best = {
                stroke: st,
                strokeIndex: si,
                mode: 'end',
                u: 1,
                pt: { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y },
                dist: dEnd,
            };
        }
        if (best && best.mode !== 'mid') break;
        // Check interior segments for smooth bell-curve bridge sculpting (only when > 20px from endpoints)
        if (st.length >= 64 && Math.min(dStart, dEnd) > endHitR * 1.2) {
            let accLen = 0;
            for (let j = 1; j < pts.length; j++) {
                const segLen = Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
                const hit = pointToSegmentDistance(wx, wy, pts[j - 1].x, pts[j - 1].y, pts[j].x, pts[j].y);
                if (hit.dist <= midHitR && (!best || hit.dist < best.dist)) {
                    const projLen = accLen + Math.hypot(hit.cx - pts[j - 1].x, hit.cy - pts[j - 1].y);
                    const u = Math.max(0.14, Math.min(0.86, projLen / Math.max(1, st.length)));
                    best = { stroke: st, strokeIndex: si, mode: 'mid', u, pt: { x: hit.cx, y: hit.cy }, dist: hit.dist };
                }
                accLen += segLen;
            }
        }
    }
    return best;
}

const STORAGE_KEY = 'sb_rainbow_orbit_v2';

export type OrbitPlayMode = 'campaign' | 'endless' | 'daily';

let _previewScratch: RainbowOrbitModel | null = null;

export class RainbowOrbitModel {
    public levelIndex = 0;
    public playMode: OrbitPlayMode = 'endless';
    public endlessStage = 1;
    public currentEndlessStage = 1;
    public endlessRunSeedOffset = 0;
    public bestEndlessStage = 0;
    public endlessTotalStars = 0;
    public endlessTotalCrowns = 0;
    public endlessClearedStages = 0;
    public dailyDateKey = '';
    public dailyCompletedDates: string[] = [];
    public customSpec: OrbitLevelSpec | null = null;
    public solutionHint: InkStroke | null = null;
    public solutionHintStrokes: InkStroke[] = [];
    public hintRevealed = false;
    public lastDrawBlockReason: DrawBlockReason = 'none';
    public lastBlockedZoneIdx = -1;
    public tool: DrawTool = 'draw';
    public inkKind: InkKind = 'normal';
    public simulating = false;
    public simTime = 0;
    public strokes: InkStroke[] = [];
    public stars: CollectStar[] = [];
    public gateUnlocked: boolean[] = [];
    public gravitySign: 1 | -1 = 1;
    public bonusInkEarned = 0;
    /** Extra ink granted for the current stage via optional Rewarded Video Ad (reset only on stage switch). */
    public adBonusInk = 0;
    public usedLiveDrawThisRun = false;
    public brokenCrystals: boolean[] = [];
    public crystalGrazed: boolean[] = [];
    public bumperFlash: number[] = [];
    public bumperCooldown: number[] = [];
    public ringFlash: number[] = [];
    public ringCooldown: number[] = [];
    public flipFlash: number[] = [];
    public flipCooldown: number[] = [];
    public cannonFlash: number[] = [];
    public cannonCooldown: number[] = [];
    public activeCannonIdx = -1;
    public cannonHoldTimer = 0;
    public cannonAngle = 0;
    public splitterUsed: boolean[] = [];
    public splitterFlash: number[] = [];
    public bombDetonated: boolean[] = [];
    public bombFuseTimer: number[] = [];
    public bombFlash: number[] = [];
    public bombChainCount = 0;
    public bubbleUsed: boolean[] = [];
    public bubbleFlash: number[] = [];
    public activeBubbleIdx = -1;
    public activeBubbleTimer = 0;
    public spinnerAngles: number[] = [];
    public spinnerPrevAngles: number[] = [];
    public spinnerFlash: number[] = [];
    public spinnerCooldown: number[] = [];
    public readonly clones: CloneBall[] = [
        { active: false, x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, rot: 0, overdrive: 0, portalCooldown: 0, hueColor: '#38BDF8', trail: [] },
        { active: false, x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, rot: 0, overdrive: 0, portalCooldown: 0, hueColor: '#FB7185', trail: [] },
    ];
    public starHopCharges = 1;
    public readonly maxStarHopCharges = 2;
    public starHopCooldown = 0;
    /** Tracks recent player-drawn Boost-ink propulsion (sec) so Goal overspeed skim specifically punishes reckless Boost strafing without penalizing cannons/bombs/clouds! */
    public boostMomentumTimer = 0;
    public comboCount = 0;
    public maxCombo = 0;
    public comboTimer = 0;
    public trickScore = 0;
    public trickLog: string[] = [];
    public gutsShieldUsed = false;
    public enableGutsShield = true;
    public magnetLoopRad = 0;
    public magnetCeilingSec = 0;
    public magnetLastAngle = 0;
    public magnetHasLastAngle = false;
    public magnetLoopRewarded = false;
    public ball: BallState = this._makeBall(520, 292);
    public ghostTrail: Vec2[] = [];
    public lastCrashPos: Vec2 | null = null;
    public bestStars: number[] = ORBIT_LEVELS.map(() => 0);
    public bestParMastery: boolean[] = ORBIT_LEVELS.map(() => false);
    public bestGrades: Record<number, OrbitStyleGrade> = {};
    public bestTrickScores: Record<number, number> = {};
    public highestUnlockedLevel = 0;
    public seenChapterStories: boolean[] = ORBIT_CHAPTERS.map(() => false);
    public levelWon = false;
    public levelFailed = false;
    public victoryTimer = 0;
    public stallTimer = 0;
    public stallAnchorX = 0;
    public stallAnchorY = 0;
    public confinedTimer = 0;
    public seesawStates: SeesawState[] = [];
    public boulderStates: BoulderState[] = [];
    public twinState: TwinBuddyState | null = null;
    public heroWaitingForTwin = false;

    private readonly _persistProgress: boolean;
    private _undoHistory: InkStroke[][] = [];
    private _redoHistory: InkStroke[][] = [];
    private readonly _segOut: SegDistOut = { dist: 0, cx: 0, cy: 0, t: 0 };
    private readonly _crysOut: Vec2 = { x: 0, y: 0 };
    private readonly _obbOut: { contact: boolean; hit: boolean; impactSpeed: number; nx: number; ny: number } = {
        contact: false,
        hit: false,
        impactSpeed: 0,
        nx: 0,
        ny: -1,
    };

    constructor(opts?: RainbowOrbitModelOptions) {
        this._persistProgress = opts?.persistProgress ?? true;
        if (this._persistProgress) {
            this._loadProgress();
        }
    }

    public get isStalled(): boolean {
        return (
            this.simulating &&
            !this.levelWon &&
            !this.levelFailed &&
            (this.stallTimer >= 1.8 || this.confinedTimer >= 3.2)
        );
    }

    public canUndo(): boolean {
        return !this.simulating && (this._undoHistory.length > 0 || this.strokes.length > 0);
    }

    public canRedo(): boolean {
        return !this.simulating && this._redoHistory.length > 0;
    }

    private _pushUndoSnapshot(): void {
        this._undoHistory.push(this.strokes.slice());
        if (this._undoHistory.length > 40) this._undoHistory.shift();
        this._redoHistory = [];
    }

    /** Public undo checkpoint for Edit-Mode Endpoint Drag-Nudge (deep-clones stroke points so Undo restores pre-nudge curve cleanly!). */
    public pushUndoSnapshot(): void {
        this._undoHistory.push(
            this.strokes.map((st) => ({
                ...st,
                points: st.points.map((p) => ({ x: p.x, y: p.y })),
            }))
        );
        if (this._undoHistory.length > 40) this._undoHistory.shift();
        this._redoHistory = [];
    }

    /** Removes mid-flight Live-Rescue strokes on crash-retry so rescue scribbles never silently burn PAR ink on the next attempt! */
    public clearLiveRescueStrokes(): InkStroke[] {
        const removed: InkStroke[] = [];
        const kept: InkStroke[] = [];
        for (let i = 0; i < this.strokes.length; i++) {
            const st = this.strokes[i];
            if (st.isLiveRescue || st.isLive) {
                removed.push(st);
            } else {
                kept.push(st);
            }
        }
        if (removed.length > 0) {
            this.strokes = kept;
        }
        return removed;
    }

    /** Persists best Style Grade (S+ > S > A > B) and best Trick Score per campaign level cleanly! */
    public recordCampaignMastery(grade: OrbitStyleGrade, trickScore: number): void {
        if (this.playMode !== 'campaign') return;
        const idx = this.levelIndex;
        const rank = (g?: OrbitStyleGrade): number => (g === 'S+' ? 4 : g === 'S' ? 3 : g === 'A' ? 2 : g === 'B' ? 1 : 0);
        let dirty = false;
        if (rank(grade) > rank(this.bestGrades[idx])) {
            this.bestGrades[idx] = grade;
            dirty = true;
        }
        const safeTrick = Math.max(0, Math.floor(trickScore));
        if (safeTrick > (this.bestTrickScores[idx] ?? 0)) {
            this.bestTrickScores[idx] = safeTrick;
            dirty = true;
        }
        if (dirty) this._saveProgress();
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

    public getTotalParCrowns(): number {
        let sum = 0;
        for (const earned of this.bestParMastery) if (earned) sum++;
        return sum;
    }

    public isLevelUnlocked(idx: number): boolean {
        if (idx < 0 || idx >= ORBIT_LEVELS.length) return false;
        if (idx <= this.highestUnlockedLevel) return true;
        return ORBIT_CHAPTERS.some((c) => c.alwaysUnlocked === true && idx >= c.startIdx && idx <= c.endIdx);
    }

    public getActiveChapter(): OrbitChapterSpec {
        return getOrbitChapterForLevel(this.levelIndex);
    }

    public getChapterStars(chapterIdx: number): {
        earned: number;
        total: number;
        parCount: number;
        clearedCount: number;
        totalStages: number;
    } {
        const ch = ORBIT_CHAPTERS[Math.max(0, Math.min(ORBIT_CHAPTERS.length - 1, chapterIdx))];
        let earned = 0;
        let parCount = 0;
        let clearedCount = 0;
        const totalStages = ch.endIdx - ch.startIdx + 1;
        for (let i = ch.startIdx; i <= ch.endIdx; i++) {
            const s = this.bestStars[i] ?? 0;
            earned += s;
            if (s > 0) clearedCount++;
            if (this.bestParMastery[i]) parCount++;
        }
        return { earned, total: totalStages * 3, parCount, clearedCount, totalStages };
    }

    /**
     * Stage 10+ Difficulty Threshold:
     * - Stages 1..9 (Endless #1..#9, Story Lv 1..9, Ch6 intro Lv 61..63): breezy honeymoon (guide lines, generous 3.0s Bullet-Time, +14% star ink)
     * - Stage 10+ (Endless #10+, Story Lv 10..60, Ch6 Lv 64..72, Daily): true challenge (0 sightline, tight 1.35s Bullet-Time Hourglass, +9% star ink!)
     */
    /**
     * Stage 6+ Difficulty Threshold:
     * - Stages 1..5 (Story Lv 1..5, Endless #1..#5): welcoming breezy onboarding (guide lines, generous hitbox & rescue)
     * - Stage 6+ (Story Lv 6..96, Endless #6+, Daily): true precision challenge (0 sightline, honest tight hitboxes, no Guts Shield!)
     */
    public isHardStage(): boolean {
        if (this.playMode === 'daily') return true;
        if (this.playMode === 'endless') return this.endlessStage >= 6;
        return this.levelIndex >= 5;
    }

    /** Real-time Bullet-Time slow-mo hourglass budget per flight (0s when pure-hand-drawn assist lock is active!). */
    public getBulletTimeBudgetSec(): number {
        if (!this.isMidFlightAssistAllowed()) return 0;
        return this.isHardStage() ? 0.95 : 2.8;
    }

    /**
     * Guide-line (live trajectory preview) step budget — Stages 1..5 easy onboarding, Stage 6+ OFF!
     * - Stages 1..3: full 320-step sightline
     * - Stages 4..5: short 140-step warm-up sightline
     * - Stage 6..96, Endless #6+ & Daily Challenge: sightline OFF (0 steps — true puzzle thinking begins!)
     */
    public getCampaignPreviewSteps(): number {
        if (this.playMode === 'endless') {
            const st = this.endlessStage;
            if (st <= 3) return 320;
            if (st <= 5) return 140;
            return 0;
        }
        if (this.playMode === 'daily') {
            return 0;
        }
        // Story Atlas mode: Lv 1..3 full (320), Lv 4..5 short (140), Lv 6..96 OFF (0)!
        if (this.levelIndex <= 2) return 320;
        if (this.levelIndex <= 4) return 140;
        return 0;
    }

    public getGuideLineStatus(): { steps: number; mode: 'full' | 'short' | 'off'; label: string } {
        const steps = this.getCampaignPreviewSteps();
        if (steps >= 240) return { steps, mode: 'full', label: '完整辅助线' };
        if (steps > 0) return { steps, mode: 'short', label: '短程辅助线' };
        return { steps: 0, mode: 'off', label: '无辅助线' };
    }

    public getEndlessStageSeed(stageNumber: number): number {
        const safe = Math.max(1, Math.floor(stageNumber));
        return Math.imul(safe + this.endlessRunSeedOffset * 7919, 2654435761) >>> 0;
    }

    public resetEndlessJourney(useFreshSeeds = false): number {
        if (useFreshSeeds) {
            this.endlessRunSeedOffset = (this.endlessRunSeedOffset + 1) % 10000;
        }
        this.currentEndlessStage = 1;
        this._saveProgress();
        return 1;
    }

    public markChapterStorySeen(chapterIdx: number): void {
        if (chapterIdx < 0 || chapterIdx >= this.seenChapterStories.length) return;
        if (!this.seenChapterStories[chapterIdx]) {
            this.seenChapterStories[chapterIdx] = true;
            this._saveProgress();
        }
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
            overdrive: 0,
            pinballChain: 0,
            magnetAttached: false,
            trail: [],
        };
    }

    private _loadProgress(): void {
        if (!this._persistProgress) return;
        try {
            if (typeof localStorage === 'undefined') return;
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw) as {
                bestStars?: unknown;
                bestParMastery?: unknown;
                bestGrades?: unknown;
                bestTrickScores?: unknown;
                highestUnlockedLevel?: unknown;
                seenChapterStories?: unknown;
                bestEndlessStage?: unknown;
                currentEndlessStage?: unknown;
                endlessRunSeedOffset?: unknown;
                endlessTotalStars?: unknown;
                endlessTotalCrowns?: unknown;
                endlessClearedStages?: unknown;
                dailyCompletedDates?: unknown;
            };
            let derivedUnlock = 0;
            if (Array.isArray(parsed.bestStars)) {
                for (let i = 0; i < Math.min(parsed.bestStars.length, this.bestStars.length); i++) {
                    const v = parsed.bestStars[i];
                    if (typeof v === 'number' && v >= 0 && v <= 3) {
                        this.bestStars[i] = v;
                        if (v > 0) {
                            derivedUnlock = Math.max(derivedUnlock, Math.min(ORBIT_LEVELS.length - 1, i + 1));
                        }
                    }
                }
            }
            if (Array.isArray(parsed.bestParMastery)) {
                for (let i = 0; i < Math.min(parsed.bestParMastery.length, this.bestParMastery.length); i++) {
                    if (typeof parsed.bestParMastery[i] === 'boolean') this.bestParMastery[i] = parsed.bestParMastery[i];
                }
            }
            this.bestGrades = {};
            if (parsed.bestGrades && typeof parsed.bestGrades === 'object' && !Array.isArray(parsed.bestGrades)) {
                for (const [k, v] of Object.entries(parsed.bestGrades as Record<string, unknown>)) {
                    const idx = Number(k);
                    if (Number.isInteger(idx) && idx >= 0 && idx < ORBIT_LEVELS.length && (v === 'S+' || v === 'S' || v === 'A' || v === 'B')) {
                        this.bestGrades[idx] = v;
                    }
                }
            }
            this.bestTrickScores = {};
            if (parsed.bestTrickScores && typeof parsed.bestTrickScores === 'object' && !Array.isArray(parsed.bestTrickScores)) {
                for (const [k, v] of Object.entries(parsed.bestTrickScores as Record<string, unknown>)) {
                    const idx = Number(k);
                    if (Number.isInteger(idx) && idx >= 0 && idx < ORBIT_LEVELS.length && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
                        this.bestTrickScores[idx] = Math.floor(v);
                    }
                }
            }
            const storedUnlock =
                typeof parsed.highestUnlockedLevel === 'number' && parsed.highestUnlockedLevel >= 0
                    ? Math.min(ORBIT_LEVELS.length - 1, Math.floor(parsed.highestUnlockedLevel))
                    : 0;
            this.highestUnlockedLevel = Math.max(storedUnlock, derivedUnlock);
            if (Array.isArray(parsed.seenChapterStories)) {
                for (let i = 0; i < Math.min(parsed.seenChapterStories.length, this.seenChapterStories.length); i++) {
                    if (typeof parsed.seenChapterStories[i] === 'boolean') {
                        this.seenChapterStories[i] = parsed.seenChapterStories[i];
                    }
                }
            } else if (derivedUnlock > 0) {
                // Smooth migration from pre-60-level save: mark already-started chapter intro as seen
                const startedCh = Math.floor(Math.max(0, derivedUnlock - 1) / 12);
                for (let i = 0; i <= startedCh && i < this.seenChapterStories.length; i++) {
                    this.seenChapterStories[i] = true;
                }
            }
            if (typeof parsed.bestEndlessStage === 'number' && parsed.bestEndlessStage >= 0) {
                this.bestEndlessStage = Math.floor(parsed.bestEndlessStage);
            }
            if (typeof parsed.currentEndlessStage === 'number' && parsed.currentEndlessStage >= 1) {
                this.currentEndlessStage = Math.floor(parsed.currentEndlessStage);
            } else {
                this.currentEndlessStage = Math.max(1, this.bestEndlessStage + 1);
            }
            if (typeof parsed.endlessRunSeedOffset === 'number' && parsed.endlessRunSeedOffset >= 0) {
                this.endlessRunSeedOffset = Math.floor(parsed.endlessRunSeedOffset);
            }
            if (typeof parsed.endlessTotalStars === 'number' && parsed.endlessTotalStars >= 0) {
                this.endlessTotalStars = Math.floor(parsed.endlessTotalStars);
            }
            if (typeof parsed.endlessTotalCrowns === 'number' && parsed.endlessTotalCrowns >= 0) {
                this.endlessTotalCrowns = Math.floor(parsed.endlessTotalCrowns);
            }
            if (typeof parsed.endlessClearedStages === 'number' && parsed.endlessClearedStages >= 0) {
                this.endlessClearedStages = Math.floor(parsed.endlessClearedStages);
            }
            if (Array.isArray(parsed.dailyCompletedDates)) {
                this.dailyCompletedDates = parsed.dailyCompletedDates.filter((x): x is string => typeof x === 'string').slice(-30);
            }
        } catch {
            // ignore storage failures
        }
    }

    private _saveProgress(): void {
        if (!this._persistProgress) return;
        try {
            if (typeof localStorage === 'undefined') return;
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    bestStars: this.bestStars,
                    bestParMastery: this.bestParMastery,
                    bestGrades: this.bestGrades,
                    bestTrickScores: this.bestTrickScores,
                    highestUnlockedLevel: this.highestUnlockedLevel,
                    seenChapterStories: this.seenChapterStories,
                    bestEndlessStage: this.bestEndlessStage,
                    currentEndlessStage: this.currentEndlessStage,
                    endlessRunSeedOffset: this.endlessRunSeedOffset,
                    endlessTotalStars: this.endlessTotalStars,
                    endlessTotalCrowns: this.endlessTotalCrowns,
                    endlessClearedStages: this.endlessClearedStages,
                    dailyCompletedDates: this.dailyCompletedDates,
                })
            );
        } catch {
            // ignore storage failures
        }
    }

    /** Resets all campaign, endless & daily progress cleanly (invoked from 2-click Settings Reset). */
    public resetAllProgress(): void {
        this.bestStars = ORBIT_LEVELS.map(() => 0);
        this.bestParMastery = ORBIT_LEVELS.map(() => false);
        this.bestGrades = {};
        this.bestTrickScores = {};
        this.highestUnlockedLevel = 0;
        this.seenChapterStories = ORBIT_CHAPTERS.map(() => false);
        this.bestEndlessStage = 0;
        this.currentEndlessStage = 1;
        this.endlessRunSeedOffset = 0;
        this.endlessTotalStars = 0;
        this.endlessTotalCrowns = 0;
        this.endlessClearedStages = 0;
        this.dailyCompletedDates = [];
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem(STORAGE_KEY);
            }
        } catch {
            // ignore storage failures
        }
        this._saveProgress();
    }

    public setSolutionHints(hints: readonly InkStroke[] | InkStroke | null): void {
        if (!hints) {
            this.solutionHintStrokes = [];
            this.solutionHint = null;
            return;
        }
        const list: readonly InkStroke[] = Array.isArray(hints) ? hints : [hints as InkStroke];
        this.solutionHintStrokes = list.map((s) => ({
            ...s,
            points: s.points.map((p: Vec2) => ({ x: p.x, y: p.y })),
        }));
        this.solutionHint = this.solutionHintStrokes[0] ?? null;
    }

    public loadLevel(idx: number, keepStrokes = false): void {
        this.playMode = 'campaign';
        this.customSpec = null;
        this.solutionHint = null;
        this.solutionHintStrokes = [];
        this.hintRevealed = false;
        this.lastDrawBlockReason = 'none';
        this.lastBlockedZoneIdx = -1;
        this.adBonusInk = 0;
        this.levelIndex = Math.max(0, Math.min(ORBIT_LEVELS.length - 1, idx));
        const sp = this.spec;
        if (!keepStrokes) {
            this.strokes = [];
            this._undoHistory = [];
            this._redoHistory = [];
            this.ghostTrail = [];
            this.lastCrashPos = null;
        }
        this.resetBall(false);
        this.stars = sp.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
        if (!this.isInkAllowed(this.inkKind)) {
            this.inkKind = sp.allowedInks?.[0] ?? 'normal';
        }
    }

    public loadCustomSpec(
        spec: OrbitLevelSpec,
        solution: InkStroke | readonly InkStroke[] | null,
        mode: 'endless' | 'daily',
        stageNumber = 1,
        dateKey = ''
    ): void {
        this.playMode = mode;
        this.customSpec = spec;
        this.setSolutionHints(solution);
        this.hintRevealed = false;
        this.lastDrawBlockReason = 'none';
        this.lastBlockedZoneIdx = -1;
        this.adBonusInk = 0;
        if (mode === 'endless') {
            this.endlessStage = Math.max(1, Math.floor(stageNumber));
            if (this.currentEndlessStage !== this.endlessStage) {
                this.currentEndlessStage = this.endlessStage;
                this._saveProgress();
            }
        }
        if (mode === 'daily') this.dailyDateKey = dateKey;
        this.strokes = [];
        this._undoHistory = [];
        this._redoHistory = [];
        this.ghostTrail = [];
        this.lastCrashPos = null;
        this.resetBall(false);
        this.stars = spec.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
        if (!this.isInkAllowed(this.inkKind)) {
            this.inkKind = spec.allowedInks?.[0] ?? 'normal';
        }
    }

    public clearStrokes(recordUndo = false): void {
        if (recordUndo && this.strokes.length > 0) {
            this._pushUndoSnapshot();
            this.strokes = [];
            return;
        }
        this.strokes = [];
        this._undoHistory = [];
        this._redoHistory = [];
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
        this.stallTimer = 0;
        this.stallAnchorX = sp.ballStart.x;
        this.stallAnchorY = sp.ballStart.y;
        this.confinedTimer = 0;
        this.ball = this._makeBall(sp.ballStart.x, sp.ballStart.y);
        this.stars = sp.stars.map((p) => ({ x: p.x, y: p.y, collected: false }));
        this.gateUnlocked = (sp.gates ?? []).map(() => false);
        this.gravitySign = 1;
        this.bonusInkEarned = 0;
        this.usedLiveDrawThisRun = false;
        this.brokenCrystals = sp.crystals.map(() => false);
        this.crystalGrazed = sp.crystals.map(() => false);
        this.bumperFlash = (sp.bumpers ?? []).map(() => 0);
        this.bumperCooldown = (sp.bumpers ?? []).map(() => 0);
        this.ringFlash = (sp.boostRings ?? []).map(() => 0);
        this.ringCooldown = (sp.boostRings ?? []).map(() => 0);
        this.flipFlash = (sp.gravFlips ?? []).map(() => 0);
        this.flipCooldown = (sp.gravFlips ?? []).map(() => 0);
        this.cannonFlash = (sp.cannons ?? []).map(() => 0);
        this.cannonCooldown = (sp.cannons ?? []).map(() => 0);
        this.activeCannonIdx = -1;
        this.cannonHoldTimer = 0;
        this.cannonAngle = 0;
        this.splitterUsed = (sp.splitters ?? []).map(() => false);
        this.splitterFlash = (sp.splitters ?? []).map(() => 0);
        this.bombDetonated = (sp.bombs ?? []).map(() => false);
        this.bombFuseTimer = (sp.bombs ?? []).map(() => 0);
        this.bombFlash = (sp.bombs ?? []).map(() => 0);
        this.bombChainCount = 0;
        this.bubbleUsed = (sp.bubbles ?? []).map(() => false);
        this.bubbleFlash = (sp.bubbles ?? []).map(() => 0);
        this.activeBubbleIdx = -1;
        this.activeBubbleTimer = 0;
        this.spinnerAngles = (sp.spinners ?? []).map((sn) => sn.initialAngle ?? 0);
        this.spinnerPrevAngles = (sp.spinners ?? []).map((sn) => sn.initialAngle ?? 0);
        this.spinnerFlash = (sp.spinners ?? []).map(() => 0);
        this.spinnerCooldown = (sp.spinners ?? []).map(() => 0);
        for (const c of this.clones) {
            c.active = false;
            c.trail.length = 0;
            c.overdrive = 0;
            c.portalCooldown = 0;
            c.gravitySign = 1;
            c.gravFlipCooldown = 0;
            c.cannonCooldown = 0;
            c.ringCooldown = 0;
        }
        this.starHopCharges = 1;
        this.starHopCooldown = 0;
        this.boostMomentumTimer = 0;
        this.comboCount = 0;
        this.maxCombo = 0;
        this.comboTimer = 0;
        this.trickScore = 0;
        this.trickLog = [];
        this.gutsShieldUsed = false;
        this.magnetLoopRad = 0;
        this.magnetCeilingSec = 0;
        this.magnetLastAngle = 0;
        this.magnetHasLastAngle = false;
        this.magnetLoopRewarded = false;
        this.seesawStates = (sp.seesaws ?? []).map((sw) => ({
            angle: sw.initialAngle ?? 0,
            prevAngle: sw.initialAngle ?? 0,
            angVel: 0,
        }));
        this.boulderStates = (sp.boulders ?? []).map((bd) => ({
            x: bd.x,
            y: bd.y,
            prevX: bd.x,
            prevY: bd.y,
            vx: bd.vx ?? 0,
            vy: bd.vy ?? 0,
            rot: 0,
            alive: true,
            radius: bd.radius,
            mass: bd.mass ?? 1.6,
            color: bd.color ?? '#64748B',
        }));
        this.heroWaitingForTwin = false;
        this.twinState = sp.twin
            ? {
                  spawned: (sp.twin.delaySec ?? 0.55) <= 0,
                  alive: true,
                  captured: false,
                  delayLeft: Math.max(0, sp.twin.delaySec ?? 0.55),
                  x: sp.twin.x,
                  y: sp.twin.y,
                  prevX: sp.twin.x,
                  prevY: sp.twin.y,
                  vx: (sp.twin.delaySec ?? 0.55) <= 0 ? (sp.twin.launchVx ?? sp.launchVx ?? 32) : 0,
                  vy: 0,
                  rot: 0,
                  orbitAngle: 0,
                  orbitRadius: 80,
                  portalCooldown: 0,
                  color: sp.twin.color ?? '#F472B6',
                  trail: [],
              }
            : null;
        for (const st of this.strokes) {
            st.bounceFlash = 0;
            st.wobbleAmp = 0;
            st.wobblePhase = 0;
            st.clutchTriggered = false;
        }
    }

    public getCannonAimAngle(ci: number, time = this.simTime): number {
        const c = this.spec.cannons?.[ci];
        if (!c) return 0;
        if (c.fixedAngle !== undefined) return c.fixedAngle;
        const mid = (c.minAngle + c.maxAngle) * 0.5;
        const half = (c.maxAngle - c.minAngle) * 0.5;
        return mid + Math.sin(time * c.sweepSpeed) * half;
    }

    /** Fires Buddy immediately out of the loaded Star Cannon (called on player tap OR auto-fire timer)! */
    public fireActiveCannon(): { idx: number; x: number; y: number; angle: number; color: string } | null {
        const ci = this.activeCannonIdx;
        const c = this.spec.cannons?.[ci];
        if (ci < 0 || !c || !this.simulating || this.levelWon || this.levelFailed) return null;
        const angle = this.cannonAngle;
        const spd = c.fireSpeed ?? 740;
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const b = this.ball;
        b.x = c.x + dirX * (c.radius + ORBIT_BALL_RADIUS * 0.65);
        b.y = c.y + dirY * (c.radius + ORBIT_BALL_RADIUS * 0.65);
        b.prevX = b.x;
        b.prevY = b.y;
        b.vx = dirX * spd;
        b.vy = dirY * spd;
        b.overdrive = Math.min(1, b.overdrive + 0.58);
        this.activeCannonIdx = -1;
        this.cannonHoldTimer = 0;
        this.cannonCooldown[ci] = 0.48;
        this.cannonFlash[ci] = 1.0;
        this.stallTimer = 0;
        this.confinedTimer = 0;
        this.registerTrick('星炮直击', 220);
        return { idx: ci, x: c.x, y: c.y, angle, color: c.color ?? '#F59E0B' };
    }

    /** Deterministic rotation angle of StarSpinner `si` at timestamp `time`. */
    public getSpinnerAngle(si: number, time = this.simTime): number {
        const sn = this.spec.spinners?.[si];
        if (!sn) return 0;
        return (sn.initialAngle ?? 0) + time * sn.angularSpeed;
    }

    /** Pops Buddy out of the active Cloud Bubble (called on ceiling burst, stroke contact, OR mid-flight player tap!). */
    public popActiveBubble(manual = false): { idx: number; x: number; y: number; color: string; manual?: boolean } | null {
        const bi = this.activeBubbleIdx;
        const bub = this.spec.bubbles?.[bi];
        if (bi < 0 || !bub || !this.simulating || this.levelWon || this.levelFailed) return null;
        const b = this.ball;
        this.activeBubbleIdx = -1;
        this.activeBubbleTimer = 0;
        this.bubbleFlash[bi] = 1.0;
        // Crisp joyful release pop impulse while preserving horizontal flow
        b.vy = manual ? Math.min(b.vy, -135) : Math.min(b.vy, -88);
        if (bub.driftX !== undefined && Math.abs(b.vx) < Math.abs(bub.driftX) * 0.9) {
            b.vx = bub.driftX;
        }
        this.stallTimer = 0;
        this.confinedTimer = 0;
        this.registerTrick(manual ? '指尖破泡' : '云泡破空', 160);
        return { idx: bi, x: b.x, y: b.y, color: bub.color ?? '#38BDF8', manual: manual || undefined };
    }

    /** Registers a stylish trick into the live Combo Escalation Engine (×1..×10) & Victory Trick Breakdown! */
    public registerTrick(label: string, basePts: number): { combo: number; points: number } {
        this.comboCount = Math.min(25, this.comboCount + 1);
        if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
        this.comboTimer = 3.6;
        const mult = Math.min(10, this.comboCount);
        const points = Math.round(basePts * mult);
        this.trickScore += points;
        if (label && this.trickLog[this.trickLog.length - 1] !== label) {
            this.trickLog.push(label);
            if (this.trickLog.length > 6) this.trickLog.shift();
        }
        return { combo: this.comboCount, points };
    }

    public getActiveCloneCount(): number {
        let n = 0;
        for (const c of this.clones) if (c.active) n++;
        return n;
    }

    private _rechargeStarHop(amount = 1): void {
        this.starHopCharges = Math.min(this.maxStarHopCharges, this.starHopCharges + amount);
    }

    /**
     * Active Mid-Flight Skill: Quick-tap Star-Hop (星闪微跃)!
     * Gives Buddy a crisp upward-biased rainbow puff impulse (1 charge per flight, recharged by toys & shatters).
     * Never called by deterministic solver so 100% of levels stay purely draw-solvable!
     */
    public tryTriggerStarHop(tapX?: number, tapY?: number): { x: number; y: number; vx: number; vy: number } | null {
        if (
            !this.isMidFlightAssistAllowed() ||
            !this.simulating ||
            this.levelWon ||
            this.levelFailed ||
            !this.ball.alive ||
            this.activeCannonIdx >= 0 ||
            this.starHopCharges <= 0 ||
            this.starHopCooldown > 0
        ) {
            return null;
        }
        const b = this.ball;
        this.starHopCharges--;
        this.starHopCooldown = 0.22;
        let dirHint =
            tapX !== undefined && Math.abs(tapX - b.x) > 24
                ? Math.sign(tapX - b.x)
                : Math.abs(b.vx) > 20
                  ? Math.sign(b.vx)
                  : Math.sign(this.spec.launchVx ?? 32) || 1;
        // R26: Gentle Star-Hop mobile aim assist — when tapping neutrally (or Star-Hop pill), bias subtly toward nearest uncollected star or Goal Planet!
        if (tapX === undefined || Math.abs(tapX - b.x) <= 24) {
            let bestTargetX: number | null = null;
            let bestDist = 340;
            for (const st of this.stars) {
                if (st.collected) continue;
                const d = Math.hypot(st.x - b.x, st.y - b.y);
                if (d < bestDist && d > 18) {
                    bestDist = d;
                    bestTargetX = st.x;
                }
            }
            if (bestTargetX === null) {
                const goal = this.spec.planets.find((p) => p.isGoal);
                if (goal && Math.abs(goal.x - b.x) > 28) bestTargetX = goal.x;
            }
            if (bestTargetX !== null && Math.abs(bestTargetX - b.x) > 28) {
                dirHint = Math.sign(bestTargetX - b.x);
            }
        }
        if (this.gravitySign > 0) {
            b.vy = Math.min(b.vy - 215, -315);
        } else {
            b.vy = Math.max(b.vy + 215, 315);
        }
        b.vx = Math.max(-880, Math.min(880, b.vx + dirHint * 92));
        if (tapY !== undefined && Math.abs(tapY - b.y) > 45) {
            b.vy += Math.sign(tapY - b.y) * 28;
        }
        b.overdrive = Math.min(1, b.overdrive + 0.22);
        this.stallTimer = 0;
        this.confinedTimer = 0;
        this.registerTrick('星闪微跃', 120);
        return { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    }

    public getParInkRatio(): number {
        if (this.spec.parInkRatio !== undefined) return this.spec.parInkRatio;
        if (this.playMode === 'endless') {
            const tierApprox =
                this.endlessStage <= 3
                    ? 1
                    : this.endlessStage <= 7
                      ? 2
                      : this.endlessStage <= 12
                        ? 3
                        : this.endlessStage <= 19
                          ? 4
                          : 5;
            return Math.max(0.25, ORBIT_PAR_INK_RATIO - (tierApprox - 1) * 0.035);
        }
        return ORBIT_PAR_INK_RATIO;
    }

    public isParInkEarned(): boolean {
        return Math.max(0, this.spec.inkBudget - this.getUsedInk()) / Math.max(1, this.spec.inkBudget) >= this.getParInkRatio();
    }

    /** Gentle 2-pass Laplacian smoothing so hand-drawn bridges become silky curves (R19: protects short quick-flick pads from shrinking!). */
    public smoothStroke(stroke: InkStroke): void {
        if (stroke.points.length < 4) return;
        // R19: Preserve crisp width & angle on short quick-flick trampoline/bridge pads (< 48px) with 1 gentle pass instead of 2!
        const passes = stroke.length < 48 ? 1 : 2;
        const wNeighbor = stroke.length < 48 ? 0.14 : 0.22;
        const wCenter = 1 - wNeighbor * 2;
        for (let pass = 0; pass < passes; pass++) {
            const pts = stroke.points;
            const next: Vec2[] = [{ x: pts[0].x, y: pts[0].y }];
            for (let i = 1; i < pts.length - 1; i++) {
                next.push({
                    x: pts[i - 1].x * wNeighbor + pts[i].x * wCenter + pts[i + 1].x * wNeighbor,
                    y: pts[i - 1].y * wNeighbor + pts[i].y * wCenter + pts[i + 1].y * wNeighbor,
                });
            }
            next.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
            if (this.doesPolylineTouchNoDrawZone(next, 2) >= 0) break;
            stroke.points = next;
        }
        let len = 0;
        const finalPts = stroke.points;
        for (let i = 0; i < finalPts.length - 1; i++) {
            len += Math.hypot(finalPts[i + 1].x - finalPts[i].x, finalPts[i + 1].y - finalPts[i].y);
        }
        stroke.length = len;
        stroke.cost = len * INK_COST_MULT[stroke.kind];
    }

    public getUsedInk(): number {
        let sum = 0;
        for (const s of this.strokes) sum += s.cost;
        return sum;
    }

    public getEffectiveInkBudget(): number {
        return this.spec.inkBudget + this.adBonusInk;
    }

    public getRemainingInk(): number {
        return Math.max(0, this.spec.inkBudget + this.adBonusInk + this.bonusInkEarned - this.getUsedInk());
    }

    /** Grants extra ink for the current stage (e.g. +35% after Rewarded Video Ad) without altering base PAR threshold. */
    public grantAdBonusInk(frac = 0.35): number {
        const added = Math.max(80, Math.round(this.spec.inkBudget * frac));
        this.adBonusInk += added;
        return added;
    }

    /** Safely unlocks the next campaign stage after Rewarded Skip without forging stars or PAR crowns. */
    public unlockCampaignLevelForSkip(nextIdx: number): void {
        const clamped = Math.max(0, Math.min(ORBIT_LEVELS.length - 1, Math.floor(nextIdx)));
        if (clamped > this.highestUnlockedLevel) {
            this.highestUnlockedLevel = clamped;
            this._saveProgress();
        }
    }

    /** Returns true when `kind` is permitted by the current stage's optional `allowedInks` constraint. */
    public isInkAllowed(kind: InkKind): boolean {
        const allowed = this.spec.allowedInks;
        if (!allowed || allowed.length === 0) return true;
        return allowed.includes(kind);
    }

    /** True when mid-flight Star-Hop, Bullet-Time live rescue & Guts Shield are permitted on this stage. */
    public isMidFlightAssistAllowed(): boolean {
        return !this.spec.noMidFlightAssist;
    }

    /** Optional per-stage stroke limit (null when unlimited). */
    public getMaxStrokes(): number | null {
        const m = this.spec.maxStrokes;
        return m !== undefined && m > 0 ? Math.floor(m) : null;
    }

    /** Remaining strokes available before hitting maxStrokes (null when unlimited). */
    public getRemainingStrokes(): number | null {
        const max = this.getMaxStrokes();
        if (max === null) return null;
        return Math.max(0, max - this.strokes.length);
    }

    /** Returns index of the No-Draw Zone containing (x, y) (with optional border padding), or -1. */
    public isPointInNoDrawZone(x: number, y: number, pad = 4): number {
        const zones = this.spec.noDrawZones;
        if (!zones || zones.length === 0) return -1;
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            if (x >= z.x - pad && x <= z.x + z.w + pad && y >= z.y - pad && y <= z.y + z.h + pad) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Exact Liang-Barsky slab intersection test against all No-Draw Zones so fast swipes can NEVER tunnel across!
     * Returns earliest hit fraction `t` in [0, 1] and hit zone index.
     */
    public clipSegmentBeforeNoDrawZones(
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        pad = 4
    ): { hit: boolean; t: number; zoneIdx: number } {
        const zones = this.spec.noDrawZones;
        if (!zones || zones.length === 0) return { hit: false, t: 1, zoneIdx: -1 };
        const dx = x1 - x0;
        const dy = y1 - y0;
        let bestT = 2;
        let bestIdx = -1;
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            const minX = z.x - pad;
            const maxX = z.x + z.w + pad;
            const minY = z.y - pad;
            const maxY = z.y + z.h + pad;
            let tMin = 0;
            let tMax = 1;
            let inside = true;
            if (Math.abs(dx) < 1e-6) {
                if (x0 < minX || x0 > maxX) inside = false;
            } else {
                const invX = 1 / dx;
                let tx1 = (minX - x0) * invX;
                let tx2 = (maxX - x0) * invX;
                if (tx1 > tx2) {
                    const tmp = tx1;
                    tx1 = tx2;
                    tx2 = tmp;
                }
                tMin = Math.max(tMin, tx1);
                tMax = Math.min(tMax, tx2);
                if (tMin > tMax) inside = false;
            }
            if (inside) {
                if (Math.abs(dy) < 1e-6) {
                    if (y0 < minY || y0 > maxY) inside = false;
                } else {
                    const invY = 1 / dy;
                    let ty1 = (minY - y0) * invY;
                    let ty2 = (maxY - y0) * invY;
                    if (ty1 > ty2) {
                        const tmp = ty1;
                        ty1 = ty2;
                        ty2 = tmp;
                    }
                    tMin = Math.max(tMin, ty1);
                    tMax = Math.min(tMax, ty2);
                    if (tMin > tMax) inside = false;
                }
            }
            if (inside && tMin >= 0 && tMin <= 1 && tMin < bestT) {
                bestT = tMin;
                bestIdx = i;
            }
        }
        return bestIdx >= 0 ? { hit: true, t: bestT, zoneIdx: bestIdx } : { hit: false, t: 1, zoneIdx: -1 };
    }

    /** Returns hit zone index if any point or segment of `points` enters a No-Draw Zone, or -1 if completely clear. */
    public doesPolylineTouchNoDrawZone(points: readonly Vec2[], pad = 3): number {
        const zones = this.spec.noDrawZones;
        if (!zones || zones.length === 0 || points.length === 0) return -1;
        for (let i = 0; i < points.length; i++) {
            const z = this.isPointInNoDrawZone(points[i].x, points[i].y, pad);
            if (z >= 0) return z;
            if (i + 1 < points.length) {
                const clip = this.clipSegmentBeforeNoDrawZones(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, pad);
                if (clip.hit) return clip.zoneIdx;
            }
        }
        return -1;
    }

    /** Compact HUD rule badge surfacing active constraints (brush lock, stroke limit, pure hand-drawn, no-draw). */
    public getConstraintBadge(): { zh: string; en: string; accent: string; bg: string } | null {
        const allowed = this.spec.allowedInks;
        const maxSt = this.getMaxStrokes();
        const pureNoAssist = !this.isMidFlightAssistAllowed();
        const hasNoDraw = (this.spec.noDrawZones?.length ?? 0) > 0;

        const zhParts: string[] = [];
        const enParts: string[] = [];
        let accent = '#6D28D9';
        let bg = '#F5F3FF';

        if (allowed && allowed.length > 0 && allowed.length < 4) {
            if (allowed.length === 1 && allowed[0] === 'normal') {
                zhParts.push('纯彩虹桥');
                enParts.push('BRIDGE ONLY');
                accent = '#4338CA';
                bg = '#EEF2FF';
            } else if (!allowed.includes('boost') && !allowed.includes('magnet')) {
                zhParts.push('禁加速');
                enParts.push('NO BOOST');
                accent = '#BE185D';
                bg = '#FDF2F8';
            } else if (!allowed.includes('boost')) {
                zhParts.push('禁加速');
                enParts.push('NO BOOST');
                accent = '#0F766E';
                bg = '#F0FDFA';
            }
        }
        if (maxSt !== null) {
            const usedSt = this.strokes.length;
            zhParts.push(usedSt > 0 ? `笔 ${usedSt}/${maxSt}` : `限${maxSt}笔`);
            enParts.push(usedSt > 0 ? `${usedSt}/${maxSt} STR` : `${maxSt} STROKES`);
            if (zhParts.length === 1) {
                accent = usedSt >= maxSt ? '#DC2626' : '#B45309';
                bg = usedSt >= maxSt ? '#FEF2F2' : '#FFFBEB';
            }
        }
        if (pureNoAssist && zhParts.length < 2) {
            zhParts.push('禁救场');
            enParts.push('PURE');
            if (zhParts.length === 1) {
                accent = '#DC2626';
                bg = '#FEF2F2';
            }
        }
        if (hasNoDraw && zhParts.length < 2) {
            zhParts.push('禁画区');
            enParts.push('NO-DRAW');
            if (zhParts.length === 1) {
                accent = '#7C3AED';
                bg = '#F5F3FF';
            }
        }
        if (zhParts.length === 0) return null;
        return {
            zh: zhParts.slice(0, 2).join(' · '),
            en: enParts.slice(0, 2).join(' · '),
            accent,
            bg,
        };
    }

    /** True when player cleared 3/3 stars using ONLY pure physics brushes (normal/bounce — zero boost/magnet!). */
    public isPurePhysicsClear(): boolean {
        if (this.getCollectedStarCount() < Math.max(1, this.stars.length)) return false;
        for (const st of this.strokes) {
            if (st.kind === 'boost' || st.kind === 'magnet') return false;
        }
        return true;
    }

    public setBrush(kind: InkKind): void {
        if (!this.isInkAllowed(kind)) return;
        this.inkKind = kind;
        this.tool = 'draw';
    }

    public startStroke(x: number, y: number, kindOverride?: InkKind, allowMidFlight = false): InkStroke | null {
        this.lastDrawBlockReason = 'none';
        this.lastBlockedZoneIdx = -1;
        if (this.levelWon || this.levelFailed) return null;
        if (this.simulating) {
            if (!allowMidFlight) return null;
            if (!this.isMidFlightAssistAllowed()) {
                this.lastDrawBlockReason = 'midflight_locked';
                return null;
            }
        }
        const maxSt = this.getMaxStrokes();
        if (maxSt !== null && this.strokes.length >= maxSt) {
            this.lastDrawBlockReason = 'stroke_limit';
            return null;
        }
        if (this.getRemainingInk() < 12) {
            this.lastDrawBlockReason = 'ink';
            return null;
        }
        const kind = kindOverride ?? this.inkKind;
        if (!this.isInkAllowed(kind)) {
            this.lastDrawBlockReason = 'brush';
            return null;
        }
        const hitZone = this.isPointInNoDrawZone(x, y, 4);
        if (hitZone >= 0) {
            this.lastDrawBlockReason = 'nodraw';
            this.lastBlockedZoneIdx = hitZone;
            return null;
        }
        this._pushUndoSnapshot();
        const isLive = this.simulating && allowMidFlight;
        if (isLive) this.usedLiveDrawThisRun = true;
        const stroke: InkStroke = {
            points: [{ x, y }],
            kind,
            color: INK_COLORS[kind],
            length: 0,
            cost: 0,
            isLive,
            isLiveRescue: isLive,
            createdSimTime: isLive ? this.simTime : undefined,
        };
        this.strokes.push(stroke);
        return stroke;
    }

    /** Aborts a tiny (<2-point) stroke without polluting Undo history. */
    public abortStroke(stroke: InkStroke): void {
        const idx = this.strokes.lastIndexOf(stroke);
        if (idx >= 0) {
            this.strokes.splice(idx, 1);
            if (this._undoHistory.length > 0) this._undoHistory.pop();
        }
    }

    public extendStroke(stroke: InkStroke, x: number, y: number): boolean {
        const last = stroke.points[stroke.points.length - 1];
        const dx = x - last.x;
        const dy = y - last.y;
        const totalLen = Math.hypot(dx, dy);
        // Ultra-responsive 4px sampling step so short mobile bounce pads & tight curves NEVER drop!
        if (totalLen < 4) return false;
        const mult = INK_COST_MULT[stroke.kind];
        const remInk = this.getRemainingInk();
        const maxAllowedLen = remInk / mult;
        if (maxAllowedLen < 1) {
            this.lastDrawBlockReason = 'ink';
            return false;
        }

        // Clamp final segment cleanly to exact remaining ink budget & No-Draw Storm Zone boundary!
        let drawLen = Math.min(totalLen, maxAllowedLen);
        let clampedByInk = drawLen < totalLen;
        let targetX = last.x + (dx / totalLen) * drawLen;
        let targetY = last.y + (dy / totalLen) * drawLen;

        const clip = this.clipSegmentBeforeNoDrawZones(last.x, last.y, targetX, targetY, 4);
        if (clip.hit) {
            this.lastDrawBlockReason = 'nodraw';
            this.lastBlockedZoneIdx = clip.zoneIdx;
            const safeT = Math.max(0, clip.t - 0.015);
            drawLen *= safeT;
            clampedByInk = false;
            if (drawLen < 2.2) return false;
            targetX = last.x + (dx / totalLen) * drawLen;
            targetY = last.y + (dy / totalLen) * drawLen;
        }

        const subSteps = Math.max(1, Math.ceil(drawLen / 16));
        for (let s = 1; s <= subSteps; s++) {
            const t = s / subSteps;
            stroke.points.push({
                x: last.x + (targetX - last.x) * t,
                y: last.y + (targetY - last.y) * t,
            });
        }
        stroke.length += drawLen;
        stroke.cost += clampedByInk ? remInk : drawLen * mult;
        return true;
    }

    public findStrokeIndexNear(x: number, y: number, radius = 28): number {
        for (let i = this.strokes.length - 1; i >= 0; i--) {
            const pts = this.strokes[i].points;
            for (let j = 0; j < pts.length - 1; j++) {
                const d = pointToSegmentDistanceInto(x, y, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y, this._segOut).dist;
                if (d <= radius) return i;
            }
        }
        return -1;
    }

    /** Returns percentage of base ink budget spent by player strokes (0..100). */
    public getInkUsedPct(): number {
        const budget = Math.max(1, this.spec.inkBudget);
        let used = 0;
        for (const st of this.strokes) {
            if (!st.isLiveRescue) used += st.cost;
        }
        return Math.max(0, Math.min(100, Math.round((used / budget) * 100)));
    }

    /** True when the player cleared with 3/3 stars using at most ONE non-rescue stroke (One-Stroke Master!). */
    public isOneStrokeClear(): boolean {
        let count = 0;
        for (const st of this.strokes) {
            if (!st.isLiveRescue) count++;
        }
        return count <= 1 && this.getCollectedStarCount() >= Math.max(1, this.stars.length);
    }

    public eraseNear(x: number, y: number, radius = 28): boolean {
        if (this.simulating) return false;
        const idx = this.findStrokeIndexNear(x, y, radius);
        if (idx >= 0) {
            this._pushUndoSnapshot();
            this.strokes.splice(idx, 1);
            return true;
        }
        return false;
    }

    /**
     * Precision partial segment eraser: carves out ONLY the region inside `(x, y, radius)`,
     * splitting long bridges into clean surviving sub-strokes and refunding exact erased ink!
     */
    public eraseSegmentNear(x: number, y: number, radius = 28, pushUndo = true): boolean {
        if (this.simulating) return false;
        const r2 = radius * radius;
        let changed = false;
        const nextStrokes: InkStroke[] = [];
        let undoPushed = false;

        const clipSegmentOutsideCircle = (a: Vec2, b: Vec2): [Vec2, Vec2][] => {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len2 = dx * dx + dy * dy;
            if (len2 < 1e-6) {
                const da2 = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y);
                return da2 > r2 ? [[a, b]] : [];
            }
            const fx = a.x - x;
            const fy = a.y - y;
            const B = 2 * (fx * dx + fy * dy);
            const C = fx * fx + fy * fy - r2;
            const disc = B * B - 4 * len2 * C;
            if (disc <= 0) {
                return C > 0 ? [[a, b]] : [];
            }
            const sq = Math.sqrt(disc);
            const t1 = (-B - sq) / (2 * len2);
            const t2 = (-B + sq) / (2 * len2);
            if (t2 <= 0 || t1 >= 1) {
                return [[a, b]];
            }
            const out: [Vec2, Vec2][] = [];
            if (t1 > 0.001) {
                out.push([a, { x: a.x + dx * t1, y: a.y + dy * t1 }]);
            }
            if (t2 < 0.999) {
                out.push([{ x: a.x + dx * t2, y: a.y + dy * t2 }, b]);
            }
            return out;
        };

        for (let i = 0; i < this.strokes.length; i++) {
            const st = this.strokes[i];
            const pts = st.points;
            let hitThisStroke = false;
            for (let j = 0; j < pts.length - 1; j++) {
                if (pointToSegmentDistanceInto(x, y, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y, this._segOut).dist <= radius) {
                    hitThisStroke = true;
                    break;
                }
            }
            if (!hitThisStroke) {
                nextStrokes.push(st);
                continue;
            }
            if (pushUndo && !undoPushed) {
                this._pushUndoSnapshot();
                undoPushed = true;
            }
            changed = true;
            const pieces: Vec2[][] = [];
            let cur: Vec2[] = [];
            for (let j = 0; j < pts.length - 1; j++) {
                const kept = clipSegmentOutsideCircle(pts[j], pts[j + 1]);
                if (kept.length === 0) {
                    if (cur.length >= 2) pieces.push(cur);
                    cur = [];
                } else {
                    for (let k = 0; k < kept.length; k++) {
                        const [p0, p1] = kept[k];
                        if (cur.length === 0) {
                            cur.push({ x: p0.x, y: p0.y }, { x: p1.x, y: p1.y });
                        } else {
                            const tail = cur[cur.length - 1];
                            if (Math.hypot(p0.x - tail.x, p0.y - tail.y) <= 2.5) {
                                if (Math.hypot(p1.x - tail.x, p1.y - tail.y) > 0.5) {
                                    cur.push({ x: p1.x, y: p1.y });
                                }
                            } else {
                                if (cur.length >= 2) pieces.push(cur);
                                cur = [{ x: p0.x, y: p0.y }, { x: p1.x, y: p1.y }];
                            }
                        }
                    }
                }
            }
            if (cur.length >= 2) pieces.push(cur);

            const mult = INK_COST_MULT[st.kind];
            for (const piece of pieces) {
                let len = 0;
                for (let j = 1; j < piece.length; j++) {
                    len += Math.hypot(piece[j].x - piece[j - 1].x, piece[j].y - piece[j - 1].y);
                }
                if (len >= 22) {
                    nextStrokes.push({
                        points: piece,
                        kind: st.kind,
                        color: st.color,
                        length: len,
                        cost: len * mult,
                        isLive: st.isLive,
                        isLiveRescue: st.isLiveRescue,
                        createdSimTime: st.createdSimTime,
                    });
                }
            }
        }
        if (changed) {
            this.strokes = nextStrokes;
        }
        return changed;
    }

    /**
     * QuickShape hold-to-snap: snaps a freehand stroke cleanly into a razor-straight bridge/ramp
     * or silky quadratic arc while respecting ink budget and Buddy's collision-free safety zone.
     */
    public trySnapStrokeQuickShape(
        stroke: InkStroke,
        safeCenter: Vec2,
        safeRadius: number
    ): { kind: 'line' | 'arc'; signedBulge: number } | null {
        const pts = stroke.points;
        if (pts.length < 4 || stroke.length < 42) return null;
        const p0 = pts[0];
        const p1 = pts[pts.length - 1];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const chordLen = Math.hypot(dx, dy);
        if (chordLen < 34) return null;
        const ux = dx / chordLen;
        const uy = dy / chordLen;
        const nx = -uy;
        const ny = ux;

        let maxAbsDev = 0;
        let peakSignedDev = 0;
        let posCount = 0;
        let negCount = 0;
        for (let i = 1; i < pts.length - 1; i++) {
            const rx = pts[i].x - p0.x;
            const ry = pts[i].y - p0.y;
            const signedD = rx * nx + ry * ny;
            const absD = Math.abs(signedD);
            if (absD > maxAbsDev) {
                maxAbsDev = absD;
                peakSignedDev = signedD;
            }
            if (signedD > 3) posCount++;
            else if (signedD < -3) negCount++;
        }

        const devRatio = maxAbsDev / chordLen;
        let shapeKind: 'line' | 'arc' | null = null;
        let signedBulge = 0;
        if (devRatio <= 0.145) {
            shapeKind = 'line';
            signedBulge = 0;
        } else if (devRatio <= 0.44) {
            const totalSide = posCount + negCount;
            const domRatio = totalSide > 0 ? Math.max(posCount, negCount) / totalSide : 0;
            if (domRatio >= 0.72) {
                shapeKind = 'arc';
                signedBulge = peakSignedDev;
            }
        }
        if (!shapeKind) return null;

        const mult = INK_COST_MULT[stroke.kind];
        const budgetWithoutThis = Math.max(stroke.cost, this.getRemainingInk() + stroke.cost);
        const built = this.buildQuickShapePoints(p0, p1, shapeKind, signedBulge);
        const newCost = built.length * mult;
        if (newCost > budgetWithoutThis + 0.5) return null;
        for (let i = 1; i < built.points.length; i++) {
            const d = pointToSegmentDistance(
                safeCenter.x,
                safeCenter.y,
                built.points[i - 1].x,
                built.points[i - 1].y,
                built.points[i].x,
                built.points[i].y
            ).dist;
            if (d < safeRadius - 1.5) return null;
        }
        if (this.doesPolylineTouchNoDrawZone(built.points, 3) >= 0) return null;
        stroke.points = built.points;
        stroke.length = built.length;
        stroke.cost = Math.min(budgetWithoutThis, newCost);
        return { kind: shapeKind, signedBulge };
    }

    /** Builds uniformly sampled points for a QuickShape straight bridge or silky quadratic arc. */
    public buildQuickShapePoints(
        p0: Vec2,
        p1: Vec2,
        kind: 'line' | 'arc',
        signedBulge: number
    ): { points: Vec2[]; length: number } {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const chordLen = Math.max(1, Math.hypot(dx, dy));
        const subSteps = Math.max(3, Math.ceil((chordLen + Math.abs(signedBulge) * 1.4) / 14));
        const points: Vec2[] = [];
        if (kind === 'line' || Math.abs(signedBulge) < 2) {
            for (let s = 0; s <= subSteps; s++) {
                const f = s / subSteps;
                points.push({ x: p0.x + dx * f, y: p0.y + dy * f });
            }
        } else {
            const nx = -dy / chordLen;
            const ny = dx / chordLen;
            const mx = (p0.x + p1.x) * 0.5 + nx * signedBulge * 1.9;
            const my = (p0.y + p1.y) * 0.5 + ny * signedBulge * 1.9;
            for (let s = 0; s <= subSteps; s++) {
                const t = s / subSteps;
                const u = 1 - t;
                points.push({
                    x: u * u * p0.x + 2 * u * t * mx + t * t * p1.x,
                    y: u * u * p0.y + 2 * u * t * my + t * t * p1.y,
                });
            }
        }
        let length = 0;
        for (let i = 1; i < points.length; i++) {
            length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
        }
        return { points, length };
    }

    public undoStroke(): boolean {
        if (this.simulating) return false;
        if (this._undoHistory.length > 0) {
            const prev = this._undoHistory.pop()!;
            this._redoHistory.push(this.strokes.slice());
            if (this._redoHistory.length > 40) this._redoHistory.shift();
            this.strokes = prev;
            return true;
        }
        if (this.strokes.length === 0) return false;
        this._redoHistory.push(this.strokes.slice());
        if (this._redoHistory.length > 40) this._redoHistory.shift();
        this.strokes.pop();
        return true;
    }

    public redoStroke(): boolean {
        if (this.simulating || this._redoHistory.length === 0) return false;
        const next = this._redoHistory[this._redoHistory.length - 1];
        let totalCost = 0;
        for (const s of next) totalCost += s.cost;
        if (totalCost > this.getEffectiveInkBudget() + 0.5) return false;
        this._redoHistory.pop();
        this._undoHistory.push(this.strokes.slice());
        if (this._undoHistory.length > 40) this._undoHistory.shift();
        this.strokes = next;
        return true;
    }

    /** Immediate, 100% deterministic launch for simulation & headless tests. */
    public launch(): void {
        this.resetBall(false);
        this.simulating = true;
        // Gentle initial nudge so tilted ramp rolls immediately & smoothly (mirrored stages roll left!)
        this.ball.vx = this.spec.launchVx ?? 32;
    }

    public togglePlay(): boolean {
        if (this.simulating) {
            this.resetBall(true);
            return false;
        }
        this.launch();
        return true;
    }

    /** Advances purely visual per-stroke bounce flash, wet-ink drying glaze & elastic plucked-string springs. */
    public stepStrokeSprings(dt: number): void {
        for (const st of this.strokes) {
            if (st.bounceFlash && st.bounceFlash > 0) {
                st.bounceFlash = Math.max(0, st.bounceFlash - dt * 3.8);
            }
            if (st.dryTimer && st.dryTimer > 0) {
                st.dryTimer = Math.max(0, st.dryTimer - dt);
            }
            if (st.wobbleAmp && st.wobbleAmp > 0) {
                const freq = st.kind === 'bounce' ? 38 : st.kind === 'boost' ? 31 : 28;
                const damp = st.kind === 'bounce' ? 5.2 : 6.8;
                st.wobblePhase = (st.wobblePhase ?? 0) + dt * freq;
                st.wobbleAmp *= Math.exp(-damp * dt);
                if (st.wobbleAmp < 0.05) st.wobbleAmp = 0;
            }
        }
    }

    public getCollectedStarCount(): number {
        let c = 0;
        for (const s of this.stars) if (s.collected) c++;
        return c;
    }

    /**
     * Pure non-mutating shadow simulation of flight from ballStart!
     * Uses `persistProgress: false` so previews NEVER read or write localStorage.
     * Optionally previews a smoothed clone of `activeStroke` during drag so aim matches release 100%!
     * Returns points, bounce impact diamonds, star/switch hits, stall state, win/crash & near-crystal arrival times!
     */
    public computePreviewData(maxSteps = 320, activeStroke?: InkStroke | null): PreviewData {
        if (maxSteps <= 0) {
            return {
                points: [],
                bouncePoints: [],
                starHits: [],
                switchHits: [],
                willWin: false,
                willCrash: false,
                willStall: false,
            };
        }
        if (!_previewScratch) {
            _previewScratch = new RainbowOrbitModel({ persistProgress: false });
        }
        const shadow = _previewScratch;
        shadow.levelIndex = this.levelIndex;
        shadow.customSpec = this.customSpec;
        shadow.playMode = this.playMode;
        shadow.endlessStage = this.endlessStage;
        shadow.dailyDateKey = this.dailyDateKey;
        shadow.solutionHint = null;
        shadow.hintRevealed = false;
        shadow.ghostTrail = [];
        shadow.lastCrashPos = null;
        // Clone stroke wrappers (and smooth a deep copy of activeStroke during drag so preview matches release!)
        shadow.strokes = this.strokes.map((s) => {
            if (activeStroke && s === activeStroke && s.points.length >= 4) {
                const clone: InkStroke = {
                    ...s,
                    points: s.points.map((p) => ({ x: p.x, y: p.y })),
                };
                shadow.smoothStroke(clone);
                return clone;
            }
            return { ...s };
        });
        shadow.resetBall(false);
        shadow.enableGutsShield = false;
        shadow.simulating = true;
        shadow.ball.vx = shadow.spec.launchVx ?? 32;

        const points: Vec2[] = [{ x: shadow.ball.x, y: shadow.ball.y }];
        const bouncePoints: Vec2[] = [];
        let willWin = false;
        let willCrash = false;
        let willStall = false;
        let crashPos: Vec2 | undefined;
        let crashTime: number | undefined;

        const crystals = shadow.spec.crystals;
        const bestRailDist = crystals.map(() => Infinity);
        const bestRailTime = crystals.map(() => -1);

        for (let i = 0; i < maxSteps; i++) {
            const ev = shadow.stepPhysics(ORBIT_FIXED_DT);
            points.push({ x: shadow.ball.x, y: shadow.ball.y });

            // Track closest approach of Buddy's preview path to each moving crystal's patrol rail
            for (let ci = 0; ci < crystals.length; ci++) {
                const cr = crystals[ci];
                if (!cr.ampX && !cr.ampY) continue;
                const ax = cr.ampX ?? 0;
                const ay = cr.ampY ?? 0;
                const d = pointToSegmentDistanceInto(
                    shadow.ball.x,
                    shadow.ball.y,
                    cr.x - ax,
                    cr.y - ay,
                    cr.x + ax,
                    cr.y + ay,
                    shadow._segOut
                ).dist;
                if (d < bestRailDist[ci]) {
                    bestRailDist[ci] = d;
                    bestRailTime[ci] = shadow.simTime;
                }
            }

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
                crashTime = shadow.simTime;
                break;
            }
            if (shadow.isStalled) {
                willStall = true;
            }
        }
        const starHits: number[] = [];
        for (let i = 0; i < shadow.stars.length; i++) {
            if (shadow.stars[i].collected) starHits.push(i);
        }
        const switchHits: number[] = [];
        for (let i = 0; i < shadow.gateUnlocked.length; i++) {
            if (shadow.gateUnlocked[i]) switchHits.push(i);
        }
        let nearCrystalTimes: Record<number, number> | undefined;
        for (let ci = 0; ci < crystals.length; ci++) {
            const cr = crystals[ci];
            if (!cr.ampX && !cr.ampY) continue;
            if (bestRailTime[ci] >= 0 && bestRailDist[ci] < cr.radius + ORBIT_BALL_RADIUS + 58) {
                if (!nearCrystalTimes) nearCrystalTimes = {};
                nearCrystalTimes[ci] = bestRailTime[ci];
            }
        }
        shadow.strokes = [];
        shadow.customSpec = null;
        return {
            points,
            bouncePoints,
            starHits,
            switchHits,
            willWin,
            willCrash,
            willStall: !willWin && !willCrash && willStall,
            crashPos,
            crashTime,
            nearCrystalTimes,
        };
    }

    public computePreviewTrail(maxSteps = 44): Vec2[] {
        return this.computePreviewData(maxSteps).points;
    }

    /** Real-time Bullet-Time shadow trajectory starting from Buddy's CURRENT live mid-air position & momentum! */
    public computeMidFlightPreviewData(maxSteps = 105, activeStroke?: InkStroke | null): PreviewData {
        if (!this.simulating || this.levelWon || this.levelFailed || maxSteps <= 0) {
            return {
                points: [],
                bouncePoints: [],
                starHits: [],
                switchHits: [],
                willWin: false,
                willCrash: false,
                willStall: false,
            };
        }
        if (!_previewScratch) {
            _previewScratch = new RainbowOrbitModel({ persistProgress: false });
        }
        const shadow = _previewScratch;
        shadow.levelIndex = this.levelIndex;
        shadow.customSpec = this.customSpec;
        shadow.playMode = this.playMode;
        shadow.endlessStage = this.endlessStage;
        shadow.dailyDateKey = this.dailyDateKey;
        shadow.solutionHint = null;
        shadow.hintRevealed = false;
        shadow.ghostTrail = [];
        shadow.lastCrashPos = null;
        shadow.strokes = this.strokes.map((s) => {
            if (activeStroke && s === activeStroke && s.points.length >= 4) {
                const clone: InkStroke = {
                    ...s,
                    points: s.points.map((p) => ({ x: p.x, y: p.y })),
                };
                shadow.smoothStroke(clone);
                return clone;
            }
            return { ...s };
        });
        shadow.resetBall(false);
        shadow.enableGutsShield = false;
        shadow.simulating = true;
        shadow.simTime = this.simTime;
        shadow.gravitySign = this.gravitySign;
        shadow.bonusInkEarned = this.bonusInkEarned;
        shadow.adBonusInk = this.adBonusInk;
        shadow.ball = {
            ...this.ball,
            trail: [],
        };
        shadow.stars = this.stars.map((s) => ({ ...s }));
        shadow.gateUnlocked = this.gateUnlocked.slice();
        shadow.brokenCrystals = this.brokenCrystals.slice();
        shadow.crystalGrazed = this.crystalGrazed.slice();
        shadow.bumperCooldown = this.bumperCooldown.slice();
        shadow.ringCooldown = this.ringCooldown.slice();
        shadow.flipCooldown = this.flipCooldown.slice();
        shadow.cannonCooldown = this.cannonCooldown.slice();
        shadow.splitterUsed = this.splitterUsed.slice();
        shadow.bombDetonated = this.bombDetonated.slice();
        shadow.bombFuseTimer = this.bombFuseTimer.slice();
        shadow.bubbleUsed = this.bubbleUsed.slice();
        shadow.activeBubbleIdx = this.activeBubbleIdx;
        shadow.activeBubbleTimer = this.activeBubbleTimer;
        shadow.spinnerAngles = this.spinnerAngles.slice();
        shadow.spinnerPrevAngles = this.spinnerPrevAngles.slice();
        shadow.spinnerCooldown = this.spinnerCooldown.slice();
        for (let ci = 0; ci < shadow.clones.length; ci++) {
            const src = this.clones[ci];
            const dst = shadow.clones[ci];
            dst.active = src.active;
            dst.x = src.x;
            dst.y = src.y;
            dst.prevX = src.prevX;
            dst.prevY = src.prevY;
            dst.vx = src.vx;
            dst.vy = src.vy;
            dst.rot = src.rot;
            dst.overdrive = src.overdrive;
            dst.portalCooldown = src.portalCooldown;
            dst.trail.length = 0;
        }
        shadow.activeCannonIdx = this.activeCannonIdx;
        shadow.cannonHoldTimer = this.cannonHoldTimer;
        shadow.cannonAngle = this.cannonAngle;
        shadow.seesawStates = this.seesawStates.map((s) => ({ ...s }));
        shadow.boulderStates = this.boulderStates.map((b) => ({ ...b }));
        shadow.twinState = this.twinState ? { ...this.twinState, trail: [] } : null;
        shadow.heroWaitingForTwin = this.heroWaitingForTwin;

        const points: Vec2[] = [{ x: shadow.ball.x, y: shadow.ball.y }];
        const bouncePoints: Vec2[] = [];
        let willWin = false;
        let willCrash = false;
        let crashPos: Vec2 | undefined;

        for (let i = 0; i < maxSteps; i++) {
            const ev = shadow.stepPhysics(ORBIT_FIXED_DT);
            points.push({ x: shadow.ball.x, y: shadow.ball.y });
            if ((ev.bounced || ev.bounceStrong) && bouncePoints.length < 3) {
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
            if (shadow.stars[i].collected && !this.stars[i]?.collected) starHits.push(i);
        }
        const switchHits: number[] = [];
        for (let i = 0; i < shadow.gateUnlocked.length; i++) {
            if (shadow.gateUnlocked[i] && !this.gateUnlocked[i]) switchHits.push(i);
        }
        shadow.strokes = [];
        shadow.customSpec = null;
        return {
            points,
            bouncePoints,
            starHits,
            switchHits,
            willWin,
            willCrash,
            willStall: false,
            crashPos,
        };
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
        if (!this.simulating || this.levelWon || this.levelFailed) {
            return {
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
        }

        let bounced = false;
        let bounceStrong = false;
        let bounceSpeed = 0;
        let hasBounceNormal = false;
        let bounceNx = 0;
        let bounceNy = -1;
        let bouncedPlatIdx: number | undefined;
        let bouncedKind: StepPhysicsResult['bouncedKind'];
        let boosted = false;
        let magnetRide = false;
        let clutchSave = false;
        let rolling = false;
        let rollingKind: 'platform' | InkKind | undefined;
        let rollingSpeed = 0;
        let hasContactNormal = false;
        let contactNx = 0;
        let contactNy = -1;
        let inWind = false;
        let inGravityWell: 'attract' | 'repel' | 'goal' | undefined;
        let gravityIntensity = 0;
        let switchTriggered = false;
        let switchPos: Vec2 | undefined;
        let warped = false;
        let warpFrom: Vec2 | undefined;
        let warpTo: Vec2 | undefined;
        let warpColor: string | undefined;
        let bumperHit: StepPhysicsResult['bumperHit'];
        let ringHit: StepPhysicsResult['ringHit'];
        let gravityFlipped: StepPhysicsResult['gravityFlipped'];
        let cannonLoaded: StepPhysicsResult['cannonLoaded'];
        let cannonFired: StepPhysicsResult['cannonFired'];
        let crystalShattered: StepPhysicsResult['crystalShattered'];
        let splitterHit: StepPhysicsResult['splitterHit'];
        let cloneRelay: StepPhysicsResult['cloneRelay'];
        let cloneWon = false;
        let cloneBumperHit: StepPhysicsResult['cloneBumperHit'];
        let cloneBoostRing: StepPhysicsResult['cloneBoostRing'];
        let clonePortal: StepPhysicsResult['clonePortal'];
        let cloneGravityFlipped: StepPhysicsResult['cloneGravityFlipped'];
        let cloneCannonFired: StepPhysicsResult['cloneCannonFired'];
        let bombDetonated: StepPhysicsResult['bombDetonated'];
        let bubbleCaptured: StepPhysicsResult['bubbleCaptured'];
        let bubblePopped: StepPhysicsResult['bubblePopped'];
        let spinnerHit: StepPhysicsResult['spinnerHit'];
        let magnetLoop: StepPhysicsResult['magnetLoop'];
        let gutsSaved: StepPhysicsResult['gutsSaved'];
        let trickLabel: string | undefined;
        let trickPoints = 0;
        let closeCallPos: Vec2 | undefined;
        let starPicked = false;
        let starInkRefilled = false;
        let goalOverspeed = false;
        let seesawCreak: StepPhysicsResult['seesawCreak'];
        let boulderImpact: StepPhysicsResult['boulderImpact'];
        const recordTrick = (label: string, pts: number) => {
            const res = this.registerTrick(label, pts);
            trickLabel = label;
            trickPoints += res.points;
        };
        const subDt = dt / ORBIT_PHYSICS_SUBSTEPS;
        const sp = this.spec;

        if (this.starHopCooldown > 0) this.starHopCooldown = Math.max(0, this.starHopCooldown - dt);
        if (this.boostMomentumTimer > 0) this.boostMomentumTimer = Math.max(0, this.boostMomentumTimer - dt);
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer <= 0) this.comboCount = 0;
        }
        this.stepStrokeSprings(dt);
        for (let i = 0; i < this.bumperFlash.length; i++) {
            if (this.bumperFlash[i] > 0) this.bumperFlash[i] = Math.max(0, this.bumperFlash[i] - dt * 4.2);
        }
        for (let i = 0; i < this.ringFlash.length; i++) {
            if (this.ringFlash[i] > 0) this.ringFlash[i] = Math.max(0, this.ringFlash[i] - dt * 3.6);
        }
        for (let i = 0; i < this.flipFlash.length; i++) {
            if (this.flipFlash[i] > 0) this.flipFlash[i] = Math.max(0, this.flipFlash[i] - dt * 3.4);
        }
        for (let i = 0; i < this.cannonFlash.length; i++) {
            if (this.cannonFlash[i] > 0) this.cannonFlash[i] = Math.max(0, this.cannonFlash[i] - dt * 4.0);
        }
        for (let i = 0; i < this.splitterFlash.length; i++) {
            if (this.splitterFlash[i] > 0) this.splitterFlash[i] = Math.max(0, this.splitterFlash[i] - dt * 3.6);
        }
        for (let i = 0; i < this.bombFlash.length; i++) {
            if (this.bombFlash[i] > 0) this.bombFlash[i] = Math.max(0, this.bombFlash[i] - dt * 3.2);
        }
        for (let i = 0; i < this.bubbleFlash.length; i++) {
            if (this.bubbleFlash[i] > 0) this.bubbleFlash[i] = Math.max(0, this.bubbleFlash[i] - dt * 3.5);
        }
        for (let i = 0; i < this.spinnerFlash.length; i++) {
            if (this.spinnerFlash[i] > 0) this.spinnerFlash[i] = Math.max(0, this.spinnerFlash[i] - dt * 4.2);
        }
        for (let i = 0; i < this.spinnerAngles.length; i++) {
            this.spinnerPrevAngles[i] = this.spinnerAngles[i];
        }
        for (const c of this.clones) {
            if (c.active) {
                c.prevX = c.x;
                c.prevY = c.y;
            }
        }
        for (const sw of this.seesawStates) {
            sw.prevAngle = sw.angle;
        }
        for (const bd of this.boulderStates) {
            if (bd.alive) {
                bd.prevX = bd.x;
                bd.prevY = bd.y;
            }
        }
        if (this.twinState && this.twinState.alive) {
            this.twinState.prevX = this.twinState.x;
            this.twinState.prevY = this.twinState.y;
        }

        // Dual-Buddy Shared-Bridge: Hero already landed on Goal Planet & orbits happily while Twin Buddy glides home!
        if (this.heroWaitingForTwin && this.twinState) {
            const goalPl = sp.planets.find((p) => p.isGoal) ?? sp.planets[0];
            if (goalPl) {
                b.orbitAngle += dt * 4.4;
                b.x = goalPl.x + Math.cos(b.orbitAngle) * b.orbitRadius;
                b.y = goalPl.y + Math.sin(b.orbitAngle) * b.orbitRadius;
            }
            const refillFracWait = !this.isMidFlightAssistAllowed() ? 0 : this.isHardStage() ? 0.05 : 0.14;
            const skyGyWait = ORBIT_GRAVITY_Y * this.gravitySign;
            for (let step = 0; step < ORBIT_PHYSICS_SUBSTEPS; step++) {
                this.simTime += subDt;
                this._stepSeesawsSubstep(subDt);
                const bdEv = this._stepBouldersSubstep(subDt, skyGyWait);
                if (bdEv.switchTriggered) {
                    switchTriggered = true;
                    switchPos = bdEv.switchPos ?? switchPos;
                }
                if (bdEv.crystalShattered) crystalShattered = bdEv.crystalShattered;
                if (bdEv.seesawCreak && (!seesawCreak || bdEv.seesawCreak.intensity > seesawCreak.intensity)) {
                    seesawCreak = bdEv.seesawCreak;
                }
                if (bdEv.boulderImpact && (!boulderImpact || bdEv.boulderImpact.speed > boulderImpact.speed)) {
                    boulderImpact = bdEv.boulderImpact;
                }
                const twEv = this._stepTwinSubstep(subDt, skyGyWait, refillFracWait);
                if (twEv.starPicked) starPicked = true;
                if (twEv.starInkRefilled) starInkRefilled = true;
                if (twEv.switchTriggered) {
                    switchTriggered = true;
                    switchPos = twEv.switchPos ?? switchPos;
                }
                if (twEv.crashed) {
                    this.levelFailed = true;
                    this.lastCrashPos = { x: this.twinState.x, y: this.twinState.y };
                    return {
                        bounced,
                        bounceStrong,
                        boosted,
                        inWind,
                        switchTriggered,
                        switchPos,
                        warped,
                        crystalShattered,
                        starPicked,
                        starInkRefilled: starInkRefilled || undefined,
                        won: false,
                        crashed: true,
                        crashReason: twEv.crashReason,
                    };
                }
                if (this.twinState.captured && goalPl) {
                    this.heroWaitingForTwin = false;
                    this._finalizeVictory(goalPl, b.x, b.y);
                    return {
                        bounced,
                        bounceStrong,
                        boosted,
                        inWind,
                        switchTriggered,
                        switchPos,
                        warped,
                        crystalShattered,
                        starPicked,
                        starInkRefilled: starInkRefilled || undefined,
                        won: true,
                        crashed: false,
                    };
                }
            }
            if (this.twinState.spawned && this.twinState.alive) {
                this.twinState.trail.push({ x: this.twinState.x, y: this.twinState.y });
                if (this.twinState.trail.length > 28) this.twinState.trail.shift();
            }
            this.stallTimer = 0;
            this.confinedTimer = 0;
            return {
                bounced,
                bounceStrong,
                boosted,
                inWind,
                switchTriggered,
                switchPos,
                warped,
                crystalShattered,
                starPicked,
                starInkRefilled: starInkRefilled || undefined,
                won: false,
                crashed: false,
            };
        }

        // If Buddy is snug inside a Star Cannon, sweep the barrel and auto-fire once autoFireDelay expires!
        if (this.activeCannonIdx >= 0 && sp.cannons?.[this.activeCannonIdx]) {
            const c = sp.cannons[this.activeCannonIdx];
            this.simTime += dt;
            this.cannonHoldTimer += dt;
            this.cannonAngle = this.getCannonAimAngle(this.activeCannonIdx, this.simTime);
            b.x = c.x;
            b.y = c.y;
            b.vx = 0;
            b.vy = 0;
            b.magnetAttached = false;
            this.stallTimer = 0;
            this.confinedTimer = 0;
            const autoDelay = c.autoFireDelay ?? 0.72;
            if (this.cannonHoldTimer >= autoDelay) {
                const fired = this.fireActiveCannon();
                if (fired) cannonFired = fired;
            }
            return {
                bounced: false,
                bounceStrong: false,
                boosted: false,
                inWind: false,
                switchTriggered: false,
                warped: false,
                cannonFired,
                starPicked: false,
                won: false,
                crashed: false,
            };
        }

        b.magnetAttached = false;

        for (let step = 0; step < ORBIT_PHYSICS_SUBSTEPS; step++) {
            this.simTime += subDt;
            if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - subDt);
            for (let i = 0; i < this.bumperCooldown.length; i++) {
                if (this.bumperCooldown[i] > 0) this.bumperCooldown[i] = Math.max(0, this.bumperCooldown[i] - subDt);
            }
            for (let i = 0; i < this.ringCooldown.length; i++) {
                if (this.ringCooldown[i] > 0) this.ringCooldown[i] = Math.max(0, this.ringCooldown[i] - subDt);
            }
            for (let i = 0; i < this.flipCooldown.length; i++) {
                if (this.flipCooldown[i] > 0) this.flipCooldown[i] = Math.max(0, this.flipCooldown[i] - subDt);
            }
            for (let i = 0; i < this.cannonCooldown.length; i++) {
                if (this.cannonCooldown[i] > 0) this.cannonCooldown[i] = Math.max(0, this.cannonCooldown[i] - subDt);
            }
            for (let i = 0; i < this.spinnerCooldown.length; i++) {
                if (this.spinnerCooldown[i] > 0) this.spinnerCooldown[i] = Math.max(0, this.spinnerCooldown[i] - subDt);
            }
            if (sp.spinners) {
                for (let si = 0; si < sp.spinners.length; si++) {
                    this.spinnerAngles[si] = (sp.spinners[si].initialAngle ?? 0) + this.simTime * sp.spinners[si].angularSpeed;
                }
            }

            let stepHasContact = false;
            let stepContactNx = 0;
            let stepContactNy = -1;

            // 1. Ambient gentle sky gravity (or buoyant Cloud Bubble Lift!) + Cosmic Wind + Planet Gravity Wells!
            let ax = 0;
            const skyGy = ORBIT_GRAVITY_Y * this.gravitySign;
            let ay = skyGy;
            const ridingBubble = this.activeBubbleIdx >= 0 ? sp.bubbles?.[this.activeBubbleIdx] : undefined;
            if (ridingBubble) {
                this.activeBubbleTimer += subDt;
                const riseSpd = ridingBubble.riseSpeed ?? 215;
                ay = (-riseSpd - b.vy) * 8.5;
                if (ridingBubble.driftX !== undefined) {
                    ax += (ridingBubble.driftX - b.vx) * 2.4;
                } else {
                    ax += -b.vx * 0.65;
                }
            }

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
                    // Smoothstep fade across outer 15% of gravityRadius to eliminate boundary step-jolt!
                    const fadeBand = Math.max(12, pl.gravityRadius * 0.15);
                    let edgeWeight = 1;
                    if (dist > pl.gravityRadius - fadeBand) {
                        const u = Math.max(0, Math.min(1, (pl.gravityRadius - dist) / fadeBand));
                        edgeWeight = u * u * (3 - 2 * u);
                    }
                    const force = (pl.strength / (clampedD * clampedD)) * edgeWeight * (ridingBubble && !pl.isGoal ? 0.45 : 1.0);
                    ax += (dx / dist) * force;
                    ay += (dy / dist) * force;
                    // Goal Rim "Lip-In" Kindness: gently pull Buddy home when grazing the outer rim at low speed!
                    if (pl.isGoal && dist < pl.radius + ORBIT_BALL_RADIUS + 20) {
                        const curV = Math.hypot(b.vx, b.vy);
                        if (curV < 210) {
                            ax += (dx / dist) * 760;
                            ay += (dy / dist) * 760;
                        }
                    }
                    const wellNorm = Math.max(
                        0.1,
                        Math.min(1, 1 - (dist - pl.radius) / Math.max(1, pl.gravityRadius - pl.radius))
                    );
                    if (wellNorm > gravityIntensity) {
                        gravityIntensity = wellNorm;
                        inGravityWell = pl.isGoal ? 'goal' : pl.strength < 0 ? 'repel' : 'attract';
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

            // 2. Collide with tilted static PlatformBlocks (transformed into local OBB space with interior fallback!)
            for (let pi = 0; pi < sp.platforms.length; pi++) {
                const plat = sp.platforms[pi];
                const hitPlat = this._resolveOBBCollision(plat);
                if (hitPlat.contact && !plat.bouncy) {
                    stepHasContact = true;
                    stepContactNx = hitPlat.nx;
                    stepContactNy = hitPlat.ny;
                    const tanSpd = Math.abs(b.vx * -hitPlat.ny + b.vy * hitPlat.nx);
                    if (!rolling || tanSpd >= rollingSpeed) {
                        rolling = true;
                        rollingKind = 'platform';
                        rollingSpeed = tanSpd;
                        hasContactNormal = true;
                        contactNx = hitPlat.nx;
                        contactNy = hitPlat.ny;
                    }
                }
                if (hitPlat.hit) {
                    bounced = true;
                    if (plat.bouncy || hitPlat.impactSpeed >= bounceSpeed) {
                        hasBounceNormal = true;
                        bounceNx = hitPlat.nx;
                        bounceNy = hitPlat.ny;
                    }
                    if (hitPlat.impactSpeed > bounceSpeed) bounceSpeed = hitPlat.impactSpeed;
                    if (plat.bouncy) {
                        bounceStrong = true;
                        bouncedPlatIdx = pi;
                        bouncedKind = 'cloud';
                    } else if (bouncedPlatIdx === undefined) {
                        bouncedPlatIdx = pi;
                        if (!bounceStrong && !bouncedKind) bouncedKind = 'platform';
                    }
                }
            }

            // 2a. Dynamic Pivot Seesaws (step angular torque spring + collide Hero with seesaws!)
            this._stepSeesawsSubstep(subDt);
            const hitSeesaw = this._collideBodyWithSeesaws(b, ORBIT_BALL_RADIUS, 1.0, subDt);
            if (hitSeesaw.contact) {
                stepHasContact = true;
                stepContactNx = hitSeesaw.nx;
                stepContactNy = hitSeesaw.ny;
                const tanSpd = Math.abs(b.vx * -hitSeesaw.ny + b.vy * hitSeesaw.nx);
                if (!rolling || tanSpd >= rollingSpeed) {
                    rolling = true;
                    rollingKind = 'platform';
                    rollingSpeed = tanSpd;
                    hasContactNormal = true;
                    contactNx = hitSeesaw.nx;
                    contactNy = hitSeesaw.ny;
                }
            }
            if (hitSeesaw.hit) {
                bounced = true;
                if (hitSeesaw.impactSpeed >= bounceSpeed) {
                    bounceSpeed = hitSeesaw.impactSpeed;
                    hasBounceNormal = true;
                    bounceNx = hitSeesaw.nx;
                    bounceNy = hitSeesaw.ny;
                    bouncedKind = 'platform';
                }
            }
            if (hitSeesaw.creak && (!seesawCreak || hitSeesaw.creak.intensity > seesawCreak.intensity)) {
                seesawCreak = hitSeesaw.creak;
            }

            // 2a2. Kinetic Rotating Star Spinners / Windmills (real blade tangential scoop & catapult!)
            if (sp.spinners && sp.spinners.length > 0) {
                const spHit = this._collideBodyWithSpinners(b, ORBIT_BALL_RADIUS, true);
                if (spHit.contact) {
                    stepHasContact = true;
                    stepContactNx = spHit.nx;
                    stepContactNy = spHit.ny;
                }
                if (spHit.hit) {
                    bounced = true;
                    if (spHit.bouncy) {
                        bounceStrong = true;
                        bouncedKind = 'bumper';
                    } else if (!bounceStrong && !bouncedKind) {
                        bouncedKind = 'platform';
                    }
                    if (spHit.impactSpeed >= bounceSpeed || spHit.bouncy) {
                        bounceSpeed = Math.max(bounceSpeed, spHit.impactSpeed);
                        hasBounceNormal = true;
                        bounceNx = spHit.nx;
                        bounceNy = spHit.ny;
                    }
                    if (spHit.spinnerEvent) {
                        spinnerHit = spHit.spinnerEvent;
                        if (spHit.bouncy) {
                            b.overdrive = Math.min(1, b.overdrive + 0.34);
                            this._rechargeStarHop(1);
                        }
                        recordTrick(spHit.bouncy ? '弹力风车' : '风车抛射', 175);
                    }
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
                            // Solid elastic prismatic gate segment while locked (with interior-penetration fallback!)
                            const hitG = pointToSegmentDistanceInto(b.x, b.y, gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, this._segOut);
                            const minR = ORBIT_BALL_RADIUS + 8;
                            if (hitG.dist < minR) {
                                let nx: number;
                                let ny: number;
                                if (hitG.dist > 0.0001) {
                                    nx = (b.x - hitG.cx) / hitG.dist;
                                    ny = (b.y - hitG.cy) / hitG.dist;
                                } else {
                                    const gdx = gt.gateB.x - gt.gateA.x;
                                    const gdy = gt.gateB.y - gt.gateA.y;
                                    const gLen = Math.hypot(gdx, gdy) || 1;
                                    nx = -gdy / gLen;
                                    ny = gdx / gLen;
                                    const vSpd = Math.hypot(b.vx, b.vy);
                                    const prefX = vSpd > 0.01 ? -b.vx : -1;
                                    const prefY = vSpd > 0.01 ? -b.vy : 0;
                                    if (nx * prefX + ny * prefY < 0) {
                                        nx = -nx;
                                        ny = -ny;
                                    }
                                }
                                b.x = hitG.cx + nx * minR;
                                b.y = hitG.cy + ny * minR;
                                const vn = b.vx * nx + b.vy * ny;
                                if (vn < 0) {
                                    b.vx -= 1.82 * vn * nx;
                                    b.vy -= 1.82 * vn * ny;
                                    bounced = true;
                                    const imp = Math.abs(vn);
                                    if (imp >= bounceSpeed) {
                                        bounceSpeed = imp;
                                        if (!bounceStrong) {
                                            hasBounceNormal = true;
                                            bounceNx = nx;
                                            bounceNy = ny;
                                            bouncedKind = 'gate';
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 3. Collide with player-drawn InkStrokes — single closest contact per stroke per substep (eliminates point-density bias!)
            const minInkR = ORBIT_BALL_RADIUS + 6;
            for (const st of this.strokes) {
                const pts = st.points;
                if (pts.length < 2) continue;
                let bestDist = Infinity;
                let bestCx = 0;
                let bestCy = 0;
                let bestX1 = 0;
                let bestY1 = 0;
                let bestX2 = 0;
                let bestY2 = 0;
                let bestIdx = 0;
                let bestT = 0.5;
                for (let i = 0; i < pts.length - 1; i++) {
                    const x1 = pts[i].x;
                    const y1 = pts[i].y;
                    const x2 = pts[i + 1].x;
                    const y2 = pts[i + 1].y;
                    const hit = pointToSegmentDistanceInto(b.x, b.y, x1, y1, x2, y2, this._segOut);
                    if (hit.dist < bestDist) {
                        bestDist = hit.dist;
                        bestCx = hit.cx;
                        bestCy = hit.cy;
                        bestX1 = x1;
                        bestY1 = y1;
                        bestX2 = x2;
                        bestY2 = y2;
                        bestIdx = i;
                        bestT = hit.t;
                    }
                }
                if (bestDist < minInkR + (st.kind === 'magnet' ? 34 : 0)) {
                    const centerT = pts.length > 2 ? (bestIdx + bestT) / (pts.length - 1) : 0.5;
                    const segLen = Math.hypot(bestX2 - bestX1, bestY2 - bestY1) || 1;
                    let tx = (bestX2 - bestX1) / segLen;
                    let ty = (bestY2 - bestY1) / segLen;

                    // Smooth polyline joint tangents across neighboring segments near vertices for C0-continuous gliding!
                    if (bestT < 0.25 && bestIdx > 0) {
                        const px0 = pts[bestIdx - 1].x;
                        const py0 = pts[bestIdx - 1].y;
                        const pLen = Math.hypot(bestX1 - px0, bestY1 - py0) || 1;
                        const ptx = (bestX1 - px0) / pLen;
                        const pty = (bestY1 - py0) / pLen;
                        if (tx * ptx + ty * pty > 0.35) {
                            const w = ((0.25 - bestT) / 0.25) * 0.5;
                            const bx = tx * (1 - w) + ptx * w;
                            const by = ty * (1 - w) + pty * w;
                            const bLen = Math.hypot(bx, by) || 1;
                            tx = bx / bLen;
                            ty = by / bLen;
                        }
                    } else if (bestT > 0.75 && bestIdx < pts.length - 2) {
                        const nx1 = pts[bestIdx + 2].x;
                        const ny1 = pts[bestIdx + 2].y;
                        const nLen = Math.hypot(nx1 - bestX2, ny1 - bestY2) || 1;
                        const ntx = (nx1 - bestX2) / nLen;
                        const nty = (ny1 - bestY2) / nLen;
                        if (tx * ntx + ty * nty > 0.35) {
                            const w = ((bestT - 0.75) / 0.25) * 0.5;
                            const bx = tx * (1 - w) + ntx * w;
                            const by = ty * (1 - w) + nty * w;
                            const bLen = Math.hypot(bx, by) || 1;
                            tx = bx / bLen;
                            ty = by / bLen;
                        }
                    }

                    let nx: number;
                    let ny: number;
                    if (bestDist > 0.0001) {
                        nx = (b.x - bestCx) / bestDist;
                        ny = (b.y - bestCy) / bestDist;
                    } else {
                        // Interior-penetration fallback so Buddy never tunnels when squeezed onto a stroke
                        nx = -ty;
                        ny = tx;
                        const vSpd = Math.hypot(b.vx, b.vy);
                        const prefX = vSpd > 0.01 ? -b.vx : 0;
                        const prefY = vSpd > 0.01 ? -b.vy : -1;
                        if (nx * prefX + ny * prefY < 0) {
                            nx = -nx;
                            ny = -ny;
                        }
                    }

                    // 4th Brush ('magnet'): Magnetic Coaster Rail latches Buddy upside-down & around 360° loops!
                    if (st.kind === 'magnet') {
                        const magSpan = 34;
                        const pullT = Math.max(0, 1 - Math.max(0, bestDist - minInkR) / magSpan);
                        const pullAccel = 960 + pullT * 2450;
                        b.vx += -nx * pullAccel * subDt;
                        b.vy += (-ny * pullAccel - skyGy) * subDt;
                        b.magnetAttached = true;
                        magnetRide = true;

                        if (bestDist < minInkR) {
                            b.x = bestCx + nx * minInkR;
                            b.y = bestCy + ny * minInkR;
                            const vn = b.vx * nx + b.vy * ny;
                            if (vn < 0) {
                                b.vx -= vn * nx;
                                b.vy -= vn * ny;
                            } else if (vn < 220) {
                                // Hug curved loops/ceilings tightly without peeling off mid-loop!
                                b.vx -= vn * 0.72 * nx;
                                b.vy -= vn * 0.72 * ny;
                            }
                            // Coaster tangential assist in travel direction (or stroke draw direction if slow)
                            const vtCur = b.vx * tx + b.vy * ty;
                            const dirSign = Math.abs(vtCur) > 35 ? (vtCur >= 0 ? 1 : -1) : 1;
                            const dtx = tx * dirSign;
                            const dty = ty * dirSign;
                            const fwdSpd = b.vx * dtx + b.vy * dty;
                            if (fwdSpd < 460) {
                                const push = Math.min(1150 * subDt, 460 - fwdSpd);
                                b.vx += dtx * push;
                                b.vy += dty * push;
                            }
                            if (b.overdrive < ORBIT_INK_OVERDRIVE_CAP) {
                                b.overdrive = Math.min(ORBIT_INK_OVERDRIVE_CAP, b.overdrive + subDt * 0.34);
                            }
                            st.bounceFlash = Math.max(st.bounceFlash ?? 0, 0.52);
                            st.wobbleAmp = Math.max(st.wobbleAmp ?? 0, 3.2);
                            st.wobbleNx = -nx;
                            st.wobbleNy = -ny;
                            st.wobbleCenterT = centerT;
                            stepHasContact = true;
                            stepContactNx = nx;
                            stepContactNy = ny;
                            rolling = true;
                            rollingKind = 'magnet';
                            rollingSpeed = Math.abs(b.vx * -ny + b.vy * nx);
                            hasContactNormal = true;
                            contactNx = nx;
                            contactNy = ny;
                            if (
                                st.isLive &&
                                st.createdSimTime !== undefined &&
                                this.simTime - st.createdSimTime <= 0.95 &&
                                !st.clutchTriggered
                            ) {
                                st.clutchTriggered = true;
                                clutchSave = true;
                                recordTrick('绝境补笔', 300);
                            }
                            // Track 360° Magnet Loop-de-Loop & Ceiling Upside-Down Coaster Ride!
                            const rideAng = Math.atan2(b.vy, b.vx);
                            if (this.magnetHasLastAngle && Math.hypot(b.vx, b.vy) > 120) {
                                let dAng = rideAng - this.magnetLastAngle;
                                while (dAng > Math.PI) dAng -= Math.PI * 2;
                                while (dAng < -Math.PI) dAng += Math.PI * 2;
                                this.magnetLoopRad += dAng;
                            }
                            this.magnetLastAngle = rideAng;
                            this.magnetHasLastAngle = true;
                            if (ny > 0.42) {
                                this.magnetCeilingSec += subDt;
                            }
                            if (!this.magnetLoopRewarded && (Math.abs(this.magnetLoopRad) >= Math.PI * 1.45 || this.magnetCeilingSec >= 0.42)) {
                                this.magnetLoopRewarded = true;
                                const isFullLoop = Math.abs(this.magnetLoopRad) >= Math.PI * 1.45;
                                b.overdrive = Math.min(1, b.overdrive + 0.45);
                                this._rechargeStarHop(1);
                                magnetLoop = { x: b.x, y: b.y, isFullLoop };
                                recordTrick(isFullLoop ? '360°过山车' : '倒挂飞驰', isFullLoop ? 320 : 240);
                            }
                        }
                        continue;
                    }

                    b.x = bestCx + nx * minInkR;
                    b.y = bestCy + ny * minInkR;
                    const vn = b.vx * nx + b.vy * ny;
                    if (
                        st.isLive &&
                        st.createdSimTime !== undefined &&
                        this.simTime - st.createdSimTime <= 0.95 &&
                        !st.clutchTriggered
                    ) {
                        st.clutchTriggered = true;
                        clutchSave = true;
                        recordTrick('绝境补笔', 300);
                    }
                    if (vn < 0) {
                        const impact = Math.abs(vn);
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
                            st.wobbleAmp = Math.min(13.5, 6.8 + Math.min(6.7, impact * 0.016));
                            st.wobblePhase = 0.35;
                            st.wobbleNx = -nx;
                            st.wobbleNy = -ny;
                            st.wobbleCenterT = centerT;
                            bounced = true;
                            bounceStrong = true;
                            hasBounceNormal = true;
                            bounceNx = nx;
                            bounceNy = ny;
                            bouncedKind = 'bounce_ink';
                            if (impact > bounceSpeed) bounceSpeed = impact;
                        } else if (st.kind === 'boost') {
                            // Scheme B: Uphill-attenuated surgical Boost launch pad (cannot act as a steep vertical elevator!)
                            const restitution = impact <= 50 ? 0 : Math.min(0.16, ((impact - 50) / 100) * 0.16);
                            b.vx -= (1 + restitution) * vn * nx;
                            b.vy -= (1 + restitution) * vn * ny;
                            const slopeEff = computeBoostSlopeEfficiency(ty);
                            if (slopeEff > 0.05) {
                                const vt = b.vx * tx + b.vy * ty;
                                const targetVt = Math.max(390 * slopeEff + 120, vt + 105 * slopeEff);
                                b.vx += tx * (targetVt - vt) * (0.36 * slopeEff);
                                b.vy += ty * (targetVt - vt) * (0.36 * slopeEff);
                                boosted = true;
                                this.boostMomentumTimer = 1.45;
                            }
                            st.bounceFlash = slopeEff > 0.05 ? 0.65 : 0.25;
                            st.wobbleAmp = Math.max(st.wobbleAmp ?? 0, 5.2);
                            st.wobbleNx = -nx;
                            st.wobbleNy = -ny;
                            st.wobbleCenterT = centerT;
                            stepHasContact = true;
                            stepContactNx = nx;
                            stepContactNy = ny;
                            rolling = true;
                            rollingKind = slopeEff > 0.05 ? 'boost' : 'normal';
                            rollingSpeed = Math.abs(b.vx * -ny + b.vy * nx);
                            hasContactNormal = true;
                            contactNx = nx;
                            contactNy = ny;
                        } else {
                            // Glazed ceramic coaster Normal ink: zero micro-hop chatter below 65 px/s + silky tangential drag!
                            const restitution = impact <= 65 ? 0 : Math.min(0.28, ((impact - 65) / 105) * 0.28);
                            b.vx -= (1 + restitution) * vn * nx;
                            b.vy -= (1 + restitution) * vn * ny;
                            const stx = -ny;
                            const sty = nx;
                            const surfVt = b.vx * stx + b.vy * sty;
                            const dragDelta = surfVt * (0.99915 - 1);
                            b.vx += stx * dragDelta;
                            b.vy += sty * dragDelta;
                            stepHasContact = true;
                            stepContactNx = nx;
                            stepContactNy = ny;
                            rolling = true;
                            rollingKind = 'normal';
                            rollingSpeed = Math.abs(surfVt);
                            hasContactNormal = true;
                            contactNx = nx;
                            contactNy = ny;
                            if (impact > 115) {
                                st.bounceFlash = 0.45;
                                st.wobbleAmp = Math.max(st.wobbleAmp ?? 0, Math.min(4.8, impact * 0.012));
                                st.wobblePhase = 0.25;
                                st.wobbleNx = -nx;
                                st.wobbleNy = -ny;
                                st.wobbleCenterT = centerT;
                                bounced = true;
                                if (impact >= bounceSpeed) {
                                    bounceSpeed = impact;
                                    if (!bounceStrong) {
                                        hasBounceNormal = true;
                                        bounceNx = nx;
                                        bounceNy = ny;
                                        bouncedKind = 'normal_ink';
                                    }
                                }
                            }
                        }
                    } else if (st.kind === 'boost') {
                        // Scheme B: Measured tangential boost with uphill slope attenuation (zero rocket climb on steep walls!)
                        const slopeEff = computeBoostSlopeEfficiency(ty);
                        const curBoostVt = b.vx * tx + b.vy * ty;
                        const maxBoostVt = 420 + 220 * slopeEff;
                        if (slopeEff > 0.05 && curBoostVt < maxBoostVt) {
                            b.vx += tx * (860 * slopeEff) * subDt;
                            b.vy += ty * (860 * slopeEff) * subDt;
                            boosted = true;
                            this.boostMomentumTimer = 1.45;
                        }
                        st.bounceFlash = Math.max(st.bounceFlash ?? 0, slopeEff > 0.05 ? 0.35 : 0.12);
                        st.wobbleAmp = Math.max(st.wobbleAmp ?? 0, 3.4);
                        st.wobbleNx = -nx;
                        st.wobbleNy = -ny;
                        st.wobbleCenterT = centerT;
                        stepHasContact = true;
                        stepContactNx = nx;
                        stepContactNy = ny;
                        rolling = true;
                        rollingKind = slopeEff > 0.05 ? 'boost' : 'normal';
                        rollingSpeed = Math.abs(b.vx * -ny + b.vy * nx);
                        hasContactNormal = true;
                        contactNx = nx;
                        contactNy = ny;
                    } else if (st.kind === 'normal' && vn < 28) {
                        stepHasContact = true;
                        stepContactNx = nx;
                        stepContactNy = ny;
                        const surfVt = b.vx * -ny + b.vy * nx;
                        rolling = true;
                        rollingKind = 'normal';
                        rollingSpeed = Math.abs(surfVt);
                        hasContactNormal = true;
                        contactNx = nx;
                        contactNy = ny;
                    }
                }
            }

            // True rolling-without-slipping spin along surface tangent when rolling, gentle tumble spin midair!
            const rotLinear = stepHasContact ? b.vx * -stepContactNy + b.vy * stepContactNx : b.vx * 0.68;
            b.rot += (rotLinear / ORBIT_BALL_RADIUS) * subDt;

            // 3b. Cloud Bubble Lift — ceiling burstY auto-pop, stroke/platform contact auto-pop, OR capture into unused bubble!
            if (this.activeBubbleIdx >= 0 && sp.bubbles?.[this.activeBubbleIdx]) {
                const activeBub = sp.bubbles[this.activeBubbleIdx];
                const burstCeiling = activeBub.burstY ?? 125;
                const hitSurfaceAfterGrace = this.activeBubbleTimer >= 0.16 && (stepHasContact || bounced || bounceStrong || boosted);
                if (b.y <= burstCeiling || hitSurfaceAfterGrace) {
                    const popped = this.popActiveBubble(false);
                    if (popped) bubblePopped = popped;
                }
            } else if (sp.bubbles) {
                for (let bi = 0; bi < sp.bubbles.length; bi++) {
                    if (this.bubbleUsed[bi]) continue;
                    const bub = sp.bubbles[bi];
                    if (Math.hypot(b.x - bub.x, b.y - bub.y) < bub.radius + ORBIT_BALL_RADIUS * 0.55) {
                        this.bubbleUsed[bi] = true;
                        this.activeBubbleIdx = bi;
                        this.activeBubbleTimer = 0;
                        this.bubbleFlash[bi] = 1.0;
                        b.vy = Math.min(b.vy * 0.25, -80);
                        b.vx = b.vx * 0.55 + (bub.driftX ?? 0) * 0.5;
                        this._rechargeStarHop(1);
                        this.stallTimer = 0;
                        this.confinedTimer = 0;
                        bubbleCaptured = { idx: bi, x: bub.x, y: bub.y, color: bub.color ?? '#38BDF8' };
                        recordTrick('云泡浮升', 180);
                        break;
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
                        recordTrick('星门折跃', 180);
                        break;
                    }
                }
            }

            // 4b. Cosmic Pinball Bumpers (radial super-pop + ascending combo chain + Overdrive charge!)
            if (sp.bumpers) {
                for (let bi = 0; bi < sp.bumpers.length; bi++) {
                    if ((this.bumperCooldown[bi] ?? 0) > 0) continue;
                    const bm = sp.bumpers[bi];
                    const bdx = b.x - bm.x;
                    const bdy = b.y - bm.y;
                    const bDist = Math.hypot(bdx, bdy);
                    const minR = bm.radius + ORBIT_BALL_RADIUS;
                    if (bDist < minR) {
                        const nx = bDist > 0.001 ? bdx / bDist : 0;
                        const ny = bDist > 0.001 ? bdy / bDist : -1;
                        b.x = bm.x + nx * (minR + 2);
                        b.y = bm.y + ny * (minR + 2);
                        const kickSpd = Math.min(900, Math.max(bm.power ?? 575, Math.hypot(b.vx, b.vy) * 1.18));
                        // Preserve 42% of incoming tangential momentum along bumper rim so fast glancing hits bounce forward smoothly!
                        const btx = -ny;
                        const bty = nx;
                        const bvt = b.vx * btx + b.vy * bty;
                        const outVx = nx * kickSpd + btx * bvt * 0.42;
                        const outVy = ny * kickSpd + bty * bvt * 0.42;
                        const outMag = Math.hypot(outVx, outVy) || 1;
                        const finalSpd = Math.min(900, Math.max(kickSpd, outMag));
                        b.vx = (outVx / outMag) * finalSpd;
                        b.vy = (outVy / outMag) * finalSpd;
                        b.pinballChain++;
                        b.overdrive = Math.min(1, b.overdrive + 0.42);
                        this._rechargeStarHop(1);
                        this.bumperCooldown[bi] = 0.14;
                        this.bumperFlash[bi] = 1.0;
                        bounced = true;
                        bounceStrong = true;
                        hasBounceNormal = true;
                        bounceNx = nx;
                        bounceNy = ny;
                        bounceSpeed = kickSpd;
                        bouncedKind = 'bumper';
                        bumperHit = { idx: bi, x: bm.x, y: bm.y, chain: b.pinballChain, color: bm.color ?? '#FB7185' };
                        recordTrick(b.pinballChain >= 2 ? '弹球连击' : '弹球撞击', 150);
                    }
                }
            }

            // 4c. Rainbow Boost Rings (mid-air turbo hoop + directional rocket burst + instant Overdrive!)
            if (sp.boostRings) {
                for (let ri = 0; ri < sp.boostRings.length; ri++) {
                    if ((this.ringCooldown[ri] ?? 0) > 0) continue;
                    const rg = sp.boostRings[ri];
                    if (Math.hypot(b.x - rg.x, b.y - rg.y) < rg.radius + ORBIT_BALL_RADIUS * 0.6) {
                        const dirX = Math.cos(rg.angle);
                        const dirY = Math.sin(rg.angle);
                        const targetSpd = Math.min(940, Math.max(rg.boostSpeed ?? 700, Math.hypot(b.vx, b.vy) + 150));
                        b.vx = dirX * targetSpd;
                        b.vy = dirY * targetSpd;
                        b.overdrive = Math.min(1, b.overdrive + 0.68);
                        this._rechargeStarHop(1);
                        this.ringCooldown[ri] = 0.42;
                        this.ringFlash[ri] = 1.0;
                        boosted = true;
                        ringHit = { idx: ri, x: rg.x, y: rg.y, angle: rg.angle, color: rg.color ?? '#14B8A6' };
                        recordTrick('彩虹冲刺', 180);
                    }
                }
            }

            // 4d. Gravity Flip Prisms (inverts sky gravity ±420 for ceiling-walking puzzles!)
            if (sp.gravFlips) {
                for (let fi = 0; fi < sp.gravFlips.length; fi++) {
                    if ((this.flipCooldown[fi] ?? 0) > 0) continue;
                    const gf = sp.gravFlips[fi];
                    if (Math.hypot(b.x - gf.x, b.y - gf.y) < gf.radius + ORBIT_BALL_RADIUS * 0.6) {
                        const nextSign: 1 | -1 = gf.targetSign ?? (this.gravitySign === 1 ? -1 : 1);
                        this.gravitySign = nextSign;
                        this.flipCooldown[fi] = 0.55;
                        this.flipFlash[fi] = 1.0;
                        // Gentle vertical assist in the new gravity direction so the inversion feels crisp & immediate!
                        b.vy = b.vy * 0.55 + nextSign * 95;
                        gravityFlipped = { sign: nextSign, x: gf.x, y: gf.y };
                        recordTrick('重力反转', 180);
                    }
                }
            }

            // 4e. Aimed Star Cannons (Donkey-Kong barrel capture -> sweeping aim -> Tap-to-Fire or Auto-Fire!)
            if (sp.cannons && this.activeCannonIdx < 0) {
                for (let ci = 0; ci < sp.cannons.length; ci++) {
                    if ((this.cannonCooldown[ci] ?? 0) > 0) continue;
                    const cn = sp.cannons[ci];
                    if (Math.hypot(b.x - cn.x, b.y - cn.y) < cn.radius + ORBIT_BALL_RADIUS * 0.55) {
                        this.activeCannonIdx = ci;
                        this.cannonHoldTimer = 0;
                        this.cannonAngle = this.getCannonAimAngle(ci, this.simTime);
                        b.x = cn.x;
                        b.y = cn.y;
                        b.vx = 0;
                        b.vy = 0;
                        this.cannonFlash[ci] = 0.7;
                        cannonLoaded = { idx: ci, x: cn.x, y: cn.y };
                        break;
                    }
                }
                if (this.activeCannonIdx >= 0) break;
            }

            // 4e2. Rainbow Prism Splitters (duplicates Buddy into 2-3 lively clones sweeping multiple lanes!)
            if (sp.splitters) {
                for (let si = 0; si < sp.splitters.length; si++) {
                    if (this.splitterUsed[si]) continue;
                    const ps = sp.splitters[si];
                    if (Math.hypot(b.x - ps.x, b.y - ps.y) < ps.radius + ORBIT_BALL_RADIUS * 0.65) {
                        this.splitterUsed[si] = true;
                        this.splitterFlash[si] = 1.0;
                        const extra = ps.extraClones ?? 1;
                        const spread = ps.spreadAngle ?? 0.28;
                        const baseSpd = Math.max(410, Math.hypot(b.vx, b.vy));
                        const baseAng = Math.atan2(b.vy, b.vx);
                        const cloneAngles: number[] =
                            extra === 1 ? [baseAng + spread * 0.65] : [baseAng - spread, baseAng + spread];
                        if (extra === 1) {
                            const mainAng = baseAng - spread * 0.42;
                            b.vx = Math.cos(mainAng) * baseSpd;
                            b.vy = Math.sin(mainAng) * baseSpd;
                        }
                        let spawned = 0;
                        for (let k = 0; k < cloneAngles.length; k++) {
                            const slot = this.clones.find((c) => !c.active);
                            if (!slot) break;
                            const ang = cloneAngles[k];
                            const cSpd = baseSpd * (extra === 1 ? 1.04 : 1.03);
                            slot.active = true;
                            slot.x = ps.x + Math.cos(ang) * 14;
                            slot.y = ps.y + Math.sin(ang) * 14;
                            slot.prevX = slot.x;
                            slot.prevY = slot.y;
                            slot.vx = Math.cos(ang) * cSpd;
                            slot.vy = Math.sin(ang) * cSpd;
                            slot.rot = b.rot;
                            slot.overdrive = Math.min(1, b.overdrive + 0.3);
                            slot.portalCooldown = 0.25;
                            slot.gravitySign = this.gravitySign;
                            slot.gravFlipCooldown = 0;
                            slot.cannonCooldown = 0;
                            slot.ringCooldown = 0;
                            slot.trail.length = 0;
                            spawned++;
                        }
                        b.overdrive = Math.min(1, b.overdrive + 0.34);
                        this._rechargeStarHop(1);
                        splitterHit = { idx: si, x: ps.x, y: ps.y, clonesSpawned: spawned, color: ps.color ?? '#C084FC' };
                        recordTrick(extra >= 2 ? '三重分身' : '彩虹分身', 220);
                    }
                }
            }

            // 4e3. Domino StarBombs (direct touch OR delayed domino chain fuse detonation!)
            if (sp.bombs) {
                for (let bi = 0; bi < sp.bombs.length; bi++) {
                    if (this.bombDetonated[bi]) continue;
                    const bm = sp.bombs[bi];
                    let shouldExplode = false;
                    if (this.bombFuseTimer[bi] > 0) {
                        this.bombFuseTimer[bi] -= subDt;
                        if (this.bombFuseTimer[bi] <= 0) shouldExplode = true;
                    } else if (Math.hypot(b.x - bm.x, b.y - bm.y) < bm.radius + ORBIT_BALL_RADIUS + 4) {
                        shouldExplode = true;
                    }
                    if (shouldExplode) {
                        const det = this._detonateStarBomb(bi, b);
                        if (det) {
                            bombDetonated = det;
                            if (det.pickedStar) starPicked = true;
                            if (det.refilledInk) starInkRefilled = true;
                            if (det.shatteredAny) {
                                crystalShattered = { x: bm.x, y: bm.y, wasNormal: det.shatteredNormal };
                            }
                            recordTrick(det.chain >= 2 ? '星爆连锁' : '星辰爆弹', 250 + det.shatteredCount * 60);
                        }
                    }
                }
            }

            // 4f. Speed-reactive Rainbow Overdrive charge / smooth decay
            // Player-drawn Boost ink caps self-charge at ORBIT_INK_OVERDRIVE_CAP (0.55): shatters fragile crystals,
            // while true Supernova Smash (>=0.92) on normal purple crystals must be earned via world toys/combos!
            const curSpd = Math.hypot(b.vx, b.vy);
            if (boosted || curSpd >= 540) {
                const cap = ringHit || bumperHit || cannonFired || bombDetonated ? 1.0 : ORBIT_INK_OVERDRIVE_CAP;
                if (b.overdrive < cap) {
                    b.overdrive = Math.min(cap, b.overdrive + subDt * (boosted ? 0.62 : 0.38));
                }
            } else if (curSpd < 420 && !magnetRide) {
                b.overdrive = Math.max(0, b.overdrive - subDt * 0.24);
            }

            // 5. Collectible Floating Stars — tight pickup & minimal ink refill on Lv 6+ hard stages!
            const starPickR =
                ORBIT_BALL_RADIUS +
                (this.isHardStage() ? (curSpd > 460 ? 25 : 22) : curSpd > 460 ? 34 : 29);
            const refillFrac = !this.isMidFlightAssistAllowed() ? 0 : this.isHardStage() ? 0.05 : 0.14;
            for (const st of this.stars) {
                if (!st.collected && Math.hypot(b.x - st.x, b.y - st.y) < starPickR) {
                    st.collected = true;
                    starPicked = true;
                    b.overdrive = Math.min(1, b.overdrive + 0.22);
                    const refill = Math.round(sp.inkBudget * refillFrac);
                    if (refill > 0) {
                        this.bonusInkEarned += refill;
                        starInkRefilled = true;
                    }
                    recordTrick('摘星连击', 110);
                }
            }

            // 5b. Planet Surface Contact (Goal Capture & Non-Goal Elastic Deflection)
            for (const pl of sp.planets) {
                const dx = pl.x - b.x;
                const dy = pl.y - b.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= pl.radius + ORBIT_BALL_RADIUS) {
                    if (pl.isGoal) {
                        // Scheme B: Goal Planet Overspeed Rim Skim — reckless Boost-rail strafing past outer rim deflects tangentially,
                        // while pure physics / Star Cannons / StarBombs / Boost Rings / dead-center bullseyes capture fairly!
                        const arrSpd = Math.hypot(b.vx, b.vy);
                        const rx = dist > 0.001 ? -dx / dist : 0;
                        const ry = dist > 0.001 ? -dy / dist : -1;
                        const radialFrac = Math.abs(b.vx * rx + b.vy * ry) / Math.max(1, arrSpd);
                        if (this.boostMomentumTimer > 0 && arrSpd > 620 && radialFrac < 0.68) {
                            b.x = pl.x + rx * (pl.radius + ORBIT_BALL_RADIUS + 2);
                            b.y = pl.y + ry * (pl.radius + ORBIT_BALL_RADIUS + 2);
                            const gvn = b.vx * rx + b.vy * ry;
                            if (gvn < 0) {
                                b.vx -= 1.55 * gvn * rx;
                                b.vy -= 1.55 * gvn * ry;
                            }
                            bounced = true;
                            goalOverspeed = true;
                            continue;
                        }
                        if (this.twinState && !this.twinState.captured) {
                            this.heroWaitingForTwin = true;
                            b.captured = true;
                            b.orbitAngle = Math.atan2(b.y - pl.y, b.x - pl.x);
                            b.orbitRadius = pl.radius + ORBIT_BALL_RADIUS + 4;
                            b.vx = 0;
                            b.vy = 0;
                            this.stallTimer = 0;
                            this.confinedTimer = 0;
                            break;
                        }
                        this._finalizeVictory(pl, b.x, b.y);
                        return {
                            bounced,
                            bounceStrong,
                            bounceSpeed: bounceSpeed || undefined,
                            bounceNormal: hasBounceNormal ? { x: bounceNx, y: bounceNy } : undefined,
                            bouncedPlatIdx,
                            bouncedKind,
                            boosted,
                            magnetRide: magnetRide || undefined,
                            clutchSave: clutchSave || undefined,
                            inWind,
                            inGravityWell,
                            gravityIntensity: gravityIntensity || undefined,
                            switchTriggered,
                            switchPos,
                            warped,
                            warpFrom,
                            warpTo,
                            warpColor,
                            bumperHit,
                            ringHit,
                            gravityFlipped,
                            cannonLoaded,
                            cannonFired,
                            crystalShattered,
                            splitterHit,
                            cloneRelay,
                            bombDetonated,
                            bubbleCaptured,
                            bubblePopped,
                            spinnerHit,
                            magnetLoop,
                            gutsSaved,
                            comboCount: this.comboCount || undefined,
                            trickLabel,
                            trickPoints: trickPoints || undefined,
                            closeCallPos,
                            starPicked,
                            starInkRefilled: starInkRefilled || undefined,
                            won: true,
                            crashed: false,
                        };
                    }
                    // Elastic deflection off non-goal planets
                    let nx: number;
                    let ny: number;
                    if (dist > 0.0001) {
                        nx = -dx / dist;
                        ny = -dy / dist;
                    } else {
                        const vSpd = Math.hypot(b.vx, b.vy);
                        nx = vSpd > 0.01 ? -b.vx / vSpd : 0;
                        ny = vSpd > 0.01 ? -b.vy / vSpd : -1;
                    }
                    b.x = pl.x + nx * (pl.radius + ORBIT_BALL_RADIUS + 1);
                    b.y = pl.y + ny * (pl.radius + ORBIT_BALL_RADIUS + 1);
                    const vn = b.vx * nx + b.vy * ny;
                    if (vn < 0) {
                        const rest = pl.strength < 0 ? 1.18 : 0.72;
                        b.vx -= (1 + rest) * vn * nx;
                        b.vy -= (1 + rest) * vn * ny;
                        bounced = true;
                        const imp = Math.abs(vn);
                        if (pl.strength < 0) {
                            bounceStrong = true;
                            hasBounceNormal = true;
                            bounceNx = nx;
                            bounceNy = ny;
                            bouncedKind = 'planet';
                        } else if (imp >= bounceSpeed && !bounceStrong) {
                            hasBounceNormal = true;
                            bounceNx = nx;
                            bounceNy = ny;
                            bouncedKind = 'planet';
                        }
                        if (imp > bounceSpeed) bounceSpeed = imp;
                    }
                }
            }

            // 6. Static, Moving & Fragile Breakable Crystal Hazards + Supernova Smash + Earned Guts Shield + Close-Call Graze!
            const crySpd = Math.hypot(b.vx, b.vy);
            const hurtMul = this.isHardStage() ? 0.88 : 0.74;
            const ballHurtMul = this.isHardStage() ? 0.89 : 0.76;
            for (let ci = 0; ci < sp.crystals.length; ci++) {
                if (this.brokenCrystals[ci]) continue;
                const cr = sp.crystals[ci];
                const cp = getCrystalPosInto(cr, this.simTime, this._crysOut);
                const cDist = Math.hypot(b.x - cp.x, b.y - cp.y);
                const hitR = cr.radius * hurtMul + ORBIT_BALL_RADIUS * ballHurtMul;
                if (cDist < hitR) {
                    // Fragile amber crystal shatters easily at fast speed / moderate Overdrive!
                    if (cr.breakable && (crySpd >= 340 || b.overdrive >= 0.42)) {
                        this.brokenCrystals[ci] = true;
                        b.vx *= 0.9;
                        b.vy *= 0.9;
                        b.overdrive = Math.min(1, b.overdrive + 0.34);
                        this._rechargeStarHop(1);
                        crystalShattered = { x: cp.x, y: cp.y, wasNormal: false };
                        recordTrick('彗星碎晶', 280);
                        continue;
                    }
                    // True Supernova Rainbow Comet Overdrive can smash through ONE normal purple crystal!
                    if (!cr.breakable && b.overdrive >= 0.92 && crySpd >= 640) {
                        this.brokenCrystals[ci] = true;
                        b.vx *= 0.68;
                        b.vy *= 0.68;
                        b.overdrive = 0.18;
                        this._rechargeStarHop(1);
                        crystalShattered = { x: cp.x, y: cp.y, wasNormal: true };
                        recordTrick('超新星破晶', 360);
                        continue;
                    }
                    // Earned 1-Shot Last-Stand Guts Deflection (only on onboarding Stages 1..5; disabled on Stage 6+ hard stages!)
                    if (
                        this.enableGutsShield &&
                        !this.isHardStage() &&
                        this.isMidFlightAssistAllowed() &&
                        !this.gutsShieldUsed &&
                        crySpd >= 180 &&
                        (this.comboCount >= 3 || b.overdrive >= 0.4 || this.getCollectedStarCount() >= 2)
                    ) {
                        this.gutsShieldUsed = true;
                        const cdx = b.x - cp.x;
                        const cdy = b.y - cp.y;
                        const cdist = Math.hypot(cdx, cdy) || 1;
                        const gnx = cdx / cdist;
                        const gny = cdy / cdist;
                        b.x = cp.x + gnx * (hitR + 6);
                        b.y = cp.y + gny * (hitR + 6);
                        const bounceV = Math.max(360, Math.min(620, crySpd * 0.95));
                        b.vx = gnx * bounceV;
                        b.vy = gny * bounceV - this.gravitySign * 95;
                        b.overdrive = 0;
                        bounced = true;
                        bounceStrong = true;
                        hasBounceNormal = true;
                        bounceNx = gnx;
                        bounceNy = gny;
                        gutsSaved = { x: (b.x + cp.x) * 0.5, y: (b.y + cp.y) * 0.5 };
                        recordTrick('丝血弹开', 320);
                        continue;
                    }
                    // Clone Relay: if a living Prism Clone is still flying, promote it seamlessly instead of buzzkill death!
                    const promoted = this._tryPromoteCloneOnCrash();
                    if (promoted) {
                        cloneRelay = { x: promoted.x, y: promoted.y };
                        recordTrick('分身接力', 240);
                        break;
                    }
                    this.levelFailed = true;
                    b.alive = false;
                    this.lastCrashPos = { x: b.x, y: b.y };
                    if (b.trail.length >= 4) {
                        this.ghostTrail = b.trail.map((p) => ({ x: p.x, y: p.y }));
                    }
                    const cdx = b.x - cp.x;
                    const cdy = b.y - cp.y;
                    const cdist = Math.hypot(cdx, cdy) || 1;
                    return {
                        bounced,
                        bounceStrong,
                        bounceSpeed: bounceSpeed || undefined,
                        bounceNormal: { x: cdx / cdist, y: cdy / cdist },
                        bouncedPlatIdx,
                        bouncedKind,
                        boosted,
                        magnetRide: magnetRide || undefined,
                        clutchSave: clutchSave || undefined,
                        inWind,
                        inGravityWell,
                        gravityIntensity: gravityIntensity || undefined,
                        switchTriggered,
                        switchPos,
                        warped,
                        warpFrom,
                        warpTo,
                        warpColor,
                        bumperHit,
                        ringHit,
                        gravityFlipped,
                        cannonLoaded,
                        cannonFired,
                        crystalShattered,
                        splitterHit,
                        cloneRelay,
                        bombDetonated,
                        magnetLoop,
                        gutsSaved,
                        comboCount: this.comboCount || undefined,
                        trickLabel,
                        trickPoints: trickPoints || undefined,
                        closeCallPos,
                        starPicked,
                        starInkRefilled: starInkRefilled || undefined,
                        won: false,
                        crashed: true,
                        crashReason: 'crystal',
                    };
                } else if (!cr.breakable && !this.crystalGrazed[ci] && cDist < hitR + 24 && crySpd > 145) {
                    this.crystalGrazed[ci] = true;
                    b.overdrive = Math.min(1, b.overdrive + 0.24);
                    closeCallPos = { x: (b.x + cp.x) * 0.5, y: (b.y + cp.y) * 0.5 };
                    recordTrick('擦边闪避', 200);
                }
            }
            if (b.x < -80 || b.x > 1360 || b.y > 820 || b.y < -200) {
                const promoted = this._tryPromoteCloneOnCrash();
                if (promoted) {
                    cloneRelay = { x: promoted.x, y: promoted.y };
                    recordTrick('分身接力', 240);
                } else {
                    this.levelFailed = true;
                    b.alive = false;
                    this.lastCrashPos = { x: Math.max(24, Math.min(1256, b.x)), y: Math.max(24, Math.min(696, b.y)) };
                    if (b.trail.length >= 4) {
                        this.ghostTrail = b.trail.map((p) => ({ x: p.x, y: p.y }));
                    }
                    return {
                        bounced,
                        bounceStrong,
                        bounceSpeed: bounceSpeed || undefined,
                        bounceNormal: hasBounceNormal ? { x: bounceNx, y: bounceNy } : undefined,
                        bouncedPlatIdx,
                        bouncedKind,
                        boosted,
                        inWind,
                        inGravityWell,
                        gravityIntensity: gravityIntensity || undefined,
                        switchTriggered,
                        switchPos,
                        warped,
                        warpFrom,
                        warpTo,
                        warpColor,
                        splitterHit,
                        bombDetonated,
                        comboCount: this.comboCount || undefined,
                        trickLabel,
                        trickPoints: trickPoints || undefined,
                        starPicked,
                        won: false,
                        crashed: true,
                        crashReason: 'bounds',
                    };
                }
            }

            // 7. Step active Rainbow Prism Clones (full physics/audio parity: Portals, GravFlips, Cannons, Bumpers, BoostRings, Strokes, Bombs & Goal!)
            const cloneEv = this._stepClonesSubstep(subDt, skyGy, refillFrac);
            if (cloneEv.starPicked) {
                starPicked = true;
                recordTrick('分身摘星', 130);
            }
            if (cloneEv.starInkRefilled) starInkRefilled = true;
            if (cloneEv.switchTriggered) {
                switchTriggered = true;
                switchPos = cloneEv.switchPos ?? switchPos;
            }
            if (cloneEv.cloneBumperHit) {
                cloneBumperHit = cloneEv.cloneBumperHit;
                recordTrick('分身弹射', 140);
            }
            if (cloneEv.cloneBoostRing) {
                cloneBoostRing = cloneEv.cloneBoostRing;
                recordTrick('分身加速环', 150);
            }
            if (cloneEv.clonePortal) {
                clonePortal = cloneEv.clonePortal;
                recordTrick('分身跃迁', 160);
            }
            if (cloneEv.cloneGravityFlipped) {
                cloneGravityFlipped = cloneEv.cloneGravityFlipped;
                recordTrick('分身反重力', 140);
            }
            if (cloneEv.cloneCannonFired) {
                cloneCannonFired = cloneEv.cloneCannonFired;
                recordTrick('分身星炮', 180);
            }
            if (cloneEv.bombDetonated) {
                bombDetonated = cloneEv.bombDetonated;
                recordTrick(cloneEv.bombDetonated.chain >= 2 ? '星爆连锁' : '星辰爆弹', 260);
            }
            if (cloneEv.crystalShattered) crystalShattered = cloneEv.crystalShattered;
            if (cloneEv.wonGoal) {
                cloneWon = true;
                this._finalizeVictory(cloneEv.wonGoal.planet, cloneEv.wonGoal.x, cloneEv.wonGoal.y);
                return {
                    bounced,
                    bounceStrong,
                    bounceSpeed: bounceSpeed || undefined,
                    bounceNormal: hasBounceNormal ? { x: bounceNx, y: bounceNy } : undefined,
                    bouncedPlatIdx,
                    bouncedKind,
                    boosted,
                    magnetRide: magnetRide || undefined,
                    clutchSave: clutchSave || undefined,
                    inWind,
                    inGravityWell,
                    gravityIntensity: gravityIntensity || undefined,
                    switchTriggered,
                    switchPos,
                    warped,
                    warpFrom,
                    warpTo,
                    warpColor,
                    bumperHit,
                    ringHit,
                    gravityFlipped,
                    cannonLoaded,
                    cannonFired,
                    crystalShattered,
                    splitterHit,
                    cloneRelay,
                    cloneWon: true,
                    cloneBumperHit,
                    cloneBoostRing,
                    clonePortal,
                    cloneGravityFlipped,
                    cloneCannonFired,
                    bombDetonated,
                    magnetLoop,
                    gutsSaved,
                    comboCount: this.comboCount || undefined,
                    trickLabel: '分身绝杀',
                    trickPoints: trickPoints + 300,
                    closeCallPos,
                    starPicked,
                    starInkRefilled: starInkRefilled || undefined,
                    won: true,
                    crashed: false,
                };
            }
            // 7b. Step Physics Rolling Boulders (roll on platforms/seesaws/strokes, open switches & shatter breakable crystals!)
            if (this.boulderStates.length > 0) {
                const bdEv = this._stepBouldersSubstep(subDt, skyGy);
                if (bdEv.switchTriggered) {
                    switchTriggered = true;
                    switchPos = bdEv.switchPos ?? switchPos;
                }
                if (bdEv.crystalShattered) crystalShattered = bdEv.crystalShattered;
                if (bdEv.seesawCreak && (!seesawCreak || bdEv.seesawCreak.intensity > seesawCreak.intensity)) {
                    seesawCreak = bdEv.seesawCreak;
                }
                if (bdEv.boulderImpact && (!boulderImpact || bdEv.boulderImpact.speed > boulderImpact.speed)) {
                    boulderImpact = bdEv.boulderImpact;
                }
            }

            // 7c. Step Dual-Buddy Escort Partner ("一桥两用")
            if (this.twinState && !this.twinState.captured) {
                const twEv = this._stepTwinSubstep(subDt, skyGy, refillFrac);
                if (twEv.starPicked) starPicked = true;
                if (twEv.starInkRefilled) starInkRefilled = true;
                if (twEv.switchTriggered) {
                    switchTriggered = true;
                    switchPos = twEv.switchPos ?? switchPos;
                }
                if (twEv.crashed) {
                    this.levelFailed = true;
                    this.lastCrashPos = { x: this.twinState.x, y: this.twinState.y };
                    return {
                        bounced,
                        bounceStrong,
                        boosted,
                        inWind,
                        switchTriggered,
                        switchPos,
                        warped,
                        crystalShattered,
                        starPicked,
                        starInkRefilled: starInkRefilled || undefined,
                        won: false,
                        crashed: true,
                        crashReason: twEv.crashReason,
                    };
                }
            }
        }

        // Record lightweight clone & twin trails once per frame
        for (const c of this.clones) {
            if (c.active) {
                c.trail.push({ x: c.x, y: c.y });
                if (c.trail.length > 26) c.trail.shift();
            }
        }
        if (this.twinState && this.twinState.spawned && this.twinState.alive) {
            this.twinState.trail.push({ x: this.twinState.x, y: this.twinState.y });
            if (this.twinState.trail.length > 28) this.twinState.trail.shift();
        }

        // Gentle stalled-ball detection (speed < 18 px/s for >= 1.8s OR confined within 115px without progress for >= 3.2s)
        const endSpd = Math.hypot(b.vx, b.vy);
        if (endSpd < 18) {
            this.stallTimer += dt;
        } else {
            this.stallTimer = Math.max(0, this.stallTimer - dt * 2.5);
        }
        if (starPicked || switchTriggered || warped || Math.hypot(b.x - this.stallAnchorX, b.y - this.stallAnchorY) > 115) {
            this.stallAnchorX = b.x;
            this.stallAnchorY = b.y;
            this.confinedTimer = 0;
        } else {
            this.confinedTimer += dt;
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 44) b.trail.shift();

        return {
            bounced,
            bounceStrong,
            bounceSpeed: bounceSpeed || undefined,
            bounceNormal: hasBounceNormal ? { x: bounceNx, y: bounceNy } : undefined,
            bouncedPlatIdx,
            bouncedKind,
            boosted,
            magnetRide: magnetRide || undefined,
            clutchSave: clutchSave || undefined,
            rolling: rolling || undefined,
            rollingKind: rolling ? rollingKind : undefined,
            rollingSpeed: rolling ? rollingSpeed : undefined,
            contactNormal: rolling && hasContactNormal ? { x: contactNx, y: contactNy } : undefined,
            inWind,
            inGravityWell,
            gravityIntensity: gravityIntensity || undefined,
            switchTriggered,
            switchPos,
            warped,
            warpFrom,
            warpTo,
            warpColor,
            bumperHit,
            ringHit,
            gravityFlipped,
            cannonLoaded,
            cannonFired,
            crystalShattered,
            splitterHit,
            cloneRelay,
            cloneWon: cloneWon || undefined,
            cloneBumperHit,
            cloneBoostRing,
            clonePortal,
            cloneGravityFlipped,
            cloneCannonFired,
            bombDetonated,
            bubbleCaptured,
            bubblePopped,
            spinnerHit,
            magnetLoop,
            gutsSaved,
            comboCount: this.comboCount || undefined,
            trickLabel,
            trickPoints: trickPoints || undefined,
            closeCallPos,
            starPicked,
            starInkRefilled: starInkRefilled || undefined,
            goalOverspeed: goalOverspeed || undefined,
            seesawCreak,
            boulderImpact,
            won: false,
            crashed: false,
        };
    }

    private _finalizeVictory(goalPlanet: GravityPlanet, winX: number, winY: number): void {
        const b = this.ball;
        this.activeBubbleIdx = -1;
        this.activeBubbleTimer = 0;
        this.levelWon = true;
        this.victoryTimer = ORBIT_VICTORY_ORBIT_DURATION;
        b.captured = true;
        b.alive = true;
        b.x = winX;
        b.y = winY;
        b.orbitAngle = Math.atan2(winY - goalPlanet.y, winX - goalPlanet.x);
        b.orbitRadius = goalPlanet.radius + ORBIT_BALL_RADIUS + 4;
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
            const nextUnlock = Math.min(ORBIT_LEVELS.length - 1, this.levelIndex + 1);
            if (nextUnlock > this.highestUnlockedLevel) {
                this.highestUnlockedLevel = nextUnlock;
                dirty = true;
            }
        } else if (this.playMode === 'endless') {
            this.endlessClearedStages++;
            this.endlessTotalStars += starsNow;
            if (this.isParInkEarned()) this.endlessTotalCrowns++;
            if (this.endlessStage > this.bestEndlessStage) {
                this.bestEndlessStage = this.endlessStage;
            }
            this.currentEndlessStage = this.endlessStage + 1;
            dirty = true;
        } else if (this.playMode === 'daily' && this.dailyDateKey) {
            if (!this.dailyCompletedDates.includes(this.dailyDateKey)) {
                this.dailyCompletedDates.push(this.dailyDateKey);
                dirty = true;
            }
        }
        if (dirty) this._saveProgress();
    }

    private _tryPromoteCloneOnCrash(): { x: number; y: number } | null {
        const c = this.clones.find((cl) => cl.active);
        if (!c) return null;
        const b = this.ball;
        b.x = c.x;
        b.y = c.y;
        b.prevX = c.prevX;
        b.prevY = c.prevY;
        b.vx = c.vx;
        b.vy = c.vy;
        b.rot = c.rot;
        b.overdrive = Math.max(b.overdrive, c.overdrive);
        b.portalCooldown = c.portalCooldown;
        b.alive = true;
        b.trail = c.trail.map((p) => ({ x: p.x, y: p.y }));
        c.active = false;
        c.trail.length = 0;
        this.stallTimer = 0;
        this.confinedTimer = 0;
        return { x: b.x, y: b.y };
    }

    private _detonateStarBomb(
        bi: number,
        triggerBody: { x: number; y: number; vx: number; vy: number; overdrive: number } | null
    ): {
        idx: number;
        x: number;
        y: number;
        radius: number;
        chain: number;
        shatteredCount: number;
        shatteredAny: boolean;
        shatteredNormal: boolean;
        pickedStar: boolean;
        refilledInk: boolean;
        color: string;
    } | null {
        const sp = this.spec;
        const bm = sp.bombs?.[bi];
        if (!bm || this.bombDetonated[bi]) return null;
        this.bombDetonated[bi] = true;
        this.bombFuseTimer[bi] = 0;
        this.bombFlash[bi] = 1.0;
        this.bombChainCount++;
        const blastR = bm.blastRadius ?? 185;
        let shatteredCount = 0;
        let shatteredNormal = false;
        for (let ci = 0; ci < sp.crystals.length; ci++) {
            if (this.brokenCrystals[ci]) continue;
            const cr = sp.crystals[ci];
            const cp = getCrystalPosInto(cr, this.simTime, this._crysOut);
            const d = Math.hypot(cp.x - bm.x, cp.y - bm.y);
            if (d <= (cr.breakable ? blastR : blastR * 0.78) + cr.radius * 0.5) {
                this.brokenCrystals[ci] = true;
                shatteredCount++;
                if (!cr.breakable) shatteredNormal = true;
            }
        }
        let pickedStar = false;
        let refilledInk = false;
        const refillFrac = !this.isMidFlightAssistAllowed() ? 0 : this.isHardStage() ? 0.05 : 0.14;
        for (const st of this.stars) {
            if (!st.collected && Math.hypot(st.x - bm.x, st.y - bm.y) <= blastR * 1.08) {
                st.collected = true;
                pickedStar = true;
                const refill = Math.round(sp.inkBudget * refillFrac);
                if (refill > 0) {
                    this.bonusInkEarned += refill;
                    refilledInk = true;
                }
            }
        }
        // Domino Chain Reaction: light neighboring bombs inside blast wave!
        if (sp.bombs) {
            for (let oi = 0; oi < sp.bombs.length; oi++) {
                if (oi === bi || this.bombDetonated[oi] || this.bombFuseTimer[oi] > 0) continue;
                const ob = sp.bombs[oi];
                if (Math.hypot(ob.x - bm.x, ob.y - bm.y) <= blastR * 1.28) {
                    this.bombFuseTimer[oi] = 0.11;
                }
            }
        }
        // Upward-forward rocket kick on trigger body (or main Buddy if within blast radius)
        const kickBody =
            triggerBody ??
            (Math.hypot(this.ball.x - bm.x, this.ball.y - bm.y) <= blastR * 1.15 ? this.ball : null);
        if (kickBody) {
            const dx = kickBody.x - bm.x;
            const dy = kickBody.y - bm.y;
            const d = Math.hypot(dx, dy);
            const curSpd = Math.hypot(kickBody.vx, kickBody.vy);
            const dirX = curSpd > 60 ? kickBody.vx / curSpd : d > 1 ? dx / d : 1;
            const dirY = curSpd > 60 ? kickBody.vy / curSpd : d > 1 ? dy / d : -0.45;
            const pwr = Math.min(880, Math.max(bm.boostPower ?? 540, curSpd * 1.14));
            kickBody.vx = dirX * pwr;
            kickBody.vy = Math.min(dirY * pwr, dirY * pwr - this.gravitySign * 65);
            kickBody.overdrive = Math.min(1, kickBody.overdrive + 0.55);
        }
        this._rechargeStarHop(1);
        return {
            idx: bi,
            x: bm.x,
            y: bm.y,
            radius: blastR,
            chain: this.bombChainCount,
            shatteredCount,
            shatteredAny: shatteredCount > 0,
            shatteredNormal,
            pickedStar,
            refilledInk,
            color: bm.color ?? '#F43F5E',
        };
    }

    private _stepClonesSubstep(
        subDt: number,
        skyGy: number,
        refillFrac: number
    ): {
        starPicked: boolean;
        starInkRefilled: boolean;
        switchTriggered: boolean;
        switchPos?: Vec2;
        cloneBumperHit?: StepPhysicsResult['cloneBumperHit'];
        cloneBoostRing?: StepPhysicsResult['cloneBoostRing'];
        clonePortal?: StepPhysicsResult['clonePortal'];
        cloneGravityFlipped?: StepPhysicsResult['cloneGravityFlipped'];
        cloneCannonFired?: StepPhysicsResult['cloneCannonFired'];
        bombDetonated?: StepPhysicsResult['bombDetonated'];
        crystalShattered?: StepPhysicsResult['crystalShattered'];
        wonGoal?: { planet: GravityPlanet; x: number; y: number };
    } {
        let starPicked = false;
        let starInkRefilled = false;
        let switchTriggered = false;
        let switchPos: Vec2 | undefined;
        let cloneBumperHit: StepPhysicsResult['cloneBumperHit'];
        let cloneBoostRing: StepPhysicsResult['cloneBoostRing'];
        let clonePortal: StepPhysicsResult['clonePortal'];
        let cloneGravityFlipped: StepPhysicsResult['cloneGravityFlipped'];
        let cloneCannonFired: StepPhysicsResult['cloneCannonFired'];
        let bombDetonated: StepPhysicsResult['bombDetonated'];
        let crystalShattered: StepPhysicsResult['crystalShattered'];
        const sp = this.spec;
        const minInkR = ORBIT_BALL_RADIUS + 6;
        const hurtMul = this.isHardStage() ? 0.78 : 0.74;
        const ballHurtMul = this.isHardStage() ? 0.8 : 0.76;

        for (const c of this.clones) {
            if (!c.active) continue;
            if (c.portalCooldown > 0) c.portalCooldown = Math.max(0, c.portalCooldown - subDt);
            if ((c.gravFlipCooldown ?? 0) > 0) c.gravFlipCooldown = Math.max(0, (c.gravFlipCooldown ?? 0) - subDt);
            if ((c.cannonCooldown ?? 0) > 0) c.cannonCooldown = Math.max(0, (c.cannonCooldown ?? 0) - subDt);
            if ((c.ringCooldown ?? 0) > 0) c.ringCooldown = Math.max(0, (c.ringCooldown ?? 0) - subDt);
            const cloneGy = c.gravitySign !== undefined ? ORBIT_GRAVITY_Y * c.gravitySign : skyGy;
            let ax = 0;
            let ay = cloneGy;
            if (sp.winds) {
                for (const wz of sp.winds) {
                    if (c.x >= wz.x && c.x <= wz.x + wz.w && c.y >= wz.y && c.y <= wz.y + wz.h) {
                        ax += wz.fx;
                        ay += wz.fy;
                    }
                }
            }
            for (const pl of sp.planets) {
                const dx = pl.x - c.x;
                const dy = pl.y - c.y;
                const dist = Math.hypot(dx, dy) || 1;
                if (dist < pl.gravityRadius) {
                    const clampedD = Math.max(pl.radius + 18, dist);
                    const force = pl.strength / (clampedD * clampedD);
                    ax += (dx / dist) * force;
                    ay += (dy / dist) * force;
                }
            }
            c.vx += ax * subDt;
            c.vy += ay * subDt;
            const spd = Math.hypot(c.vx, c.vy);
            if (spd > 960) {
                c.vx = (c.vx / spd) * 960;
                c.vy = (c.vy / spd) * 960;
            }
            c.x += c.vx * subDt;
            c.y += c.vy * subDt;
            c.rot += (c.vx * 0.7 / ORBIT_BALL_RADIUS) * subDt;

            // Platforms
            for (const plat of sp.platforms) {
                this._resolveOBBForBody(plat, c);
            }
            // Switch gates
            if (sp.gates) {
                for (let gi = 0; gi < sp.gates.length; gi++) {
                    const gt = sp.gates[gi];
                    if (!this.gateUnlocked[gi] && Math.hypot(c.x - gt.switchPos.x, c.y - gt.switchPos.y) <= gt.switchRadius + ORBIT_BALL_RADIUS) {
                        this.gateUnlocked[gi] = true;
                        switchTriggered = true;
                        switchPos = { x: gt.switchPos.x, y: gt.switchPos.y };
                    }
                }
            }
            // Wormhole Portals (using clone's portalCooldown!)
            if (sp.portals && c.portalCooldown <= 0) {
                for (const portal of sp.portals) {
                    const dA = Math.hypot(c.x - portal.a.x, c.y - portal.a.y);
                    const dB = Math.hypot(c.x - portal.b.x, c.y - portal.b.y);
                    if (dA < portal.radius + ORBIT_BALL_RADIUS * 0.45) {
                        const cSpeed = Math.max(240, Math.hypot(c.vx, c.vy));
                        const ang = portal.exitAngleB !== undefined ? portal.exitAngleB : Math.atan2(c.vy, c.vx);
                        const dirX = Math.cos(ang);
                        const dirY = Math.sin(ang);
                        c.x = portal.b.x + dirX * (portal.radius + ORBIT_BALL_RADIUS + 6);
                        c.y = portal.b.y + dirY * (portal.radius + ORBIT_BALL_RADIUS + 6);
                        c.prevX = c.x;
                        c.prevY = c.y;
                        c.vx = dirX * cSpeed;
                        c.vy = dirY * cSpeed;
                        c.portalCooldown = 0.48;
                        c.trail.length = 0;
                        clonePortal = { from: { x: portal.a.x, y: portal.a.y }, to: { x: portal.b.x, y: portal.b.y }, color: portal.color };
                        break;
                    } else if (dB < portal.radius + ORBIT_BALL_RADIUS * 0.45) {
                        const cSpeed = Math.max(240, Math.hypot(c.vx, c.vy));
                        const ang = portal.exitAngleA !== undefined ? portal.exitAngleA : Math.atan2(c.vy, c.vx);
                        const dirX = Math.cos(ang);
                        const dirY = Math.sin(ang);
                        c.x = portal.a.x + dirX * (portal.radius + ORBIT_BALL_RADIUS + 6);
                        c.y = portal.a.y + dirY * (portal.radius + ORBIT_BALL_RADIUS + 6);
                        c.prevX = c.x;
                        c.prevY = c.y;
                        c.vx = dirX * cSpeed;
                        c.vy = dirY * cSpeed;
                        c.portalCooldown = 0.48;
                        c.trail.length = 0;
                        clonePortal = { from: { x: portal.b.x, y: portal.b.y }, to: { x: portal.a.x, y: portal.a.y }, color: portal.color };
                        break;
                    }
                }
            }
            // Gravity Flip Prisms (per-clone gravitySign parity without perturbing main Buddy!)
            if (sp.gravFlips && (c.gravFlipCooldown ?? 0) <= 0) {
                for (let gi = 0; gi < sp.gravFlips.length; gi++) {
                    const gf = sp.gravFlips[gi];
                    if (Math.hypot(c.x - gf.x, c.y - gf.y) < gf.radius + ORBIT_BALL_RADIUS * 0.55) {
                        const curSign: 1 | -1 = c.gravitySign ?? this.gravitySign;
                        const nextSign: 1 | -1 = gf.targetSign ?? (curSign > 0 ? -1 : 1);
                        c.gravitySign = nextSign;
                        c.gravFlipCooldown = 0.52;
                        c.vy *= 0.45;
                        c.vy += nextSign * 110;
                        c.overdrive = Math.min(1, c.overdrive + 0.3);
                        this.flipFlash[gi] = 1.0;
                        cloneGravityFlipped = { sign: nextSign, x: gf.x, y: gf.y };
                        break;
                    }
                }
            }
            // Star Cannons (instant aim-aligned blast for clones!)
            if (sp.cannons && (c.cannonCooldown ?? 0) <= 0) {
                for (let ci = 0; ci < sp.cannons.length; ci++) {
                    const cn = sp.cannons[ci];
                    if (Math.hypot(c.x - cn.x, c.y - cn.y) < cn.radius + ORBIT_BALL_RADIUS * 0.6) {
                        const ang = this.getCannonAimAngle(ci, this.simTime);
                        const fSpd = cn.fireSpeed ?? 740;
                        const dirX = Math.cos(ang);
                        const dirY = Math.sin(ang);
                        c.x = cn.x + dirX * (cn.radius + ORBIT_BALL_RADIUS * 0.65);
                        c.y = cn.y + dirY * (cn.radius + ORBIT_BALL_RADIUS * 0.65);
                        c.prevX = c.x;
                        c.prevY = c.y;
                        c.vx = dirX * fSpd;
                        c.vy = dirY * fSpd;
                        c.overdrive = Math.min(1, c.overdrive + 0.58);
                        c.cannonCooldown = 0.48;
                        this.cannonFlash[ci] = 1.0;
                        cloneCannonFired = { idx: ci, x: cn.x, y: cn.y, angle: ang, color: cn.color ?? '#F59E0B' };
                        break;
                    }
                }
            }
            // Player strokes (Normal / Bounce / Boost / Magnet) + full wobbleAmp & bounceFlash visual parity!
            for (const st of this.strokes) {
                const pts = st.points;
                if (pts.length < 2) continue;
                let bestDist = Infinity;
                let bestCx = 0;
                let bestCy = 0;
                let bestTx = 1;
                let bestTy = 0;
                let bestSegIdx = 0;
                let bestSegT = 0;
                for (let i = 0; i < pts.length - 1; i++) {
                    const hit = pointToSegmentDistanceInto(c.x, c.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, this._segOut);
                    if (hit.dist < bestDist) {
                        bestDist = hit.dist;
                        bestCx = hit.cx;
                        bestCy = hit.cy;
                        bestSegIdx = i;
                        bestSegT = hit.t;
                        const sLen = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) || 1;
                        bestTx = (pts[i + 1].x - pts[i].x) / sLen;
                        bestTy = (pts[i + 1].y - pts[i].y) / sLen;
                    }
                }
                if (bestDist < minInkR + (st.kind === 'magnet' ? 28 : 0)) {
                    const nx = bestDist > 0.001 ? (c.x - bestCx) / bestDist : -bestTy;
                    const ny = bestDist > 0.001 ? (c.y - bestCy) / bestDist : bestTx;
                    if (st.kind === 'magnet') {
                        c.vx += -nx * 2200 * subDt;
                        c.vy += (-ny * 2200 - cloneGy) * subDt;
                    }
                    if (bestDist < minInkR) {
                        c.x = bestCx + nx * minInkR;
                        c.y = bestCy + ny * minInkR;
                        const vn = c.vx * nx + c.vy * ny;
                        const hitFrac = (bestSegIdx + bestSegT) / Math.max(1, pts.length - 1);
                        if (vn < 0) {
                            const rest = st.kind === 'bounce' ? 1.38 : st.kind === 'normal' ? 0.2 : 0.1;
                            c.vx -= (1 + rest) * vn * nx;
                            c.vy -= (1 + rest) * vn * ny;
                            if (st.kind === 'bounce') {
                                const outN = c.vx * nx + c.vy * ny;
                                if (outN < 450) {
                                    c.vx += nx * (450 - outN);
                                    c.vy += ny * (450 - outN);
                                }
                            }
                            const imp = Math.abs(vn);
                            if (imp > 65 || st.kind === 'bounce') {
                                st.bounceFlash = Math.max(st.bounceFlash ?? 0, st.kind === 'bounce' ? 0.95 : 0.55);
                                st.wobbleAmp = Math.max(st.wobbleAmp ?? 0, st.kind === 'bounce' ? 7.2 : Math.min(4.8, imp * 0.015));
                                st.wobblePhase = 0;
                                st.wobbleNx = -nx;
                                st.wobbleNy = -ny;
                                st.wobbleCenterT = hitFrac;
                            }
                        }
                        if (st.kind === 'boost' || st.kind === 'magnet') {
                            const slopeEff = st.kind === 'boost' ? computeBoostSlopeEfficiency(bestTy) : 1.0;
                            if (slopeEff > 0.05) {
                                const vt = c.vx * bestTx + c.vy * bestTy;
                                const dirS = st.kind === 'magnet' && vt < -35 ? -1 : 1;
                                c.vx += bestTx * dirS * (840 * slopeEff) * subDt;
                                c.vy += bestTy * dirS * (840 * slopeEff) * subDt;
                            }
                            st.bounceFlash = Math.max(st.bounceFlash ?? 0, 0.35);
                        }
                    }
                }
            }
            // Bumpers & Boost Rings (emit stereo harmonic SFX + combo events!)
            if (sp.bumpers) {
                for (let bi = 0; bi < sp.bumpers.length; bi++) {
                    const bm = sp.bumpers[bi];
                    const dx = c.x - bm.x;
                    const dy = c.y - bm.y;
                    const d = Math.hypot(dx, dy);
                    if (d < bm.radius + ORBIT_BALL_RADIUS) {
                        const nx = d > 0.001 ? dx / d : 0;
                        const ny = d > 0.001 ? dy / d : -1;
                        c.x = bm.x + nx * (bm.radius + ORBIT_BALL_RADIUS + 2);
                        c.y = bm.y + ny * (bm.radius + ORBIT_BALL_RADIUS + 2);
                        const kick = Math.max(bm.power ?? 575, Math.hypot(c.vx, c.vy) * 1.12);
                        c.vx = nx * kick;
                        c.vy = ny * kick;
                        c.overdrive = Math.min(1, c.overdrive + 0.4);
                        this.ball.pinballChain = Math.min(12, this.ball.pinballChain + 1);
                        this.bumperFlash[bi] = 1.0;
                        cloneBumperHit = {
                            idx: bi,
                            x: bm.x,
                            y: bm.y,
                            chain: this.ball.pinballChain,
                            color: bm.color ?? '#FB7185',
                        };
                    }
                }
            }
            if (sp.boostRings && (c.ringCooldown ?? 0) <= 0) {
                for (let ri = 0; ri < sp.boostRings.length; ri++) {
                    const rg = sp.boostRings[ri];
                    if (Math.hypot(c.x - rg.x, c.y - rg.y) < rg.radius + ORBIT_BALL_RADIUS * 0.55) {
                        const tSpd = Math.max(rg.boostSpeed ?? 700, Math.hypot(c.vx, c.vy));
                        c.vx = Math.cos(rg.angle) * tSpd;
                        c.vy = Math.sin(rg.angle) * tSpd;
                        c.overdrive = Math.min(1, c.overdrive + 0.6);
                        c.ringCooldown = 0.28;
                        this.ringFlash[ri] = 1.0;
                        cloneBoostRing = {
                            idx: ri,
                            x: rg.x,
                            y: rg.y,
                            angle: rg.angle,
                            color: rg.color ?? '#14B8A6',
                        };
                        break;
                    }
                }
            }
            // StarBombs (clones can trigger Domino StarBombs!)
            if (sp.bombs) {
                for (let bi = 0; bi < sp.bombs.length; bi++) {
                    if (this.bombDetonated[bi]) continue;
                    const bm = sp.bombs[bi];
                    if (Math.hypot(c.x - bm.x, c.y - bm.y) < bm.radius + ORBIT_BALL_RADIUS + 4) {
                        const det = this._detonateStarBomb(bi, c);
                        if (det) {
                            bombDetonated = det;
                            if (det.pickedStar) starPicked = true;
                            if (det.refilledInk) starInkRefilled = true;
                            if (det.shatteredAny) crystalShattered = { x: bm.x, y: bm.y, wasNormal: det.shatteredNormal };
                        }
                    }
                }
            }
            // Stars
            const cPickR = ORBIT_BALL_RADIUS + 30;
            for (const st of this.stars) {
                if (!st.collected && Math.hypot(c.x - st.x, c.y - st.y) < cPickR) {
                    st.collected = true;
                    starPicked = true;
                    c.overdrive = Math.min(1, c.overdrive + 0.25);
                    const refill = Math.round(sp.inkBudget * refillFrac);
                    if (refill > 0) {
                        this.bonusInkEarned += refill;
                        starInkRefilled = true;
                    }
                }
            }
            // Goal Capture!
            for (const pl of sp.planets) {
                if (pl.isGoal && Math.hypot(pl.x - c.x, pl.y - c.y) <= pl.radius + ORBIT_BALL_RADIUS) {
                    return {
                        starPicked,
                        starInkRefilled,
                        switchTriggered,
                        switchPos,
                        cloneBumperHit,
                        cloneBoostRing,
                        clonePortal,
                        cloneGravityFlipped,
                        cloneCannonFired,
                        bombDetonated,
                        crystalShattered,
                        wonGoal: { planet: pl, x: c.x, y: c.y },
                    };
                }
            }
            // Crystals & bounds (only pops this clone!)
            const cSpd = Math.hypot(c.vx, c.vy);
            for (let ci = 0; ci < sp.crystals.length; ci++) {
                if (this.brokenCrystals[ci]) continue;
                const cr = sp.crystals[ci];
                const cp = getCrystalPosInto(cr, this.simTime, this._crysOut);
                if (Math.hypot(c.x - cp.x, c.y - cp.y) < cr.radius * hurtMul + ORBIT_BALL_RADIUS * ballHurtMul) {
                    if (cr.breakable && (cSpd >= 340 || c.overdrive >= 0.42)) {
                        this.brokenCrystals[ci] = true;
                        crystalShattered = { x: cp.x, y: cp.y, wasNormal: false };
                    } else {
                        c.active = false;
                        break;
                    }
                }
            }
            if (c.active && (c.x < -80 || c.x > 1360 || c.y > 820 || c.y < -200)) {
                c.active = false;
            }
        }
        return {
            starPicked,
            starInkRefilled,
            switchTriggered,
            switchPos,
            cloneBumperHit,
            cloneBoostRing,
            clonePortal,
            cloneGravityFlipped,
            cloneCannonFired,
            bombDetonated,
            crystalShattered,
        };
    }

    /** Generic circle-vs-OBB collision used by Seesaws, Rolling Boulders, and Twin Buddy. */
    private _collideBodyWithOBB(
        body: { x: number; y: number; vx: number; vy: number },
        radius: number,
        cx: number,
        cy: number,
        w: number,
        h: number,
        angle: number,
        bouncy = false
    ): { contact: boolean; hit: boolean; impactSpeed: number; nx: number; ny: number; localX: number } {
        const cos = Math.cos(-angle);
        const sin = Math.sin(-angle);
        const dx = body.x - cx;
        const dy = body.y - cy;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const hw = w * 0.5;
        const hh = h * 0.5;
        const clampedX = Math.max(-hw, Math.min(hw, lx));
        const clampedY = Math.max(-hh, Math.min(hh, ly));
        const dLx = lx - clampedX;
        const dLy = ly - clampedY;
        const dist = Math.hypot(dLx, dLy);
        if (dist >= radius) {
            return { contact: false, hit: false, impactSpeed: 0, nx: 0, ny: -1, localX: lx };
        }
        let lnx = 0;
        let lny = -1;
        let pen = 0;
        if (dist > 0.0001) {
            lnx = dLx / dist;
            lny = dLy / dist;
            pen = radius - dist;
        } else {
            const penX = hw - Math.abs(lx);
            const penY = hh - Math.abs(ly);
            if (penX < penY) {
                lnx = lx >= 0 ? 1 : -1;
                lny = 0;
                pen = penX + radius;
            } else {
                lnx = 0;
                lny = ly >= 0 ? 1 : -1;
                pen = penY + radius;
            }
        }
        const wCos = Math.cos(angle);
        const wSin = Math.sin(angle);
        const nx = lnx * wCos - lny * wSin;
        const ny = lnx * wSin + lny * wCos;
        body.x += nx * pen;
        body.y += ny * pen;
        const vn = body.vx * nx + body.vy * ny;
        let imp = 0;
        if (vn < 0) {
            imp = Math.abs(vn);
            const rest = bouncy ? 1.18 : imp <= 60 ? 0 : Math.min(0.2, ((imp - 60) / 90) * 0.2);
            body.vx -= (1 + rest) * vn * nx;
            body.vy -= (1 + rest) * vn * ny;
            if (bouncy) {
                body.vy = Math.min(body.vy, -540);
                body.vx += 75;
            }
        }
        return { contact: true, hit: bouncy || imp > 130, impactSpeed: imp, nx, ny, localX: clampedX };
    }

    private _stepSeesawsSubstep(subDt: number): void {
        const seesaws = this.spec.seesaws;
        if (!seesaws || seesaws.length === 0) return;
        for (let i = 0; i < seesaws.length; i++) {
            const sw = seesaws[i];
            const st = this.seesawStates[i];
            if (!st) continue;
            const initAng = sw.initialAngle ?? 0;
            const maxAng = sw.maxAngle ?? 0.48;
            const stiff = sw.restoring ?? 1.0;
            const alpha = -stiff * (st.angle - initAng) - 2.4 * st.angVel;
            st.angVel += alpha * subDt;
            st.angle += st.angVel * subDt;
            if (st.angle > maxAng) {
                st.angle = maxAng;
                if (st.angVel > 0) st.angVel = 0;
            } else if (st.angle < -maxAng) {
                st.angle = -maxAng;
                if (st.angVel < 0) st.angVel = 0;
            }
        }
    }

    /** Collides a circular dynamic body (Hero, Rolling Boulder, or Twin Buddy) against all rotating StarSpinner blades! */
    private _collideBodyWithSpinners(
        body: { x: number; y: number; vx: number; vy: number },
        bodyRadius: number,
        emitHeroEvent: boolean
    ): {
        hit: boolean;
        contact: boolean;
        nx: number;
        ny: number;
        impactSpeed: number;
        bouncy: boolean;
        spinnerEvent?: { idx: number; x: number; y: number; color: string; bouncy: boolean };
    } {
        const spinners = this.spec.spinners;
        if (!spinners || spinners.length === 0) {
            return { hit: false, contact: false, nx: 0, ny: -1, impactSpeed: 0, bouncy: false };
        }
        let hit = false;
        let contact = false;
        let outNx = 0;
        let outNy = -1;
        let bestImpact = 0;
        let anyBouncy = false;
        let spinnerEvent: { idx: number; x: number; y: number; color: string; bouncy: boolean } | undefined;

        for (let si = 0; si < spinners.length; si++) {
            const sn = spinners[si];
            const angle0 = this.spinnerAngles[si] ?? sn.initialAngle ?? 0;
            const bladeCount = sn.bladeCount ?? 4;
            const halfW = (sn.bladeWidth ?? 18) * 0.5;
            const minR = bodyRadius + halfW;
            const stepAng = (Math.PI * 2) / bladeCount;

            for (let k = 0; k < bladeCount; k++) {
                const a = angle0 + k * stepAng;
                const x2 = sn.x + Math.cos(a) * sn.radius;
                const y2 = sn.y + Math.sin(a) * sn.radius;
                const seg = pointToSegmentDistanceInto(body.x, body.y, sn.x, sn.y, x2, y2, this._segOut);
                if (seg.dist >= minR) continue;

                let nx: number;
                let ny: number;
                if (seg.dist > 0.0001) {
                    nx = (body.x - seg.cx) / seg.dist;
                    ny = (body.y - seg.cy) / seg.dist;
                } else {
                    const sgn = sn.angularSpeed >= 0 ? 1 : -1;
                    nx = -Math.sin(a) * sgn;
                    ny = Math.cos(a) * sgn;
                }
                body.x = seg.cx + nx * (minR + 0.5);
                body.y = seg.cy + ny * (minR + 0.5);

                // Exact kinematic blade surface velocity v_blade = omega x r
                const rx = seg.cx - sn.x;
                const ry = seg.cy - sn.y;
                const bladeVx = -sn.angularSpeed * ry;
                const bladeVy = sn.angularSpeed * rx;
                const relVx = body.vx - bladeVx;
                const relVy = body.vy - bladeVy;
                const relVn = relVx * nx + relVy * ny;

                contact = true;
                outNx = nx;
                outNy = ny;

                if (relVn < 0) {
                    const rest = sn.bouncy ? 1.18 : 0.48;
                    const j = -(1 + rest) * relVn;
                    body.vx += j * nx;
                    body.vy += j * ny;

                    // Tangential scoop transfer so spinning windmill paddles gracefully carry & fling Buddy!
                    const tx = -ny;
                    const ty = nx;
                    const relVt = (body.vx - bladeVx) * tx + (body.vy - bladeVy) * ty;
                    const scoop = sn.bouncy ? 0.55 : 0.42;
                    body.vx -= relVt * scoop * tx;
                    body.vy -= relVt * scoop * ty;

                    if (sn.bouncy) {
                        const outN = body.vx * nx + body.vy * ny;
                        if (outN < 440) {
                            body.vx += nx * (440 - outN);
                            body.vy += ny * (440 - outN);
                        }
                    }

                    const imp = Math.abs(relVn) + Math.hypot(bladeVx, bladeVy) * 0.35;
                    if (imp > 45 || sn.bouncy) {
                        hit = true;
                        if (sn.bouncy) anyBouncy = true;
                        if (imp > bestImpact) bestImpact = imp;
                        this.spinnerFlash[si] = 1.0;
                        if (emitHeroEvent && (this.spinnerCooldown[si] ?? 0) <= 0) {
                            this.spinnerCooldown[si] = 0.18;
                            spinnerEvent = {
                                idx: si,
                                x: seg.cx,
                                y: seg.cy,
                                color: sn.color ?? (sn.bouncy ? '#F472B6' : '#38BDF8'),
                                bouncy: Boolean(sn.bouncy),
                            };
                        }
                    }
                }
            }
        }
        return { hit, contact, nx: outNx, ny: outNy, impactSpeed: bestImpact, bouncy: anyBouncy, spinnerEvent };
    }

    private _collideBodyWithSeesaws(
        body: { x: number; y: number; vx: number; vy: number },
        radius: number,
        mass: number,
        subDt: number
    ): { contact: boolean; hit: boolean; impactSpeed: number; nx: number; ny: number; creak?: { x: number; y: number; intensity: number } } {
        const seesaws = this.spec.seesaws;
        if (!seesaws || seesaws.length === 0) {
            return { contact: false, hit: false, impactSpeed: 0, nx: 0, ny: -1 };
        }
        let anyContact = false;
        let anyHit = false;
        let maxImp = 0;
        let outNx = 0;
        let outNy = -1;
        let creak: { x: number; y: number; intensity: number } | undefined;
        for (let i = 0; i < seesaws.length; i++) {
            const sw = seesaws[i];
            const st = this.seesawStates[i];
            if (!st) continue;
            const prevAngVel = st.angVel;
            const res = this._collideBodyWithOBB(body, radius, sw.x, sw.y, sw.w, sw.h ?? 20, st.angle, false);
            if (res.contact) {
                anyContact = true;
                outNx = res.nx;
                outNy = res.ny;
                const onTopSign = res.ny < 0 ? 1 : -1;
                const gravityTorque = (res.localX / Math.max(60, sw.w * 0.5)) * mass * 2.85 * onTopSign;
                const impactTorque = (res.localX / Math.max(60, sw.w * 0.5)) * mass * Math.min(2.6, res.impactSpeed * 0.008) * onTopSign;
                st.angVel = Math.max(-2.6, Math.min(2.6, st.angVel + (gravityTorque + impactTorque * 12) * subDt));
                const surfVy = st.angVel * res.localX * Math.cos(st.angle);
                const surfVx = -st.angVel * res.localX * Math.sin(st.angle);
                body.vx += (surfVx - body.vx * 0.01) * 0.06;
                body.vy += Math.min(0, surfVy) * 0.12;
                if (res.hit) {
                    anyHit = true;
                    if (res.impactSpeed > maxImp) maxImp = res.impactSpeed;
                }
                const angDelta = Math.abs(st.angVel - prevAngVel);
                if (res.impactSpeed >= 45 || (angDelta >= 0.0015 && Math.abs(st.angVel) >= 0.06)) {
                    const intensity = Math.max(0.25, Math.min(1, Math.max(res.impactSpeed / 260, Math.abs(st.angVel) / 0.85)));
                    if (!creak || intensity > creak.intensity) {
                        creak = { x: sw.x, y: sw.y, intensity };
                    }
                }
            }
        }
        return { contact: anyContact, hit: anyHit, impactSpeed: maxImp, nx: outNx, ny: outNy, creak };
    }

    private _stepBouldersSubstep(
        subDt: number,
        skyGy: number
    ): {
        switchTriggered: boolean;
        switchPos?: Vec2;
        crystalShattered?: { x: number; y: number; wasNormal: boolean };
        seesawCreak?: { x: number; y: number; intensity: number };
        boulderImpact?: { x: number; y: number; speed: number; hitBuddy?: boolean };
    } {
        let switchTriggered = false;
        let switchPos: Vec2 | undefined;
        let crystalShattered: { x: number; y: number; wasNormal: boolean } | undefined;
        let seesawCreak: { x: number; y: number; intensity: number } | undefined;
        let boulderImpact: { x: number; y: number; speed: number; hitBuddy?: boolean } | undefined;
        const noteBoulderHit = (x: number, y: number, speed: number, hitBuddy = false) => {
            if (speed < 105 && !hitBuddy) return;
            if (!boulderImpact || speed > boulderImpact.speed || (hitBuddy && !boulderImpact.hitBuddy)) {
                boulderImpact = { x, y, speed, hitBuddy: hitBuddy || undefined };
            }
        };
        const sp = this.spec;
        for (const bd of this.boulderStates) {
            if (!bd.alive) continue;
            bd.vy += skyGy * 1.05 * subDt;
            const spd = Math.hypot(bd.vx, bd.vy);
            if (spd > 820) {
                bd.vx = (bd.vx / spd) * 820;
                bd.vy = (bd.vy / spd) * 820;
            }
            bd.x += bd.vx * subDt;
            bd.y += bd.vy * subDt;
            bd.rot += (bd.vx / Math.max(10, bd.radius)) * subDt;

            for (const plat of sp.platforms) {
                const pHit = this._collideBodyWithOBB(bd, bd.radius, plat.x, plat.y, plat.w, plat.h, plat.angle, Boolean(plat.bouncy));
                if (pHit.hit) noteBoulderHit(bd.x, bd.y + bd.radius * 0.7, pHit.impactSpeed);
            }
            const swHit = this._collideBodyWithSeesaws(bd, bd.radius, bd.mass, subDt);
            this._collideBodyWithSpinners(bd, bd.radius, false);
            if (swHit.hit) noteBoulderHit(bd.x, bd.y + bd.radius * 0.7, swHit.impactSpeed);
            if (swHit.creak && (!seesawCreak || swHit.creak.intensity > seesawCreak.intensity)) {
                seesawCreak = swHit.creak;
            }

            const minInkR = bd.radius + 6;
            for (const st of this.strokes) {
                const pts = st.points;
                if (pts.length < 2) continue;
                let bestDist = Infinity;
                let bestCx = 0;
                let bestCy = 0;
                let bestX1 = 0;
                let bestY1 = 0;
                let bestX2 = 0;
                let bestY2 = 0;
                for (let i = 0; i < pts.length - 1; i++) {
                    const hit = pointToSegmentDistanceInto(bd.x, bd.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, this._segOut);
                    if (hit.dist < bestDist) {
                        bestDist = hit.dist;
                        bestCx = hit.cx;
                        bestCy = hit.cy;
                        bestX1 = pts[i].x;
                        bestY1 = pts[i].y;
                        bestX2 = pts[i + 1].x;
                        bestY2 = pts[i + 1].y;
                    }
                }
                if (bestDist < minInkR) {
                    const segLen = Math.hypot(bestX2 - bestX1, bestY2 - bestY1) || 1;
                    const tx = (bestX2 - bestX1) / segLen;
                    const ty = (bestY2 - bestY1) / segLen;
                    const nx = bestDist > 0.0001 ? (bd.x - bestCx) / bestDist : -ty;
                    const ny = bestDist > 0.0001 ? (bd.y - bestCy) / bestDist : tx;
                    bd.x = bestCx + nx * minInkR;
                    bd.y = bestCy + ny * minInkR;
                    const vn = bd.vx * nx + bd.vy * ny;
                    if (vn < 0) {
                        noteBoulderHit(bestCx, bestCy, -vn);
                        const rest = st.kind === 'bounce' ? 1.15 : 0.16;
                        bd.vx -= (1 + rest) * vn * nx;
                        bd.vy -= (1 + rest) * vn * ny;
                    }
                    if (st.kind === 'boost') {
                        const slopeEff = computeBoostSlopeEfficiency(ty);
                        const curVt = bd.vx * tx + bd.vy * ty;
                        if (slopeEff > 0.05 && curVt < 420 + 200 * slopeEff) {
                            bd.vx += tx * (840 * slopeEff) * subDt;
                            bd.vy += ty * (840 * slopeEff) * subDt;
                        }
                    }
                }
            }

            if (sp.gates) {
                for (let gi = 0; gi < sp.gates.length; gi++) {
                    const gt = sp.gates[gi];
                    if (!this.gateUnlocked[gi]) {
                        if (Math.hypot(bd.x - gt.switchPos.x, bd.y - gt.switchPos.y) <= gt.switchRadius + bd.radius + 4) {
                            this.gateUnlocked[gi] = true;
                            switchTriggered = true;
                            switchPos = { x: gt.switchPos.x, y: gt.switchPos.y };
                        }
                    }
                }
            }

            for (let ci = 0; ci < sp.crystals.length; ci++) {
                if (this.brokenCrystals[ci]) continue;
                const cr = sp.crystals[ci];
                if (!cr.breakable) continue;
                const cPos = getCrystalPosInto(cr, this.simTime, this._crysOut);
                if (Math.hypot(bd.x - cPos.x, bd.y - cPos.y) <= cr.radius + bd.radius + 4) {
                    this.brokenCrystals[ci] = true;
                    crystalShattered = { x: cPos.x, y: cPos.y, wasNormal: false };
                    noteBoulderHit(cPos.x, cPos.y, Math.max(240, Math.hypot(bd.vx, bd.vy)));
                }
            }

            const b = this.ball;
            if (b.alive && !b.captured) {
                const dx = b.x - bd.x;
                const dy = b.y - bd.y;
                const d = Math.hypot(dx, dy);
                const minD = ORBIT_BALL_RADIUS + bd.radius;
                if (d < minD && d > 0.001) {
                    const nx = dx / d;
                    const ny = dy / d;
                    const pen = minD - d;
                    b.x += nx * pen * 0.65;
                    b.y += ny * pen * 0.65;
                    bd.x -= nx * pen * 0.35;
                    bd.y -= ny * pen * 0.35;
                    const rvn = (b.vx - bd.vx) * nx + (b.vy - bd.vy) * ny;
                    if (rvn < 0) {
                        noteBoulderHit((b.x + bd.x) * 0.5, (b.y + bd.y) * 0.5, -rvn, true);
                        const j = -1.15 * rvn;
                        b.vx += j * 0.6 * nx;
                        b.vy += j * 0.6 * ny;
                        bd.vx -= j * 0.4 * nx;
                        bd.vy -= j * 0.4 * ny;
                    }
                }
            }

            if (bd.x < -120 || bd.x > 1400 || bd.y < -140 || bd.y > 880) {
                bd.alive = false;
            }
        }
        return { switchTriggered, switchPos, crystalShattered, seesawCreak, boulderImpact };
    }

    private _stepTwinSubstep(
        subDt: number,
        skyGy: number,
        refillFrac: number
    ): {
        starPicked: boolean;
        starInkRefilled: boolean;
        switchTriggered: boolean;
        switchPos?: Vec2;
        crashed: boolean;
        crashReason?: 'crystal' | 'bounds';
    } {
        const tw = this.twinState;
        const sp = this.spec;
        if (!tw || !tw.alive || tw.captured) {
            return { starPicked: false, starInkRefilled: false, switchTriggered: false, crashed: false };
        }
        if (!tw.spawned) {
            tw.delayLeft -= subDt;
            if (tw.delayLeft <= 0) {
                tw.spawned = true;
                tw.vx = sp.twin?.launchVx ?? sp.launchVx ?? 32;
                tw.vy = 0;
            }
            return { starPicked: false, starInkRefilled: false, switchTriggered: false, crashed: false };
        }

        let starPicked = false;
        let starInkRefilled = false;
        let switchTriggered = false;
        let switchPos: Vec2 | undefined;
        if (tw.portalCooldown > 0) tw.portalCooldown = Math.max(0, tw.portalCooldown - subDt);

        let ax = 0;
        let ay = skyGy;
        if (sp.winds) {
            for (const wz of sp.winds) {
                if (tw.x >= wz.x && tw.x <= wz.x + wz.w && tw.y >= wz.y && tw.y <= wz.y + wz.h) {
                    ax += wz.fx;
                    ay += wz.fy;
                }
            }
        }
        for (const pl of sp.planets) {
            const dx = pl.x - tw.x;
            const dy = pl.y - tw.y;
            const dist = Math.hypot(dx, dy);
            if (dist < pl.gravityRadius && dist > 1) {
                const effDist = Math.max(dist, pl.radius + 14);
                const falloff = 1 - Math.pow(dist / pl.gravityRadius, 1.8);
                const accel = (pl.strength / (effDist * effDist)) * falloff;
                ax += (dx / dist) * accel;
                ay += (dy / dist) * accel;
            }
        }
        tw.vx += ax * subDt;
        tw.vy += ay * subDt;
        const spd = Math.hypot(tw.vx, tw.vy);
        if (spd > 960) {
            tw.vx = (tw.vx / spd) * 960;
            tw.vy = (tw.vy / spd) * 960;
        }
        tw.x += tw.vx * subDt;
        tw.y += tw.vy * subDt;
        tw.rot += (tw.vx / ORBIT_BALL_RADIUS) * subDt;

        for (const plat of sp.platforms) {
            this._collideBodyWithOBB(tw, ORBIT_BALL_RADIUS, plat.x, plat.y, plat.w, plat.h, plat.angle, Boolean(plat.bouncy));
        }
        this._collideBodyWithSeesaws(tw, ORBIT_BALL_RADIUS, 0.9, subDt);
        this._collideBodyWithSpinners(tw, ORBIT_BALL_RADIUS, false);

        if (sp.gates) {
            for (let gi = 0; gi < sp.gates.length; gi++) {
                const gt = sp.gates[gi];
                if (!this.gateUnlocked[gi]) {
                    if (Math.hypot(tw.x - gt.switchPos.x, tw.y - gt.switchPos.y) <= gt.switchRadius + ORBIT_BALL_RADIUS) {
                        this.gateUnlocked[gi] = true;
                        switchTriggered = true;
                        switchPos = { x: gt.switchPos.x, y: gt.switchPos.y };
                    } else {
                        const hitG = pointToSegmentDistanceInto(tw.x, tw.y, gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, this._segOut);
                        const minR = ORBIT_BALL_RADIUS + 8;
                        if (hitG.dist < minR && hitG.dist > 0.0001) {
                            const nx = (tw.x - hitG.cx) / hitG.dist;
                            const ny = (tw.y - hitG.cy) / hitG.dist;
                            tw.x = hitG.cx + nx * minR;
                            tw.y = hitG.cy + ny * minR;
                            const vn = tw.vx * nx + tw.vy * ny;
                            if (vn < 0) {
                                tw.vx -= 1.82 * vn * nx;
                                tw.vy -= 1.82 * vn * ny;
                            }
                        }
                    }
                }
            }
        }

        const minInkR = ORBIT_BALL_RADIUS + 6;
        for (const st of this.strokes) {
            const pts = st.points;
            if (pts.length < 2) continue;
            let bestDist = Infinity;
            let bestCx = 0;
            let bestCy = 0;
            let bestX1 = 0;
            let bestY1 = 0;
            let bestX2 = 0;
            let bestY2 = 0;
            for (let i = 0; i < pts.length - 1; i++) {
                const hit = pointToSegmentDistanceInto(tw.x, tw.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, this._segOut);
                if (hit.dist < bestDist) {
                    bestDist = hit.dist;
                    bestCx = hit.cx;
                    bestCy = hit.cy;
                    bestX1 = pts[i].x;
                    bestY1 = pts[i].y;
                    bestX2 = pts[i + 1].x;
                    bestY2 = pts[i + 1].y;
                }
            }
            if (bestDist < minInkR) {
                const segLen = Math.hypot(bestX2 - bestX1, bestY2 - bestY1) || 1;
                const tx = (bestX2 - bestX1) / segLen;
                const ty = (bestY2 - bestY1) / segLen;
                const nx = bestDist > 0.0001 ? (tw.x - bestCx) / bestDist : -ty;
                const ny = bestDist > 0.0001 ? (tw.y - bestCy) / bestDist : tx;
                tw.x = bestCx + nx * minInkR;
                tw.y = bestCy + ny * minInkR;
                const vn = tw.vx * nx + tw.vy * ny;
                if (vn < 0) {
                    const rest = st.kind === 'bounce' ? 1.32 : Math.abs(vn) <= 60 ? 0 : 0.24;
                    tw.vx -= (1 + rest) * vn * nx;
                    tw.vy -= (1 + rest) * vn * ny;
                    if (st.kind === 'bounce') {
                        const outVn = tw.vx * nx + tw.vy * ny;
                        if (outVn < 500) {
                            tw.vx += nx * (500 - outVn);
                            tw.vy += ny * (500 - outVn);
                        }
                    }
                }
                if (st.kind === 'boost') {
                    const slopeEff = computeBoostSlopeEfficiency(ty);
                    const curVt = tw.vx * tx + tw.vy * ty;
                    if (slopeEff > 0.05 && curVt < 420 + 220 * slopeEff) {
                        tw.vx += tx * (860 * slopeEff) * subDt;
                        tw.vy += ty * (860 * slopeEff) * subDt;
                    }
                }
            }
        }

        if (sp.portals && tw.portalCooldown <= 0) {
            for (const p of sp.portals) {
                const hitA = Math.hypot(tw.x - p.a.x, tw.y - p.a.y) < p.radius + ORBIT_BALL_RADIUS * 0.55;
                const hitB = !hitA && Math.hypot(tw.x - p.b.x, tw.y - p.b.y) < p.radius + ORBIT_BALL_RADIUS * 0.55;
                if (hitA || hitB) {
                    const dest = hitA ? p.b : p.a;
                    const exitAngle = hitA ? p.exitAngleB : p.exitAngleA;
                    const spdNow = Math.max(380, Math.hypot(tw.vx, tw.vy));
                    const dirX = exitAngle !== undefined ? Math.cos(exitAngle) : tw.vx / (Math.hypot(tw.vx, tw.vy) || 1);
                    const dirY = exitAngle !== undefined ? Math.sin(exitAngle) : tw.vy / (Math.hypot(tw.vx, tw.vy) || 1);
                    tw.x = dest.x + dirX * (p.radius + ORBIT_BALL_RADIUS * 0.65);
                    tw.y = dest.y + dirY * (p.radius + ORBIT_BALL_RADIUS * 0.65);
                    tw.vx = dirX * spdNow;
                    tw.vy = dirY * spdNow;
                    tw.portalCooldown = 0.42;
                    break;
                }
            }
        }

        for (const st of this.stars) {
            if (!st.collected && Math.hypot(tw.x - st.x, tw.y - st.y) < ORBIT_BALL_RADIUS + 29) {
                st.collected = true;
                starPicked = true;
                const refill = Math.round(sp.inkBudget * refillFrac);
                if (refill > 0) {
                    this.bonusInkEarned += refill;
                    starInkRefilled = true;
                }
            }
        }

        for (const pl of sp.planets) {
            const dx = pl.x - tw.x;
            const dy = pl.y - tw.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= pl.radius + ORBIT_BALL_RADIUS) {
                if (pl.isGoal) {
                    tw.captured = true;
                    tw.orbitAngle = Math.atan2(tw.y - pl.y, tw.x - pl.x);
                    tw.orbitRadius = pl.radius + ORBIT_BALL_RADIUS + 4;
                    tw.vx = 0;
                    tw.vy = 0;
                    return { starPicked, starInkRefilled, switchTriggered, switchPos, crashed: false };
                }
                const nx = dist > 0.0001 ? -dx / dist : 0;
                const ny = dist > 0.0001 ? -dy / dist : -1;
                tw.x = pl.x + nx * (pl.radius + ORBIT_BALL_RADIUS + 1);
                tw.y = pl.y + ny * (pl.radius + ORBIT_BALL_RADIUS + 1);
                const vn = tw.vx * nx + tw.vy * ny;
                if (vn < 0) {
                    const rest = pl.strength < 0 ? 1.18 : 0.72;
                    tw.vx -= (1 + rest) * vn * nx;
                    tw.vy -= (1 + rest) * vn * ny;
                }
            }
        }

        for (let ci = 0; ci < sp.crystals.length; ci++) {
            if (this.brokenCrystals[ci]) continue;
            const cr = sp.crystals[ci];
            const cPos = getCrystalPosInto(cr, this.simTime, this._crysOut);
            if (Math.hypot(tw.x - cPos.x, tw.y - cPos.y) < cr.radius * 0.8 + ORBIT_BALL_RADIUS * 0.84) {
                tw.alive = false;
                return { starPicked, starInkRefilled, switchTriggered, switchPos, crashed: true, crashReason: 'crystal' };
            }
        }

        if (tw.x < -90 || tw.x > 1370 || tw.y < -120 || tw.y > 860) {
            tw.alive = false;
            return { starPicked, starInkRefilled, switchTriggered, switchPos, crashed: true, crashReason: 'bounds' };
        }
        return { starPicked, starInkRefilled, switchTriggered, switchPos, crashed: false };
    }

    private _resolveOBBForBody(plat: PlatformBlock, body: { x: number; y: number; vx: number; vy: number }): void {
        const cos = Math.cos(-plat.angle);
        const sin = Math.sin(-plat.angle);
        const dx = body.x - plat.x;
        const dy = body.y - plat.y;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const hw = plat.w * 0.5;
        const hh = plat.h * 0.5;
        const clampedX = Math.max(-hw, Math.min(hw, lx));
        const clampedY = Math.max(-hh, Math.min(hh, ly));
        const dLx = lx - clampedX;
        const dLy = ly - clampedY;
        const dist = Math.hypot(dLx, dLy);
        if (dist >= ORBIT_BALL_RADIUS || dist <= 0.0001) return;
        const lnx = dLx / dist;
        const lny = dLy / dist;
        const pen = ORBIT_BALL_RADIUS - dist;
        const wCos = Math.cos(plat.angle);
        const wSin = Math.sin(plat.angle);
        const nx = lnx * wCos - lny * wSin;
        const ny = lnx * wSin + lny * wCos;
        body.x += nx * pen;
        body.y += ny * pen;
        const vn = body.vx * nx + body.vy * ny;
        if (vn < 0) {
            const rest = plat.bouncy ? 1.22 : 0.2;
            body.vx -= (1 + rest) * vn * nx;
            body.vy -= (1 + rest) * vn * ny;
            if (plat.bouncy) body.vy = Math.min(body.vy, -540);
        }
    }

    private _resolveOBBCollision(plat: PlatformBlock): { contact: boolean; hit: boolean; impactSpeed: number; nx: number; ny: number } {
        const out = this._obbOut;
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

        if (dist >= ORBIT_BALL_RADIUS) {
            out.contact = false;
            out.hit = false;
            out.impactSpeed = 0;
            out.nx = 0;
            out.ny = -1;
            return out;
        }

        let lnx = 0;
        let lny = -1;
        let pen = 0;
        if (dist > 0.0001) {
            lnx = dLx / dist;
            lny = dLy / dist;
            pen = ORBIT_BALL_RADIUS - dist;
        } else {
            // Interior penetration fallback so Buddy never tunnels through platforms when squeezed!
            const penX = hw - Math.abs(lx);
            const penY = hh - Math.abs(ly);
            const lvx = b.vx * cos - b.vy * sin;
            const lvy = b.vx * sin + b.vy * cos;
            if (penX < penY) {
                lnx = Math.abs(lx) > 0.0001 ? (lx >= 0 ? 1 : -1) : lvx <= 0 ? 1 : -1;
                lny = 0;
                pen = penX + ORBIT_BALL_RADIUS;
            } else {
                lnx = 0;
                lny = Math.abs(ly) > 0.0001 ? (ly >= 0 ? 1 : -1) : lvy >= 0 ? -1 : 1;
                pen = penY + ORBIT_BALL_RADIUS;
            }
        }

        const wCos = Math.cos(plat.angle);
        const wSin = Math.sin(plat.angle);
        const nx = lnx * wCos - lny * wSin;
        const ny = lnx * wSin + lny * wCos;

        b.x += nx * pen;
        b.y += ny * pen;

        const vn = b.vx * nx + b.vy * ny;
        out.nx = nx;
        out.ny = ny;
        if (vn < 0) {
            const imp = Math.abs(vn);
            // Smooth velocity-threshold restitution on non-bouncy ramps eliminates micro-bounce chatter!
            const rest = plat.bouncy ? 1.22 : imp <= 60 ? 0 : Math.min(0.24, ((imp - 60) / 90) * 0.24);
            b.vx -= (1 + rest) * vn * nx;
            b.vy -= (1 + rest) * vn * ny;
            if (plat.bouncy) {
                b.vy = Math.min(b.vy, -560);
                b.vx += 85;
            }
            out.contact = true;
            out.hit = plat.bouncy === true || imp > 130;
            out.impactSpeed = imp;
            return out;
        }
        out.contact = vn < 28;
        out.hit = false;
        out.impactSpeed = 0;
        return out;
    }
}

export type OrbitBgmState = 'edit' | 'flight' | 'win' | 'menu' | 'muted';
type OrbitSfxKey = 'orb_bgm' | 'orb_draw' | 'orb_boing' | 'orb_boost' | 'orb_warp' | 'orb_victory';

const ORBIT_SFX_MANIFEST: Record<OrbitSfxKey, string> = {
    orb_bgm: './assets/audio/orb_bgm.m4a',
    orb_draw: './assets/audio/orb_draw.m4a',
    orb_boing: './assets/audio/orb_boing.m4a',
    orb_boost: './assets/audio/orb_boost.m4a',
    orb_warp: './assets/audio/orb_warp.m4a',
    orb_victory: './assets/audio/orb_victory.m4a',
};

export class RainbowOrbitAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _masterBus: GainNode | null = null;
    private _bgmGain: GainNode | null = null;
    private _bgmDuckGain: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _compressor: DynamicsCompressorNode | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private readonly _bank = new SfxBank<OrbitSfxKey>(ORBIT_SFX_MANIFEST);
    private _bgmVolume = 0.85;
    private _sfxVolume = 0.95;
    private _bgmState: OrbitBgmState = 'edit';
    private _appliedBgmState: OrbitBgmState | null = null;
    private _bgmLoopPending = false;
    private _bgmRetryAccum = 0;
    private _slowMoActive = false;
    private _boostCooldown = 0;
    private _windCooldown = 0;
    private _drawTickCooldown = 0;
    private _drawNoteCooldown = 0;
    private _eraseCooldown = 0;
    private _gravCooldown = 0;
    private _rollCooldown = 0;
    private _sculptCooldown = 0;
    private _winLockCooldown = 0;
    private _floraCooldown = 0;
    private _aeroCooldown = 0;
    private _crystalHumCooldown = 0;
    private _goalHumCooldown = 0;
    private _harmonyCooldown = 0;
    private _seesawCooldown = 0;
    private _boulderCooldown = 0;
    private _overspeedCooldown = 0;
    private _parRecoverCooldown = 0;
    private _harmonyStep = 0;
    private _rollHarpStep = 0;
    /** Unified Live Pentatonic Harmony Engine step counter (reset on launchBall/launch so every Carnival chain reaction sings in key!). */
    public harmonicStep = 0;

    private static readonly LIVE_PENTATONIC_HZ: readonly number[] = [
        523.25, // C5
        587.33, // D5
        659.25, // E5
        783.99, // G5
        880.0,  // A5
        1046.5, // C6
        1174.66,// D6
        1318.51,// E6
    ];

    public resetHarmonicPhrase(): void {
        this.harmonicStep = 0;
    }

    private _nextHarmonicNote(minStep = 0): { freq: number; step: number; addFifth: boolean } {
        const scale = RainbowOrbitAudio.LIVE_PENTATONIC_HZ;
        const step = Math.max(this.harmonicStep, Math.max(0, minStep));
        const clamped = Math.min(scale.length - 1, step);
        const freq = scale[clamped];
        this.harmonicStep = Math.min(scale.length - 1, step + 1);
        return { freq, step, addFifth: step >= 4 };
    }

    constructor() {
        this._bank.prefetch();
    }

    public getContext(): AudioContext | null {
        return this._ctx;
    }

    public getMasterBus(): AudioNode | null {
        return this._ensureMasterBus();
    }

    public isBgmPlaying(): boolean {
        return this._bank.isLoopPlaying();
    }

    private _getBgmGain(state: OrbitBgmState): number {
        return state === 'win' ? 0.28 : state === 'flight' ? 0.24 : state === 'menu' ? 0.13 : 0.18;
    }

    private _getBgmCutoff(state: OrbitBgmState): number {
        if (this._slowMoActive) return 2200;
        return state === 'win' ? 18000 : state === 'flight' ? 16500 : state === 'menu' ? 1450 : 8200;
    }

    private _applyBgmFilter(state: OrbitBgmState, rampSec = 0.28): void {
        if (!this._ctx || !this._bgmFilter) return;
        const targetHz = this._getBgmCutoff(state);
        const now = this._ctx.currentTime;
        try {
            this._bgmFilter.frequency.cancelScheduledValues(now);
            this._bgmFilter.frequency.setValueAtTime(Math.max(400, this._bgmFilter.frequency.value), now);
            this._bgmFilter.frequency.exponentialRampToValueAtTime(targetHz, now + Math.max(0.04, rampSec));
        } catch {
            this._bgmFilter.frequency.value = targetHz;
        }
    }

    /** Round 18: Independent BGM & SFX volume controls (0..1) routed cleanly before master limiter. */
    public setVolumes(bgmVol: number, sfxVol: number): void {
        this._bgmVolume = Math.max(0, Math.min(1, Number.isFinite(bgmVol) ? bgmVol : 0.85));
        this._sfxVolume = Math.max(0, Math.min(1, Number.isFinite(sfxVol) ? sfxVol : 0.95));
        if (this._ctx) {
            const now = this._ctx.currentTime;
            if (this._masterBus) {
                try {
                    this._masterBus.gain.setTargetAtTime(0.88 * this._sfxVolume, now, 0.03);
                } catch {
                    this._masterBus.gain.value = 0.88 * this._sfxVolume;
                }
            }
            if (this._bgmGain) {
                try {
                    this._bgmGain.gain.setTargetAtTime(0.88 * this._bgmVolume, now, 0.04);
                } catch {
                    this._bgmGain.gain.value = 0.88 * this._bgmVolume;
                }
            }
        }
    }

    /** Round 16: Sidechain BGM Ducking (20ms dip -> hold -> 220ms smooth release) + optional brief muffle for crystal crashes! */
    public duckBgm(depth = 0.48, holdSec = 0.12, muffleHz = 0): void {
        if (this.muted || !this._ctx || !this._bgmDuckGain) return;
        const now = this._ctx.currentTime;
        const clamped = Math.max(0.18, Math.min(0.92, depth));
        try {
            this._bgmDuckGain.gain.cancelScheduledValues(now);
            this._bgmDuckGain.gain.setValueAtTime(Math.max(0.15, this._bgmDuckGain.gain.value), now);
            this._bgmDuckGain.gain.linearRampToValueAtTime(clamped, now + 0.02);
            this._bgmDuckGain.gain.setValueAtTime(clamped, now + 0.02 + Math.max(0.03, holdSec));
            this._bgmDuckGain.gain.linearRampToValueAtTime(1.0, now + 0.02 + Math.max(0.03, holdSec) + 0.22);
        } catch {
            // ignore WebAudio scheduling errors
        }
        if (muffleHz > 0 && this._bgmFilter) {
            const restoreHz = this._getBgmCutoff(this._bgmState);
            try {
                this._bgmFilter.frequency.cancelScheduledValues(now);
                this._bgmFilter.frequency.setValueAtTime(Math.max(400, this._bgmFilter.frequency.value), now);
                this._bgmFilter.frequency.exponentialRampToValueAtTime(Math.max(420, muffleHz), now + 0.025);
                this._bgmFilter.frequency.setValueAtTime(Math.max(420, muffleHz), now + 0.025 + Math.max(0.08, holdSec));
                this._bgmFilter.frequency.exponentialRampToValueAtTime(restoreHz, now + 0.025 + Math.max(0.08, holdSec) + 0.28);
            } catch {
                // ignore
            }
        }
    }

    /** Gently muffles BGM into a dreamy lowpass wash during celebratory slow-mo beats! */
    public setSlowMoFilter(active: boolean): void {
        if (this._slowMoActive === active) return;
        this._slowMoActive = active;
        this._applyBgmFilter(this._bgmState, active ? 0.08 : 0.24);
    }

    private _ensureBgmBus(): AudioNode | null {
        const master = this._ensureMasterBus();
        if (!master || !this._ctx) return null;
        if (this._bgmDuckGain) return this._bgmDuckGain;
        const outTarget: AudioNode = this._compressor ?? this._ctx.destination;
        const bgmGain = this._ctx.createGain();
        bgmGain.gain.value = 0.88 * this._bgmVolume;
        bgmGain.connect(outTarget);
        this._bgmGain = bgmGain;

        const duck = this._ctx.createGain();
        duck.gain.value = 1.0;

        if (typeof this._ctx.createBiquadFilter === 'function') {
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'lowpass';
            flt.frequency.value = this._getBgmCutoff(this._bgmState);
            flt.Q.value = 0.7;
            duck.connect(flt);
            flt.connect(bgmGain);
            this._bgmFilter = flt;
        } else {
            duck.connect(bgmGain);
        }
        this._bgmDuckGain = duck;
        return duck;
    }

    /** Optional gentle stereo panning (-0.65..+0.65) for spatialized 2D world SFX! */
    private _routePan(out: AudioNode, pan = 0): AudioNode {
        if (!this._ctx || Math.abs(pan) < 0.03 || typeof this._ctx.createStereoPanner !== 'function') {
            return out;
        }
        const panner = this._ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.65, Math.min(0.65, pan));
        panner.connect(out);
        return panner;
    }

    private _reassertBgm(): void {
        if (this.muted || !this._ctx || this._bgmState === 'muted') return;
        const gain = this._getBgmGain(this._bgmState);
        this._applyBgmFilter(this._bgmState, 0.25);
        if (this._bank.isLoopPlaying()) {
            this._bgmLoopPending = false;
            this._appliedBgmState = this._bgmState;
            this._bank.setLoopGain(this._ctx, gain, 0.25);
        } else {
            this._appliedBgmState = null;
            this.setBgmState(this._bgmState);
        }
    }

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as {
            AudioContext?: typeof AudioContext;
            webkitAudioContext?: typeof AudioContext;
            wx?: { createWebAudioContext?: () => AudioContext };
        };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!this._ctx) {
            if (Ctx) {
                this._ctx = new Ctx();
            } else if (g.wx?.createWebAudioContext) {
                this._ctx = g.wx.createWebAudioContext();
            } else {
                return;
            }
            this._ensureMasterBus();
            const createdCtx = this._ctx;
            try {
                createdCtx.onstatechange = () => {
                    if (this.muted || this._ctx !== createdCtx || createdCtx.state !== 'running') return;
                    this._bank.decodeAll(createdCtx);
                    this._reassertBgm();
                };
            } catch {
                // ignore if read-only in MiniGame WebAudio
            }
        }
        const ctx = this._ctx;
        if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
            const p = ctx.resume();
            if (p && typeof p.then === 'function') {
                p.then(() => {
                    if (this.muted || this._ctx !== ctx || ctx.state !== 'running') return;
                    this._bank.decodeAll(ctx);
                    this._reassertBgm();
                }).catch(() => {});
            }
        }
        this._bank.decodeAll(ctx);
        if (this._bgmState !== 'muted') {
            this.setBgmState(this._bgmState);
        }
    }

    /** Seamless looping ComfyUI pastel marimba/celesta/harp BGM routed cleanly through _masterBus. */
    public setBgmState(state: OrbitBgmState): void {
        this._bgmState = state;
        const effective: OrbitBgmState = this.muted ? 'muted' : state;
        if (effective === 'muted') {
            if (this._appliedBgmState !== 'muted' || this._bank.isLoopPlaying() || this._bgmLoopPending) {
                this._bgmLoopPending = false;
                this._bank.stopLoop(this._ctx, 0.18);
                this._appliedBgmState = 'muted';
            }
            return;
        }
        if (!this._ctx) return;
        const out = this._ensureBgmBus();
        if (!out) return;
        const gain = this._getBgmGain(effective);

        if (this._bank.isLoopPlaying()) {
            this._bgmLoopPending = false;
            if (this._appliedBgmState !== effective) {
                this._bank.setLoopGain(this._ctx, gain, 0.32);
                this._applyBgmFilter(effective, 0.32);
                this._appliedBgmState = effective;
            }
            return;
        }

        if (this._bank.has('orb_bgm') || !this._bgmLoopPending) {
            const started = this._bank.playLoop(this._ctx, out, 'orb_bgm', gain, 0.65);
            this._bgmLoopPending = !started;
            this._appliedBgmState = started ? effective : null;
            if (started) this._applyBgmFilter(effective, 0.25);
        } else if (this._appliedBgmState !== effective) {
            this._bank.setLoopGain(this._ctx, gain, 0.32);
            this._applyBgmFilter(effective, 0.32);
            this._appliedBgmState = effective;
        }
    }

    public dispose(): void {
        this._bgmLoopPending = false;
        this._bgmRetryAccum = 0;
        this._slowMoActive = false;
        this._bank.stopLoop(this._ctx, 0);
        this._appliedBgmState = null;
        if (this._ctx) {
            this._ctx.onstatechange = null;
            this._ctx.close().catch(() => {});
            this._ctx = null;
        }
        this._bgmFilter = null;
        this._bgmDuckGain = null;
        this._bgmGain = null;
        this._masterBus = null;
        this._compressor = null;
        this._noiseBuf = null;
    }

    /** Lazy master soft-limiter bus: SFX GainNode(0.88 * sfxVol) -> DynamicsCompressorNode(-14dB, knee 18, ratio 4) -> destination. */
    private _ensureMasterBus(): AudioNode | null {
        if (!this._ctx) return null;
        if (this._masterBus) return this._masterBus;
        const master = this._ctx.createGain();
        master.gain.value = 0.88 * this._sfxVolume;
        if (typeof this._ctx.createDynamicsCompressor === 'function') {
            const comp = this._ctx.createDynamicsCompressor();
            comp.threshold.value = -14;
            comp.knee.value = 18;
            comp.ratio.value = 4;
            comp.attack.value = 0.004;
            comp.release.value = 0.12;
            master.connect(comp);
            comp.connect(this._ctx.destination);
            this._compressor = comp;
        } else {
            master.connect(this._ctx.destination);
        }
        this._masterBus = master;
        return master;
    }

    private _getNoiseBuffer(): AudioBuffer | null {
        if (!this._ctx) return null;
        if (this._noiseBuf) return this._noiseBuf;
        const sr = this._ctx.sampleRate || 44100;
        const len = Math.floor(sr * 0.35);
        const buf = this._ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this._noiseBuf = buf;
        return buf;
    }

    public tick(dt: number): void {
        if (this._boostCooldown > 0) this._boostCooldown = Math.max(0, this._boostCooldown - dt);
        if (this._windCooldown > 0) this._windCooldown = Math.max(0, this._windCooldown - dt);
        if (this._drawTickCooldown > 0) this._drawTickCooldown = Math.max(0, this._drawTickCooldown - dt);
        if (this._drawNoteCooldown > 0) this._drawNoteCooldown = Math.max(0, this._drawNoteCooldown - dt);
        if (this._eraseCooldown > 0) this._eraseCooldown = Math.max(0, this._eraseCooldown - dt);
        if (this._gravCooldown > 0) this._gravCooldown = Math.max(0, this._gravCooldown - dt);
        if (this._rollCooldown > 0) this._rollCooldown = Math.max(0, this._rollCooldown - dt);
        if (this._sculptCooldown > 0) this._sculptCooldown = Math.max(0, this._sculptCooldown - dt);
        if (this._winLockCooldown > 0) this._winLockCooldown = Math.max(0, this._winLockCooldown - dt);
        if (this._floraCooldown > 0) this._floraCooldown = Math.max(0, this._floraCooldown - dt);
        if (this._aeroCooldown > 0) this._aeroCooldown = Math.max(0, this._aeroCooldown - dt);
        if (this._crystalHumCooldown > 0) this._crystalHumCooldown = Math.max(0, this._crystalHumCooldown - dt);
        if (this._goalHumCooldown > 0) this._goalHumCooldown = Math.max(0, this._goalHumCooldown - dt);
        if (this._harmonyCooldown > 0) this._harmonyCooldown = Math.max(0, this._harmonyCooldown - dt);
        if (this._seesawCooldown > 0) this._seesawCooldown = Math.max(0, this._seesawCooldown - dt);
        if (this._boulderCooldown > 0) this._boulderCooldown = Math.max(0, this._boulderCooldown - dt);
        if (this._overspeedCooldown > 0) this._overspeedCooldown = Math.max(0, this._overspeedCooldown - dt);
        if (this._parRecoverCooldown > 0) this._parRecoverCooldown = Math.max(0, this._parRecoverCooldown - dt);

        // Resilient BGM catch-up if orb_bgm.m4a finished fetching/decoding after initial unlock
        if (!this.muted && this._ctx && this._ctx.state === 'running' && this._bgmState !== 'muted' && !this._bank.isLoopPlaying()) {
            this._bgmRetryAccum += dt;
            if (this._bgmRetryAccum >= 0.25) {
                this._bgmRetryAccum = 0;
                this._bank.decodeAll(this._ctx);
                if (this._bank.has('orb_bgm')) {
                    this.setBgmState(this._bgmState);
                }
            }
        } else {
            this._bgmRetryAccum = 0;
        }
    }

    /** Round 17: Dynamic flight harmonic bell pulse escalating smoothly as collected stars climb 1 -> 2 -> 3! */
    public playFlightHarmonyStep(collectedStars: number, pan = 0): void {
        if (this.muted || !this._ctx || collectedStars <= 0 || this._harmonyCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._harmonyCooldown = collectedStars >= 3 ? 0.34 : collectedStars === 2 ? 0.44 : 0.58;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const scales: readonly number[][] = [
            [523.25, 659.25, 783.99],
            [659.25, 783.99, 987.77, 1046.5],
            [783.99, 987.77, 1174.66, 1318.51, 1567.98],
        ];
        const notes = scales[Math.min(2, Math.max(0, collectedStars - 1))];
        const f = notes[this._harmonyStep % notes.length] * (0.985 + Math.random() * 0.03);
        this._harmonyStep = (this._harmonyStep + 1) % notes.length;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.008, now + 0.24);
        const peak = (0.015 + collectedStars * 0.007) * Math.max(0.25, this._bgmVolume);
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 0.26);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.28);
    }

    /** Round 19: Delicate crystalline resonance warning when Buddy approaches dangerously near an amethyst crystal! */
    public playCrystalHum(intensity: number, pan = 0): void {
        if (this.muted || !this._ctx || this._crystalHumCooldown > 0 || intensity < 0.32) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._crystalHumCooldown = 0.22;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const norm = Math.max(0, Math.min(1, (intensity - 0.32) / 0.68));
        const base = 1380 + norm * 420;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.06, now + 0.14);
        g.gain.setValueAtTime(0.0006, now);
        g.gain.linearRampToValueAtTime(0.016 + norm * 0.022, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.17);
    }

    /** Round 19: Warm sunlit major-9th halo swell when Buddy glides into the Sunny Goal Planet gravity well! */
    public playGoalHaloHum(intensity: number, pan = 0): void {
        if (this.muted || !this._ctx || this._goalHumCooldown > 0 || intensity < 0.25) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._goalHumCooldown = 0.42;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const norm = Math.max(0, Math.min(1, intensity));
        for (const f of [523.25, 659.25, 1174.66]) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now);
            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(0.011 + norm * 0.014, now + 0.06);
            g.gain.exponentialRampToValueAtTime(0.0004, now + 0.34);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.36);
        }
    }

    /** Crisp milestone chime when a commercial Achievement unlocks in the corner banner! */
    public playAchievementChime(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const notes = [659.25, 880.0, 1174.66, 1567.98];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.042;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx >= 2 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 3 ? 0.11 : 0.08, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 3 ? 0.38 : 0.22));
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.4);
        });
    }

    /** Delicate speed-reactive ceramic marble rolling glaze while Buddy glides on ramps or painted bridges! */
    public playRollTick(speed: number, kind: 'platform' | InkKind): void {
        if (this.muted || !this._ctx || this._rollCooldown > 0 || speed < 90) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const spdNorm = Math.max(0, Math.min(1, (speed - 90) / 620));
        this._rollCooldown = 0.092 - spdNorm * 0.032;
        const buf = this._getNoiseBuffer();
        if (!buf) return;
        const now = this._ctx.currentTime;
        const src = this._ctx.createBufferSource();
        src.buffer = buf;
        const filt = this._ctx.createBiquadFilter();
        filt.type = 'bandpass';
        const jitter = 0.96 + Math.random() * 0.08;
        const baseFreq = kind === 'boost' ? 1420 : kind === 'magnet' ? 1160 : kind === 'normal' ? 760 : 540;
        const freq = (baseFreq + spdNorm * (kind === 'boost' ? 780 : kind === 'magnet' ? 620 : 520)) * jitter;
        filt.frequency.setValueAtTime(freq, now);
        filt.Q.setValueAtTime(kind === 'boost' ? 4.2 : 3.2, now);
        const g = this._ctx.createGain();
        const peak = 0.011 + spdNorm * 0.018;
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);
        src.connect(filt);
        filt.connect(g);
        g.connect(out);
        src.start(now, Math.random() * 0.12, 0.075);

        // Soft pentatonic crystal-harp micro-glissando when Buddy glides smoothly on a painted Star Bridge!
        if (kind === 'normal' && speed > 135) {
            const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
            const f = penta[this._rollHarpStep % penta.length] * (0.985 + Math.random() * 0.03);
            this._rollHarpStep = (this._rollHarpStep + 1) % penta.length;
            const osc = this._ctx.createOscillator();
            const hg = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now);
            hg.gain.setValueAtTime(0.0005, now);
            hg.gain.linearRampToValueAtTime(0.014 + spdNorm * 0.012, now + 0.006);
            hg.gain.exponentialRampToValueAtTime(0.0004, now + 0.095);
            osc.connect(hg);
            hg.connect(out);
            osc.start(now);
            osc.stop(now + 0.105);
        }
    }

    /** Delicate storybook kalimba-celesta plink when Buddy brushes & bends ramp blossom/sprout flora! */
    public playFloraPlink(noteIdx = 0, pan = 0): void {
        if (this.muted || !this._ctx || this._floraCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._floraCooldown = 0.068;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const penta = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
        const freq = penta[((noteIdx % penta.length) + penta.length) % penta.length];
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.14);
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(0.042, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.16);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.175);
    }

    /** Feather-light airy silk scarf flutter whisper when Buddy soars past 520 px/s! */
    public playAeroWhisper(speedNorm = 0.5, pan = 0): void {
        if (this.muted || !this._ctx || this._aeroCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const buf = this._getNoiseBuffer();
        if (!buf) return;
        const clamped = Math.max(0, Math.min(1, speedNorm));
        this._aeroCooldown = 0.19 - clamped * 0.05;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const src = this._ctx.createBufferSource();
        src.buffer = buf;
        const flt = this._ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.setValueAtTime(3.2, now);
        flt.frequency.setValueAtTime(1150 + clamped * 680, now);
        flt.frequency.exponentialRampToValueAtTime(1680 + clamped * 820, now + 0.13);
        const ng = this._ctx.createGain();
        ng.gain.setValueAtTime(0.0006, now);
        ng.gain.linearRampToValueAtTime(0.018 + clamped * 0.02, now + 0.032);
        ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
        src.connect(flt);
        flt.connect(ng);
        ng.connect(out);
        src.start(now);
        src.stop(now + 0.165);
    }

    /**
     * Musical Pentatonic-Scale Tactile Draw-Pitch Harp (throttled ~55ms while extending a stroke):
     * - Quantizes arc progress onto a dreamy C Major Pentatonic scale so sketching literally plays music!
     * - 'normal': soft pastel celesta/kalimba harp pluck
     * - 'bounce': playful rising marimba bubble pluck
     * - 'boost': airy ascending fifth synth shimmer
     */
    public playDrawTick(kind: InkKind, speed: number, progress: number, pan = 0, steepStall = false): void {
        if (this.muted || !this._ctx || this._drawTickCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        this._drawTickCooldown = 0.055;
        const prog = Math.max(0, Math.min(1, progress));
        const spdNorm = Math.max(0, Math.min(1, (speed - 90) / 1350));
        const now = this._ctx.currentTime;

        // Steep >=34° uphill Boost stall audio honesty: muted slate woody tick instead of bright turbo shimmer!
        if (kind === 'boost' && steepStall) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            const f = 250 + prog * 45 + (Math.random() - 0.5) * 14;
            osc.frequency.setValueAtTime(f, now);
            osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.042);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.032, now + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0006, now + 0.05);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.056);
            return;
        }

        // Quantize onto a dreamy 2-octave C Major Pentatonic scale!
        const pentSemis = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        const noteIdx = Math.min(pentSemis.length - 1, Math.floor(prog * (pentSemis.length - 0.01)));
        const semiMult = Math.pow(2, pentSemis[noteIdx] / 12);

        // Layer ComfyUI kalimba/harp brushstroke pluck pitch-aligned to the pentatonic note!
        const baseRate = kind === 'boost' ? 1.02 : kind === 'magnet' ? 1.08 : kind === 'bounce' ? 0.94 : 0.84;
        const drawRate = Math.min(1.85, baseRate * Math.pow(2, (pentSemis[noteIdx] * 0.45) / 12) + spdNorm * 0.06);
        const playedSample = this._bank.play(this._ctx, out, 'orb_draw', 0.22 + spdNorm * 0.09, drawRate, 0.018);
        const synthScale = playedSample ? 0.5 : 1.0;

        if (kind === 'bounce') {
            // Playful upward bubble-marimba pluck quantized to pentatonic scale!
            const startF = 587.33 * semiMult * (1 + spdNorm * 0.03);
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(startF, now);
            osc.frequency.exponentialRampToValueAtTime(startF * 1.26, now + 0.058);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime((0.044 + spdNorm * 0.02) * synthScale, now + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.095);
            return;
        }

        if (kind === 'boost') {
            // Airy ascending synth shimmer (dual fifth harmonic on pentatonic scale)
            const baseF = 659.25 * semiMult * (1 + spdNorm * 0.04);
            const ratios = [1, 1.5];
            ratios.forEach((ratio, idx) => {
                if (!this._ctx) return;
                const osc = this._ctx.createOscillator();
                const g = this._ctx.createGain();
                osc.type = idx === 0 ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(baseF * ratio, now);
                osc.frequency.exponentialRampToValueAtTime(baseF * ratio * 1.08, now + 0.08);
                const peak = ((idx === 0 ? 0.034 : 0.018) + spdNorm * (idx === 0 ? 0.016 : 0.01)) * synthScale;
                g.gain.setValueAtTime(0.001, now);
                g.gain.linearRampToValueAtTime(peak, now + 0.007);
                g.gain.exponentialRampToValueAtTime(0.0008, now + 0.098);
                osc.connect(g);
                g.connect(out);
                osc.start(now);
                osc.stop(now + 0.11);
            });
            return;
        }

        if (kind === 'magnet') {
            // Crystalline celesta bell shimmer for Golden Magnet rail!
            const baseF = 783.99 * semiMult * (1 + spdNorm * 0.03);
            [1, 2.0].forEach((ratio, idx) => {
                if (!this._ctx) return;
                const osc = this._ctx.createOscillator();
                const g = this._ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(baseF * ratio, now);
                const peak = (idx === 0 ? 0.036 : 0.015) * synthScale;
                g.gain.setValueAtTime(0.001, now);
                g.gain.linearRampToValueAtTime(peak, now + 0.004);
                g.gain.exponentialRampToValueAtTime(0.0008, now + (idx === 0 ? 0.13 : 0.075));
                osc.connect(g);
                g.connect(out);
                osc.start(now);
                osc.stop(now + 0.14);
            });
            return;
        }

        // 'normal': Soft pastel kalimba / paper-pencil whisper gliding smoothly up the pentatonic scale!
        const freq = 523.25 * semiMult;
        const fund = this._ctx.createOscillator();
        const fg = this._ctx.createGain();
        fund.type = 'sine';
        fund.frequency.setValueAtTime(freq, now);
        fund.frequency.exponentialRampToValueAtTime(freq * 1.012, now + 0.09);
        fg.gain.setValueAtTime(0.001, now);
        fg.gain.linearRampToValueAtTime((0.042 + spdNorm * 0.018) * synthScale, now + 0.004);
        fg.gain.exponentialRampToValueAtTime(0.0008, now + 0.105);
        fund.connect(fg);
        fg.connect(out);
        fund.start(now);
        fund.stop(now + 0.115);

        const over = this._ctx.createOscillator();
        const og = this._ctx.createGain();
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, now);
        og.gain.setValueAtTime((0.013 + spdNorm * 0.007) * synthScale, now);
        og.gain.exponentialRampToValueAtTime(0.0008, now + 0.056);
        over.connect(og);
        og.connect(out);
        over.start(now);
        over.stop(now + 0.064);
    }

    /** Crisp soft tactile pop when finishing & smoothing a drawn ink stroke! */
    public playStrokeFinish(kind: InkKind, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const startF = kind === 'bounce' ? 587.33 : kind === 'boost' ? 659.25 : 523.25;
        const endF = kind === 'bounce' ? 987.77 : kind === 'boost' ? 1174.66 : 880.0;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startF, now);
        osc.frequency.exponentialRampToValueAtTime(endF, now + 0.048);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.068, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
    }

    /** Crisp magnetic pastel click-chime when snapping stroke start/end cleanly onto an existing endpoint! */
    public playSnapLock(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;

        const jitter = 0.97 + Math.random() * 0.06;
        const base = this._ctx.createOscillator();
        const bg = this._ctx.createGain();
        base.type = 'sine';
        base.frequency.setValueAtTime(740 * jitter, now);
        base.frequency.exponentialRampToValueAtTime(1110 * jitter, now + 0.042);
        bg.gain.setValueAtTime(0.001, now);
        bg.gain.linearRampToValueAtTime(0.075, now + 0.005);
        bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
        base.connect(bg);
        bg.connect(out);
        base.start(now);
        base.stop(now + 0.068);

        const chime = this._ctx.createOscillator();
        const cg = this._ctx.createGain();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(1480 * jitter, now + 0.012);
        chime.frequency.exponentialRampToValueAtTime(1660 * jitter, now + 0.068);
        cg.gain.setValueAtTime(0.001, now + 0.012);
        cg.gain.linearRampToValueAtTime(0.048, now + 0.018);
        cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.078);
        chime.connect(cg);
        cg.connect(out);
        chime.start(now + 0.012);
        chime.stop(now + 0.086);
    }

    /** Delicate woody-ceramic pentatonic pluck while bending/sculpting a bridge curve or endpoint! */
    public playSculptTick(yNorm: number, pan = 0): void {
        if (this.muted || !this._ctx || this._sculptCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._sculptCooldown = 0.055;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const penta = [440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
        const clamped = Math.max(0, Math.min(1, 1 - yNorm));
        const idx = Math.min(penta.length - 1, Math.floor(clamped * penta.length));
        const freq = penta[idx] * (0.97 + Math.random() * 0.06);

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.036);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.036, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.062);
    }

    /** Crisp wooden drafting-ruler click + open-fifth chime when QuickShape straightens a line or arc! */
    public playQuickShapeSnap(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;

        const click = this._ctx.createOscillator();
        const cg = this._ctx.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(420, now);
        click.frequency.exponentialRampToValueAtTime(190, now + 0.022);
        cg.gain.setValueAtTime(0.001, now);
        cg.gain.linearRampToValueAtTime(0.068, now + 0.003);
        cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
        click.connect(cg);
        cg.connect(out);
        click.start(now);
        click.stop(now + 0.032);

        const bell = this._ctx.createOscillator();
        const bg = this._ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(880, now + 0.008);
        bell.frequency.setValueAtTime(1318.5, now + 0.032);
        bg.gain.setValueAtTime(0.001, now + 0.008);
        bg.gain.linearRampToValueAtTime(0.048, now + 0.014);
        bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.115);
        bell.connect(bg);
        bg.connect(out);
        bell.start(now + 0.008);
        bell.stop(now + 0.125);
    }

    /** Warm wooden fulcrum creak + subtle brass pivot click when a Physics Seesaw takes an impact or tips! */
    public playSeesawCreak(pan = 0, intensity = 0.6): void {
        if (this.muted || !this._ctx || this._seesawCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._seesawCooldown = 0.16;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const norm = Math.max(0.2, Math.min(1, intensity));
        const jitter = 0.96 + Math.random() * 0.08;

        // 1. Warm wooden beam flex resonance
        const wood = this._ctx.createOscillator();
        const wg = this._ctx.createGain();
        wood.type = 'triangle';
        wood.frequency.setValueAtTime((205 + norm * 45) * jitter, now);
        wood.frequency.exponentialRampToValueAtTime((142 + norm * 24) * jitter, now + 0.075);
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.linearRampToValueAtTime(0.04 + norm * 0.036, now + 0.008);
        wg.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
        wood.connect(wg);
        wg.connect(out);
        wood.start(now);
        wood.stop(now + 0.098);

        // 2. Crisp brass fulcrum pin tick
        const pin = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        pin.type = 'sine';
        pin.frequency.setValueAtTime(680 * jitter, now + 0.004);
        pin.frequency.exponentialRampToValueAtTime(490 * jitter, now + 0.032);
        pg.gain.setValueAtTime(0.001, now + 0.004);
        pg.gain.linearRampToValueAtTime(0.02 + norm * 0.018, now + 0.007);
        pg.gain.exponentialRampToValueAtTime(0.0006, now + 0.04);
        pin.connect(pg);
        pg.connect(out);
        pin.start(now + 0.004);
        pin.stop(now + 0.045);
    }

    /** Velocity-scaled deep warm stone thump + subtle pebble crunch when a Rolling Boulder lands or collides! */
    public playBoulderTap(pan = 0, intensity = 0.65): void {
        if (this.muted || !this._ctx || this._boulderCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._boulderCooldown = 0.11;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const norm = Math.max(0.2, Math.min(1, intensity));
        const jitter = 0.95 + Math.random() * 0.1;

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime((145 + norm * 42) * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(58 * jitter, now + 0.095);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.068 + norm * 0.058, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.115);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.125);

        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(2.0, now);
            flt.frequency.setValueAtTime(520 + norm * 320, now);
            flt.frequency.exponentialRampToValueAtTime(240, now + 0.055);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.034 + norm * 0.032, now + 0.005);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.062);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now, Math.random() * 0.08, 0.07);
        }
    }

    /** Playful Doppler "nyoooom-ping!" cue when Buddy skims past Goal Planet too fast on Boost momentum! */
    public playOverspeedSkim(pan = 0): void {
        if (this.muted || !this._ctx || this._overspeedCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._overspeedCooldown = 0.25;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;

        // 1. Airy Doppler pass-by whoosh
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(2.8, now);
            flt.frequency.setValueAtTime(920, now);
            flt.frequency.exponentialRampToValueAtTime(2200, now + 0.055);
            flt.frequency.exponentialRampToValueAtTime(480, now + 0.2);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.11, now + 0.045);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.23);
        }

        // 2. Crisp brass-sun rim ricochet ping
        const ping = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(1180, now);
        ping.frequency.exponentialRampToValueAtTime(740, now + 0.14);
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.085, now + 0.006);
        pg.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
        ping.connect(pg);
        pg.connect(out);
        ping.start(now);
        ping.stop(now + 0.175);
    }

    /** Delicate material-distinct tactile signature when tapping or swiping across the 5 artist tools! */
    public playBrushSelect(kind: InkKind | 'erase'): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;

        if (kind === 'erase') {
            const buf = this._getNoiseBuffer();
            if (buf) {
                const src = this._ctx.createBufferSource();
                src.buffer = buf;
                const flt = this._ctx.createBiquadFilter();
                flt.type = 'bandpass';
                flt.Q.setValueAtTime(2.2, now);
                flt.frequency.setValueAtTime(1450, now);
                flt.frequency.exponentialRampToValueAtTime(760, now + 0.055);
                const ng = this._ctx.createGain();
                ng.gain.setValueAtTime(0.001, now);
                ng.gain.linearRampToValueAtTime(0.058, now + 0.006);
                ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
                src.connect(flt);
                flt.connect(ng);
                ng.connect(out);
                src.start(now, 0, 0.07);
            }
            return;
        }

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        if (kind === 'bounce') {
            // Playful upward rubber bubble pop
            osc.type = 'sine';
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(760, now + 0.058);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.068, now + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
        } else if (kind === 'boost') {
            // Crisp mint turbo zip tick
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(620, now);
            osc.frequency.exponentialRampToValueAtTime(1180, now + 0.048);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.054, now + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
        } else if (kind === 'magnet') {
            // Crystalline golden celesta bell ding
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1046.5, now);
            osc.frequency.exponentialRampToValueAtTime(1062, now + 0.09);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.058, now + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
        } else {
            // Warm pastel kalimba bridge tap
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.045);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.06, now + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
        }
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    /** Uplifting two-note golden bell when sculpting/erasing recovers ink back above the PAR Crown threshold! */
    public playParRecover(): void {
        if (this.muted || !this._ctx || this._parRecoverCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._parRecoverCooldown = 0.25;
        const now = this._ctx.currentTime;
        const notes = [587.33, 880.0];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.042;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.015, t + 0.14);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 1 ? 0.068 : 0.048, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 1 ? 0.18 : 0.11));
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.2);
        });
    }

    /** Shimmering open-fifth celesta bell ping rewarding a daring near-miss crystal graze (climbs pentatonically on combos)! */
    public playNearMiss(grazeCount = 1, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const comboSemis = [0, 2, 4, 7, 9];
        const semi = comboSemis[Math.min(comboSemis.length - 1, Math.max(0, grazeCount - 1))];
        const pitchMult = Math.pow(2, semi / 12);
        const notes = [1174.66 * pitchMult, 1760.0 * pitchMult, 2349.32 * pitchMult];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.022;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 1 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.014, t + 0.24);
            const peak = idx === 0 ? 0.088 : idx === 1 ? 0.052 : 0.028;
            const dur = idx === 2 ? 0.28 : 0.22;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(peak, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        });
    }

    /** Whisper-soft gossamer Cmaj7 harp shimmer when live edit trajectory locks onto a WIN! */
    public playWinLockShimmer(): void {
        if (this.muted || !this._ctx || this._winLockCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._winLockCooldown = 0.55;
        const now = this._ctx.currentTime;
        const notes = [783.99, 987.77, 1174.66, 1567.98];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.026;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.008, t + 0.24);
            g.gain.setValueAtTime(0.0008, t);
            g.gain.linearRampToValueAtTime(idx === 3 ? 0.044 : 0.032, t + 0.007);
            g.gain.exponentialRampToValueAtTime(0.0006, t + 0.26);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.28);
        });
    }

    /** Crisp paired pastel ceramic pop for Undo (descending) and Redo (ascending)! */
    public playUndoPop(isRedo = false): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const f0 = isRedo ? 460 : 620;
        const f1 = isRedo ? 720 : 390;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + 0.068);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.078, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.095);
    }

    /** Shimmering crystalline bell deflection when Buddy bounces off a locked golden Prismatic Gate! */
    public playGatePing(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const partials = [1318.51, 1975.53, 2637.02];
        partials.forEach((f, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f, now);
            osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + 0.22);
            const peak = idx === 0 ? 0.095 : idx === 1 ? 0.058 : 0.028;
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(peak, now + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22 - idx * 0.03);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.24);
        });
    }

    /** Extra-fluffy pillowy marshmallow spring boing + warm puff for Bouncy Pink Clouds! */
    public playCloudBoing(impactSpeed = 320, pan = 0, chainIdx = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const norm = Math.max(0, Math.min(1, (impactSpeed - 120) / 520));
        const chainSemis = [0, 2, 4, 7, 9, 12];
        const chainMult = Math.pow(2, chainSemis[Math.min(chainSemis.length - 1, Math.max(0, chainIdx))] / 12) * (0.96 + Math.random() * 0.08);
        const now = this._ctx.currentTime;

        const playedSample = this._bank.play(this._ctx, out, 'orb_boing', 0.42 + norm * 0.14, (0.82 + norm * 0.14) * chainMult, 0.03);
        const synthScale = playedSample ? 0.45 : 1.0;

        // 1. Pillowy warm sub-thump sweep
        const sub = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125 * chainMult, now);
        sub.frequency.exponentialRampToValueAtTime(290 * chainMult, now + 0.075);
        sub.frequency.exponentialRampToValueAtTime(190 * chainMult, now + 0.22);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.16 * synthScale, now + 0.01);
        sg.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
        sub.connect(sg);
        sg.connect(out);
        sub.start(now);
        sub.stop(now + 0.25);

        // 2. Fluffy cotton-cloud air puff
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(1.2, now);
            flt.frequency.setValueAtTime(620, now);
            flt.frequency.exponentialRampToValueAtTime(1180, now + 0.12);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.085, now + 0.012);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.16);
        }

        // 3. Cheerful pastel harp pop overtone
        const chime = this._ctx.createOscillator();
        const cg = this._ctx.createGain();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(523.25 * chainMult, now + 0.01);
        chime.frequency.exponentialRampToValueAtTime(783.99 * chainMult, now + 0.12);
        cg.gain.setValueAtTime(0.001, now + 0.01);
        cg.gain.linearRampToValueAtTime(0.095 * synthScale, now + 0.018);
        cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
        chime.connect(cg);
        cg.connect(out);
        chime.start(now + 0.01);
        chime.stop(now + 0.2);
    }

    /** Soft pastel descending two-note cue when brush drawing crosses below the PAR ink threshold! */
    public playParDip(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const notes = [783.99, 587.33];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.048;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.11);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 0 ? 0.058 : 0.044, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.14);
        });
    }

    /** Radiant golden crown arpeggio for the 4th staggered PAR Crown pop beat on the Result Card! */
    public playParCrown(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const notes = [880, 1108.73, 1318.51, 1760];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.036;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 3 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.012, t + 0.32);
            const peak = idx === 3 ? 0.125 : 0.09;
            const dur = idx === 3 ? 0.42 : 0.26;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(peak, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        });
    }

    /** Gentle muted pastel double-bloop replacing harsh sawtooth buzz on Buddy-start clamp & disabled buttons! */
    public playSoftReject(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const taps = [
            { delay: 0, startF: 320, endF: 235, dur: 0.058, peak: 0.068, type: 'sine' as OscillatorType },
            { delay: 0.052, startF: 245, endF: 185, dur: 0.075, peak: 0.052, type: 'triangle' as OscillatorType },
        ];
        for (const tap of taps) {
            const t = now + tap.delay;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = tap.type;
            osc.frequency.setValueAtTime(tap.startF, t);
            osc.frequency.exponentialRampToValueAtTime(tap.endF, t + tap.dur);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(tap.peak, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t + tap.dur + 0.01);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + tap.dur + 0.02);
        }
    }

    /** Celebratory pastel chord fanfare when ascending an Endless Tier or entering a Master Trial! */
    public playTierFanfare(isMaster: boolean): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const notes = isMaster
            ? [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98]
            : [523.25, 659.25, 783.99, 1046.5];
        const stagger = isMaster ? 0.052 : 0.048;
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * stagger;
            const isTop = idx >= notes.length - 2;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = isTop ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.01, t + (isMaster ? 0.42 : 0.28));
            const peak = isTop ? (isMaster ? 0.115 : 0.095) : 0.08;
            const dur = isTop ? (isMaster ? 0.46 : 0.34) : 0.24;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(peak, t + 0.009);
            g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        });
    }

    /** Tiny adorable wind-up chirp during Buddy's 110ms launch anticipation crouch! */
    public playLaunchWindup(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(510, now + 0.095);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.115);
    }

    /** Snappy celebratory pop-spring as Buddy leaps forward into flight! */
    public playLaunchPop(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.075);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    /** Gentle pentatonic marimba/kalimba tick while sketching an ink arc! */
    public playStrokeNote(kind: InkKind, segIdx: number): void {
        if (this.muted || !this._ctx || this._drawTickCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._drawTickCooldown = 0.055;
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
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.095);
    }

    /** Filtered-noise brush swoosh while click/drag erasing strokes! */
    public playEraseSwoosh(): void {
        if (this.muted || !this._ctx || this._eraseCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._eraseCooldown = 0.085;
        const now = this._ctx.currentTime;
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const filter = this._ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(1.8, now);
            filter.frequency.setValueAtTime(1850, now);
            filter.frequency.exponentialRampToValueAtTime(620, now + 0.11);
            const g = this._ctx.createGain();
            g.gain.setValueAtTime(0.13, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            src.connect(filter);
            filter.connect(g);
            g.connect(out);
            src.start(now);
            src.stop(now + 0.13);
        }
        const osc = this._ctx.createOscillator();
        const og = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
        og.gain.setValueAtTime(0.04, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(og);
        og.connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
    }

    /** Ascending sparkling pentatonic chord locked into the live Harmonic Engine (C5..E6 + shimmering 5ths at step >= 4)! */
    public playStarPickup(count: number, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const clamped = Math.max(1, Math.min(3, count));
        const harm = this._nextHarmonicNote(clamped - 1);
        const notes: number[] =
            clamped === 1
                ? [harm.freq, harm.freq * 2.0]
                : clamped === 2
                  ? [harm.freq, harm.freq * 1.25, harm.freq * 2.0]
                  : [harm.freq, harm.freq * 1.25, harm.freq * 1.5, harm.freq * 2.0];
        if (harm.addFifth && !notes.includes(harm.freq * 1.5)) {
            notes.push(harm.freq * 1.5);
        }
        const now = this._ctx.currentTime;
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const isLead = idx === 0 || idx === notes.length - 1;
            const t = now + idx * (clamped === 3 ? 0.032 : 0.026);
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx < clamped ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.016, t + 0.28);
            const vol = isLead ? 0.14 : 0.075;
            const dur = clamped === 3 ? 0.36 : 0.28;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        });
    }

    /** Radiant high pastel harp & celesta chord bloom when Buddy collects the 3rd star (3/3 满星!) mid-flight! */
    public playFullStarHarpChord(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        // Luminous cascading Cmaj9 high harp arpeggio (C6 -> D6 -> E6 -> G6 -> B6 -> C7)
        const notes = [1046.5, 1174.66, 1318.51, 1567.98, 1975.53, 2093.0];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + 0.032 + idx * 0.028;
            const isTop = idx >= notes.length - 2;
            const dur = isTop ? 0.56 : 0.36 + idx * 0.03;

            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.006, t + dur);
            const peak = isTop ? 0.082 : 0.064;
            g.gain.setValueAtTime(0.0008, t);
            g.gain.linearRampToValueAtTime(peak, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + dur + 0.02);

            const sh = this._ctx.createOscillator();
            const sg = this._ctx.createGain();
            sh.type = 'triangle';
            sh.frequency.setValueAtTime(f * (isTop ? 1.5 : 2.0), t);
            sg.gain.setValueAtTime(0.0008, t);
            sg.gain.linearRampToValueAtTime(peak * 0.32, t + 0.004);
            sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
            sh.connect(sg);
            sg.connect(out);
            sh.start(t);
            sh.stop(t + 0.16);
        });
    }

    public playSwitchUnlock(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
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
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.24);
        });
    }

    /** Airy bandpass-filtered breeze + soft harmonic shimmer inside Cosmic Wind zones! */
    public playWindWhoosh(): void {
        if (this.muted || !this._ctx || this._windCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._windCooldown = 0.28;
        const now = this._ctx.currentTime;
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(3.0, now);
            flt.frequency.setValueAtTime(520, now);
            flt.frequency.exponentialRampToValueAtTime(1020, now + 0.2);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.002, now);
            ng.gain.linearRampToValueAtTime(0.06, now + 0.06);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.25);
        }
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.2);
        g.gain.setValueAtTime(0.032, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    /** Subtle ethereal celestial shimmer when Buddy swings through a planet gravity well! */
    public playGravityShimmer(isRepel: boolean, intensity = 0.5): void {
        if (this.muted || !this._ctx || this._gravCooldown > 0) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        this._gravCooldown = 0.36;
        const now = this._ctx.currentTime;
        const base = isRepel ? 587.33 : 440;
        const vol = 0.018 + Math.max(0, Math.min(1, intensity)) * 0.022;
        for (const mult of [1, 1.5]) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * mult, now);
            osc.frequency.exponentialRampToValueAtTime(base * mult * (isRepel ? 1.1 : 0.94), now + 0.24);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(vol / mult, now + 0.05);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.28);
        }
    }

    public playChime(freq: number, dur = 0.16, vol = 0.14): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + dur);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + dur + 0.02);
    }

    /** Velocity-scaled tactile bounce tap climbing pentatonically on bounce chains! */
    public playBounce(impactSpeed = 240, pan = 0, chainIdx = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const norm = Math.max(0, Math.min(1, (impactSpeed - 100) / 520));
        const chainSemis = [0, 2, 4, 7, 9, 12];
        const chainMult = Math.pow(2, chainSemis[Math.min(chainSemis.length - 1, Math.max(0, chainIdx))] / 12) * (0.96 + Math.random() * 0.08);
        const baseFreq = (350 + norm * 290 + (Math.random() - 0.5) * 20) * chainMult;
        const vol = 0.075 + norm * 0.075;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.075);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.11);
    }

    /** Velocity-scaled elastic pink trampoline spring launch (studio boing + escalating marimba chime)! */
    public playBoing(impactSpeed = 300, pan = 0, chainIdx = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const norm = Math.max(0, Math.min(1, (impactSpeed - 120) / 520));
        const chainSemis = [0, 2, 4, 7, 9, 12];
        const chainMult = Math.pow(2, chainSemis[Math.min(chainSemis.length - 1, Math.max(0, chainIdx))] / 12) * (0.96 + Math.random() * 0.08);
        const now = this._ctx.currentTime;

        this.duckBgm(0.54, 0.11);
        const playedSample = this._bank.play(this._ctx, out, 'orb_boing', 0.46 + norm * 0.16, Math.min(1.65, (0.92 + norm * 0.2) * chainMult), 0.04);
        const synthScale = playedSample ? 0.38 : 1.0;

        // 1. Soft elastic sub-twang body
        const sub = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime((145 + norm * 35) * chainMult, now);
        sub.frequency.exponentialRampToValueAtTime((245 + norm * 65) * chainMult, now + 0.055);
        sub.frequency.exponentialRampToValueAtTime((170 + norm * 30) * chainMult, now + 0.19);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime((0.14 + norm * 0.03) * synthScale, now + 0.008);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        sub.connect(sg);
        sg.connect(out);
        sub.start(now);
        sub.stop(now + 0.22);

        // 2. Joyful upward jelly-spring sweep
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime((270 + norm * 105) * chainMult, now);
        osc.frequency.exponentialRampToValueAtTime((660 + norm * 220) * chainMult, now + 0.13);
        g.gain.setValueAtTime((0.11 + norm * 0.03) * synthScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.22);

        // 3. Crisp pitched marimba chime + harmonic overtone
        const marimbaF = 587.33 * (1 + norm * 0.22) * chainMult;
        [1, 2.0].forEach((mult, idx) => {
            if (!this._ctx) return;
            const mOsc = this._ctx.createOscillator();
            const mg = this._ctx.createGain();
            mOsc.type = idx === 0 ? 'sine' : 'triangle';
            mOsc.frequency.setValueAtTime(marimbaF * mult, now + 0.006);
            mg.gain.setValueAtTime(0.001, now + 0.006);
            mg.gain.linearRampToValueAtTime((idx === 0 ? 0.125 : 0.038) * synthScale, now + 0.011);
            mg.gain.exponentialRampToValueAtTime(0.0008, now + (idx === 0 ? 0.16 : 0.08));
            mOsc.connect(mg);
            mg.connect(out);
            mOsc.start(now + 0.006);
            mOsc.stop(now + 0.18);
        });
    }

    /** Soft downward cartoon slide-whistle + airy cloud poof when Buddy drifts out of sky bounds! */
    public playBoundsFall(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;

        // 1. Soft descending cartoon slide-whistle
        const whistle = this._ctx.createOscillator();
        const wg = this._ctx.createGain();
        whistle.type = 'sine';
        whistle.frequency.setValueAtTime(640, now);
        whistle.frequency.exponentialRampToValueAtTime(410, now + 0.13);
        whistle.frequency.exponentialRampToValueAtTime(195, now + 0.34);
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.linearRampToValueAtTime(0.11, now + 0.018);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        whistle.connect(wg);
        wg.connect(out);
        whistle.start(now);
        whistle.stop(now + 0.38);

        // 2. Soft pastel cloud poof
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(1.4, now);
            flt.frequency.setValueAtTime(720, now);
            flt.frequency.exponentialRampToValueAtTime(240, now + 0.16);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.085, now + 0.012);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.2);
        }
    }

    /** Gentle tactile dry-nib puff when a brush drag runs out of ink! */
    public playDryNib(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(2.6, now);
            flt.frequency.setValueAtTime(1450, now);
            flt.frequency.exponentialRampToValueAtTime(720, now + 0.075);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.065, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.095);
        }
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(310, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.065);
        g.gain.setValueAtTime(0.045, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.085);
    }

    /** Crisp crystal shatter + descending comic bonk when Buddy crashes! */
    public playCrash(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;

        this.duckBgm(0.36, 0.18, 620);
        // 1. Descending comic bonk
        const bonk = this._ctx.createOscillator();
        const bg = this._ctx.createGain();
        bonk.type = 'triangle';
        bonk.frequency.setValueAtTime(240, now);
        bonk.frequency.exponentialRampToValueAtTime(82, now + 0.25);
        bg.gain.setValueAtTime(0.2, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        bonk.connect(bg);
        bg.connect(out);
        bonk.start(now);
        bonk.stop(now + 0.28);

        // 2. Crisp highpass crystal-shatter burst
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(2.4, now);
            flt.frequency.setValueAtTime(2800, now);
            flt.frequency.exponentialRampToValueAtTime(1400, now + 0.14);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.15, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.16);
        }

        // 3. Staggered glass-shard tinkle partials
        const shards = [1760, 2480, 3120];
        shards.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.022;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 0.84, t + 0.09);
            g.gain.setValueAtTime(0.055, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.11);
        });
    }

    /** Studio mint speed-boost whoosh + speed-scaled ascending fifth harmonic shimmer for Mint Boost rails! */
    public playBoostZip(speed = 540, pan = 0): void {
        if (this.muted || !this._ctx || this._boostCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        this._boostCooldown = 0.15;
        const now = this._ctx.currentTime;
        const spdNorm = Math.max(0, Math.min(1, (speed - 280) / 680));

        const playedSample = this._bank.play(this._ctx, out, 'orb_boost', 0.36 + spdNorm * 0.14, 0.9 + spdNorm * 0.28, 0.04);
        const synthScale = playedSample ? 0.38 : 1.0;

        // 1. Airy bandpass-filtered noise whoosh
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.Q.setValueAtTime(2.6, now);
            flt.frequency.setValueAtTime(760 + spdNorm * 280, now);
            flt.frequency.exponentialRampToValueAtTime(1650 + spdNorm * 720, now + 0.13);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.002, now);
            ng.gain.linearRampToValueAtTime((0.07 + spdNorm * 0.03) * synthScale, now + 0.018);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now);
            src.stop(now + 0.16);
        }

        // 2. Speed-scaled ascending fifth harmonic shimmer (pure dreamy sine + triangle, zero sawtooth!)
        const baseF = 493.88 + spdNorm * 220;
        [1, 1.5].forEach((ratio, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(baseF * ratio, now);
            osc.frequency.exponentialRampToValueAtTime(baseF * ratio * 1.24, now + 0.125);
            const peak = ((idx === 0 ? 0.056 : 0.036) + spdNorm * (idx === 0 ? 0.022 : 0.016)) * synthScale;
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(peak, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.145);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.16);
        });
    }

    /** Crisp playful studio crystal wormhole "whoop-pop" teleport chime! */
    public playWarp(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;

        this.duckBgm(0.52, 0.12);
        const playedSample = this._bank.play(this._ctx, out, 'orb_warp', 0.52, 1.0, 0.04);
        const synthScale = playedSample ? 0.35 : 1.0;

        // 1. Snappy "whoop" pitch bend (quick dip then zip upward)
        const whoop = this._ctx.createOscillator();
        const wg = this._ctx.createGain();
        whoop.type = 'sine';
        whoop.frequency.setValueAtTime(340, now);
        whoop.frequency.exponentialRampToValueAtTime(220, now + 0.028);
        whoop.frequency.exponentialRampToValueAtTime(980, now + 0.11);
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.linearRampToValueAtTime(0.14 * synthScale, now + 0.012);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
        whoop.connect(wg);
        wg.connect(out);
        whoop.start(now);
        whoop.stop(now + 0.135);

        // 2. Crisp exit "pop" snap right as Buddy emerges pinched
        const popT = now + 0.082;
        const pop = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        pop.type = 'triangle';
        pop.frequency.setValueAtTime(560, popT);
        pop.frequency.exponentialRampToValueAtTime(1320, popT + 0.045);
        pg.gain.setValueAtTime(0.001, popT);
        pg.gain.linearRampToValueAtTime(0.15 * synthScale, popT + 0.006);
        pg.gain.exponentialRampToValueAtTime(0.001, popT + 0.075);
        pop.connect(pg);
        pg.connect(out);
        pop.start(popT);
        pop.stop(popT + 0.085);

        // 3. Sparkling portal shimmer chime tail
        [1046.5, 1567.98].forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + 0.1 + idx * 0.028;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.16);
            g.gain.setValueAtTime(0.055 * synthScale, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.19);
        });
    }

    /** Radiant studio harp & celesta victory fanfare chord + ascending pentatonic climax! */
    public playVictory(): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;

        this.duckBgm(0.44, 0.24);
        const playedSample = this._bank.play(this._ctx, out, 'orb_victory', 0.58, 1.0, 0.015);
        const synthScale = playedSample ? 0.32 : 1.0;

        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
            if (!this._ctx) return;
            const t = now + i * 0.068;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 3 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime((i === 3 ? 0.18 : 0.14) * synthScale, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 0.52 : 0.34));
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.56);
        });
        // Sparkling top C6+E6+G6 bell halo sustain
        const chordT = now + 0.21;
        [1046.5, 1318.51, 1567.98].forEach((f, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, chordT + idx * 0.018);
            g.gain.setValueAtTime(0.001, chordT + idx * 0.018);
            g.gain.linearRampToValueAtTime(0.075 * synthScale, chordT + idx * 0.018 + 0.014);
            g.gain.exponentialRampToValueAtTime(0.001, chordT + idx * 0.018 + 0.46);
            osc.connect(g);
            g.connect(out);
            osc.start(chordT + idx * 0.018);
            osc.stop(chordT + idx * 0.018 + 0.48);
        });
    }

    /** Toy-Box Audio: Crisp ascending pinball bumper bell chord synchronized to the live Pentatonic Harmony Engine! */
    public playPinballBumper(chain = 1, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const harm = this._nextHarmonicNote(Math.max(0, chain - 1));
        const f = harm.freq;
        const freqs = harm.addFifth ? [f, f * 1.5, f * 2.0] : [f, f * 1.5];
        freqs.forEach((freq, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq * 0.94, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.032);
            osc.frequency.exponentialRampToValueAtTime(freq, now + 0.14);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(idx === 0 ? 0.15 : idx === 1 ? 0.085 : 0.055, now + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.22);
        });
    }

    /** Toy-Box Audio: Sparkling Rainbow Boost Ring turbo whoosh + live-key ascending triad chime! */
    public playBoostRing(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const harm = this._nextHarmonicNote();
        this._bank.play(this._ctx, out, 'orb_boost', 0.48, 1.12 + harm.step * 0.03, 0.02);
        const freqs = harm.addFifth ? [harm.freq, harm.freq * 1.25, harm.freq * 1.5, harm.freq * 2.0] : [harm.freq, harm.freq * 1.25, harm.freq * 1.5];
        freqs.forEach((freq, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.022;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.08, t + 0.14);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 3 ? 0.055 : 0.08, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.2);
        });
    }

    /** Toy-Box Audio: Sci-fi prismatic Gravity Flip sweep (rising for anti-grav, falling for normal)! */
    public playGravityFlip(sign: 1 | -1, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        const f0 = sign < 0 ? 330 : 880;
        const f1 = sign < 0 ? 940 : 310;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + 0.18);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    /** Toy-Box Audio: Punchy Donkey-Kong style Star Cannon confetti blast! */
    public playCannonBlast(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        this.duckBgm(0.56, 0.12);
        const thump = this._ctx.createOscillator();
        const tg = this._ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(240, now);
        thump.frequency.exponentialRampToValueAtTime(62, now + 0.14);
        tg.gain.setValueAtTime(0.001, now);
        tg.gain.linearRampToValueAtTime(0.24, now + 0.006);
        tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
        thump.connect(tg);
        tg.connect(out);
        thump.start(now);
        thump.stop(now + 0.19);
        const whistle = this._ctx.createOscillator();
        const wg = this._ctx.createGain();
        whistle.type = 'sine';
        whistle.frequency.setValueAtTime(480, now + 0.015);
        whistle.frequency.exponentialRampToValueAtTime(1420, now + 0.16);
        wg.gain.setValueAtTime(0.001, now + 0.015);
        wg.gain.linearRampToValueAtTime(0.09, now + 0.03);
        wg.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
        whistle.connect(wg);
        wg.connect(out);
        whistle.start(now + 0.015);
        whistle.stop(now + 0.21);
    }

    /** Toy-Box Audio: Crunchy sparkling Crystal Shatter chime explosion locked into the live Pentatonic key! */
    public playCrystalShatter(wasNormal = false, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const harm = this._nextHarmonicNote();
        this.duckBgm(0.48, 0.14);
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const filt = this._ctx.createBiquadFilter();
            filt.type = 'highpass';
            filt.frequency.setValueAtTime(1600, now);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(wasNormal ? 0.2 : 0.14, now + 0.005);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
            src.connect(filt);
            filt.connect(ng);
            ng.connect(out);
            src.start(now, 0, 0.16);
        }
        const chimes = wasNormal || harm.addFifth
            ? [harm.freq, harm.freq * 1.25, harm.freq * 1.5, harm.freq * 2.0]
            : [harm.freq, harm.freq * 1.25, harm.freq * 1.5];
        chimes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.016;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.095, t + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.24);
        });
    }

    /** Toy-Box Audio: Dreamy iridescent Cloud Bubble wrap bloop! */
    public playBubbleCapture(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.085);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.16);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    /** Toy-Box Audio: Ultra-crisp tactile soap-bubble PLOP + sparkle chime! */
    public playBubblePop(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const pop = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        pop.type = 'sine';
        pop.frequency.setValueAtTime(480, now);
        pop.frequency.exponentialRampToValueAtTime(1480, now + 0.055);
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.18, now + 0.006);
        pg.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
        pop.connect(pg);
        pg.connect(out);
        pop.start(now);
        pop.stop(now + 0.085);
        const chime = this._ctx.createOscillator();
        const cg = this._ctx.createGain();
        chime.type = 'triangle';
        const harm = this._nextHarmonicNote();
        chime.frequency.setValueAtTime(harm.freq * 1.5, now + 0.02);
        cg.gain.setValueAtTime(0.001, now + 0.02);
        cg.gain.linearRampToValueAtTime(0.07, now + 0.03);
        cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
        chime.connect(cg);
        cg.connect(out);
        chime.start(now + 0.02);
        chime.stop(now + 0.19);
    }

    /** Toy-Box Audio: Crisp pastel windmill paddle scoop / bouncy pinwheel catapult! */
    public playSpinnerBat(pan = 0, bouncy = false): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = bouncy ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(bouncy ? 340 : 260, now);
        osc.frequency.exponentialRampToValueAtTime(bouncy ? 780 : 480, now + 0.11);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(bouncy ? 0.18 : 0.13, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.17);
    }

    /** Toy-Box Audio: Dreamy Bullet-Time Chrono Swell (enter/exit mid-flight rescue drawing)! */
    public playTimeWarp(entering: boolean): void {
        if (this.muted || !this._ctx) return;
        const out = this._ensureMasterBus();
        if (!out) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(entering ? 620 : 340, now);
        osc.frequency.exponentialRampToValueAtTime(entering ? 290 : 740, now + 0.11);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.14);
    }

    /** Musical C-Lydian / Pentatonic Marimba stroke synthesizer — independent _drawNoteCooldown so vertical sweeps sing smoothly! */
    public playDrawNote(normY: number, kind: InkKind, speedNorm = 0.5, pan = 0): void {
        if (this.muted || !this._ctx || this._drawNoteCooldown > 0) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        this._drawNoteCooldown = 0.068;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        // C-Lydian / Pentatonic marimba scale mapped cleanly to vertical brush Y (higher Y -> brighter sparkling notes!)
        const scale = [523.25, 587.33, 659.25, 739.99, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1479.98, 1567.98];
        const idx = Math.max(0, Math.min(scale.length - 1, Math.round((1 - Math.max(0, Math.min(1, normY))) * (scale.length - 1))));
        const baseFreq = scale[idx] * (0.99 + Math.random() * 0.02);
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = kind === 'bounce' ? 'triangle' : kind === 'boost' ? 'triangle' : 'sine';
        const f0 = kind === 'boost' ? baseFreq * 1.12 : kind === 'magnet' ? baseFreq * 0.75 : baseFreq;
        osc.frequency.setValueAtTime(f0, now);
        if (kind === 'bounce') {
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.12, now + 0.045);
        } else if (kind === 'boost') {
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, now + 0.055);
        }
        const amp = (0.044 + Math.min(0.032, speedNorm * 0.032)) * (kind === 'magnet' ? 1.1 : 1.0);
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (kind === 'magnet' ? 0.14 : 0.11));
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.15);

        // Soft woody marimba 4th-partial mallet click overtone for tactile musical clarity
        const mallet = this._ctx.createOscillator();
        const mg = this._ctx.createGain();
        mallet.type = 'sine';
        mallet.frequency.setValueAtTime(f0 * 2.0, now);
        mg.gain.setValueAtTime(0.0006, now);
        mg.gain.linearRampToValueAtTime(amp * 0.34, now + 0.004);
        mg.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
        mallet.connect(mg);
        mg.connect(out);
        mallet.start(now);
        mallet.stop(now + 0.055);
    }

    /** Pentatonic Ascending Combo Chime (game-feel-polish §3.1: [0,2,4,7,9,12,14,16] semitones, capped 2.0x + Fever chord!) */
    public playComboTick(combo: number, pan = 0): void {
        if (this.muted || !this._ctx || combo < 2) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const semis = [0, 2, 4, 7, 9, 12, 14, 16];
        const semi = semis[Math.min(semis.length - 1, Math.max(0, combo - 2))];
        const rate = Math.min(2.0, Math.pow(2, semi / 12));
        const f = 587.33 * rate;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.085, now + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.18);
        if (combo >= 5) {
            const sparkle = this._ctx.createOscillator();
            const sg = this._ctx.createGain();
            sparkle.type = 'sine';
            sparkle.frequency.setValueAtTime(f * (combo >= 8 ? 1.5 : 1.25), now + 0.02);
            sg.gain.setValueAtTime(0.001, now + 0.02);
            sg.gain.linearRampToValueAtTime(0.065, now + 0.03);
            sg.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
            sparkle.connect(sg);
            sg.connect(out);
            sparkle.start(now + 0.02);
            sparkle.stop(now + 0.26);
        }
    }

    /** Shimmering Prism Clone Split harp fanfare locked into the live Pentatonic Harmony Engine! */
    public playPrismSplit(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const harm = this._nextHarmonicNote();
        const notes = harm.addFifth
            ? [harm.freq, harm.freq * 1.25, harm.freq * 1.5, harm.freq * 2.0, harm.freq * 2.5]
            : [harm.freq, harm.freq * 1.25, harm.freq * 1.5, harm.freq * 2.0];
        notes.forEach((f, idx) => {
            if (!this._ctx) return;
            const t = now + idx * 0.022;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.18);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 4 ? 0.065 : 0.09, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
            osc.connect(g);
            g.connect(out);
            osc.start(t);
            osc.stop(t + 0.26);
        });
    }

    /** Dual-Layer Domino StarBomb Explosion: 95Hz->38Hz sub punch + crisp noise crack + live-key harmonic chain bell! */
    public playStarBombBlast(chain = 1, pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const harm = this._nextHarmonicNote(Math.max(0, chain - 1));
        this.duckBgm(0.42, 0.14);
        // Low-end punch body
        const body = this._ctx.createOscillator();
        const bg = this._ctx.createGain();
        body.type = 'sine';
        body.frequency.setValueAtTime(118, now);
        body.frequency.exponentialRampToValueAtTime(38, now + 0.17);
        bg.gain.setValueAtTime(0.001, now);
        bg.gain.linearRampToValueAtTime(0.28, now + 0.006);
        bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        body.connect(bg);
        bg.connect(out);
        body.start(now);
        body.stop(now + 0.24);
        // Crisp high-frequency burst crack
        const buf = this._getNoiseBuffer();
        if (buf) {
            const src = this._ctx.createBufferSource();
            src.buffer = buf;
            const flt = this._ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.frequency.setValueAtTime(2400, now);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.16, now + 0.004);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
            src.connect(flt);
            flt.connect(ng);
            ng.connect(out);
            src.start(now, 0, 0.13);
        }
        // Live-key harmonic chain celebration bell (+ shimmering 5th at step >= 4!)
        const bellNotes = harm.addFifth ? [harm.freq, harm.freq * 1.5] : [harm.freq];
        bellNotes.forEach((f, idx) => {
            if (!this._ctx) return;
            const bell = this._ctx.createOscillator();
            const bellG = this._ctx.createGain();
            bell.type = idx === 0 ? 'triangle' : 'sine';
            bell.frequency.setValueAtTime(f, now + 0.02 + idx * 0.015);
            bellG.gain.setValueAtTime(0.001, now + 0.02 + idx * 0.015);
            bellG.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.075, now + 0.03 + idx * 0.015);
            bellG.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
            bell.connect(bellG);
            bellG.connect(out);
            bell.start(now + 0.02 + idx * 0.015);
            bell.stop(now + 0.3);
        });
    }

    /** Crisp mid-air Star-Hop puff whoosh + sparkle chime! */
    public playStarHop(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.16);
    }

    /** Dramatic Last-Stand Guts Shield deflection clang + brief BGM lowpass dip! */
    public playGutsDeflect(pan = 0): void {
        if (this.muted || !this._ctx) return;
        const master = this._ensureMasterBus();
        if (!master) return;
        const out = this._routePan(master, pan);
        const now = this._ctx.currentTime;
        this.duckBgm(0.36, 0.2, 560);
        [698.46, 1046.5, 1396.91].forEach((f, idx) => {
            if (!this._ctx) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f, now + idx * 0.015);
            osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + idx * 0.015 + 0.16);
            g.gain.setValueAtTime(0.001, now + idx * 0.015);
            g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.09, now + idx * 0.015 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.015 + 0.28);
            osc.connect(g);
            g.connect(out);
            osc.start(now + idx * 0.015);
            osc.stop(now + idx * 0.015 + 0.3);
        });
    }
}
