#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const tmpFile = path.join(os.tmpdir(), `slice_master_model_${Date.now()}.mjs`);
await esbuild.build({
  entryPoints: [path.join(ROOT, 'projects/wc-slice-master/src/game/SliceMasterModel.ts')],
  outfile: tmpFile,
  bundle: true,
  format: 'esm',
  target: 'es2020',
});

const { SliceMasterModel, BLADES, FINISH_SLOTS } = await import(pathToFileURL(tmpFile).href);
fs.rmSync(tmpFile, { force: true });

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, v),
};

console.log('[test-slice-master] Testing 9 blades, piggy coins, Fever Rush & bomb conversion...');
const m = new SliceMasterModel();
assert.equal(BLADES.length, 9);
assert.equal(FINISH_SLOTS.length, 8);
assert.ok(BLADES.some((b) => b.id === 'frying_pan' && b.shape === 'pan'));
assert.ok(BLADES.some((b) => b.id === 'salted_fish' && b.shape === 'fish'));

const pigRes = m.recordSlice('piggy', false);
assert.ok(pigRes.directCoins >= 30, 'Piggy bank should award direct coins');

let ignited = false;
for (let i = 0; i < 6; i++) {
  const r = m.recordSlice(i === 1 ? 'soap' : i === 2 ? 'cake' : 'watermelon');
  if (r.ignitedFever) ignited = true;
}
assert.equal(ignited, true, 'Fever Rush should ignite within 6 slices');
assert.equal(m.isFever, true);

const bombRes = m.recordSlice('bomb');
assert.equal(bombRes.convertedBomb, true, 'Fever Rush converts bombs into bonus points');

console.log('[test-slice-master] Testing risk finish wall (÷2 / ×10 / BONUS) & +25% Mystery Blade Box...');
const divSlot = FINISH_SLOTS.find((s) => s.id === 'div2');
const mulSlot = FINISH_SLOTS.find((s) => s.id === 'mul10');
m.stageScore = 400;
const r1 = m.settleFinishSlot(divSlot, false);
assert.equal(r1.finalScore, 200, '÷2 trap cuts stage score in half');
assert.equal(m.mysteryProgress, 25);

m.stageScore = 400;
const r2 = m.settleFinishSlot(mulSlot, true);
assert.equal(r2.finalScore, 400 * 13, '×10 + +3x sweet spot = ×13');
assert.equal(m.mysteryProgress, 50);

// 2 more clears reach 100% and auto-unlock next blade!
m.settleFinishSlot(mulSlot, false);
const r4 = m.settleFinishSlot(mulSlot, false);
assert.equal(m.mysteryProgress, 0);
assert.ok(r4.unlockedBlade !== null, '4th clear unlocks a new mystery blade automatically');
assert.equal(m.equippedBladeId, r4.unlockedBlade.id);

console.log('[test-slice-master] Testing blade shop & persistence roundtrip...');
m.coins = 5000;
assert.equal(m.buyOrEquipBlade('frying_pan'), 'bought');
assert.equal(m.activeBlade.id, 'frying_pan');
assert.equal(m.grantTrialBlade('dragon_gold'), true);
assert.equal(m.activeBlade.id, 'dragon_gold');

m.advanceStage();
const m2 = new SliceMasterModel();
m2.load();
assert.equal(m2.stageIdx, 1);
assert.equal(m2.equippedBladeId, 'frying_pan');
assert.ok(m2.ownedBlades.includes('frying_pan'));

console.log('[test-slice-master] ALL SLICE MASTER P0+P1 TESTS PASSED!');
