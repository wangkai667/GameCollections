import {
    BoostRing,
    CrystalHazard,
    GravityFlipRing,
    GravityPlanet,
    INK_COLORS,
    INK_COST_MULT,
    InkKind,
    InkStroke,
    NoDrawZone,
    ORBIT_FIXED_DT,
    ORBIT_LEVELS,
    ORBIT_PAR_INK_RATIO,
    OrbitLevelSpec,
    PinballBumper,
    PlatformBlock,
    pointToSegmentDistance,
    PrismSplitter,
    RainbowOrbitModel,
    StarBomb,
    StarCannon,
    SwitchGate,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import { ORBIT_EXTRA_CAMPAIGN_HINTS } from './OrbitCampaignLevels';
import { ORBIT_PLAYGROUND_HINTS } from './OrbitPlaygroundLevels';
import { ORBIT_CARNIVAL_HINTS } from './OrbitCarnivalLevels';
import { ORBIT_MECHANICS_HINTS } from './OrbitMechanicsLevels';

export type OrbitArchetype =
    | 'bridge_gap'
    | 'trampoline_vault'
    | 'boost_climb'
    | 'gravity_slingshot'
    | 'wormhole_maze'
    | 'switch_wind_combo'
    | 'cloud_bounce_combo'
    | 'dual_planet_weave'
    | 'dual_wormhole_relay'
    | 'twin_gate_fortress'
    | 'pinball_cascade'
    | 'antigrav_inversion'
    | 'comet_shatter_run'
    | 'prism_twin_split'
    | 'domino_starbomb_vault'
    | 'mega_carnival_combo';

export interface OrbitDifficultyProfile {
    stage: number;
    tier: 1 | 2 | 3 | 4 | 5;
    label: string;
    color: string;
    isMasterTrial: boolean;
    difficultyScore: number; // 10..100
    goalRadius: number;
    goalGravityRadius: number;
    goalStrength: number;
    platformWidth: number;
    crystalSpeed: number;
    extraHazards: number;
    inkUsageRatio: number; // 0.44 (generous T1) -> 0.68 (tight surgical T5)
    allowedArchetypes: readonly OrbitArchetype[];
}

export interface GeneratedOrbitLevel {
    spec: OrbitLevelSpec;
    solution: InkStroke;
    archetype: OrbitArchetype;
    difficulty: OrbitDifficultyProfile;
    seed: number;
    solveMs: number;
    funScore: number;
}

const ARCHETYPE_ORDER: readonly OrbitArchetype[] = [
    'bridge_gap',
    'trampoline_vault',
    'boost_climb',
    'pinball_cascade',
    'prism_twin_split',
    'cloud_bounce_combo',
    'domino_starbomb_vault',
    'gravity_slingshot',
    'comet_shatter_run',
    'dual_planet_weave',
    'antigrav_inversion',
    'mega_carnival_combo',
    'wormhole_maze',
    'switch_wind_combo',
    'dual_wormhole_relay',
    'twin_gate_fortress',
];

const TIER_META: Record<1 | 2 | 3 | 4 | 5, { label: string; color: string }> = {
    1: { label: '新星', color: '#6366F1' },
    2: { label: '漫游', color: '#0EA5E9' },
    3: { label: '秘境', color: '#8B5CF6' },
    4: { label: '星渊', color: '#EC4899' },
    5: { label: '宗师', color: '#F59E0B' },
};

/**
 * 5-Tier "Stage 6 Inflection" Difficulty Curve for Endless Rainbow Orbit:
 * - Stages 1..5  (T1 新星 / T2 漫游): Breezy welcoming onboarding! Generous goal (60..54px), sightline ON, forgiving ink.
 * - Stage 6+     (THE REAL CHALLENGE BEGINS AT STAGE 6!):
 *     • Stages 6..9   (T2/T3 秘境): Sightline OFF! Sharp jump: tighter goal (48..44px), faster patrols (2.5..3.0), procedural No-Draw Zones, tight ink & stroke caps!
 *     • Stages 10..15 (T4 星渊): Narrow goal (43..39px), high-speed counter-phase patrols (3.1..3.8), pure hand-drawn lock & surgical ink.
 *     • Stages 16+    (T5 宗师) & Every 5th Stage from #10 (Master Trial ★): Precision goal (38..36px), rapid patrols (3.9..4.5), 3 extra hazards & tightest ink!
 */
export function computeOrbitDifficulty(stage: number): OrbitDifficultyProfile {
    const s = Math.max(1, Math.floor(stage));
    const isMasterTrial = s >= 10 && s % 5 === 0;
    const breather = s > 10 && s % 5 === 1 ? -0.45 : 0;

    let tier: 1 | 2 | 3 | 4 | 5;
    let diffScore: number;
    let goalRadius: number;
    let goalGravityRadius: number;
    let goalStrength: number;
    let platformWidth: number;
    let crystalSpeed: number;
    let extraHazards: number;
    let inkUsageRatio: number;

    if (s <= 5) {
        // Stages 1..5: Smooth, welcoming onboarding!
        const u = (s - 1) / 4; // 0.0 (St1) -> 1.0 (St5)
        tier = s <= 3 ? 1 : 2;
        diffScore = Math.round(10 + u * 22); // 10..32
        goalRadius = Math.round(62 - u * 7); // 62..55
        goalGravityRadius = Math.round(252 - u * 22); // 252..230
        goalStrength = Math.round(16500000 - u * 800000);
        platformWidth = Math.round(220 - u * 22); // 220..198
        crystalSpeed = Number((1.3 + u * 0.5).toFixed(2)); // 1.30..1.80
        extraHazards = s <= 3 ? 0 : 1;
        inkUsageRatio = Number((0.44 + u * 0.12).toFixed(3)); // 0.44..0.56
    } else {
        // Stage 6+: Sharp difficulty inflection into T3 -> T4 -> T5 Mastery!
        const effHard = Math.max(0, s - 6 + (isMasterTrial ? 2.4 : 0) + breather);
        const u = Math.min(1, effHard / 14); // 0.0 (St6) -> 1.0 (St20+)
        tier = s <= 9 ? 3 : s <= 15 ? 4 : 5;
        diffScore = Math.round(54 + u * 46); // 54..100 (distinct jump from 32 at St5!)
        goalRadius = Math.round(47 - u * 11); // 47..36
        goalGravityRadius = Math.round(196 - u * 34); // 196..162
        goalStrength = Math.round(14600000 - u * 1800000);
        platformWidth = Math.round(182 - u * 24); // 182..158
        crystalSpeed = Number((2.55 + u * 1.95).toFixed(2)); // 2.55..4.50
        extraHazards = tier >= 5 || s >= 14 ? 3 : 2;
        inkUsageRatio = Number((0.64 + u * 0.18).toFixed(3)); // 0.64..0.82
    }

    const allowedArchetypes: readonly OrbitArchetype[] =
        tier === 1
            ? ['bridge_gap', 'trampoline_vault', 'boost_climb', 'pinball_cascade', 'cloud_bounce_combo']
            : tier === 2
              ? [
                    'bridge_gap',
                    'trampoline_vault',
                    'boost_climb',
                    'pinball_cascade',
                    'prism_twin_split',
                    'domino_starbomb_vault',
                    'comet_shatter_run',
                    'cloud_bounce_combo',
                    'gravity_slingshot',
                    'wormhole_maze',
                ]
              : tier === 3
                ? ARCHETYPE_ORDER
                : tier === 4
                  ? [
                        'mega_carnival_combo',
                        'domino_starbomb_vault',
                        'prism_twin_split',
                        'antigrav_inversion',
                        'comet_shatter_run',
                        'pinball_cascade',
                        'switch_wind_combo',
                        'dual_planet_weave',
                        'dual_wormhole_relay',
                        'twin_gate_fortress',
                        'wormhole_maze',
                        'gravity_slingshot',
                    ]
                  : [
                        'mega_carnival_combo',
                        'twin_gate_fortress',
                        'domino_starbomb_vault',
                        'dual_wormhole_relay',
                        'prism_twin_split',
                        'antigrav_inversion',
                        'comet_shatter_run',
                        'switch_wind_combo',
                        'dual_planet_weave',
                        'wormhole_maze',
                        'pinball_cascade',
                        'cloud_bounce_combo',
                    ];

    return {
        stage: s,
        tier,
        label: isMasterTrial ? '大师试炼' : TIER_META[tier].label,
        color: isMasterTrial ? '#F59E0B' : TIER_META[tier].color,
        isMasterTrial,
        difficultyScore: diffScore,
        goalRadius,
        goalGravityRadius,
        goalStrength,
        platformWidth,
        crystalSpeed,
        extraHazards,
        inkUsageRatio,
        allowedArchetypes,
    };
}

const ARCHETYPE_CN: Record<OrbitArchetype, string> = {
    bridge_gap: '星轨断崖',
    trampoline_vault: '果冻跃墙',
    boost_climb: '薄荷攀星',
    gravity_slingshot: '引力弹弓',
    wormhole_maze: '虫洞穿阵',
    switch_wind_combo: '风道晶门',
    cloud_bounce_combo: '粉云跃风',
    dual_planet_weave: '双星绕轨',
    dual_wormhole_relay: '双门星跃',
    twin_gate_fortress: '晶门圣堡',
    pinball_cascade: '霓虹弹球',
    antigrav_inversion: '倒悬天幕',
    comet_shatter_run: '彗星破晶',
    prism_twin_split: '彩虹分身',
    domino_starbomb_vault: '星爆多米诺',
    mega_carnival_combo: '超能狂欢',
};

export function getOrbitArchetypeLabel(archetype: OrbitArchetype): string {
    return ARCHETYPE_CN[archetype];
}

export interface DailySeedInfo {
    dateKey: string;
    seed: number;
    weekday: number; // 0 = Sun .. 6 = Sat
    difficultyStage: number; // Mon..Sun smoothly ramps T2 -> T4
    weekdayLabel: string;
}

const DAILY_WEEKDAY_META: readonly { label: string; stage: number }[] = [
    { label: '周日', stage: 17 }, // Sun -> T4 星渊
    { label: '周一', stage: 4 },  // Mon -> T2 漫游
    { label: '周二', stage: 6 },  // Tue -> T2 漫游
    { label: '周三', stage: 8 },  // Wed -> T3 秘境
    { label: '周四', stage: 11 }, // Thu -> T3 秘境
    { label: '周五', stage: 12 }, // Fri -> T3 秘境
    { label: '周六', stage: 14 }, // Sat -> T4 星渊
];

/** Deterministic fast PRNG (Mulberry32) so every Endless stage & Daily seed is 100% reproducible! */
export function createSeededRng(seed: number): () => number {
    let a = (seed >>> 0) || 1;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Format today's local date as deterministic integer seed YYYYMMDD + weekday-scaled T2->T4 difficulty. */
export function getTodayDailySeed(dateObj?: Date): DailySeedInfo {
    const d = dateObj ?? new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${day}`;
    const seed = parseInt(`${y}${m}${day}`, 10) ^ 0x51a7c0de;
    const weekday = d.getDay();
    const meta = DAILY_WEEKDAY_META[weekday] ?? DAILY_WEEKDAY_META[4];
    return {
        dateKey,
        seed,
        weekday,
        difficultyStage: meta.stage,
        weekdayLabel: meta.label,
    };
}

function buildPolyStroke(points: Vec2[], kind: InkKind): InkStroke {
    let length = 0;
    for (let i = 0; i < points.length - 1; i++) {
        length += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    return {
        points,
        kind,
        color: INK_COLORS[kind],
        length,
        cost: length * INK_COST_MULT[kind],
    };
}

function makeQuadArc(p0: Vec2, ctrl: Vec2, p1: Vec2, segments: number, kind: InkKind): InkStroke {
    const pts: Vec2[] = [];
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const u = 1 - t;
        pts.push({
            x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p1.x,
            y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p1.y,
        });
    }
    return buildPolyStroke(pts, kind);
}

interface SimVerdict {
    won: boolean;
    crashed: boolean;
    steps: number;
    stars: number;
    trajectory: Vec2[];
    bounces: number;
    boosts: number;
    warps: number;
    switches: number;
    winds: number;
}

const _simScratch = new RainbowOrbitModel({ persistProgress: false });

function simulateCandidate(spec: OrbitLevelSpec, strokes: InkStroke[], maxSteps = 340): SimVerdict {
    const sim = _simScratch;
    sim.loadCustomSpec(spec, null, 'endless');
    sim.strokes = strokes.map((s) => ({ ...s }));
    sim.resetBall(false);
    sim.simulating = true;
    sim.ball.vx = spec.launchVx ?? 32;

    const traj: Vec2[] = [{ x: sim.ball.x, y: sim.ball.y }];
    let bounces = 0;
    let boosts = 0;
    let warps = 0;
    let switches = 0;
    let winds = 0;

    for (let i = 0; i < maxSteps; i++) {
        const ev = sim.stepPhysics(ORBIT_FIXED_DT);
        if (i % 2 === 0) traj.push({ x: sim.ball.x, y: sim.ball.y });
        if (ev.bounced || ev.bounceStrong) bounces++;
        if (ev.boosted) boosts++;
        if (ev.warped) warps++;
        if (ev.switchTriggered) switches++;
        if (ev.inWind) winds++;
        if (ev.won) {
            traj.push({ x: sim.ball.x, y: sim.ball.y });
            return {
                won: true,
                crashed: false,
                steps: i + 1,
                stars: sim.getCollectedStarCount(),
                trajectory: traj,
                bounces,
                boosts,
                warps,
                switches,
                winds,
            };
        }
        if (ev.crashed) {
            return {
                won: false,
                crashed: true,
                steps: i + 1,
                stars: sim.getCollectedStarCount(),
                trajectory: traj,
                bounces,
                boosts,
                warps,
                switches,
                winds,
            };
        }
    }
    return {
        won: false,
        crashed: false,
        steps: maxSteps,
        stars: sim.getCollectedStarCount(),
        trajectory: traj,
        bounces,
        boosts,
        warps,
        switches,
        winds,
    };
}

function sampleSafeStars(traj: Vec2[], spec: OrbitLevelSpec): Vec2[] {
    // Compute cumulative spatial arc-length (ignoring instant wormhole jumps > 150px) so stars never bunch up near slow ramps!
    const cumDist: number[] = [0];
    for (let i = 1; i < traj.length; i++) {
        const seg = Math.hypot(traj[i].x - traj[i - 1].x, traj[i].y - traj[i - 1].y);
        cumDist.push(cumDist[i - 1] + (seg > 150 ? 20 : seg));
    }
    const totalDist = cumDist[cumDist.length - 1] || 1;
    const fracs = [0.26, 0.55, 0.83];
    const stars: Vec2[] = [];

    const isClear = (cand: Vec2, strict = true): boolean => {
        if (Math.hypot(cand.x - spec.ballStart.x, cand.y - spec.ballStart.y) < (strict ? 95 : 70)) return false;
        for (const prev of stars) {
            if (Math.hypot(cand.x - prev.x, cand.y - prev.y) < (strict ? 95 : 64)) return false;
        }
        // Keep stars clear of all planets (both goal and gravity/repel planets!)
        for (const pl of spec.planets) {
            const minPlDist = pl.radius + (pl.isGoal ? 34 : 30);
            if (Math.hypot(cand.x - pl.x, cand.y - pl.y) < minPlDist) return false;
        }
        // Keep stars clear of static crystals and moving-crystal patrol rails!
        for (const cr of spec.crystals) {
            const minCrDist = cr.radius + 26;
            if (cr.ampX || cr.ampY) {
                const ax = cr.ampX ?? 0;
                const ay = cr.ampY ?? 0;
                const d = pointToSegmentDistance(cand.x, cand.y, cr.x - ax, cr.y - ay, cr.x + ax, cr.y + ay).dist;
                if (d < minCrDist) return false;
            } else if (Math.hypot(cand.x - cr.x, cand.y - cr.y) < minCrDist) {
                return false;
            }
        }
        // Keep stars clear of tilted static & bouncy platforms (exact local OBB check!)
        for (const plat of spec.platforms) {
            const cos = Math.cos(-plat.angle);
            const sin = Math.sin(-plat.angle);
            const dx = cand.x - plat.x;
            const dy = cand.y - plat.y;
            const lx = dx * cos - dy * sin;
            const ly = dx * sin + dy * cos;
            if (Math.abs(lx) < plat.w * 0.5 + 22 && Math.abs(ly) < plat.h * 0.5 + 22) return false;
        }
        if (spec.gates) {
            for (const gt of spec.gates) {
                if (Math.hypot(cand.x - gt.switchPos.x, cand.y - gt.switchPos.y) < 56) return false;
            }
        }
        if (strict && spec.portals) {
            for (const p of spec.portals) {
                if (Math.hypot(cand.x - p.a.x, cand.y - p.a.y) < p.radius + 14) return false;
                if (Math.hypot(cand.x - p.b.x, cand.y - p.b.y) < p.radius + 14) return false;
            }
        }
        return true;
    };

    for (const f of fracs) {
        const targetDist = totalDist * f;
        let bestIdx = 1;
        for (let i = 1; i < traj.length - 1; i++) {
            if (cumDist[i] >= targetDist) {
                bestIdx = i;
                break;
            }
        }
        let chosen = {
            x: Math.max(120, Math.min(1160, Math.round(traj[bestIdx].x))),
            y: Math.max(115, Math.min(585, Math.round(traj[bestIdx].y))),
        };
        if (!isClear(chosen, true)) {
            let found = false;
            for (const strict of [true, false]) {
                for (let delta = 1; delta < traj.length; delta++) {
                    for (const idx of [bestIdx + delta, bestIdx - delta]) {
                        if (idx < 1 || idx >= traj.length - 1) continue;
                        const alt = {
                            x: Math.max(120, Math.min(1160, Math.round(traj[idx].x))),
                            y: Math.max(115, Math.min(585, Math.round(traj[idx].y))),
                        };
                        if (isClear(alt, strict)) {
                            chosen = alt;
                            found = true;
                            break;
                        }
                    }
                    if (found) break;
                }
                if (found) break;
            }
        }
        stars.push(chosen);
    }
    return stars;
}

function buildArchetypeLayout(
    archetype: OrbitArchetype,
    rng: () => number,
    displayId: number,
    diff: OrbitDifficultyProfile
): { spec: OrbitLevelSpec; candidates: InkStroke[] } {
    const goalBase: Omit<GravityPlanet, 'x' | 'y' | 'radius' | 'gravityRadius' | 'strength'> = {
        isGoal: true,
        bodyColor: '#FFE169',
        patchColorA: '#FDA4AF',
        patchColorB: '#93C5FD',
    };
    const gR = diff.goalRadius;
    const gGrav = diff.goalGravityRadius;
    const gStr = diff.goalStrength;
    const platW = diff.platformWidth;
    const cSpd = diff.crystalSpeed;

    const platforms: PlatformBlock[] = [];
    const planets: GravityPlanet[] = [];
    const crystals: CrystalHazard[] = [];
    const portals: WormholePair[] = [];
    const winds: WindZone[] = [];
    const gates: SwitchGate[] = [];
    const bumpers: PinballBumper[] = [];
    const boostRings: BoostRing[] = [];
    const gravFlips: GravityFlipRing[] = [];
    const cannons: StarCannon[] = [];
    const splitters: PrismSplitter[] = [];
    const bombs: StarBomb[] = [];
    const candidates: InkStroke[] = [];
    let ballStart: Vec2 = { x: 215, y: 265 };

    if (archetype === 'bridge_gap') {
        const startY = 225 + rng() * 95;
        const goalX = 955 + rng() * 95;
        const goalY = 330 + rng() * 125;
        ballStart = { x: 220, y: startY };
        platforms.push({ x: 220, y: startY + 62, w: platW, h: 48, angle: 0.13 + rng() * 0.05, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: 560 + rng() * 120, y: 528 + rng() * 28, radius: 34 });
        if (diff.extraHazards >= 1) {
            crystals.push({
                x: 615 + rng() * 95,
                y: 185 + rng() * 45,
                radius: 30,
                ampX: diff.tier >= 3 ? 62 : 0,
                ampY: diff.tier >= 4 ? 38 : 0,
                speed: cSpd,
                phase: rng() * 6,
            });
        }
        if (diff.extraHazards >= 2) {
            crystals.push({
                x: 780 + rng() * 60,
                y: 525,
                radius: 30,
                ampY: 54,
                speed: cSpd * 1.1,
                phase: rng() * 6,
            });
        }
        for (const dip of [35, 70, 105, 135]) {
            const p0 = { x: 325, y: startY + 75 };
            const p1 = { x: goalX - 155, y: goalY + 12 };
            const ctrl = { x: (p0.x + p1.x) * 0.5, y: Math.max(p0.y, p1.y) + dip };
            candidates.push(makeQuadArc(p0, ctrl, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: ctrl.x, y: ctrl.y - 35 }, { x: goalX - 180, y: goalY - 15 }, 14, 'boost'));
        }
    } else if (archetype === 'trampoline_vault') {
        const startY = 215 + rng() * 55;
        const wallX = 635 + rng() * 90;
        const goalX = 995 + rng() * 65;
        const goalY = 270 + rng() * 95;
        ballStart = { x: 205, y: startY };
        platforms.push({ x: 205, y: startY + 60, w: platW, h: 46, angle: 0.15, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: wallX, y: 485, radius: 35 });
        crystals.push({ x: wallX, y: 400, radius: 33 });
        if (diff.extraHazards >= 1) {
            crystals.push({ x: wallX, y: 565, radius: 32 });
        }
        if (diff.extraHazards >= 2) {
            // High ceiling sentinel patrolling above the crystal wall!
            crystals.push({ x: wallX + 20, y: 135, radius: 28, ampX: 65, speed: cSpd, phase: rng() * 6 });
        }
        if (diff.extraHazards >= 3) {
            // Opposing gust right above the wall at T5 Master tier
            winds.push({ x: wallX - 75, y: 165, w: 155, h: 150, fx: -120, fy: 110, color: '#F472B6' });
        }
        for (const padX of [405, 450, 495]) {
            for (const padY of [startY + 195, startY + 240]) {
                for (const tilt of [16, 30]) {
                    candidates.push(
                        buildPolyStroke(
                            [
                                { x: padX - 72, y: padY - tilt * 0.5 },
                                { x: padX, y: padY + 4 },
                                { x: padX + 72, y: padY + tilt * 0.5 },
                            ],
                            'bounce'
                        )
                    );
                }
            }
        }
    } else if (archetype === 'boost_climb') {
        const startY = 435 + rng() * 45;
        const goalX = 980 + rng() * 75;
        const goalY = 190 + rng() * 75;
        ballStart = { x: 205, y: startY };
        platforms.push({ x: 205, y: startY + 58, w: platW, h: 46, angle: 0.08, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: 640 + rng() * 90, y: 540, radius: 35 });
        if (diff.extraHazards >= 1) {
            crystals.push({ x: 580 + rng() * 140, y: 165, radius: 30, ampY: 46, speed: cSpd, phase: 1.1 });
        }
        if (diff.extraHazards >= 2) {
            // Mid-air counter-phase gatekeeper crystal!
            crystals.push({ x: 755 + rng() * 55, y: 455, radius: 29, ampY: 55, speed: cSpd * 1.15, phase: 3.4 });
        }
        for (const endOffset of [-35, 10, 55]) {
            for (const midDrop of [25, -10, -45]) {
                const p0 = { x: 312, y: startY + 58 };
                const p1 = { x: goalX - 185, y: goalY + 65 + endOffset };
                const ctrl = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + midDrop };
                candidates.push(makeQuadArc(p0, ctrl, p1, 14, 'boost'));
            }
        }
    } else if (archetype === 'gravity_slingshot') {
        const isRepel = rng() < 0.52;
        const startY = isRepel ? 215 + rng() * 45 : 405 + rng() * 45;
        const goalX = 1005 + rng() * 55;
        const goalY = isRepel ? 405 + rng() * 65 : 305 + rng() * 70;
        ballStart = { x: 215, y: startY };
        platforms.push({ x: 220, y: startY + 60, w: platW, h: 48, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' });
        if (isRepel) {
            planets.push({
                x: 610 + rng() * 70,
                y: 355 + rng() * 45,
                radius: 48,
                gravityRadius: 205 + diff.tier * 6,
                strength: -(11000000 + diff.tier * 550000),
                isGoal: false,
                bodyColor: '#FBCFE8',
                patchColorA: '#F472B6',
                patchColorB: '#FFFFFF',
            });
            crystals.push({ x: 640, y: 165, radius: 32, ampX: diff.tier >= 4 ? 65 : 0, speed: cSpd, phase: 0.6 });
        } else {
            planets.push({
                x: 605 + rng() * 80,
                y: 230 + rng() * 40,
                radius: 46,
                gravityRadius: 235,
                strength: 12200000 + diff.tier * 450000,
                isGoal: false,
                bodyColor: '#A5F3FC',
                patchColorA: '#C4B5FD',
                patchColorB: '#FFFFFF',
            });
            crystals.push({ x: 640, y: 535, radius: 35, ampX: diff.tier >= 4 ? 68 : 0, speed: cSpd, phase: 2.1 });
        }
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 825, y: isRepel ? 210 : 515, radius: 29, ampY: 50, speed: cSpd * 1.1, phase: 1.5 });
        }
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        for (const ctrlY of isRepel ? [485, 535, 575] : [415, 365, 320]) {
            const p0 = { x: 325, y: startY + 72 };
            const p1 = { x: goalX - 180, y: goalY + 25 };
            candidates.push(makeQuadArc(p0, { x: 615, y: ctrlY }, p1, 14, 'boost'));
            candidates.push(makeQuadArc(p0, { x: 615, y: ctrlY }, p1, 14, 'normal'));
        }
    } else if (archetype === 'wormhole_maze') {
        const startY = 225 + rng() * 55;
        const wallX = 635 + rng() * 35;
        const portalAY = 415 + rng() * 75;
        const portalBY = 205 + rng() * 90;
        const goalX = 1030 + rng() * 40;
        const goalY = 330 + rng() * 85;
        ballStart = { x: 195, y: startY };
        platforms.push({ x: 195, y: startY + 58, w: Math.min(198, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        for (let k = 0; k < 5; k++) {
            crystals.push({ x: wallX, y: 175 + k * 90, radius: 36 });
        }
        if (diff.extraHazards >= 2) {
            // Patrol guard crystal in front of Portal A or after Portal B!
            crystals.push({ x: wallX - 245, y: 530, radius: 28, ampY: 42, speed: cSpd, phase: rng() * 6 });
        }
        if (diff.extraHazards >= 3) {
            crystals.push({ x: wallX + 275, y: 520, radius: 28, ampY: 50, speed: cSpd * 1.15, phase: 2.3 });
        }
        const exitAng = Math.atan2(goalY - portalBY, goalX - (wallX + 160)) * 0.65;
        portals.push({
            id: `ep_${displayId}`,
            a: { x: wallX - 165, y: portalAY },
            b: { x: wallX + 160, y: portalBY },
            radius: Math.max(27, 35 - diff.tier * 1.4),
            color: rng() < 0.5 ? '#A855F7' : '#14B8A6',
            exitAngleB: exitAng,
        });
        for (const dip of [10, 45, 80]) {
            const p0 = { x: 298, y: startY + 68 };
            const p1 = { x: wallX - 180, y: portalAY + 10 };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip }, p1, 12, 'normal'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip - 20 }, p1, 12, 'boost'));
        }
    } else if (archetype === 'cloud_bounce_combo') {
        // Bouncy pink cloud + crystal wall + Cosmic Wind glide combo!
        const startY = 215 + rng() * 42;
        const cloudX = 565 + rng() * 36;
        const cloudY = 534 + rng() * 18;
        const wallX = cloudX + 195 + rng() * 20;
        const goalX = 1015 + rng() * 40;
        const goalY = 205 + rng() * 75;
        ballStart = { x: 195, y: startY };
        platforms.push({ x: 195, y: startY + 58, w: Math.min(198, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        platforms.push({
            x: cloudX,
            y: cloudY,
            w: Math.max(162, 204 - diff.tier * 6),
            h: 44,
            angle: -0.04,
            color: '#F9A8D4',
            sideColor: '#EC4899',
            bouncy: true,
        });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: wallX, y: 492, radius: 34 });
        crystals.push({ x: wallX, y: 414, radius: 32 });
        crystals.push({ x: 420, y: 558, radius: 30 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: wallX + 16, y: 112, radius: 25, ampX: 48, speed: cSpd, phase: rng() * 6 });
        }
        winds.push({
            x: cloudX + 85,
            y: 135,
            w: 225,
            h: 185,
            fx: 145,
            fy: 135,
            color: '#38BDF8',
        });
        const p0 = { x: 282, y: startY + 66 };
        for (const endDx of [-88, -56, -24]) {
            const p1 = { x: cloudX + endDx, y: cloudY - 56 };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 34 }, p1, 12, 'normal'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 68 }, p1, 12, 'normal'));
        }
    } else if (archetype === 'dual_planet_weave') {
        // S-Curve Orbital Weave through BOTH an Attract Planet & a Repel Planet!
        const attractFirst = rng() < 0.55;
        const startY = attractFirst ? 370 + rng() * 48 : 225 + rng() * 45;
        const goalX = 1025 + rng() * 40;
        const goalY = attractFirst ? 245 + rng() * 75 : 375 + rng() * 75;
        ballStart = { x: 205, y: startY };
        platforms.push({ x: 205, y: startY + 58, w: Math.min(205, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        if (attractFirst) {
            // Attract Planet upper-left-mid pulls upward, Repel Planet lower-right-mid pushes up into Goal!
            planets.push({
                x: 525 + rng() * 45,
                y: 215 + rng() * 35,
                radius: 42,
                gravityRadius: 205,
                strength: 11200000 + diff.tier * 350000,
                isGoal: false,
                bodyColor: '#A5F3FC',
                patchColorA: '#C4B5FD',
                patchColorB: '#FFFFFF',
            });
            planets.push({
                x: 765 + rng() * 45,
                y: 475 + rng() * 35,
                radius: 44,
                gravityRadius: 198,
                strength: -(10600000 + diff.tier * 380000),
                isGoal: false,
                bodyColor: '#FBCFE8',
                patchColorA: '#F472B6',
                patchColorB: '#FFFFFF',
            });
            crystals.push({ x: 525, y: 550, radius: 33 });
            if (diff.extraHazards >= 2) {
                crystals.push({ x: 765, y: 145, radius: 28, ampX: 52, speed: cSpd, phase: 1.2 });
            }
        } else {
            // Repel Planet lower-mid pushes up-right, Attract Planet upper-right slings Buddy down into Goal!
            planets.push({
                x: 520 + rng() * 45,
                y: 445 + rng() * 35,
                radius: 44,
                gravityRadius: 195,
                strength: -(10500000 + diff.tier * 360000),
                isGoal: false,
                bodyColor: '#FBCFE8',
                patchColorA: '#F472B6',
                patchColorB: '#FFFFFF',
            });
            planets.push({
                x: 775 + rng() * 45,
                y: 210 + rng() * 35,
                radius: 42,
                gravityRadius: 208,
                strength: 11400000 + diff.tier * 350000,
                isGoal: false,
                bodyColor: '#A5F3FC',
                patchColorA: '#C4B5FD',
                patchColorB: '#FFFFFF',
            });
            crystals.push({ x: 530, y: 155, radius: 32 });
            if (diff.extraHazards >= 2) {
                crystals.push({ x: 780, y: 545, radius: 28, ampX: 54, speed: cSpd, phase: 2.4 });
            }
        }
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        for (const ctrlY of attractFirst ? [415, 365, 325] : [305, 345, 260]) {
            const p0 = { x: 308, y: startY + 66 };
            const p1 = { x: goalX - 210, y: attractFirst ? goalY + 55 : goalY - 35 };
            candidates.push(makeQuadArc(p0, { x: 560, y: ctrlY }, p1, 14, 'boost'));
            candidates.push(makeQuadArc(p0, { x: 590, y: ctrlY + 18 }, p1, 14, 'normal'));
        }
    } else if (archetype === 'dual_wormhole_relay') {
        // Dual Wormhole Portal Relay across twin amethyst crystal barriers!
        const startY = 210 + rng() * 45;
        const wall1X = 515 + rng() * 25;
        const wall2X = 815 + rng() * 25;
        const p1AY = 425 + rng() * 55;
        const p1BY = 205 + rng() * 45;
        const p2AY = 420 + rng() * 55;
        const p2BY = 215 + rng() * 55;
        const goalX = 1060 + rng() * 35;
        const goalY = 340 + rng() * 75;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 56, w: Math.min(188, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        for (let k = 0; k < 4; k++) {
            crystals.push({ x: wall1X, y: 185 + k * 105, radius: 33 });
            crystals.push({ x: wall2X, y: 185 + k * 105, radius: 33 });
        }
        if (diff.extraHazards >= 2) {
            crystals.push({ x: (wall1X + wall2X) * 0.5, y: 545, radius: 27, ampX: 46, speed: cSpd, phase: rng() * 6 });
        }
        const p1B = { x: wall1X + 95, y: p1BY };
        const p2A = { x: wall2X - 95, y: p2AY };
        const exitAng1 = Math.atan2(p2A.y - p1B.y, p2A.x - p1B.x);
        const p2B = { x: wall2X + 95, y: p2BY };
        const exitAng2 = Math.atan2(goalY - p2B.y, goalX - p2B.x) * 0.7;
        portals.push(
            {
                id: `ep1_${displayId}`,
                a: { x: wall1X - 108, y: p1AY },
                b: p1B,
                radius: Math.max(27, 34 - diff.tier * 1.1),
                color: '#A855F7',
                exitAngleB: exitAng1,
            },
            {
                id: `ep2_${displayId}`,
                a: p2A,
                b: p2B,
                radius: Math.max(27, 34 - diff.tier * 1.1),
                color: '#14B8A6',
                exitAngleB: exitAng2,
            }
        );
        for (const dip of [8, 38, 70]) {
            const p0 = { x: 275, y: startY + 66 };
            const p1 = { x: wall1X - 118, y: p1AY + 8 };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip }, p1, 12, 'normal'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip - 18 }, p1, 12, 'boost'));
        }
    } else if (archetype === 'twin_gate_fortress') {
        // Grand Fortress: Repel Planet + Diamond Switch Gate + Cosmic Wind Corridor + Patrolling Crystals!
        const startY = 225 + rng() * 45;
        const swX = 585 + rng() * 55;
        const swY = 475 + rng() * 35;
        const gateX = 845 + rng() * 30;
        const goalX = 1045 + rng() * 35;
        const goalY = 265 + rng() * 80;
        ballStart = { x: 190, y: startY };
        platforms.push({ x: 190, y: startY + 58, w: Math.min(194, platW), h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({
            x: 590 + rng() * 45,
            y: 255 + rng() * 35,
            radius: 44,
            gravityRadius: 195,
            strength: -(10800000 + diff.tier * 350000),
            isGoal: false,
            bodyColor: '#FBCFE8',
            patchColorA: '#F472B6',
            patchColorB: '#FFFFFF',
        });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: 435, y: 165, radius: 30, ampY: 42, speed: cSpd, phase: 0.9 });
        crystals.push({ x: 750, y: 170, radius: 29, ampX: 42, speed: cSpd * 1.1, phase: 2.2 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 745, y: 550, radius: 28, ampY: 36, speed: cSpd * 1.15, phase: 4.1 });
        }
        gates.push({
            id: `efg_${displayId}`,
            switchPos: { x: swX, y: swY },
            switchRadius: Math.max(22, 29 - diff.tier * 1.1),
            gateA: { x: gateX, y: 140 },
            gateB: { x: gateX, y: 530 },
            color: '#F59E0B',
        });
        winds.push({
            x: swX + 68,
            y: 235,
            w: 175,
            h: 265,
            fx: 285,
            fy: -395,
            color: '#38BDF8',
        });
        for (const endY of [swY + 14, swY - 22, swY - 58]) {
            const p0 = { x: 288, y: startY + 72 };
            const p1 = { x: swX + 112, y: endY };
            candidates.push(makeQuadArc(p0, { x: swX - 28, y: swY + 24 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: swX - 28, y: swY + 34 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: swX - 28, y: swY + 24 }, p1, 14, 'boost'));
        }
    } else if (archetype === 'pinball_cascade') {
        // 'pinball_cascade': Guide into Neon Pinball Bumper cluster -> elastic arcade ricochet into Goal!
        const startY = 230 + rng() * 55;
        const bmp1X = 510 + rng() * 55;
        const bmp1Y = 445 + rng() * 35;
        const bmp2X = bmp1X + 215 + rng() * 45;
        const bmp2Y = 385 + rng() * 55;
        const goalX = 1020 + rng() * 50;
        const goalY = 235 + rng() * 75;
        ballStart = { x: 195, y: startY };
        platforms.push({ x: 195, y: startY + 58, w: Math.min(198, platW), h: 46, angle: 0.15, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        bumpers.push({ x: bmp1X, y: bmp1Y, radius: 34, power: 630, color: '#FB7185' });
        bumpers.push({ x: bmp2X, y: bmp2Y, radius: 33, power: 640, color: '#F59E0B' });
        if (diff.tier >= 3) {
            bumpers.push({ x: bmp1X + 115, y: 205, radius: 29, power: 580, color: '#38BDF8' });
        }
        crystals.push({ x: bmp1X + 115, y: 560, radius: 34 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: bmp2X + 15, y: 555, radius: 30, ampX: 46, speed: cSpd, phase: rng() * 4 });
        }
        for (const dy of [-20, 5, 28]) {
            const p0 = { x: 285, y: startY + 68 };
            const p1 = { x: bmp1X - 42, y: bmp1Y - 22 + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 22 }, p1, 12, 'normal'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 15 }, p1, 12, 'boost'));
        }
        for (const ctrlY of [320, 360, 405]) {
            candidates.push(makeQuadArc({ x: 285, y: startY + 68 }, { x: 640, y: ctrlY }, { x: goalX - 140, y: goalY + 25 }, 14, 'boost'));
        }
    } else if (archetype === 'antigrav_inversion') {
        // 'antigrav_inversion': Drop through Cyan Gravity Flip Prism -> catch Buddy upside-down along ceiling!
        const startY = 370 + rng() * 45;
        const flipX = 338 + rng() * 20;
        const flipY = startY + 115;
        const goalX = 1015 + rng() * 50;
        const goalY = 195 + rng() * 45;
        ballStart = { x: 195, y: startY };
        platforms.push({ x: 195, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        gravFlips.push({ x: flipX, y: flipY, radius: 40, targetSign: -1, color: '#06B6D4' });
        crystals.push({ x: 650, y: 495, radius: 36 });
        crystals.push({ x: 650, y: 405, radius: 34 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 830, y: 455, radius: 30, ampY: 42, speed: cSpd, phase: rng() * 5 });
        }
        for (const ceilY of [145, 165, 190]) {
            candidates.push(makeQuadArc({ x: flipX - 10, y: ceilY }, { x: 660, y: ceilY - 8 }, { x: goalX - 110, y: goalY - 10 }, 14, 'normal'));
            candidates.push(makeQuadArc({ x: flipX - 10, y: ceilY }, { x: 660, y: ceilY - 10 }, { x: goalX - 110, y: goalY - 12 }, 14, 'magnet'));
            candidates.push(makeQuadArc({ x: flipX - 10, y: ceilY }, { x: 660, y: ceilY }, { x: goalX - 110, y: goalY - 8 }, 14, 'boost'));
        }
    } else if (archetype === 'comet_shatter_run') {
        // 'comet_shatter_run': Fly through Rainbow Boost Ring to ignite Overdrive & SHATTER Fragile Crystal Wall!
        const startY = 350 + rng() * 50;
        const ringX = 505 + rng() * 55;
        const ringY = startY + 35;
        const wallX = 735 + rng() * 45;
        const goalX = 1045 + rng() * 40;
        const goalY = 265 + rng() * 65;
        const ringAng = Math.atan2(goalY - ringY, goalX - ringX) - 0.12;
        ballStart = { x: 190, y: startY };
        platforms.push({ x: 190, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        boostRings.push({ x: ringX, y: ringY, radius: 38, angle: Number(ringAng.toFixed(3)), boostSpeed: 800, color: '#EC4899' });
        crystals.push({ x: wallX, y: goalY - 65, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: goalY + 20, radius: 37, breakable: true });
        crystals.push({ x: wallX, y: goalY + 105, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: 545, radius: 34 });
        for (const dy of [-18, 8, 32]) {
            const p0 = { x: 278, y: startY + 68 };
            const p1 = { x: ringX - 24, y: ringY + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 }, p1, 12, 'boost'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 12 }, p1, 12, 'normal'));
        }
    } else if (archetype === 'prism_twin_split') {
        // 'prism_twin_split': Fly through Rainbow Prism Splitter -> Twin/Triple Buddies sweep bumpers & Goal!
        const startY = 275 + rng() * 55;
        const splitX = 485 + rng() * 55;
        const splitY = startY + 45;
        const goalX = 1030 + rng() * 45;
        const goalY = 275 + rng() * 75;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        splitters.push({ x: splitX, y: splitY, radius: 42, extraClones: diff.tier >= 3 ? 2 : 1, spreadAngle: 0.28, color: '#C084FC' });
        bumpers.push({ x: splitX + 225, y: 455, radius: 38, power: 590, color: '#FB7185' });
        crystals.push({ x: 645, y: 575, radius: 33 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 830, y: 550, radius: 30, ampX: 48, speed: cSpd, phase: rng() * 5 });
        }
        for (const dy of [-18, 6, 26]) {
            const p0 = { x: 270, y: startY + 68 };
            const p1 = { x: splitX - 18, y: splitY + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 18 }, p1, 12, 'boost'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 15 }, p1, 12, 'normal'));
        }
    } else if (archetype === 'domino_starbomb_vault') {
        // 'domino_starbomb_vault': Hit StarBomb #1 -> Domino Fuse detonates StarBomb #2 shattering Crystal Fortress!
        const startY = 325 + rng() * 55;
        const bomb1X = 505 + rng() * 45;
        const bomb1Y = startY + 35;
        const wallX = bomb1X + 185;
        const goalX = 1045 + rng() * 40;
        const goalY = 275 + rng() * 65;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        bombs.push({ x: bomb1X, y: bomb1Y, radius: 34, blastRadius: 195, boostPower: 650, color: '#F43F5E' });
        bombs.push({ x: bomb1X + 145, y: goalY + 25, radius: 32, blastRadius: 190, boostPower: 640, color: '#F97316' });
        crystals.push({ x: wallX, y: goalY - 65, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: goalY + 20, radius: 36, breakable: true });
        crystals.push({ x: wallX, y: goalY + 105, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: 550, radius: 34 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: bomb1X - 45, y: 165, radius: 29, ampX: 50, speed: cSpd, phase: rng() * 5 });
        }
        for (const dy of [-18, 6, 26]) {
            const p0 = { x: 270, y: startY + 68 };
            const p1 = { x: bomb1X - 18, y: bomb1Y + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 }, p1, 12, 'boost'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 14 }, p1, 12, 'normal'));
        }
    } else if (archetype === 'mega_carnival_combo') {
        // 'mega_carnival_combo': Boost Ring -> Triple Splitter -> StarBomb -> Shatter Fortress -> Sunny Goal!
        const startY = 320 + rng() * 45;
        const ringX = 485 + rng() * 35;
        const ringY = startY + 38;
        const splitX = ringX + 120;
        const bombX = splitX + 145;
        const goalX = 1055 + rng() * 35;
        const goalY = 275 + rng() * 55;
        const ringAng = Math.atan2(goalY - ringY, goalX - ringX) - 0.1;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(194, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        boostRings.push({ x: ringX, y: ringY, radius: 42, angle: Number(ringAng.toFixed(3)), boostSpeed: 800, color: '#14B8A6' });
        splitters.push({ x: splitX, y: ringY - 22, radius: 42, extraClones: 2, spreadAngle: 0.24, color: '#C084FC' });
        bombs.push({ x: bombX, y: goalY + 10, radius: 34, blastRadius: 195, boostPower: 660, color: '#F43F5E' });
        crystals.push({ x: bombX + 45, y: goalY - 70, radius: 34, breakable: true });
        crystals.push({ x: bombX + 45, y: goalY + 15, radius: 36, breakable: true });
        crystals.push({ x: bombX + 45, y: goalY + 100, radius: 34, breakable: true });
        crystals.push({ x: 560, y: 560, radius: 33 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 855, y: 545, radius: 30, ampY: 46, speed: cSpd, phase: rng() * 5 });
        }
        for (const dy of [-18, 6, 26]) {
            const p0 = { x: 270, y: startY + 68 };
            const p1 = { x: ringX - 18, y: ringY + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 }, p1, 12, 'normal'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 }, p1, 12, 'boost'));
        }
    } else {
        // 'switch_wind_combo': Hit Diamond Switch Orb -> unlock Prismatic Laser Gate -> ride Cosmic Wind Updraft to Goal!
        const startY = 235 + rng() * 45;
        const swX = 560 + rng() * 85;
        const swY = 455 + rng() * 45;
        const gateX = 835 + rng() * 35;
        const goalX = 1030 + rng() * 40;
        const goalY = 250 + rng() * 85;
        ballStart = { x: 195, y: startY };
        platforms.push({ x: 195, y: startY + 58, w: Math.min(198, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: swX + 10, y: 195, radius: 33, ampX: diff.tier >= 4 ? 55 : 0, speed: cSpd, phase: 0.8 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: swX - 115, y: 550, radius: 29, ampY: 36, speed: cSpd * 1.1, phase: 2.5 });
        }
        gates.push({
            id: `eg_${displayId}`,
            switchPos: { x: swX, y: swY },
            switchRadius: Math.max(22, 30 - diff.tier * 1.3),
            gateA: { x: gateX, y: 145 },
            gateB: { x: gateX, y: 505 },
            color: '#F59E0B',
        });
        winds.push({
            x: swX + 65,
            y: 235,
            w: 175,
            h: 255,
            fx: 280,
            fy: -390,
            color: '#38BDF8',
        });
        for (const endY of [swY + 18, swY - 25, swY - 60]) {
            const p0 = { x: 298, y: startY + 72 };
            const p1 = { x: swX + 115, y: endY };
            candidates.push(makeQuadArc(p0, { x: swX - 25, y: swY + 26 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: swX - 25, y: swY + 38 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: swX - 25, y: swY + 26 }, p1, 14, 'boost'));
        }
    }

    const spec: OrbitLevelSpec = {
        id: displayId,
        name: `无限星途 #${displayId} · ${ARCHETYPE_CN[archetype]}`,
        hint: `${diff.label} (T${diff.tier}) · ${ARCHETYPE_CN[archetype]}`,
        ballStart,
        inkBudget: 1200,
        platforms,
        planets,
        crystals,
        portals: portals.length > 0 ? portals : undefined,
        winds: winds.length > 0 ? winds : undefined,
        gates: gates.length > 0 ? gates : undefined,
        bumpers: bumpers.length > 0 ? bumpers : undefined,
        boostRings: boostRings.length > 0 ? boostRings : undefined,
        gravFlips: gravFlips.length > 0 ? gravFlips : undefined,
        cannons: cannons.length > 0 ? cannons : undefined,
        splitters: splitters.length > 0 ? splitters : undefined,
        bombs: bombs.length > 0 ? bombs : undefined,
        stars: [
            { x: 460, y: 360 },
            { x: 640, y: 360 },
            { x: 840, y: 360 },
        ],
    };
    return { spec, candidates };
}

const ENDLESS_ONBOARD_ARCHETYPES: readonly OrbitArchetype[] = [
    'bridge_gap',
    'trampoline_vault',
    'boost_climb',
    'pinball_cascade',
    'cloud_bounce_combo',
    'gravity_slingshot',
    'comet_shatter_run',
    'wormhole_maze',
    'dual_planet_weave',
];

const ENDLESS_ONBOARD_HINTS: readonly string[] = [
    '画一条彩虹星桥越过断崖，顺着虚线辅助轨迹滚向暖黄星球！',
    '切换粉色弹力垫 [2]，在紫晶石墙前造一个高抛蹦床！',
    '切换薄荷加速道 [3]，迎着斜坡高速冲刺摘星！',
    '视野收束（短程辅助）：借霓虹撞针连环弹射，提前观察落点！',
    '最终热身（短程辅助）：落上粉云借风起飞，第 6 关起将关闭辅助线并开启禁画雷云！',
    '🔥 第 6 关·硬核起步！辅助线关闭、禁画雷云与紧致紫晶判定开启——不能随手蒙混过关！',
    '穿过彩虹加速环点亮彗星超载，撞碎禁画区里的橙金裂纹晶墙！',
    '把小云团精准导进星门虫洞，绕开禁画雷云飞抵暖黄终点！',
    '利用双星引力拐出省墨弧线，注意顶部限笔数与墨量预算！',
    '🔥 第 10 关·宗师初试！禁救场与多层巡逻齐上阵，先看清机关再落笔！',
];

function mirrorOrbitLevelAndStroke(
    spec: OrbitLevelSpec,
    stroke: InkStroke
): { spec: OrbitLevelSpec; stroke: InkStroke } {
    const mx = (x: number) => Number((1280 - x).toFixed(2));
    const mAng = (a: number) => Number((Math.PI - a).toFixed(3));
    const mirroredSpec: OrbitLevelSpec = {
        ...spec,
        ballStart: { x: mx(spec.ballStart.x), y: spec.ballStart.y },
        launchVx: -32,
        platforms: spec.platforms.map((p) => ({
            ...p,
            x: mx(p.x),
            angle: Number((-p.angle).toFixed(3)),
        })),
        planets: spec.planets.map((p) => ({ ...p, x: mx(p.x) })),
        crystals: spec.crystals.map((c) => ({
            ...c,
            x: mx(c.x),
            ...(c.ampX ? { ampX: -c.ampX } : {}),
        })),
        portals: spec.portals
            ? spec.portals.map((pt) => ({
                  ...pt,
                  a: { x: mx(pt.a.x), y: pt.a.y },
                  b: { x: mx(pt.b.x), y: pt.b.y },
                  ...(pt.exitAngleA !== undefined ? { exitAngleA: mAng(pt.exitAngleA) } : {}),
                  ...(pt.exitAngleB !== undefined ? { exitAngleB: mAng(pt.exitAngleB) } : {}),
              }))
            : undefined,
        winds: spec.winds
            ? spec.winds.map((w) => ({
                  ...w,
                  x: Number((1280 - (w.x + w.w)).toFixed(2)),
                  fx: -w.fx,
              }))
            : undefined,
        gates: spec.gates
            ? spec.gates.map((g) => ({
                  ...g,
                  switchPos: { x: mx(g.switchPos.x), y: g.switchPos.y },
                  gateA: { x: mx(g.gateA.x), y: g.gateA.y },
                  gateB: { x: mx(g.gateB.x), y: g.gateB.y },
              }))
            : undefined,
        bumpers: spec.bumpers
            ? spec.bumpers.map((bm) => ({
                  ...bm,
                  x: mx(bm.x),
              }))
            : undefined,
        boostRings: spec.boostRings
            ? spec.boostRings.map((rg) => ({
                  ...rg,
                  x: mx(rg.x),
                  angle: mAng(rg.angle),
              }))
            : undefined,
        gravFlips: spec.gravFlips
            ? spec.gravFlips.map((gf) => ({
                  ...gf,
                  x: mx(gf.x),
              }))
            : undefined,
        cannons: spec.cannons
            ? spec.cannons.map((cn) => ({
                  ...cn,
                  x: mx(cn.x),
                  minAngle: mAng(cn.maxAngle),
                  maxAngle: mAng(cn.minAngle),
                  ...(cn.fixedAngle !== undefined ? { fixedAngle: mAng(cn.fixedAngle) } : {}),
              }))
            : undefined,
        splitters: spec.splitters
            ? spec.splitters.map((ps) => ({
                  ...ps,
                  x: mx(ps.x),
              }))
            : undefined,
        bombs: spec.bombs
            ? spec.bombs.map((bm) => ({
                  ...bm,
                  x: mx(bm.x),
              }))
            : undefined,
        stars: spec.stars.map((s) => ({ x: mx(s.x), y: s.y })),
    };
    const mirroredStroke: InkStroke = {
        ...stroke,
        points: stroke.points.map((p) => ({ x: mx(p.x), y: p.y })),
    };
    return { spec: mirroredSpec, stroke: mirroredStroke };
}

/**
 * Real-Time Solver-Verified Procedural Level Generator with 5-Tier Sawtooth Difficulty Curve:
 * 1) Computes exact OrbitDifficultyProfile (goal size, patrols, hazards, tight PAR ink budget)
 * 2) Verifies EMPTY run fails (no freebie auto-win levels!)
 * 3) Searches candidate bot solutions via deterministic 60Hz forward physics simulation
 * 4) Places 3 collectible Stars along arc-length of verified path & calibrates exact tier-scaled inkBudget!
 */
function findProceduralNoDrawZone(spec: OrbitLevelSpec, solution: InkStroke): NoDrawZone | null {
    const goal = spec.planets.find((p) => p.isGoal);
    if (!goal) return null;
    const dir = Math.sign(goal.x - spec.ballStart.x) || 1;
    const xs = dir > 0 ? [600, 685, 515, 745] : [680, 595, 765, 535];
    const boxes: NoDrawZone[] = [];
    for (const cx of xs) {
        boxes.push({ x: cx - 105, y: 155, w: 210, h: 385 });
        boxes.push({ x: cx - 95, y: 155, w: 190, h: 245 });
        boxes.push({ x: cx - 95, y: 315, w: 190, h: 255 });
    }
    const probe = new RainbowOrbitModel({ persistProgress: false });
    for (const box of boxes) {
        if (
            spec.ballStart.x >= box.x - 55 &&
            spec.ballStart.x <= box.x + box.w + 55 &&
            spec.ballStart.y >= box.y - 55 &&
            spec.ballStart.y <= box.y + box.h + 55
        ) {
            continue;
        }
        if (
            goal.x >= box.x - 28 &&
            goal.x <= box.x + box.w + 28 &&
            goal.y >= box.y - 28 &&
            goal.y <= box.y + box.h + 28
        ) {
            continue;
        }
        probe.loadCustomSpec({ ...spec, noDrawZones: [box] }, null, 'daily', 1, 'ndz_probe');
        if (probe.doesPolylineTouchNoDrawZone(solution.points, 14) < 0) {
            return box;
        }
    }
    return null;
}

export function generateSolvedOrbitLevel(
    baseSeed: number,
    displayId: number,
    archetypeOverride?: OrbitArchetype,
    difficultyStageOverride?: number
): GeneratedOrbitLevel {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const diff = computeOrbitDifficulty(difficultyStageOverride ?? displayId);

    const parInkRatio = Number(
        Math.min(ORBIT_PAR_INK_RATIO, Math.max(0.22, 1 - diff.inkUsageRatio - 0.05)).toFixed(3)
    );
    const dailyMix = Math.imul((baseSeed >>> 0) ^ ((baseSeed >>> 0) >>> 16), 2654435761) >>> 0;
    const isMainEndless = difficultyStageOverride === undefined && displayId !== 99;
    const onboardArch =
        !archetypeOverride && isMainEndless && displayId >= 1 && displayId <= ENDLESS_ONBOARD_ARCHETYPES.length
            ? ENDLESS_ONBOARD_ARCHETYPES[displayId - 1]
            : undefined;
    const wantMirror =
        !archetypeOverride &&
        ((isMainEndless && displayId >= 10 && ((dailyMix >>> 4) % 3) === 0) ||
            (displayId === 99 && ((dailyMix >>> 5) % 3) === 0));

    for (let attempt = 0; attempt < 22; attempt++) {
        const seed = (baseSeed + attempt * 7919) >>> 0;
        const rng = createSeededRng(seed);
        const pool = diff.allowedArchetypes;
        const startArchIdx = displayId === 99 ? dailyMix % pool.length : (displayId - 1) % pool.length;
        const archetype =
            archetypeOverride ??
            (attempt < 8 && onboardArch ? onboardArch : pool[(startArchIdx + attempt) % pool.length]);
        const { spec, candidates } = buildArchetypeLayout(archetype, rng, displayId, diff);

        // Hard Gate #1: Anti-Freebie check — level MUST NOT auto-win with 0 strokes!
        const emptyVerdict = simulateCandidate(spec, [], 340);
        if (emptyVerdict.won) continue;

        // Hard Gate #2: Forward Physics Solver Search — find highest fun-score guaranteed solution!
        let bestStroke: InkStroke | null = null;
        let bestVerdict: SimVerdict | null = null;
        let bestScore = -1;

        for (const cand of candidates) {
            const v = simulateCandidate(spec, [cand], 340);
            if (!v.won) continue;
            const sec = v.steps * ORBIT_FIXED_DT;
            const timeScore = sec >= 1.3 && sec <= 4.8 ? 40 : 18;
            const mechScore =
                (v.warps > 0 ? 35 : 0) +
                (v.switches > 0 ? 35 : 0) +
                (v.winds > 0 ? 22 : 0) +
                (v.bounces > 0 ? 18 : 0) +
                (cand.kind === 'normal' ? 16 : cand.kind === 'bounce' ? 18 : 0);
            const inkScore = Math.max(0, 30 - cand.cost * 0.03);
            const score = timeScore + mechScore + inkScore;
            if (score > bestScore) {
                bestScore = score;
                bestStroke = cand;
                bestVerdict = v;
            }
        }

        if (bestStroke && bestVerdict) {
            const safeStars = sampleSafeStars(bestVerdict.trajectory, spec);
            // Calibrate inkBudget tightly from Stage 6+ (T1-T2 welcoming -> T3-T5 surgical!)
            const effStage = difficultyStageOverride ?? displayId;
            const minHumanMargin = Math.ceil(bestStroke.cost * (effStage >= 6 ? 1.24 : 1.38));
            const budgetFloor = effStage >= 6 ? 240 : 480;
            const calibratedBudget = Math.max(
                Math.max(budgetFloor, minHumanMargin),
                Math.min(1320, Math.round(bestStroke.cost / diff.inkUsageRatio))
            );
            const customHint =
                isMainEndless && displayId >= 1 && displayId <= ENDLESS_ONBOARD_HINTS.length
                    ? ENDLESS_ONBOARD_HINTS[displayId - 1]
                    : spec.hint;
            let finalSpec: OrbitLevelSpec = {
                ...spec,
                hint: customHint,
                inkBudget: calibratedBudget,
                parInkRatio,
                stars: safeStars,
            };
            let finalStroke: InkStroke = bestStroke;
            if (wantMirror) {
                const mirrored = mirrorOrbitLevelAndStroke(finalSpec, finalStroke);
                const mEmpty = simulateCandidate(mirrored.spec, [], 340);
                const mSol = simulateCandidate(mirrored.spec, [mirrored.stroke], 340);
                if (!mEmpty.won && mSol.won) {
                    finalSpec = mirrored.spec;
                    finalStroke = mirrored.stroke;
                }
            }
            // Stage 6+ & Daily: inject verified procedural No-Draw Storm Zone, stroke limits & pure hand-drawn locks!
            if (effStage >= 6 || displayId === 99) {
                const ndz = findProceduralNoDrawZone(finalSpec, finalStroke);
                if (ndz) {
                    finalSpec = { ...finalSpec, noDrawZones: [ndz] };
                }
                const maxStrokes = effStage >= 10 && finalStroke.cost < 290 ? 1 : 2;
                const noMidFlightAssist = effStage >= 8 || diff.isMasterTrial || displayId === 99;
                finalSpec = { ...finalSpec, maxStrokes, noMidFlightAssist };
            }
            // Lock Boost/Magnet on ~60% of Stage 6+ pure-physics stages so players must solve with bridges & bounce!
            const canConstrain =
                (effStage >= 6 || displayId === 99) &&
                (finalStroke.kind === 'normal' || finalStroke.kind === 'bounce') &&
                ((dailyMix >>> 2) % 3) !== 0;
            if (canConstrain) {
                const allowedInks: readonly InkKind[] =
                    finalStroke.kind === 'normal' && ((dailyMix >>> 3) % 3) === 0
                        ? ['normal']
                        : ['normal', 'bounce'];
                finalSpec = { ...finalSpec, allowedInks };
            }
            const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
            return {
                spec: finalSpec,
                solution: finalStroke,
                archetype,
                difficulty: diff,
                seed,
                solveMs: Math.max(0.1, Number((t1 - t0).toFixed(2))),
                funScore: Math.round(bestScore),
            };
        }
    }

    // Ultra-safe deterministic fallback (mathematically guaranteed solvable bridge)
    const fallbackRng = createSeededRng(424242);
    const { spec, candidates } = buildArchetypeLayout('bridge_gap', fallbackRng, displayId, diff);
    let sol = candidates[0];
    let v = simulateCandidate(spec, [sol], 340);
    for (const c of candidates) {
        const cv = simulateCandidate(spec, [c], 340);
        if (cv.won) {
            sol = c;
            v = cv;
            break;
        }
    }
    const finalSpec: OrbitLevelSpec = {
        ...spec,
        inkBudget: Math.max(Math.ceil(sol.cost * 1.25), Math.round(sol.cost / diff.inkUsageRatio)),
        parInkRatio,
        stars: sampleSafeStars(v.trajectory.length >= 4 ? v.trajectory : [{ x: 460, y: 360 }, { x: 640, y: 380 }, { x: 820, y: 360 }], spec),
    };
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
        spec: finalSpec,
        solution: sol,
        archetype: 'bridge_gap',
        difficulty: diff,
        seed: 424242,
        solveMs: Math.max(0.1, Number((t1 - t0).toFixed(2))),
        funScore: 50,
    };
}

const _campaignHintCache = new Map<number, InkStroke[]>();

function cloneHintList(entry: InkStroke | readonly InkStroke[] | null | undefined): InkStroke[] | null {
    if (!entry) return null;
    const arr = Array.isArray(entry) ? (entry as readonly InkStroke[]) : [entry as InkStroke];
    if (arr.length === 0) return null;
    return arr.map((st) => ({
        ...st,
        points: st.points.map((p) => ({ x: p.x, y: p.y })),
    }));
}

/**
 * Returns solver-verified blueprint hint stroke(s) for any of the 96 campaign stages!
 * Supports both single-stroke AND multi-stroke (2–3 stroke) cooperative puzzles!
 */
export function getCampaignHintStrokes(levelIndex: number): InkStroke[] {
    const idx = Math.max(0, Math.min(ORBIT_LEVELS.length - 1, levelIndex));
    const cached = _campaignHintCache.get(idx);
    if (cached) {
        return cached.map((st) => ({ ...st, points: st.points.map((p) => ({ x: p.x, y: p.y })) }));
    }

    if (idx >= 84) {
        const copy = cloneHintList(ORBIT_MECHANICS_HINTS[idx - 84]);
        if (copy) {
            _campaignHintCache.set(idx, copy);
            return copy.map((st) => ({ ...st, points: st.points.map((p) => ({ x: p.x, y: p.y })) }));
        }
    }

    if (idx >= 72 && idx < 84) {
        const copy = cloneHintList(ORBIT_CARNIVAL_HINTS[idx - 72]);
        if (copy) {
            _campaignHintCache.set(idx, copy);
            return copy.map((st) => ({ ...st, points: st.points.map((p) => ({ x: p.x, y: p.y })) }));
        }
    }

    if (idx >= 60 && idx < 72) {
        const copy = cloneHintList(ORBIT_PLAYGROUND_HINTS[idx - 60]);
        if (copy) {
            _campaignHintCache.set(idx, copy);
            return copy.map((st) => ({ ...st, points: st.points.map((p) => ({ x: p.x, y: p.y })) }));
        }
    }

    if (idx >= 10 && idx < 60) {
        const copy = cloneHintList(ORBIT_EXTRA_CAMPAIGN_HINTS[idx - 10]);
        if (copy) {
            _campaignHintCache.set(idx, copy);
            return copy.map((st) => ({ ...st, points: st.points.map((p) => ({ x: p.x, y: p.y })) }));
        }
    }

    const spec = ORBIT_LEVELS[idx];
    const cands: InkStroke[] = [];

    if (idx === 0) {
        // L1: Gentle optional star-scoop arc guiding Buddy cleanly into the Sunny Planet
        cands.push(makeQuadArc({ x: 635, y: 396 }, { x: 718, y: 416 }, { x: 790, y: 388 }, 12, 'normal'));
        cands.push(makeQuadArc({ x: 640, y: 410 }, { x: 725, y: 425 }, { x: 795, y: 395 }, 12, 'normal'));
    } else if (idx === 1) {
        // L2: Classic rainbow bridge across chasm
        for (const dip of [30, 55, 80, 105]) {
            cands.push(makeQuadArc({ x: 390, y: 372 }, { x: 615, y: 400 + dip }, { x: 830, y: 432 }, 14, 'normal'));
        }
    } else if (idx === 2) {
        // L3: Surgical Mint Boost uphill launch ramp (Scheme B: punchy strip fits tight 2.45x boost budget!)
        cands.push(makeQuadArc({ x: 365, y: 497 }, { x: 519, y: 447 }, { x: 666, y: 386 }, 12, 'boost'));
        for (const drop of [15, -10, -35]) {
            for (const endY of [295, 325, 355]) {
                cands.push(makeQuadArc({ x: 325, y: 508 }, { x: 605, y: 420 + drop }, { x: 840, y: endY }, 14, 'boost'));
            }
        }
    } else if (idx === 3) {
        // L4: Pink Bounce trampoline pad before crystal wall
        for (const px of [430, 465, 500]) {
            for (const py of [450, 480, 505]) {
                for (const tilt of [14, 26]) {
                    cands.push(
                        buildPolyStroke(
                            [
                                { x: px - 72, y: py - tilt * 0.5 },
                                { x: px, y: py + 4 },
                                { x: px + 72, y: py + tilt * 0.5 },
                            ],
                            'bounce'
                        )
                    );
                }
            }
        }
    } else if (idx === 4) {
        // L5: Gravity Slingshot under attract planet (short surgical boost or pure normal arc)
        cands.push(makeQuadArc({ x: 403, y: 491 }, { x: 550, y: 461 }, { x: 685, y: 429 }, 12, 'boost'));
        for (const ctrlY of [450, 420, 395, 475]) {
            cands.push(makeQuadArc({ x: 365, y: 498 }, { x: 635, y: ctrlY }, { x: 840, y: 385 }, 14, 'normal'));
            cands.push(makeQuadArc({ x: 365, y: 498 }, { x: 635, y: ctrlY }, { x: 840, y: 385 }, 14, 'boost'));
        }
    } else if (idx === 5) {
        // L6: Guide chute onto bouncy pink cloud -> wind updraft -> Goal (dodging top patrol crystal!)
        for (const endX of [445, 470, 495, 515]) {
            for (const ctrlY of [380, 415, 455]) {
                cands.push(makeQuadArc({ x: 278, y: 315 }, { x: (278 + endX) * 0.5, y: ctrlY }, { x: endX, y: 472 }, 12, 'normal'));
                cands.push(makeQuadArc({ x: 278, y: 315 }, { x: (278 + endX) * 0.5, y: ctrlY }, { x: endX, y: 472 }, 12, 'bounce'));
            }
        }
    } else if (idx === 6) {
        // L7: Sweep under repel planet to trigger Diamond Switch Orb and shoot through unlocked gate!
        for (const ctrlY of [515, 535, 555, 575]) {
            for (const endY of [495, 512, 530]) {
                cands.push(makeQuadArc({ x: 395, y: 378 }, { x: 610, y: ctrlY }, { x: 785, y: endY }, 14, 'boost'));
                cands.push(makeQuadArc({ x: 355, y: 345 }, { x: 585, y: ctrlY }, { x: 805, y: endY }, 16, 'boost'));
            }
        }
    } else if (idx === 7) {
        // L8: Guide into Wormhole Portal A to bypass sealed crystal wall!
        for (const dip of [5, 35, 65]) {
            cands.push(makeQuadArc({ x: 300, y: 325 }, { x: 382, y: 385 + dip }, { x: 462, y: 446 }, 12, 'normal'));
            cands.push(makeQuadArc({ x: 300, y: 325 }, { x: 382, y: 375 + dip }, { x: 462, y: 442 }, 12, 'bounce'));
        }
    } else if (idx === 8) {
        // L9: Patrol timing run through faster counter-phase crystals!
        for (const ctrlY of [375, 405, 435, 465, 495]) {
            for (const endY of [395, 425, 455]) {
                cands.push(makeQuadArc({ x: 300, y: 342 }, { x: 590, y: ctrlY }, { x: 880, y: endY }, 16, 'normal'));
                cands.push(makeQuadArc({ x: 300, y: 342 }, { x: 560, y: ctrlY }, { x: 860, y: endY }, 16, 'bounce'));
            }
        }
    } else {
        // L10: Finale — ride wind into Wormhole Portal A -> Portal B -> Goal!
        for (const ctrlY of [535, 555, 515]) {
            cands.push(makeQuadArc({ x: 290, y: 525 }, { x: 405, y: ctrlY }, { x: 515, y: 530 }, 12, 'normal'));
            cands.push(makeQuadArc({ x: 290, y: 525 }, { x: 405, y: ctrlY }, { x: 515, y: 530 }, 12, 'bounce'));
        }
    }

    let best: InkStroke | null = null;
    let bestScore = -1;
    for (const cand of cands) {
        if (spec.allowedInks && !spec.allowedInks.includes(cand.kind)) continue;
        if (cand.cost > spec.inkBudget) continue;
        const probe = new RainbowOrbitModel({ persistProgress: false });
        probe.loadLevel(idx);
        if (probe.doesPolylineTouchNoDrawZone(cand.points, 3) >= 0) continue;
        const v = simulateCandidate(spec, [cand], 400);
        if (!v.won) continue;
        const pureBonus = cand.kind === 'normal' || cand.kind === 'bounce' ? 12 : 0;
        const score = v.stars * 40 + pureBonus - cand.cost * 0.02 + (v.steps < 280 ? 10 : 0);
        if (score > bestScore) {
            bestScore = score;
            best = cand;
        }
    }
    if (best) {
        _campaignHintCache.set(idx, [best]);
        return [{ ...best, points: best.points.map((p) => ({ x: p.x, y: p.y })) }];
    }
    // Safe fallback to first candidate if none found (should never hit once verified!)
    const fb = cands[0] ?? null;
    if (fb) {
        _campaignHintCache.set(idx, [fb]);
        return [{ ...fb, points: fb.points.map((p) => ({ x: p.x, y: p.y })) }];
    }
    return [];
}

/** Backwards-compatible single-stroke hint accessor (returns first stroke of `getCampaignHintStrokes`). */
export function getCampaignHintStroke(levelIndex: number): InkStroke | null {
    return getCampaignHintStrokes(levelIndex)[0] ?? null;
}
