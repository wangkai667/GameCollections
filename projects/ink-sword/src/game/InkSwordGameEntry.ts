import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import {
    ActiveIncrementalEntry,
    IHarvestWorld,
} from '../incremental/core/ActiveIncrementalEntry';
import {
    INK_SWORD_BASE_STATS,
    INK_SWORD_RELICS,
    INK_SWORD_SKILL_NODES,
    INK_SWORD_THEME,
    INK_SWORD_ZONES,
} from './configs/InkSwordConfig';
import { InkSwordWorldView } from './views/InkSwordWorldView';

export class InkSwordGameEntry extends ActiveIncrementalEntry {
    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(
            stageRoot,
            adapter,
            INK_SWORD_THEME,
            INK_SWORD_SKILL_NODES,
            INK_SWORD_BASE_STATS,
            INK_SWORD_RELICS,
            INK_SWORD_ZONES,
            'guofeng'
        );
    }

    protected override getTextureManifest(): Record<string, string> {
        return {
            bg_arena: 'assets/textures/bg_arena.jpg',
            bg_zone_1: 'assets/textures/bg_zone_1.jpg',
            bg_zone_2: 'assets/textures/bg_zone_2.jpg',
            bg_zone_3: 'assets/textures/bg_zone_3.jpg',
            bg_starmap: 'assets/textures/bg_starmap.jpg',
            block_ink: 'assets/textures/block_ink.png',
            block_gold: 'assets/textures/block_gold.png',
            block_heavy: 'assets/textures/block_heavy.png',
            block_thunder: 'assets/textures/block_thunder.png',
            block_chrono: 'assets/textures/block_chrono.png',
            sword_vermilion: 'assets/textures/sword_vermilion.png',
            sword_ink: 'assets/textures/sword_ink.png',
            sword_phoenix: 'assets/textures/sword_phoenix.png',
            shrine_bell: 'assets/textures/shrine_bell.png',
            sentinel: 'assets/textures/sentinel.png',
            boss_core: 'assets/textures/boss_core.png',
            boss_core_mythic: 'assets/textures/boss_core_mythic.png',
            boss_talisman: 'assets/textures/boss_talisman.png',
            vfx_slash: 'assets/textures/vfx_slash.png',
            vfx_domain: 'assets/textures/vfx_domain.png',
            vfx_glow: 'assets/textures/vfx_glow.png',
            orb: 'assets/textures/orb.png',
        };
    }

    protected override createWorld(): IHarvestWorld {
        return new InkSwordWorldView(this.audio, this.floatTexts, this.shake, this.time, this.textures);
    }
}
