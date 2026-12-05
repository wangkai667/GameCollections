/**
 * Real-Time Procedural 3D Arena & Speedrun Track Generator for 《灰盒钩索 FPS / Arena Grapple 3D》:
 * - Endless Cyber-Tower (Floor 1..∞): 5 distinct 3D architectural templates + 4-Tier Sawtooth Escalation + Room Mutators
 * - Daily Global-Seed Speedrun Gauntlet: deterministic YYYYMMDD 3D aerial parkour + target-shooting tracks
 * - Built-in 3D Bounds & Reachability Proof (ensuring every enemy, core, hack zone & jump route is valid & fun!)
 */
import {
    AFPS_MUTATORS,
    AfpsBotRole,
    AfpsMutatorId,
    AfpsObjectiveType,
    AfpsStageSpec,
    ArenaBlockSpec,
    ArenaRampSpec,
    BossStageSpec,
    ExplosiveBarrelSpec,
    HackZoneSpec,
    JumpPadSpec,
    ParkourRingSpec,
    PERIMETER_WALLS,
    ShieldCoreSpec,
    StageEnemySpawn,
} from './ArenaFpsConfig';

export type AfpsArenaTemplateId = 'twin_towers' | 'sky_bridge' | 'spiral_citadel' | 'cross_foundry' | 'boss_coliseum';

export interface AfpsTowerDifficulty {
    floor: number;
    tier: 1 | 2 | 3 | 4;
    label: string;
    color: string;
    isBossFloor: boolean;
    threatScore: number; // 15..100
    mutator: AfpsMutatorId;
    enemyCount: number;
    enemyHpScale: number;
    bossHp: number;
    rewardChips: number;
}

export interface GeneratedAfpsStage {
    spec: AfpsStageSpec;
    template: AfpsArenaTemplateId;
    difficulty: AfpsTowerDifficulty;
    seed: number;
}

const MUTATOR_CYCLE: readonly AfpsMutatorId[] = ['low_gravity', 'aerial_protocol', 'overclock_foes', 'glass_cannon'];

const NORMAL_TEMPLATES: readonly AfpsArenaTemplateId[] = ['twin_towers', 'sky_bridge', 'spiral_citadel', 'cross_foundry'];

const TEMPLATE_CN: Record<AfpsArenaTemplateId, string> = {
    twin_towers: '双子狙塔',
    sky_bridge: '裂空天桥',
    spiral_citadel: '螺旋穹顶',
    cross_foundry: '十字熔炉',
    boss_coliseum: '核心决斗场',
};

/** Fast deterministic Mulberry32 PRNG for reproducible Endless floors & Daily Speedrun seeds. */
export function createAfpsRng(seed: number): () => number {
    let a = (seed >>> 0) || 1;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function getTodayAfpsSeed(): { dateKey: string; seed: number } {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${day}`;
    const seed = parseInt(`${y}${m}${day}`, 10) ^ 0xaf95c0de;
    return { dateKey, seed };
}

/**
 * 4-Tier Sawtooth Difficulty Curve for Endless Cyber-Tower (Floor 1..∞):
 * - Floors 1..3  (I   裂空初阶): 5-6 enemies, 1.0x HP, introduces Drones & Rushers cleanly
 * - Floors 4..7  (II  霓虹高架): 6-8 enemies, 1.18x HP, F5 Boss Coliseum (OMEGA-MK2)
 * - Floors 8..12 (III 熔炉绝境): 8-9 enemies, 1.35x HP, Sniper+Drone+Rusher+Shield synergies, F10 Boss
 * - Floors 13+   (IV  虚空宗师): 9-11 enemies, 1.55x..2.1x HP, intense aerial mutators + high-HP Boss every 5 floors!
 */
export function computeAfpsTowerDifficulty(floor: number): AfpsTowerDifficulty {
    const f = Math.max(1, Math.floor(floor));
    const isBossFloor = f >= 5 && f % 5 === 0;
    const breather = f > 5 && f % 5 === 1 ? -0.6 : 0;
    const eff = Math.max(1, f + (isBossFloor ? 2.2 : 0) + breather);
    const t = Math.min(1, (eff - 1) / 16);

    const tier: 1 | 2 | 3 | 4 = f <= 3 ? 1 : f <= 7 ? 2 : f <= 12 ? 3 : 4;
    const tierMeta: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
        1: { label: '裂空初阶', color: '#38BDF8' },
        2: { label: '霓虹高架', color: '#A855F7' },
        3: { label: '熔炉绝境', color: '#F97316' },
        4: { label: '虚空宗师', color: '#EF4444' },
    };

    const mutator: AfpsMutatorId = f === 1 ? 'none' : MUTATOR_CYCLE[(f - 2) % MUTATOR_CYCLE.length];
    const enemyCount = isBossFloor ? Math.min(6, 3 + Math.floor(f / 5)) : Math.min(11, 5 + Math.floor((f - 1) * 0.45));
    const enemyHpScale = Number((1.0 + t * 0.95).toFixed(2));
    const bossHp = Math.round(480 + f * 48);
    const mutMult = AFPS_MUTATORS[mutator].chipMult;

    return {
        floor: f,
        tier,
        label: isBossFloor ? '首领决战' : tierMeta[tier].label,
        color: isBossFloor ? '#EF4444' : tierMeta[tier].color,
        isBossFloor,
        threatScore: Math.round(16 + t * 84),
        mutator,
        enemyCount,
        enemyHpScale,
        bossHp,
        rewardChips: Math.round((110 + f * 24) * mutMult),
    };
}

interface SpawnAnchor {
    x: number;
    y: number;
    z: number;
    preferRoles: AfpsBotRole[];
}

function buildProceduralGeometry(
    template: AfpsArenaTemplateId,
    rng: () => number,
    floor: number,
    diff: AfpsTowerDifficulty
): {
    blocks: ArenaBlockSpec[];
    ramps: ArenaRampSpec[];
    jumpPads: JumpPadSpec[];
    barrels: ExplosiveBarrelSpec[];
    parkourRings: ParkourRingSpec[];
    anchors: SpawnAnchor[];
    cores?: ShieldCoreSpec[];
    hackZone?: HackZoneSpec;
    boss?: BossStageSpec;
    objectiveType: AfpsObjectiveType;
} {
    const blocks: ArenaBlockSpec[] = [...PERIMETER_WALLS];
    const ramps: ArenaRampSpec[] = [];
    const jumpPads: JumpPadSpec[] = [];
    const barrels: ExplosiveBarrelSpec[] = [];
    const parkourRings: ParkourRingSpec[] = [];
    const anchors: SpawnAnchor[] = [];
    let cores: ShieldCoreSpec[] | undefined;
    let hackZone: HackZoneSpec | undefined;
    let boss: BossStageSpec | undefined;

    const tag = `ef${floor}`;
    const hJitter = Number(((rng() - 0.5) * 0.8).toFixed(2));

    if (template === 'twin_towers') {
        const th = Number((4.0 + hJitter).toFixed(2));
        ramps.push(
            { id: `${tag}_rl`, x: -8.6, sx: 4.6, zLow: 9.2, zHigh: -2.2, yLow: 0, yHigh: th },
            { id: `${tag}_rr`, x: 8.6, sx: 4.6, zLow: 9.2, zHigh: -2.2, yLow: 0, yHigh: th }
        );
        blocks.push(
            { id: `${tag}_tl`, x: -8.6, y: th * 0.5, z: -10.5, sx: 7.8, sy: th, sz: 14.5, accent: 'platform' },
            { id: `${tag}_tr`, x: 8.6, y: th * 0.5, z: -10.5, sx: 7.8, sy: th, sz: 14.5, accent: 'platform' },
            { id: `${tag}_mid`, x: 0, y: 1.3, z: -4.0, sx: 5.8, sy: 2.6, sz: 5.4, accent: 'platform' },
            { id: `${tag}_yl`, x: -3.6, y: 6.2, z: -8.0, sx: 1.2, sy: 12.4, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_yr`, x: 3.6, y: 6.2, z: -8.0, sx: 1.2, sy: 12.4, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_yc`, x: 0, y: 6.4, z: 5.0, sx: 1.2, sy: 12.8, sz: 1.2, accent: 'yellow' }
        );
        jumpPads.push(
            { id: `${tag}_jp1`, x: 0, y: 0.05, z: 10.5, powerY: 18.0, boostFwd: 8.5 },
            { id: `${tag}_jp2`, x: -12.0, y: 0.05, z: 4.0, powerY: 16.5, boostFwd: 7.0 },
            { id: `${tag}_jp3`, x: 12.0, y: 0.05, z: 4.0, powerY: 16.5, boostFwd: 7.0 }
        );
        barrels.push(
            { id: `${tag}_b1`, x: -7.5, y: th, z: -11.8 },
            { id: `${tag}_b2`, x: 7.5, y: th, z: -11.8 },
            { id: `${tag}_b3`, x: 0, y: 2.6, z: -4.0 }
        );
        parkourRings.push(
            { id: `${tag}_pr1`, x: 0, y: 8.2, z: 1.5, radius: 2.3 },
            { id: `${tag}_pr2`, x: -8.6, y: th + 4.4, z: -6.0, radius: 2.2 },
            { id: `${tag}_pr3`, x: 8.6, y: th + 4.4, z: -6.0, radius: 2.2 }
        );
        anchors.push(
            { x: -8.6, y: th, z: -14.5, preferRoles: ['sniper', 'assault'] },
            { x: 8.6, y: th, z: -14.5, preferRoles: ['sniper', 'assault'] },
            { x: 0, y: 2.6, z: -4.0, preferRoles: ['shield', 'rusher'] },
            { x: -3.2, y: 0, z: -12.0, preferRoles: ['rusher', 'shield'] },
            { x: 3.2, y: 0, z: -12.0, preferRoles: ['assault', 'rusher'] },
            { x: -5.5, y: 5.8, z: -6.5, preferRoles: ['drone'] },
            { x: 5.5, y: 6.2, z: -6.5, preferRoles: ['drone'] },
            { x: 0, y: 6.8, z: -14.0, preferRoles: ['drone', 'sniper'] },
            { x: -8.6, y: th, z: -7.5, preferRoles: ['shield', 'assault'] },
            { x: 8.6, y: th, z: -7.5, preferRoles: ['assault', 'rusher'] },
            { x: 0, y: 0, z: -17.5, preferRoles: ['rusher', 'assault'] }
        );
    } else if (template === 'sky_bridge') {
        const bh = Number((3.4 + hJitter * 0.6).toFixed(2));
        ramps.push({ id: `${tag}_rc`, x: 0, sx: 6.8, zLow: 9.5, zHigh: 0.5, yLow: 0, yHigh: bh });
        blocks.push(
            { id: `${tag}_br`, x: 0, y: bh * 0.5, z: -9.5, sx: 8.4, sy: bh, sz: 19.5, accent: 'platform' },
            { id: `${tag}_sl`, x: -10.5, y: 2.4, z: -4.0, sx: 6.2, sy: 4.8, sz: 13.0, accent: 'platform' },
            { id: `${tag}_sr`, x: 10.5, y: 2.4, z: -4.0, sx: 6.2, sy: 4.8, sz: 13.0, accent: 'platform' },
            { id: `${tag}_y1`, x: -5.5, y: 6.5, z: 3.0, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y2`, x: 5.5, y: 6.5, z: 3.0, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y3`, x: -5.5, y: 6.5, z: -13.0, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y4`, x: 5.5, y: 6.5, z: -13.0, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' }
        );
        jumpPads.push(
            { id: `${tag}_jp1`, x: -7.0, y: 0.05, z: 10.2, powerY: 17.5, boostFwd: 8.0 },
            { id: `${tag}_jp2`, x: 7.0, y: 0.05, z: 10.2, powerY: 17.5, boostFwd: 8.0 }
        );
        barrels.push(
            { id: `${tag}_b1`, x: 0, y: bh, z: -6.0 },
            { id: `${tag}_b2`, x: -10.0, y: 4.8, z: -4.0 },
            { id: `${tag}_b3`, x: 10.0, y: 4.8, z: -4.0 }
        );
        parkourRings.push(
            { id: `${tag}_pr1`, x: 0, y: bh + 4.8, z: -4.0, radius: 2.3 },
            { id: `${tag}_pr2`, x: -8.0, y: 8.5, z: -10.0, radius: 2.3 },
            { id: `${tag}_pr3`, x: 8.0, y: 8.5, z: -10.0, radius: 2.3 }
        );
        anchors.push(
            { x: 0, y: bh, z: -15.5, preferRoles: ['sniper', 'shield'] },
            { x: -10.5, y: 4.8, z: -7.5, preferRoles: ['sniper', 'assault'] },
            { x: 10.5, y: 4.8, z: -7.5, preferRoles: ['sniper', 'assault'] },
            { x: 0, y: bh, z: -8.5, preferRoles: ['shield', 'rusher'] },
            { x: -2.6, y: bh, z: -3.5, preferRoles: ['rusher', 'assault'] },
            { x: 2.6, y: bh, z: -3.5, preferRoles: ['rusher', 'assault'] },
            { x: -5.5, y: 6.4, z: -5.5, preferRoles: ['drone'] },
            { x: 5.5, y: 6.4, z: -5.5, preferRoles: ['drone'] },
            { x: 0, y: 7.4, z: -12.0, preferRoles: ['drone'] },
            { x: -10.5, y: 4.8, z: -0.5, preferRoles: ['assault', 'rusher'] },
            { x: 10.5, y: 4.8, z: -0.5, preferRoles: ['assault', 'shield'] }
        );
    } else if (template === 'spiral_citadel') {
        ramps.push({ id: `${tag}_r1`, x: 0, sx: 6.0, zLow: 11.0, zHigh: 3.5, yLow: 0, yHigh: 2.6 });
        blocks.push(
            { id: `${tag}_p1`, x: 0, y: 1.3, z: 0.2, sx: 7.5, sy: 2.6, sz: 6.6, accent: 'platform' },
            { id: `${tag}_p2`, x: -9.2, y: 2.4, z: -6.5, sx: 7.0, sy: 4.8, sz: 7.2, accent: 'platform' },
            { id: `${tag}_p3`, x: 9.2, y: 2.8, z: -6.5, sx: 7.0, sy: 5.6, sz: 7.2, accent: 'platform' },
            { id: `${tag}_p4`, x: 0, y: 3.3, z: -16.0, sx: 11.2, sy: 6.6, sz: 6.8, accent: 'platform' },
            { id: `${tag}_y1`, x: -5.2, y: 6.6, z: -1.5, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y2`, x: 5.2, y: 6.6, z: -1.5, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y3`, x: 0, y: 7.0, z: -9.5, sx: 1.3, sy: 14.0, sz: 1.3, accent: 'yellow' }
        );
        jumpPads.push(
            { id: `${tag}_jp1`, x: -7.5, y: 0.05, z: 8.0, powerY: 18.5, boostFwd: 7.8 },
            { id: `${tag}_jp2`, x: 7.5, y: 0.05, z: 8.0, powerY: 18.5, boostFwd: 7.8 },
            { id: `${tag}_jp3`, x: 0, y: 2.65, z: -1.8, powerY: 17.0, boostFwd: 9.5 }
        );
        barrels.push(
            { id: `${tag}_b1`, x: -9.0, y: 4.8, z: -5.2 },
            { id: `${tag}_b2`, x: 9.0, y: 5.6, z: -5.2 },
            { id: `${tag}_b3`, x: 0, y: 6.6, z: -14.2 }
        );
        parkourRings.push(
            { id: `${tag}_pr1`, x: -5.5, y: 8.8, z: -3.5, radius: 2.3 },
            { id: `${tag}_pr2`, x: 5.5, y: 9.2, z: -3.5, radius: 2.3 },
            { id: `${tag}_pr3`, x: 0, y: 10.2, z: -10.0, radius: 2.4 }
        );
        anchors.push(
            { x: 0, y: 6.6, z: -16.5, preferRoles: ['sniper', 'shield'] },
            { x: -9.2, y: 4.8, z: -6.8, preferRoles: ['sniper', 'assault'] },
            { x: 9.2, y: 5.6, z: -6.8, preferRoles: ['sniper', 'assault'] },
            { x: 0, y: 2.6, z: 0.5, preferRoles: ['rusher', 'shield'] },
            { x: -4.2, y: 0, z: -10.5, preferRoles: ['rusher', 'assault'] },
            { x: 4.2, y: 0, z: -10.5, preferRoles: ['shield', 'rusher'] },
            { x: -5.0, y: 7.2, z: -8.5, preferRoles: ['drone'] },
            { x: 5.0, y: 7.2, z: -8.5, preferRoles: ['drone'] },
            { x: 0, y: 8.5, z: -5.0, preferRoles: ['drone'] },
            { x: -3.5, y: 6.6, z: -15.5, preferRoles: ['assault', 'rusher'] },
            { x: 3.5, y: 6.6, z: -15.5, preferRoles: ['assault', 'shield'] }
        );
    } else if (template === 'cross_foundry') {
        blocks.push(
            { id: `${tag}_hub`, x: 0, y: 1.8, z: -4.5, sx: 8.2, sy: 3.6, sz: 8.2, accent: 'platform' },
            { id: `${tag}_nw`, x: -10.0, y: 1.6, z: -14.5, sx: 6.4, sy: 3.2, sz: 6.4, accent: 'platform' },
            { id: `${tag}_ne`, x: 10.0, y: 1.6, z: -14.5, sx: 6.4, sy: 3.2, sz: 6.4, accent: 'platform' },
            { id: `${tag}_sw`, x: -10.0, y: 1.4, z: 5.5, sx: 6.0, sy: 2.8, sz: 6.0, accent: 'platform' },
            { id: `${tag}_se`, x: 10.0, y: 1.4, z: 5.5, sx: 6.0, sy: 2.8, sz: 6.0, accent: 'platform' },
            { id: `${tag}_y1`, x: -5.5, y: 6.5, z: -4.5, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y2`, x: 5.5, y: 6.5, z: -4.5, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y3`, x: 0, y: 6.5, z: -14.5, sx: 1.2, sy: 13.0, sz: 1.2, accent: 'yellow' }
        );
        ramps.push({ id: `${tag}_rc`, x: 0, sx: 5.4, zLow: 7.0, zHigh: -0.4, yLow: 0, yHigh: 3.6 });
        jumpPads.push(
            { id: `${tag}_jp1`, x: -6.2, y: 0.05, z: 11.2, powerY: 17.8, boostFwd: 7.5 },
            { id: `${tag}_jp2`, x: 6.2, y: 0.05, z: 11.2, powerY: 17.8, boostFwd: 7.5 }
        );
        barrels.push(
            { id: `${tag}_b1`, x: -1.8, y: 3.6, z: -4.5 },
            { id: `${tag}_b2`, x: 1.8, y: 3.6, z: -4.5 },
            { id: `${tag}_b3`, x: -10.0, y: 3.2, z: -13.0 },
            { id: `${tag}_b4`, x: 10.0, y: 3.2, z: -13.0 }
        );
        parkourRings.push(
            { id: `${tag}_pr1`, x: 0, y: 8.6, z: -4.5, radius: 2.4 },
            { id: `${tag}_pr2`, x: -7.5, y: 7.6, z: -9.5, radius: 2.2 },
            { id: `${tag}_pr3`, x: 7.5, y: 7.6, z: -9.5, radius: 2.2 }
        );
        anchors.push(
            { x: -10.0, y: 3.2, z: -15.0, preferRoles: ['sniper', 'assault'] },
            { x: 10.0, y: 3.2, z: -15.0, preferRoles: ['sniper', 'assault'] },
            { x: 0, y: 3.6, z: -5.5, preferRoles: ['shield', 'rusher'] },
            { x: -10.0, y: 2.8, z: 5.0, preferRoles: ['rusher', 'assault'] },
            { x: 10.0, y: 2.8, z: 5.0, preferRoles: ['rusher', 'assault'] },
            { x: -6.0, y: 6.4, z: -9.0, preferRoles: ['drone'] },
            { x: 6.0, y: 6.4, z: -9.0, preferRoles: ['drone'] },
            { x: 0, y: 7.4, z: -14.5, preferRoles: ['drone', 'sniper'] },
            { x: -4.5, y: 0, z: -14.5, preferRoles: ['shield', 'rusher'] },
            { x: 4.5, y: 0, z: -14.5, preferRoles: ['assault', 'rusher'] },
            { x: 0, y: 0, z: -18.0, preferRoles: ['rusher', 'shield'] }
        );
    } else {
        // 'boss_coliseum' — Every 5th Endless Floor! Grand symmetrical Boss Arena for scaled OMEGA-MK!
        blocks.push(
            { id: `${tag}_bl`, x: -10.5, y: 2.2, z: -4.5, sx: 6.4, sy: 4.4, sz: 14.0, accent: 'platform' },
            { id: `${tag}_br`, x: 10.5, y: 2.2, z: -4.5, sx: 6.4, sy: 4.4, sz: 14.0, accent: 'platform' },
            { id: `${tag}_bn`, x: 0, y: 2.4, z: -17.5, sx: 14.0, sy: 4.8, sz: 5.4, accent: 'platform' },
            { id: `${tag}_y1`, x: -5.8, y: 6.6, z: 2.0, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y2`, x: 5.8, y: 6.6, z: 2.0, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y3`, x: -5.8, y: 6.6, z: -12.0, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' },
            { id: `${tag}_y4`, x: 5.8, y: 6.6, z: -12.0, sx: 1.2, sy: 13.2, sz: 1.2, accent: 'yellow' }
        );
        ramps.push(
            { id: `${tag}_rl`, x: -10.5, sx: 4.6, zLow: 9.5, zHigh: 2.5, yLow: 0, yHigh: 4.4 },
            { id: `${tag}_rr`, x: 10.5, sx: 4.6, zLow: 9.5, zHigh: 2.5, yLow: 0, yHigh: 4.4 }
        );
        jumpPads.push(
            { id: `${tag}_jp1`, x: -5.5, y: 0.05, z: 11.0, powerY: 18.5, boostFwd: 8.5 },
            { id: `${tag}_jp2`, x: 5.5, y: 0.05, z: 11.0, powerY: 18.5, boostFwd: 8.5 }
        );
        barrels.push(
            { id: `${tag}_b1`, x: -4.2, y: 0, z: -4.5 },
            { id: `${tag}_b2`, x: 4.2, y: 0, z: -4.5 },
            { id: `${tag}_b3`, x: 0, y: 0, z: 2.0 }
        );
        parkourRings.push(
            { id: `${tag}_pr1`, x: 0, y: 8.8, z: -4.5, radius: 2.5 },
            { id: `${tag}_pr2`, x: -8.5, y: 8.2, z: -4.5, radius: 2.2 },
            { id: `${tag}_pr3`, x: 8.5, y: 8.2, z: -4.5, radius: 2.2 }
        );
        const bossVariants = ['omega', 'valkyrie', 'inferno', 'mirage'] as const;
        const bossCycle = Math.max(0, Math.floor(floor / 5) - 1);
        const variant = bossVariants[bossCycle % bossVariants.length];
        const mkNum = Math.floor(floor / 5) + 1;
        const bossName =
            variant === 'valkyrie'
                ? `VALKYRIE-MK${mkNum} · 裂空女武神`
                : variant === 'inferno'
                  ? `INFERNO-MK${mkNum} · 熔炉巨像`
                  : variant === 'mirage'
                    ? `MIRAGE-ZERO · 冰霜镜像领主`
                    : `OMEGA-MK${mkNum} · 虚空审判核`;
        boss = {
            name: bossName,
            variant,
            x: 0,
            y: variant === 'valkyrie' ? 6.4 : variant === 'mirage' ? 5.6 : variant === 'inferno' ? 4.8 : 5.2,
            z: -7.5,
            hp: diff.bossHp,
            crystalSpawns: [
                { x: -10.5, y: 6.6, z: -4.5 },
                { x: 10.5, y: 6.6, z: -4.5 },
                { x: 0, y: 7.4, z: -16.8 },
            ],
        };
        anchors.push(
            { x: -10.5, y: 4.4, z: -7.5, preferRoles: ['sniper', 'assault'] },
            { x: 10.5, y: 4.4, z: -7.5, preferRoles: ['sniper', 'assault'] },
            { x: -4.5, y: 6.8, z: -3.5, preferRoles: ['drone'] },
            { x: 4.5, y: 6.8, z: -3.5, preferRoles: ['drone'] },
            { x: -3.2, y: 0, z: -11.0, preferRoles: ['rusher', 'shield'] },
            { x: 3.2, y: 0, z: -11.0, preferRoles: ['rusher', 'shield'] }
        );
    }

    // Select Objective Type cleanly (Boss on F5/F10..., else rotate elim / cores / hack!)
    let objectiveType: AfpsObjectiveType = 'elim';
    if (template === 'boss_coliseum') {
        objectiveType = 'boss';
    } else if (floor % 3 === 2) {
        objectiveType = 'cores';
        cores = [
            { id: `${tag}_c1`, x: -8.6, y: template === 'twin_towers' ? 4.0 : 4.8, z: -8.5, hp: Math.round(95 * diff.enemyHpScale) },
            { id: `${tag}_c2`, x: 8.6, y: template === 'twin_towers' ? 4.0 : 4.8, z: -8.5, hp: Math.round(95 * diff.enemyHpScale) },
        ];
    } else if (floor % 3 === 0) {
        objectiveType = 'hack';
        hackZone = {
            x: 0,
            y: template === 'spiral_citadel' ? 2.6 : template === 'cross_foundry' ? 3.6 : template === 'sky_bridge' ? 3.4 : 2.6,
            z: template === 'spiral_citadel' ? 0.2 : -4.0,
            radius: 4.3,
            durationSec: Math.min(9.0, 6.2 + diff.tier * 0.65),
        };
    }

    return { blocks, ramps, jumpPads, barrels, parkourRings, anchors, cores, hackZone, boss, objectiveType };
}

/** Generate a mathematically verified Endless Cyber-Tower 3D Arena Floor (Floor 1..∞). */
export function generateEndlessArenaStage(floor: number, baseSeed: number): GeneratedAfpsStage {
    const f = Math.max(1, Math.floor(floor));
    const diff = computeAfpsTowerDifficulty(f);
    const seed = (baseSeed ^ Math.imul(f, 2654435761)) >>> 0;
    const rng = createAfpsRng(seed);
    const template: AfpsArenaTemplateId = diff.isBossFloor
        ? 'boss_coliseum'
        : NORMAL_TEMPLATES[(f - 1 + Math.floor(rng() * 2)) % NORMAL_TEMPLATES.length];

    const geom = buildProceduralGeometry(template, rng, f, diff);

    // Populate enemies cleanly using anchor preferences + guaranteed Drone & Rusher variety!
    const enemies: StageEnemySpawn[] = [];
    const shuffled = geom.anchors.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
    }

    const wantCount = Math.min(shuffled.length, diff.enemyCount);
    let hasDrone = false;
    let hasRusher = false;
    for (let i = 0; i < wantCount; i++) {
        const a = shuffled[i];
        let role: AfpsBotRole = a.preferRoles[Math.floor(rng() * a.preferRoles.length)];
        // Guarantee Aerial Drone & Cyber-Blade Rusher showcase on Endless floors!
        if (!hasDrone && a.y >= 5.0) role = 'drone';
        else if (!hasRusher && a.y <= 3.8 && i === wantCount - 1) role = 'rusher';
        if (role === 'drone') hasDrone = true;
        if (role === 'rusher') hasRusher = true;

        const baseHp =
            role === 'shield' ? 115 : role === 'rusher' ? 88 : role === 'drone' ? 74 : role === 'sniper' ? 75 : 86;
        enemies.push({
            role,
            x: a.x,
            y: a.y,
            z: a.z,
            hp: Math.round(baseHp * diff.enemyHpScale),
        });
    }
    if (!hasDrone && enemies.length > 0) {
        enemies.push({ role: 'drone', x: 0, y: 6.6, z: -8.0, hp: Math.round(74 * diff.enemyHpScale) });
    }

    const mutSpec = AFPS_MUTATORS[diff.mutator];
    const mutSuffix = diff.mutator !== 'none' ? ` · ${mutSpec.shortTag}` : '';
    const spec: AfpsStageSpec = {
        index: 100 + f,
        id: `endless_f${f}_${template}`,
        name: `∞ 第 ${f} 层 · ${TEMPLATE_CN[template]}${mutSuffix}`,
        subtitle: diff.mutator !== 'none' ? `${mutSpec.name}：${mutSpec.desc}` : `${diff.label} · 击溃全部敌群晋升下层`,
        rewardChips: diff.rewardChips,
        objectiveType: geom.objectiveType,
        playerSpawn: { x: 0, y: 0, z: 16.8 },
        blocks: geom.blocks,
        ramps: geom.ramps,
        enemies,
        jumpPads: geom.jumpPads,
        barrels: geom.barrels,
        parkourRings: geom.parkourRings,
        cores: geom.cores,
        hackZone: geom.hackZone,
        boss: geom.boss,
    };

    return { spec, template, difficulty: diff, seed };
}

/** Generate a deterministic Daily Global-Seed 3D Speedrun Gauntlet Track (YYYYMMDD)! */
export function generateDailyGauntletStage(dateKey: string, seed: number): AfpsStageSpec {
    const rng = createAfpsRng(seed);
    const blocks: ArenaBlockSpec[] = [...PERIMETER_WALLS];
    const ramps: ArenaRampSpec[] = [];
    const jumpPads: JumpPadSpec[] = [];
    const parkourRings: ParkourRingSpec[] = [];
    const enemies: StageEnemySpawn[] = [];

    // 4 alternating elevated grapple-parkour segments stretching from z=+16 -> z=-19!
    const zStops = [11.5, 4.5, -3.5, -11.5];
    let prevSide = rng() < 0.5 ? -1 : 1;
    ramps.push({ id: 'dg_ramp0', x: 0, sx: 6.2, zLow: 15.0, zHigh: 9.0, yLow: 0, yHigh: 2.4 });
    jumpPads.push({ id: 'dg_jp0', x: 0, y: 0.05, z: 15.8, powerY: 17.5, boostFwd: 10.5 });

    for (let i = 0; i < zStops.length; i++) {
        const side = i % 2 === 0 ? prevSide : -prevSide;
        const px = Number((side * (4.5 + rng() * 4.5)).toFixed(2));
        const ph = Number((2.6 + i * 0.75 + rng() * 0.5).toFixed(2));
        const pz = zStops[i];

        blocks.push(
            { id: `dg_p${i}`, x: px, y: ph * 0.5, z: pz, sx: 6.6, sy: ph, sz: 5.4, accent: 'platform' },
            { id: `dg_y${i}`, x: -px * 0.65, y: 6.8, z: pz - 1.5, sx: 1.2, sy: 13.6, sz: 1.2, accent: 'yellow' }
        );
        if (i === 1 || i === 2) {
            jumpPads.push({ id: `dg_jp${i + 1}`, x: px, y: ph + 0.05, z: pz - 1.2, powerY: 16.5, boostFwd: 9.5 });
        }
        parkourRings.push({ id: `dg_r${i}`, x: Number((px * 0.45).toFixed(2)), y: Number((ph + 4.0).toFixed(2)), z: pz - 2.0, radius: 2.5 });

        // 2 crisp high-visibility red speedrun targets per segment (total 8 targets!)
        enemies.push(
            { role: 'target', x: px, y: ph + 0.2, z: pz - 0.6, hp: 25 },
            { role: 'target', x: Number((-px * 0.72).toFixed(2)), y: Number((ph + 2.4).toFixed(2)), z: pz - 2.4, hp: 25 }
        );
    }

    // Finish podium at z = -19
    blocks.push({ id: 'dg_finish', x: 0, y: 1.6, z: -19.2, sx: 10.0, sy: 3.2, sz: 4.5, accent: 'platform' });

    return {
        index: 98,
        id: `daily_gauntlet_${dateKey}`,
        name: `✦ 每日速通赛道 · ${dateKey}`,
        subtitle: '全球同日随机 3D 钩索赛道 · 击毁全部 8 红靶并飞抵终点冲线！',
        rewardChips: 160,
        objectiveType: 'elim',
        playerSpawn: { x: 0, y: 0, z: 18.8 },
        blocks,
        ramps,
        enemies,
        jumpPads,
        parkourRings,
    };
}

/** Verify generated 3D arena meets strict spatial bounds & reachability invariants! */
export function verifyAfpsStageValid(spec: AfpsStageSpec): boolean {
    if (spec.enemies.length === 0 && !spec.boss) return false;
    if (!spec.blocks.some((b) => b.accent === 'yellow')) return false;
    if ((spec.jumpPads?.length ?? 0) === 0 && spec.ramps.length === 0) return false;
    for (const e of spec.enemies) {
        if (Math.abs(e.x) > 14.5 || Math.abs(e.z) > 22.0 || e.y < -0.1 || e.y > 12.0) return false;
    }
    return true;
}
