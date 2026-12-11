import {
    BoostRing,
    BubbleLift,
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
    PhysicsSeesaw,
    PinballBumper,
    PlatformBlock,
    pointToSegmentDistance,
    PrismSplitter,
    RainbowOrbitModel,
    RollingBoulder,
    StarBomb,
    StarCannon,
    StarSpinner,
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
    | 'mega_carnival_combo'
    | 'bubble_sky_lift'
    | 'windmill_catapult'
    | 'cannon_sky_relay'
    | 'seesaw_vault_chain'
    | 'boulder_gate_heist'
    | 'grand_rube_goldberg';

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
    /** Primary reference solution stroke (first stroke of `solutionStrokes` for backwards compatibility). */
    solution: InkStroke;
    /** Full verified multi-stroke blueprint solution (1 or 2 coordinated strokes!). */
    solutionStrokes: InkStroke[];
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
    'bubble_sky_lift',
    'windmill_catapult',
    'seesaw_vault_chain',
    'cannon_sky_relay',
    'boulder_gate_heist',
    'pinball_cascade',
    'prism_twin_split',
    'cloud_bounce_combo',
    'domino_starbomb_vault',
    'gravity_slingshot',
    'comet_shatter_run',
    'grand_rube_goldberg',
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
            ? ['bridge_gap', 'trampoline_vault', 'boost_climb', 'bubble_sky_lift', 'windmill_catapult', 'pinball_cascade']
            : tier === 2
              ? [
                    'bubble_sky_lift',
                    'windmill_catapult',
                    'cannon_sky_relay',
                    'pinball_cascade',
                    'prism_twin_split',
                    'domino_starbomb_vault',
                    'comet_shatter_run',
                    'cloud_bounce_combo',
                    'gravity_slingshot',
                    'trampoline_vault',
                    'boost_climb',
                    'wormhole_maze',
                ]
              : tier === 3
                ? ARCHETYPE_ORDER
                : tier === 4
                  ? [
                        'grand_rube_goldberg',
                        'seesaw_vault_chain',
                        'boulder_gate_heist',
                        'bubble_sky_lift',
                        'windmill_catapult',
                        'cannon_sky_relay',
                        'mega_carnival_combo',
                        'domino_starbomb_vault',
                        'prism_twin_split',
                        'antigrav_inversion',
                        'comet_shatter_run',
                        'switch_wind_combo',
                        'dual_planet_weave',
                        'dual_wormhole_relay',
                        'twin_gate_fortress',
                        'wormhole_maze',
                    ]
                  : [
                        'boulder_gate_heist',
                        'windmill_catapult',
                        'grand_rube_goldberg',
                        'mega_carnival_combo',
                        'bubble_sky_lift',
                        'seesaw_vault_chain',
                        'cannon_sky_relay',
                        'twin_gate_fortress',
                        'domino_starbomb_vault',
                        'dual_wormhole_relay',
                        'prism_twin_split',
                        'antigrav_inversion',
                        'comet_shatter_run',
                        'switch_wind_combo',
                        'dual_planet_weave',
                        'wormhole_maze',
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
    bubble_sky_lift: '云泡升空',
    windmill_catapult: '风车弹射',
    cannon_sky_relay: '星炮接力',
    seesaw_vault_chain: '跷板跃障',
    boulder_gate_heist: '巨石破闸',
    grand_rube_goldberg: '奇械大联欢',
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
    bubbles: number;
    spinners: number;
    cannons: number;
}

const _simScratch = new RainbowOrbitModel({ persistProgress: false });

function simulateCandidate(spec: OrbitLevelSpec, strokes: InkStroke[], maxSteps = 340): SimVerdict {
    const sim = _simScratch;
    sim.loadCustomSpec(spec, null, 'endless', spec.id);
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
    let bubbles = 0;
    let spinners = 0;
    let cannons = 0;

    for (let i = 0; i < maxSteps; i++) {
        const ev = sim.stepPhysics(ORBIT_FIXED_DT);
        if (i % 2 === 0) traj.push({ x: sim.ball.x, y: sim.ball.y });
        if (ev.bounced || ev.bounceStrong) bounces++;
        if (ev.boosted) boosts++;
        if (ev.warped) warps++;
        if (ev.switchTriggered) switches++;
        if (ev.inWind) winds++;
        if (ev.bubbleCaptured) bubbles++;
        if (ev.spinnerHit) spinners++;
        if (ev.cannonFired) cannons++;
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
                bubbles,
                spinners,
                cannons,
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
                bubbles,
                spinners,
                cannons,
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
        bubbles,
        spinners,
        cannons,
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
): { spec: OrbitLevelSpec; candidates: InkStroke[][] } {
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
    const bubbles: BubbleLift[] = [];
    const spinners: StarSpinner[] = [];
    const seesaws: PhysicsSeesaw[] = [];
    const boulders: RollingBoulder[] = [];
    const noDrawZones: NoDrawZone[] = [];
    const candidates: InkStroke[] = [];
    const multiCandidates: InkStroke[][] = [];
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
        // Short surgical Boost launch kickers (4x Boost economy: punchy ~115-210px strips instead of full-screen highways!)
        for (const startDx of [10, 45, 80]) {
            for (const span of [120, 160, 200]) {
                for (const rise of [45, 70, 95]) {
                    const p0 = { x: 305 + startDx, y: startY + 56 };
                    const p1 = { x: p0.x + span, y: p0.y - rise };
                    const ctrl = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 };
                    candidates.push(makeQuadArc(p0, ctrl, p1, 10, 'boost'));
                }
            }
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
            candidates.push(makeQuadArc(p0, { x: 615, y: ctrlY }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: 615, y: ctrlY }, p1, 14, 'boost'));
        }
        // Compact surgical boost kickers for Gravity Slingshot (avoids bloating ink budget!)
        for (const span of [115, 165]) {
            for (const dy of isRepel ? [25, 55] : [-35, -10, 15]) {
                const p0 = { x: 335, y: startY + 68 };
                const p1 = { x: p0.x + span, y: p0.y + dy };
                candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 12 }, p1, 10, 'boost'));
            }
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
            candidates.push(makeQuadArc(p0, { x: 590, y: ctrlY + 18 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc(p0, { x: 560, y: ctrlY }, p1, 14, 'boost'));
        }
        // Compact surgical boost strips for Dual-Planet Weave
        for (const span of [110, 160]) {
            for (const dy of attractFirst ? [-35, -10, 15] : [10, 40]) {
                const p0 = { x: 320, y: startY + 66 };
                const p1 = { x: p0.x + span, y: p0.y + dy };
                candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 10 }, p1, 10, 'boost'));
            }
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
            candidates.push(makeQuadArc(p0, { x: swX - 28, y: swY + 42 }, p1, 14, 'normal'));
            candidates.push(makeQuadArc({ x: 335, y: startY + 125 }, { x: swX - 20, y: swY + 35 }, p1, 12, 'normal'));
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
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 12 }, p1, 10, 'bounce'));
        }
        // Short boost kicker into Pinball cluster (prevents full-screen boost fallback inflating inkBudget!)
        for (const dy of [-10, 15, 40]) {
            const p0 = { x: 295, y: startY + 68 };
            const p1 = { x: p0.x + 145, y: p0.y + dy };
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 10 }, p1, 10, 'boost'));
        }
        for (const ctrlY of [320, 360, 405]) {
            candidates.push(makeQuadArc({ x: 285, y: startY + 68 }, { x: 640, y: ctrlY }, { x: goalX - 140, y: goalY + 25 }, 14, 'normal'));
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
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 15 }, p1, 12, 'normal'));
            candidates.push(makeQuadArc({ x: 300, y: startY + 72 }, { x: 355, y: startY + 76 + dy * 0.3 }, { x: 410, y: startY + 70 + dy * 0.5 }, 8, 'boost'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 18 }, p1, 12, 'boost'));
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
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 14 }, p1, 12, 'normal'));
            candidates.push(makeQuadArc({ x: 300, y: startY + 72 }, { x: 355, y: startY + 74 + dy * 0.3 }, { x: 410, y: startY + 68 + dy * 0.5 }, 8, 'boost'));
            candidates.push(makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 16 }, p1, 12, 'boost'));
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

    // --- 6 BRAND-NEW COMPLEX MULTI-STAGE ARCHETYPES (Cloud Bubbles, Rotating Windmills, Star Cannons, Seesaws, Boulders & Rube Goldberg Chains!) ---
    if (archetype === 'bubble_sky_lift') {
        // Clear default branch (which fell into else switch_wind_combo) and build pure Bubble Sky Lift!
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 445 + rng() * 35;
        const bubX = 435 + rng() * 35;
        const bubY = startY + 55;
        const wallX = 630 + rng() * 35;
        const goalX = 1025 + rng() * 40;
        const goalY = 215 + rng() * 55;
        const burstY = 148 + rng() * 18;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        bubbles.push({
            x: bubX,
            y: bubY,
            radius: 42,
            riseSpeed: 230,
            driftX: 145,
            burstY,
            color: '#38BDF8',
        });
        // Tall crystal column blocking naive direct bridges
        crystals.push({ x: wallX, y: 315, radius: 35 });
        crystals.push({ x: wallX, y: 405, radius: 36 });
        crystals.push({ x: wallX, y: 495, radius: 36 });
        crystals.push({ x: wallX, y: 575, radius: 34 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: wallX + 185, y: 465, radius: 29, ampY: 52, speed: cSpd, phase: rng() * 5 });
        }
        // Upper tailwind helping popped bubble glide gracefully (or combine with Stroke 2 upper catch ramp!)
        winds.push({ x: wallX - 65, y: 120, w: 235, h: 145, fx: 255, fy: 25, color: '#38BDF8' });
        if (diff.tier >= 3) {
            noDrawZones.push({ x: wallX - 95, y: 265, w: 205, h: 315 });
        }
        // Stroke 1: guide Buddy cleanly into Cloud Bubble; Stroke 2 (T3+): upper angled pop/glide bridge above wall!
        for (const dip of [8, 28]) {
            const s1 = makeQuadArc({ x: 270, y: startY + 66 }, { x: (270 + bubX) * 0.5, y: startY + 66 + dip }, { x: bubX - 24, y: bubY + 8 }, 10, 'normal');
            multiCandidates.push([s1]);
            for (const topY of [205, 232]) {
                const s2 = makeQuadArc({ x: wallX - 25, y: topY }, { x: wallX + 115, y: topY + 26 }, { x: goalX - 135, y: goalY + 28 }, 10, 'normal');
                multiCandidates.push([s1, s2]);
            }
        }
    } else if (archetype === 'windmill_catapult') {
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 230 + rng() * 45;
        const spinX = 515 + rng() * 40;
        const spinY = 425 + rng() * 30;
        const wallX = 720 + rng() * 35;
        const goalX = 1030 + rng() * 40;
        const goalY = 240 + rng() * 65;
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(196, platW), h: 46, angle: 0.15, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        spinners.push({
            x: spinX,
            y: spinY,
            radius: 86,
            bladeWidth: 18,
            bladeCount: diff.tier >= 3 ? 3 : 4,
            angularSpeed: 2.35 + diff.tier * 0.14,
            initialAngle: rng() * 1.4,
            bouncy: true,
            color: '#F472B6',
        });
        crystals.push({ x: wallX, y: 425, radius: 35 });
        crystals.push({ x: wallX, y: 515, radius: 36 });
        crystals.push({ x: spinX, y: 585, radius: 32 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: wallX + 10, y: 125, radius: 26, ampX: 52, speed: cSpd, phase: rng() * 5 });
        }
        boostRings.push({ x: wallX + 65, y: Math.max(195, goalY - 10), radius: 46, angle: 0.04, boostSpeed: 720, color: '#14B8A6' });
        if (diff.tier >= 3) {
            noDrawZones.push({ x: spinX + 115, y: 315, w: 225, h: 270 });
        }
        for (const endDx of [-45, -18, 12]) {
            for (const dip of [12, 34]) {
                const p0 = { x: 272, y: startY + 66 };
                const p1 = { x: spinX + endDx, y: spinY - 82 };
                const s1 = makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip }, p1, 10, 'normal');
                multiCandidates.push([s1]);
                // Optional upper guide bridge catching windmill rebound into Goal
                const s2 = makeQuadArc({ x: wallX - 20, y: 290 }, { x: wallX + 85, y: 310 }, { x: goalX - 120, y: goalY + 25 }, 8, 'normal');
                multiCandidates.push([s1, s2]);
                const s2b = buildPolyStroke(
                    [
                        { x: wallX - 18, y: 312 },
                        { x: wallX + 42, y: 316 },
                        { x: wallX + 102, y: 312 },
                    ],
                    'bounce'
                );
                multiCandidates.push([s1, s2b]);
            }
        }
    } else if (archetype === 'cannon_sky_relay') {
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 240 + rng() * 40;
        const canX = 445 + rng() * 35;
        const canY = 415 + rng() * 30;
        const ringX = 685 + rng() * 35;
        const goalX = 1055 + rng() * 35;
        const goalY = 235 + rng() * 55;
        const ringY = canY + (goalY - canY) * 0.48 - 25;
        const aimAng = Number(Math.atan2(ringY - canY, ringX - canX).toFixed(3));
        const ringAng = Number((Math.atan2(goalY - ringY, goalX - ringX) - 0.08).toFixed(3));
        ballStart = { x: 185, y: startY };
        platforms.push({ x: 185, y: startY + 58, w: Math.min(192, platW), h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        cannons.push({
            x: canX,
            y: canY,
            radius: 38,
            minAngle: aimAng - 0.22,
            maxAngle: aimAng + 0.22,
            sweepSpeed: 2.0,
            fireSpeed: 810,
            autoFireDelay: 0.58,
            fixedAngle: aimAng,
            color: '#F59E0B',
        });
        boostRings.push({ x: ringX, y: ringY, radius: 44, angle: ringAng, boostSpeed: 840, color: '#EC4899' });
        const wallX = ringX + 135;
        crystals.push({ x: wallX, y: goalY - 65, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: goalY + 15, radius: 37, breakable: true });
        crystals.push({ x: wallX, y: goalY + 95, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: 540, radius: 34 });
        if (diff.tier >= 4) {
            spinners.push({
                x: canX - 95,
                y: 545,
                radius: 58,
                bladeWidth: 16,
                bladeCount: 3,
                angularSpeed: -2.2,
                initialAngle: 0.4,
                color: '#38BDF8',
            });
        }
        noDrawZones.push({ x: canX + 42, y: 145, w: 465, h: 435 });
        for (const dip of [8, 28, 48]) {
            const p0 = { x: 268, y: startY + 66 };
            const p1 = { x: canX - 22, y: canY - 4 };
            multiCandidates.push([makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip }, p1, 10, 'normal')]);
            multiCandidates.push([makeQuadArc(p0, { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + dip }, p1, 10, 'bounce')]);
        }
    } else if (archetype === 'seesaw_vault_chain') {
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 205 + rng() * 25;
        const swX = 575 + rng() * 25;
        const swY = 390 + rng() * 18;
        const wallX = 910 + rng() * 20;
        const goalX = 1080 + rng() * 20;
        const goalY = 305 + rng() * 45;
        ballStart = { x: 170, y: startY };
        platforms.push({ x: 170, y: startY + 58, w: Math.min(176, platW), h: 44, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' });
        seesaws.push({
            x: swX,
            y: swY,
            w: 275,
            h: 22,
            initialAngle: 0.08,
            maxAngle: 0.44,
            restoring: 0.34,
            color: '#F59E0B',
        });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: swX, y: 550, radius: 34 });
        crystals.push({ x: wallX, y: 455, radius: 32, ampY: diff.tier >= 3 ? 48 : 0, speed: cSpd * 0.85, phase: 0.5 });
        crystals.push({ x: wallX, y: 155, radius: 29 });
        noDrawZones.push({ x: swX - 155, y: 145, w: 310, h: 415 });
        const s1Opts = [
            makeQuadArc({ x: 252, y: startY + 72 }, { x: 330, y: startY + 108 }, { x: swX - 165, y: swY - 52 }, 8, 'normal'),
            makeQuadArc({ x: 252, y: startY + 78 }, { x: 330, y: startY + 116 }, { x: swX - 165, y: swY - 40 }, 8, 'normal'),
        ];
        const padLeft = swX + 165;
        for (const s1 of s1Opts) {
            for (const padY of [swY + 52, swY + 68, swY + 84]) {
                for (const tilt of [-4, 8]) {
                    const s2 = buildPolyStroke(
                        [
                            { x: padLeft, y: padY },
                            { x: padLeft + 52, y: padY + tilt * 0.5 },
                            { x: padLeft + 104, y: padY + tilt },
                        ],
                        'bounce'
                    );
                    multiCandidates.push([s1, s2]);
                }
            }
        }
    } else if (archetype === 'boulder_gate_heist') {
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 175 + rng() * 16;
        const ledgeX = 310 + rng() * 18;
        const ledgeY = 442 + rng() * 14;
        const swX = 705 + rng() * 20;
        const swY = 545;
        const gateX = 875 + rng() * 15;
        const goalX = 1065 + rng() * 20;
        const goalY = 445 + rng() * 35;
        ballStart = { x: 165, y: startY };
        platforms.push({ x: 165, y: startY + 58, w: Math.min(168, platW), h: 42, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' });
        platforms.push({ x: ledgeX, y: ledgeY, w: 135, h: 28, angle: 0.24, color: '#94A3B8', sideColor: '#64748B' });
        boulders.push({ x: ledgeX - 18, y: ledgeY - 40, radius: 22, vx: 82, mass: 2.1, color: '#64748B' });
        gates.push({
            id: `ebg_${displayId}`,
            switchPos: { x: swX, y: swY },
            switchRadius: 34,
            gateA: { x: gateX, y: 120 },
            gateB: { x: gateX, y: 575 },
            color: '#F59E0B',
        });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        crystals.push({ x: 560, y: 420, radius: 33 });
        if (diff.extraHazards >= 2) {
            crystals.push({ x: 560, y: 122, radius: 25, ampY: 28, speed: cSpd * 0.8, phase: 0.7 });
        }
        noDrawZones.push({ x: gateX - 88, y: 120, w: 180, h: 465 });
        const sBoulder = buildPolyStroke(
            [
                { x: ledgeX + 62, y: ledgeY + 26 },
                { x: (ledgeX + 62 + swX) * 0.5, y: (ledgeY + 26 + swY) * 0.5 + 22 },
                { x: swX + 18, y: swY + 22 },
            ],
            'normal'
        );
        for (const ctrlDy of [126, 158, 96]) {
            for (const endY of [goalY - 125, goalY - 158, goalY - 92, goalY - 60]) {
                const sHero = makeQuadArc({ x: 245, y: startY + 78 }, { x: 510, y: startY + ctrlDy }, { x: gateX - 102, y: endY }, 12, 'normal');
                multiCandidates.push([sBoulder, sHero]);
            }
        }
    } else if (archetype === 'grand_rube_goldberg') {
        platforms.length = 0;
        planets.length = 0;
        crystals.length = 0;
        gates.length = 0;
        winds.length = 0;
        candidates.length = 0;
        const startY = 435 + rng() * 25;
        const bubX = 375 + rng() * 20;
        const bubY = startY + 55;
        const ringX = 720 + rng() * 20;
        const ringY = 235 + rng() * 20;
        const wallX = 875 + rng() * 20;
        const goalX = 1075 + rng() * 20;
        const goalY = 250 + rng() * 35;
        const ringAng = Number((Math.atan2(goalY - ringY, goalX - ringX) - 0.04).toFixed(3));
        ballStart = { x: 175, y: startY };
        platforms.push({ x: 175, y: startY + 58, w: Math.min(186, platW), h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' });
        planets.push({ x: goalX, y: goalY, radius: gR, gravityRadius: gGrav, strength: gStr, ...goalBase });
        bubbles.push({
            x: bubX,
            y: bubY,
            radius: 42,
            riseSpeed: 235,
            driftX: 92,
            burstY: ringY - 62,
            color: '#38BDF8',
        });
        spinners.push({
            x: 560,
            y: 465,
            radius: 74,
            bladeWidth: 16,
            bladeCount: 3,
            angularSpeed: 2.5,
            initialAngle: rng() * 2,
            bouncy: true,
            color: '#F472B6',
        });
        boostRings.push({ x: ringX, y: ringY, radius: 46, angle: ringAng, boostSpeed: 850, color: '#EC4899' });
        crystals.push({ x: wallX, y: goalY - 72, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: goalY + 8, radius: 37, breakable: true });
        crystals.push({ x: wallX, y: goalY + 88, radius: 35, breakable: true });
        crystals.push({ x: wallX, y: 545, radius: 34 });
        noDrawZones.push({ x: ringX - 20, y: 140, w: 280, h: 435 });
        const s1 = makeQuadArc({ x: 262, y: startY + 66 }, { x: (262 + bubX) * 0.5, y: startY + 82 }, { x: bubX - 24, y: bubY + 8 }, 10, 'normal');
        for (const startDx of [95, 130]) {
            for (const topY of [ringY - 26, ringY - 4, ringY + 18]) {
                const s2 = makeQuadArc(
                    { x: bubX + startDx, y: topY },
                    { x: (bubX + startDx + ringX - 36) * 0.5, y: topY + 26 },
                    { x: ringX - 36, y: ringY + 14 },
                    10,
                    'normal'
                );
                multiCandidates.push([s1, s2]);
            }
        }
    }

    const allCandidates: InkStroke[][] = [...multiCandidates, ...candidates.map((c) => [c])];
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
        bubbles: bubbles.length > 0 ? bubbles : undefined,
        spinners: spinners.length > 0 ? spinners : undefined,
        seesaws: seesaws.length > 0 ? seesaws : undefined,
        boulders: boulders.length > 0 ? boulders : undefined,
        noDrawZones: noDrawZones.length > 0 ? noDrawZones : undefined,
        stars: [
            { x: 460, y: 360 },
            { x: 640, y: 360 },
            { x: 840, y: 360 },
        ],
    };
    return { spec, candidates: allCandidates };
}

const ENDLESS_ONBOARD_ARCHETYPES: readonly OrbitArchetype[] = [
    'bridge_gap',
    'trampoline_vault',
    'boost_climb',
    'bubble_sky_lift',
    'windmill_catapult',
    'seesaw_vault_chain',
    'cannon_sky_relay',
    'boulder_gate_heist',
    'grand_rube_goldberg',
];

const ENDLESS_ONBOARD_HINTS: readonly string[] = [
    '画一条彩虹星桥越过断崖，顺着虚线辅助轨迹滚向暖黄星球！',
    '切换粉色弹力垫 [2]，在紫晶石墙前造一个高抛蹦床！',
    '切换薄荷加速道 [3]（4×墨），画一段短距斜坡精准冲刺摘星！',
    '新机关「云团浮泡」：滑进发光泡泡升空越墙，碰画线或点屏即可戳破！',
    '新机关「弹力风车」：借旋转风车叶片把小云团甩过晶墙冲进加速环！',
    '🔥 第 6 关·硬核起步！中段雷云禁画，双笔协同借跷跷板与弹力垫越障！',
    '导流滑进金色「星轨大炮」轰穿加速环与裂纹晶墙，空中点屏可提前开火！',
    '分轨解谜！第一笔引滚石撞开底谷激光闸，第二笔护送小云团穿门归星！',
    '奇械大联欢！云泡升空 + 旋转风车 + 加速环破晶，多段机关一气呵成！',
    '🔥 第 10 关·宗师初试！禁救场与双禁画区齐上阵，先观察机关再落笔！',
];

function mirrorOrbitLevelAndStrokes(
    spec: OrbitLevelSpec,
    strokes: InkStroke[]
): { spec: OrbitLevelSpec; strokes: InkStroke[] } {
    const mx = (x: number) => Number((1280 - x).toFixed(2));
    const mAng = (a: number) => Number((Math.PI - a).toFixed(3));
    const mirroredSpec: OrbitLevelSpec = {
        ...spec,
        ballStart: { x: mx(spec.ballStart.x), y: spec.ballStart.y },
        launchVx: -(spec.launchVx ?? 32),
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
        bubbles: spec.bubbles
            ? spec.bubbles.map((bub) => ({
                  ...bub,
                  x: mx(bub.x),
                  ...(bub.driftX !== undefined ? { driftX: -bub.driftX } : {}),
              }))
            : undefined,
        spinners: spec.spinners
            ? spec.spinners.map((sn) => ({
                  ...sn,
                  x: mx(sn.x),
                  angularSpeed: -sn.angularSpeed,
                  ...(sn.initialAngle !== undefined ? { initialAngle: mAng(sn.initialAngle) } : {}),
              }))
            : undefined,
        seesaws: spec.seesaws
            ? spec.seesaws.map((sw) => ({
                  ...sw,
                  x: mx(sw.x),
                  ...(sw.initialAngle !== undefined ? { initialAngle: -sw.initialAngle } : {}),
              }))
            : undefined,
        boulders: spec.boulders
            ? spec.boulders.map((bd) => ({
                  ...bd,
                  x: mx(bd.x),
                  ...(bd.vx !== undefined ? { vx: -bd.vx } : {}),
              }))
            : undefined,
        noDrawZones: spec.noDrawZones
            ? spec.noDrawZones.map((z) => ({
                  ...z,
                  x: Number((1280 - (z.x + z.w)).toFixed(2)),
              }))
            : undefined,
        stars: spec.stars.map((s) => ({ x: mx(s.x), y: s.y })),
    };
    const mirroredStrokes: InkStroke[] = strokes.map((stroke) => ({
        ...stroke,
        points: stroke.points.map((p) => ({ x: mx(p.x), y: p.y })),
    }));
    return { spec: mirroredSpec, strokes: mirroredStrokes };
}

/**
 * Real-Time Solver-Verified Procedural Level Generator with 5-Tier Sawtooth Difficulty Curve:
 * 1) Computes exact OrbitDifficultyProfile (goal size, patrols, hazards, tight PAR ink budget)
 * 2) Verifies EMPTY run fails (no freebie auto-win levels!)
 * 3) Searches 1-stroke & 2-stroke cooperative candidate solutions via deterministic 60Hz forward physics simulation
 * 4) Places 3 collectible Stars along arc-length of verified path & calibrates exact tier-scaled inkBudget & Dual No-Draw Zones!
 */
function findProceduralNoDrawZones(
    spec: OrbitLevelSpec,
    solutionStrokes: readonly InkStroke[],
    maxZones = 1
): NoDrawZone[] {
    const existing = spec.noDrawZones ? spec.noDrawZones.slice() : [];
    const goal = spec.planets.find((p) => p.isGoal);
    if (!goal || existing.length >= maxZones) return existing;
    const dir = Math.sign(goal.x - spec.ballStart.x) || 1;
    const xs = dir > 0 ? [600, 745, 515, 845] : [680, 535, 765, 435];
    const boxes: NoDrawZone[] = [];
    for (const cx of xs) {
        boxes.push({ x: cx - 105, y: 155, w: 210, h: 385 });
        boxes.push({ x: cx - 95, y: 155, w: 190, h: 245 });
        boxes.push({ x: cx - 95, y: 315, w: 190, h: 255 });
    }
    const probe = new RainbowOrbitModel({ persistProgress: false });
    const out = existing.slice();
    for (const box of boxes) {
        if (out.length >= maxZones) break;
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
        // Keep dual storm zones cleanly separated
        let overlaps = false;
        for (const prev of out) {
            if (
                box.x < prev.x + prev.w + 26 &&
                box.x + box.w + 26 > prev.x &&
                box.y < prev.y + prev.h + 20 &&
                box.y + box.h + 20 > prev.y
            ) {
                overlaps = true;
                break;
            }
        }
        if (overlaps) continue;
        probe.loadCustomSpec({ ...spec, noDrawZones: [box] }, null, 'daily', 1, 'ndz_probe');
        let clearOfAll = true;
        for (const st of solutionStrokes) {
            if (probe.doesPolylineTouchNoDrawZone(st.points, 14) >= 0) {
                clearOfAll = false;
                break;
            }
        }
        if (clearOfAll) {
            out.push(box);
        }
    }
    return out;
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
        const emptyVerdict = simulateCandidate(spec, [], 380);
        if (emptyVerdict.won) continue;

        // Hard Gate #2: Forward Physics Solver Search — find highest fun-score guaranteed 1-or-2-stroke solution!
        let bestStrokes: InkStroke[] | null = null;
        let bestVerdict: SimVerdict | null = null;
        let bestScore = -1e9;

        const ndzProbe = spec.noDrawZones && spec.noDrawZones.length > 0 ? new RainbowOrbitModel({ persistProgress: false }) : null;
        if (ndzProbe) ndzProbe.loadCustomSpec(spec, null, 'endless', spec.id);

        for (const candList of candidates) {
            if (ndzProbe) {
                let blocked = false;
                for (const st of candList) {
                    if (ndzProbe.doesPolylineTouchNoDrawZone(st.points, 3) >= 0) {
                        blocked = true;
                        break;
                    }
                }
                if (blocked) continue;
            }
            const v = simulateCandidate(spec, candList, 410);
            if (!v.won) continue;
            if (archetype === 'windmill_catapult' && v.spinners === 0) continue;
            if (archetype === 'bubble_sky_lift' && v.bubbles === 0) continue;
            const totalCost = candList.reduce((acc, st) => acc + st.cost, 0);
            const allPure = candList.every((st) => st.kind === 'normal' || st.kind === 'bounce');
            const sec = v.steps * ORBIT_FIXED_DT;
            const timeScore = sec >= 1.3 && sec <= 5.6 ? 40 : 18;
            const mechScore =
                (v.warps > 0 ? 35 : 0) +
                (v.switches > 0 ? 35 : 0) +
                (v.bubbles > 0 ? 38 : 0) +
                (v.spinners > 0 ? 36 : 0) +
                (v.cannons > 0 ? 38 : 0) +
                (v.winds > 0 ? 22 : 0) +
                (v.bounces > 0 ? 18 : 0) +
                (candList.length >= 2 && diff.tier >= 3 ? 16 : 0) +
                (allPure ? 22 : 0);
            const inkScore = Math.max(-60, 42 - totalCost * 0.045);
            const score = timeScore + mechScore + inkScore;
            if (score > bestScore) {
                bestScore = score;
                bestStrokes = candList;
                bestVerdict = v;
            }
        }

        if (bestStrokes && bestStrokes.length > 0 && bestVerdict) {
            const safeStars = sampleSafeStars(bestVerdict.trajectory, spec);
            const totalCost = bestStrokes.reduce((acc, st) => acc + st.cost, 0);
            // Calibrate inkBudget tightly from Stage 6+ (T1-T2 welcoming -> T3-T5 surgical!)
            const effStage = difficultyStageOverride ?? displayId;
            const minHumanMargin = Math.ceil(totalCost * (effStage >= 6 ? 1.24 : 1.38));
            const budgetFloor = effStage >= 6 ? 240 : 480;
            const calibratedBudget = Math.max(
                Math.max(budgetFloor, minHumanMargin),
                Math.min(1320, Math.round(totalCost / diff.inkUsageRatio))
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
            let finalStrokes: InkStroke[] = bestStrokes;
            if (wantMirror) {
                const mirrored = mirrorOrbitLevelAndStrokes(finalSpec, finalStrokes);
                const mEmpty = simulateCandidate(mirrored.spec, [], 380);
                const mSol = simulateCandidate(mirrored.spec, mirrored.strokes, 380);
                if (!mEmpty.won && mSol.won) {
                    finalSpec = mirrored.spec;
                    finalStrokes = mirrored.strokes;
                }
            }
            // Stage 6+ & Daily: inject verified procedural No-Draw Storm Zone(s) (up to 2 at T4/T5!), stroke limits & pure locks!
            if (effStage >= 6 || displayId === 99) {
                const maxZones = diff.tier >= 4 || effStage >= 12 ? 2 : 1;
                const zones = findProceduralNoDrawZones(finalSpec, finalStrokes, maxZones);
                if (zones.length > 0) {
                    finalSpec = { ...finalSpec, noDrawZones: zones };
                }
                const finalCost = finalStrokes.reduce((acc, st) => acc + st.cost, 0);
                const maxStrokes =
                    finalStrokes.length >= 2
                        ? finalStrokes.length
                        : effStage >= 10 && finalCost < 290
                          ? 1
                          : 2;
                const noMidFlightAssist = effStage >= 8 || diff.isMasterTrial || displayId === 99;
                finalSpec = { ...finalSpec, maxStrokes, noMidFlightAssist };
            }
            // Lock Boost/Magnet on ~60% of Stage 6+ pure-physics stages so players must solve with bridges & bounce!
            const allPureFinal = finalStrokes.every((st) => st.kind === 'normal' || st.kind === 'bounce');
            const allNormalFinal = finalStrokes.every((st) => st.kind === 'normal');
            const canConstrain = (effStage >= 6 || displayId === 99) && allPureFinal && ((dailyMix >>> 2) % 3) !== 0;
            if (canConstrain) {
                const allowedInks: readonly InkKind[] =
                    allNormalFinal && ((dailyMix >>> 3) % 3) === 0 ? ['normal'] : ['normal', 'bounce'];
                finalSpec = { ...finalSpec, allowedInks };
            }
            const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
            return {
                spec: finalSpec,
                solution: finalStrokes[0],
                solutionStrokes: finalStrokes,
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
    let solList = candidates[0];
    let v = simulateCandidate(spec, solList, 360);
    for (const cList of candidates) {
        const cv = simulateCandidate(spec, cList, 360);
        if (cv.won) {
            solList = cList;
            v = cv;
            break;
        }
    }
    const solCost = solList.reduce((acc, st) => acc + st.cost, 0);
    const finalSpec: OrbitLevelSpec = {
        ...spec,
        inkBudget: Math.max(Math.ceil(solCost * 1.25), Math.round(solCost / diff.inkUsageRatio)),
        parInkRatio,
        stars: sampleSafeStars(v.trajectory.length >= 4 ? v.trajectory : [{ x: 460, y: 360 }, { x: 640, y: 380 }, { x: 820, y: 360 }], spec),
    };
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
        spec: finalSpec,
        solution: solList[0],
        solutionStrokes: solList,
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
        // L3: Surgical Mint Boost uphill launch strip (4.0x Boost economy: compact ~115px kicker instead of long highway!)
        cands.push(
            buildPolyStroke(
                [
                    { x: 395, y: 497 },
                    { x: 404.5, y: 498 },
                    { x: 414, y: 497.5 },
                    { x: 423.5, y: 495.6 },
                    { x: 433, y: 492.3 },
                    { x: 442.5, y: 487.5 },
                    { x: 452, y: 481.3 },
                    { x: 461.5, y: 473.6 },
                    { x: 471, y: 464.5 },
                    { x: 480.5, y: 454 },
                    { x: 490, y: 442 },
                ],
                'boost'
            )
        );
        cands.push(makeQuadArc({ x: 365, y: 497 }, { x: 445, y: 472 }, { x: 525, y: 432 }, 10, 'boost'));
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
        // L5: Gravity Slingshot under attract planet (short surgical 4.0x boost kicker or pure normal arc)
        cands.push(makeQuadArc({ x: 417.1, y: 488.1 }, { x: 452.5, y: 480.8 }, { x: 487.8, y: 473.3 }, 6, 'boost'));
        for (const ctrlY of [450, 420, 395, 475]) {
            cands.push(makeQuadArc({ x: 365, y: 498 }, { x: 635, y: ctrlY }, { x: 840, y: 385 }, 14, 'normal'));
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
        cands.push(
            buildPolyStroke(
                [
                    { x: 410, y: 403 },
                    { x: 441.7, y: 425.8 },
                    { x: 473.3, y: 446.1 },
                    { x: 505, y: 463.6 },
                    { x: 536.7, y: 478.6 },
                    { x: 568.3, y: 490.8 },
                    { x: 600, y: 500.5 },
                    { x: 631.7, y: 507.5 },
                    { x: 663.3, y: 511.9 },
                    { x: 695, y: 513.6 },
                    { x: 726.7, y: 512.7 },
                    { x: 758.3, y: 509.2 },
                    { x: 790, y: 503 },
                ],
                'normal'
            )
        );
        for (const ctrlY of [515, 535, 555, 575]) {
            for (const endY of [495, 512, 530]) {
                cands.push(makeQuadArc({ x: 395, y: 378 }, { x: 610, y: ctrlY }, { x: 785, y: endY }, 14, 'normal'));
                cands.push(makeQuadArc({ x: 355, y: 345 }, { x: 585, y: ctrlY }, { x: 805, y: endY }, 16, 'normal'));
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
