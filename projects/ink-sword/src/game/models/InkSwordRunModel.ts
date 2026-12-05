import { ComputedStats } from '../../incremental/models/IncrementalTypes';

export type InkBlockKind = 'ink' | 'gold_seal' | 'heavy_ink' | 'thunder_rune' | 'chrono_stone';

export interface InkBlockSpawnSpec {
    gx: number;
    gy: number;
    kind: InkBlockKind;
    hp: number;
    primaryValue: number;
    secondaryValue: number;
    rareChance: number;
}

export interface BaguaBossSpec {
    tier: number;
    name: string;
    coreMaxHp: number;
    talismanCount: number;
    talismanHp: number;
    shieldRadius: number;
    orbitSpeed: number;
    shieldMitigation: number;
    regenPerSecWhileShielded: number;
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
}

const BOSS_ARCHETYPES = [
    { name: '八卦墨石阵眼', talismanCount: 4, orbitSpeed: 0.92, shieldMitigation: 0.28, regenRatio: 0, hpMult: 1.0 },
    { name: '赤霄剑冢巨碑', talismanCount: 5, orbitSpeed: 1.25, shieldMitigation: 0.22, regenRatio: 0, hpMult: 8.0 },
    { name: '九幽玄墨魔莲', talismanCount: 6, orbitSpeed: -1.15, shieldMitigation: 0.18, regenRatio: 0.015, hpMult: 64.0 },
    { name: '太虚星盘古印', talismanCount: 7, orbitSpeed: 1.55, shieldMitigation: 0.15, regenRatio: 0.02, hpMult: 520.0 },
    { name: '混沌天道阵核', talismanCount: 8, orbitSpeed: -1.75, shieldMitigation: 0.12, regenRatio: 0.025, hpMult: 4200.0 },
    { name: '紫霄天劫雷鼎', talismanCount: 8, orbitSpeed: 2.05, shieldMitigation: 0.1, regenRatio: 0.028, hpMult: 28000.0 },
    { name: '无极归墟剑渊', talismanCount: 9, orbitSpeed: -2.25, shieldMitigation: 0.09, regenRatio: 0.03, hpMult: 180000.0 },
    { name: '鸿蒙大罗天印', talismanCount: 10, orbitSpeed: 2.5, shieldMitigation: 0.08, regenRatio: 0.032, hpMult: 1200000.0 },
];

/**
 * Pure TS level & 5-Stage Boss generator for Ink Sword (zero Laya dependency).
 * Calibrated for smooth 25-run active-incremental progression.
 */
export class InkSwordRunModel {
    public static generateFormation(
        stats: ComputedStats,
        runNumber: number,
        waveIndex: number,
        zoneHpMult = 1,
        zoneRewardMult = 1,
        zoneSpecialBonus = 0
    ): InkBlockSpawnSpec[] {
        const specs: InkBlockSpawnSpec[] = [];
        const stageScale = Math.min(3, Math.floor((runNumber - 1) / 4) + (stats.autoCount >= 10 ? 1 : 0));
        const halfCols = Math.min(6, 2 + stageScale + (waveIndex > 0 ? 1 : 0));
        const halfRows = Math.min(4, 2 + Math.floor(stageScale * 0.7));
        const hpBase =
            (32 + stageScale * 18) *
            Math.pow(1.48, waveIndex) *
            zoneHpMult *
            Math.max(1, stats.prestigeMultiplier * 0.8);
        const waveRewardScale = (1 + waveIndex * 0.45) * zoneRewardMult;

        for (let gy = -halfRows; gy <= halfRows; gy++) {
            for (let gx = -halfCols; gx <= halfCols; gx++) {
                const dist = Math.abs(gx) / (halfCols + 0.4) + Math.abs(gy) / (halfRows + 0.5);
                if (dist > 1.25) continue;
                if (gx === 0 && gy === 0 && waveIndex === 0) continue;

                const roll = Math.random();
                let kind: InkBlockKind = 'ink';
                let hp = hpBase;
                let primaryValue = 2.0 * waveRewardScale;
                let secondaryValue = 0.65 * waveRewardScale;
                let rareChance = 0.015;

                const specialCutoff = 0.055 + zoneSpecialBonus * 0.4;
                if (roll < specialCutoff * 0.55) {
                    kind = 'thunder_rune';
                    hp = hpBase * 1.15;
                    primaryValue = 5.5 * waveRewardScale;
                    secondaryValue = 2.2 * waveRewardScale;
                    rareChance = 0.1;
                } else if (roll < specialCutoff) {
                    kind = 'chrono_stone';
                    hp = hpBase * 1.1;
                    primaryValue = 4.5 * waveRewardScale;
                    secondaryValue = 1.8 * waveRewardScale;
                    rareChance = 0.08;
                } else if (roll < specialCutoff + stats.rareChance) {
                    kind = 'gold_seal';
                    hp = hpBase * 1.6;
                    primaryValue = 7.5 * waveRewardScale;
                    secondaryValue = 2.5 * waveRewardScale;
                    rareChance = 0.16;
                } else if (roll < specialCutoff + stats.rareChance + 0.2 && stageScale >= 1) {
                    kind = 'heavy_ink';
                    hp = hpBase * 2.25;
                    primaryValue = 4.5 * waveRewardScale;
                    secondaryValue = 3.0 * waveRewardScale;
                    rareChance = 0.04;
                }

                specs.push({
                    gx,
                    gy,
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

    public static createBaguaBoss(tier: number): BaguaBossSpec {
        const idx = Math.min(BOSS_ARCHETYPES.length - 1, Math.max(0, tier - 1));
        const extraLoop = Math.max(0, tier - BOSS_ARCHETYPES.length);
        const arch = BOSS_ARCHETYPES[idx];
        const scale = arch.hpMult * Math.pow(4.2, extraLoop);
        const coreMaxHp = Math.round(9500 * scale);
        return {
            tier,
            name: `${arch.name} · T${tier}`,
            coreMaxHp,
            talismanCount: arch.talismanCount,
            talismanHp: Math.round(1800 * scale),
            shieldRadius: 118 + idx * 7,
            orbitSpeed: arch.orbitSpeed,
            shieldMitigation: arch.shieldMitigation,
            regenPerSecWhileShielded: coreMaxHp * arch.regenRatio,
            rewardPrimary: Math.round(380 * Math.pow(2.4, tier - 1)),
            rewardSecondary: Math.round(130 * Math.pow(2.3, tier - 1)),
            rewardRare: 2 + tier,
        };
    }
}
