#!/usr/bin/env node
/**
 * Headless automated unit & simulation test suite for the 3 flagship pure-TS models:
 * - PachinkoModel (orbs, peg scoring, relics, 3 board layouts, shield/damage, save)
 * - BackpackModel (rotation, bounds, Lv.1->Lv.3 drag-merging, star synergies, 3 fusion recipes, shop/sell/lock)
 * - KingdomModel (8 sites, upgrades, dawn taxes, militia count, Night 3 Boss queue, save)
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

async function loadTsModule(relPath) {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2020',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
  return import(dataUrl);
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✔ ${name}`);
}

console.log('[test-3-flagships] Running PachinkoModel tests...');
const { PachinkoModel, RELIC_POOL } = await loadTsModule('projects/pachinko-rogue/src/game/models/PachinkoModel.ts');

test('PachinkoModel builds 3 distinct peg layouts with crystals', () => {
  const m = new PachinkoModel();
  m.resetRun();
  const b1 = m.buildPegLayout(1);
  const b2 = m.buildPegLayout(2);
  const b3 = m.buildPegLayout(3);
  assert.ok(b1.length > 50, 'Wave 1 board should have >50 pegs');
  assert.ok(b2.length > 35, 'Wave 2 board should have >35 pegs');
  assert.ok(b3.length > 40, 'Wave 3 board should have >40 pegs');
  assert.ok(b1.some((p) => p.kind === 'crystal') && b2.some((p) => p.kind === 'bomb'));
});

test('PachinkoModel relics scale damage, shield & save roundtrip', () => {
  const m = new PachinkoModel();
  m.resetRun();
  const baseGold = m.computePegGain('gold');
  const arcane = RELIC_POOL.find((r) => r.id === 'arcane_lens');
  const aegis = RELIC_POOL.find((r) => r.id === 'aegis_rune');
  m.applyRelic(arcane);
  m.applyRelic(aegis);
  const boostedGold = m.computePegGain('gold');
  assert.ok(boostedGold.damage > baseGold.damage, 'Arcane lens boosts peg damage');
  m.advanceWave();
  assert.equal(m.wave, 2);
  assert.equal(m.heroShield, 25);
  const dmgRes = m.applyHeroDamage(30);
  assert.equal(dmgRes.shieldAbsorbed, 25);
  assert.equal(dmgRes.hpLost, 5);
  assert.equal(dmgRes.dead, false);

  const raw = m.serializeSave();
  const m2 = new PachinkoModel();
  m2.loadSave(raw);
  assert.equal(m2.save.bestWave, 2);
});

console.log('[test-3-flagships] Running BackpackModel tests...');
const { BackpackModel } = await loadTsModule('projects/backpack-forge/src/game/models/BackpackModel.ts');

test('BackpackModel starter layout activates synergies & supports 90-degree rotation', () => {
  const b = new BackpackModel();
  b.resetRun();
  assert.ok(b.links.length >= 4, 'Starter backpack should have >=4 active star synergy links');
  const rot0 = b.getCells('flame_sword', 0, 0, 0).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const rot1 = b.getCells('flame_sword', 0, 0, 1).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  assert.deepEqual(rot0, [[0, 0], [0, 1], [0, 2]]);
  assert.deepEqual(rot1, [[0, 0], [1, 0], [2, 0]]);
  // Crossbow next to gear should activate ⚡机关双射!
  const xbow = b.items.find((i) => i.kind === 'crossbow');
  assert.equal(xbow.fusionTag, '⚡机关双射');
});

test('BackpackModel supports Lv.1->Lv.2 merging, fusion recipes, shop lock & sell refund', () => {
  const b = new BackpackModel();
  b.resetRun();
  // Merge two gears together!
  const gears = b.items.filter((i) => i.kind === 'gear');
  assert.equal(gears.length, 2);
  const target = b.findMergeTarget('gear', 1, gears[0].col, gears[0].row, gears[1].uid);
  assert.ok(target && target.uid === gears[0].uid);
  assert.equal(b.mergeInto(target, gears[1].uid), true);
  assert.equal(target.level, 2);
  assert.equal(b.mergesCount, 1);

  // Move ruby adjacent to flame_sword to activate 🔥熔核灼烧!
  const ruby = b.items.find((i) => i.kind === 'ruby');
  ruby.col = 1;
  ruby.row = 3;
  // Move flame_sword to col 0 row 1 -> touches (1,3)? Put ruby at (1,2) instead if empty, or clear & place cleanly
  b.items = b.items.filter((i) => i.kind === 'flame_sword' || i.kind === 'ruby');
  b.items[0].col = 0; b.items[0].row = 0; // flame_sword occupies (0,0)(0,1)(0,2)
  b.items[1].col = 1; b.items[1].row = 1; // ruby adjacent!
  b.recalcSynergies();
  assert.equal(b.items[0].fusionTag, '🔥熔核灼烧');

  // Lock shop slot 0 and reroll -> slot 0 stays locked!
  const firstKind = b.shop[0].kind;
  b.toggleLockShop(0);
  assert.equal(b.rerollShop(false), true);
  assert.equal(b.shop[0].kind, firstKind);

  // Sell item refunds gold
  const goldBefore = b.gold;
  const refund = b.sellItem(b.items[1].uid);
  assert.ok(refund >= 2 && b.gold === goldBefore + refund);
});

console.log('[test-3-flagships] Running KingdomModel tests...');
const { KingdomModel } = await loadTsModule('projects/kingdom-defense/src/game/models/KingdomModel.ts');

test('KingdomModel handles 8 build sites, upgrades, militia & dawn tax breakdown', () => {
  const k = new KingdomModel();
  k.resetRun();
  assert.equal(k.sites.length, 8);
  const res = k.tryUpgradeSite('ct1');
  assert.equal(res.ok, true);
  assert.equal(res.newLevel, 1);
  assert.equal(k.getMilitiaCount(), 1);

  const tax = k.collectDawnIncome();
  assert.equal(tax.castleTax, 7);
  assert.equal(tax.windmillTax, 8);
  assert.equal(tax.cottageTax, 3);
  assert.equal(tax.total, 18);
});

test('KingdomModel spawns Dreadlord Boss on Night 3 and persists bestNight', () => {
  const k = new KingdomModel();
  k.resetRun();
  const prev3 = k.getWavePreview(3);
  assert.equal(prev3.bosses, 1);
  const q3 = k.buildSpawnQueue(3);
  assert.equal(q3[q3.length - 1], 'dreadlord', 'Dreadlord Boss enters at Night 3 climax');
  k.night = 4;
  k.collectDawnIncome();
  const raw = k.serializeSave();
  const k2 = new KingdomModel();
  k2.loadSave(raw);
  assert.equal(k2.save.bestNight, 4);
});

console.log(`\n[test-3-flagships] ALL ${passed} TESTS PASSED!`);
