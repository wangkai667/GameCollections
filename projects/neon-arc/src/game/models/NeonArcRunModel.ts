import { ComputedStats } from '../../incremental/models/IncrementalTypes';

export type NeonNodeKind = 'red_square' | 'green_tri' | 'yellow_star' | 'hex_hub' | 'emp_capacitor' | 'chrono_node';

export interface NeonClusterSpawnSpec {
    nx: number;
    ny: number;
    clusterId: number;
    kind: NeonNodeKind;
    hp: number;
    primaryValue: number;
    secondaryValue: number;
    rareChance: number;
}

export interface MatrixBossSpec {
    tier: number;
    name: string;
    motherMaxHp: number;
    relayCount: number;
    relayHp: number;
    tetherDist: number;
    orbitSpeed: number;
    regenPerSecWhileShielded: number;
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
}

const MATRIX_BOSS_ARCHETYPES = [
    { name: '超载母体 OVERLOAD MATRIX', relayCount: 3, orbitSpeed: 0.38, regenRatio: 0, hpMult: 1.0 },
    { name: '双环矩阵核心 DUAL NEXUS', relayCount: 4, orbitSpeed: -0.62, regenRatio: 0, hpMult: 8.5 },
    { name: '量子防火墙 QUANTUM AEGIS', relayCount: 5, orbitSpeed: 0.85, regenRatio: 0.015, hpMult: 75.0 },
    { name: '神经奇点主脑 NEURAL CORE', relayCount: 6, orbitSpeed: -1.1, regenRatio: 0.02, hpMult: 650.0 },
    { name: '终焉超维母体 OMEGA MATRIX', relayCount: 8, orbitSpeed: 1.35, regenRatio: 0.025, hpMult: 5400.0 },
    { name: '零维量子织网 ZERO WEAVER', relayCount: 8, orbitSpeed: -1.6, regenRatio: 0.028, hpMult: 36000.0 },
    { name: '暗网超算巨脑 DARK KERNEL', relayCount: 9, orbitSpeed: 1.85, regenRatio: 0.03, hpMult: 240000.0 },
    { name: '创世奇点主宰 GENESIS PRIME', relayCount: 10, orbitSpeed: -2.1, regenRatio: 0.032, hpMult: 1600000.0 },
];

/**
 * Pure TS clustered network node & 5-Stage Overload Matrix Boss generator (zero Laya dependency).
 * Calibrated for smooth 25-run active-incremental progression.
 */
export class NeonArcRunModel {
    public static generateNetworkClusters(
        stats: ComputedStats,
        runNumber: number,
        waveIndex: number,
        zoneHpMult = 1,
        zoneRewardMult = 1,
        zoneSpecialBonus = 0
    ): NeonClusterSpawnSpec[] {
        const specs: NeonClusterSpawnSpec[] = [];
        const isEarly = runNumber <= 2 && stats.chainCount <= 1 && waveIndex === 0 && zoneHpMult <= 1;
        if (isEarly) {
            for (let i = 0; i < 16; i++) {
                const a = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
                const rad = 0.14 + Math.random() * 0.22;
                const kind: NeonNodeKind = i === 0 ? 'emp_capacitor' : i === 8 ? 'chrono_node' : i % 3 === 0 ? 'green_tri' : 'red_square';
                specs.push({
                    nx: 0.5 + Math.cos(a) * rad,
                    ny: 0.52 + Math.sin(a) * rad * 0.85,
                    clusterId: i % 3,
                    kind,
                    hp: 26,
                    primaryValue: kind === 'green_tri' ? 1.8 : 3.2,
                    secondaryValue: kind === 'green_tri' ? 2.4 : 0.6,
                    rareChance: 0.025,
                });
            }
            return specs;
        }

        const stage = Math.min(4, Math.floor((runNumber - 1) / 4) + Math.floor(stats.chainCount / 5));
        const clusterCount = Math.min(6, 3 + Math.floor(stage * 0.8));
        const nodesPerCluster = Math.min(11, 5 + stage + (waveIndex > 0 ? 1 : 0));
        const hpBase =
            (32 + stage * 18) *
            Math.pow(1.48, waveIndex) *
            zoneHpMult *
            Math.max(1, stats.prestigeMultiplier * 0.8);
        const waveRewardScale = (1 + waveIndex * 0.45) * zoneRewardMult;

        const anchors = [
            { x: 0.24, y: 0.34 },
            { x: 0.76, y: 0.34 },
            { x: 0.24, y: 0.7 },
            { x: 0.76, y: 0.7 },
            { x: 0.5, y: 0.28 },
            { x: 0.5, y: 0.74 },
        ];

        for (let c = 0; c < clusterCount; c++) {
            const anc = anchors[c % anchors.length];
            const themeKind: NeonNodeKind = c % 3 === 0 ? 'red_square' : c % 3 === 1 ? 'green_tri' : 'yellow_star';

            specs.push({
                nx: anc.x,
                ny: anc.y,
                clusterId: c,
                kind: 'hex_hub',
                hp: Math.round(hpBase * 2.2),
                primaryValue: 7.5 * waveRewardScale,
                secondaryValue: 4.5 * waveRewardScale,
                rareChance: Math.min(0.35, stats.rareChance + 0.08),
            });

            for (let k = 0; k < nodesPerCluster; k++) {
                const a = (Math.PI * 2 * k) / nodesPerCluster + Math.random() * 0.4;
                const dist = 0.045 + Math.random() * 0.085;
                let kind: NeonNodeKind = themeKind;
                const r = Math.random();
                const specCut = 0.06 + zoneSpecialBonus * 0.4;
                if (r < specCut * 0.58) kind = 'emp_capacitor';
                else if (r < specCut) kind = 'chrono_node';
                else if (r < specCut + stats.rareChance * 0.6) kind = 'yellow_star';
                else if (r < 0.48) kind = 'green_tri';
                else kind = 'red_square';

                specs.push({
                    nx: Math.max(0.08, Math.min(0.92, anc.x + Math.cos(a) * dist)),
                    ny: Math.max(0.16, Math.min(0.86, anc.y + Math.sin(a) * dist * 1.15)),
                    clusterId: c,
                    kind,
                    hp: Math.round(kind === 'yellow_star' ? hpBase * 1.55 : hpBase),
                    primaryValue: (kind === 'red_square' ? 3.2 : 2.6) * waveRewardScale,
                    secondaryValue: (kind === 'green_tri' ? 2.8 : 1.0) * waveRewardScale,
                    rareChance: kind === 'yellow_star' ? 0.22 : kind === 'emp_capacitor' ? 0.1 : 0.025,
                });
            }
        }
        return specs;
    }

    public static createMatrixBoss(tier: number): MatrixBossSpec {
        const idx = Math.min(MATRIX_BOSS_ARCHETYPES.length - 1, Math.max(0, tier - 1));
        const extraLoop = Math.max(0, tier - MATRIX_BOSS_ARCHETYPES.length);
        const arch = MATRIX_BOSS_ARCHETYPES[idx];
        const scale = arch.hpMult * Math.pow(4.2, extraLoop);
        const motherMaxHp = Math.round(9800 * scale);
        return {
            tier,
            name: `${arch.name} · v${tier}.0`,
            motherMaxHp,
            relayCount: arch.relayCount,
            relayHp: Math.round(2100 * scale),
            tetherDist: 170 + idx * 6,
            orbitSpeed: arch.orbitSpeed,
            regenPerSecWhileShielded: motherMaxHp * arch.regenRatio,
            rewardPrimary: Math.round(390 * Math.pow(2.4, tier - 1)),
            rewardSecondary: Math.round(150 * Math.pow(2.3, tier - 1)),
            rewardRare: 2 + tier,
        };
    }
}
