import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import {
    ActiveIncrementalEntry,
    IHarvestWorld,
} from '../incremental/core/ActiveIncrementalEntry';
import {
    NEON_ARC_BASE_STATS,
    NEON_ARC_RELICS,
    NEON_ARC_SKILL_NODES,
    NEON_ARC_THEME,
    NEON_ARC_ZONES,
} from './configs/NeonArcConfig';
import { NeonArcWorldView } from './views/NeonArcWorldView';

export class NeonArcGameEntry extends ActiveIncrementalEntry {
    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(
            stageRoot,
            adapter,
            NEON_ARC_THEME,
            NEON_ARC_SKILL_NODES,
            NEON_ARC_BASE_STATS,
            NEON_ARC_RELICS,
            NEON_ARC_ZONES,
            'neon'
        );
    }

    protected override getTextureManifest(): Record<string, string> {
        return {
            bg_arena: 'assets/textures/bg_arena.jpg',
            bg_zone_1: 'assets/textures/bg_zone_1.jpg',
            bg_zone_2: 'assets/textures/bg_zone_2.jpg',
            bg_zone_3: 'assets/textures/bg_zone_3.jpg',
            bg_starmap: 'assets/textures/bg_starmap.jpg',
            node_red: 'assets/textures/node_red.png',
            node_green: 'assets/textures/node_green.png',
            node_yellow: 'assets/textures/node_yellow.png',
            node_hub: 'assets/textures/node_hub.png',
            node_emp: 'assets/textures/node_emp.png',
            node_chrono: 'assets/textures/node_chrono.png',
            tesla_pylon: 'assets/textures/tesla_pylon.png',
            carrier: 'assets/textures/carrier.png',
            boss_core: 'assets/textures/boss_core.png',
            boss_core_mythic: 'assets/textures/boss_core_mythic.png',
            boss_relay: 'assets/textures/boss_relay.png',
            vfx_spark: 'assets/textures/vfx_spark.png',
            vfx_ring: 'assets/textures/vfx_ring.png',
            vfx_domain: 'assets/textures/vfx_domain.png',
            vfx_glow: 'assets/textures/vfx_glow.png',
            shard: 'assets/textures/shard.png',
        };
    }

    protected override createWorld(): IHarvestWorld {
        return new NeonArcWorldView(this.audio, this.floatTexts, this.shake, this.time, this.textures);
    }
}
