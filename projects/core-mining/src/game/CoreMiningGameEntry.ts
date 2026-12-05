import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import {
    ActiveIncrementalEntry,
    IHarvestWorld,
} from '../incremental/core/ActiveIncrementalEntry';
import {
    CORE_MINING_BASE_STATS,
    CORE_MINING_RELICS,
    CORE_MINING_SKILL_NODES,
    CORE_MINING_THEME,
    CORE_MINING_ZONES,
} from './configs/CoreMiningConfig';
import { CoreMiningWorldView } from './views/CoreMiningWorldView';

export class CoreMiningGameEntry extends ActiveIncrementalEntry {
    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(
            stageRoot,
            adapter,
            CORE_MINING_THEME,
            CORE_MINING_SKILL_NODES,
            CORE_MINING_BASE_STATS,
            CORE_MINING_RELICS,
            CORE_MINING_ZONES,
            'mining'
        );
    }

    protected override getTextureManifest(): Record<string, string> {
        return {
            bg_arena: 'assets/textures/bg_arena.jpg',
            bg_zone_1: 'assets/textures/bg_zone_1.jpg',
            bg_zone_2: 'assets/textures/bg_zone_2.jpg',
            bg_zone_3: 'assets/textures/bg_zone_3.jpg',
            bg_starmap: 'assets/textures/bg_starmap.jpg',
            ore_amber: 'assets/textures/ore_amber.png',
            ore_cyan: 'assets/textures/ore_cyan.png',
            ore_purple: 'assets/textures/ore_purple.png',
            ore_crimson: 'assets/textures/ore_crimson.png',
            ore_gas: 'assets/textures/ore_gas.png',
            ore_cryo: 'assets/textures/ore_cryo.png',
            drone_laser: 'assets/textures/drone_laser.png',
            drone_bomber: 'assets/textures/drone_bomber.png',
            drone_saw: 'assets/textures/drone_saw.png',
            drill_turret: 'assets/textures/drill_turret.png',
            beetle: 'assets/textures/beetle.png',
            boss_core: 'assets/textures/boss_core.png',
            boss_core_mythic: 'assets/textures/boss_core_mythic.png',
            boss_plate: 'assets/textures/boss_plate.png',
            vfx_blast: 'assets/textures/vfx_blast.png',
            vfx_domain: 'assets/textures/vfx_domain.png',
            vfx_glow: 'assets/textures/vfx_glow.png',
            cube: 'assets/textures/cube.png',
        };
    }

    protected override createWorld(): IHarvestWorld {
        return new CoreMiningWorldView(this.audio, this.floatTexts, this.shake, this.time, this.textures);
    }
}
