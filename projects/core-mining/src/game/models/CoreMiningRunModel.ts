import { ComputedStats } from '../../incremental/models/IncrementalTypes';

export type OreKind = 'amber' | 'cyan' | 'purple' | 'crimson' | 'volatile_gas' | 'cryo_crystal';

export interface HexOreSpawnSpec {
    q: number;
    r: number;
    kind: OreKind;
    hp: number;
    primaryValue: number;
    secondaryValue: number;
    rareChance: number;
}

export interface PrismBossSpec {
    tier: number;
    name: string;
    coreMaxHp: number;
    armorCount: number;
    armorHp: number;
    armorOrbit: number;
    orbitSpeed: number;
    regenPerSecWhileArmored: number;
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
}

const PRISM_BOSS_ARCHETYPES = [
    { name: '浅层棱镜巨核', armorCount: 6, orbitSpeed: 0.55, regenRatio: 0, hpMult: 1.0 },
    { name: '地幔熔晶堡垒', armorCount: 7, orbitSpeed: -0.82, regenRatio: 0, hpMult: 8.0 },
    { name: '玄冰量子矿心', armorCount: 8, orbitSpeed: 0.98, regenRatio: 0.015, hpMult: 64.0 },
    { name: '暗物质重力核', armorCount: 9, orbitSpeed: -1.25, regenRatio: 0.02, hpMult: 520.0 },
    { name: '行星原初赤核', armorCount: 10, orbitSpeed: 1.48, regenRatio: 0.025, hpMult: 4200.0 },
    { name: '绝对零度晶堡', armorCount: 10, orbitSpeed: -1.72, regenRatio: 0.028, hpMult: 28000.0 },
    { name: '奇点塌缩矿母', armorCount: 11, orbitSpeed: 1.95, regenRatio: 0.03, hpMult: 180000.0 },
    { name: '中子星原核体', armorCount: 12, orbitSpeed: -2.2, regenRatio: 0.032, hpMult: 1200000.0 },
];

/**
 * Pure TS honeycomb hex vein & 5-Stage Deep Prism Core Boss generator (zero Laya dependency).
 * Calibrated for smooth 25-run active-incremental progression.
 */
export class CoreMiningRunModel {
    public static generateHoneycombVein(
        stats: ComputedStats,
        runNumber: number,
        depthLayer: number,
        zoneHpMult = 1,
        zoneRewardMult = 1,
        zoneSpecialBonus = 0
    ): HexOreSpawnSpec[] {
        const specs: HexOreSpawnSpec[] = [];
        const stage = Math.min(3, Math.floor((runNumber - 1) / 4) + (stats.autoCount >= 8 ? 1 : 0));
        const ringRadius = Math.min(4, 2 + Math.floor((stage + depthLayer) * 0.6));
        const hpBase =
            (36 + stage * 20) *
            Math.pow(1.48, depthLayer) *
            zoneHpMult *
            Math.max(1, stats.prestigeMultiplier * 0.8);
        const layerRewardScale = (1 + depthLayer * 0.45) * zoneRewardMult;

        for (let q = -ringRadius; q <= ringRadius; q++) {
            const r1 = Math.max(-ringRadius, -q - ringRadius);
            const r2 = Math.min(ringRadius, -q + ringRadius);
            for (let r = r1; r <= r2; r++) {
                const distFromCenter = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
                let kind: OreKind = 'amber';
                let hp = hpBase;
                let primaryValue = 2.2 * layerRewardScale;
                let secondaryValue = 0.45 * layerRewardScale;
                let rareChance = 0.01;

                if (distFromCenter === 0) {
                    kind = 'crimson';
                    hp = hpBase * 2.8;
                    primaryValue = 11 * layerRewardScale;
                    secondaryValue = 5 * layerRewardScale;
                    rareChance = 0.35;
                } else {
                    const roll = Math.random();
                    const specCut = 0.065 + zoneSpecialBonus * 0.4;
                    if (roll < specCut * 0.6) {
                        kind = 'volatile_gas';
                        hp = hpBase * 0.95;
                        primaryValue = 5.5 * layerRewardScale;
                        secondaryValue = 2.2 * layerRewardScale;
                        rareChance = 0.08;
                    } else if (roll < specCut) {
                        kind = 'cryo_crystal';
                        hp = hpBase * 1.1;
                        primaryValue = 4.8 * layerRewardScale;
                        secondaryValue = 3.0 * layerRewardScale;
                        rareChance = 0.08;
                    } else if (roll < specCut + stats.rareChance * 0.35 && stage >= 1) {
                        kind = 'purple';
                        hp = hpBase * 2.0;
                        primaryValue = 6 * layerRewardScale;
                        secondaryValue = 3.2 * layerRewardScale;
                        rareChance = 0.1;
                    } else if (roll < specCut + stats.rareChance + 0.16) {
                        kind = 'cyan';
                        hp = hpBase * 1.45;
                        primaryValue = 2.6 * layerRewardScale;
                        secondaryValue = 2.6 * layerRewardScale;
                        rareChance = 0.03;
                    }
                }

                specs.push({
                    q,
                    r,
                    kind,
                    hp: Math.round(hp),
                    primaryValue,
                    secondaryValue,
                    rareChance,
                });
            }
        }
        return specs;
    }

    public static createPrismBoss(tier: number): PrismBossSpec {
        const idx = Math.min(PRISM_BOSS_ARCHETYPES.length - 1, Math.max(0, tier - 1));
        const extraLoop = Math.max(0, tier - PRISM_BOSS_ARCHETYPES.length);
        const arch = PRISM_BOSS_ARCHETYPES[idx];
        const scale = arch.hpMult * Math.pow(4.2, extraLoop);
        const coreMaxHp = Math.round(11500 * scale);
        return {
            tier,
            name: `${arch.name} · MK-${tier}`,
            coreMaxHp,
            armorCount: arch.armorCount,
            armorHp: Math.round(1500 * scale),
            armorOrbit: 96 + idx * 6,
            orbitSpeed: arch.orbitSpeed,
            regenPerSecWhileArmored: coreMaxHp * arch.regenRatio,
            rewardPrimary: Math.round(400 * Math.pow(2.4, tier - 1)),
            rewardSecondary: Math.round(145 * Math.pow(2.3, tier - 1)),
            rewardRare: 2 + tier,
        };
    }
}
