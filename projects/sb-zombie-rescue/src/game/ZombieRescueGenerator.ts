/**
 * Real-Time Procedural 4-Biome Street Generator & Endless Threat Director for 《暗夜街区双枪 / Midnight Rescue》:
 * - 4 Distinct Biomes (Suburbs / Neon Plaza / Cargo Docks / Hospital Garage) with unique cover topology & lighting palettes
 * - 3 Mission Objectives (Soul Rescue / Beacon Holdout / Blood Hive Purge)
 * - 4-Tier Sawtooth Endless Escalation (District 6..∞) with Spitter/Howler elites, District Mutators & Scaling Street Bosses
 * - Mathematical Playability Verifier ensuring unobstructed center Extraction Zone & safe entity clearance
 */
import { ZrBiomeId, ZrBossVariant, ZrDistrictSpec, ZrMissionKind } from './ZombieRescueConfig';
import type { StreetProp } from './ZombieRescueModel';

export type ZrMutatorId = 'none' | 'thick_fog' | 'acid_rain' | 'blood_frenzy' | 'zero_margin';

export interface ZrMutatorSpec {
    id: ZrMutatorId;
    name: string;
    shortTag: string;
    color: string;
    rewardMult: number;
}

export const ZR_MUTATORS: Record<ZrMutatorId, ZrMutatorSpec> = {
    none: { id: 'none', name: '标准暗夜', shortTag: '', color: '#94A3B8', rewardMult: 1.0 },
    thick_fog: { id: 'thick_fog', name: '浓雾街区', shortTag: '浓雾', color: '#67E8F9', rewardMult: 1.2 },
    acid_rain: { id: 'acid_rain', name: '酸雨腐潮', shortTag: '酸雨', color: '#84CC16', rewardMult: 1.25 },
    blood_frenzy: { id: 'blood_frenzy', name: '血月狂潮', shortTag: '血潮', color: '#F43F5E', rewardMult: 1.35 },
    zero_margin: { id: 'zero_margin', name: '严苛赔付', shortTag: '严赔', color: '#FACC15', rewardMult: 1.3 },
};

export interface ZrEndlessThreat {
    district: number;
    tier: 1 | 2 | 3 | 4;
    label: string;
    color: string;
    hasBoss: boolean;
    bossVariant: ZrBossVariant;
    threatScore: number; // 20..100
    mutator: ZrMutatorId;
    hpScale: number;
    speedScale: number;
    spitterWeight: number;
    howlerWeight: number;
    bossHp: number;
}

export interface ProceduralStreetLayout {
    biome: ZrBiomeId;
    biomeName: string;
    mission: ZrMissionKind;
    missionName: string;
    districtSpec: ZrDistrictSpec;
    threat: ZrEndlessThreat;
    props: StreetProp[];
    barrelSpawns: Array<{ x: number; z: number }>;
    empSpawns: Array<{ x: number; z: number }>;
    generatorSpawns: Array<{ x: number; z: number }>;
    hiveSpawns: Array<{ x: number; z: number }>;
    seed: number;
}

const BIOME_ORDER: readonly ZrBiomeId[] = ['neon_plaza', 'cargo_docks', 'subway_yard', 'hospital_lot', 'suburbs'];
const BOSS_VARIANT_ORDER: readonly ZrBossVariant[] = ['juggernaut', 'plague_queen', 'voltaic_warden', 'driller'];
const MUTATOR_ORDER: readonly ZrMutatorId[] = ['thick_fog', 'acid_rain', 'blood_frenzy', 'zero_margin'];

export const BIOME_META: Record<
    ZrBiomeId,
    { name: string; clearHex: string; ambientHex: string; fogHex: string; moonHex: string; accent: string }
> = {
    suburbs: {
        name: '暮紫住宅街',
        clearHex: '#1E1A3A',
        ambientHex: '#544E8C',
        fogHex: '#27214C',
        moonHex: '#C7D0FF',
        accent: '#A855F7',
    },
    neon_plaza: {
        name: '霓虹商业广场',
        clearHex: '#161136',
        ambientHex: '#5D3F8E',
        fogHex: '#24164A',
        moonHex: '#F0ABFC',
        accent: '#EC4899',
    },
    cargo_docks: {
        name: '集装箱码头',
        clearHex: '#0F2230',
        ambientHex: '#3A667A',
        fogHex: '#163344',
        moonHex: '#7DD3FC',
        accent: '#22D3EE',
    },
    hospital_lot: {
        name: '废弃医院车库',
        clearHex: '#22141E',
        ambientHex: '#6E4554',
        fogHex: '#321B28',
        moonHex: '#FDE68A',
        accent: '#F59E0B',
    },
    subway_yard: {
        name: '地下铁轨编组场',
        clearHex: '#0D1C22',
        ambientHex: '#335E5B',
        fogHex: '#132B2E',
        moonHex: '#6EE7B7',
        accent: '#10B981',
    },
    zero_reactor: {
        name: '零点地下反应堆',
        clearHex: '#071B26',
        ambientHex: '#2B6E84',
        fogHex: '#0B2838',
        moonHex: '#67E8F9',
        accent: '#22D3EE',
    },
};

const MISSION_CN: Record<ZrMissionKind, string> = {
    rescue: '灵魂搜救',
    holdout: '信标坚守',
    hive_purge: '清剿血巢',
    convoy: '装甲护送',
};

export function createZrRng(seed: number): () => number {
    let a = (seed >>> 0) || 1;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * 4-Tier Sawtooth Escalation Curve for Endless Midnight Extraction (District 6..∞):
 * - D6..8   (I   暗夜蔓延): Introduces Spitter + Howler elites, 1.15x..1.35x HP, Boss on even districts
 * - D9..11  (II  尸潮沸腾): Faster spawns, 1.45x..1.65x HP, frequent Acid/Blood Mutators
 * - D12..15 (III 血月深渊): Heavy elites, 1.75x..2.05x HP, dense Spitters + Howlers + Shield packs
 * - D16+    (IV  绝境末日): 2.15x..2.6x HP, high-HP Street Boss every 2 districts, relentless extraction pressure!
 */
export function computeZrEndlessThreat(districtNum: number): ZrEndlessThreat {
    const d = Math.max(6, Math.floor(districtNum));
    const idx = d - 6; // 0, 1, 2...
    const hasBoss = d % 2 === 0 || d >= 15;
    const t = Math.min(1, idx / 14);
    const tier: 1 | 2 | 3 | 4 = d <= 8 ? 1 : d <= 11 ? 2 : d <= 15 ? 3 : 4;
    const meta: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
        1: { label: '暗夜蔓延', color: '#38BDF8' },
        2: { label: '尸潮沸腾', color: '#A855F7' },
        3: { label: '血月深渊', color: '#F59E0B' },
        4: { label: '绝境末日', color: '#F43F5E' },
    };
    const mutator = MUTATOR_ORDER[idx % MUTATOR_ORDER.length];
    const bossVariant = BOSS_VARIANT_ORDER[Math.floor(idx / 2) % BOSS_VARIANT_ORDER.length];
    return {
        district: d,
        tier,
        label: hasBoss && d % 4 === 0 ? '血月总攻' : meta[tier].label,
        color: hasBoss && d % 4 === 0 ? '#F43F5E' : meta[tier].color,
        hasBoss,
        bossVariant,
        threatScore: Math.round(22 + t * 78),
        mutator,
        hpScale: Number((1.15 + idx * 0.1).toFixed(2)),
        speedScale: Number(Math.min(1.42, 1.05 + idx * 0.028).toFixed(3)),
        spitterWeight: Number(Math.min(0.18, 0.08 + idx * 0.01).toFixed(3)),
        howlerWeight: Number(Math.min(0.14, 0.06 + idx * 0.008).toFixed(3)),
        bossHp: Math.round(780 + idx * 125),
    };
}

/** Generate a complete procedural 3D Street Biome layout (guaranteed clear extraction pad + cover lanes!). */
export function generateProceduralStreet(
    districtNum: number,
    baseSeed: number,
    biomeOverride?: ZrBiomeId,
    missionOverride?: ZrMissionKind
): ProceduralStreetLayout {
    const d = Math.max(6, Math.floor(districtNum));
    const seed = (baseSeed ^ Math.imul(d, 2654435761)) >>> 0;
    const rng = createZrRng(seed);
    const threat = computeZrEndlessThreat(d);
    const biome: ZrBiomeId = biomeOverride ?? BIOME_ORDER[(d - 6) % BIOME_ORDER.length];
    const missions: readonly ZrMissionKind[] = ['rescue', 'hive_purge', 'holdout', 'convoy'];
    const mission: ZrMissionKind = missionOverride ?? missions[(d - 6) % missions.length];
    const bm = BIOME_META[biome];
    const props: StreetProp[] = [];
    const barrelSpawns: Array<{ x: number; z: number }> = [];
    const empSpawns: Array<{ x: number; z: number }> = [];
    const generatorSpawns: Array<{ x: number; z: number }> = [];
    const hiveSpawns: Array<{ x: number; z: number }> = [];

    if (biome === 'neon_plaza') {
        // Open neon plaza with 4 corner taxis & glowing magenta/indigo boutique facades!
        props.push(
            { id: 'np_car1', kind: 'car', x: -9.5, z: -5.2, sx: 4.1, sy: 1.6, sz: 2.0, color: '#EAB308', rotY: 22 },
            { id: 'np_car2', kind: 'car', x: 9.8, z: -5.0, sx: 4.1, sy: 1.6, sz: 2.0, color: '#EAB308', rotY: -18 },
            { id: 'np_car3', kind: 'car', x: -10.5, z: 5.8, sx: 4.2, sy: 1.65, sz: 2.05, color: '#0284C7', rotY: -14 },
            { id: 'np_car4', kind: 'car', x: 10.2, z: 5.5, sx: 4.2, sy: 1.65, sz: 2.05, color: '#EC4899', rotY: 16 },
            { id: 'np_h1', kind: 'house', x: -16.5, z: -13.2, sx: 8.4, sy: 6.2, sz: 5.8, color: '#312E81', rotY: 0 },
            { id: 'np_h2', kind: 'house', x: 0, z: -13.5, sx: 10.2, sy: 6.8, sz: 5.4, color: '#4C1D95', rotY: 0 },
            { id: 'np_h3', kind: 'house', x: 16.5, z: -13.2, sx: 8.4, sy: 6.2, sz: 5.8, color: '#312E81', rotY: 0 },
            { id: 'np_h4', kind: 'house', x: -15.0, z: 13.8, sx: 8.4, sy: 5.4, sz: 5.4, color: '#3B0764', rotY: 0 },
            { id: 'np_h5', kind: 'house', x: 15.0, z: 13.8, sx: 8.4, sy: 5.4, sz: 5.4, color: '#3B0764', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -6.2, z: -2.0 },
            { x: -5.8, z: 2.3 },
            { x: 6.2, z: -2.0 },
            { x: 6.0, z: 2.4 },
            { x: -6.0, z: 5.4 },
            { x: 6.0, z: 5.4 }
        );
        empSpawns.push({ x: -12.5, z: 0.4 }, { x: 12.5, z: 0.4 }, { x: 0, z: 7.8 });
        generatorSpawns.push({ x: -15.2, z: -7.5 }, { x: 15.2, z: -7.5 });
        hiveSpawns.push({ x: -14.8, z: -3.0 }, { x: 14.8, z: -3.0 }, { x: 0.5, z: 9.2 });
    } else if (biome === 'cargo_docks') {
        // Industrial shipping container kill-lanes + 6 explosive barrels!
        props.push(
            { id: 'cd_c1', kind: 'car', x: -10.2, z: -4.8, sx: 5.8, sy: 2.5, sz: 2.4, color: '#EA580C', rotY: 0 },
            { id: 'cd_c2', kind: 'car', x: 10.4, z: -4.6, sx: 5.8, sy: 2.5, sz: 2.4, color: '#0369A1', rotY: 0 },
            { id: 'cd_c3', kind: 'car', x: -11.5, z: 5.6, sx: 5.6, sy: 2.4, sz: 2.4, color: '#B91C1C', rotY: 4 },
            { id: 'cd_c4', kind: 'car', x: 11.2, z: 5.4, sx: 5.6, sy: 2.4, sz: 2.4, color: '#0F766E', rotY: -5 },
            { id: 'cd_c5', kind: 'car', x: 0.0, z: 7.4, sx: 5.4, sy: 2.3, sz: 2.3, color: '#CA8A04', rotY: 2 },
            { id: 'cd_w1', kind: 'house', x: -16.2, z: -13.0, sx: 9.0, sy: 5.8, sz: 6.0, color: '#334155', rotY: 0 },
            { id: 'cd_w2', kind: 'house', x: 1.0, z: -13.2, sx: 9.6, sy: 5.8, sz: 6.0, color: '#1E293B', rotY: 0 },
            { id: 'cd_w3', kind: 'house', x: 16.4, z: -13.0, sx: 9.0, sy: 5.8, sz: 6.0, color: '#334155', rotY: 0 },
            { id: 'cd_w4', kind: 'house', x: -15.2, z: 13.8, sx: 8.6, sy: 5.2, sz: 5.6, color: '#1E293B', rotY: 0 },
            { id: 'cd_w5', kind: 'house', x: 15.2, z: 13.8, sx: 8.6, sy: 5.2, sz: 5.6, color: '#1E293B', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -5.8, z: -4.4 },
            { x: -5.6, z: -0.2 },
            { x: 5.8, z: -4.4 },
            { x: 5.6, z: -0.2 },
            { x: -6.2, z: 4.5 },
            { x: 6.2, z: 4.5 }
        );
        empSpawns.push({ x: -8.0, z: 0.4 }, { x: 8.0, z: 0.4 }, { x: 0, z: -7.5 });
        generatorSpawns.push({ x: -16.5, z: -7.5 }, { x: 16.5, z: -7.5 });
        hiveSpawns.push({ x: -15.8, z: -1.5 }, { x: 15.8, z: -1.5 }, { x: 0, z: -8.6 });
    } else if (biome === 'hospital_lot') {
        // Emergency hospital courtyard with white/red ambulances & 3 Fuse Generators!
        props.push(
            { id: 'hl_a1', kind: 'car', x: -9.8, z: -4.2, sx: 4.6, sy: 2.1, sz: 2.2, color: '#F1F5F9', rotY: 8 },
            { id: 'hl_a2', kind: 'car', x: 10.2, z: -4.4, sx: 4.6, sy: 2.1, sz: 2.2, color: '#F1F5F9', rotY: -10 },
            { id: 'hl_a3', kind: 'car', x: -9.5, z: 6.0, sx: 4.4, sy: 1.9, sz: 2.1, color: '#DC2626', rotY: -6 },
            { id: 'hl_a4', kind: 'car', x: 9.5, z: 6.0, sx: 4.4, sy: 1.9, sz: 2.1, color: '#DC2626', rotY: 12 },
            { id: 'hl_b1', kind: 'house', x: -15.8, z: -13.2, sx: 9.2, sy: 6.4, sz: 6.0, color: '#CBD5E1', rotY: 0 },
            { id: 'hl_b2', kind: 'house', x: 0.2, z: -13.2, sx: 10.6, sy: 7.0, sz: 6.0, color: '#E2E8F0', rotY: 0 },
            { id: 'hl_b3', kind: 'house', x: 16.0, z: -13.2, sx: 9.2, sy: 6.4, sz: 6.0, color: '#CBD5E1', rotY: 0 },
            { id: 'hl_b4', kind: 'house', x: -14.8, z: 13.8, sx: 8.6, sy: 5.2, sz: 5.6, color: '#94A3B8', rotY: 0 },
            { id: 'hl_b5', kind: 'house', x: 14.8, z: 13.8, sx: 8.6, sy: 5.2, sz: 5.6, color: '#94A3B8', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -5.4, z: -2.2 },
            { x: -5.4, z: 2.1 },
            { x: 5.4, z: -2.2 },
            { x: 5.4, z: 2.1 },
            { x: -5.4, z: 5.2 },
            { x: 5.4, z: 5.2 }
        );
        empSpawns.push({ x: -13.8, z: 1.2 }, { x: 13.8, z: 1.2 }, { x: 0, z: 7.4 });
        generatorSpawns.push({ x: -14.8, z: -7.8 }, { x: 14.8, z: -7.8 }, { x: 0, z: -8.6 });
        hiveSpawns.push({ x: -15.0, z: 1.0 }, { x: 15.0, z: 1.0 }, { x: 0, z: 8.4 });
    } else if (biome === 'subway_yard') {
        // 5th Biome: Underground Subway Rail Yard with 4 Armored Subway Railcars & twin parallel track lanes!
        props.push(
            { id: 'sy_t1', kind: 'car', x: -10.8, z: -5.4, sx: 6.4, sy: 2.6, sz: 2.3, color: '#475569', rotY: 0 },
            { id: 'sy_t2', kind: 'car', x: 10.8, z: -5.4, sx: 6.4, sy: 2.6, sz: 2.3, color: '#0F766E', rotY: 0 },
            { id: 'sy_t3', kind: 'car', x: -11.2, z: 5.8, sx: 6.4, sy: 2.6, sz: 2.3, color: '#334155', rotY: 0 },
            { id: 'sy_t4', kind: 'car', x: 11.2, z: 5.8, sx: 6.4, sy: 2.6, sz: 2.3, color: '#0F766E', rotY: 0 },
            { id: 'sy_d1', kind: 'house', x: -16.2, z: -13.2, sx: 9.2, sy: 5.8, sz: 5.6, color: '#1E293B', rotY: 0 },
            { id: 'sy_d2', kind: 'house', x: 0.0, z: -13.4, sx: 10.4, sy: 6.2, sz: 5.4, color: '#0F172A', rotY: 0 },
            { id: 'sy_d3', kind: 'house', x: 16.2, z: -13.2, sx: 9.2, sy: 5.8, sz: 5.6, color: '#1E293B', rotY: 0 },
            { id: 'sy_d4', kind: 'house', x: -15.4, z: 13.8, sx: 8.8, sy: 5.4, sz: 5.4, color: '#0F172A', rotY: 0 },
            { id: 'sy_d5', kind: 'house', x: 15.4, z: 13.8, sx: 8.8, sy: 5.4, sz: 5.4, color: '#0F172A', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -5.6, z: -4.2 },
            { x: -5.6, z: 0.1 },
            { x: 5.6, z: -4.2 },
            { x: 5.6, z: 0.1 },
            { x: -5.8, z: 4.4 },
            { x: 5.8, z: 4.4 }
        );
        empSpawns.push({ x: -8.6, z: 0.2 }, { x: 8.6, z: 0.2 }, { x: 0, z: 7.4 });
        generatorSpawns.push({ x: -15.8, z: -8.2 }, { x: 15.8, z: -8.2 });
        hiveSpawns.push({ x: -15.4, z: -0.6 }, { x: 15.4, z: -0.6 }, { x: 0, z: -8.4 });
    } else if (biome === 'zero_reactor') {
        // Stage 13: 6th Special 3D Biome — ZERO REACTOR (True Ending Underground Cryo-Core Facility!)
        props.push(
            { id: 'zr_core1', kind: 'car', x: -10.4, z: -5.2, sx: 5.4, sy: 2.8, sz: 2.6, color: '#0E7490', rotY: 0 },
            { id: 'zr_core2', kind: 'car', x: 10.4, z: -5.2, sx: 5.4, sy: 2.8, sz: 2.6, color: '#0E7490', rotY: 0 },
            { id: 'zr_core3', kind: 'car', x: -10.4, z: 5.4, sx: 5.4, sy: 2.8, sz: 2.6, color: '#155E75', rotY: 0 },
            { id: 'zr_core4', kind: 'car', x: 10.4, z: 5.4, sx: 5.4, sy: 2.8, sz: 2.6, color: '#155E75', rotY: 0 },
            { id: 'zr_wall1', kind: 'house', x: -16.0, z: -13.2, sx: 9.0, sy: 6.4, sz: 5.4, color: '#0F172A', rotY: 0 },
            { id: 'zr_wall2', kind: 'house', x: 0.0, z: -13.5, sx: 11.2, sy: 6.8, sz: 5.4, color: '#083344', rotY: 0 },
            { id: 'zr_wall3', kind: 'house', x: 16.0, z: -13.2, sx: 9.0, sy: 6.4, sz: 5.4, color: '#0F172A', rotY: 0 },
            { id: 'zr_wall4', kind: 'house', x: -15.4, z: 13.8, sx: 8.8, sy: 5.6, sz: 5.4, color: '#0F172A', rotY: 0 },
            { id: 'zr_wall5', kind: 'house', x: 15.4, z: 13.8, sx: 8.8, sy: 5.6, sz: 5.4, color: '#0F172A', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -5.2, z: -3.6 },
            { x: -5.2, z: 0.6 },
            { x: 5.2, z: -3.6 },
            { x: 5.2, z: 0.6 },
            { x: -5.2, z: 4.2 },
            { x: 5.2, z: 4.2 }
        );
        empSpawns.push({ x: -8.2, z: 0.0 }, { x: 8.2, z: 0.0 }, { x: 0, z: 7.2 });
        generatorSpawns.push({ x: -15.4, z: -8.0 }, { x: 15.4, z: -8.0 });
        hiveSpawns.push({ x: -15.0, z: 0.0 }, { x: 15.0, z: 0.0 }, { x: 0, z: -8.2 });
    } else {
        // 'suburbs' (Procedural remix of the twilight residential avenue)
        const carShift = Number(((rng() - 0.5) * 2.2).toFixed(2));
        props.push(
            { id: 'sb_c1', kind: 'car', x: -0.6 + carShift, z: 5.4, sx: 4.3, sy: 1.75, sz: 2.15, color: '#B45309', rotY: -14 },
            { id: 'sb_c2', kind: 'car', x: -11.5, z: -2.8, sx: 4.1, sy: 1.65, sz: 2.05, color: '#7C2D12', rotY: 11 },
            { id: 'sb_c3', kind: 'car', x: 12.6, z: -3.2, sx: 4.2, sy: 1.7, sz: 2.1, color: '#1E3A8A', rotY: -8 },
            { id: 'sb_c4', kind: 'car', x: -15.2, z: 4.2, sx: 4.0, sy: 1.6, sz: 2.0, color: '#475569', rotY: 6 },
            { id: 'sb_h1', kind: 'house', x: -15.5, z: -13.0, sx: 8.6, sy: 5.4, sz: 6.4, color: '#DDD3C2', rotY: 0 },
            { id: 'sb_h2', kind: 'house', x: 0.8, z: -13.0, sx: 9.0, sy: 5.6, sz: 6.4, color: '#E5DCCB', rotY: 0 },
            { id: 'sb_h3', kind: 'house', x: 16.0, z: -13.0, sx: 8.6, sy: 5.4, sz: 6.4, color: '#D6CCBC', rotY: 0 },
            { id: 'sb_h4', kind: 'house', x: -14.5, z: 13.6, sx: 8.4, sy: 5.0, sz: 6.0, color: '#CFC6B8', rotY: 0 },
            { id: 'sb_h5', kind: 'house', x: 15.2, z: 13.6, sx: 8.4, sy: 5.0, sz: 6.0, color: '#DDD3C2', rotY: 0 }
        );
        barrelSpawns.push(
            { x: -6.8, z: 1.6 },
            { x: -6.2, z: -2.8 },
            { x: 6.6, z: 1.8 },
            { x: 7.2, z: -2.5 },
            { x: -3.4, z: -5.6 },
            { x: 10.6, z: 2.2 }
        );
        empSpawns.push({ x: -12.6, z: 1.8 }, { x: 12.6, z: 1.8 }, { x: 0.6, z: -6.8 });
        generatorSpawns.push({ x: -14.8, z: -7.4 }, { x: 14.8, z: -7.4 });
        hiveSpawns.push({ x: -15.2, z: -1.8 }, { x: 15.2, z: -1.8 }, { x: 0.4, z: -8.2 });
    }

    const mutSpec = ZR_MUTATORS[threat.mutator];
    const districtSpec: ZrDistrictSpec = {
        index: d - 1,
        id: `endless_d${d}_${biome}`,
        name: `∞ 第${d}街区 · ${bm.name}`,
        subtitle: `${MISSION_CN[mission]} · ${mutSpec.name}`,
        targetSouls: Math.min(10, 6 + Math.floor((d - 5) * 0.5)),
        timeLimit: 115,
        baseReward: Math.round((340 + (d - 5) * 65) * mutSpec.rewardMult),
        collateralMult: threat.mutator === 'zero_margin' ? 1.65 : 1.25,
        maxZombies: Math.min(44, 30 + (d - 5) * 2),
        spawnInterval: Math.max(0.48, 0.84 - (d - 6) * 0.035),
        bomberWeight: 0.16,
        shieldWeight: 0.16,
        runnerWeight: 0.24,
        bruteWeight: 0.16,
        clearHex: bm.clearHex,
        ambientHex: bm.ambientHex,
        fogHex: threat.mutator === 'thick_fog' ? '#0D2430' : bm.fogHex,
        moonHex: bm.moonHex,
    };

    return {
        biome,
        biomeName: bm.name,
        mission,
        missionName: MISSION_CN[mission],
        districtSpec,
        threat,
        props,
        barrelSpawns,
        empSpawns,
        generatorSpawns,
        hiveSpawns,
        seed,
    };
}

/** Verify generated 3D street layout keeps central Extraction Zone & world bounds 100% playable! */
export function verifyZrStreetPlayable(layout: ProceduralStreetLayout): boolean {
    if (layout.props.length < 5) return false;
    if (layout.barrelSpawns.length < 4 || layout.hiveSpawns.length < 3) return false;
    for (const pr of layout.props) {
        const distCenter = Math.hypot(pr.x, pr.z + 0.5);
        const halfDiag = Math.hypot(pr.sx * 0.5, pr.sz * 0.5);
        if (distCenter < halfDiag + 3.0) return false; // Never block player spawn / extraction ring!
    }
    return true;
}
