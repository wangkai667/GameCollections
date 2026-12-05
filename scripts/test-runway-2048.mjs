#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild } from './env.mjs';

const esbuild = loadEsbuild();

async function loadModule(relPath, tag) {
  const tmpFile = path.join(os.tmpdir(), `${tag}_${Date.now()}.mjs`);
  await esbuild.build({
    entryPoints: [path.join(ROOT, relPath)],
    outfile: tmpFile,
    bundle: true,
    format: 'esm',
    target: 'es2020',
  });
  const mod = await import(pathToFileURL(tmpFile).href);
  fs.rmSync(tmpFile, { force: true });
  return mod;
}

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, v),
};

console.log('[test-runway-2048] Testing JellyRunModel & JellyAudio...');
const { JellyRunModel, JellyAudio, format2048, JELLY_SKINS } = await loadModule('projects/wc-jelly-run/src/game/JellyRunModel.ts', 'jelly');
assert.equal(JELLY_SKINS.length, 4);
assert.equal(format2048(1024), '1024');
assert.equal(format2048(2048), '2K');
assert.equal(format2048(131072), '128K');
assert.equal(JellyRunModel.splitValue(1024), 512);
assert.equal(JellyRunModel.splitValue(2), 2);
assert.equal(JellyRunModel.combineSplitValues(512, 512), 1024);
assert.equal(JellyRunModel.combineSplitValues(64, 16), 64);

const ja = new JellyAudio();
for (const fn of ['playMerge', 'playSplit', 'playSlice', 'playNearMiss', 'playPush', 'playCash', 'playJump', 'playLand', 'playFever', 'playLaunch', 'playDiscHit', 'playHit', 'playWin']) {
  assert.equal(typeof ja[fn], 'function', `JellyAudio.${fn} must exist`);
}

const jm = new JellyRunModel();
jm.runCash = 100;
const jp = jm.settleStageWin(2048, 5);
assert.ok(jp > 500 && jm.level === 2);
jm.coins = 500;
assert.equal(jm.buyOrEquipSkin('watermelon'), 'bought');
assert.equal(jm.buyOrEquipSkin('watermelon'), 'equipped');
const jm2 = new JellyRunModel();
jm2.load();
assert.equal(jm2.equippedSkin, 'watermelon');
assert.equal(jm2.level, 2);

console.log('[test-runway-2048] ALL JELLY RUN 2048 TESTS PASSED!');
