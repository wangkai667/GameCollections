#!/usr/bin/env node
/**
 * Builds all 6 MVP games' 1280x720 backdrops and chroma-keyed transparent PNG sprite assets
 * from the generated concept-matched art sheets using our native Swift CoreGraphics tool.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const BRAIN = '/Users/kaiwang/.gemini/antigravity-cli/brain/8f1b0761-9f67-4cd2-b046-d84913fa8c96';
const SWIFT_TOOL = path.join(ROOT, 'scripts', 'cutout-sprites.swift');

const JOBS = [
  {
    id: 'pachinko-rogue',
    backdrop: `${BRAIN}/stage_backdrop_clean_v2_1795840636944.jpg`,
    sheet: `${BRAIN}/pachinko_roguelike_spritesheet_v2_1795840657721.jpg`,
    mode: 'magenta',
    maxSize: 240,
    rects: [
      'hero:0.00,0.00,0.22,0.50',
      'golem:0.22,0.00,0.55,0.50',
      'goblin:0.55,0.00,0.75,0.50',
      'cannon:0.76,0.00,1.00,0.50',
      'crystal:0.00,0.52,0.22,1.00',
      'bomb:0.24,0.52,0.48,1.00',
      'fire_orb:0.50,0.52,0.74,1.00',
      'lightning_orb:0.76,0.52,1.00,1.00',
    ],
  },
  {
    id: 'backpack-forge',
    backdrop: `${BRAIN}/clean_game_stage_backdrop_1795840614050.jpg`,
    sheet: `${BRAIN}/game_sprite_sheet_1795840620809.jpg`,
    mode: 'magenta',
    maxSize: 240,
    rects: [
      'knight:0.00,0.00,0.26,0.48',
      'slime:0.27,0.05,0.43,0.45',
      'skeleton:0.43,0.00,0.65,0.47',
      'flame_sword:0.68,0.00,0.82,0.47',
      'ice_staff:0.03,0.48,0.27,0.95',
      'crossbow:0.25,0.52,0.45,0.96',
      'gear:0.46,0.47,0.62,0.70',
      'potion_green:0.67,0.47,0.82,0.70',
      'ruby:0.85,0.46,0.97,0.70',
      'buckler:0.47,0.70,0.64,0.97',
      'dagger:0.68,0.70,0.84,0.97',
      'potion_blue:0.84,0.70,0.98,0.97',
    ],
  },
  {
    id: 'kingdom-defense',
    backdrop: `${BRAIN}/kingdom_defense_clean_map_backdrop_1795840619595.jpg`,
    sheet: `${BRAIN}/kingdom_td_spritesheet_v2_1795840645395.jpg`,
    mode: 'magenta',
    maxSize: 240,
    rects: [
      'hero_rider:0.00,0.00,0.26,0.50',
      'archer_tower:0.26,0.00,0.48,0.51',
      'windmill:0.50,0.00,0.74,0.50',
      'cottage:0.75,0.00,1.00,0.50',
      'raider:0.00,0.51,0.25,1.00',
      'brute:0.26,0.51,0.53,1.00',
      'portal:0.53,0.51,0.73,1.00',
      'coin_badge:0.75,0.52,1.00,1.00',
    ],
  },
  {
    id: 'grid-tactics',
    backdrop: `${BRAIN}/arena_backdrop_empty_1795840616255.jpg`,
    sheet: `${BRAIN}/tactics_spritesheet_clean_1795840642737.jpg`,
    mode: 'green',
    maxSize: 240,
    rects: [
      'mech_blue:0.00,0.00,0.28,0.50',
      'mech_gold:0.28,0.00,0.52,0.50',
      'mech_teal:0.53,0.00,0.76,0.50',
      'bug:0.75,0.00,1.00,0.50',
      'barrel:0.04,0.50,0.26,1.00',
      'skill_fist:0.29,0.50,0.51,1.00',
      'skill_missile:0.53,0.50,0.75,1.00',
      'skill_hook:0.76,0.50,0.98,1.00',
    ],
  },
  {
    id: 'dice-multiplier',
    backdrop: `${BRAIN}/emerald_velvet_table_backdrop_1795840616072.jpg`,
    sheet: `${BRAIN}/dice_roguelike_spritesheet_v3_1795840682643.jpg`,
    mode: 'magenta',
    maxSize: 280,
    rects: [
      'card_boss:0.01,0.00,0.235,0.49',
      'card_sword:0.235,0.00,0.43,0.49',
      'card_book:0.43,0.00,0.62,0.49',
      'card_staff:0.62,0.00,0.805,0.49',
      'die_fire:0.04,0.49,0.22,0.72',
      'die_ice:0.24,0.49,0.42,0.72',
      'die_gold:0.44,0.49,0.61,0.72',
      'relic_crown:0.81,0.02,0.99,0.34',
      'relic_hourglass:0.04,0.72,0.22,0.99',
      'relic_moon:0.42,0.72,0.61,0.99',
      'relic_flame:0.62,0.72,0.80,0.99',
      'relic_eye:0.80,0.72,0.99,0.99',
    ],
  },
  {
    id: 'arena-survivor',
    backdrop: `${BRAIN}/arena_backdrop_empty_clean_1795840644647.jpg`,
    sheet: `${BRAIN}/arena_survivor_sprite_sheet_clean_1795840653953.jpg`,
    mode: 'magenta',
    maxSize: 220,
    rects: [
      'knight:0.02,0.00,0.25,0.36',
      'minotaur:0.25,0.00,0.51,0.38',
      'slime:0.51,0.02,0.74,0.35',
      'sniper:0.76,0.00,0.99,0.38',
      'katana:0.01,0.37,0.26,0.62',
      'smg:0.26,0.37,0.50,0.64',
      'ice_staff:0.50,0.37,0.75,0.64',
      'shotgun:0.75,0.38,0.99,0.64',
      'sawblade:0.02,0.65,0.24,0.97',
      'tesla:0.28,0.64,0.46,0.98',
      'xp_gem:0.53,0.66,0.70,0.97',
      'gold_coin:0.77,0.66,0.97,0.97',
    ],
  },
];

// Pre-compile swift tool once for blazing speed (module cache inside /tmp for sandbox safety)!
const binPath = '/tmp/cutout-sprites-bin';
console.log('[build-mvp-assets] Compiling Swift CoreGraphics sprite extractor...');
execFileSync('swiftc', ['-O', '-module-cache-path', '/tmp/swift-mod-cache', SWIFT_TOOL, '-o', binPath], {
  stdio: 'inherit',
  env: { ...process.env, CLANG_MODULE_CACHE_PATH: '/tmp/swift-mod-cache', TMPDIR: '/tmp' },
});

for (const job of JOBS) {
  const texDir = path.join(ROOT, 'projects', job.id, 'assets', 'textures');
  console.log(`\n[build-mvp-assets] === ${job.id} ===`);
  execFileSync(binPath, ['backdrop', job.backdrop, path.join(texDir, 'backdrop.jpg'), '1280', '720', '0.86'], {
    stdio: 'inherit',
  });
  execFileSync(binPath, ['rects', job.sheet, texDir, job.mode, String(job.maxSize), job.rects.join(';')], {
    stdio: 'inherit',
  });
}

console.log('\n[build-mvp-assets] All 6 MVP games HD backdrops + 60 transparent sprites extracted cleanly!');
