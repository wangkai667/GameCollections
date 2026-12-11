#!/usr/bin/env node
/**
 * Deterministic verification suite for the 4 Horizontal Flagship Games:
 * 1) sb-mosquito-slap: Hands/Book/Zapper, Focus Bullet-Time, Counter-Slap, Cactus Prank, Coil Bait, Lamp Lure, Queen Boss + Summons
 * 2) sb-rainbow-orbit: 10 Levels, 3 Functional Inks (Normal / Bounce / Boost), Wormhole Portals, Moving Crystals, Ghost Trail & Preview
 * 3) sb-zombie-rescue, sb-arena-fps + Stages 10-13 + Deep Polish Regression Suite
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();

async function loadTsModule(relPath, outName) {
  const out = makeTempMjsPath(outName);
  try {
    await esbuild.build({
      entryPoints: [path.join(ROOT, relPath)],
      outfile: out,
      bundle: true,
      format: 'esm',
      target: 'es2020',
    });
    return await import(`${pathToFileURL(out).href}?t=${Date.now()}`);
  } finally {
    fs.rmSync(out, { force: true });
  }
}

// 1. Test sb-mosquito-slap (Deep Gameplay Suite)
{
  const {
    MosquitoNightModel,
    FOCUS_TIME_SCALE,
    CACTUS_WORLD_X,
    CACTUS_WORLD_Y,
    generateEndlessNightSpec,
    computeEndlessThreat,
  } = await loadTsModule('projects/sb-mosquito-slap/src/game/MosquitoModel.ts', 'test_mosq');
  const m = new MosquitoNightModel();
  let seed = 17;
  const detRng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  m.startNight(0, detRng);
  assert.equal(m.getAliveCount(), 4);
  assert.equal(m.formatClock().timeText, '02:49 AM');
  assert.equal(m.formatClock().sleepText, '4h 12m');
  assert.equal(m.coilsLeft, 1);

  // Slap first mosquito directly -> FIRST BLOOD!
  const first = m.mosquitoes[0];
  const res = m.performSlap(first.x, first.y);
  assert.equal(res.kills.length, 1);
  assert.equal(res.headline, 'FIRST BLOOD!');
  assert.equal(res.comboAfter, 1);
  assert.equal(m.getAliveCount(), 3);

  // Focus Bullet-Time ("屏息凝神") drains energy and scales time to 0.28x
  const focusStep = m.step(0.5, 640, 360, true, detRng);
  assert.equal(m.focusing, true);
  assert.equal(focusStep.effectiveTimeScale, FOCUS_TIME_SCALE);
  assert.ok(m.focusEnergy < 90, 'Focus should drain energy while held');
  const energyAfterDrain = m.focusEnergy;
  m.step(0.5, 640, 360, false, detRng);
  assert.equal(m.focusing, false);
  assert.ok(m.focusEnergy > energyAfterDrain, 'Focus should regenerate when released');

  // Counter-Slap a diving mosquito -> relieves -8% BITE & escalates combo!
  m.bitePercent = 40;
  const diver = m.mosquitoes.find((x) => x.alive);
  assert.ok(diver);
  diver.x = 320;
  diver.y = 320;
  diver.state = 'dive';
  diver.diveProgress = 0.65;
  const counterRes = m.performSlap(diver.x, diver.y);
  assert.equal(counterRes.counterKill, true);
  assert.equal(counterRes.headline, 'COUNTER SLAP!!');
  assert.equal(m.bitePercent, 32, 'Counter-Slap must relieve -8% BITE');
  assert.ok(counterRes.comboAfter >= 2);

  // Comedy Cactus Prank with bare hands
  m.weapon = 'hands';
  const cactusRes = m.performSlap(CACTUS_WORLD_X, CACTUS_WORLD_Y);
  assert.equal(cactusRes.prickedCactus, true);
  assert.ok(m.handStunTimer > 0.5, 'Bare-hand cactus slap must stun hands briefly');

  // Mosquito Coil Bait attracts nearby mosquito & Lamp toggle flips phototaxis target
  const targetBug = m.mosquitoes.find((x) => x.alive);
  assert.ok(targetBug);
  targetBug.x = 740;
  targetBug.y = 420;
  targetBug.state = 'perch';
  targetBug.stateTimer = 5;
  const distBefore = Math.hypot(targetBug.x - 600, targetBug.y - 420);
  assert.equal(m.deployCoil(600, 420), true);
  assert.equal(m.coilsLeft, 0);
  m.step(0.25, 640, 360, false, () => 0.5);
  const distAfter = Math.hypot(targetBug.x - 600, targetBug.y - 420);
  assert.ok(distAfter < distBefore, 'Active mosquito coil must pull nearby mosquito inward');

  const lampBefore = m.lampWarmOn;
  m.toggleLamp();
  assert.equal(m.lampWarmOn, !lampBefore);

  // Night 3: Queen Boss (5 HP, summons mini-gnat, vulnerable crit with Book) + Night 4 Armored 1-shot
  m.startNight(2, detRng);
  const queen = m.mosquitoes.find((x) => x.kind === 'queen');
  assert.ok(queen);
  assert.equal(queen.maxHp, 5);
  queen.summonTimer = 0.1;
  m.step(0.25, 640, 360, false, detRng);
  assert.ok(m.mosquitoes.some((x) => x.kind === 'gnat'), 'Queen Boss must summon a mini-gnat when timer expires');

  m.weapon = 'book';
  queen.state = 'perch';
  const critRes = m.performSlap(queen.x, queen.y);
  assert.ok(critRes.hits.includes(queen), 'Book slap must hit the perched Queen');
  assert.equal(queen.hp, 2, 'Book crit on perched Queen deals 3 damage (5 -> 2)');

  m.startNight(3, detRng);
  m.weapon = 'book';
  const armored = m.mosquitoes.find((x) => x.kind === 'armored');
  assert.ok(armored);
  assert.equal(armored.maxHp, 2);
  const bookRes = m.performSlap(armored.x, armored.y);
  assert.ok(bookRes.kills.includes(armored), 'BOOK must one-shot 2-HP armored mosquito');

  // New Mechanics: Silent Perch Kill (0 noise), Zapper Chain Lightning, Ceiling Fan Wind & Last-Stand Guts
  m.startNight(1, detRng);
  const m0 = m.mosquitoes[0];
  m0.state = 'perch';
  m.weapon = 'hands';
  m.noisePercent = 20;
  const silentRes = m.performSlap(m0.x, m0.y);
  assert.equal(silentRes.silentKill, true, 'Bare-hand perch kill must trigger silentKill');
  assert.equal(silentRes.noiseAdded, 0, 'Silent perch kill must add 0 noise');
  assert.ok(m.noisePercent < 20, 'Silent perch kill calms ambient noise');

  // Zapper Chain Lightning arcs to nearby mosquito within 235px
  const live2 = m.mosquitoes.filter((x) => x.alive);
  assert.ok(live2.length >= 2);
  live2[0].x = 500; live2[0].y = 400;
  live2[1].x = 640; live2[1].y = 410;
  m.weapon = 'zapper';
  const zapRes = m.performSlap(500, 400);
  assert.ok(zapRes.chainArcs.length >= 1, 'Zapper must chain lightning to nearby mosquito');
  assert.ok(zapRes.kills.length >= 2, 'Zapper chain lightning must eliminate nearby 1-HP bug');

  // Ceiling Fan [F] toggle sweeps airborne bugs & Last-Stand Guts clamps lethal bite to 95%
  assert.equal(m.fanOn, false);
  m.toggleFan();
  assert.equal(m.fanOn, true);
  const surv = m.mosquitoes.find((x) => x.alive);
  assert.ok(surv);
  m.bitePercent = 86;
  surv.kind = 'armored';
  surv.state = 'dive';
  surv.diveProgress = 0.99;
  const gutsStep = m.step(0.25, surv.x, surv.y, false, detRng);
  assert.equal(gutsStep.gutsTriggered, true, 'Lethal bite from < 88% must trigger once-per-night Last-Stand Guts');
  assert.equal(m.bitePercent, 95, 'Last-Stand Guts must clamp bite to 95%');

  // Endless Director + Mutators + 8 Roguelite Sleep Perks verification
  const g6 = generateEndlessNightSpec(6, detRng);
  const g7 = generateEndlessNightSpec(7, detRng);
  const g8 = generateEndlessNightSpec(8, detRng);
  const g9 = generateEndlessNightSpec(9, detRng);
  assert.equal(g6.mutator, 'blackout', 'Night 6 must rotate to blackout mutator');
  assert.equal(g7.mutator, 'gale_wind', 'Night 7 must rotate to gale_wind mutator');
  assert.equal(g8.mutator, 'thunderstorm', 'Night 8 must rotate to thunderstorm mutator');
  assert.equal(g9.mutator, 'blood_moon', 'Night 9 must rotate to blood_moon mutator');
  assert.ok(g6.spec.mosquitoes.includes('queen'), 'Night 6 Endless must spawn a Blood Queen');

  m.startEndlessNight(7, true, detRng);
  assert.equal(m.endlessMode, true);
  assert.equal(m.fanOn, true, 'gale_wind mutator must auto-activate Ceiling Fan');
  assert.equal(m.isWeaponUnlocked('zapper'), true, 'Endless mode must unlock Electric Zapper immediately');

  // 3-Choice Perk Draft uniqueness & transformative mechanics
  const draft = m.rollPerkDraft(detRng);
  assert.equal(draft.length, 3, 'Perk draft must offer 3 choices');
  assert.equal(new Set(draft.map((p) => p.id)).size, 3, 'All 3 drafted perks must be distinct');

  // Coil Nova perk: grants +1 coil and stuns ALL alive mosquitoes on coil expiry
  const coilsBefore = m.coilsLeft;
  m.applyPerk('coil_nova');
  assert.equal(m.coilsLeft, coilsBefore + 1, 'coil_nova must grant +1 mosquito coil');
  assert.equal(m.deployCoil(500, 400), true);
  m.coil.life = 0.05;
  const novaStep = m.step(0.1, 640, 360, false, detRng);
  assert.equal(novaStep.coilNovaBurst, true, 'Expiring coil with coil_nova must trigger coilNovaBurst');
  assert.ok(m.mosquitoes.filter((x) => x.alive).every((x) => x.state === 'stunned'), 'coil_nova must stun all alive mosquitoes');

  // Iron Skin perk immediate heal + Thunderstorm & chain_surge mega chain lightning (4+ targets)
  m.bitePercent = 50;
  m.applyPerk('iron_skin');
  assert.equal(m.bitePercent, 25, 'iron_skin must immediately heal -25% bite');

  m.startEndlessNight(8, true, detRng); // thunderstorm (+2 chains, +60 radius)
  m.applyPerk('chain_surge'); // +2 chains, +70 radius -> up to 6 chain arcs!
  m.weapon = 'zapper';
  const bugs4 = m.mosquitoes.slice(0, 5);
  for (let i = 0; i < bugs4.length; i++) {
    bugs4[i].hp = 1;
    bugs4[i].x = 400 + i * 70;
    bugs4[i].y = 400;
  }
  const megaZap = m.performSlap(400, 400);
  assert.ok(megaZap.chainArcs.length >= 3, `Thunderstorm + chain_surge must chain >= 3 targets (got ${megaZap.chainArcs.length})`);

  // Fever Spark triggers Fever on 2-kill combo
  m.applyPerk('fever_spark');
  m.feverTimer = 0;
  m.comboCount = 1;
  m.comboTimer = 3.0;
  const lastBug = m.mosquitoes.find((x) => x.alive);
  if (lastBug) {
    lastBug.hp = 1;
    m.performSlap(lastBug.x, lastBug.y);
    assert.ok(m.feverTimer > 7.5, 'fever_spark must trigger extended Clap Fever on 2-combo');
  }

  // Difficulty Escalation Curve Proof (N6 -> N10 Boss -> N12 Dual Mutators -> N16 Nightmare + Reinforcements!)
  const th6 = computeEndlessThreat(6);
  const th10 = computeEndlessThreat(10);
  const th12 = computeEndlessThreat(12);
  const th16 = computeEndlessThreat(16);
  assert.equal(th6.tier, 1);
  assert.equal(th6.mutators.length, 1);
  assert.equal(th10.isMilestoneBoss, true, 'Night 10 must be a Milestone Blood Moon Boss Night');
  assert.equal(th10.mutators[0], 'blood_moon');
  assert.equal(th12.tier, 3);
  assert.equal(th12.mutators.length, 2, 'Night 12+ must activate 2 simultaneous mutators');
  assert.notEqual(th12.mutators[0], th12.mutators[1], 'Dual mutators must be distinct');
  assert.equal(th16.tier, 4);
  assert.equal(th16.armoredMaxHp, 3, 'Night 14+ armored bugs must escalate to 3 HP');
  assert.ok(th16.queenMaxHp > th10.queenMaxHp && th10.queenMaxHp > th6.queenMaxHp, 'Queen HP must climb with night');
  assert.ok(th16.speedMult > th12.speedMult && th12.speedMult > th6.speedMult, 'Speed must climb with night');
  assert.ok(th16.threatScore > th12.threatScore && th12.threatScore > th6.threatScore, 'Threat score must escalate');

  const g12 = generateEndlessNightSpec(12, detRng);
  assert.equal(g12.spec.mosquitoes.includes('normal'), false, 'Night 12+ must eliminate weak normal bugs');
  m.startEndlessNight(15, true, detRng);
  assert.ok(m.activeMutators.length === 2, 'Night 15 must have Dual Mutators active');
  assert.ok(m.reinforcementsPending >= 2, 'Night 15 must arm mid-night Reinforcement Wave');
  // Eliminate > 60% of initial bugs and step once -> Reinforcements MUST arrive!
  for (let i = 0; i < Math.ceil(m.mosquitoes.length * 0.7); i++) m.mosquitoes[i].alive = false;
  const reinfStep = m.step(0.05, 640, 360, false, detRng);
  assert.ok(reinfStep.reinforcementsSpawned >= 2, 'Deep Endless night must trigger mid-night reinforcements');

  console.log('[test-sandbox-3] PASS 1: sb-mosquito-slap (4-Tier Endless Curve, Dual Mutators, Reinforcements, 8 Perks & Full Combat)');
}

// 2. Test sb-rainbow-orbit (Deep Gameplay Suite)
{
  const {
    RainbowOrbitModel,
    ORBIT_FIXED_DT,
    ORBIT_LEVELS,
    ORBIT_CHAPTERS,
    getOrbitChapterForLevel,
    getCrystalPos,
  } = await loadTsModule('projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts', 'test_orbit');
  assert.equal(ORBIT_LEVELS.length, 96, 'Must provide 96 levels (60 story + 12 Ch6 Playground + 12 Ch7 Mega Carnival + 12 Ch8 Pure Mechanics)');
  assert.equal(ORBIT_CHAPTERS.length, 8, 'Must define 8 illustrated chapters (5 Story + 3 Always-Unlocked Playground/Carnival/Mechanics)');
  let mirroredCount = 0;
  for (let i = 0; i < ORBIT_LEVELS.length; i++) {
    const lv = ORBIT_LEVELS[i];
    assert.equal(lv.id, i + 1, `Level index ${i} must have sequential id ${i + 1}`);
    assert.ok(lv.planets.some((p) => p.isGoal), `Level ${lv.id} must have a goal planet`);
    assert.equal(lv.stars.length, 3, `Level ${lv.id} must have 3 collectible stars`);
    assert.ok(lv.inkBudget >= (i < 5 ? 900 : 190), `Level ${lv.id} must have valid surgical ink budget (got ${lv.inkBudget})`);
    if ((lv.launchVx ?? 32) < 0) mirroredCount++;
  }
  assert.ok(mirroredCount >= 15, `Campaign should include varied mirrored right-to-left stages (got ${mirroredCount})`);
  for (let c = 0; c < 4; c++) {
    assert.ok(
      ORBIT_CHAPTERS[c].previewSteps > ORBIT_CHAPTERS[c + 1].previewSteps,
      `Chapter ${c + 1} preview sightline must tighten for Chapter ${c + 2}`
    );
  }
  assert.ok(!ORBIT_CHAPTERS[5].alwaysUnlocked, 'Chapter 6 must unlock sequentially in late-game progression');
  assert.ok(!ORBIT_CHAPTERS[6].alwaysUnlocked, 'Chapter 7 must unlock sequentially in late-game progression');
  assert.ok(!ORBIT_CHAPTERS[7].alwaysUnlocked, 'Chapter 8 must unlock sequentially as the grand-master finale');
  const sightCheck = new RainbowOrbitModel({ persistProgress: false });
  assert.equal(sightCheck.playMode, 'endless', 'Endless Journey must be default main playMode');
  // Stage 6 Inflection: Stages 1..3 full (320), 4..5 short (140), Stage 6+ OFF (0) + Hourglass 2.8s -> 0.95s!
  sightCheck.endlessStage = 1;
  assert.equal(sightCheck.getCampaignPreviewSteps(), 320);
  assert.equal(sightCheck.getBulletTimeBudgetSec(), 2.8);
  sightCheck.endlessStage = 3;
  assert.equal(sightCheck.getCampaignPreviewSteps(), 320);
  sightCheck.endlessStage = 4;
  assert.equal(sightCheck.getCampaignPreviewSteps(), 140);
  sightCheck.endlessStage = 5;
  assert.equal(sightCheck.getCampaignPreviewSteps(), 140);
  assert.equal(sightCheck.getBulletTimeBudgetSec(), 2.8);
  sightCheck.endlessStage = 6;
  assert.equal(sightCheck.getCampaignPreviewSteps(), 0, 'Stage 6+ in Endless must disable guide line (0 steps)');
  assert.equal(sightCheck.getBulletTimeBudgetSec(), 0.95, 'Stage 6+ must tighten Bullet-Time Hourglass to 0.95s');
  assert.equal(sightCheck.getGuideLineStatus().mode, 'off');
  assert.equal(sightCheck.computePreviewData(0).points.length, 0, '0-step preview must emit zero guide-line points');
  // Story Atlas guide-line fade-out: Lv 1..3 full (320), Lv 4..5 short (140), Lv 6..96 OFF (0)!
  sightCheck.loadLevel(0);
  assert.equal(sightCheck.getCampaignPreviewSteps(), 320);
  sightCheck.loadLevel(3);
  assert.equal(sightCheck.getCampaignPreviewSteps(), 140);
  sightCheck.loadLevel(4);
  assert.equal(sightCheck.getCampaignPreviewSteps(), 140);
  assert.equal(sightCheck.getBulletTimeBudgetSec(), 2.8);
  sightCheck.loadLevel(5);
  assert.equal(sightCheck.getCampaignPreviewSteps(), 0, 'Story Stage 6+ must disable guide line (0 steps)');
  assert.equal(sightCheck.getBulletTimeBudgetSec(), 0, 'Lv 6 pure hand-drawn stage must lock Bullet-Time to 0s');
  assert.equal(getOrbitChapterForLevel(ORBIT_CHAPTERS[4].endIdx).id, 4);
  // Sequential unlock & 10->60 legacy save migration verification
  const progOrb = new RainbowOrbitModel({ persistProgress: false });
  assert.equal(progOrb.isLevelUnlocked(0), true);
  assert.equal(progOrb.isLevelUnlocked(1), false);
  progOrb.loadLevel(0);
  progOrb.togglePlay();
  for (let s = 0; s < 360; s++) {
    if (progOrb.stepPhysics(ORBIT_FIXED_DT).won) break;
  }
  assert.equal(progOrb.highestUnlockedLevel, 1, 'Clearing Lv 1 must unlock Lv 2');
  assert.equal(progOrb.isLevelUnlocked(1), true);
  const prevLS = globalThis.localStorage;
  try {
    const store = new Map();
    store.set(
      'sb_rainbow_orbit_v2',
      JSON.stringify({
        bestStars: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
        bestParMastery: [true, true, false, false, false, false, false, false, false, false],
        bestEndlessStage: 5,
      })
    );
    globalThis.localStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    };
    const migrated = new RainbowOrbitModel({ persistProgress: true });
    assert.equal(migrated.bestStars.length, ORBIT_LEVELS.length, 'Legacy 10-slot save must migrate to all 72 level slots');
    assert.equal(migrated.bestStars[9], 3, 'Migrated Lv 10 stars preserved');
    assert.equal(migrated.bestStars[10], 0, 'New Lv 11 starts unplayed');
    assert.equal(migrated.highestUnlockedLevel, 10, 'Legacy 10-level clear must immediately unlock Lv 11');
    assert.equal(migrated.currentEndlessStage, 6, 'Legacy bestEndlessStage=5 must auto-resume at Stage 6');
    const seedRun0 = migrated.getEndlessStageSeed(1);
    migrated.resetEndlessJourney(true);
    assert.equal(migrated.currentEndlessStage, 1, 'Fresh endless restart must reset resume checkpoint to #1');
    assert.notEqual(migrated.getEndlessStageSeed(1), seedRun0, 'Fresh endless restart must rotate seed offset for new stages');
  } finally {
    globalThis.localStorage = prevLS;
  }

  const orb = new RainbowOrbitModel();
  orb.loadLevel(0);

  // Draw, Undo, Erase + live trajectory preview (non-mutating)
  orb.setBrush('bounce');
  const st = orb.startStroke(620, 380);
  assert.ok(st);
  assert.equal(st.kind, 'bounce');
  orb.extendStroke(st, 720, 410);
  assert.ok(orb.getUsedInk() > 100);
  const preview = orb.computePreviewTrail(30);
  assert.ok(preview.length > 15, 'Live trajectory preview must compute multi-step path');
  assert.equal(orb.simulating, false, 'Preview must not mutate live model simulation flag');
  assert.equal(orb.undoStroke(), true);
  assert.equal(orb.strokes.length, 0);

  // Level 1 natural roll down tilted purple block -> goal planet capture + 0.55s victory orbit
  orb.togglePlay();
  let captured = false;
  for (let i = 0; i < 360; i++) {
    const ev = orb.stepPhysics(ORBIT_FIXED_DT);
    if (ev.won) {
      captured = true;
      break;
    }
  }
  assert.equal(captured, true, 'Level 1 ball must smoothly roll off tilted purple ramp and be captured by goal planet gravity');
  assert.ok(orb.victoryTimer > 0.5, 'Goal capture must initiate celebratory victory orbit timer');
  orb.stepVictoryOrbit(0.6);
  assert.equal(orb.victoryTimer, 0, 'Victory orbit timer finishes cleanly');

  // Ghost trail snapshot on resetBall(true)
  orb.loadLevel(1);
  orb.togglePlay();
  for (let i = 0; i < 12; i++) orb.stepPhysics(ORBIT_FIXED_DT);
  orb.resetBall(true);
  assert.ok(orb.ghostTrail.length >= 4, 'Resetting mid-flight must preserve previous ghostTrail');

  // Pink Bounce Ink vs Indigo Normal Ink upward restitution test
  const bounceOrb = new RainbowOrbitModel();
  bounceOrb.loadLevel(3); // Lv 4: Pink Bounce Trampoline (allows normal & bounce)
  bounceOrb.setBrush('bounce');
  const pad = bounceOrb.startStroke(420, 420);
  assert.ok(pad);
  bounceOrb.extendStroke(pad, 620, 420);
  bounceOrb.simulating = true;
  bounceOrb.ball.x = 520;
  bounceOrb.ball.y = 385;
  bounceOrb.ball.vx = 0;
  bounceOrb.ball.vy = 260;
  let strongBounceSeen = false;
  let peakUpVy = 0;
  for (let i = 0; i < 12; i++) {
    const ev = bounceOrb.stepPhysics(ORBIT_FIXED_DT);
    if (ev.bounceStrong) strongBounceSeen = true;
    if (bounceOrb.ball.vy < peakUpVy) peakUpVy = bounceOrb.ball.vy;
  }
  assert.equal(strongBounceSeen, true, 'Pink Bounce ink must trigger bounceStrong event');
  assert.ok(peakUpVy <= -420, `Pink Bounce ink must vault ball strongly upward (got vy=${peakUpVy.toFixed(1)})`);

  // Mint Boost Ink tangential acceleration test
  const boostOrb = new RainbowOrbitModel();
  boostOrb.loadLevel(2);
  boostOrb.setBrush('boost');
  const rail = boostOrb.startStroke(360, 430);
  assert.ok(rail);
  boostOrb.extendStroke(rail, 680, 430);
  boostOrb.simulating = true;
  boostOrb.ball.x = 400;
  boostOrb.ball.y = 398;
  boostOrb.ball.vx = 40;
  boostOrb.ball.vy = 80;
  let boostSeen = false;
  for (let i = 0; i < 20; i++) {
    const ev = boostOrb.stepPhysics(ORBIT_FIXED_DT);
    if (ev.boosted) boostSeen = true;
  }
  assert.equal(boostSeen, true, 'Mint Boost ink must trigger boosted event');
  assert.ok(boostOrb.ball.vx > 450, `Mint Boost ink must accelerate ball along drawn stroke direction (got vx=${boostOrb.ball.vx.toFixed(1)})`);

  // Level 8 Wormhole Portal A -> B teleportation preserving speed + cooldown
  const portalOrb = new RainbowOrbitModel();
  portalOrb.loadLevel(7); // Level 8
  const portal = portalOrb.spec.portals?.[0];
  assert.ok(portal, 'Level 8 must contain a wormhole portal pair');
  portalOrb.simulating = true;
  portalOrb.ball.x = portal.a.x - 10;
  portalOrb.ball.y = portal.a.y;
  portalOrb.ball.vx = 240;
  portalOrb.ball.vy = 0;
  const warpEv = portalOrb.stepPhysics(ORBIT_FIXED_DT);
  assert.equal(warpEv.warped, true, 'Touching Portal A must teleport Buddy through Wormhole');
  assert.ok(portalOrb.ball.x > portal.b.x, 'Teleported Buddy must emerge from Portal B');
  assert.ok(portalOrb.ball.portalCooldown > 0.3, 'Portal exit must arm anti-pingpong cooldown');

  // Level 9 Moving Oscillating Crystal Patrol check
  const patrolOrb = new RainbowOrbitModel();
  patrolOrb.loadLevel(8); // Level 9
  const movingCr = patrolOrb.spec.crystals[0];
  assert.ok(movingCr.ampY && movingCr.speed);
  const p0 = getCrystalPos(movingCr, 0);
  const p1 = getCrystalPos(movingCr, 0.75);
  assert.ok(Math.abs(p1.y - p0.y) > 40, 'Moving crystal must oscillate cleanly along patrol rail');

  // New Mechanics: Stroke Smoothing, Level 6 Wind Gust, Level 7 Orbital Switch Gate & Par-Ink Mastery
  const mechOrb = new RainbowOrbitModel();
  mechOrb.loadLevel(5); // Level 6 (Wind Zone)
  const wZone = mechOrb.spec.winds?.[0];
  assert.ok(wZone, 'Level 6 must feature a Cosmic Wind Zone');
  mechOrb.simulating = true;
  mechOrb.ball.x = wZone.x + wZone.w * 0.5;
  mechOrb.ball.y = wZone.y + wZone.h * 0.5;
  mechOrb.ball.vx = 0;
  mechOrb.ball.vy = 0;
  const windEv = mechOrb.stepPhysics(ORBIT_FIXED_DT);
  assert.equal(windEv.inWind, true, 'Flying inside Wind Zone must register inWind acceleration');
  assert.ok(mechOrb.ball.vx > 0, 'Wind Zone must propel Buddy along gust vector');

  mechOrb.loadLevel(6); // Level 7 (Orbital Switch & Prismatic Laser Gate)
  const gate = mechOrb.spec.gates?.[0];
  assert.ok(gate, 'Level 7 must feature a Switch Gate puzzle');
  assert.equal(mechOrb.gateUnlocked[0], false);
  mechOrb.simulating = true;
  mechOrb.ball.x = gate.switchPos.x;
  mechOrb.ball.y = gate.switchPos.y;
  const swEv = mechOrb.stepPhysics(ORBIT_FIXED_DT);
  assert.equal(swEv.switchTriggered, true, 'Touching Diamond Switch Orb must trigger switchTriggered');
  assert.equal(mechOrb.gateUnlocked[0], true, 'Diamond Switch Orb must unlock the Prismatic Laser Gate');

  // Rich 180-step preview & Par-Ink Mastery check on Level 1
  const parOrb = new RainbowOrbitModel();
  parOrb.loadLevel(0);
  const prevData = parOrb.computePreviewData(240);
  assert.equal(prevData.willWin, true, 'Level 1 rich preview must predict natural goal capture');
  assert.ok(prevData.starHits.length >= 1, 'Level 1 rich preview must detect predicted star hits');
  assert.equal(parOrb.isParInkEarned(), true, 'Unused ink must earn Par-Ink Mastery');

  // Real-Time Solver-Verified Procedural Level Generator + 5-Tier Difficulty Curve Proofs (25 consecutive Endless stages!)
  const { generateSolvedOrbitLevel, computeOrbitDifficulty } = await loadTsModule(
    'projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts',
    'test_orbit_gen'
  );
  const d1 = computeOrbitDifficulty(1);
  const d5 = computeOrbitDifficulty(5);
  const d6 = computeOrbitDifficulty(6);
  const d10 = computeOrbitDifficulty(10);
  const d16 = computeOrbitDifficulty(16);
  const d25 = computeOrbitDifficulty(25);
  assert.equal(d1.tier, 1);
  assert.equal(d5.tier, 2, 'Stage 5 must remain friendly T2 onboarding');
  assert.equal(d5.isMasterTrial, false, 'Stages 1..5 must stay welcoming without premature Master Trial spike');
  assert.equal(d6.tier, 3, 'Stage 6 must step sharply into T3');
  assert.equal(d10.tier, 4, 'Stage 10 must escalate into T4 Master Trial');
  assert.equal(d10.isMasterTrial, true, 'Stage 10 must be the opening Master Trial difficulty ramp');
  assert.ok(d6.difficultyScore >= d5.difficultyScore + 18, 'Stage 6 must trigger a clear difficulty inflection jump');
  assert.ok(d6.goalRadius <= d5.goalRadius - 6, 'Stage 6 must narrow the goal planet vs Stage 5');
  assert.ok(d6.crystalSpeed >= d5.crystalSpeed + 0.6, 'Stage 6 must accelerate moving crystal patrols');
  assert.equal(d25.tier, 5);
  assert.equal(d25.isMasterTrial, true);
  assert.ok(d25.goalRadius < d6.goalRadius && d6.goalRadius < d1.goalRadius, 'Goal planet must narrow at higher tiers');
  assert.ok(d25.inkUsageRatio > d6.inkUsageRatio && d6.inkUsageRatio > d1.inkUsageRatio, 'Ink margin must tighten at higher tiers');
  assert.ok(d25.crystalSpeed > d16.crystalSpeed && d16.crystalSpeed > d1.crystalSpeed, 'Crystal patrol speed must escalate');
  assert.ok(d25.difficultyScore > d16.difficultyScore && d16.difficultyScore > d1.difficultyScore, 'Difficulty score must climb');

  const seenArchetypes = new Set();
  let maxSolveMs = 0;
  for (let stage = 1; stage <= 25; stage++) {
    const seed = Math.imul(stage, 2654435761) >>> 0;
    const gen = generateSolvedOrbitLevel(seed, stage);
    seenArchetypes.add(gen.archetype);
    if (gen.solveMs > maxSolveMs) maxSolveMs = gen.solveMs;
    assert.equal(gen.spec.stars.length, 3, `Endless #${stage} must place 3 stars`);
    assert.ok(gen.solution.points.length >= 2, `Endless #${stage} must provide valid reference solution stroke`);

    // Proof A: Anti-Freebie — 0 strokes MUST NOT auto-win!
    const emptySim = new RainbowOrbitModel();
    emptySim.loadCustomSpec(gen.spec, gen.solution, 'endless', stage);
    emptySim.togglePlay();
    let emptyWon = false;
    for (let s = 0; s < 340; s++) {
      const ev = emptySim.stepPhysics(ORBIT_FIXED_DT);
      if (ev.won) {
        emptyWon = true;
        break;
      }
      if (ev.crashed) break;
    }
    assert.equal(emptyWon, false, `Endless #${stage} (${gen.archetype}) failed Anti-Freebie check (auto-won with 0 strokes!)`);

    // Proof B: Guaranteed Solvability — returned solution stroke(s) MUST win cleanly (even at T5 Stage 25!)
    const solSim = new RainbowOrbitModel();
    const solList = gen.solutionStrokes && gen.solutionStrokes.length > 0 ? gen.solutionStrokes : [gen.solution];
    solSim.loadCustomSpec(gen.spec, solList, 'endless', stage);
    solSim.strokes = solList.map((st) => ({ ...st, points: st.points.map((p) => ({ ...p })) }));
    solSim.togglePlay();
    let solWon = false;
    for (let s = 0; s < 420; s++) {
      const ev = solSim.stepPhysics(ORBIT_FIXED_DT);
      if (ev.won) {
        solWon = true;
        break;
      }
      if (ev.crashed) break;
    }
    assert.equal(solWon, true, `Endless #${stage} (${gen.archetype}, T${gen.difficulty.tier}) failed Solvability Proof!`);
  }
  assert.ok(seenArchetypes.size >= 5, `25 Endless stages must span diverse archetypes (saw ${seenArchetypes.size})`);

  // Proof C: Daily Global-Seed Determinism & Hint Toggle
  const dailyA = generateSolvedOrbitLevel(20261204, 99, undefined, 11);
  const dailyB = generateSolvedOrbitLevel(20261204, 99, undefined, 11);
  assert.equal(JSON.stringify(dailyA.spec), JSON.stringify(dailyB.spec), 'Daily global seed must be 100% deterministic');
  const hintModel = new RainbowOrbitModel();
  hintModel.loadCustomSpec(dailyA.spec, dailyA.solution, 'daily', 1, '2026-12-04');
  assert.equal(hintModel.hintRevealed, false);
  assert.equal(hintModel.toggleHint(), true);
  assert.equal(hintModel.toggleHint(), false);

  console.log(`[test-sandbox-3] PASS 2: sb-rainbow-orbit (60 story levels + 5 chapters + 25/25 5-Tier Solver-Verified Proofs, ${seenArchetypes.size} archetypes, max ${maxSolveMs}ms, Daily & Hint)`);
}

// 3. Test sb-zombie-rescue (3D Midnight Twin-Stick Shooter)
{
  const { ZombieRescueModel, ZR_FIXED_DT, ZR_STREET_PROPS, ZR_TOTAL_SOULS } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
    'test_zrescue'
  );
  const zr = new ZombieRescueModel();
  let s = 47;
  const rng = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  zr.startRun(rng);
  assert.equal(zr.souls.length, ZR_TOTAL_SOULS);
  assert.ok(zr.getAliveZombieCount() >= 10);

  // Shoot directly at parked red SUV -> must increment Collateral Damage %!
  const car = ZR_STREET_PROPS[0];
  zr.px = car.x - 4;
  zr.pz = car.z;
  let collTriggered = false;
  for (let i = 0; i < 20; i++) {
    const ev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: car.x, aimZ: car.z, fireHeld: true, novaPressed: false, dashPressed: false },
      rng
    );
    if (ev.collateralHit) collTriggered = true;
  }
  assert.equal(collTriggered, true, 'Shooting parked suburban car must trigger collateral hit');
  assert.ok(zr.collateralPercent > 0, 'Collateral percentage must rise');

  // Stand right on top of Soul #0 -> must rescue soul and award +8 Soul energy!
  const s0 = zr.souls[0];
  zr.px = s0.x;
  zr.pz = s0.z;
  const energyBefore = zr.soulEnergy;
  let savedSeen = false;
  for (let i = 0; i < 70; i++) {
    const ev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: s0.x + 2, aimZ: s0.z, fireHeld: false, novaPressed: false, dashPressed: false },
      rng
    );
    if (ev.soulSaved) {
      savedSeen = true;
      break;
    }
  }
  assert.equal(savedSeen, true, 'Standing in soul ring must rescue trapped soul');
  assert.equal(zr.getSavedSoulCount(), 1);
  assert.ok(zr.soulEnergy >= energyBefore + 8);

  // Trigger Cyan Soul Nova shockwave -> wipes nearby zombies cleanly & escalates Combo!
  const z0 = zr.zombies.find((z) => z.alive);
  assert.ok(z0);
  z0.x = zr.px + 2;
  z0.z = zr.pz;
  const novaEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: true, dashPressed: false },
    rng
  );
  assert.equal(novaEv.novaTriggered, true, 'Soul Nova must trigger when soulEnergy >= 10');
  assert.equal(z0.alive, false, 'Soul Nova must eliminate nearby zombie cleanly');
  assert.ok(zr.combo >= 1, 'Combo counter must increment on hit/kill');
  assert.ok(zr.hitstopTimer > 0, 'Soul Nova kill must engage hitstop timer');

  // Verify Hitstop does NOT drop buffered Dash input!
  zr.dashCooldown = 0;
  zr.step(ZR_FIXED_DT, { moveX: 1, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: true }, rng);
  let dashFiredAfterHitstop = false;
  for (let i = 0; i < 8; i++) {
    const dEv = zr.step(ZR_FIXED_DT, { moveX: 1, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
    if (dEv.dashTriggered) dashFiredAfterHitstop = true;
  }
  assert.equal(dashFiredAfterHitstop, true, 'Dash buffered during hitstop must execute cleanly once hitstop ends');

  // Verify Last-Stand Guts 1-HP protection (HP > 15% survives lethal blow at 1 HP!)
  zr.hp = 16;
  zr.invulnTimer = 0;
  zr.gutsCooldown = 0;
  zr.hitstopTimer = 0;
  const brute = zr.zombies.find((z) => z.alive);
  assert.ok(brute);
  brute.kind = 'brute';
  brute.x = zr.px + 0.3;
  brute.z = zr.pz;
  const gutsEv = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.equal(gutsEv.gutsTriggered, true, 'Fatal hit from >15% HP must trigger Last-Stand Guts');
  assert.equal(zr.hp, 1, 'Last-Stand Guts must preserve player at 1 HP');

  // Sustainable Single-Player Suite: Shared ProfileStore + 5 Districts + 12 Boons + Shield/Bomber + Extraction/Overtime VIP!
  const { ProfileStore, pickUniqueDraft } = await loadTsModule('packages/framework/mvp/ProfileStore.ts', 'test_pstore');
  const { ZR_DISTRICTS, ZR_WEAPONS, ZR_BOONS } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts',
    'test_zr_cfg'
  );
  assert.equal(ZR_DISTRICTS.length, 5, 'Midnight Rescue must provide 5 escalating districts');
  assert.equal(Object.keys(ZR_WEAPONS).length, 8, 'Midnight Rescue must provide 8 unlockable Akimbo & Exotic weapons');
  assert.equal(ZR_BOONS.length, 12, 'Midnight Rescue must provide 12 Roguelite Soul Boons');

  // Verify ProfileStore load/save & schema version guard
  const memMap = new Map();
  const mockPlat = {
    kind: 'web',
    defaultMode: 'minigame-iaa',
    supportsRewardAd: false,
    supportsHaptics: false,
    getStorage: (k) => memMap.get(k) ?? null,
    setStorage: (k, v) => memMap.set(k, v),
    removeStorage: (k) => memMap.delete(k),
    showRewardAd: async () => false,
    vibrateShort: () => {},
    unlockAchievement: () => {},
  };
  ProfileStore.save(mockPlat, 'k_test', 1, { coins: 240, upgrades: { a: 2, b: 1 } });
  const loadedOk = ProfileStore.load(mockPlat, 'k_test', 1, () => ({ coins: 0, upgrades: { a: 0, b: 0, c: 3 } }));
  assert.equal(loadedOk.coins, 240);
  assert.equal(loadedOk.upgrades.a, 2);
  assert.equal(loadedOk.upgrades.c, 3, 'Nested missing upgrade keys must merge defaults cleanly');
  const loadedMismatch = ProfileStore.load(mockPlat, 'k_test', 2, () => ({ coins: 0, upgrades: { a: 0, b: 0, c: 3 } }));
  assert.equal(loadedMismatch.coins, 0, 'Mismatched schema version must cleanly fall back to defaults');
  const draftSample = pickUniqueDraft(ZR_BOONS, 3, rng, new Set(['vital_shield']));
  assert.equal(draftSample.length, 3);
  assert.equal(new Set(draftSample.map((b) => b.id)).size, 3, 'Draft picks must be unique');
  assert.ok(!draftSample.some((b) => b.id === 'vital_shield'), 'Excluded boon must not appear in draft');

  // Campaign mode District 3: Riot Shield frontal block + Bomber AoE explosion + 2-Soul Boon Draft + Overtime VIP 1.8x!
  zr.startRun(rng, { districtIndex: 2, weaponId: 'soul_revolver', campaignMode: true, upgrades: { maxHp: 2, insurance: 2 } });
  assert.equal(zr.maxHp, 130, 'Meta maxHp Lv.2 must add +30 HP');
  const shieldZ = zr.zombies.find((z) => z.kind === 'shield' && z.alive);
  assert.ok(shieldZ, 'District 3 must spawn Shield zombies');
  shieldZ.x = zr.px + 3;
  shieldZ.z = zr.pz;
  shieldZ.yaw = -Math.PI * 0.5; // Facing directly toward player (-X)
  let shieldBlocked = false;
  for (let i = 0; i < 10; i++) {
    const sev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: shieldZ.x, aimZ: shieldZ.z, fireHeld: true, novaPressed: false, dashPressed: false },
      rng
    );
    if (sev.hits.some((h) => h.blocked)) {
      shieldBlocked = true;
      break;
    }
  }
  assert.equal(shieldBlocked, true, 'Shooting Riot Shield zombie from the front must trigger shield block');

  // Kill a Bomber zombie -> must emit AoE explosion!
  const bomberZ = zr.zombies.find((z) => z.kind === 'bomber' && z.alive);
  assert.ok(bomberZ, 'District 3 must spawn Bomber zombies');
  bomberZ.hp = 10;
  bomberZ.x = zr.px + 2.5;
  bomberZ.z = zr.pz;
  zr.fireCooldown = 0;
  zr.hitstopTimer = 0;
  let boomSeen = false;
  for (let i = 0; i < 8; i++) {
    const bev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: bomberZ.x, aimZ: bomberZ.z, fireHeld: true, novaPressed: false, dashPressed: false },
      rng
    );
    if (bev.explosions.length > 0) {
      boomSeen = true;
      break;
    }
  }
  assert.equal(boomSeen, true, 'Eliminating Bomber zombie must trigger orange AoE barrel explosion');

  // Rescue 2nd soul -> triggers 3-card Soul Boon Draft!
  zr.souls[0].saved = true;
  zr.souls[1].rescueProgress = 0.99;
  zr.px = zr.souls[1].x;
  zr.pz = zr.souls[1].z;
  zr.hitstopTimer = 0;
  const draftEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 3, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(draftEv.draftReady, true, 'Rescuing every 2nd soul must trigger 3-choice Soul Boon draft');
  assert.equal(zr.pendingDraft?.length, 3);
  assert.equal(zr.applyBoon('vital_shield'), true);
  assert.equal(zr.maxHp, 160, 'vital_shield boon must immediately boost maxHp by +30');

  // Extraction + Blood-Moon Overtime VIP 1.8x insurance payout check!
  for (const s of zr.souls) s.saved = true;
  zr.pendingDraft = null;
  zr.hitstopTimer = 0;
  const extEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(extEv.extractionOpened, true, 'Saving all district souls in campaign mode opens Extraction');
  zr.pendingDraft = null;
  const basePay = zr.computeInsurancePayout(true);
  assert.equal(zr.startOvertime(rng), true, 'Blood-Moon Overtime must activate cleanly');
  assert.ok(zr.souls.some((s) => s.isVip && !s.saved), 'Overtime must spawn Golden VIP soul');
  zr.vipSaved = true;
  const vipPay = zr.computeInsurancePayout(true);
  assert.ok(vipPay.totalCredits > basePay.totalCredits, 'Rescuing VIP soul must multiply insurance payout (1.8x)');

  // Test Weapon #5 (Twin Arc Casters — Chain Lightning across cluster + Riot Shield break!)
  zr.startRun(rng, { districtIndex: 2, weaponId: 'arc_taser', campaignMode: true });
  const arcZ1 = zr.zombies[0];
  const arcZ2 = zr.zombies[1];
  assert.ok(arcZ1 && arcZ2);
  arcZ1.alive = true;
  arcZ1.kind = 'shield';
  arcZ1.shieldBroken = false;
  arcZ1.hp = 120;
  arcZ1.x = zr.px + 2.8;
  arcZ1.z = zr.pz;
  arcZ2.alive = true;
  arcZ2.kind = 'shambler';
  arcZ2.hp = 120;
  arcZ2.x = zr.px + 4.8;
  arcZ2.z = zr.pz + 1.0;
  zr.fireCooldown = 0;
  zr.hitstopTimer = 0;
  let arcFired = false;
  for (let i = 0; i < 12; i++) {
    const aev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: arcZ1.x, aimZ: arcZ1.z, fireHeld: true, novaPressed: false, dashPressed: false },
      rng
    );
    if (aev.lightningArcs.length >= 1) {
      arcFired = true;
      break;
    }
  }
  assert.equal(arcFired, true, 'Twin Arc Casters must emit jagged chain lightning arcs to nearby zombies');
  assert.ok(arcZ2.hp < 120, 'Chain lightning must damage adjacent zombie in cluster');

  // Test Weapon #6 (Soul Plasma Cannon — 3.4m AoE Blast!)
  zr.startRun(rng, { districtIndex: 2, weaponId: 'plasma_gl', campaignMode: true });
  const plZ1 = zr.zombies[0];
  const plZ2 = zr.zombies[1];
  assert.ok(plZ1 && plZ2);
  plZ1.alive = true;
  plZ1.hp = 140;
  plZ1.x = zr.px + 3.0;
  plZ1.z = zr.pz;
  plZ2.alive = true;
  plZ2.hp = 140;
  plZ2.x = zr.px + 4.8;
  plZ2.z = zr.pz + 0.8;
  zr.fireCooldown = 0;
  zr.hitstopTimer = 0;
  let plasmaBoom = false;
  for (let i = 0; i < 14; i++) {
    const pev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: plZ1.x, aimZ: plZ1.z, fireHeld: true, novaPressed: false, dashPressed: false },
      rng
    );
    if (pev.explosions.length >= 1) {
      plasmaBoom = true;
      break;
    }
  }
  assert.equal(plasmaBoom, true, 'Soul Plasma Cannon must detonate in 3.4m AoE blast on impact');
  assert.ok(plZ2.hp < 140, 'Plasma Cannon AoE blast must splash nearby zombies');

  // Test Non-Shooting Street Gameplay: Fuel Drums, EMP Pylon, Supply Crate, [Q] Sentry Turret, [R] Cryo Beacon, Fuse Generator & District 5 Boss!
  zr.startRun(rng, { districtIndex: 4, weaponId: 'akimbo_9mm', campaignMode: true });
  assert.ok(zr.barrels.length >= 4 && zr.empPylons.length >= 3 && zr.generators.length >= 2, 'Street must spawn Barrels, EMP Pylons & Fuse Generators');
  zr.soulEnergy = 40;
  // Deploy [Q] Auto-Sentry Turret + [R] Cryo-Heal Beacon
  const deployEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false, turretPressed: true, cryoPressed: true },
    rng
  );
  assert.ok(deployEv.turretDeployed !== null && zr.gadgets.length === 2, 'Must deploy both Auto-Sentry Turret [Q] and Cryo-Heal Beacon [R]');
  // Hack Street Fuse Generator!
  const gen0 = zr.generators[0];
  zr.px = gen0.x;
  zr.pz = gen0.z;
  zr.collateralPercent = 25;
  gen0.progress = 0.98;
  const genEv = zr.step(
    ZR_FIXED_DT * 4,
    { moveX: 0, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(genEv.generatorHacked !== null && gen0.hacked === true, 'Standing at Fuse Generator must hack street power');
  assert.ok(zr.collateralPercent < 25 && zr.bonusCredits >= 40, 'Hacking generator must reduce collateral risk and grant bonus credits');
  // Trigger High-Voltage Streetlight EMP Pylon!
  const emp0 = zr.empPylons[0];
  zr.px = emp0.x;
  zr.pz = emp0.z;
  emp0.chargeProgress = 0.98;
  zr.zombies[0].alive = true;
  zr.zombies[0].x = emp0.x + 2.0;
  zr.zombies[0].z = emp0.z;
  const empEv = zr.step(
    ZR_FIXED_DT * 3,
    { moveX: 0, moveZ: 0, aimX: emp0.x + 3, aimZ: emp0.z, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(empEv.empTriggered !== null && empEv.lightningArcs.length >= 1, 'EMP Pylon must shock nearby zombies with lightning arcs');
  // Claim Air-Drop Supply Crate!
  zr.hitstopTimer = 0;
  zr.supplyCrate = { active: true, x: zr.px, z: zr.pz, captureProgress: 0.98, life: 10 };
  const crateEv = zr.step(
    ZR_FIXED_DT * 3,
    { moveX: 0, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(crateEv.crateClaimed !== null && zr.overdriveTimer > 0, 'Claiming Supply Crate must grant Overdrive buff');
  // District 5 Final Street Boss — Spawn + Fuel Drum Trap Stun + Defeat!
  zr.hitstopTimer = 0;
  zr.spawnStreetBoss();
  assert.ok(zr.boss && zr.boss.alive, 'District 5 Street Boss must spawn cleanly');
  const br0 = zr.barrels[0];
  br0.alive = true;
  zr.boss.x = br0.x;
  zr.boss.z = br0.z;
  zr.boss.state = 'charging';
  zr.boss.stateTimer = 0.5;
  zr.boss.chargeDirX = 1;
  zr.boss.chargeDirZ = 0;
  const trapEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(trapEv.bossStunned, true, 'Luring charging Street Boss into Fuel Drum must detonate and STUN the Boss!');
  assert.equal(br0.alive, false, 'Fuel Drum must be consumed on detonation');
  assert.ok(zr.boss.hp < zr.boss.maxHp, 'Fuel Drum trap must deal heavy damage to Boss');

  // Endless 4-Biome Procedural Street Generator, Sawtooth Threat, Spitter/Howler, Evolutions, Contracts & 3 Missions!
  const { generateProceduralStreet, verifyZrStreetPlayable, computeZrEndlessThreat } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueGenerator.ts',
    'test_zr_gen'
  );
  const { ZR_EVOLUTIONS, ZR_CONTRACTS } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts',
    'test_zr_cfg2'
  );
  assert.equal(ZR_EVOLUTIONS.length, 8, 'Midnight Rescue must provide 8 Super-Weapon Evolutions');
  assert.equal(ZR_CONTRACTS.length, 3, 'Midnight Rescue must provide 3 stackable Hazard Contracts');
  const seenBiomes = new Set();
  for (let d = 6; d <= 17; d++) {
    const layout = generateProceduralStreet(d, 0x7711aa);
    assert.equal(verifyZrStreetPlayable(layout), true, `Endless District ${d} (${layout.biome}) must pass playability verifier`);
    seenBiomes.add(layout.biome);
  }
  assert.equal(seenBiomes.size, 5, 'Endless districts must cycle through all 5 distinct 3D Biomes');
  assert.equal(seenBiomes.has('subway_yard'), true, '5th Biome subway_yard must be active in Endless rotation');
  const th6 = computeZrEndlessThreat(6);
  const th12 = computeZrEndlessThreat(12);
  const th17 = computeZrEndlessThreat(17);
  assert.ok(th6.tier === 1 && th12.tier === 3 && th17.tier === 4, 'Sawtooth Endless Threat tiers must escalate across D6 -> D12 -> D17');
  assert.ok(th17.hpScale > th12.hpScale && th12.hpScale > th6.hpScale, 'Endless zombie HP scale must climb steadily');

  // Test Cargo Docks + Hive Purge + Spitter Acid Pool + Howler Frenzy + Mjolnir Super-Weapon Evolution!
  zr.startEndlessDistrict(7, rng, {
    weaponId: 'arc_taser',
    keepBoons: { nova_chain: 2 },
    contracts: ['strict_insurance', 'blood_speed', 'iron_night'],
    biomeOverride: 'cargo_docks',
    missionOverride: 'hive_purge',
  });
  assert.equal(zr.endlessMode, true);
  assert.equal(zr.activeBiome, 'cargo_docks');
  assert.equal(zr.activeMission, 'hive_purge');
  assert.equal(zr.hives.length, 3, 'Hive Purge mission must spawn 3 Blood Hives');
  assert.equal(zr.getCollateralLimit(), 50, 'strict_insurance contract must tighten collateral limit to 50%');
  assert.equal(zr.maxHp, 75, 'iron_night contract must cap base maxHp to 75%');
  assert.equal(zr.getActiveEvolution()?.id, 'evo_mjolnir', 'Arc Taser + 2x nova_chain must awaken Super-Weapon Mjolnir');
  const pay3Contracts = zr.computeInsurancePayout(true);
  assert.equal(pay3Contracts.contractMultiplier, 2.2, '3 stacked Hazard Contracts must yield 2.2x (+120%) payout multiplier');

  // Verify Spitter lobs Acid Pool & Howler triggers Frenzy Aura!
  const spitZ = zr.zombies.find((z) => z.kind === 'spitter' && z.alive);
  const howlZ = zr.zombies.find((z) => z.kind === 'howler' && z.alive);
  assert.ok(spitZ && howlZ, 'Endless street pack must include Spitter & Howler elites');
  spitZ.x = zr.px + 6.0;
  spitZ.z = zr.pz;
  spitZ.actionTimer = 0.01;
  howlZ.x = zr.px - 6.0;
  howlZ.z = zr.pz;
  howlZ.actionTimer = 0.01;
  zr.hitstopTimer = 0;
  const eliteEv = zr.step(
    ZR_FIXED_DT * 2,
    { moveX: 0, moveZ: 0, aimX: zr.px + 2, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(zr.acidPools.length >= 1, 'Spitter must spawn glowing Acid Pool hazard');
  assert.equal(eliteEv.howlerBuffed, true, 'Howler must emit Frenzy speed aura');

  // Verify Holdout Mission charges progress & Evo Judgment guarantees ZERO collateral on car hits!
  zr.startEndlessDistrict(8, rng, {
    weaponId: 'akimbo_9mm',
    keepBoons: { zero_coll_crit: 2 },
    biomeOverride: 'neon_plaza',
    missionOverride: 'holdout',
  });
  assert.equal(zr.getActiveEvolution()?.id, 'evo_judgment', 'Akimbo 9mm + 2x zero_coll_crit must awaken Judgment');
  zr.px = 0;
  zr.pz = -0.5;
  zr.step(ZR_FIXED_DT * 10, { moveX: 0, moveZ: 0, aimX: 4, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.ok(zr.holdoutProgress > 0, 'Standing in central beacon during Holdout must advance holdoutProgress');
  const carProp = zr.streetProps.find((p) => p.kind === 'car');
  assert.ok(carProp);
  zr.px = carProp.x - 3.5;
  zr.pz = carProp.z;
  zr.collateralPercent = 0;
  for (let i = 0; i < 12; i++) {
    zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: carProp.x, aimZ: carProp.z, fireHeld: true, novaPressed: false, dashPressed: false }, rng);
  }
  assert.equal(zr.collateralPercent, 0, 'Super-Weapon Evo Judgment must guarantee ZERO collateral damage when hitting vehicles');

  // Stage 2: Shared GamepadPoller, 5 Coatings, 8 Steam/TapTap Achievements & Boss Phase-2 Double-Charge!
  const { GamepadPoller, shapeStickAxes } = await loadTsModule('packages/framework/mvp/GamepadHelper.ts', 'test_gp');
  assert.deepEqual(shapeStickAxes(0.05, 0.05, 0.16), { x: 0, y: 0 }, 'Small stick jitter inside deadzone must zero out');
  const gp = new GamepadPoller();
  const s1 = gp.poll({ id: 'SteamDeck', axes: [0.8, 0, 0.9, -0.2], buttons: [{ pressed: true }, { pressed: false }, { pressed: false }, { pressed: false }, { pressed: false }, { pressed: false }, { pressed: false, value: 0 }, { pressed: true, value: 1 }] });
  assert.equal(s1.connected, true);
  assert.equal(s1.aJust, true, 'First frame button A press must fire rising-edge aJust');
  assert.ok(s1.lx > 0.5 && s1.rt >= 0.9, 'Gamepad axes & RT trigger must shape cleanly');
  const s2 = gp.poll({ id: 'SteamDeck', axes: [0.8, 0, 0.9, -0.2], buttons: [{ pressed: true }, { pressed: false }] });
  assert.equal(s2.aJust, false, 'Holding button A on frame 2 must not re-fire aJust');

  const { ZR_SKINS, ZR_ACHIEVEMENTS, createDefaultZrProfile, grantZrAchievement } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts',
    'test_zr_s2'
  );
  assert.equal(ZR_SKINS.length, 5, 'Midnight Rescue must provide 5 unlockable Hero/Laser coatings');
  assert.equal(ZR_ACHIEVEMENTS.length, 8, 'Midnight Rescue must provide 8 Steam/TapTap achievements');
  const zrProf = createDefaultZrProfile();
  const ach1 = grantZrAchievement(zrProf, 'juggernaut_down');
  assert.ok(ach1 && zrProf.soulCredits === ach1.rewardCredits, 'Granting achievement must pay Soul Credits');
  assert.equal(zrProf.unlockedSkins.includes('gilded_reaper'), true, 'Defeating Juggernaut achievement must auto-unlock Prestige Gilded Reaper skin');
  assert.equal(grantZrAchievement(zrProf, 'juggernaut_down'), null, 'Achievements must be idempotent');

  // Verify Juggernaut Phase-2 Enrage event & Double-Charge Rush Combo!
  zr.startRun(rng, { districtIndex: 4, weaponId: 'soul_revolver', campaignMode: true });
  zr.spawnStreetBoss();
  zr.boss.hp = Math.round(zr.boss.maxHp * 0.51);
  zr.boss.x = zr.px + 2.5;
  zr.boss.z = zr.pz;
  zr.fireCooldown = 0;
  let zrP2Seen = false;
  for (let i = 0; i < 8; i++) {
    const ev = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.boss.x, aimZ: zr.boss.z, fireHeld: true, novaPressed: false, dashPressed: false }, rng);
    if (ev.bossPhase2) { zrP2Seen = true; break; }
  }
  assert.equal(zrP2Seen, true, 'Dropping Juggernaut below 50% HP must emit bossPhase2 spectacle event');
  assert.equal(zr.boss.phase, 2);
  zr.boss.x = 0;
  zr.boss.z = 3.8;
  zr.boss.state = 'charging';
  zr.boss.stateTimer = 0.01;
  zr.boss.chargeComboLeft = 1;
  zr.hitstopTimer = 0;
  zr.step(ZR_FIXED_DT * 2, { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.equal(zr.boss.state, 'charge_telegraph', 'Phase-2 Juggernaut must chain immediately into a Double-Charge rush!');

  // Stage 3: 5th Subway Biome + 3 Street Boss Variants (Juggernaut / Plague Queen Acid Barrage / Voltaic Warden Tesla Blink)!
  assert.equal(computeZrEndlessThreat(6).bossVariant, 'juggernaut', 'Endless D6 Boss must be Juggernaut');
  assert.equal(computeZrEndlessThreat(8).bossVariant, 'plague_queen', 'Endless D8 Boss must be Plague Queen');
  assert.equal(computeZrEndlessThreat(10).bossVariant, 'voltaic_warden', 'Endless D10 Boss must be Voltaic Warden');

  zr.startEndlessDistrict(8, rng, { biomeOverride: 'subway_yard', missionOverride: 'rescue' });
  assert.equal(zr.activeBiome, 'subway_yard');
  zr.spawnStreetBoss();
  assert.equal(zr.boss.variant, 'plague_queen');
  zr.acidPools = [];
  zr.boss.x = zr.px + 9.0;
  zr.boss.z = zr.pz;
  zr.boss.attackCooldown = 0.01;
  zr.hitstopTimer = 0;
  zr.step(ZR_FIXED_DT * 2, { moveX: 0, moveZ: 0, aimX: zr.boss.x, aimZ: zr.boss.z, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.ok(zr.acidPools.length >= 3, 'Plague Queen Boss must unleash 3-pool Bio-Toxic Acid Barrage');

  zr.startEndlessDistrict(10, rng);
  zr.spawnStreetBoss();
  assert.equal(zr.boss.variant, 'voltaic_warden');
  zr.boss.x = zr.px + 10.0;
  zr.boss.z = zr.pz;
  const oldWx = zr.boss.x;
  zr.boss.attackCooldown = 0.01;
  zr.hitstopTimer = 0;
  const vwEv = zr.step(ZR_FIXED_DT * 2, { moveX: 0, moveZ: 0, aimX: zr.boss.x, aimZ: zr.boss.z, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.ok(vwEv.lightningArcs.length >= 3, 'Voltaic Warden Tesla Blink must emit 3 jagged EMP lightning arcs');
  assert.ok(Math.abs(zr.boss.x - oldWx) > 1.0, 'Voltaic Warden must teleport to flank player');

  // Stage 4: Boss Rush (3-Stage Boss Gauntlet), 4th Convoy Escort Mission, 8th Enemy Stalker & Orbital Soul Wingman!
  zr.startBossRushStage(0, rng);
  assert.equal(zr.bossRushMode, true);
  assert.equal(zr.activeBiome, 'cargo_docks');
  assert.equal(zr.boss?.variant, 'juggernaut');
  zr.startBossRushStage(1, rng);
  assert.equal(zr.activeBiome, 'subway_yard');
  assert.equal(zr.boss?.variant, 'plague_queen');
  zr.startBossRushStage(2, rng);
  assert.equal(zr.activeBiome, 'neon_plaza');
  assert.equal(zr.boss?.variant, 'voltaic_warden');

  // Verify Orbital Soul Wingman ([G]) deploys & auto-zaps nearest zombie with zero collateral!
  zr.soulEnergy = 30;
  zr.zombies[0].alive = true;
  zr.zombies[0].hp = 90;
  zr.zombies[0].x = zr.px + 3.0;
  zr.zombies[0].z = zr.pz;
  const wmEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false, wingmanPressed: true },
    rng
  );
  assert.equal(wmEv.wingmanDeployed, true, 'Pressing [G] with >=14 Soul must deploy Orbital Soul Wingman');
  assert.equal(zr.wingman.active, true);
  zr.wingman.fireTimer = 0.01;
  const wmZapEv = zr.step(
    ZR_FIXED_DT * 2,
    { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(wmZapEv.lightningArcs.length >= 1, 'Orbital Soul Wingman must auto-fire cyan plasma lightning arc');
  assert.ok(zr.zombies[0].hp < 90, 'Orbital Soul Wingman must damage nearest zombie');

  // Verify 8th Enemy Archetype: Stalker Shadow-Blink behind hero!
  const stkZ = zr.zombies.find((z) => z.kind === 'stalker' && z.alive);
  assert.ok(stkZ, 'Boss Rush / Endless pack must include Stalker Shadow-Blink assassin');
  stkZ.x = zr.px + 7.5;
  stkZ.z = zr.pz;
  stkZ.actionTimer = 0.01;
  zr.hitstopTimer = 0;
  const stkEv = zr.step(
    ZR_FIXED_DT * 2,
    { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(stkEv.stalkerBlinked !== null, 'Stalker assassin must shadow-blink behind player');

  // Verify 4th Endless Mission: Armored Tactical Evac Convoy Van Escort!
  zr.startEndlessDistrict(9, rng, { biomeOverride: 'cargo_docks', missionOverride: 'convoy' });
  assert.equal(zr.activeMission, 'convoy');
  assert.ok(zr.convoyVan && zr.convoyVan.active, 'Convoy mission must spawn Armored Evac Van');
  zr.px = zr.convoyVan.x + 1.5;
  zr.pz = zr.convoyVan.z;
  const startVanX = zr.convoyVan.x;
  zr.step(
    ZR_FIXED_DT * 10,
    { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.ok(zr.convoyVan.x > startVanX && zr.convoyVan.progress > 0, 'Standing near Convoy Van must advance escort progress');
  zr.convoyVan.x = zr.convoyVan.endX - 0.05;
  zr.convoyVan.draftGiven = true;
  zr.px = zr.convoyVan.x;
  const convEndEv = zr.step(
    ZR_FIXED_DT * 6,
    { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(convEndEv.convoyArrived, true, 'Convoy Van reaching destination must trigger EMP arrival blast');

  // Stage 5: 8 Weapons (Cryo-Beam #7 & Void Chakram #8), 16 Weapon Branches & [B] Mid-Combat Branch Toggle!
  const { ZR_WEAPON_ORDER: ZR_WEP_ORD5, ZR_WEAPON_BRANCHES, ZR_EVOLUTIONS: ZR_EVOS5 } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts',
    'test_zr_cfg5'
  );
  assert.equal(ZR_WEP_ORD5.length, 8, 'Midnight Rescue must offer 8 distinct weapons including Cryo-Beam & Void Chakram');
  assert.equal(Object.keys(ZR_WEAPON_BRANCHES).length, 8, 'All 8 weapons must have dual A/B branches (16 builds)');
  assert.equal(ZR_EVOS5.length, 8, 'All 8 weapons must have Super-Weapon Evolutions');

  // Test Weapon #7 Cryo-Beam (Branch B Shatter Lance): chills enemies & shatters frozen kills into AoE burst!
  zr.startRun(rng, { weaponId: 'cryo_beam', weaponBranch: 'B', districtIndex: 0 });
  zr.px = 0; zr.pz = 0; zr.fireCooldown = 0; zr.hitstopTimer = 0;
  const cz0 = zr.zombies[0];
  const cz1 = zr.zombies[1];
  cz0.x = 3.2; cz0.z = 0; cz0.hp = 20; cz0.slowTimer = 2.0;
  cz1.x = 4.6; cz1.z = 0.6; cz1.hp = 80;
  let cryoShatter = false;
  for (let i = 0; i < 12; i++) {
    const cev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: i === 0, novaPressed: false, dashPressed: false },
      rng
    );
    if (cev.explosions.length > 0 && cz1.hp < 80) {
      cryoShatter = true;
      break;
    }
  }
  assert.equal(cryoShatter, true, 'Cryo-Beam kill must trigger Cryo Shatter AoE burst & chill nearby zombies');

  // Test Weapon #8 Void Chakram (Branch B Twin Blade): throws 2 discs & auto-ricochets between zombies!
  zr.startRun(rng, { weaponId: 'void_chakram', weaponBranch: 'A', districtIndex: 0 });
  const btEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: false, branchTogglePressed: true },
    rng
  );
  assert.equal(zr.weaponBranch, 'B', 'Pressing [B] must swap Zombie Rescue weapon branch A <-> B');
  assert.equal(btEv.branchToggled?.slot, 'B');
  zr.px = 0; zr.pz = 0; zr.fireCooldown = 0; zr.hitstopTimer = 0;
  const vz0 = zr.zombies[0];
  const vz1 = zr.zombies[1];
  vz0.x = 3.0; vz0.z = 0; vz0.hp = 200;
  vz1.x = 5.2; vz1.z = 2.2; vz1.hp = 200;
  let bouncedArc = false;
  for (let i = 0; i < 14; i++) {
    const vev = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: 4, aimZ: 0, fireHeld: i === 0, novaPressed: false, dashPressed: false },
      rng
    );
    if (i === 0) assert.ok(zr.bullets.length >= 2, 'Void Chakram Branch B must throw twin converging blades');
    if (vev.lightningArcs.length > 0) {
      bouncedArc = true;
      break;
    }
  }
  assert.equal(bouncedArc, true, 'Void Chakram must auto-ricochet boomerang onto adjacent zombies');

  // Stage 6: 4 Tactical Agents, 24 Weapon Branches (A/B/C), Vortex GL & Vampire Chakram!
  const { ZR_OPERATORS } = await loadTsModule(
    'projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts',
    'test_zr_cfg6'
  );
  assert.equal(ZR_OPERATORS.length, 5, 'Midnight Rescue must provide 5 playable Tactical Agents');
  for (const wid of ZR_WEP_ORD5) {
    assert.ok(ZR_WEAPON_BRANCHES[wid].A && ZR_WEAPON_BRANCHES[wid].B && ZR_WEAPON_BRANCHES[wid].C, `${wid} must have A/B/C branches (24 builds)`);
  }
  // Engineer Agent: +15 starting Soul & +40% Wingman duration!
  zr.startRun(rng, { operatorId: 'engineer', weaponId: 'akimbo_9mm', weaponBranch: 'A', districtIndex: 0 });
  assert.ok(zr.soulEnergy >= 34, 'Engineer Agent must grant +15 starting Soul energy');
  assert.equal(zr.deployWingman(), true);
  assert.ok(zr.wingman.maxLife >= 30, 'Engineer Agent must extend Wingman duration by +40%');
  // Branch toggle A -> B -> C -> A
  assert.equal(zr.toggleWeaponBranch(), 'B');
  assert.equal(zr.toggleWeaponBranch(), 'C');
  assert.equal(zr.toggleWeaponBranch(), 'A');
  // Medic Agent: +30 Max HP & Frost Chill on Soul rescue!
  zr.startRun(rng, { operatorId: 'medic', weaponId: 'akimbo_9mm', weaponBranch: 'C', districtIndex: 0 });
  assert.equal(zr.maxHp, 130, 'Medic Agent must grant +30 Max HP');
  // Branch C Smart 9mm: Zero collateral when shooting parked SUV!
  const car6 = ZR_STREET_PROPS[0];
  zr.px = car6.x - 4; zr.pz = car6.z; zr.collateralPercent = 0; zr.fireCooldown = 0;
  for (let i = 0; i < 12; i++) {
    zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: car6.x, aimZ: car6.z, fireHeld: true, novaPressed: false, dashPressed: false }, rng);
  }
  assert.equal(zr.collateralPercent, 0, 'Branch C Smart 9mm must inflict zero collateral on vehicles');
  // Branch C Plasma GL Vortex: pulls nearby zombies inward on blast!
  zr.startRun(rng, { operatorId: 'reaper', weaponId: 'plasma_gl', weaponBranch: 'C', districtIndex: 0 });
  zr.px = 0; zr.pz = 0; zr.fireCooldown = 0; zr.hitstopTimer = 0;
  const gvz0 = zr.zombies[0];
  const gvz1 = zr.zombies[1];
  gvz0.x = 3.2; gvz0.z = 0; gvz0.hp = 180;
  gvz1.x = 7.4; gvz1.z = 0; gvz1.hp = 180;
  const distBeforePull = Math.abs(gvz1.x - gvz0.x);
  for (let i = 0; i < 14; i++) {
    const gev = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: gvz0.x, aimZ: gvz0.z, fireHeld: i === 0, novaPressed: false, dashPressed: false }, rng);
    if (gev.explosions.length > 0) break;
  }
  assert.ok(Math.abs(gvz1.x - gvz0.x) < distBeforePull - 0.5, 'Branch C Plasma GL Vortex must pull adjacent zombies inward');
  // Branch C Void Chakram Vampire: heals HP & restores Soul on kill!
  zr.startRun(rng, { operatorId: 'reaper', weaponId: 'void_chakram', weaponBranch: 'C', districtIndex: 0 });
  zr.px = 0; zr.pz = 0; zr.hp = 70; zr.soulEnergy = 20; zr.fireCooldown = 0; zr.hitstopTimer = 0;
  const vampZ = zr.zombies[0];
  vampZ.x = 3.0; vampZ.z = 0; vampZ.hp = 15;
  for (let i = 0; i < 10; i++) {
    zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: vampZ.x, aimZ: vampZ.z, fireHeld: i === 0, novaPressed: false, dashPressed: false }, rng);
    if (!vampZ.alive) break;
  }
  assert.equal(vampZ.alive, false);
  assert.ok(zr.hp > 70 && zr.soulEnergy > 20, 'Branch C Vampire Chakram kill must heal HP and grant bonus Soul');

  console.log('[test-sandbox-3] PASS 5: sb-zombie-rescue (4 Agents, 8 Weapons x 3 Branches = 24 Builds, Boss Rush, Convoy, 5 Biomes & Wingman)');
}

// 6. Test sb-arena-fps (3D Greybox Grapple Arena FPS)
{
  const { ArenaFpsModel, AFPS_FIXED_DT, FPS_WEAPONS, FPS_WEAPON_BRANCHES, getArenaRampHeight } = await loadTsModule(
    'projects/sb-arena-fps/src/game/ArenaFpsModel.ts',
    'test_afps'
  );
  assert.equal(Object.keys(FPS_WEAPONS).length, 6, 'Arena FPS must provide 6 distinct 3D weapons including Arc Railgun');
  assert.equal(Object.keys(FPS_WEAPON_BRANCHES).length, 6, 'All 6 Arena FPS weapons must have dual A/B branches (12 builds)');
  assert.ok(FPS_WEAPONS.smg.moveSpeedMult > 1.05, 'Pulse SMG must grant increased sprint mobility');
  // Verify Central Sloped Ramp geometry elevation (z=+8 -> 0m, z=+3 -> 1.5m, z=-2 -> 3.0m)
  assert.ok(Math.abs(getArenaRampHeight(0, 3.0) - 1.5) < 0.05, 'Center of sloped ramp must elevate smoothly to 1.5m');
  assert.ok(Math.abs(getArenaRampHeight(0, -2.0) - 3.0) < 0.05, 'Top of sloped ramp must match 3.0m upper deck');

  const fps = new ArenaFpsModel();
  let s = 73;
  const rng = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  fps.startMatch(rng);
  assert.equal(fps.bots.filter((b) => b.team === 'blue').length, 2, '2 Blue AI allies + Player = 3v3');
  assert.equal(fps.bots.filter((b) => b.team === 'red').length, 3, '3 Red AI enemies = 3v3');

  // Test Grappling Hook attachment onto left greybox ledge/wall!
  fps.px = 0;
  fps.py = 3.2;
  fps.pz = 0;
  const grpEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: true,
      grapplePressed: true,
      fireHeld: false,
      reloadPressed: false,
      weaponSwitch: null,
      aimYaw: -Math.PI * 0.5, // Looking straight at left wall (x = -16)
      aimPitch: 0.32,
    },
    rng
  );
  assert.equal(grpEv.grappleAttached, true, 'Grapple raycast must attach to greybox arena wall');
  assert.equal(fps.grappling, true);
  assert.ok(fps.vx < -0.2, 'Active grapple must pull player toward anchor wall');

  // Place a Red Bot directly ahead & shoot with Assault Rifle (15 dmg) + Rail Sniper (65 dmg)!
  const red = fps.bots.find((b) => b.team === 'red');
  assert.ok(red);
  fps.px = 0;
  fps.py = 3.0;
  fps.pz = -4;
  fps.grappling = false;
  red.x = 0;
  red.y = 3.0;
  red.z = -10;
  red.hp = 90;
  const shotEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: true,
      reloadPressed: false,
      weaponSwitch: 'rifle',
      aimYaw: Math.PI,
      aimPitch: -0.05,
    },
    rng
  );
  assert.equal(shotEv.fired, true);
  assert.ok(shotEv.popups.length >= 1, 'Rifle hitscan must hit Red Bot ahead');
  assert.ok(red.hp <= 75, 'Rifle shot must deal >= 15 damage');

  // Switch to Sniper & fire
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  const snipEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: true,
      reloadPressed: false,
      weaponSwitch: 'sniper',
      aimYaw: Math.PI,
      aimPitch: -0.05,
    },
    rng
  );
  assert.equal(fps.weapon, 'sniper');
  assert.equal(snipEv.fired, true);
  assert.ok(fps.blueScore >= 1 || red.hp <= 15, 'Sniper heavy beam must deal >= 65 damage');

  // Test Rail Sniper Multi-Target Pierce (line up 2 red bots along -Z)
  const reds = fps.bots.filter((b) => b.team === 'red');
  assert.ok(reds.length >= 2);
  reds[0].alive = true;
  reds[0].hp = 90;
  reds[0].x = 0;
  reds[0].y = 3.0;
  reds[0].z = -9;
  reds[1].alive = true;
  reds[1].hp = 90;
  reds[1].x = 0;
  reds[1].y = 3.0;
  reds[1].z = -14;
  fps.px = 0;
  fps.py = 3.0;
  fps.pz = -4;
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  const pierceEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: true,
      reloadPressed: false,
      weaponSwitch: 'sniper',
      aimYaw: Math.PI,
      aimPitch: -0.05,
    },
    rng
  );
  assert.ok(pierceEv.popups.length >= 2, 'Rail Sniper must pierce through multiple aligned bots');

  // Test Rotary Plasma Launcher [5] — Physical Rocket + AoE Splash + Zero-Self-Damage Rocket Jump!
  fps.px = 0;
  fps.py = 0.0;
  fps.pz = 10.0;
  fps.vx = 0;
  fps.vy = 0;
  fps.vz = 0;
  fps.hp = 100;
  fps.grounded = true;
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  const launchEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: true,
      reloadPressed: false,
      weaponSwitch: 'launcher',
      aimYaw: Math.PI,
      aimPitch: -1.2, // Aim downward at feet for a Rocket Jump!
    },
    rng
  );
  assert.equal(fps.weapon, 'launcher');
  assert.equal(launchEv.fired, true);
  assert.equal(fps.rockets.length, 1, 'Plasma Launcher must spawn a physical 3D rocket');
  let rjSeen = false;
  for (let i = 0; i < 12; i++) {
    const rev = fps.step(
      AFPS_FIXED_DT,
      {
        forward: 0,
        right: 0,
        jumpPressed: false,
        grappleHeld: false,
        grapplePressed: false,
        fireHeld: false,
        reloadPressed: false,
        weaponSwitch: null,
        aimYaw: Math.PI,
        aimPitch: -1.2,
      },
      rng
    );
    if (rev.rocketExplosions.some((e) => e.rocketJump)) {
      rjSeen = true;
      break;
    }
  }
  assert.equal(rjSeen, true, 'Close Plasma Rocket detonation must trigger Rocket Jump launch');
  assert.equal(fps.hp, 100, 'Rocket Jump must inflict zero self-damage');
  assert.ok(fps.vy > 8, 'Rocket Jump must launch player skyward');

  // Test Bouncing 3D Frag Grenade throw + Fist Melee Lunge
  fps.hitstopTimer = 0;
  const grnEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: false,
      reloadPressed: false,
      grenadePressed: true,
      meleePressed: true,
      weaponSwitch: null,
      aimYaw: Math.PI,
      aimPitch: 0.1,
    },
    rng
  );
  assert.equal(grnEv.grenadeThrown, true, 'Frag Grenade [G] must launch bouncing 3D projectile');
  assert.equal(grnEv.meleeSwung, true, 'Blue Fist Melee [V] must trigger melee lunge');

  // Sustainable Single-Player Suite: 6-Room Roguelite + Air Bullet-Time + Style Siphon + Shield AI + Mod Draft + Gauntlet!
  const { AFPS_ROGUELITE_STAGES, AFPS_MODS, AFPS_GAUNTLET_FINISH_Z } = await loadTsModule(
    'projects/sb-arena-fps/src/game/ArenaFpsConfig.ts',
    'test_afps_cfg'
  );
  assert.equal(AFPS_ROGUELITE_STAGES.length, 6, 'Arena FPS must provide 6 modular greybox roguelite rooms');
  assert.equal(AFPS_MODS.length, 12, 'Arena FPS must provide 12 Tactical Mods');

  fps.startRogueliteStage(3, rng, { upgrades: { maxHp: 2, weaponDmg: 2 } }); // Room 4: Shield Bastion
  assert.equal(fps.mode, 'roguelite');
  assert.equal(fps.maxHp, 130, 'Armory maxHp Lv.2 must boost maxHp to 130');

  // Air ADS Bullet-Time: airborne + adsHeld triggers 0.38x time dilation!
  fps.py = 3.5;
  fps.grounded = false;
  const slowEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      adsHeld: true,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: false,
      reloadPressed: false,
      weaponSwitch: null,
      aimYaw: Math.PI,
      aimPitch: 0,
    },
    rng
  );
  assert.equal(fps.airSlowActive, true, 'Airborne ADS must activate Air Bullet-Time');
  assert.ok(slowEv.effectiveTimeScale < 0.45, 'Air Bullet-Time must slow simulation scale to 0.38x');

  // Riot Shield Frontal Deflection vs Airborne Kill Style Rank + Aggressive Shield-Siphon!
  const shBot = fps.bots.find((b) => b.role === 'shield' && b.alive);
  assert.ok(shBot, 'Room 4 must spawn Shield Guards');
  fps.px = shBot.x;
  fps.py = shBot.y;
  fps.pz = shBot.z + 5;
  fps.grounded = true;
  shBot.yaw = 0; // Facing +Z toward player
  fps.fireCooldown = 0;
  const blkEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: true,
      reloadPressed: false,
      weaponSwitch: 'rifle',
      aimYaw: Math.PI,
      aimPitch: -0.1,
    },
    rng
  );
  assert.ok(blkEv.popups.some((p) => p.blocked), 'Frontal rifle shot on Shield Guard must be blocked');

  // Airborne Melee K.O. breaks shield, escalates Style Rank, and siphons HP!
  fps.hp = 60;
  fps.px = shBot.x;
  fps.py = shBot.y + 0.6;
  fps.pz = shBot.z + 2.0;
  fps.grounded = false;
  shBot.hp = 30;
  fps.meleeCooldown = 0;
  fps.hitstopTimer = 0;
  const koEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: false,
      reloadPressed: false,
      meleePressed: true,
      weaponSwitch: null,
      aimYaw: Math.PI,
      aimPitch: 0,
    },
    rng
  );
  assert.equal(shBot.alive, false, 'Blue Fist lunge must punch through shield and eliminate guard');
  assert.ok(koEv.shieldHealed > 0 && fps.hp > 60, 'Stylish melee/airborne kill must siphon shield HP');
  assert.ok(fps.stylePoints >= 45 && fps.styleRank !== 'D', 'Melee K.O. must escalate Style Rank above D');

  // Clear all remaining Room 4 enemies -> triggers 3-card Mod Draft!
  for (const b of fps.bots) b.alive = false;
  fps.hitstopTimer = 0;
  const clrEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: false,
      reloadPressed: false,
      weaponSwitch: null,
      aimYaw: Math.PI,
      aimPitch: 0,
    },
    rng
  );
  assert.equal(clrEv.stageCleared, true, 'Clearing all red enemies in roguelite room clears stage');
  assert.equal(clrEv.modDraftReady, true, 'Clearing Rooms 1..5 triggers 3-card Tactical Mod Draft');
  assert.equal(fps.pendingModDraft?.length, 3);
  assert.equal(fps.applyMod('double_grapple'), true);
  assert.equal(fps.grappleMaxCharges, 2, 'double_grapple mod must unlock 2 grapple charges');

  // Gauntlet Time Trial Mode: clear 12 targets + cross golden finish gate -> awards medal & chips!
  fps.startGauntlet(rng);
  assert.equal(fps.mode, 'gauntlet');
  assert.equal(fps.bots.length, 12, 'Gauntlet Track #1 must place 12 speedrun red targets');
  for (const b of fps.bots) b.alive = false;
  fps.gauntletElapsedSec = 16.4;
  fps.px = 0;
  fps.py = 0;
  fps.pz = AFPS_GAUNTLET_FINISH_Z - 0.5;
  const gEndEv = fps.step(
    AFPS_FIXED_DT,
    {
      forward: 0,
      right: 0,
      jumpPressed: false,
      grappleHeld: false,
      grapplePressed: false,
      fireHeld: false,
      reloadPressed: false,
      weaponSwitch: null,
      aimYaw: Math.PI,
      aimPitch: 0,
    },
    rng
  );
  assert.equal(gEndEv.matchEnded, true, 'Crossing finish gate after clearing 12 targets completes Gauntlet');
  assert.equal(fps.gauntletMedal, 'platinum', '16.4s completion must earn Platinum medal');
  assert.ok(fps.computeRewardChips() >= 150, 'Platinum Gauntlet must award generous Armory chips');

  // Test Non-Shooting FPS Gameplay: Jump Pad, Parkour Ring, Barrel Boom, Gate Puzzle, Grapple-Yank, Fist Parry, [Q] Drone, Hack Room & Titan Boss!
  fps.startRogueliteStage(2, rng); // Room 3: Signal Beacon Hack + Jump Pads + Parkour Rings + Gate Puzzle!
  assert.equal(fps.objectiveType, 'hack');
  assert.ok(fps.jumpPads.length >= 2 && fps.parkourRings.length >= 3 && fps.gatePuzzles.length >= 1);
  // Jump Pad launch!
  const jp = fps.jumpPads[0];
  fps.px = jp.x;
  fps.py = jp.y;
  fps.pz = jp.z;
  const jpEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, dronePressed: true, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(jpEv.jumpPadTriggered, true, 'Stepping on Kinetic Jump Pad must catapult player skyward');
  assert.ok(fps.vy > 12, 'Jump Pad must impart high vertical velocity');
  assert.equal(jpEv.droneDeployed, true, 'Pressing [Q] must deploy Tactical Stasis Hover-Drone');
  // Parkour Energy Ring collection!
  const ring0 = fps.parkourRings[0];
  fps.px = ring0.x;
  fps.py = ring0.y - 1.0;
  fps.pz = ring0.z;
  const ringEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.ok(ringEv.ringCollected !== null && ring0.collected === true, 'Flying through Parkour Energy Ring must collect it and boost player');
  // Blue Fist [V] Projectile PARRY!
  fps.hp = 60;
  fps.meleeCooldown = 0;
  fps.hitstopTimer = 0;
  fps.energyOrbs.push({ id: 7777, x: fps.px, y: fps.py + 1.2, z: fps.pz - 2.0, vx: 0, vy: 0, vz: 15, life: 2.0, damage: 20, parried: false, active: true });
  const parryEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, meleePressed: true, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.ok(parryEv.parryTriggered !== null, 'Blue Fist [V] near enemy energy orb must trigger ULTRAKILL PARRY');
  assert.ok(fps.hp > 60 && fps.energyOrbs[0]?.parried === true, 'Parry must heal shield HP and reflect orb as golden projectile');
  // Signal Beacon Hack Room Completion (non-shooting objective victory!)
  assert.ok(fps.hackZone);
  fps.px = fps.hackZone.x;
  fps.py = fps.hackZone.y;
  fps.pz = fps.hackZone.z;
  fps.hackZone.progress = 0.99;
  fps.hitstopTimer = 0;
  const hackEv = fps.step(
    AFPS_FIXED_DT * 4,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(hackEv.hackCompleted, true, 'Completing Signal Beacon Hack must clear Room 3 via EMP surge');
  assert.equal(hackEv.stageCleared, true, 'Hack completion must clear stage cleanly');

  // Room 6 Final Boss — OMEGA-09 TITAN MECH (Phase 1 -> Phase 2 Aegis Dome + Shield Crystal Shatter -> Defeat!)
  fps.startRogueliteStage(5, rng);
  assert.equal(fps.objectiveType, 'boss');
  assert.ok(fps.boss && fps.boss.alive && fps.boss.phase === 1);
  // Punch/blast Boss below 55% HP -> triggers Phase 2 Aegis Shield + 2 Shield Crystals!
  fps.boss.hp = Math.round(fps.boss.maxHp * 0.56);
  fps.px = fps.boss.x;
  fps.py = fps.boss.y;
  fps.pz = fps.boss.z + 5.0;
  fps.fireCooldown = 0;
  const p2Ev = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'sniper', aimYaw: Math.PI, aimPitch: 0.1 },
    rng
  );
  assert.equal(p2Ev.bossPhaseChanged, true, 'Dropping Titan Mech below 55% HP must trigger Phase 2 Aegis Shield');
  assert.equal(fps.boss.shielded, true, 'Phase 2 must raise invulnerable Aegis Dome');
  assert.equal(fps.shieldCores.filter((c) => c.alive && c.isBossCrystal).length, 2, 'Phase 2 must spawn 2 elevated Shield Crystals');
  // Shatter both Boss Shield Crystals -> collapses shield and staggers Boss!
  for (const cr of fps.shieldCores) {
    fps.px = cr.x;
    fps.py = cr.y;
    fps.pz = cr.z + 3.0;
    fps.fireCooldown = 0;
    fps.hitstopTimer = 0;
    cr.hp = 20;
    fps.step(
      AFPS_FIXED_DT,
      { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'sniper', aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
  }
  assert.equal(fps.boss.shielded, false, 'Shattering both crystals must drop Titan Aegis Dome');
  assert.ok(fps.boss.staggerTimer > 0, 'Dropping Aegis Dome must stagger Titan Mech');
  // Finish Boss -> clears Room 6 & wins Roguelite run!
  fps.boss.hp = 30;
  fps.px = fps.boss.x;
  fps.py = fps.boss.y;
  fps.pz = fps.boss.z + 5.0;
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  const killBossEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'sniper', aimYaw: Math.PI, aimPitch: 0.1 },
    rng
  );
  assert.equal(killBossEv.bossDefeated, true, 'Eliminating OMEGA-09 Titan Mech must trigger bossDefeated');
  assert.equal(killBossEv.matchEnded, true, 'Defeating Room 6 Boss must complete Roguelite victory');

  // Procedural 3D Endless Cyber-Tower, Daily Seed Gauntlet, Drone/Rusher AI, 6 Dual-Mod Synergies & Aerial Grapple Refund!
  const {
    generateEndlessArenaStage,
    generateDailyGauntletStage,
    verifyAfpsStageValid,
    computeAfpsTowerDifficulty,
  } = await loadTsModule('projects/sb-arena-fps/src/game/ArenaFpsGenerator.ts', 'test_afps_gen');
  const { AFPS_SYNERGIES, AFPS_MUTATORS } = await loadTsModule(
    'projects/sb-arena-fps/src/game/ArenaFpsConfig.ts',
    'test_afps_cfg2'
  );
  assert.equal(AFPS_SYNERGIES.length, 6, 'Arena FPS must provide 6 transformative Dual-Mod Synergies');
  assert.ok(Object.keys(AFPS_MUTATORS).length >= 5, 'Arena FPS must define Room Mutators');

  const templatesSeen = new Set();
  for (let floor = 1; floor <= 15; floor++) {
    const gen = generateEndlessArenaStage(floor, 0x3377aa);
    assert.equal(verifyAfpsStageValid(gen.spec), true, `Endless Cyber-Tower Floor ${floor} must pass 3D reachability verifier`);
    templatesSeen.add(gen.template);
    if (floor % 5 === 0) {
      assert.equal(gen.difficulty.isBossFloor, true, `Floor ${floor} must be a Boss Coliseum`);
      assert.equal(gen.spec.objectiveType, 'boss');
    }
  }
  assert.equal(templatesSeen.size, 5, 'Endless Cyber-Tower must rotate across all 5 distinct 3D architectural templates');
  const d1 = computeAfpsTowerDifficulty(1);
  const d8 = computeAfpsTowerDifficulty(8);
  const d15 = computeAfpsTowerDifficulty(15);
  assert.ok(d1.tier === 1 && d8.tier === 3 && d15.tier === 4, 'Tower difficulty curve must climb across 4 tiers');
  assert.ok(d15.enemyHpScale > d8.enemyHpScale && d8.enemyHpScale > d1.enemyHpScale, 'Endless enemy HP multiplier must scale cleanly');

  // Verify Daily Speedrun Gauntlet determinism across identical vs distinct dates
  const dailyA1 = generateDailyGauntletStage('2026-12-04', 20261204 ^ 0xaf95c0de);
  const dailyA2 = generateDailyGauntletStage('2026-12-04', 20261204 ^ 0xaf95c0de);
  const dailyB = generateDailyGauntletStage('2026-12-05', 20261205 ^ 0xaf95c0de);
  assert.equal(dailyA1.enemies.length, 8, 'Daily Speedrun Gauntlet must place 8 aerial targets');
  assert.equal(dailyA1.enemies[0].x, dailyA2.enemies[0].x, 'Same date seed must produce identical Daily Gauntlet track');
  assert.notEqual(dailyA1.enemies[0].x, dailyB.enemies[0].x, 'Different date seeds must produce distinct Daily tracks');

  // Live Endless Floor 7: verify Drone aerial hover, Rusher melee pursuit, Dual-Mod Synergies & Aerial Kill Grapple Refund!
  fps.startEndlessFloor(7, rng, {
    keepMods: { double_grapple: 1, grapple_slam: 1, double_jump: 1, shield_capacitor: 1 },
  });
  assert.equal(fps.mode, 'endless');
  assert.equal(fps.endlessFloor, 7);
  assert.equal(fps.hasSynergy('thunder_slam'), true, 'double_grapple + grapple_slam must activate Thunder Slam synergy');
  assert.equal(fps.hasSynergy('fortress_core'), true, 'double_jump + shield_capacitor must activate Fortress Core synergy');
  const droneBot = fps.bots.find((b) => b.role === 'drone' && b.alive);
  assert.ok(droneBot && droneBot.y >= 4.0, 'Endless Floor 7 must spawn hovering aerial Jet-Drones');

  // Aerial Kill Grapple Cooldown Refund (ULTRAKILL-style aerial flow!)
  fps.px = droneBot.x;
  fps.py = droneBot.y - 1.2;
  fps.pz = droneBot.z + 5.0;
  fps.grounded = false;
  fps.grappleCooldown = 1.4;
  droneBot.hp = 20;
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'sniper', aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(droneBot.alive, false, 'Sniper must eliminate hovering Drone');
  assert.ok(fps.grappleCooldown <= 0.85, 'Aerial kill must immediately refund >=50% grapple cooldown');

  fps.startDailyGauntlet(rng, { dateKey: '2026-12-04', seed: 20261204 ^ 0xaf95c0de });
  assert.equal(fps.mode, 'daily_gauntlet');
  assert.equal(fps.dailyDateKey, '2026-12-04');
  assert.equal(fps.bots.length, 8);

  // Stage 2: 5 Weapon Skins, 8 Steam/TapTap Achievements & OMEGA Phase-2 5-Orb Parry Volley!
  const { AFPS_SKINS, AFPS_ACHIEVEMENTS, createDefaultAfpsProfile, grantAfpsAchievement } = await loadTsModule(
    'projects/sb-arena-fps/src/game/ArenaFpsConfig.ts',
    'test_afps_s2'
  );
  assert.equal(AFPS_SKINS.length, 5, 'Arena FPS must provide 5 unlockable 3D weapon skins');
  assert.equal(AFPS_ACHIEVEMENTS.length, 8, 'Arena FPS must provide 8 Steam/TapTap achievements');
  const fpsProf = createDefaultAfpsProfile();
  const fAch = grantAfpsAchievement(fpsProf, 'tower_climber');
  assert.ok(fAch && fpsProf.arenaChips === fAch.rewardChips, 'Granting FPS achievement must pay Arena Chips');
  assert.equal(fpsProf.unlockedSkins.includes('void_gold'), true, 'Tower Climber achievement must auto-unlock Prestige Void Gold skin');
  assert.equal(grantAfpsAchievement(fpsProf, 'tower_climber'), null, 'FPS achievements must be idempotent');

  // Verify OMEGA Phase-2 launches 5 radial parryable energy orbs + Drone/Rusher adds!
  fps.startRogueliteStage(5, rng);
  fps.boss.hp = Math.round(fps.boss.maxHp * 0.56);
  fps.px = fps.boss.x;
  fps.py = fps.boss.y;
  fps.pz = fps.boss.z + 5.0;
  fps.fireCooldown = 0;
  fps.energyOrbs = [];
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'sniper', aimYaw: Math.PI, aimPitch: 0.1 },
    rng
  );
  assert.ok(fps.energyOrbs.length >= 5, 'OMEGA Phase-2 must unleash 5 radial parryable orbs');
  assert.ok(fps.bots.some((b) => b.role === 'drone' && b.alive) && fps.bots.some((b) => b.role === 'rusher' && b.alive), 'OMEGA Phase-2 must deploy aerial Drone + Rusher flankers');

  // Stage 3: Shared GhostRecorder/GhostPlayer/SettingsStore + 3 Endless Cyber-Tower Boss Variants (OMEGA / VALKYRIE / INFERNO)!
  const { GhostRecorder, GhostPlayer, buildBenchmarkGhost, SettingsStore, createDefaultGameSettings } = await loadTsModule(
    'packages/framework/mvp/Stage3Systems.ts',
    'test_s3_sys'
  );
  const s3Mem = new Map();
  const s3Plat = {
    kind: 'web',
    defaultMode: 'minigame-iaa',
    supportsRewardAd: false,
    supportsHaptics: false,
    getStorage: (k) => s3Mem.get(k) ?? null,
    setStorage: (k, v) => s3Mem.set(k, v),
    removeStorage: (k) => s3Mem.delete(k),
    showRewardAd: async () => false,
    vibrateShort: () => {},
    unlockAchievement: () => {},
  };
  const cfg = createDefaultGameSettings();
  cfg.fovOffset = 6;
  cfg.showFps = true;
  cfg.mouseSens = 1.4;
  SettingsStore.save(s3Plat, cfg);
  const cfgLoaded = SettingsStore.load(s3Plat);
  assert.equal(cfgLoaded.fovOffset, 6, 'SettingsStore must persist fovOffset');
  assert.equal(cfgLoaded.showFps, true, 'SettingsStore must persist showFps');
  assert.equal(cfgLoaded.mouseSens, 1.4, 'SettingsStore must persist mouseSens');

  const rec = new GhostRecorder(0.1);
  rec.record(0.0, 0, 0, 18.8, Math.PI);
  rec.record(0.05, 0, 0, 18.0, Math.PI); // Debounced inside 0.1s window
  rec.record(0.2, 2, 1.5, 14.0, Math.PI);
  rec.record(1.0, 4, 3.0, 0.0, Math.PI);
  const ghostData = rec.finalize(20.0, 'PB GHOST');
  assert.equal(ghostData.samples.length, 3, 'GhostRecorder must sample at 10Hz cadence');
  const gPlayer = new GhostPlayer();
  gPlayer.load(ghostData);
  const midSample = gPlayer.sample(0.6);
  assert.equal(midSample.active, true);
  assert.ok(Math.abs(midSample.x - 3.0) < 0.05 && Math.abs(midSample.z - 7.0) < 0.1, 'GhostPlayer must smoothly linearly interpolate pose');
  const bench = buildBenchmarkGhost([{ x: 0, y: 0, z: 18.8 }, { x: 0, y: 3.0, z: -19.0 }], 20.0, 'GOLD PAR');
  gPlayer.load(bench);
  const aheadDelta = gPlayer.computeDeltaSec(8.5, -0.1, 18.8, -19.0);
  assert.ok(aheadDelta !== null && aheadDelta < 0, 'Being ahead of Gold Par pace must yield negative split delta');

  // Verify 3 distinct Endless Boss Variants across F5 / F10 / F15!
  const gF5 = generateEndlessArenaStage(5, 0x3377aa);
  const gF10 = generateEndlessArenaStage(10, 0x3377aa);
  const gF15 = generateEndlessArenaStage(15, 0x3377aa);
  assert.equal(gF5.spec.boss?.variant, 'omega', 'Endless F5 Boss must be OMEGA-09');
  assert.equal(gF10.spec.boss?.variant, 'valkyrie', 'Endless F10 Boss must be VALKYRIE-07');
  assert.equal(gF15.spec.boss?.variant, 'inferno', 'Endless F15 Boss must be INFERNO-X');

  fps.startEndlessFloor(10, rng, { runSeed: 0x3377aa });
  assert.equal(fps.boss?.variant, 'valkyrie');
  fps.boss.orbTimer = 0.01;
  fps.energyOrbs = [];
  fps.step(
    AFPS_FIXED_DT * 2,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.ok(fps.boss.y >= 5.2, 'VALKYRIE-07 Boss must patrol high in the air');
  assert.ok(fps.energyOrbs.length >= 3, 'VALKYRIE-07 Boss must launch rapid 3+ orb aerial fan volley');

  // Stage 4: Weapon #6 Arc Railgun (Pierce + Chain Arcs), Kinetic Wall-Run + Wall-Kick, Crouch-Slide & Overclock Terminal!
  fps.startEndlessFloor(4, rng, { runSeed: 0x3377aa });
  assert.ok(fps.overclockTerminal && !fps.overclockTerminal.activated, 'Endless floor must spawn Risk-Reward Overclock Terminal');
  // Test Weapon #6 Arc Railgun Chain Lightning across adjacent red bots!
  const rBots = fps.bots.filter((b) => b.team === 'red' && b.alive);
  assert.ok(rBots.length >= 2);
  fps.px = 0;
  fps.py = 3.2;
  fps.pz = 4.0;
  fps.grounded = false; // Airborne triggers 1.6x Aerial Rail Crit!
  rBots[0].x = 0; rBots[0].y = 3.0; rBots[0].z = -2.0; rBots[0].hp = 200;
  rBots[1].x = 3.5; rBots[1].y = 3.0; rBots[1].z = -2.0; rBots[1].hp = 120;
  fps.fireCooldown = 0;
  fps.hitstopTimer = 0;
  const railEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'railgun', aimYaw: Math.PI, aimPitch: -0.05 },
    rng
  );
  assert.equal(fps.weapon, 'railgun');
  assert.equal(railEv.fired, true);
  assert.ok(railEv.railChainCount >= 1 && rBots[1].hp < 120, 'Weapon #6 Arc Railgun must chain electromagnetic lightning to adjacent bots');
  assert.ok(rBots[0].hp <= 60, 'Airborne Arc Railgun must deal 1.6x aerial crit burst');

  // Test Ground Crouch-Slide momentum burst!
  fps.px = 0; fps.py = 0; fps.pz = 10.0; fps.grounded = true; fps.slideCooldown = 0; fps.slideTimer = 0; fps.hitstopTimer = 0;
  const slideEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 1, right: 0, jumpPressed: false, slidePressed: true, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(slideEv.slideTriggered, true, 'Pressing Crouch-Slide on ground must trigger slide burst');
  assert.ok(Math.hypot(fps.vx, fps.vz) >= 14.0, 'Crouch-Slide must impart high horizontal momentum');

  // Test Kinetic Wall-Run latch + Wall-Kick Launch + Grapple Charge Refund!
  fps.px = 13.8; fps.py = 4.2; fps.pz = 12.5; fps.vx = 0; fps.vy = 0; fps.vz = -10; fps.grounded = false; fps.grappling = false; fps.grappleCharges = 0; fps.slideTimer = 0;
  fps.step(
    AFPS_FIXED_DT,
    { forward: 1, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.notEqual(fps.wallRunSide, 0, 'Running airborne beside outer arena wall must engage Kinetic Wall-Run');
  const wkEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 1, right: 0, jumpPressed: true, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(wkEv.wallKickTriggered, true, 'Jumping during Wall-Run must execute Wall-Kick Launch');
  assert.ok(fps.grappleCharges >= 1, 'Wall-Kick must immediately refund a Grapple Charge');

  // Test Mid-Floor Risk-Reward Overclock Terminal activation!
  const ot = fps.overclockTerminal;
  fps.px = ot.x; fps.py = ot.y; fps.pz = ot.z; fps.hitstopTimer = 0;
  const botCountBefore = fps.bots.length;
  const ocEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(ocEv.overclockActivated, true, 'Reaching Overclock Terminal must trigger 10s Overclock Surge');
  assert.ok(fps.overclockTimer >= 9.5 && fps.bonusOverclockChips >= 60, 'Overclock must grant 10s surge and +60 bonus chips');
  assert.ok(fps.bots.length >= botCountBefore + 2, 'Overclock Risk-Reward must summon 2 contesting elite flankers');

  // Stage 5: 12 Weapon Branches (Vortex Sniper, Homing Swarm Launcher, Ricochet SMG, Fusion Nova Railgun) & Aerial Meteor Dive-Slam!
  fps.startEndlessFloor(4, rng, { runSeed: 0x3377aa });
  fps.weapon = 'sniper';
  fps.hitstopTimer = 0;
  const brSwapEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, branchTogglePressed: true, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(fps.weaponBranches.sniper, 'B', 'Pressing [B] must swap Sniper to Branch B (Gravity Vortex)');
  assert.equal(brSwapEv.branchToggled?.slot, 'B');
  fps.px = 0; fps.py = 3.0; fps.pz = 8.0; fps.fireCooldown = 0;
  const vxEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: -0.1 },
    rng
  );
  assert.ok(vxEv.vortexSpawned !== null && fps.vortexes.length === 1, 'Sniper Branch B must spawn a 3D Gravity Vortex Singularity');
  // Test Launcher Branch B (Homing Swarm launches 2 homing micro-missiles!)
  fps.setWeaponBranch('launcher', 'B');
  fps.weapon = 'launcher'; fps.fireCooldown = 0; fps.hitstopTimer = 0; fps.rockets = [];
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0.05 },
    rng
  );
  assert.equal(fps.rockets.length, 2, 'Launcher Branch B must fire twin Homing Swarm micro-missiles');
  assert.equal(fps.rockets[0].homing, true);
  // Test SMG Branch B (Ricochet Storm rebounds wall shot onto nearby red bot!)
  fps.setWeaponBranch('smg', 'B');
  fps.weapon = 'smg'; fps.fireCooldown = 0; fps.hitstopTimer = 0;
  fps.px = 11.5; fps.py = 0.0; fps.pz = 12.0;
  const ricBot = fps.bots.find((b) => b.team === 'red' && b.alive);
  assert.ok(ricBot);
  ricBot.x = 12.2; ricBot.y = 0; ricBot.z = 8.5; ricBot.hp = 120;
  const ricEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI * 0.5, aimPitch: 0 },
    rng
  );
  assert.equal(ricEv.ricochetHit, true, 'SMG Branch B wall shot must ricochet onto nearby red bot');
  assert.ok(ricBot.hp < 120);
  // Test Aerial Meteor Dive-Slam ([C] while airborne >= 2.2m -> shockwave on touchdown!)
  fps.px = 0; fps.py = 3.2; fps.pz = 12.5; fps.vx = 0; fps.vy = 0; fps.vz = 0; fps.grounded = false; fps.hitstopTimer = 0;
  ricBot.x = 1.8; ricBot.y = 0; ricBot.z = 12.5; ricBot.hp = 120;
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, slidePressed: true, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(fps.diveSlamming, true, 'Pressing [C] high in the air must engage Aerial Meteor Dive-Slam');
  let diveLanded = false;
  for (let i = 0; i < 20; i++) {
    const dev = fps.step(
      AFPS_FIXED_DT,
      { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    if (dev.diveSlamImpact) {
      diveLanded = true;
      break;
    }
  }
  assert.equal(diveLanded, true, 'Meteor Dive-Slam touchdown must detonate shockwave & damage nearby enemies');
  assert.ok(ricBot.hp < 120);

  // Stage 6: 4 Kinetic Operators, 18 Weapon Branches (A/B/C), Weapon Overforge Anvil & Shared Commercial Layer!
  const { AFPS_OPERATORS } = await loadTsModule(
    'projects/sb-arena-fps/src/game/ArenaFpsConfig.ts',
    'test_afps_cfg6'
  );
  const { CommercialPrefsStore, KEYBIND_PRESETS, LeaderboardStore, tLoc, createCommercialBridge } = await loadTsModule(
    'packages/framework/mvp/Stage6Commercial.ts',
    'test_s6_comm'
  );
  assert.equal(AFPS_OPERATORS.length, 5, 'Arena FPS must provide 5 playable Kinetic Operators');
  for (const wid of Object.keys(FPS_WEAPONS)) {
    assert.ok(FPS_WEAPON_BRANCHES[wid].A && FPS_WEAPON_BRANCHES[wid].B && FPS_WEAPON_BRANCHES[wid].C, `${wid} must define A/B/C branches (18 builds)`);
  }
  // Verify Shared Commercial Layer (i18n, Keybind Presets, Higher & Lower Leaderboards, Cloud Bridge)
  assert.equal(tLoc('en', '强化', 'UPG'), 'UPG');
  assert.equal(tLoc('zh', '强化', 'UPG'), '强化');
  assert.equal(KEYBIND_PRESETS.esdf.up, 'KeyE');
  const s6Mem = new Map();
  const s6Plat = {
    kind: 'web',
    defaultMode: 'minigame-iaa',
    supportsRewardAd: false,
    supportsHaptics: false,
    getStorage: (k) => s6Mem.get(k) ?? null,
    setStorage: (k, v) => s6Mem.set(k, v),
    removeStorage: (k) => s6Mem.delete(k),
    showRewardAd: async () => false,
    vibrateShort: () => {},
    unlockAchievement: () => {},
  };
  const commPrefs = CommercialPrefsStore.load(s6Plat);
  commPrefs.locale = 'en';
  commPrefs.keybindPreset = 'pro';
  CommercialPrefsStore.save(s6Plat, commPrefs);
  assert.equal(CommercialPrefsStore.load(s6Plat).locale, 'en');
  assert.equal(CommercialPrefsStore.load(s6Plat).keybindPreset, 'pro');
  const topEnd = LeaderboardStore.submitScore(s6Plat, 'afps_endless', 'ACE-99', 99, 'TITAN');
  assert.equal(topEnd[0].name, 'ACE-99', 'Higher-is-better Endless leaderboard must rank 99 at #1');
  const topSpd = LeaderboardStore.submitScore(s6Plat, 'afps_gauntlet', 'FLASH-1', 9.9, 'PHANTOM');
  assert.equal(topSpd[0].name, 'FLASH-1', 'Lower-is-better Gauntlet leaderboard must rank 9.9s at #1');
  const bridge = createCommercialBridge();
  assert.ok(bridge.syncCloudSave('k', '{}').length > 0);

  // Verify Titan Operator (+35 HP & 95 Meteor Dive-Slam dmg) + Branch A -> B -> C -> A cycle
  fps.startEndlessFloor(4, rng, { runSeed: 0x3377aa, operatorId: 'titan' });
  assert.equal(fps.maxHp, 135, 'Titan Operator must grant +35 Max HP');
  fps.setWeaponBranch('launcher', 'A');
  assert.equal(fps.toggleWeaponBranch('launcher'), 'B');
  assert.equal(fps.toggleWeaponBranch('launcher'), 'C');
  assert.equal(fps.toggleWeaponBranch('launcher'), 'A');
  // Verify Branch C Fusion Mortar fires nuke rocket
  fps.setWeaponBranch('launcher', 'C');
  fps.weapon = 'launcher'; fps.fireCooldown = 0; fps.hitstopTimer = 0; fps.rockets = [];
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(fps.rockets.length, 1);
  assert.equal(fps.rockets[0].nuke, true, 'Launcher Branch C must launch Golden Fusion Mortar nuke rocket');
  // Verify Branch C Singularity Railgun spawns 3D Gravity Vortex AND chains arcs!
  fps.setWeaponBranch('railgun', 'C');
  fps.weapon = 'railgun'; fps.fireCooldown = 0; fps.hitstopTimer = 0; fps.vortexes = [];
  const sBots = fps.bots.filter((b) => b.team === 'red' && b.alive);
  fps.px = 0; fps.py = 3.0; fps.pz = 4.0;
  sBots[0].x = 0; sBots[0].y = 3.0; sBots[0].z = -2.0; sBots[0].hp = 300;
  sBots[1].x = 3.2; sBots[1].y = 3.0; sBots[1].z = -2.0; sBots[1].hp = 200;
  const singEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: -0.05 },
    rng
  );
  assert.ok(singEv.vortexSpawned !== null && fps.vortexes.length === 1, 'Branch C Singularity Railgun must spawn 3D Gravity Vortex');
  assert.ok(singEv.railChainCount >= 1 && sBots[1].hp < 200, 'Branch C Singularity Railgun must chain lightning to nearby bots');
  // Verify Technomancer Operator (14s Overclock) & Mid-Floor Weapon Overforge Anvil (+20% dmg + Branch C + Ammo Refill)!
  fps.startEndlessFloor(4, rng, { runSeed: 0x3377aa, operatorId: 'technomancer' });
  assert.ok(fps.forgeStation && !fps.forgeStation.activated, 'Endless floor must spawn Tactical Weapon Overforge Anvil');
  fps.weapon = 'rifle';
  fps.setWeaponBranch('rifle', 'A');
  fps.ammo.rifle = 5;
  fps.px = fps.forgeStation.x; fps.py = fps.forgeStation.y; fps.pz = fps.forgeStation.z;
  fps.hitstopTimer = 0;
  const fgEv = fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.equal(fgEv.forgeActivated, true, 'Approaching Weapon Overforge Anvil must trigger Overforge');
  assert.equal(fps.weaponBranches.rifle, 'C', 'Overforge must auto-upgrade active weapon to Branch C');
  assert.ok(fps.forgeDamageBonus >= 0.2, 'Overforge must grant +20% run weapon damage');
  assert.equal(fps.ammo.rifle, FPS_WEAPONS.rifle.magSize, 'Overforge must refill active weapon magazine');
  const ot6 = fps.overclockTerminal;
  fps.px = ot6.x; fps.py = ot6.y; fps.pz = ot6.z; fps.hitstopTimer = 0;
  fps.step(
    AFPS_FIXED_DT,
    { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
    rng
  );
  assert.ok(fps.overclockTimer >= 13.5, 'Technomancer Operator must extend Overclock duration to 14s');

  // Stage 7: Sculpted 9 Weapon/Boss PBR GLB Binary Integrity & Shared 4-Layer DynamicBgmEngine State Machine!
  const { DynamicBgmEngine, resolveBgmIntensity } = await loadTsModule(
    'packages/framework/mvp/DynamicBgmEngine.ts',
    'test_s7_bgm'
  );
  const stage7Glbs = [
    ['projects/sb-arena-fps/assets/models/railgun.glb', 'WeaponAccentRail'],
    ['projects/sb-arena-fps/assets/models/boss_omega.glb', 'BossArmor'],
    ['projects/sb-arena-fps/assets/models/boss_valkyrie.glb', 'BossWings'],
    ['projects/sb-arena-fps/assets/models/boss_inferno.glb', 'BossArmor'],
    ['projects/sb-zombie-rescue/assets/models/cryo_beam.glb', 'CryoPrism'],
    ['projects/sb-zombie-rescue/assets/models/chakram.glb', 'ChakramBlades'],
    ['projects/sb-zombie-rescue/assets/models/boss_juggernaut.glb', 'BossArmor'],
    ['projects/sb-zombie-rescue/assets/models/boss_plague.glb', 'BossArmor'],
    ['projects/sb-zombie-rescue/assets/models/boss_voltaic.glb', 'BossArmor'],
  ];
  for (const [relPath, expectedNode] of stage7Glbs) {
    const abs = path.join(ROOT, relPath);
    assert.equal(fs.existsSync(abs), true, `Missing Stage 7 GLB: ${relPath}`);
    const buf = fs.readFileSync(abs);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${relPath} must have valid glTF binary header`);
    assert.ok(buf.length > 5000 && buf.length < 180 * 1024, `${relPath} must be lightweight (<180KB)`);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
    assert.ok(
      gltf.nodes.some((n) => n.name === expectedNode),
      `${relPath} must include expected sculpted mesh node "${expectedNode}"`
    );
  }
  // Verify DynamicBgmEngine intensity transitions, smooth layer crossfade & tempo escalation!
  assert.equal(resolveBgmIntensity({ playing: false, bossAlive: false, bossPhase: 1, frenzyTrigger: false, inCombat: false }), 'explore');
  assert.equal(resolveBgmIntensity({ playing: true, bossAlive: false, bossPhase: 1, frenzyTrigger: false, inCombat: true }), 'combat');
  assert.equal(resolveBgmIntensity({ playing: true, bossAlive: true, bossPhase: 1, frenzyTrigger: false, inCombat: true }), 'boss_p1');
  assert.equal(resolveBgmIntensity({ playing: true, bossAlive: true, bossPhase: 2, frenzyTrigger: false, inCombat: true }), 'boss_p2');
  const bgmAfps = new DynamicBgmEngine('cyber_arena');
  const bgmZr = new DynamicBgmEngine('midnight_noir');
  const bpmExplore = bgmAfps.bpm;
  for (let i = 0; i < 60; i++) {
    bgmAfps.tick(0.05, { playing: true, bossAlive: false, bossPhase: 1, frenzyTrigger: false, inCombat: true }, false, false);
  }
  assert.ok(bgmAfps.layers.rhythm > 0.85 && bgmAfps.layers.riff < 0.05, 'Combat state must fade in Rhythm layer cleanly');
  const bpmCombat = bgmAfps.bpm;
  for (let i = 0; i < 60; i++) {
    bgmAfps.tick(0.05, { playing: true, bossAlive: true, bossPhase: 2, frenzyTrigger: true, inCombat: true }, false, false);
  }
  assert.ok(bgmAfps.layers.riff > 0.9 && bgmAfps.layers.frenzy > 0.9, 'Boss Phase 2 must engage both Riff and Frenzy layers');
  assert.ok(bgmAfps.bpm > bpmCombat && bpmCombat > bpmExplore, 'Adaptive BGM tempo must escalate Explore -> Combat -> Boss P2');
  const bpmNormalP2 = bgmAfps.bpm;
  for (let i = 0; i < 60; i++) {
    bgmAfps.tick(0.05, { playing: true, bossAlive: true, bossPhase: 2, frenzyTrigger: true, inCombat: true }, false, true);
  }
  assert.ok(bgmAfps.bpm < bpmNormalP2 * 0.88, 'Air Bullet-Time slowMo must relax adaptive BGM tempo smoothly');
  bgmZr.tick(0.2, { playing: true, bossAlive: true, bossPhase: 1, frenzyTrigger: false, inCombat: true }, false, false);
  assert.equal(bgmZr.getSnapshot().state, 'boss_p1');

  // Stage 8: Native Steamworks & TapSDK v4 Bridges + Standalone Release Package Integrity!
  {
    const steamCalls = { write: [], read: [], ach: [], board: [], rp: [], fs: 0, quit: 0 };
    const steamCloudMem = new Map();
    globalThis.__STEAMWORKS__ = {
      getAppId: () => 480,
      getPersonaName: () => 'STEAM_DECK_ACE',
      isSteamDeck: () => true,
      isCloudEnabled: () => true,
      cloudWrite: (file, content) => {
        steamCalls.write.push(file);
        steamCloudMem.set(file, content);
        return true;
      },
      cloudRead: (file) => {
        steamCalls.read.push(file);
        return steamCloudMem.get(file) ?? null;
      },
      unlockAchievement: (id) => {
        steamCalls.ach.push(id);
        return true;
      },
      uploadLeaderboardScore: (board, score, keepBest) => {
        steamCalls.board.push({ board, score, keepBest });
        return true;
      },
      setRichPresence: (k, v) => {
        steamCalls.rp.push([k, v]);
        return true;
      },
      toggleFullscreen: () => {
        steamCalls.fs++;
        return true;
      },
      quitApp: () => {
        steamCalls.quit++;
      },
    };
    try {
      const sb = createCommercialBridge();
      assert.equal(sb.sdkChannel, 'steam', 'createCommercialBridge must detect window.__STEAMWORKS__');
      assert.equal(sb.getPlayerDisplayName(), 'STEAM_DECK_ACE');
      assert.equal(sb.isHandheldOrDeck(), true);
      const stamp = sb.syncCloudSave('afps_profile_v1', '{"chips":777}');
      assert.ok(stamp.startsWith('STEAM '), `Steam cloud sync must emit STEAM stamp (got ${stamp})`);
      assert.equal(sb.pullCloudSave('afps_profile_v1'), '{"chips":777}');
      assert.equal(sb.unlockPlatformAchievement('titan_slayer'), true);
      assert.equal(sb.submitLeaderboard('afps_endless', 42), true);
      sb.setRichPresence('Endless F12');
      assert.equal(sb.toggleFullscreen(), true);
      assert.equal(sb.quitNativeApp(), true);
      assert.deepEqual(steamCalls.write, ['afps_profile_v1.json']);
      assert.deepEqual(steamCalls.ach, ['titan_slayer']);
      assert.equal(steamCalls.board[0].board, 'afps_endless');
      assert.deepEqual(steamCalls.rp[0], ['status', 'Endless F12']);
      assert.equal(steamCalls.fs, 1);
      assert.equal(steamCalls.quit, 1);
    } finally {
      delete globalThis.__STEAMWORKS__;
    }

    const tapCalls = { locked: 0, save: [], ach: [], board: [], vib: [] };
    const tapCloudMem = new Map();
    globalThis.__TAPTAP_SDK__ = {
      getClientId: () => 'TAPTAP_TEST',
      getPlayerName: () => 'TAPTAP_VIP_88',
      isLoggedIn: () => true,
      isAntiAddictionVerified: () => true,
      lockLandscape: () => {
        tapCalls.locked++;
      },
      cloudSave: (k, payload) => {
        tapCalls.save.push(k);
        tapCloudMem.set(k, payload);
        return true;
      },
      cloudLoad: (k) => tapCloudMem.get(k) ?? null,
      unlockAchievement: (id) => {
        tapCalls.ach.push(id);
        return true;
      },
      submitLeaderboard: (board, score) => {
        tapCalls.board.push({ board, score });
        return true;
      },
      vibrate: (ms, intensity) => {
        tapCalls.vib.push([ms, intensity]);
      },
    };
    try {
      const tb = createCommercialBridge();
      assert.equal(tb.sdkChannel, 'taptap', 'createCommercialBridge must detect window.__TAPTAP_SDK__');
      assert.equal(tb.getPlayerDisplayName(), 'TAPTAP_VIP_88');
      assert.equal(tb.isHandheldOrDeck(), true);
      assert.equal(tapCalls.locked, 1, 'TapTap bridge must invoke lockLandscape on init');
      const stamp = tb.syncCloudSave('zr_profile_v1', '{"credits":999}');
      assert.ok(stamp.startsWith('TAPTAP '), `TapTap cloud sync must emit TAPTAP stamp (got ${stamp})`);
      assert.equal(tb.pullCloudSave('zr_profile_v1'), '{"credits":999}');
      assert.equal(tb.unlockPlatformAchievement('vip_hunter'), true);
      assert.equal(tb.submitLeaderboard('zr_endless', 18), true);
      tb.vibrateNative(35, 0.9);
      assert.deepEqual(tapCalls.save, ['zr_profile_v1']);
      assert.deepEqual(tapCalls.ach, ['vip_hunter']);
      assert.equal(tapCalls.board[0].board, 'zr_endless');
      assert.deepEqual(tapCalls.vib[0], [35, 0.9]);
    } finally {
      delete globalThis.__TAPTAP_SDK__;
    }

    // Verify Standalone Steam & TapTap Release Packages on Disk
    for (const slug of ['arena-grapple-3d', 'midnight-rescue']) {
      const steamDir = path.join(ROOT, 'release', 'steam', slug);
      const steamFiles = [
        'app/index.html',
        'app/bundle.js',
        'app/libs/laya.core.js',
        'electron/main.cjs',
        'electron/preload.cjs',
        'steamcmd/app_build.vdf',
        'steam_appid.txt',
        'steam_achievements.json',
        'package.json',
        'README-STEAM.md',
      ];
      for (const rel of steamFiles) {
        assert.equal(fs.existsSync(path.join(steamDir, rel)), true, `Missing Steam release file: ${slug}/${rel}`);
      }
      const steamHtml = fs.readFileSync(path.join(steamDir, 'app/index.html'), 'utf8');
      assert.equal(steamHtml.includes('id="hub-back"'), false, `Steam standalone ${slug} must strip #hub-back`);
      assert.equal(steamHtml.includes('./bundle.js'), true, `Steam standalone ${slug} must use relative ./bundle.js`);
      const steamAch = JSON.parse(fs.readFileSync(path.join(steamDir, 'steam_achievements.json'), 'utf8'));
      assert.equal(steamAch.achievements.length, 8, `Steam ${slug} must declare 8 achievements`);

      const tapDir = path.join(ROOT, 'release', 'taptap', slug);
      const tapFiles = [
        'www/index.html',
        'www/bundle.js',
        'www/taptap-bridge.js',
        'www/libs/laya.core.js',
        'capacitor.config.json',
        'android-overlay/AndroidManifest.xml',
        'android-overlay/TapSdkPlugin.java',
        'android-overlay/taptap-deps.gradle',
        'taptap_store_meta.json',
        'package.json',
        'README-TAPTAP.md',
      ];
      for (const rel of tapFiles) {
        assert.equal(fs.existsSync(path.join(tapDir, rel)), true, `Missing TapTap release file: ${slug}/${rel}`);
      }
      const tapHtml = fs.readFileSync(path.join(tapDir, 'www/index.html'), 'utf8');
      assert.equal(tapHtml.includes('id="hub-back"'), false, `TapTap standalone ${slug} must strip #hub-back`);
      assert.equal(tapHtml.includes('viewport-fit=cover'), true, `TapTap standalone ${slug} must support notch viewport-fit=cover`);
      assert.equal(tapHtml.includes('./taptap-bridge.js'), true, `TapTap standalone ${slug} must inject ./taptap-bridge.js`);
      const manifest = fs.readFileSync(path.join(tapDir, 'android-overlay/AndroidManifest.xml'), 'utf8');
      assert.equal(manifest.includes('sensorLandscape'), true, `TapTap ${slug} manifest must enforce sensorLandscape`);
      assert.equal(manifest.includes('android.hardware.gamepad'), true, `TapTap ${slug} manifest must declare Gamepad support`);
      const tapMeta = JSON.parse(fs.readFileSync(path.join(tapDir, 'taptap_store_meta.json'), 'utf8'));
      assert.equal(tapMeta.achievements.length, 8, `TapTap ${slug} meta must declare 8 achievements`);
    }
  }

  // Stage 9: Weekly Mutator Cups (6+6), Live 24-Bar DPS Telemetry, Multi-Kill, Damage Arcs & Dual 3D Firing Ranges!
  {
    const {
      AFPS_WEEKLY_CUPS,
      ZR_WEEKLY_CUPS,
      getIsoWeekInfo,
      getAfpsWeeklyCup,
      getZrWeeklyCup,
      evaluateWeeklyMedal,
      DpsTelemetryMeter,
      MultiKillTracker,
      DamageArcTracker,
    } = await loadTsModule('packages/framework/mvp/Stage9Endgame.ts', 'test_s9_endgame');

    assert.equal(AFPS_WEEKLY_CUPS.length, 6, 'Arena FPS must define 6 curated Weekly Mutator Cups');
    assert.equal(ZR_WEEKLY_CUPS.length, 6, 'Midnight Rescue must define 6 curated Weekly Mutator Cups');
    const wkDate = new Date('2026-12-04T08:00:00Z');
    const wkInfo = getIsoWeekInfo(wkDate);
    assert.ok(/^2026-W\d{2}$/.test(wkInfo.weekKey), `ISO week key must format as YYYY-Www (got ${wkInfo.weekKey})`);
    const afpsWkA = getAfpsWeeklyCup(wkDate);
    const afpsWkB = getAfpsWeeklyCup(wkDate);
    assert.equal(afpsWkA.seed, afpsWkB.seed, 'Weekly cup seed must be 100% deterministic worldwide');
    assert.equal(evaluateWeeklyMedal(afpsWkA.cup, afpsWkA.cup.scoreThresholds.platinum), 'platinum');
    assert.equal(evaluateWeeklyMedal(afpsWkA.cup, afpsWkA.cup.scoreThresholds.gold), 'gold');
    assert.equal(evaluateWeeklyMedal(afpsWkA.cup, 10), 'none');

    // Verify DpsTelemetryMeter rolling DPS, Peak, Crit%, TTK & 24-bar waveform
    const meter = new DpsTelemetryMeter();
    for (let i = 0; i < 8; i++) {
      meter.tick(0.25);
      meter.recordHit(120, { crit: i % 2 === 0, headshot: i % 2 === 0, kill: i === 7 });
    }
    meter.recordDummyClear(2.15);
    const snap = meter.getSnapshot();
    assert.equal(snap.sparkline.length, 24, 'DPS sparkline must maintain 24 live bins');
    assert.ok(snap.currentDps > 200 && snap.peakDps >= snap.currentDps, 'DPS meter must compute live & peak DPS');
    assert.equal(snap.critRatePct, 50, '4/8 crits must yield 50% crit rate');
    assert.equal(snap.lastTtkSeconds, 2.15);

    // Verify MultiKillTracker & DamageArcTracker
    const mk = new MultiKillTracker();
    assert.equal(mk.registerKills(1), null);
    assert.equal(mk.registerKills(1)?.titleEn, 'DOUBLE KILL');
    assert.equal(mk.registerKills(2)?.titleEn, 'QUAD KILL');
    assert.equal(mk.registerKills(2)?.titleEn.includes('GODLIKE'), true);
    const arcs = new DamageArcTracker();
    arcs.push(0.5, 1.0);
    arcs.push(-0.8, 0.9);
    assert.equal(arcs.arcs.length, 2);
    arcs.tick(0.8);
    assert.equal(arcs.arcs.length, 0, 'Expired directional threat arcs must clear cleanly');

    // Verify Weekly Leaderboards in Stage6Commercial
    const topAfpsWk = LeaderboardStore.submitScore(s6Plat, 'afps_weekly', 'WEEK_ACE', 9999, '白金');
    assert.equal(topAfpsWk[0].name, 'WEEK_ACE');
    const topZrWk = LeaderboardStore.submitScore(s6Plat, 'zr_weekly', 'MID_KING', 11200, '白金');
    assert.equal(topZrWk[0].name, 'MID_KING');

    // Arena FPS: Weekly Cup (Overforge Cup locks Branch C; Titan Cup spawns Boss every floor) + Firing Range Lab
    fps.startWeeklyCupFloor(1, rng, { forceCupIndex: 2, dateOverride: wkDate });
    assert.equal(fps.mode, 'weekly_cup');
    assert.equal(fps.weaponBranches.railgun, 'C', 'Overforge Singularity Cup must lock all weapons to Branch C');
    fps.startWeeklyCupFloor(1, rng, { forceCupIndex: 4, dateOverride: wkDate });
    assert.ok(fps.boss && fps.boss.alive, 'Titan Slayer Cup must spawn a Boss on Floor 1');

    fps.startFiringRange(rng, { operatorId: 'vanguard' });
    assert.equal(fps.mode, 'range');
    assert.equal(fps.bots.length, 4, 'Arena FPS Firing Range must deploy 4 calibrated test dummies');
    const opNext = fps.cycleRangeOperator();
    assert.notEqual(opNext.id, 'vanguard', 'cycleRangeOperator must hot-swap to next operator');
    assert.equal(fps.toggleRangeOverforge(), true);
    assert.equal(fps.toggleRangeBossDummy(), true);
    assert.ok(fps.boss && fps.boss.maxHp === 2200, 'Firing Range Boss Dummy must spawn with 2200 HP');
    fps.px = 0; fps.py = 3.0; fps.pz = -4.0; fps.fireCooldown = 0; fps.hitstopTimer = 0;
    fps.step(
      AFPS_FIXED_DT,
      { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: 'railgun', aimYaw: Math.PI, aimPitch: 0.05 },
      rng
    );
    assert.ok(fps.dpsMeter.totalDamage > 0, 'Shooting Firing Range dummy must feed live DPS telemetry');
    fps.resetRangeTelemetry();
    assert.equal(fps.dpsMeter.totalDamage, 0, 'resetRangeTelemetry must zero DPS telemetry');

    // Midnight Rescue: Weekly Cup (Surgical Precision 25% Cap + Tesla Overload 3-Hit Arc) + Weapon Lab Firing Range
    const { ZombieRescueModel, ZR_FIXED_DT } = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts', 'test_zr_s9');
    const zr9 = new ZombieRescueModel();
    const zrWk = getZrWeeklyCup(wkDate);
    assert.ok(zrWk.cup.id.length > 0);
    zr9.startWeeklyCupDistrict(6, rng, { forceCupIndex: 1, dateOverride: wkDate }); // Zero Collateral Cup
    assert.equal(zr9.weeklyCupMode, true);
    assert.equal(zr9.getCollateralLimit(), 25, 'Surgical Precision Cup must tighten collateral cap to 25%');

    zr9.startWeeklyCupDistrict(6, rng, { forceCupIndex: 3, dateOverride: wkDate, weaponId: 'akimbo_9mm' }); // Tesla Overload Cup
    zr9.zombies[0].x = zr9.px + 2.6; zr9.zombies[0].z = zr9.pz; zr9.zombies[0].hp = 400; zr9.zombies[0].kind = 'shambler';
    zr9.zombies[1].x = zr9.px + 4.4; zr9.zombies[1].z = zr9.pz + 0.5; zr9.zombies[1].hp = 400; zr9.zombies[1].kind = 'shambler';
    let cupArcSeen = false;
    for (let i = 0; i < 45; i++) {
      const zEv = zr9.step(
        ZR_FIXED_DT,
        { moveX: 0, moveZ: 0, aimX: zr9.zombies[0].x, aimZ: zr9.zombies[0].z, fireHeld: true, novaPressed: false, dashPressed: false },
        rng
      );
      if (zEv.lightningArcs.length > 0) {
        cupArcSeen = true;
        break;
      }
    }
    assert.equal(cupArcSeen, true, 'Tesla Overload Weekly Cup must auto-chain lightning every 3 hits');

    zr9.startFiringRange(rng, { weaponId: 'akimbo_9mm', operatorId: 'warden' });
    assert.equal(zr9.rangeMode, true);
    assert.equal(zr9.zombies.length, 7, 'Midnight Weapon Lab must deploy 7 calibrated test dummies');
    zr9.setRangeWeapon('void_chakram');
    assert.equal(zr9.weaponId, 'void_chakram');
    assert.notEqual(zr9.cycleRangeOperator().id, 'warden');
    assert.equal(zr9.toggleRangeSuperBuild(), true);
    assert.equal(zr9.wingman.active, true, 'Super Build toggle in Weapon Lab must activate Wingman + Super Evolution');
    assert.equal(zr9.toggleRangeBossDummy(), true);
    assert.ok(zr9.boss && zr9.boss.maxHp === 3000, 'Midnight Weapon Lab Boss Dummy must spawn with 3000 HP');
    zr9.resetRangeTelemetry();
    assert.equal(zr9.dpsMeter.totalDamage, 0);
  }

  // Stage 10: Mirage-Zero & Drill-Reaper Sculpted PBR GLBs + 16 Equippable Relics + 4-Boss Bestiary Codex + Custom Run Sandbox Share-Code Codec!
  {
    const {
      AFPS_RELICS,
      ZR_RELICS,
      computeAfpsRelicMods,
      computeZrRelicMods,
      AFPS_CODEX,
      ZR_CODEX,
      getCodexMastery,
      createDefaultCustomRun,
      encodeCustomCode,
      decodeCustomCode,
    } = await loadTsModule('packages/framework/mvp/Stage10Content.ts', 'test_s10_content');

    // 1. Verify Stage 10 Blender 4.2 Sculpted Multi-Material PBR Boss GLBs & node integrity!
    const miragePath = path.join(ROOT, 'projects/sb-arena-fps/assets/models/boss_mirage.glb');
    const drillerPath = path.join(ROOT, 'projects/sb-zombie-rescue/assets/models/boss_driller.glb');
    assert.ok(fs.existsSync(miragePath), 'boss_mirage.glb must exist on disk');
    assert.ok(fs.existsSync(drillerPath), 'boss_driller.glb must exist on disk');
    const mirageBuf = fs.readFileSync(miragePath);
    const drillerBuf = fs.readFileSync(drillerPath);
    assert.equal(mirageBuf.subarray(0, 4).toString('ascii'), 'glTF', 'boss_mirage.glb must have valid glTF binary header');
    assert.equal(drillerBuf.subarray(0, 4).toString('ascii'), 'glTF', 'boss_driller.glb must have valid glTF binary header');
    assert.ok(mirageBuf.length > 20000 && drillerBuf.length > 20000, 'Sculpted Boss GLBs must contain detailed geometry');
    const mirageStr = mirageBuf.toString('latin1');
    const drillerStr = drillerBuf.toString('latin1');
    assert.ok(mirageStr.includes('BossMirrors') && mirageStr.includes('BossArmor'), 'boss_mirage.glb must include BossMirrors & BossArmor nodes');
    assert.ok(drillerStr.includes('BossDrill') && drillerStr.includes('BossArmor'), 'boss_driller.glb must include BossDrill & BossArmor nodes');

    // 2. Verify 16 Relics & Modifier Computation
    assert.equal(AFPS_RELICS.length, 8, 'Arena FPS must define 8 Equippable Relics');
    assert.equal(ZR_RELICS.length, 8, 'Midnight Rescue must define 8 Equippable Relics');
    const afpsMods = computeAfpsRelicMods(['zero_cd_hook', 'glass_reactor']);
    assert.equal(afpsMods.extraGrappleCharges, 1);
    assert.equal(afpsMods.allDmgMult, 1.38);
    assert.equal(afpsMods.maxHpMult, 0.8);
    const zrMods = computeZrRelicMods(['surgical_optics', 'companion_chip']);
    assert.equal(zrMods.collateralMult, 0.5);
    assert.equal(zrMods.startWithWingman, true);
    assert.equal(zrMods.gadgetRateMult, 1.3);

    // 3. Verify 4-Boss Bestiary Codex & Mastery Calculation
    assert.equal(AFPS_CODEX.length, 8, 'Arena FPS Codex must cover 4 elites + 4 bosses');
    assert.equal(ZR_CODEX.length, 8, 'Midnight Rescue Codex must cover 4 elites + 4 bosses');
    assert.ok(AFPS_CODEX.some((c) => c.id === 'boss_mirage'), 'Arena FPS Codex must index MIRAGE-ZERO');
    assert.ok(ZR_CODEX.some((c) => c.id === 'boss_driller'), 'Midnight Rescue Codex must index DRILL-REAPER');
    const mast = getCodexMastery(AFPS_CODEX, { shield: 4, boss_mirage: 2 });
    assert.equal(mast.discovered, 2);
    assert.equal(mast.pct, 25);
    assert.equal(mast.totalTrackedKills, 6);

    // 4. Verify Deterministic Friend Share-Code Codec round-trip & invalid rejection
    const afpsCust = {
      ...createDefaultCustomRun('afps'),
      seed: 0x4a9c,
      enemyHpTier: 2,
      playerDmgTier: 2,
      speedTier: 2,
      specialMode: 1,
      bossEveryStage: true,
      lockBranchC: true,
    };
    const afpsCode = encodeCustomCode(afpsCust);
    assert.equal(afpsCode, 'AFPS-4A9C-H2D2S2M1B1C1');
    assert.deepEqual(decodeCustomCode(afpsCode), afpsCust);
    const zrCust = {
      ...createDefaultCustomRun('zr'),
      seed: 0x6f4b,
      enemyHpTier: 2,
      playerDmgTier: 2,
      speedTier: 1,
      specialMode: 2,
      bossEveryStage: true,
      lockBranchC: true,
    };
    const zrCode = encodeCustomCode(zrCust);
    assert.equal(zrCode, 'ZR-6F4B-H2D2S1M2B1C1');
    assert.deepEqual(decodeCustomCode(zrCode), zrCust);
    assert.equal(decodeCustomCode('INVALID-CODE'), null);

    // 5. Arena FPS Custom Run Sandbox: MIRAGE-ZERO Boss + Mirror-Blink Teleport + Relics!
    fps.startCustomRunFloor(1, afpsCust, rng, { relics: ['zero_cd_hook', 'glass_reactor'] });
    assert.equal(fps.mode, 'custom');
    assert.equal(fps.customCode, afpsCode);
    assert.equal(fps.grappleMaxCharges, 2, 'zero_cd_hook relic must grant +1 grapple charge');
    assert.equal(fps.maxHp, 80, 'glass_reactor relic must scale base 100 HP to 80 HP');
    assert.equal(fps.weaponBranches.railgun, 'C', 'Custom lockBranchC must lock all weapons to Branch C');
    assert.ok(fps.boss && fps.boss.variant === 'mirage', 'Custom all-boss floor 1 must spawn MIRAGE-ZERO');
    const startMirageX = (fps.boss.x = 6.5);
    let mirrorBlinked = false;
    for (let t = 0; t < 260; t++) {
      fps.step(
        AFPS_FIXED_DT,
        { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, aimYaw: Math.PI, aimPitch: 0 },
        rng
      );
      if (Math.sign(fps.boss.x) === -Math.sign(startMirageX)) {
        mirrorBlinked = true;
        break;
      }
    }
    assert.equal(mirrorBlinked, true, 'MIRAGE-ZERO signature Mirror-Blink must invert X symmetry and fire prism fan');
    assert.ok(fps.energyOrbs.length >= 3, 'MIRAGE-ZERO Mirror-Blink must fire a 3-prism frost orb fan');

    // 6. Midnight Rescue Custom Run Sandbox: DRILL-REAPER Boss + 25% Collateral Cap + Companion Chip & Surgical Optics Relics!
    const { ZombieRescueModel: ZrS10Model, ZR_FIXED_DT: ZR10_DT } = await loadTsModule(
      'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
      'test_zr_s10'
    );
    const zr10 = new ZrS10Model();
    zr10.startCustomRunDistrict(6, zrCust, rng, { relics: ['surgical_optics', 'companion_chip'], weaponId: 'void_chakram' });
    assert.equal(zr10.customMode, true);
    assert.equal(zr10.customCode, zrCode);
    assert.equal(zr10.getCollateralLimit(), 25, 'Custom specialMode=2 must tighten collateral cap to 25%');
    assert.equal(zr10.wingman.active, true, 'companion_chip relic must deploy free starting Wingman');
    assert.ok(zr10.boss && zr10.boss.variant === 'driller', 'Custom all-boss D6 must spawn DRILL-REAPER');
    // Verify DRILL-REAPER tunnel-bore burst slam at end of charge!
    zr10.boss.state = 'charging';
    zr10.boss.stateTimer = 0.01;
    zr10.boss.chargeDirX = -1;
    zr10.boss.chargeDirZ = 0;
    const drillEv = zr10.step(
      ZR10_DT * 2,
      { moveX: 0, moveZ: 0, aimX: zr10.boss.x, aimZ: zr10.boss.z, fireHeld: false, novaPressed: false, dashPressed: false },
      rng
    );
    assert.ok(drillEv.bossSlam !== null && drillEv.explosions.length > 0, 'DRILL-REAPER must erupt with tremor shockwave at end of tunnel-bore charge');
  }

  console.log('[test-sandbox-3] PASS 6: sb-arena-fps & sb-zombie-rescue (Stage 10: Mirage-Zero, Drill-Reaper, 16 Relics, 4-Boss Codex & Share-Code Sandbox)');

  // --- Stage 11: Interactive Onboarding, 100% EN Dictionary Coverage & Combat Feel Polish ---
  {
    const {
      OnboardingTracker,
      AFPS_TUTORIAL_STEPS,
      ZR_TUTORIAL_STEPS,
      ONBOARDING_REWARD_CREDITS,
      AFPS_EN_MAP,
      ZR_EN_MAP,
      locName,
      AFPS_GRAPPLE_RELEASE_BOOST,
      AFPS_MIRAGE_COUNTER_WINDOW_SEC,
      ZR_DASH_IFRAME_SEC,
    } = await loadTsModule('packages/framework/mvp/Stage11Polish.ts', 'test_stage11');
    const afpsCfg11 = await loadTsModule('projects/sb-arena-fps/src/game/ArenaFpsConfig.ts', 'test_afps_cfg11');
    const zrCfg11 = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts', 'test_zr_cfg11');

    // 1. OnboardingTracker lifecycle (zero control hijack + idempotency + auto-fade + alreadyDone)
    assert.equal(ONBOARDING_REWARD_CREDITS, 60);
    const obAfps = new OnboardingTracker(AFPS_TUTORIAL_STEPS, false);
    assert.equal(obAfps.isVisible(), true);
    assert.equal(obAfps.getDoneCount(), 0);
    assert.deepEqual(obAfps.markDone('grapple'), { newlyDone: true, allDoneNow: false });
    assert.deepEqual(obAfps.markDone('grapple'), { newlyDone: false, allDoneNow: false });
    assert.deepEqual(obAfps.markDone('unknown_step'), { newlyDone: false, allDoneNow: false });
    assert.deepEqual(obAfps.markDone('air_hit'), { newlyDone: true, allDoneNow: false });
    assert.deepEqual(obAfps.markDone('tactical'), { newlyDone: true, allDoneNow: true });
    assert.equal(obAfps.getDoneCount(), 3);
    assert.ok(obAfps.fadeOutTimer > 3.0, 'Completing 3/3 onboarding must trigger auto-fade');
    obAfps.tick(4.0);
    assert.equal(obAfps.isVisible(), false, 'Onboarding HUD must auto-hide cleanly after fade');

    const obZr = new OnboardingTracker(ZR_TUTORIAL_STEPS, false);
    obZr.dismiss();
    assert.equal(obZr.isVisible(), false, 'Tab dismiss must hide onboarding immediately');
    assert.deepEqual(obZr.markDone('dash'), { newlyDone: false, allDoneNow: false });

    const obSaved = new OnboardingTracker(AFPS_TUTORIAL_STEPS, true);
    assert.equal(obSaved.isVisible(), false);
    assert.equal(obSaved.rewardClaimed, true);

    // 2. 100% ASCII purity & complete coverage in EN localization maps (zero CJK leak!)
    const CJK_RE = /[\u4e00-\u9fff]/;
    for (const [k, v] of Object.entries(AFPS_EN_MAP)) {
      assert.equal(CJK_RE.test(v.nameEn), false, `AFPS_EN_MAP.${k}.nameEn must contain zero CJK`);
      if (v.shortEn) assert.equal(CJK_RE.test(v.shortEn), false, `AFPS_EN_MAP.${k}.shortEn must contain zero CJK`);
      if (v.descEn) assert.equal(CJK_RE.test(v.descEn), false, `AFPS_EN_MAP.${k}.descEn must contain zero CJK`);
    }
    for (const [k, v] of Object.entries(ZR_EN_MAP)) {
      assert.equal(CJK_RE.test(v.nameEn), false, `ZR_EN_MAP.${k}.nameEn must contain zero CJK`);
      if (v.shortEn) assert.equal(CJK_RE.test(v.shortEn), false, `ZR_EN_MAP.${k}.shortEn must contain zero CJK`);
      if (v.descEn) assert.equal(CJK_RE.test(v.descEn), false, `ZR_EN_MAP.${k}.descEn must contain zero CJK`);
    }
    for (const m of afpsCfg11.AFPS_MODS) assert.ok(AFPS_EN_MAP[m.id], `Missing AFPS_EN_MAP mod: ${m.id}`);
    for (const s of afpsCfg11.AFPS_SYNERGIES) assert.ok(AFPS_EN_MAP[s.id], `Missing AFPS_EN_MAP synergy: ${s.id}`);
    for (const sk of afpsCfg11.AFPS_SKINS) assert.ok(AFPS_EN_MAP[sk.id], `Missing AFPS_EN_MAP skin: ${sk.id}`);
    for (const ac of afpsCfg11.AFPS_ACHIEVEMENTS) assert.ok(AFPS_EN_MAP[ac.id], `Missing AFPS_EN_MAP achievement: ${ac.id}`);
    for (const u of afpsCfg11.AFPS_UPGRADES) assert.ok(AFPS_EN_MAP[u.id], `Missing AFPS_EN_MAP upgrade: ${u.id}`);
    for (const k of Object.keys(afpsCfg11.AFPS_MUTATORS)) assert.ok(AFPS_EN_MAP[k], `Missing AFPS_EN_MAP mutator: ${k}`);

    for (const w of Object.values(zrCfg11.ZR_WEAPONS)) assert.ok(ZR_EN_MAP[w.id], `Missing ZR_EN_MAP weapon: ${w.id}`);
    for (const b of zrCfg11.ZR_BOONS) assert.ok(ZR_EN_MAP[b.id], `Missing ZR_EN_MAP boon: ${b.id}`);
    for (const e of zrCfg11.ZR_EVOLUTIONS) assert.ok(ZR_EN_MAP[e.id], `Missing ZR_EN_MAP evo: ${e.id}`);
    for (const c of zrCfg11.ZR_CONTRACTS) assert.ok(ZR_EN_MAP[c.id], `Missing ZR_EN_MAP contract: ${c.id}`);
    for (const sk of zrCfg11.ZR_SKINS) assert.ok(ZR_EN_MAP[sk.id], `Missing ZR_EN_MAP skin: ${sk.id}`);
    for (const ac of zrCfg11.ZR_ACHIEVEMENTS) assert.ok(ZR_EN_MAP[ac.id], `Missing ZR_EN_MAP achievement: ${ac.id}`);
    for (const u of zrCfg11.ZR_UPGRADES) assert.ok(ZR_EN_MAP[u.id], `Missing ZR_EN_MAP upgrade: ${u.id}`);
    for (const trio of Object.values(zrCfg11.ZR_WEAPON_BRANCHES)) {
      for (const slot of ['A', 'B', 'C']) {
        assert.ok(ZR_EN_MAP[trio[slot].id], `Missing ZR_EN_MAP weapon branch: ${trio[slot].id}`);
      }
    }
    assert.equal(locName('en', AFPS_EN_MAP, 'double_grapple', '双钩'), 'TWIN WINCH');
    assert.equal(locName('zh', AFPS_EN_MAP, 'double_grapple', '双钩'), '双钩');

    // 3. Arena FPS Grapple Sling-Vault Release Boost + MIRAGE-ZERO Post-Blink Counter-Punish
    fps.startRogueliteStage(0, rng);
    fps.grounded = false;
    fps.py = 3.2;
    fps.grappling = true;
    fps.grappleX = 0;
    fps.grappleY = 5.0;
    fps.grappleZ = -6.0;
    fps.vx = 0;
    fps.vy = 0.5;
    fps.vz = -11.0;
    fps.step(
      AFPS_FIXED_DT,
      { forward: 1, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    assert.equal(fps.grappling, false);
    assert.ok(fps.vy >= AFPS_GRAPPLE_RELEASE_BOOST * 1.1, `Grapple release sling-vault must boost upward vy (got ${fps.vy.toFixed(2)})`);

    // MIRAGE-ZERO counter-punish window!
    const { createDefaultCustomRun } = await loadTsModule('packages/framework/mvp/Stage10Content.ts', 'test_s10_for_s11');
    const cMir = { ...createDefaultCustomRun('afps'), bossEveryStage: true };
    fps.startCustomRunFloor(1, cMir, rng);
    assert.ok(fps.boss && fps.boss.variant === 'mirage');
    fps.boss.shielded = false;
    fps.boss.x = 0;
    fps.boss.y = 3.2;
    fps.boss.z = -10.0;
    fps.px = 0;
    fps.py = 3.2;
    fps.pz = 0;
    fps.mirageCounterWindow = AFPS_MIRAGE_COUNTER_WINDOW_SEC;
    const hpBefore = fps.boss.hp;
    const hitEv = fps.step(
      AFPS_FIXED_DT,
      { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: true, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    assert.ok(fps.boss.hp < hpBefore, 'Direct shot must damage MIRAGE-ZERO');
    assert.equal(fps.mirageCounterWindow, 0, 'Hitting MIRAGE-ZERO during counter window must consume window');
    assert.equal(hitEv.styleTag, 'MIRAGE COUNTER +25', 'Counter-punish hit must emit MIRAGE COUNTER +25 style tag');
    assert.equal(fps.lastStyleTag, 'MIRAGE COUNTER +25');

    // 4. Midnight Rescue Phase Dash enhanced i-frame window
    const { ZombieRescueModel: ZrS11Model, ZR_FIXED_DT: ZR11_DT } = await loadTsModule(
      'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
      'test_zr_s11'
    );
    const zr11 = new ZrS11Model();
    zr11.startRun(rng);
    zr11.step(
      ZR11_DT,
      { moveX: 1, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: true },
      rng
    );
    assert.ok(zr11.invulnTimer >= ZR_DASH_IFRAME_SEC - ZR11_DT * 1.5, `Phase Dash must grant >= ${ZR_DASH_IFRAME_SEC}s i-frames (got ${zr11.invulnTimer.toFixed(3)})`);
  }

  console.log('[test-sandbox-3] PASS 6: sb-arena-fps & sb-zombie-rescue (Stage 11: Interactive Onboarding, 100% EN Parity & Combat Feel Polish)');

  // --- Stage 12: Asynchronous 3D Ghost Replay Codec, Dev Par Ghosts & S1 Tactical Season Pass + Daily Bounties ---
  {
    const {
      GhostRecorder,
      GhostPlayback,
      encodeGhostCode,
      decodeGhostCode,
      computeGhostSplitDelta,
      createDevParGhost,
      SEASON_PASS_TIERS,
      createDefaultSeasonState,
      normalizeSeasonState,
      getSeasonTier,
      grantSeasonXp,
      claimSeasonTier,
      getDailyBounties,
      advanceDailyBounty,
      claimDailyBounty,
      getUnclaimedSeasonCount,
      resolveActiveGhost,
    } = await loadTsModule('packages/framework/mvp/Stage12Social.ts', 'test_stage12');

    // 1. GhostRecorder + Compact Binary Share-Code round-trip (< 1.5 KB) & invalid rejection
    const rec = new GhostRecorder('afps');
    rec.start();
    for (let i = 0; i < 60; i++) {
      rec.record(0.16, Math.sin(i * 0.2) * 3.5, 1.5 + (i % 5) * 0.4, 14 - i * 0.5, i * 0.05, i % 3 === 0 ? 5 : 1);
    }
    const ghostRec = rec.finalize('ACE RUNNER', 4850);
    assert.ok(ghostRec.samples.length >= 50, 'GhostRecorder must sample trajectory');
    const code = encodeGhostCode(ghostRec);
    assert.ok(code.startsWith('GH-AFPS-'), 'Arena FPS ghost code must have GH-AFPS- prefix');
    assert.ok(code.length < 1500, `Compact ghost code must stay < 1500 bytes (got ${code.length})`);
    const decoded = decodeGhostCode(code);
    assert.ok(decoded && decoded.game === 'afps' && decoded.label === 'ACE RUNNER');
    assert.equal(decoded.score, 4850);
    assert.equal(decoded.samples.length, ghostRec.samples.length);
    assert.equal(decodeGhostCode('GH-BAD-12345'), null, 'Invalid ghost code must return null');

    // 2. Smooth GhostPlayback + Live Split Delta + Built-in Official Dev Par Ghosts
    const devAfps = createDevParGhost('afps');
    const devZr = createDevParGhost('zr');
    assert.equal(devAfps.label, 'DEV ACE');
    assert.equal(devZr.label, 'NIGHT SHADOW');
    assert.ok(encodeGhostCode(devZr).startsWith('GH-ZR-'));
    const pb = new GhostPlayback();
    pb.load(devAfps);
    const mid = pb.sampleAt(devAfps.totalSec * 0.5);
    assert.equal(mid.active, true);
    assert.equal(mid.finished, false);
    assert.ok(mid.progress > 0.45 && mid.progress < 0.55);
    assert.ok(computeGhostSplitDelta(0.5, devAfps.totalSec * 0.45, devAfps) < 0, 'Faster progress must yield negative (AHEAD) delta');
    assert.ok(computeGhostSplitDelta(0.5, devAfps.totalSec * 0.6, devAfps) > 0, 'Slower progress must yield positive (BEHIND) delta');

    // 3. S1 Cyber Eclipse 15-Tier Season Pass + Daily Bounties + Ghost Source Resolution
    assert.equal(SEASON_PASS_TIERS.length, 15, 'Season Pass must have 15 tiers');
    const sp = createDefaultSeasonState('2026-12-04');
    assert.equal(getSeasonTier(sp.xp).tier, 0);
    const lvlRes = grantSeasonXp(sp, 520);
    assert.equal(lvlRes.leveledUp, true);
    assert.equal(lvlRes.nextTier, 5);
    assert.equal(getUnclaimedSeasonCount('afps', sp, '2026-12-04'), 5);

    const claimT5 = claimSeasonTier(sp, 5);
    assert.equal(claimT5.ok, true);
    assert.equal(claimT5.credits, 100);
    assert.equal(claimT5.titleId, 'neon_vanguard');
    assert.equal(sp.equippedTitleId, 'neon_vanguard');
    assert.equal(claimSeasonTier(sp, 5).ok, false, 'Tier claim must be idempotent');
    assert.equal(claimSeasonTier(sp, 15).ok, false, 'Locked tier 15 must reject claim');

    // Daily bounties deterministic rotation + progress + claim + next-day reset
    const bDay1 = getDailyBounties('zr', '2026-12-04');
    assert.equal(bDay1.length, 3);
    const newly = advanceDailyBounty('zr', sp, bDay1[0].kind, bDay1[0].target, '2026-12-04');
    assert.equal(newly.length, 1);
    const bClaim = claimDailyBounty('zr', sp, bDay1[0].id, '2026-12-04');
    assert.equal(bClaim.ok, true);
    assert.equal(bClaim.xp, bDay1[0].xpReward);
    assert.equal(claimDailyBounty('zr', sp, bDay1[0].id, '2026-12-04').ok, false);
    const rolled = normalizeSeasonState(sp, '2026-12-05');
    assert.deepEqual(rolled.claimedBounties, [], 'Daily bounties must reset on new date');

    // Ghost priority resolution (friend -> pb -> dev, disabled -> null)
    sp.friendGhostCode = code;
    sp.ghostSource = 'friend';
    assert.equal(resolveActiveGhost('afps', sp)?.label, 'ACE RUNNER');
    sp.ghostEnabled = false;
    assert.equal(resolveActiveGhost('afps', sp), null);
  }

  console.log('[test-sandbox-3] PASS 6: sb-arena-fps & sb-zombie-rescue (Stage 12: 3D Ghost Replay Codec, Dev Par Ghosts & S1 Season Pass)');

  // --- Stage 13: Pure Single-Player Story Briefings, 12 Hidden Intel Tapes, 5th Operators, True Endings, Encounter Events & Store Kits ---
  {
    const {
      AFPS_BRIEFINGS,
      ZR_BRIEFINGS,
      AFPS_INTEL_TAPES,
      ZR_INTEL_TAPES,
      AFPS_ENCOUNTER_EVENTS,
      ZR_ENCOUNTER_EVENTS,
      isTrueEndingUnlocked,
      pickEncounterEvent,
      getNextUncollectedIntel,
    } = await loadTsModule('packages/framework/mvp/Stage13Campaign.ts', 'test_stage13');
    const afpsCfg13 = await loadTsModule('projects/sb-arena-fps/src/game/ArenaFpsConfig.ts', 'test_afps_cfg13');
    const zrCfg13 = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts', 'test_zr_cfg13');

    // 1. Briefings, 12 Collectible Intel Tapes, True Ending Unlock & Encounter Pools
    assert.equal(AFPS_BRIEFINGS.length, 7);
    assert.equal(ZR_BRIEFINGS.length, 6);
    assert.equal(AFPS_INTEL_TAPES.length, 6);
    assert.equal(ZR_INTEL_TAPES.length, 6);
    assert.ok(AFPS_ENCOUNTER_EVENTS.length >= 2 && ZR_ENCOUNTER_EVENTS.length >= 2);
    assert.equal(isTrueEndingUnlocked('afps', 2, ['afps_tape_1', 'afps_tape_2']), false);
    assert.equal(isTrueEndingUnlocked('afps', 2, ['afps_tape_1', 'afps_tape_2', 'afps_tape_3']), true);
    assert.equal(isTrueEndingUnlocked('zr', 5, []), true);
    assert.equal(getNextUncollectedIntel('afps', ['afps_tape_1'])?.id, 'afps_tape_2');

    // 2. 5th Playable Operators (ECLIPSE & ZERO-K)
    assert.equal(afpsCfg13.AFPS_OPERATORS.length, 5, 'Arena FPS must have 5 operators including ECLIPSE');
    assert.ok(afpsCfg13.AFPS_OPERATORS.some((o) => o.id === 'eclipse'));
    assert.equal(zrCfg13.ZR_OPERATORS.length, 5, 'Midnight Rescue must have 5 operators including ZERO-K');
    assert.ok(zrCfg13.ZR_OPERATORS.some((o) => o.id === 'zero_k'));

    // 3. Arena FPS True Ending ECLIPSE CITADEL + 3D Intel Tape Pickup + Mid-Run Encounter
    fps.startTrueEndingProtocol(rng, { operatorId: 'eclipse', collectedIntel: [] });
    assert.equal(fps.trueEndingMode, true);
    assert.equal(fps.stage?.id, 'r7_eclipse_citadel');
    assert.ok(fps.boss && fps.boss.variant === 'mirage' && fps.boss.name === 'MIRAGE-ZERO APEX');
    assert.ok(fps.intelTape && !fps.intelTape.collected);
    const expectedTapeId = fps.intelTape.id;
    fps.px = fps.intelTape.x;
    fps.py = fps.intelTape.y - 1.0;
    fps.pz = fps.intelTape.z;
    const intelEv = fps.step(
      AFPS_FIXED_DT,
      { forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    assert.equal(intelEv.intelCollectedId, expectedTapeId, 'Moving onto 3D Intel Tape must collect it');
    const prevForge = fps.forgeDamageBonus;
    fps.applyEncounterEffect(pickEncounterEvent('afps', 0).choices[0].effect);
    assert.ok(fps.forgeDamageBonus > prevForge, 'Black Market Overforge choice must boost damage');

    // 4. Midnight Rescue True Ending ZERO REACTOR + 3D Intel Tape Pickup + Mid-Run Encounter
    const { ZombieRescueModel: ZrS13Model, ZR_FIXED_DT: ZR13_DT } = await loadTsModule(
      'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
      'test_zr_s13'
    );
    const zr13 = new ZrS13Model();
    zr13.startTrueEndingProtocol(rng, { operatorId: 'zero_k', collectedIntel: [] });
    assert.equal(zr13.trueEndingMode, true);
    assert.equal(zr13.activeBiome, 'zero_reactor');
    assert.ok(zr13.boss && zr13.boss.variant === 'driller' && zr13.boss.name === 'DRILL-REAPER APEX');
    assert.ok(zr13.intelTape && !zr13.intelTape.collected);
    const zrTapeId = zr13.intelTape.id;
    zr13.px = zr13.intelTape.x;
    zr13.pz = zr13.intelTape.z;
    const zrIntEv = zr13.step(
      ZR13_DT,
      { moveX: 0, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: false },
      rng
    );
    assert.equal(zrIntEv.intelCollectedId, zrTapeId, 'Moving onto Midnight 3D Intel Tape must collect it');
    zr13.collateralPercent = 24;
    zr13.applyEncounterEffect(pickEncounterEvent('zr', 1).choices[1].effect);
    assert.equal(zr13.collateralPercent, 0, 'Purge Collateral encounter must clear collateral penalty');

    // 5. Steam & TapTap Official Pure Single-Player Store Kits Verification
    for (const slug of ['arena-grapple-3d', 'midnight-rescue']) {
      const kitDir = path.join(ROOT, 'release', 'store-assets', slug);
      for (const reqFile of [
        'steam_header_460x215.png',
        'steam_main_616x353.png',
        'steam_hero_1920x620.png',
        'steam_logo_1280x400.png',
        'steam_library_600x900.png',
        'taptap_icon_512x512.png',
        'taptap_banner_1920x1080.png',
        'taptap_portrait_1080x1920.png',
        'steam_store_copy_zh_en.md',
        'taptap_store_copy_zh.md',
        'store_kit_manifest.json',
      ]) {
        const fp = path.join(kitDir, reqFile);
        assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 500, `Missing/empty store asset: ${slug}/${reqFile}`);
      }
    }
  }

  console.log('[test-sandbox-3] PASS 6: sb-arena-fps & sb-zombie-rescue (Stage 13: Story Briefings, 12 Intel Logs, 5th Ops, True Endings, Events & Store Kits)');

  // ── Deep Polish Regression Suite (All 4 Polished Flagships) ──
  {
    const rng = (() => {
      let s = 20261205;
      return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    })();

    // A. Arena Grapple 3D: Jump-cut preservation, double_grapple stacking, reloadDuration
    const { ArenaFpsModel: AfpsPolish, AFPS_FIXED_DT: AFPS_P_DT } = await loadTsModule(
      'projects/sb-arena-fps/src/game/ArenaFpsModel.ts',
      'test_afps_polish'
    );
    const afp = new AfpsPolish();
    afp.startRogueliteStage(0, rng, { relics: ['zero_cd_hook'] });
    const preMaxCharges = afp.grappleMaxCharges;
    afp.applyMod('double_grapple');
    assert.equal(afp.grappleMaxCharges, preMaxCharges + 1, 'double_grapple must stack +1 on top of zero_cd_hook');
    // Simulate jump-pad / rocket launch with jumpHeld=false: vy must NOT get slashed to <=3.5
    afp.grounded = false;
    afp.vy = 16.5;
    afp.step(
      AFPS_P_DT,
      { forward: 0, right: 0, jumpPressed: false, jumpHeld: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: false, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    assert.ok(afp.vy > 15.0, `Non-jump launch vy must not be cut by jumpHeld=false (got ${afp.vy})`);
    const baseReload = afp.reloadDuration;
    afp.applyMod('quick_reload');
    afp.ammo[afp.weapon] = 0;
    afp.step(
      AFPS_P_DT,
      { forward: 0, right: 0, jumpPressed: false, jumpHeld: false, grappleHeld: false, grapplePressed: false, fireHeld: false, reloadPressed: true, weaponSwitch: null, aimYaw: Math.PI, aimPitch: 0 },
      rng
    );
    assert.ok(afp.reloadDuration > 0 && afp.reloadDuration < baseReload, 'reloadDuration must track quick_reload reduction');

    // B. Midnight Rescue: Rotated car OBB, Boss/Hive combo & hit telemetry, Intel soulEnergy cap
    const { ZombieRescueModel: ZrPolish, ZR_FIXED_DT: ZR_P_DT } = await loadTsModule(
      'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
      'test_zr_polish'
    );
    const zrp = new ZrPolish();
    zrp.startRun(rng, { districtIndex: 0 });
    const angledCar = { id: 'c_test', kind: 'car', x: 0, z: 0, sx: 4.4, sy: 1.5, sz: 2.0, rotY: 22 };
    assert.ok(
      ZrPolish.segmentIntersectsProp(0, 0, 0.2, 0.2, angledCar) >= 0,
      'Center segment must intersect angled car OBB'
    );
    assert.ok(
      ZrPolish.segmentIntersectsProp(-2.0, -0.95, -1.9, -0.95, angledCar) < 0,
      'Empty corner inside old AABB but outside rotated car OBB must NOT trigger phantom collateral'
    );
    zrp.soulEnergy = 95;
    if (zrp.intelTape) {
      zrp.px = zrp.intelTape.x;
      zrp.pz = zrp.intelTape.z;
      zrp.step(ZR_P_DT, { moveX: 0, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
      assert.ok(zrp.soulEnergy <= 99, `Intel tape soulEnergy must clamp <= 99 (got ${zrp.soulEnergy})`);
    }

    // C. Mosquito Slap: iron_skin carryover, locked zapper reset, cactus noise
    const { MosquitoNightModel: MosqPolish, CACTUS_WORLD_X: C_X, CACTUS_WORLD_Y: C_Y } = await loadTsModule(
      'projects/sb-mosquito-slap/src/game/MosquitoModel.ts',
      'test_mosq_polish'
    );
    const mp = new MosqPolish();
    mp.startEndlessNight(6, rng);
    mp.weapon = 'zapper';
    assert.equal(mp.weapon, 'zapper');
    mp.startNight(0, rng);
    assert.equal(mp.weapon, 'hands', 'Locked zapper from Endless must reset to hands on Campaign Night 1');
    mp.applyPerk('iron_skin');
    mp.startNight(1, rng, false);
    assert.equal(mp.bitePercent, 0, 'iron_skin heal must carry over cleanly to next night start');
    const noiseBefore = mp.noisePercent;
    const cRes = mp.performSlap(C_X, C_Y);
    assert.equal(cRes.prickedCactus, true);
    assert.ok(mp.noisePercent >= noiseBefore + 18, 'Bare-hand cactus prick must add 18% noise');

    // D. Rainbow Orbit: Zero localStorage writes in preview, 2-pass smoothing, Daily archetype diversity, 10 campaign hints
    const { RainbowOrbitModel: OrbitPolish } = await loadTsModule(
      'projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts',
      'test_orbit_polish'
    );
    const { generateSolvedOrbitLevel: genOrbitPolish, getCampaignHintStroke } = await loadTsModule(
      'projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts',
      'test_orbit_gen_polish'
    );
    let storageWrites = 0;
    const origLS = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: () => null,
      setItem: () => { storageWrites++; },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    };
    try {
      const om = new OrbitPolish();
      om.loadLevel(0);
      storageWrites = 0;
      om.computePreviewData(320);
      assert.equal(storageWrites, 0, 'computePreviewData must never write localStorage');
      const st = om.startStroke(100, 300, 'normal');
      assert.ok(st);
      om.extendStroke(st, 150, 340);
      om.extendStroke(st, 200, 300);
      om.extendStroke(st, 250, 340);
      const y1Before = st.points[1].y;
      om.smoothStroke(st);
      const singlePassExpected = 300 * 0.22 + y1Before * 0.56 + 300 * 0.22;
      assert.ok(Math.abs(st.points[1].y - singlePassExpected) > 0.5, 'smoothStroke must apply true 2 passes (not overwrite pass 0)');
    } finally {
      globalThis.localStorage = origLS;
    }
    const dailyArchetypes = new Set();
    for (let d = 0; d < 12; d++) {
      dailyArchetypes.add(genOrbitPolish(20261201 + d, 99, undefined, 11).archetype);
    }
    assert.ok(dailyArchetypes.size >= 4, `Daily Challenge must span varied archetypes across dates (got ${dailyArchetypes.size})`);
    for (let lvl = 0; lvl < 60; lvl++) {
      const hs = getCampaignHintStroke(lvl);
      assert.ok(hs && hs.points.length >= 2, `Campaign level ${lvl + 1} must provide a valid [H] hint stroke`);
    }

    // E. Round 1/2 6-Axis Regression Checks (AirAccelerate, Acid Arming, Counter-Parry & Focus Lockout, Orbit CrashReason)
    const { COUNTER_WINDOW_PROGRESS } = await loadTsModule(
      'projects/sb-mosquito-slap/src/game/MosquitoModel.ts',
      'test_mosq_r2'
    );
    assert.equal(COUNTER_WINDOW_PROGRESS, 0.32, 'Unified counter window progress must be 0.32');
    mp.startNight(2, rng); // Night 3 with Queen Boss
    const qBoss = mp.mosquitoes.find((x) => x.kind === 'queen');
    assert.ok(qBoss, 'Night 3 must spawn Queen Boss');
    qBoss.state = 'dive';
    qBoss.diveProgress = 0.55;
    qBoss.x = 640;
    qBoss.y = 320;
    mp.weapon = 'hands';
    const parryRes = mp.performSlap(640, 320);
    assert.equal(parryRes.counterParry, true, 'Counter-window slap on diving Queen must trigger counterParry');
    assert.equal(qBoss.state, 'stunned', 'counterParry must stun diving Queen');

    const om2 = new OrbitPolish();
    om2.loadLevel(0);
    om2.launch();
    om2.ball.x = -200;
    om2.ball.y = 900;
    const outEv = om2.stepPhysics(1 / 60);
    assert.equal(outEv.crashed, true);
    assert.equal(outEv.crashReason, 'bounds', 'Out-of-bounds drop must report crashReason=bounds');

    // F. Rainbow Orbit Physics Feel & 60/60 Campaign Solvability Regression: ALL 60/60 [H] hints win + Lv 11..60 Anti-Freebie + silky rolling telemetry
    for (let lvl = 0; lvl < 60; lvl++) {
      if (lvl >= 10) {
        // Anti-freebie check on all 50 baked campaign levels (Lv 11..60)
        const emptyM = new OrbitPolish({ persistProgress: false });
        emptyM.loadLevel(lvl);
        emptyM.launch();
        let emptyWon = false;
        for (let f = 0; f < 360; f++) {
          const ev = emptyM.stepPhysics(1 / 60);
          if (ev.won) {
            emptyWon = true;
            break;
          }
          if (ev.crashed) break;
        }
        assert.equal(emptyWon, false, `Campaign level ${lvl + 1} failed Anti-Freebie check (auto-won with 0 strokes!)`);
      }
      const hm = new OrbitPolish({ persistProgress: false });
      hm.loadLevel(lvl);
      const hintStroke = getCampaignHintStroke(lvl);
      assert.ok(hintStroke, `Campaign level ${lvl + 1} must return a [H] hint stroke`);
      assert.ok(
        hintStroke.cost <= hm.spec.inkBudget + 0.5,
        `Campaign level ${lvl + 1} [H] hint exceeds inkBudget (${hintStroke.cost} > ${hm.spec.inkBudget})`
      );
      if (hintStroke && lvl > 0) hm.strokes.push({ ...hintStroke, points: hintStroke.points.map((p) => ({ ...p })) });
      hm.launch();
      let won = false;
      let rollFrames = 0;
      let bounceFrames = 0;
      let sawPlatformRoll = false;
      let sawNormalInkRoll = false;
      for (let f = 0; f < 420; f++) {
        const ev = hm.stepPhysics(1 / 60);
        if (ev.rolling) {
          rollFrames++;
          if (ev.rollingKind === 'platform') sawPlatformRoll = true;
          if (ev.rollingKind === 'normal') sawNormalInkRoll = true;
        }
        if (ev.bounced) bounceFrames++;
        if (ev.won) {
          won = true;
          break;
        }
        if (ev.crashed) break;
      }
      assert.equal(won, true, `Campaign level ${lvl + 1} [H] hint must win under refined rolling physics`);
      if (lvl === 0) {
        assert.equal(sawPlatformRoll, true, 'Level 1 launch ramp must report platform rolling telemetry');
        assert.ok(rollFrames >= 40 && bounceFrames <= 2, `Level 1 ramp roll must be chatter-free (rollF=${rollFrames}, bounceF=${bounceFrames})`);
      }
      if (lvl === 1) {
        assert.equal(sawNormalInkRoll, true, 'Level 2 rainbow bridge must report normal-ink rolling telemetry');
        assert.ok(rollFrames >= 80 && bounceFrames <= 2, `Level 2 bridge glide must be silky and chatter-free (rollF=${rollFrames}, bounceF=${bounceFrames})`);
      }
    }

    // G. Multi-Round ComfyUI Audio Studio & 100x Fun Gameplay Regression Checks (All 4 Horizontal Games)
    const { ZombieRescueModel: ZrR3, ZombieRescueAudio: ZrAudR3 } = await loadTsModule(
      'projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts',
      'test_zr_r3'
    );
    const zrR3 = new ZrR3();
    zrR3.startRun();
    zrR3.step(1 / 60, { moveX: 1, moveZ: 0, aimX: 5, aimZ: 0, fireHeld: false, firePressed: false, novaPressed: false, dashPressed: true });
    assert.equal(zrR3.invulnKind, 'dash', 'Phase Dash must register invulnKind=dash (never fake crimson hurt flash)');
    assert.equal(zrR3.hurtInvulnTimer, 0, 'Phase Dash must not raise hurtInvulnTimer');
    assert.ok(zrR3.dashIframeTimer > 0.2, 'Phase Dash must arm dashIframeTimer');
    const zrAud = new ZrAudR3();
    for (const fn of ['setBgmState', 'playBossRoar', 'playOverdriveIgnite', 'playPhaseDodge']) {
      assert.equal(typeof zrAud[fn], 'function', `ZombieRescueAudio.${fn} must exist`);
    }
    zrAud.setBgmState('overdrive');
    zrAud.dispose();

    const { ArenaFpsModel: AfpsR3, ArenaFpsAudio: AfpsAudR3 } = await loadTsModule(
      'projects/sb-arena-fps/src/game/ArenaFpsModel.ts',
      'test_afps_r3'
    );
    const afR3 = new AfpsR3();
    afR3.startRogueliteStage(0);
    const baseReach = afR3.getParryReach();
    assert.ok(baseReach >= 4.4 && baseReach <= 5.0, `Default getParryReach must match 4.6m (got ${baseReach})`);
    const afAud = new AfpsAudR3();
    for (const fn of ['setBgmState', 'updateSpeedWind', 'playWallKick', 'playSlide', 'playJumpPad', 'playAirKillChime']) {
      assert.equal(typeof afAud[fn], 'function', `ArenaFpsAudio.${fn} must exist`);
    }
    afAud.setBgmState('play');

    const { MosquitoNightModel: MosqR3, MosquitoAudio: MosqAudR3, isPointOnCactus, CACTUS_WORLD_X: C_X3, CACTUS_WORLD_Y: C_Y3 } = await loadTsModule(
      'projects/sb-mosquito-slap/src/game/MosquitoModel.ts',
      'test_mosq_r3'
    );
    assert.equal(isPointOnCactus(C_X3, C_Y3), true, 'Cactus base hit check must remain true');
    assert.equal(isPointOnCactus(C_X3, C_Y3 - 80), true, 'Cactus upper stem hit check must be honest');
    const mR3 = new MosqR3();
    mR3.lampWarmOn = false;
    mR3.startNight(0, () => 0.5, false);
    assert.equal(mR3.lampWarmOn, true, 'New night must always reset lampWarmOn=true');
    const mAud = new MosqAudR3();
    for (const fn of ['setBgmState', 'playThunder', 'playCoilNova', 'playGutsSave', 'playFeverFanfare']) {
      assert.equal(typeof mAud[fn], 'function', `MosquitoAudio.${fn} must exist`);
    }
    mAud.setBgmState('play');
    mAud.dispose();

    const { RainbowOrbitAudio: OrbAudR3 } = await loadTsModule(
      'projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts',
      'test_orb_aud_r3'
    );
    const { getOrbitArchetypeLabel } = await loadTsModule(
      'projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts',
      'test_orb_lbl_r3'
    );
    assert.ok(getOrbitArchetypeLabel('bridge_gap').length > 0, 'getOrbitArchetypeLabel must return localized archetype title');
    const oAud = new OrbAudR3();
    for (const fn of [
      'setBgmState',
      'setSlowMoFilter',
      'playSnapLock',
      'playNearMiss',
      'playParDip',
      'playParCrown',
      'playFullStarHarpChord',
      'playSoftReject',
      'playCloudBoing',
      'playGatePing',
      'playWinLockShimmer',
      'playUndoPop',
      'playFloraPlink',
      'playAeroWhisper',
    ]) {
      assert.equal(typeof oAud[fn], 'function', `RainbowOrbitAudio.${fn} must exist`);
    }
    oAud.playFloraPlink(2, 0.25);
    oAud.playAeroWhisper(0.8, -0.2);
    oAud.setBgmState('edit');
    oAud.setSlowMoFilter(true);
    oAud.setSlowMoFilter(false);
    oAud.dispose();

    // H. Rainbow Orbit Masterpiece Round: Unified Undoable Erase/Clear + Redo + Bounce Material Telemetry
    const omHist = new OrbitPolish({ persistProgress: false });
    omHist.loadLevel(3); // Lv 4 allows normal & bounce brushes
    const sA = omHist.startStroke(380, 380, 'normal');
    assert.ok(sA);
    omHist.extendStroke(sA, 500, 380);
    const sB = omHist.startStroke(520, 400, 'bounce');
    assert.ok(sB);
    omHist.extendStroke(sB, 640, 400);
    assert.equal(omHist.strokes.length, 2);
    // Erase stroke A -> undo must restore BOTH strokes cleanly!
    assert.equal(omHist.eraseNear(440, 380, 28), true);
    assert.equal(omHist.strokes.length, 1);
    assert.equal(omHist.undoStroke(), true);
    assert.equal(omHist.strokes.length, 2, 'Undoing an erase must restore the erased stroke');
    assert.equal(omHist.redoStroke(), true);
    assert.equal(omHist.strokes.length, 1, 'Redoing an erase must re-remove the stroke');
    // Undoable clearStrokes(true)
    omHist.clearStrokes(true);
    assert.equal(omHist.strokes.length, 0);
    assert.equal(omHist.undoStroke(), true);
    assert.equal(omHist.strokes.length, 1, 'Undoing clearStrokes(true) must restore cleared strokes');
    // Bounce material telemetry: Pink Cloud ('cloud') & Locked Gate ('gate')
    const omMat = new OrbitPolish({ persistProgress: false });
    omMat.loadLevel(5); // Level 6 has bouncy pink cloud
    const cloud = omMat.spec.platforms.find((p) => p.bouncy);
    assert.ok(cloud);
    omMat.simulating = true;
    omMat.ball.x = cloud.x;
    omMat.ball.y = cloud.y - cloud.h * 0.5 - 18;
    omMat.ball.vx = 0;
    omMat.ball.vy = 260;
    let sawCloudKind = false;
    for (let f = 0; f < 10; f++) {
      const ev = omMat.stepPhysics(1 / 60);
      if (ev.bouncedKind === 'cloud') sawCloudKind = true;
    }
    assert.equal(sawCloudKind, true, 'Bouncing off Pink Cloud must report bouncedKind=cloud');
    omMat.loadLevel(6); // Level 7 has locked prismatic gate
    const g7 = omMat.spec.gates?.[0];
    assert.ok(g7);
    omMat.simulating = true;
    omMat.ball.x = g7.gateA.x - 24;
    omMat.ball.y = (g7.gateA.y + g7.gateB.y) * 0.5;
    omMat.ball.vx = 280;
    omMat.ball.vy = 0;
    let sawGateKind = false;
    for (let f = 0; f < 10; f++) {
      const ev = omMat.stepPhysics(1 / 60);
      if (ev.bouncedKind === 'gate') sawGateKind = true;
    }
    assert.equal(sawGateKind, true, 'Deflecting off locked Prismatic Gate must report bouncedKind=gate');

    // I. Star-Cloud Wizard Sprite Soft-Body, Billowing Cape & Wizard Hat Physics Rig (BuddyRig.ts) Unit Verification
    const { BuddyRig, BUDDY_RIM_COUNT, BUDDY_SCARF_NODES, BUDDY_HAT_NODES } = await loadTsModule(
      'projects/sb-rainbow-orbit/src/game/BuddyRig.ts',
      'test_buddy_rig'
    );
    const rig = new BuddyRig();
    rig.reset(260, 260);
    assert.equal(rig.rimCount, BUDDY_RIM_COUNT);
    assert.equal(BUDDY_SCARF_NODES, 11, 'Proposal A streamlined silk rainbow cape must use 11 Verlet spine nodes');
    assert.equal(rig.scarfInitialized, true);
    assert.equal(rig.hatInitialized, true);

    const makeInput = (overrides = {}) => ({
      x: 260,
      y: 260,
      vx: 0,
      vy: 0,
      rot: 0,
      simulating: false,
      launchWindup: false,
      launchWindupRatio: 0,
      rolling: false,
      rollingSpeed: 0,
      contactNx: 0,
      contactNy: -1,
      inWind: false,
      windFx: 0,
      windFy: 0,
      inGravityWell: undefined,
      gravityIntensity: 0,
      boostTint: 0,
      bounceTint: 0,
      crystalPanic: 0,
      previewExcited: false,
      stalled: false,
      levelWon: false,
      levelFailed: false,
      fullStars: false,
      lookTargetX: 600,
      lookTargetY: 300,
      cursorNear: false,
      time: 0,
      ...overrides,
    });

    // 1. Soft-body impact must deform bottom contact rim inward (normal=(0,-1) => bottom node i=4 flattens) & converge cleanly back to rest!
    rig.applyImpact(0, -1, 1.2, 0.18);
    assert.ok(rig.rimDisp[4] < -1.0, `Bottom contact node must compress inward on downward impact (got ${rig.rimDisp[4]})`);
    assert.ok(rig.rimDisp[0] > 0.2 && rig.rimDisp[8] > 0.2, 'Volume-preserving impact must bulge side rim nodes outward');
    for (let f = 0; f < 120; f++) {
      rig.step(1 / 60, makeInput({ time: f / 60 }));
    }
    let maxResid = 0;
    for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
      assert.ok(Number.isFinite(rig.localContourX[i]) && Number.isFinite(rig.localContourY[i]), 'Contour coordinates must never NaN');
      maxResid = Math.max(maxResid, Math.abs(rig.rimDisp[i]));
    }
    assert.ok(maxResid < 0.8, `Soft-body jelly rim must damp smoothly back to rest within 2s (got maxResid=${maxResid})`);

    // 2. Verlet 5-node cloth scarf must stay bounded under extreme high-speed wind + teleport safely on onPortalWarp!
    let px = 260;
    let py = 260;
    for (let f = 0; f < 60; f++) {
      px += 840 / 60;
      py -= 240 / 60;
      rig.step(
        1 / 60,
        makeInput({
          x: px,
          y: py,
          vx: 840,
          vy: -240,
          simulating: true,
          inWind: true,
          windFx: 480,
          windFy: -360,
          boostTint: 0.9,
          time: 2 + f / 60,
        })
      );
    }
    assert.ok(Math.abs(rig.sproutAngle) <= 1.06, `Bell charm angle must remain bounded (got ${rig.sproutAngle})`);
    assert.ok(rig.capeBillow > 0.72, `Rainbow cape must billow strongly during high-speed wind flight (got ${rig.capeBillow})`);
    for (let i = 0; i < BUDDY_SCARF_NODES - 1; i++) {
      const seg = Math.hypot(rig.scarfX[i + 1] - rig.scarfX[i], rig.scarfY[i + 1] - rig.scarfY[i]);
      assert.ok(Number.isFinite(seg) && seg <= 14.5, `Verlet cape segment ${i} must never explode (got ${seg})`);
    }
    for (let i = 0; i < BUDDY_HAT_NODES - 1; i++) {
      const hseg = Math.hypot(rig.hatX[i + 1] - rig.hatX[i], rig.hatY[i + 1] - rig.hatY[i]);
      assert.ok(Number.isFinite(hseg) && hseg <= 14.5, `Flexible wizard hat segment ${i} must stay bounded (got ${hseg})`);
    }
    // Teleport 700px via Wormhole Portal -> cape & wizard hat must snap cleanly behind exit with zero stretching!
    rig.onPortalWarp(980, 180, 460, -120);
    rig.step(1 / 60, makeInput({ x: 980, y: 180, vx: 460, vy: -120, simulating: true, time: 3.1 }));
    for (let i = 0; i < BUDDY_SCARF_NODES - 1; i++) {
      const seg = Math.hypot(rig.scarfX[i + 1] - rig.scarfX[i], rig.scarfY[i + 1] - rig.scarfY[i]);
      assert.ok(seg <= 13.5, `Post-warp Verlet cape segment ${i} must stay tight without stretching across map (got ${seg})`);
    }
    for (let i = 0; i < BUDDY_HAT_NODES - 1; i++) {
      const hseg = Math.hypot(rig.hatX[i + 1] - rig.hatX[i], rig.hatY[i + 1] - rig.hatY[i]);
      assert.ok(hseg <= 13.5, `Post-warp wizard hat segment ${i} must snap cleanly without stretching (got ${hseg})`);
    }

    // 3. Verify key Emotion State Machine transitions!
    const expectEm = (overrides, expected) => {
      rig.step(1 / 60, makeInput(overrides));
      assert.equal(rig.emotion, expected, `Expected BuddyRig emotion=${expected}, got ${rig.emotion}`);
    };
    rig.reset(260, 260);
    expectEm({}, 'idle');
    expectEm({ cursorNear: true }, 'curious');
    expectEm({ previewExcited: true }, 'excited_preview');
    expectEm({ launchWindup: true, launchWindupRatio: 0.6 }, 'crouch');
    expectEm({ simulating: true, rolling: true, rollingSpeed: 220, vx: 220 }, 'roll');
    expectEm({ simulating: true, vx: 620, boostTint: 0.8 }, 'boost');
    expectEm({ simulating: true, inGravityWell: 'goal', gravityIntensity: 0.7 }, 'gravity_awe');
    expectEm({ simulating: true, crystalPanic: 0.7 }, 'panic');
    expectEm({ simulating: true, stalled: true }, 'stalled');
    expectEm({ levelWon: true }, 'victory');
    expectEm({ levelFailed: true }, 'dizzy');

    console.log('[test-sandbox-3] PASS 7: Deep Polish Regression Suite (Arena FPS, Midnight Rescue, Mosquito Slap, Rainbow Orbit + BuddyRig)');
  }

  // 8. Commercial Launch Meta Suite for sb-rainbow-orbit (OrbitCosmetics + OrbitLocale + 3-Tier QualityGuard)
  {
    const {
      BUDDY_THEMES,
      ORBIT_ACHIEVEMENTS,
      isBuddyThemeUnlocked,
      computeOrbitStyleGrade,
      OrbitMetaStore,
      OrbitQualityGuard,
    } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitCosmetics.ts', 'test_orbit_cosmetics');
    const { getOrbitStrings } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitLocale.ts', 'test_orbit_locale');

    assert.equal(BUDDY_THEMES.length, 4, 'Expected 4 unlockable Buddy themes');
    assert.equal(ORBIT_ACHIEVEMENTS.length, 12, 'Expected 12 launch achievements');
    assert.equal(isBuddyThemeUnlocked(BUDDY_THEMES[0], 0, 0), true, 'Classic theme must be unlocked at start');
    assert.equal(isBuddyThemeUnlocked(BUDDY_THEMES[1], 11, 0), false, 'Sakura locks below 12 stars');
    assert.equal(isBuddyThemeUnlocked(BUDDY_THEMES[1], 12, 0), true, 'Sakura unlocks at 12 stars');
    assert.equal(isBuddyThemeUnlocked(BUDDY_THEMES[2], 5, 5), true, 'Aurora unlocks at 5 crowns');
    assert.equal(isBuddyThemeUnlocked(BUDDY_THEMES[3], 60, 0), true, 'Celestial unlocks at 60 stars');

    // Style Grade evaluator S+ -> S -> A -> B
    const gSPlus = computeOrbitStyleGrade({ stars: 3, parEarned: true, flightSec: 2.1, grazes: 1, bounces: 2, warps: 1, zeroInk: false });
    assert.equal(gSPlus.grade, 'S+', `Expected S+ for flawless fast graze clear, got ${gSPlus.grade}`);
    const gS = computeOrbitStyleGrade({ stars: 3, parEarned: false, flightSec: 2.8, grazes: 0, bounces: 1, warps: 0, zeroInk: false });
    assert.equal(gS.grade, 'S', `Expected S for fast 3-star clear, got ${gS.grade}`);
    const gA = computeOrbitStyleGrade({ stars: 2, parEarned: true, flightSec: 4.0, grazes: 0, bounces: 0, warps: 0, zeroInk: false });
    assert.equal(gA.grade, 'A', `Expected A for 2-star PAR clear, got ${gA.grade}`);
    const gB = computeOrbitStyleGrade({ stars: 1, parEarned: false, flightSec: 7.5, grazes: 0, bounces: 0, warps: 0, zeroInk: false });
    assert.equal(gB.grade, 'B', `Expected B for 1-star slow clear, got ${gB.grade}`);

    // Meta store unlock & theme gating (non-persistent headless mode)
    const store = new OrbitMetaStore(false);
    assert.equal(store.setTheme('sakura', 5, 0), false, 'Locked theme must not equip');
    assert.equal(store.setTheme('sakura', 12, 0), true, 'Unlocked theme must equip');
    assert.equal(store.themeId, 'sakura');
    const ach1 = store.unlockAchievement('first_flight');
    assert.ok(ach1 && ach1.id === 'first_flight');
    assert.equal(store.unlockAchievement('first_flight'), null, 'Duplicate achievement unlock must return null');
    store.resetAll();
    assert.equal(store.themeId, 'classic');
    assert.equal(store.unlockedAchievements.size, 0);

    // 3-Tier Sliding-Window Auto-Quality Guard
    const qg = new OrbitQualityGuard();
    assert.equal(qg.getEffective('auto'), 'high');
    // Simulate 2 consecutive 2s windows at ~30fps (dt=0.033s) -> downgrades high -> medium
    for (let f = 0; f < 130; f++) qg.tick(0.033, 'auto');
    assert.equal(qg.autoTier, 'medium', `Expected downgrade high->medium at 30fps, got ${qg.autoTier}`);
    assert.equal(qg.getParticleBudgetScale('auto'), 0.65);
    assert.equal(qg.getEffective('low'), 'low', 'Manual low override must apply immediately');
    assert.equal(qg.getParticleBudgetScale('low'), 0.35);

    // ZH / EN Locale 100% key parity check
    const zh = getOrbitStrings('zh');
    const en = getOrbitStrings('en');
    const zhKeys = Object.keys(zh).sort();
    const enKeys = Object.keys(en).sort();
    assert.deepEqual(zhKeys, enKeys, 'ZH and EN locale dictionaries must share identical keys');
    assert.ok(zh.gameTitle.length > 0 && en.gameTitle.length > 0);
    assert.ok(en.continueEndless(15).includes('15'));
    console.log('[test-sandbox-3] PASS 8: sb-rainbow-orbit Commercial Meta Suite (4 Themes, 12 Achievements, S+ Grade, QualityGuard & ZH/EN Parity)');
  }

  // 9. Toy-Box 100x Pure Gameplay Revolution Suite (Magnet Brush, Bullet-Time Live Draw + Star Refill, 4 Contraptions, Overdrive Shatter, 12/12 Ch6 3-Star Proof & 3 New Endless Archetypes)
  {
    const {
      RainbowOrbitModel: ToyModel,
      RainbowOrbitAudio: ToyAudio,
      ORBIT_LEVELS: TOY_LEVELS,
      ORBIT_FIXED_DT: TOY_DT,
      INK_COST_MULT: TOY_INK_MULT,
      ORBIT_INK_OVERDRIVE_CAP: TOY_OVER_CAP,
    } = await loadTsModule('projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts', 'test_orbit_toybox_m');
    const {
      getCampaignHintStroke: getToyHint,
      generateSolvedOrbitLevel: genToyEndless,
    } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts', 'test_orbit_toybox_g');

    // A. Chapter 6 Sequential Progression check & 12/12 3-Star Non-Freebie 60Hz Proof!
    const freshModel = new ToyModel({ persistProgress: false });
    assert.equal(freshModel.isLevelUnlocked(60), false, 'Chapter 6 Level 61 must unlock sequentially after Chapter 5');
    assert.equal(freshModel.isLevelUnlocked(71), false, 'Chapter 6 Level 72 must unlock sequentially');

    let totalBumpers = 0;
    let totalRings = 0;
    let totalFlips = 0;
    let totalCannons = 0;
    let totalShatters = 0;
    let totalMagnetTicks = 0;
    for (let idx = 60; idx < 72; idx++) {
      const mEmpty = new ToyModel({ persistProgress: false });
      mEmpty.loadLevel(idx);
      mEmpty.launch();
      let eWon = false;
      for (let s = 0; s < 360; s++) {
        const r = mEmpty.stepPhysics(TOY_DT);
        if (r.won) { eWon = true; break; }
        if (r.crashed) break;
      }
      assert.equal(eWon, false, `Playground Lv ${idx + 1} must NOT auto-win with 0 strokes`);

      const hint = getToyHint(idx);
      assert.ok(hint && hint.points.length >= 2, `Playground Lv ${idx + 1} must provide a valid [H] hint`);
      const m = new ToyModel({ persistProgress: false });
      m.loadLevel(idx);
      m.strokes = [{ ...hint, points: hint.points.map((p) => ({ ...p })) }];
      m.launch();
      let won = false;
      for (let s = 0; s < 420; s++) {
        const r = m.stepPhysics(TOY_DT);
        if (r.bumperHit) totalBumpers++;
        if (r.ringHit) totalRings++;
        if (r.gravityFlipped) totalFlips++;
        if (r.cannonFired) totalCannons++;
        if (r.crystalShattered) totalShatters++;
        if (r.magnetRide) totalMagnetTicks++;
        if (r.won) { won = true; break; }
        if (r.crashed) break;
      }
      assert.equal(won, true, `Playground Lv ${idx + 1} must win cleanly with its [H] hint stroke`);
      assert.equal(m.getCollectedStarCount(), 3, `Playground Lv ${idx + 1} hint must collect 3/3 stars`);
    }
    assert.ok(totalBumpers >= 4, `Ch6 must exercise Pinball Bumpers (got ${totalBumpers})`);
    assert.ok(totalRings >= 6, `Ch6 must exercise Boost Rings (got ${totalRings})`);
    assert.ok(totalFlips >= 4, `Ch6 must exercise Gravity Flip Prisms (got ${totalFlips})`);
    assert.ok(totalCannons >= 5, `Ch6 must exercise Star Cannons (got ${totalCannons})`);
    assert.ok(totalShatters >= 4, `Ch6 must exercise Fragile Crystal Overdrive Shatter (got ${totalShatters})`);
    assert.ok(totalMagnetTicks >= 200, `Ch6 must exercise 4th Amber Magnet Coaster brush (got ${totalMagnetTicks})`);

    // B. Live Mid-Flight Bullet-Time Drawing + Star-Refill Ink + Mid-Flight Preview + Clutch Save!
    const liveM = new ToyModel({ persistProgress: false });
    liveM.loadLevel(3); // Lv 4 allows bounce mid-flight rescue stroke
    liveM.launch();
    for (let s = 0; s < 105; s++) liveM.stepPhysics(TOY_DT);
    assert.equal(liveM.startStroke(380, 380, 'bounce', false), null, 'Normal startStroke must reject while simulating');
    const liveSt = liveM.startStroke(liveM.ball.x - 30, liveM.ball.y + 52, 'bounce', true);
    assert.ok(liveSt && liveSt.isLive === true, 'Live Bullet-Time startStroke(..., true) must succeed mid-flight');
    liveM.extendStroke(liveSt, liveM.ball.x + 110, liveM.ball.y + 56);
    const livePrev = liveM.computeMidFlightPreviewData(90, liveSt);
    assert.ok(livePrev.points.length >= 10, 'computeMidFlightPreviewData must predict live mid-air bounce arc');
    let sawClutch = false;
    for (let s = 0; s < 80; s++) {
      const ev = liveM.stepPhysics(TOY_DT);
      if (ev.clutchSave) sawClutch = true;
    }
    assert.equal(sawClutch, true, 'Landing on a freshly drawn mid-flight live stroke must trigger clutchSave!');

    // C. Star-Refill Ink (+14% per collected star mid-flight) + Manual Tap-to-Fire Star Cannon!
    const refillM = new ToyModel({ persistProgress: false });
    refillM.loadLevel(0);
    refillM.launch();
    let sawRefill = false;
    for (let s = 0; s < 240; s++) {
      const ev = refillM.stepPhysics(TOY_DT);
      if (ev.starInkRefilled) sawRefill = true;
      if (ev.won) break;
    }
    assert.equal(sawRefill && refillM.bonusInkEarned > 0, true, 'Collecting stars mid-flight must refill bonus ink');

    const tapCan = new ToyModel({ persistProgress: false });
    tapCan.loadLevel(63); // Lv 64 Star Cannon
    const h64 = getToyHint(63);
    tapCan.strokes = [{ ...h64, points: h64.points.map((p) => ({ ...p })) }];
    tapCan.launch();
    let loadedCannon = false;
    for (let s = 0; s < 180; s++) {
      const ev = tapCan.stepPhysics(TOY_DT);
      if (ev.cannonLoaded) { loadedCannon = true; break; }
    }
    assert.equal(loadedCannon && tapCan.activeCannonIdx === 0, true, 'Buddy must load snugly into Star Cannon');
    const fired = tapCan.fireActiveCannon();
    assert.ok(fired && tapCan.activeCannonIdx === -1 && Math.hypot(tapCan.ball.vx, tapCan.ball.vy) > 650, 'Manual fireActiveCannon() must blast Buddy immediately');

    // D. 3 Brand-New Endless Toy-Box Archetypes + 6 New Audio Synths
    for (const arch of ['pinball_cascade', 'antigrav_inversion', 'comet_shatter_run']) {
      const genRes = genToyEndless(54321, 9, arch);
      assert.equal(genRes.archetype, arch, `Endless must cleanly generate & solve ${arch}`);
    }
    const toyAud = new ToyAudio();
    for (const fn of ['playPinballBumper', 'playBoostRing', 'playGravityFlip', 'playCannonBlast', 'playCrystalShatter', 'playTimeWarp']) {
      assert.equal(typeof toyAud[fn], 'function', `RainbowOrbitAudio.${fn} must exist`);
    }
    console.log('[test-sandbox-3] PASS 9: sb-rainbow-orbit Toy-Box 100x Gameplay Suite (12/12 Ch6 3-Star Proofs, Magnet Coaster, Bullet-Time Rescue, Star Refill, 4 Contraptions & 3 Endless Archetypes)');

    // PASS 10: 100/100 Mega Carnival Fun Overhaul (Ch7 12/12 3-Star Proofs, Prism Clones, Domino StarBombs, Star-Hop, Guts Shield, Combo Engine & 3 Endless Archetypes!)
    assert.equal(freshModel.isLevelUnlocked(72), false, 'Chapter 7 Level 73 must unlock sequentially after Chapter 6');
    assert.equal(freshModel.isLevelUnlocked(83), false, 'Chapter 7 Level 84 must unlock sequentially');

    let cvSplitters = 0;
    let cvBombs = 0;
    let cvShatters = 0;
    let cvMaxCombo = 0;
    for (let idx = 72; idx < 84; idx++) {
      const mEmpty = new ToyModel({ persistProgress: false });
      mEmpty.enableGutsShield = false;
      mEmpty.loadLevel(idx);
      mEmpty.launch();
      let eWon = false;
      for (let s = 0; s < 360; s++) {
        const r = mEmpty.stepPhysics(TOY_DT);
        if (r.won) { eWon = true; break; }
        if (r.crashed) break;
      }
      assert.equal(eWon, false, `Carnival Lv ${idx + 1} must NOT auto-win with 0 strokes`);

      const hint = getToyHint(idx);
      assert.ok(hint && hint.points.length >= 2, `Carnival Lv ${idx + 1} must provide a valid [H] hint`);
      const m = new ToyModel({ persistProgress: false });
      m.enableGutsShield = false;
      m.loadLevel(idx);
      m.strokes = [{ ...hint, points: hint.points.map((p) => ({ ...p })) }];
      m.launch();
      let won = false;
      for (let s = 0; s < 420; s++) {
        const r = m.stepPhysics(TOY_DT);
        if (r.splitterHit) cvSplitters++;
        if (r.bombDetonated) cvBombs++;
        if (r.crystalShattered) cvShatters++;
        if (r.won) { won = true; break; }
        if (r.crashed) break;
      }
      if (m.maxCombo > cvMaxCombo) cvMaxCombo = m.maxCombo;
      assert.equal(won, true, `Carnival Lv ${idx + 1} must win cleanly with its [H] hint stroke`);
      assert.equal(m.getCollectedStarCount(), 3, `Carnival Lv ${idx + 1} hint must collect 3/3 stars`);
    }
    assert.ok(cvSplitters >= 6, `Ch7 must exercise Rainbow Prism Splitters (got ${cvSplitters})`);
    assert.ok(cvBombs >= 8, `Ch7 must exercise Domino StarBombs (got ${cvBombs})`);
    assert.ok(cvShatters >= 6, `Ch7 must exercise Bomb/Comet Crystal Shatters (got ${cvShatters})`);
    assert.ok(cvMaxCombo >= 5, `Ch7 must build escalating Combo chains >= x5 (got ${cvMaxCombo})`);

    // Active Mid-Flight Star-Hop Skill Verification
    const hopM = new ToyModel({ persistProgress: false });
    hopM.loadLevel(1);
    hopM.launch();
    for (let s = 0; s < 40; s++) hopM.stepPhysics(TOY_DT);
    const vyBefore = hopM.ball.vy;
    assert.equal(hopM.starHopCharges, 1, 'Flight must start with 1 Star-Hop charge');
    const hopRes = hopM.tryTriggerStarHop(hopM.ball.x + 120, hopM.ball.y - 60);
    assert.ok(hopRes && hopM.ball.vy < vyBefore && hopM.starHopCharges === 0, 'Star-Hop must apply upward impulse and consume 1 charge');
    assert.equal(hopM.tryTriggerStarHop(), null, 'Star-Hop must not fire when 0 charges remain');

    // Clone Relay Safety Proof: main Buddy out-of-bounds promotes living Prism Clone!
    const relayM = new ToyModel({ persistProgress: false });
    relayM.loadLevel(72); // Lv 73 Twin Splitter
    relayM.launch();
    relayM.clones[0].active = true;
    relayM.clones[0].x = 640;
    relayM.clones[0].y = 320;
    relayM.clones[0].vx = 360;
    relayM.clones[0].vy = -40;
    relayM.ball.x = -95;
    const relayEv = relayM.stepPhysics(TOY_DT);
    assert.equal(relayEv.crashed, false, 'Must NOT crash while a living Prism Clone can relay');
    assert.ok(relayEv.cloneRelay && Math.abs(relayM.ball.x - 640) < 40 && relayM.getActiveCloneCount() === 0, 'Living clone must seamlessly become main Buddy on Clone Relay');

    // Earned 1-Shot Last-Stand Guts Deflection Proof (strictly 1x per flight, requires earned combo/overdrive!)
    const gutsM = new ToyModel({ persistProgress: false });
    gutsM.loadLevel(1); // Lv 2 has normal crystal at (630, 540, r=34)
    gutsM.launch();
    gutsM.comboCount = 4;
    gutsM.ball.x = 602;
    gutsM.ball.y = 540;
    gutsM.ball.vx = 260;
    gutsM.ball.vy = 0;
    const gEv1 = gutsM.stepPhysics(TOY_DT);
    assert.ok(gEv1.gutsSaved && !gEv1.crashed && gutsM.gutsShieldUsed === true, 'Earned Guts Shield must deflect 1st glancing crystal hit');
    // 2nd lethal crystal hit MUST crash (never invincible!)
    gutsM.ball.x = 620;
    gutsM.ball.y = 540;
    gutsM.ball.vx = 220;
    const gEv2 = gutsM.stepPhysics(TOY_DT);
    assert.equal(gEv2.crashed, true, '2nd lethal crystal hit after Guts Shield must crash normally');

    // 3 Brand-New Carnival Endless Archetypes + 6 New Studio Audio Synths
    for (const arch of ['prism_twin_split', 'domino_starbomb_vault', 'mega_carnival_combo']) {
      const genRes = genToyEndless(67890, 12, arch);
      assert.equal(genRes.archetype, arch, `Endless must cleanly generate & solve ${arch}`);
    }
    for (const fn of ['playDrawNote', 'playComboTick', 'playPrismSplit', 'playStarBombBlast', 'playStarHop', 'playGutsDeflect']) {
      assert.equal(typeof toyAud[fn], 'function', `RainbowOrbitAudio.${fn} must exist`);
    }
    // Anti-Cheese Boost/Magnet Balance Proof: Boost (1.6x) & Magnet (1.75x) cost strictly more than Normal (1.0x),
    // and pure player-drawn Boost rails cap self-charged Overdrive at ORBIT_INK_OVERDRIVE_CAP (0.55 < 0.92 Supernova!)
    assert.ok(TOY_INK_MULT.boost >= 1.55 && TOY_INK_MULT.magnet >= 1.7 && TOY_INK_MULT.normal === 1.0, 'Brush ink cost ladder must prevent cheap Boost highway cheese');
    const cheeseM = new ToyModel({ persistProgress: false });
    cheeseM.enableGutsShield = false;
    cheeseM.loadLevel(2); // Lv 3 allows Mint Boost ink
    const chSt = cheeseM.startStroke(280, 410, 'boost');
    for (let x = 320; x <= 760; x += 40) cheeseM.extendStroke(chSt, x, 415);
    cheeseM.launch();
    let cheesePeak = 0;
    for (let s = 0; s < 140; s++) {
      cheeseM.stepPhysics(TOY_DT);
      if (cheeseM.ball.overdrive > cheesePeak) cheesePeak = cheeseM.ball.overdrive;
    }
    assert.ok(cheesePeak <= TOY_OVER_CAP + 0.001, `Pure Boost ink must cap self-Overdrive at ${TOY_OVER_CAP} (got ${cheesePeak.toFixed(3)})`);

    // Touch-Sensitivity & R19 Short-Pad Stabilizer Regression Proof
    const touchM = new ToyModel({ persistProgress: false });
    touchM.loadLevel(3); // Lv 4 allows Pink Bounce pads
    const shortSt = touchM.startStroke(500, 520, 'bounce');
    assert.ok(shortSt, 'startStroke must create bounce stroke cleanly');
    assert.equal(touchM.extendStroke(shortSt, 505, 520), true, '5px short touch flick must extend stroke immediately');
    assert.equal(shortSt.points.length >= 2, true, '5px short touch flick must commit >= 2 points');
    touchM.smoothStroke(shortSt);
    assert.equal(shortSt.points.length >= 2, true, 'smoothStroke must preserve short trampoline pad cleanly');
    const padSt = touchM.startStroke(460, 540, 'bounce');
    touchM.extendStroke(padSt, 472, 542);
    touchM.extendStroke(padSt, 486, 541);
    touchM.extendStroke(padSt, 498, 540);
    const lenBefore = padSt.length;
    touchM.smoothStroke(padSt);
    assert.ok(padSt.length >= lenBefore * 0.92, 'R19 short-pad stabilizer must preserve >= 92% of short bounce pad width');

    console.log(`[test-sandbox-3] PASS 10: sb-rainbow-orbit 100/100 Mega Carnival Suite (12/12 Ch7 3-Star Proofs, ${cvSplitters} Splits, ${cvBombs} Domino Bombs, Max Combo x${cvMaxCombo}, Star-Hop, Clone Relay, Earned Guts Shield, Boost Anti-Cheese, Short-Flick Touch & 3 Endless Archetypes)`);
  }
}

// PASS 11: 100+ Fun Multi-Game Upgrade Proofs (Midnight Rescue Street Chaos, Arena Grapple Air-Juggle, First Blood Charged Weapons & Gear Shop)
{
  const rng11 = () => 0.42;
  // 11A. sb-zombie-rescue: Car Alarm Decoy, Burning Fuel Slick & Dash Phase-Cut Execution
  const { ZombieRescueModel, ZR_FIXED_DT } = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts', 'test_zr_100fun');
  const zr = new ZombieRescueModel();
  zr.startRun(rng11, { districtIndex: 2, weaponId: 'akimbo_9mm', campaignMode: true });
  const car = zr.streetProps.find((p) => p.kind === 'car');
  assert.ok(car, 'Suburban street must have parked vehicles');
  zr.px = car.x - 3.6;
  zr.pz = car.z;
  zr.fireCooldown = 0;
  let alarmSeen = false;
  for (let i = 0; i < 14; i++) {
    const ev = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: car.x, aimZ: car.z, fireHeld: true, novaPressed: false, dashPressed: false }, rng11);
    if (ev.carAlarmTriggered) { alarmSeen = true; break; }
  }
  assert.equal(alarmSeen, true, 'Shooting a parked vehicle must trigger Car Alarm Decoy Lure');
  assert.ok(zr.carAlarms.length >= 1, 'Active car alarm must register in carAlarms');

  // Fuel Barrel Blast spawns Burning Plasma Fuel Slick
  const barrel = zr.barrels[0];
  assert.ok(barrel && barrel.alive);
  zr.px = barrel.x - 2.6;
  zr.pz = barrel.z;
  zr.fireCooldown = 0;
  zr.hitstopTimer = 0;
  for (let i = 0; i < 14; i++) {
    zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: barrel.x, aimZ: barrel.z, fireHeld: true, novaPressed: false, dashPressed: false }, rng11);
    if (!barrel.alive) break;
  }
  assert.ok(zr.fireSlicks.length >= 1, 'Fuel barrel detonation must spawn a Burning Plasma Fuel Slick');

  // Dash-Through Phase-Cut breaks Riot Shield & triggers dashExecutionHits
  const shZ = zr.zombies.find((z) => z.alive);
  assert.ok(shZ);
  shZ.kind = 'shield';
  shZ.shieldBroken = false;
  shZ.hp = 120;
  shZ.x = zr.px + 1.4;
  shZ.z = zr.pz;
  zr.dashCooldown = 0;
  zr.hitstopTimer = 0;
  let cutSeen = false;
  for (let i = 0; i < 8; i++) {
    const dev = zr.step(ZR_FIXED_DT, { moveX: 1, moveZ: 0, aimX: shZ.x, aimZ: shZ.z, fireHeld: false, novaPressed: false, dashPressed: i === 0 }, rng11);
    if (dev.dashExecutionHits.length > 0) { cutSeen = true; break; }
  }
  assert.equal(cutSeen, true, 'Dashing through a zombie must trigger Phase-Cut execution hit');
  assert.equal(shZ.shieldBroken, true, 'Phase-Cut dash must shatter enemy Riot Shield');

  // 11B. sb-arena-fps: Air-Juggle Crit Bonus & Air ADS Energy Refill
  const { ArenaFpsModel, AFPS_FIXED_DT } = await loadTsModule('projects/sb-arena-fps/src/game/ArenaFpsModel.ts', 'test_afps_100fun');
  const fps = new ArenaFpsModel();
  fps.startMatch(rng11);
  fps.weapon = 'rifle';
  const targetBot = fps.bots.find((b) => b.alive && b.team === 'red');
  assert.ok(targetBot);
  fps.px = 0;
  fps.py = 3.0;
  fps.pz = -4;
  targetBot.x = 0;
  targetBot.z = -10;
  targetBot.y = 3.2;
  targetBot.grounded = false;
  targetBot.hp = 15;
  fps.airSlowEnergy = 0.5;
  fps.fireCooldown = 0;
  const fEv = fps.step(AFPS_FIXED_DT, {
    forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false,
    fireHeld: true, reloadPressed: false, weaponSwitch: 'rifle',
    aimYaw: Math.PI, aimPitch: -0.05,
  }, rng11);
  assert.equal(targetBot.alive, false, 'Airborne target bot must be eliminated by Air-Juggle shot');
  assert.ok(fps.airSlowEnergy > 1.0, `Air-Juggle kill must refill Air ADS Bullet-Time energy, got ${fps.airSlowEnergy}`);
  assert.ok(typeof fEv.styleTag === 'string' && fEv.styleTag.includes('AIR-JUGGLE'), `Air-Juggle kill must emit AIR-JUGGLE style tag, got ${fEv.styleTag}`);

  // 11C. sb-mosquito-slap: Charged Thunder-Clap, Coin Gear Shop & Offscreen Buzz Radar
  const { MosquitoNightModel } = await loadTsModule('projects/sb-mosquito-slap/src/game/MosquitoModel.ts', 'test_mosq_100fun');
  const mm = new MosquitoNightModel();
  mm.startNight(0, rng11, true);
  mm.weapon = 'hands';
  const m0 = mm.mosquitoes[0];
  m0.x = 500; m0.y = 400; m0.hp = 2; m0.maxHp = 2; m0.kind = 'armored';
  const m1 = mm.mosquitoes[1];
  m1.x = 640; m1.y = 400; m1.state = 'perch';
  const cRes = mm.performSlap(500, 400, 0.95);
  assert.equal(m0.alive, false, 'Charged Thunder-Clap (+1 armor-pierce dmg) must eliminate 2-HP armored mosquito');
  assert.equal(m1.state, 'stunned', 'Charged Thunder-Clap shockwave must stun nearby perched mosquito');
  assert.ok(mm.coins >= 12, 'Charged kill must award persistent Bounty Coins');
  mm.coins = 100;
  assert.equal(mm.buyGearUpgrade('radius').ok, true, 'Coin Gear Upgrade shop purchase must succeed');
  assert.equal(mm.gearLevels.radius, 1);
  mm.mosquitoes[2].alive = true;
  mm.mosquitoes[2].x = 1800;
  const radar = mm.getOffscreenBuzzSummary(600, 500);
  assert.ok(radar.rightCount >= 1, 'Offscreen Buzz Radar must detect mosquitoes in dining room');

  console.log('[test-sandbox-3] PASS 11: 100+ Fun Campaign Proofs (Car Alarm + Fuel Slick + Dash Phase-Cut, FPS Air-Juggle, Charged Thunder-Clap + Gear Shop + Buzz Radar)');
}

// PASS 12: 100x Fun Polish Breakthroughs (Framework Feel/BGM, ZR 8/8 Evos & Thermal Shatter, FPS Core Nuke & Home Run, Mosquito Pinata/Props/Fever, Orbit Clean PAR & Grade Mastery)
{
  const rng12 = () => 0.42;

  // 12A. Framework: DynamicBgmEngine combo escalation + InputBuffer / CoyoteTimer / AdaptiveQualityGuard
  const { resolveBgmIntensity } = await loadTsModule('packages/framework/mvp/DynamicBgmEngine.ts', 'test_fw_100x_bgm');
  assert.equal(resolveBgmIntensity({ playing: true, bossAlive: false, bossPhase: 1, frenzyTrigger: false, inCombat: false, combo: 5 }), 'combat');
  assert.equal(resolveBgmIntensity({ playing: true, bossAlive: false, bossPhase: 1, frenzyTrigger: false, inCombat: true, combo: 15 }), 'boss_p2');
  const { HITSTOP_TIERS, InputBuffer, CoyoteTimer, AdaptiveQualityGuard } = await loadTsModule('packages/framework/core/TimeManager.ts', 'test_fw_100x_tm');
  assert.ok(HITSTOP_TIERS.LIGHT < HITSTOP_TIERS.HEAVY && HITSTOP_TIERS.HEAVY < HITSTOP_TIERS.FINISHER);
  const ib = new InputBuffer();
  ib.push('parry', 0.14);
  ib.tick(0.05);
  assert.equal(ib.consume('parry'), true);
  assert.equal(ib.consume('parry'), false);
  const ct = new CoyoteTimer();
  ct.tick(0.016, true);
  ct.tick(0.05, false);
  assert.equal(ct.consume(), true);
  const qg = new AdaptiveQualityGuard();
  assert.equal(qg.tier, 'high');

  // 12B. sb-zombie-rescue: All 8/8 Super-Weapon Evolutions mathematically reachable + Scaled Nova
  const { ZR_EVOLUTIONS, ZR_BOONS } = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts', 'test_zr_100x_cfg');
  for (const evo of ZR_EVOLUTIONS) {
    const req = ZR_BOONS.find((b) => b.id === evo.boon);
    assert.ok(req, `Evolution ${evo.id} required boon ${evo.boon} must exist`);
    assert.ok(evo.minStacks <= req.maxStacks, `Evolution ${evo.id} minStacks (${evo.minStacks}) must be <= boon maxStacks (${req.maxStacks})`);
  }

  // 12C. sb-arena-fps: Core-Eject Nuke + Yank-Punch Home Run + Anti-Instakill Hurt i-Frames
  const { ArenaFpsModel, AFPS_FIXED_DT } = await loadTsModule('projects/sb-arena-fps/src/game/ArenaFpsModel.ts', 'test_afps_100x');
  const fps12 = new ArenaFpsModel();
  fps12.startMatch(rng12);
  fps12.weapon = 'railgun';
  fps12.px = 0; fps12.py = 1.6; fps12.pz = 0;
  fps12.grenades.push({ id: 999, x: 0, y: 3.15, z: -6, vx: 0, vy: 0, vz: 0, fuse: 1.5, active: true });
  fps12.fireCooldown = 0;
  const nukeEv = fps12.step(AFPS_FIXED_DT, {
    forward: 0, right: 0, jumpPressed: false, grappleHeld: false, grapplePressed: false,
    fireHeld: true, reloadPressed: false, weaponSwitch: 'railgun', aimYaw: Math.PI, aimPitch: 0,
  }, rng12);
  assert.ok(nukeEv.grenadeExploded && nukeEv.hitstopSec >= 0.11, 'Shooting own airborne grenade with Railgun must detonate a Core-Eject Nuke');
  assert.ok(typeof nukeEv.styleTag === 'string' && nukeEv.styleTag.includes('CORE NUKE'), `Core-Eject Nuke must emit CORE NUKE style tag, got ${nukeEv.styleTag}`);

  // 12D. sb-mosquito-slap: chargedPower return, getEffectiveSlapRadius, Bloated pop & Vase shatter
  const { MosquitoNightModel } = await loadTsModule('projects/sb-mosquito-slap/src/game/MosquitoModel.ts', 'test_mosq_100x');
  const m12 = new MosquitoNightModel();
  m12.startNight(0, rng12, true);
  m12.bitePercent = 40;
  m12.weapon = 'hands';
  const rBase = m12.getEffectiveSlapRadius('hands', 0);
  const rCharged = m12.getEffectiveSlapRadius('hands', 0.95);
  assert.ok(rCharged > rBase * 1.3, 'getEffectiveSlapRadius must reflect charged radius boost');
  const bBug = m12.mosquitoes[0];
  bBug.x = 500; bBug.y = 400; bBug.bloated = true; bBug.hp = 1; bBug.alive = true;
  const popRes = m12.performSlap(500, 400, 0.95);
  assert.equal(popRes.chargedPower, true, 'performSlap must return chargedPower: true when charged past threshold');
  assert.equal(popRes.bloatedPopped, true, 'Slapping a bloated mosquito must report bloatedPopped');
  assert.ok(m12.bitePercent <= 30, 'Popping a bloated mosquito must heal -10% bite');
  const vase = m12.props.find((p) => p.id === 'porcelain_vase');
  assert.ok(vase);
  const nBefore = m12.noisePercent;
  const vRes = m12.performSlap(vase.x, vase.y, 0);
  assert.equal(vRes.propShattered, true, 'Slapping Dining Porcelain Vase must shatter it');
  assert.ok(m12.noisePercent >= nBefore + 14, 'Shattering porcelain vase must add >=14% slapstick noise');

  // 12E. sb-rainbow-orbit: Live-Rescue Clean PAR + Carnival S Promotion + Grade Persistence
  const { RainbowOrbitModel } = await loadTsModule('projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts', 'test_orbit_100x');
  const { computeOrbitStyleGrade } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitCosmetics.ts', 'test_orbit_100x_cos');
  const orb = new RainbowOrbitModel();
  orb.loadLevel(0);
  orb.launch();
  const rSt = orb.startStroke(300, 400, 'normal', true);
  assert.ok(rSt);
  orb.extendStroke(rSt, 420, 420);
  assert.equal(orb.strokes[0].isLiveRescue, true, 'Stroke drawn mid-flight must be tagged isLiveRescue');
  orb.clearLiveRescueStrokes();
  assert.equal(orb.strokes.length, 0, 'clearLiveRescueStrokes must clean rescue scribbles so PAR ink stays fair');
  assert.equal(computeOrbitStyleGrade({ stars: 2, parEarned: false, zeroInk: false, grazes: 0, warps: 0, bounces: 0, flightSec: 5.0, maxCombo: 6, usedHint: false }).grade, 'S', 'High-combo no-hint Carnival 2-star run should promote to S');
  assert.equal(computeOrbitStyleGrade({ stars: 2, parEarned: false, zeroInk: false, grazes: 0, warps: 0, bounces: 0, flightSec: 5.0, maxCombo: 6, usedHint: true }).grade, 'B', 'Hinted 2-star run with 56pts must NOT receive Carnival S promotion');

  console.log('[test-sandbox-3] PASS 12: 100x Fun Breakthroughs (Framework Feel/BGM, ZR 8/8 Evos, FPS Core-Eject Nuke, Mosquito Bloated/Props/ChargedPower, Orbit Clean PAR & Carnival Grade)');
}

// 13. PASS 13: sb-rainbow-orbit 5-Stage Pure Offline Single-Player Upgrades Verification
{
  const { RainbowOrbitModel, ORBIT_LEVELS, ORBIT_FIXED_DT } = await loadTsModule('projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts', 'test_orbit_p13_m');
  const { getCampaignHintStroke, getCampaignHintStrokes } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts', 'test_orbit_p13_g');
  const { encodeStrokesBlueprint, decodeStrokesBlueprint, encodeWorkshopLevel, decodeWorkshopLevel } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitBlueprintCodec.ts', 'test_orbit_p13_c');
  const { OrbitMetaStore, computeOfflineInkPercentile } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitCosmetics.ts', 'test_orbit_p13_cos');

  // 13A. Upgrade 1: QuickShape Straight/Arc Snap + Precision Partial Segment Eraser
  const qm = new RainbowOrbitModel({ persistProgress: false });
  qm.loadLevel(0);
  const straightSt = qm.startStroke(300, 420, 'normal');
  assert.ok(straightSt);
  for (let i = 1; i <= 10; i++) qm.extendStroke(straightSt, 300 + i * 32, 420 + (i % 2 === 0 ? 3 : -3));
  const snappedLine = qm.trySnapStrokeQuickShape(straightSt, qm.spec.ballStart, 30);
  assert.equal(snappedLine?.kind, 'line', 'Slightly shaky straight stroke must QuickShape-snap to line');

  const arcSt = qm.startStroke(300, 500, 'boost');
  assert.ok(arcSt);
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    qm.extendStroke(arcSt, 300 + t * 124, 500 - Math.sin(t * Math.PI) * 32);
  }
  const snappedArc = qm.trySnapStrokeQuickShape(arcSt, qm.spec.ballStart, 30);
  assert.equal(snappedArc?.kind, 'arc', 'Cleanly bowed freehand stroke must QuickShape-snap to smooth arc');

  // Partial eraser carves out exact center of a long bridge & splits into 2 surviving pieces!
  const em = new RainbowOrbitModel({ persistProgress: false });
  em.loadLevel(0);
  const longSt = em.startStroke(280, 420, 'normal');
  assert.ok(longSt);
  for (let i = 1; i <= 14; i++) em.extendStroke(longSt, 280 + i * 30, 420);
  const costBeforeErase = em.strokes[0].cost;
  const erasedMid = em.eraseSegmentNear(490, 420, 32, true);
  assert.equal(erasedMid, true, 'eraseSegmentNear must carve middle of long stroke');
  assert.equal(em.strokes.length, 2, 'Partial erase in middle must split stroke cleanly into 2 surviving pieces');
  assert.ok(em.strokes[0].cost + em.strokes[1].cost < costBeforeErase - 40, 'Partial erase must refund exact erased ink');

  // 13B. Upgrade 2: All 12/12 Chapter 8 Pure-Mechanics Levels (Seesaws, Rolling Boulders, Twin Buddies)
  for (let idx = 84; idx < 96; idx++) {
    // Non-freebie proof (no ink must never win)
    const freeM = new RainbowOrbitModel({ persistProgress: false });
    freeM.loadLevel(idx);
    freeM.togglePlay();
    for (let f = 0; f < 60 * 16; f++) {
      freeM.stepPhysics(ORBIT_FIXED_DT);
      if (freeM.levelWon || freeM.levelFailed) break;
    }
    assert.equal(freeM.levelWon, false, `Ch8 Lv${idx + 1} must NOT be a zero-ink freebie`);

    // 3/3-star deterministic multi-stroke hint proof (Ch8 Lv85..96 require 2..3 coordinated strokes + No-Draw Zones!)
    const hm = new RainbowOrbitModel({ persistProgress: false });
    hm.loadLevel(idx);
    hm.enableGutsShield = false;
    const hints = getCampaignHintStrokes(idx);
    assert.ok(hints.length >= 2, `Ch8 Lv${idx + 1} must require multi-stroke (>=2) cooperative blueprint (got ${hints.length})`);
    assert.ok((hm.spec.noDrawZones?.length ?? 0) >= 1, `Ch8 Lv${idx + 1} must enforce No-Draw Storm Zone(s)`);
    assert.equal(hm.spec.noMidFlightAssist, true, `Ch8 Lv${idx + 1} must lock mid-flight assists`);
    for (const hStroke of hints) {
      assert.equal(hm.doesPolylineTouchNoDrawZone(hStroke.points, 2), -1, `Ch8 Lv${idx + 1} hint must stay outside No-Draw Zones`);
      const st = hm.startStroke(hStroke.points[0].x, hStroke.points[0].y, hStroke.kind);
      assert.ok(st, `Ch8 Lv${idx + 1} hint stroke must start cleanly`);
      for (let i = 1; i < hStroke.points.length; i++) hm.extendStroke(st, hStroke.points[i].x, hStroke.points[i].y);
    }
    hm.togglePlay();
    for (let f = 0; f < 60 * 18; f++) {
      hm.stepPhysics(ORBIT_FIXED_DT);
      if (hm.levelWon || hm.levelFailed) break;
    }
    assert.equal(hm.levelWon, true, `Ch8 Lv${idx + 1} multi-stroke hint must deterministically WIN at 60Hz`);
    assert.equal(hm.getCollectedStarCount(), 3, `Ch8 Lv${idx + 1} hint must earn 3/3 stars`);
  }

  // 13C. Upgrade 3: 100% Offline Blueprint (RO1-) & Workshop Level (ROL1-) Codecs + Local MetaStore
  const bpCode = encodeStrokesBlueprint([straightSt, arcSt]);
  assert.ok(bpCode.startsWith('RO1-'), 'Stroke blueprint code must start with RO1-');
  const bpDecoded = decodeStrokesBlueprint(bpCode);
  assert.ok(bpDecoded && bpDecoded.length === 2, 'Stroke blueprint must round-trip cleanly');
  assert.equal(bpDecoded[1].kind, 'boost', 'Decoded stroke must preserve ink kind');
  assert.equal(decodeStrokesBlueprint(`${bpCode}X`), null, 'Corrupted RO1 checksum must be rejected safely');

  const ch8Sample = ORBIT_LEVELS[95];
  const lvCode = encodeWorkshopLevel(ch8Sample);
  assert.ok(lvCode.startsWith('ROL1-'), 'Workshop level code must start with ROL1-');
  const lvDecoded = decodeWorkshopLevel(lvCode);
  assert.ok(lvDecoded && lvDecoded.planets.some((p) => p.isGoal), 'Decoded Workshop level must preserve Goal Planet');
  assert.ok(lvDecoded.seesaws && lvDecoded.seesaws.length === 1, 'Decoded Workshop level must preserve seesaws');
  assert.ok(lvDecoded.boulders && lvDecoded.boulders.length === 1, 'Decoded Workshop level must preserve boulders');
  assert.ok(lvDecoded.twin, 'Decoded Workshop level must preserve Twin Buddy');
  assert.equal(decodeWorkshopLevel(`${lvCode}Z`), null, 'Corrupted ROL1 checksum must be rejected safely');

  assert.ok(computeOfflineInkPercentile(20, 0.4) > computeOfflineInkPercentile(70, 0.4), 'Lower ink usage must rank higher offline percentile');
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = undefined;
  const meta = new OrbitMetaStore();
  const vRes = meta.recordOfflineVictory({
    stageKey: 'c_84',
    stars: 3,
    inkUsedPct: 26,
    parInkRatio: 0.42,
    oneStroke: true,
    blueprintCode: bpCode,
    dailyDateKey: '2026-12-08',
  });
  assert.equal(vRes.isNewBestInk, true);
  assert.ok(meta.oneStrokeStages.has('c_84'));
  assert.equal(meta.bestBlueprints['c_84'], bpCode);
  assert.equal(meta.dailyHistory.length, 1);
  meta.saveCustomLevel({ id: 'ws_1', name: 'Test Craft', code: lvCode, verified: true, createdAt: Date.now() });
  assert.equal(meta.customLevels.length, 1);
  assert.equal(meta.customLevels[0].verified, true);
  globalThis.localStorage = prevStorage;

  // 13D. Strict Zero-Cloud / Zero-Network Offline Audit across entire sb-rainbow-orbit/src/
  const orbitSrcDir = path.join(ROOT, 'projects', 'sb-rainbow-orbit', 'src', 'game');
  const forbiddenRe = /\b(wx\.cloud|wx\.request|wx\.setUserCloudStorage|wx\.getOpenDataContext|XMLHttpRequest|WebSocket|fetch\s*\()/;
  for (const fn of fs.readdirSync(orbitSrcDir)) {
    if (!fn.endsWith('.ts')) continue;
    const text = fs.readFileSync(path.join(orbitSrcDir, fn), 'utf8');
    assert.equal(forbiddenRe.test(text), false, `Offline guarantee violated: ${fn} must NOT contain any network/cloud API calls!`);
  }

  console.log('[test-sandbox-3] PASS 13: sb-rainbow-orbit 5 Offline Upgrades (QuickShape/PartialErase, 12/12 Ch8 Pure Mechanics, RO1/ROL1 Codecs, Local Hall of Fame & Zero-Cloud Audit)');
}

// 14. PASS 14: sb-rainbow-orbit Scheme B Boost Balance, Uphill Anti-Escalator, Brush Constraints & Overspeed Skim
{
  const {
    RainbowOrbitModel,
    RainbowOrbitAudio,
    ORBIT_LEVELS,
    ORBIT_FIXED_DT,
    INK_COST_MULT,
    computeBoostSlopeEfficiency,
    findSculptTargetForBrush,
  } = await loadTsModule('projects/sb-rainbow-orbit/src/game/RainbowOrbitModel.ts', 'test_orbit_p14_m');
  const {
    generateSolvedOrbitLevel,
    getCampaignHintStroke,
    getCampaignHintStrokes,
  } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitLevelGenerator.ts', 'test_orbit_p14_g');

  // 14A. Ink economy & Uphill Boost Anti-Escalator curve
  assert.equal(INK_COST_MULT.boost, 4.0, 'Boost ink multiplier must be tightened to 4.0x');
  assert.equal(INK_COST_MULT.magnet, 2.25, 'Magnet ink multiplier must be tightened to 2.25x');
  assert.equal(computeBoostSlopeEfficiency(0), 1.0, 'Flat boost must deliver 100% thrust');
  assert.equal(computeBoostSlopeEfficiency(0.45), 1.0, 'Downhill boost must deliver 100% thrust');
  const gentleEff = computeBoostSlopeEfficiency(-0.2588); // 15 deg uphill
  assert.ok(gentleEff > 0.35 && gentleEff < 0.7, `Gentle 15° uphill boost must attenuate smoothly (got ${gentleEff})`);
  assert.equal(computeBoostSlopeEfficiency(-0.58), 0, 'Steep >=34° uphill boost must deliver 0 thrust');

  // Steep 45-degree boost elevator must NOT climb upward to a high Goal Planet
  const steepM = new RainbowOrbitModel({ persistProgress: false });
  steepM.loadCustomSpec({
    id: 999,
    name: 'SteepBoostAntiEscalator',
    hint: '',
    ballStart: { x: 250, y: 500 },
    inkBudget: 2500,
    platforms: [{ x: 250, y: 550, w: 180, h: 40, angle: 0.05, color: '#8A7BFF', sideColor: '#6957E5' }],
    planets: [{ x: 950, y: 120, radius: 55, gravityRadius: 180, strength: 12000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' }],
    crystals: [],
    stars: [],
  });
  const steepSt = steepM.startStroke(330, 548, 'boost');
  assert.ok(steepSt, 'Steep test stroke must start');
  for (let k = 1; k <= 20; k++) steepM.extendStroke(steepSt, 330 + k * 20, 548 - k * 20);
  steepM.launch();
  let steepWon = false;
  let minYReached = 500;
  for (let f = 0; f < 300; f++) {
    const r = steepM.stepPhysics(ORBIT_FIXED_DT);
    if (steepM.ball.y < minYReached) minYReached = steepM.ball.y;
    if (r.won) { steepWon = true; break; }
    if (r.crashed) break;
  }
  assert.equal(steepWon, false, '45° steep uphill Boost must NEVER act as a vertical elevator');
  assert.ok(minYReached >= 460, `45° uphill Boost must not climb vertically (minY=${minYReached})`);

  // 14B. Per-level brush constraints (`allowedInks`) & Pure-Physics Clear mastery
  const lockM = new RainbowOrbitModel({ persistProgress: false });
  lockM.setBrush('boost');
  lockM.loadLevel(1); // Lv 2: allowedInks = ['normal']
  assert.equal(lockM.inkKind, 'normal', 'Loading constrained stage must auto-switch away from disallowed Boost brush');
  assert.equal(lockM.isInkAllowed('normal'), true);
  assert.equal(lockM.isInkAllowed('boost'), false, 'Lv 2 must disallow boost');
  assert.equal(lockM.startStroke(400, 380, 'boost'), null, 'startStroke must reject disallowed brush kind');
  lockM.setBrush('boost');
  assert.equal(lockM.inkKind, 'normal', 'setBrush must ignore disallowed brush');
  const lv2Badge = lockM.getConstraintBadge();
  assert.ok(lv2Badge && lv2Badge.zh === '纯彩虹桥', 'Lv 2 must display 纯彩虹桥 constraint badge');

  lockM.loadLevel(84); // Lv 85: allowedInks = ['normal', 'bounce'], maxStrokes = 2, noDrawZones = 1, noMidFlightAssist = true
  const lv85Hints = getCampaignHintStrokes(84);
  assert.ok(lv85Hints.length === 2, 'Lv 85 must require 2 coordinated pure-physics strokes');
  // Verify No-Draw Zone rejection, maxStrokes enforcement & mid-flight lock
  const z85 = lockM.spec.noDrawZones[0];
  assert.equal(lockM.startStroke(z85.x + z85.w * 0.5, z85.y + z85.h * 0.5, 'normal'), null, 'startStroke inside No-Draw Zone must be rejected');
  assert.equal(lockM.lastDrawBlockReason, 'nodraw');
  for (const hSt of lv85Hints) {
    const s85 = lockM.startStroke(hSt.points[0].x, hSt.points[0].y, hSt.kind);
    assert.ok(s85);
    for (let k = 1; k < hSt.points.length; k++) lockM.extendStroke(s85, hSt.points[k].x, hSt.points[k].y);
  }
  assert.equal(lockM.startStroke(200, 500, 'normal'), null, '3rd stroke on maxStrokes=2 level must be rejected');
  assert.equal(lockM.lastDrawBlockReason, 'stroke_limit');
  lockM.launch();
  assert.equal(lockM.tryTriggerStarHop(500, 300), null, 'Star-Hop must be locked when noMidFlightAssist=true');
  assert.equal(lockM.startStroke(200, 500, 'normal', true), null, 'Mid-flight rescue stroke must be locked when noMidFlightAssist=true');
  for (let f = 0; f < 460; f++) {
    const ev = lockM.stepPhysics(ORBIT_FIXED_DT);
    if (ev.won || ev.crashed) break;
  }
  assert.equal(lockM.levelWon, true, 'Lv 85 2-stroke pure physics hint must win');
  assert.equal(lockM.isPurePhysicsClear(), true, '3/3-star pure normal/bounce clear must award Pure Physics mastery');

  // 14C. Goal Planet Overspeed Rim Skim under reckless Boost-rail velocity
  const skimM = new RainbowOrbitModel({ persistProgress: false });
  skimM.loadCustomSpec({
    id: 998,
    name: 'OverspeedSkimProof',
    hint: '',
    ballStart: { x: 200, y: 300 },
    inkBudget: 2000,
    platforms: [],
    planets: [{ x: 640, y: 368, radius: 55, gravityRadius: 120, strength: 2000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' }],
    crystals: [],
    stars: [],
  });
  skimM.launch();
  skimM.ball.x = 585;
  skimM.ball.y = 304;
  skimM.ball.vx = 720;
  skimM.ball.vy = 20;
  skimM.boostMomentumTimer = 1.2;
  let sawOverspeed = false;
  for (let f = 0; f < 30; f++) {
    const ev = skimM.stepPhysics(ORBIT_FIXED_DT);
    if (ev.goalOverspeed) { sawOverspeed = true; break; }
    if (ev.won) break;
  }
  assert.equal(sawOverspeed, true, 'High-speed Boost grazing outer Goal Planet rim must emit goalOverspeed deflection');

  // 14D. Endless T3+ deterministic brush constraints + multi-stroke 100% 60Hz solvability
  let t3ConstrainedCount = 0;
  for (let st = 10; st <= 25; st++) {
    const gen = generateSolvedOrbitLevel(20260401 + st * 997, st);
    if (gen.spec.allowedInks) t3ConstrainedCount++;
    const em = new RainbowOrbitModel({ persistProgress: false });
    const solList = gen.solutionStrokes && gen.solutionStrokes.length > 0 ? gen.solutionStrokes : [gen.solution];
    em.loadCustomSpec(gen.spec, solList, 'endless', st);
    const totalSolCost = solList.reduce((acc, s) => acc + s.cost, 0);
    assert.ok(totalSolCost <= gen.spec.inkBudget + 1, `Endless #${st} total solution cost must fit inkBudget`);
    for (const solSt of solList) {
      assert.equal(em.isInkAllowed(solSt.kind), true, `Endless #${st} verified solution brush must satisfy allowedInks`);
      const es = em.startStroke(solSt.points[0].x, solSt.points[0].y, solSt.kind);
      assert.ok(es, `Endless #${st} (${gen.archetype}) solution stroke must start cleanly`);
      for (let k = 1; k < solSt.points.length; k++) em.extendStroke(es, solSt.points[k].x, solSt.points[k].y);
    }
    em.launch();
    let eWon = false;
    for (let f = 0; f < 420; f++) {
      const ev = em.stepPhysics(ORBIT_FIXED_DT);
      if (ev.won) { eWon = true; break; }
      if (ev.crashed) break;
    }
    assert.equal(eWon, true, `Endless #${st} (${gen.archetype}) must remain 60Hz deterministically winnable`);
  }
  assert.ok(t3ConstrainedCount >= 4, `Endless T3+ stages must include brush-constrained challenges (got ${t3ConstrainedCount}/16)`);
  const constrainedCampaignCount = ORBIT_LEVELS.filter((lv) => Boolean(lv.allowedInks)).length;
  assert.ok(constrainedCampaignCount >= 30, `Campaign must include >=30 pure-physics constrained levels (got ${constrainedCampaignCount})`);

  // 14E. Round Polish Checks: Title 《画条路》, QuickShape setting default, bilingual 96-stage / 4x boost copy & brush-switch sculpt isolation
  const { DEFAULT_ORBIT_SETTINGS } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitCosmetics.ts', 'test_orbit_p14_cos');
  const { getOrbitStrings } = await loadTsModule('projects/sb-rainbow-orbit/src/game/OrbitLocale.ts', 'test_orbit_p14_loc');
  assert.equal(DEFAULT_ORBIT_SETTINGS.quickShape, true, 'QuickShape Auto-Snap must default to true');
  assert.equal(DEFAULT_ORBIT_SETTINGS.screenShake, false, 'Screen Shake must remain permanently false');
  const zhLoc = getOrbitStrings('zh');
  const enLoc = getOrbitStrings('en');
  assert.equal(zhLoc.gameTitle, '画条路', 'Chinese game title must be 《画条路》');
  assert.ok(zhLoc.modeCampaign.includes('96') && enLoc.modeCampaign.includes('96'), 'Campaign tab strings must reflect 96 stages');
  assert.ok(zhLoc.tipBoost.includes('4×') && enLoc.tipBoost.includes('4×'), 'Boost tooltip must reflect 4x ink economy');
  assert.ok(zhLoc.settingsQuickShape.length > 0 && enLoc.settingsQuickShape.length > 0, 'QuickShape setting label must exist in ZH & EN');

  // Brush-switch sculpting isolation: switching from normal -> bounce/boost/magnet must NEVER grab existing normal stroke!
  const sculptM = new RainbowOrbitModel({ persistProgress: false });
  sculptM.loadLevel(2);
  sculptM.setBrush('normal');
  const baseLine = sculptM.startStroke(300, 420, 'normal');
  assert.ok(baseLine, 'Base normal stroke must start');
  sculptM.extendStroke(baseLine, 420, 420);
  sculptM.extendStroke(baseLine, 540, 420);
  assert.ok(findSculptTargetForBrush(sculptM.strokes, 'normal', 540, 420, 15, 10)?.mode === 'end', 'Same brush must sculpt endpoint');
  assert.ok(findSculptTargetForBrush(sculptM.strokes, 'normal', 420, 422, 15, 10)?.mode === 'mid', 'Same brush must sculpt midpoint');
  assert.equal(findSculptTargetForBrush(sculptM.strokes, 'bounce', 540, 420, 20, 14), null, 'Switching to Bounce must NOT grab Normal endpoint');
  assert.equal(findSculptTargetForBrush(sculptM.strokes, 'bounce', 420, 420, 20, 14), null, 'Switching to Bounce must NOT grab Normal body');
  assert.equal(findSculptTargetForBrush(sculptM.strokes, 'boost', 540, 420, 20, 14), null, 'Switching to Boost must NOT grab Normal stroke');
  assert.equal(findSculptTargetForBrush(sculptM.strokes, 'magnet', 300, 420, 20, 14), null, 'Switching to Magnet must NOT grab Normal stroke');
  const springLine = sculptM.startStroke(545, 422, 'bounce');
  assert.ok(springLine, 'Bounce stroke must start directly next to Normal stroke');
  sculptM.extendStroke(springLine, 635, 412);
  const pickedBounce = findSculptTargetForBrush(sculptM.strokes, 'bounce', 545, 422, 15, 10);
  assert.equal(pickedBounce?.stroke, springLine, 'Active Bounce brush must sculpt only Bounce stroke even right beside Normal');
  const pickedNormal = findSculptTargetForBrush(sculptM.strokes, 'normal', 540, 420, 15, 10);
  assert.equal(pickedNormal?.stroke, baseLine, 'Switching back to Normal must sculpt only Normal stroke even right beside Bounce');

  // 14F. Tactile Feel Round Checks: 120Hz Seesaw prevAngle interpolation, Sculpt audio, & zero gameplay canvas ripples
  const seesawModel = new RainbowOrbitModel({ persistProgress: false });
  seesawModel.loadLevel(84);
  assert.ok(seesawModel.seesawStates.length >= 1, 'Lv 85 must initialize seesawStates');
  assert.equal(typeof seesawModel.seesawStates[0].prevAngle, 'number', 'SeesawState must carry prevAngle for 120Hz interpolation');
  assert.equal(seesawModel.seesawStates[0].prevAngle, seesawModel.seesawStates[0].angle, 'SeesawState prevAngle must initialize equal to angle');
  seesawModel.launch();
  const swLive = seesawModel.seesawStates[0];
  swLive.angVel = 0.8;
  seesawModel.stepPhysics(ORBIT_FIXED_DT);
  assert.notEqual(swLive.angle, swLive.prevAngle, 'stepPhysics must advance seesaw angle relative to prevAngle');
  const headAudio = new RainbowOrbitAudio();
  assert.equal(typeof headAudio.playSculptTick, 'function', 'RainbowOrbitAudio must expose playSculptTick');
  headAudio.playSculptTick(0.45, 0.1);
  headAudio.tick(ORBIT_FIXED_DT);
  const entrySrc = fs.readFileSync(path.join(ROOT, 'projects/sb-rainbow-orbit/src/game/RainbowOrbitGameEntry.ts'), 'utf8');
  assert.equal(entrySrc.includes('this._ui.spawnRipple('), false, 'Gameplay canvas must have zero expanding spawnRipple calls');

  // 14G. Traffic Master Ad Reservation Switch & Lifecycle Tests (Default OFF + Mock WeChat ON)
  const { ORBIT_AD_CONFIG, OrbitAdManager } = await loadTsModule(
    'projects/sb-rainbow-orbit/src/game/OrbitAdManager.ts',
    'test_orbit_p14_ads'
  );
  assert.equal(ORBIT_AD_CONFIG.enabled, false, 'Master ad switch MUST default to false before Traffic Master approval');
  let mockWxCreates = 0;
  let audioPausedCount = 0;
  let audioResumedCount = 0;
  let mockNowSec = 100;
  let nextVideoEnded = true;
  let bannerShown = false;
  const mockWx = {
    createRewardedVideoAd() {
      mockWxCreates++;
      let closeCb = null;
      return {
        onClose(cb) { closeCb = cb; },
        offClose() { closeCb = null; },
        onError() {},
        offError() {},
        load() { return Promise.resolve(); },
        show() {
          Promise.resolve().then(() => closeCb?.({ isEnded: nextVideoEnded }));
          return Promise.resolve();
        },
      };
    },
    createInterstitialAd() {
      mockWxCreates++;
      let closeCb = null;
      return {
        onClose(cb) { closeCb = cb; },
        offClose() { closeCb = null; },
        onError() {},
        offError() {},
        show() {
          Promise.resolve().then(() => closeCb?.());
          return Promise.resolve();
        },
      };
    },
    createBannerAd() {
      mockWxCreates++;
      return {
        style: {},
        show() { bannerShown = true; return Promise.resolve(); },
        hide() { bannerShown = false; },
        destroy() { bannerShown = false; },
      };
    },
  };
  const adMgr = new OrbitAdManager(ORBIT_AD_CONFIG, {
    onPauseAudio: () => { audioPausedCount++; },
    onResumeAudio: () => { audioResumedCount++; },
    nowSec: () => mockNowSec,
    wxProvider: () => mockWx,
  });
  // Default OFF: zero wx calls, hint unlocked freely
  assert.equal(adMgr.isEnabled(), false);
  assert.equal(adMgr.requiresHintAd('c_2'), false);
  const offRes = await adMgr.showRewardedVideo('rewardedHint');
  assert.equal(offRes.status, 'disabled');
  assert.equal(offRes.rewarded, true);
  assert.equal(mockWxCreates, 0, 'When enabled=false, ZERO WeChat ad SDK calls may occur');

  // Switch ON with real adUnitIds: test completed vs cancelled, single-stage hint memory, interstitial cadence & banner hide
  adMgr.setRuntimeOverride({
    enabled: true,
    adUnitIds: { rewardedVideo: 'adunit-test-rv', interstitial: 'adunit-test-int', banner: 'adunit-test-ban' },
    slots: { bannerInMenu: true },
  });
  assert.equal(adMgr.requiresHintAd('c_2'), true);
  nextVideoEnded = false;
  const cancelRes = await adMgr.showRewardedVideo('rewardedHint');
  assert.equal(cancelRes.status, 'cancelled');
  assert.equal(cancelRes.rewarded, false, 'Early video close must NOT grant reward');
  nextVideoEnded = true;
  const okRes = await adMgr.showRewardedVideo('rewardedHint');
  assert.equal(okRes.status, 'completed');
  assert.equal(okRes.rewarded, true);
  assert.equal(audioPausedCount, 2);
  assert.equal(audioResumedCount, 2);
  adMgr.markHintUnlocked('c_2');
  assert.equal(adMgr.requiresHintAd('c_2'), false, 'Same stage must NOT require a second ad for hint');

  // Interstitial warmup (3 wins protected) + every 4 wins + 90s cooldown
  for (let w = 0; w < 3; w++) {
    adMgr.recordWin();
    assert.equal(adMgr.shouldShowWinInterstitial(), false, 'First 3 wins must remain ad-free warmup');
  }
  adMgr.recordWin();
  assert.equal(adMgr.shouldShowWinInterstitial(), true, '4th win must qualify for low-frequency interstitial');
  assert.equal(adMgr.maybeShowWinInterstitial(), true);
  await Promise.resolve(); // flush mock interstitial onClose microtask
  for (let w = 0; w < 4; w++) adMgr.recordWin();
  assert.equal(adMgr.shouldShowWinInterstitial(), false, '90s cooldown must block back-to-back interstitial');
  mockNowSec += 95;
  assert.equal(adMgr.shouldShowWinInterstitial(), true, 'After 90s cooldown interstitial may show again');

  // Banner shows only in menu and hides in gameplay
  adMgr.syncBannerVisibility(true);
  assert.equal(bannerShown, true);
  adMgr.syncBannerVisibility(false);
  assert.equal(bannerShown, false);
  adMgr.dispose();

  // Model adBonusInk persists across retry resetBall(true) & resets cleanly on stage switch; Skip unlocks without faking stars
  const adModel = new RainbowOrbitModel({ persistProgress: false });
  adModel.loadLevel(2);
  const baseInk = adModel.getRemainingInk();
  const addedInk = adModel.grantAdBonusInk(0.35);
  assert.ok(addedInk >= 80 && adModel.getRemainingInk() === baseInk + addedInk, 'Ad bonus ink must expand remaining ink');
  adModel.resetBall(true);
  assert.equal(adModel.getRemainingInk(), baseInk + addedInk, 'Ad bonus ink must persist across fail retry on same stage');
  adModel.unlockCampaignLevelForSkip(3);
  assert.equal(adModel.isLevelUnlocked(3), true, 'Rewarded skip must unlock next campaign level');
  assert.equal(adModel.bestStars[2], 0, 'Rewarded skip must NOT forge stars on skipped level');
  adModel.loadLevel(3);
  assert.equal(adModel.adBonusInk, 0, 'Switching stages must reset adBonusInk back to 0');

  // 14H. Chapter 8 Seesaw/Boulder Audio Telemetry & Material Soundscape Safety
  const sfxProbe = new RainbowOrbitAudio();
  for (const kind of ['normal', 'bounce', 'boost', 'magnet', 'erase']) {
    sfxProbe.playBrushSelect(kind);
  }
  sfxProbe.playDrawTick('boost', 300, 0.5, 0, true);
  sfxProbe.playSeesawCreak(0.1, 0.8);
  sfxProbe.playBoulderTap(-0.2, 0.7);
  sfxProbe.playOverspeedSkim(0.3);
  sfxProbe.playParRecover();
  sfxProbe.tick(0.2);

  // Verify Seesaw creak telemetry emits on Ch8 Lv85 (index 84) when solving with multi-stroke hint
  const seesawM = new RainbowOrbitModel({ persistProgress: false });
  seesawM.loadLevel(84);
  seesawM.strokes = getCampaignHintStrokes(84).map((st) => ({ ...st, points: st.points.map((p) => ({ ...p })) }));
  seesawM.launch();
  let sawSeesawCreak = false;
  for (let s = 0; s < 360; s++) {
    const ev = seesawM.stepPhysics(ORBIT_FIXED_DT);
    if (ev.seesawCreak && ev.seesawCreak.intensity > 0) sawSeesawCreak = true;
    if (ev.won || ev.crashed) break;
  }
  assert.equal(sawSeesawCreak, true, 'Ch8 Seesaw level must emit seesawCreak audio telemetry on impact');

  // Verify Boulder impact telemetry emits on Ch8 Lv90 (index 89)
  const boulderM = new RainbowOrbitModel({ persistProgress: false });
  boulderM.loadLevel(89);
  boulderM.strokes = getCampaignHintStrokes(89).map((st) => ({ ...st, points: st.points.map((p) => ({ ...p })) }));
  boulderM.launch();
  let sawBoulderImpact = false;
  for (let s = 0; s < 380; s++) {
    const ev = boulderM.stepPhysics(ORBIT_FIXED_DT);
    if (ev.boulderImpact && ev.boulderImpact.speed > 0) sawBoulderImpact = true;
    if (ev.won || ev.crashed) break;
  }
  assert.equal(sawBoulderImpact, true, 'Ch8 Boulder level must emit boulderImpact audio telemetry on impact');

  // 14I. Gameplay Expansion Suite: Cloud Bubble Lift, Rotating Star Spinner, & 6 Complex Multi-Stroke Procedural Archetypes
  const bubM = new RainbowOrbitModel({ persistProgress: false });
  bubM.loadCustomSpec({
    id: 997,
    name: 'BubblePhysicsProof',
    hint: '',
    ballStart: { x: 300, y: 450 },
    inkBudget: 1000,
    platforms: [],
    planets: [{ x: 1050, y: 200, radius: 50, gravityRadius: 180, strength: 12000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' }],
    crystals: [],
    bubbles: [{ x: 305, y: 455, radius: 42, riseSpeed: 230, driftX: 90, burstY: 220, color: '#38BDF8' }],
    stars: [{ x: 400, y: 300 }],
  });
  bubM.launch();
  let sawBubCap = false;
  let sawBubPop = false;
  let peakBubY = 450;
  for (let f = 0; f < 160; f++) {
    const ev = bubM.stepPhysics(ORBIT_FIXED_DT);
    if (ev.bubbleCaptured) sawBubCap = true;
    if (ev.bubblePopped) sawBubPop = true;
    if (bubM.ball.y < peakBubY) peakBubY = bubM.ball.y;
    if (sawBubPop) break;
  }
  assert.equal(sawBubCap, true, 'Cloud Bubble must capture Buddy and float upward');
  assert.equal(sawBubPop, true, 'Cloud Bubble must auto-pop cleanly upon reaching burstY ceiling');
  assert.ok(peakBubY <= 230, `Cloud Bubble must lift Buddy upward against gravity (peakY=${peakBubY})`);
  // Manual Tap-to-Pop verification
  bubM.resetBall(false);
  bubM.launch();
  bubM.stepPhysics(ORBIT_FIXED_DT);
  assert.equal(bubM.activeBubbleIdx, 0, 'Buddy must be actively inside Bubble #0');
  const manPop = bubM.popActiveBubble(true);
  assert.ok(manPop && manPop.manual === true && bubM.activeBubbleIdx === -1, 'Manual popActiveBubble(true) must immediately release Buddy');

  // Rotating Star Spinner 120Hz prevAngle interpolation & bouncy blade catapult test
  const spinM = new RainbowOrbitModel({ persistProgress: false });
  spinM.loadCustomSpec({
    id: 996,
    name: 'SpinnerPhysicsProof',
    hint: '',
    ballStart: { x: 420, y: 310 },
    inkBudget: 1000,
    platforms: [],
    planets: [{ x: 1050, y: 200, radius: 50, gravityRadius: 180, strength: 12000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' }],
    crystals: [],
    spinners: [{ x: 440, y: 400, radius: 86, bladeWidth: 18, bladeCount: 4, angularSpeed: 2.6, initialAngle: 0, bouncy: true, color: '#F472B6' }],
    stars: [{ x: 600, y: 250 }],
  });
  spinM.launch();
  let sawSpinHit = false;
  let sawAngleStep = false;
  for (let f = 0; f < 90; f++) {
    const ev = spinM.stepPhysics(ORBIT_FIXED_DT);
    if (spinM.spinnerAngles[0] !== spinM.spinnerPrevAngles[0]) sawAngleStep = true;
    if (ev.spinnerHit && ev.spinnerHit.bouncy) { sawSpinHit = true; break; }
  }
  assert.equal(sawAngleStep, true, 'StarSpinner must advance angle relative to prevAngle for 120Hz interpolation');
  assert.equal(sawSpinHit, true, 'Bouncy StarSpinner blade must strike and catapult Buddy');
  sfxProbe.playBubbleCapture(0);
  sfxProbe.playBubblePop(0.2);
  sfxProbe.playSpinnerBat(-0.2, true);

  // Verify all 6 brand-new complex procedural archetypes (Anti-Freebie + 60Hz multi-stroke solvability!)
  const complexArchetypes = [
    'bubble_sky_lift',
    'windmill_catapult',
    'cannon_sky_relay',
    'seesaw_vault_chain',
    'boulder_gate_heist',
    'grand_rube_goldberg',
  ];
  let multiStrokeGenerated = 0;
  let dualNdzGenerated = 0;
  for (const arch of complexArchetypes) {
    const gen = generateSolvedOrbitLevel(20261211 + arch.length * 1337, 10, arch);
    assert.equal(gen.archetype, arch, `Procedural generator must cleanly solve new archetype ${arch}`);
    assert.ok(gen.solutionStrokes && gen.solutionStrokes.length >= 1, `${arch} must return solutionStrokes`);
    if (gen.solutionStrokes.length >= 2) multiStrokeGenerated++;
    if ((gen.spec.noDrawZones?.length ?? 0) >= 2) dualNdzGenerated++;
    // Anti-freebie
    const e0 = new RainbowOrbitModel({ persistProgress: false });
    e0.loadCustomSpec(gen.spec, null, 'endless', 10);
    e0.launch();
    let e0Won = false;
    for (let f = 0; f < 400; f++) {
      const r = e0.stepPhysics(ORBIT_FIXED_DT);
      if (r.won) { e0Won = true; break; }
      if (r.crashed) break;
    }
    assert.equal(e0Won, false, `Complex archetype ${arch} must NOT auto-win with 0 strokes`);
    // Guaranteed multi-stroke solvability
    const e1 = new RainbowOrbitModel({ persistProgress: false });
    e1.loadCustomSpec(gen.spec, gen.solutionStrokes, 'endless', 10);
    e1.strokes = gen.solutionStrokes.map((st) => ({ ...st, points: st.points.map((p) => ({ ...p })) }));
    e1.launch();
    let e1Won = false;
    for (let f = 0; f < 420; f++) {
      const r = e1.stepPhysics(ORBIT_FIXED_DT);
      if (r.won) { e1Won = true; break; }
      if (r.crashed) break;
    }
    assert.equal(e1Won, true, `Complex archetype ${arch} must deterministically WIN with its ${gen.solutionStrokes.length}-stroke blueprint`);
  }
  assert.ok(multiStrokeGenerated >= 3, `Complex archetypes must generate >=3 true 2-stroke puzzles (got ${multiStrokeGenerated}/6)`);
  assert.ok(dualNdzGenerated >= 1, `T4+ complex archetypes must exercise Dual No-Draw Storm Zones (got ${dualNdzGenerated})`);

  console.log(`[test-sandbox-3] PASS 14: sb-rainbow-orbit Scheme B Balance & Gameplay Expansion (4.0x Boost, Brush-Isolated Sculpting, BubbleLift + StarSpinner, 6/6 Complex Archetypes [${multiStrokeGenerated} Multi-Stroke, ${dualNdzGenerated} Dual-NDZ], ${constrainedCampaignCount}/96 Constrained Campaign + ${t3ConstrainedCount}/16 T3+ Endless)`);
}

// 15. PASS 15: sb-zombie-rescue Escape-from-Duckov Tactical Extraction Gunplay Suite
{
  const {
    ZombieRescueModel,
    ZR_FIXED_DT,
    ZR_STREET_PROPS,
    ZR_ACTIVE_RELOAD_MIN,
    ZR_ACTIVE_RELOAD_MAX,
    ZR_ADS_BLOOM_CAP,
    ZR_PERFECT_RELOAD_SHOTS,
    ZR_LOOT_EXTRACT_MULT,
  } = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueModel.ts', 'test_zr_duckov');
  const { ZR_WEAPONS } = await loadTsModule('projects/sb-zombie-rescue/src/game/ZombieRescueConfig.ts', 'test_zr_duckov_cfg');
  let seed15 = 20261208;
  const rng = () => ((seed15 = (seed15 * 16807) % 2147483647) - 1) / 2147483646;

  // 15A. All 8 weapons carry tactical magSize, reloadSec, bloomPerShot & noiseRadius
  for (const w of Object.values(ZR_WEAPONS)) {
    assert.ok(w.magSize >= 4 && w.reloadSec >= 0.9 && w.bloomPerShot > 0 && w.noiseRadius >= 6, `Weapon ${w.id} missing Duckov tactical ballistics`);
  }

  // 15B. Magazine Depletion, Auto-Reload & Active Reload Sweet-Spot Instant Refill + Hot Rounds!
  const zr = new ZombieRescueModel();
  zr.startRun(rng, { districtIndex: 0, weaponId: 'soul_revolver', campaignMode: true });
  assert.equal(zr.magMax, 6, 'Soul Revolver must hold 6-chamber cylinder');
  assert.equal(zr.magAmmo, 6);
  // Fire 1 shot -> mag drops to 5
  const s1 = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: true, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(s1.fired, true);
  assert.equal(zr.magAmmo, 5, 'Firing 1 chamber must decrement magAmmo to 5');

  // Dry-fire on forced 0 ammo triggers dryFired & starts reload seamlessly
  zr.magAmmo = 0;
  zr.fireCooldown = 0;
  const dryEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: true, novaPressed: false, dashPressed: false },
    rng
  );
  assert.equal(dryEv.dryFired, true, 'Firing on empty mag must emit dryFired click');
  assert.equal(zr.reloading, true, 'Empty mag must auto-start tactical reload');

  // Advance reload right into the Gold Sweet-Spot [54%..78%] and snap [R] -> Instant Perfect Reload!
  let reachedSweet = false;
  for (let k = 0; k < 120; k++) {
    zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false },
      rng
    );
    if (zr.reloading && zr.reloadProgress >= ZR_ACTIVE_RELOAD_MIN + 0.04 && zr.reloadProgress <= ZR_ACTIVE_RELOAD_MAX - 0.04) {
      reachedSweet = true;
      break;
    }
  }
  assert.equal(reachedSweet, true, 'Reload progress must enter Active Reload Gold Sweet-Spot');
  const perfEv = zr.step(
    ZR_FIXED_DT,
    { moveX: 0, moveZ: 0, aimX: zr.px + 5, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false, reloadPressed: true },
    rng
  );
  assert.equal(perfEv.reloadEvent, 'perfect', 'Pressing [R] inside sweet-spot must trigger Perfect Reload');
  assert.equal(zr.reloading, false, 'Perfect Reload must immediately finish reloading');
  assert.equal(zr.magAmmo, 6, 'Perfect Reload must fully refill magazine');
  assert.equal(zr.perfectReloadShotsLeft, ZR_PERFECT_RELOAD_SHOTS, 'Perfect Reload must empower next 4 hot rounds');

  // 15C. Dynamic Aim Bloom (Sprint widens vs RMB ADS tightens) & Precision Headshot Crit!
  zr.startRun(rng, { districtIndex: 0, weaponId: 'akimbo_9mm', campaignMode: true });
  zr.zombies.length = 0;
  for (let k = 0; k < 25; k++) {
    zr.step(
      ZR_FIXED_DT,
      { moveX: 1, moveZ: 0, aimX: zr.px + 6, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false, sprintHeld: true },
      rng
    );
  }
  const sprintBloom = zr.aimBloom;
  const stamAfterSprint = zr.stamina;
  assert.ok(stamAfterSprint < 95, `Tactical sprint must consume stamina (got ${stamAfterSprint.toFixed(1)})`);
  assert.ok(sprintBloom > 0.35, `Sprinting must widen dynamic aimBloom (got ${sprintBloom.toFixed(2)})`);

  // Hold RMB ADS -> bloom rapidly tightens <= ZR_ADS_BLOOM_CAP & stamina regenerates cleanly
  for (let k = 0; k < 45; k++) {
    zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: zr.px + 6, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false, adsHeld: true },
      rng
    );
  }
  assert.equal(zr.adsActive, true, 'Holding RMB must activate tactical ADS');
  assert.ok(zr.aimBloom <= ZR_ADS_BLOOM_CAP, `RMB ADS must tighten aimBloom <= ${ZR_ADS_BLOOM_CAP} (got ${zr.aimBloom.toFixed(3)})`);
  assert.ok(zr.stamina > stamAfterSprint, 'Releasing sprint must regenerate stamina');

  // Aim directly at enemy core while ADS-locked -> Precision Headshot!
  const hsTarget = {
    id: 7771,
    kind: 'brute',
    alive: true,
    x: zr.px + 4.5,
    z: zr.pz,
    vx: 0,
    vz: 0,
    yaw: -Math.PI * 0.5,
    hp: 300,
    maxHp: 300,
    radius: 0.92,
    speed: 0.1,
    flashTimer: 0,
    hitRecoilTimer: 0,
    shieldBroken: false,
    actionTimer: 0,
    alerted: true,
  };
  zr.zombies = [hsTarget];
  zr.fireCooldown = 0;
  let sawHeadshot = false;
  for (let k = 0; k < 14; k++) {
    const hsEv = zr.step(
      ZR_FIXED_DT,
      { moveX: 0, moveZ: 0, aimX: hsTarget.x, aimZ: hsTarget.z, fireHeld: k === 0, novaPressed: false, dashPressed: false, adsHeld: true },
      rng
    );
    if (hsEv.hits.some((h) => h.headshot)) {
      sawHeadshot = true;
      break;
    }
  }
  assert.equal(sawHeadshot, true, 'RMB ADS center-mass hit must trigger Duckov Precision Headshot');

  // 15D. Cover Brace Detection & Damage Mitigation (-35% acid/ranged hit)
  const carProp = ZR_STREET_PROPS.find((p) => p.kind === 'car');
  assert.ok(carProp);
  zr.hitstopTimer = 0;
  zr.px = carProp.x + carProp.sx * 0.5 + 0.85;
  zr.pz = carProp.z;
  zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.equal(zr.inCover, true, 'Standing beside a parked SUV must activate Cover Brace');
  zr.hp = 100;
  zr.hurtInvulnTimer = 0;
  zr.acidPools.push({ id: 9001, x: zr.px, z: zr.pz, radius: 2.2, life: 4, maxLife: 4, armTimer: 0, armMaxTimer: 0.55 });
  zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.equal(zr.hp, 95, 'Cover Brace must mitigate 8-dmg acid hit by 35% to 5 dmg (100 -> 95 HP)');

  // 15E. Acoustic Gunfire Alert: Quiet Void Chakram (7m) vs Loud Sawed Shotgun (19m)
  zr.startRun(rng, { districtIndex: 0, weaponId: 'void_chakram', campaignMode: true });
  zr.zombies = [{
    id: 7772,
    kind: 'shambler',
    alive: true,
    x: zr.px + 14.5,
    z: zr.pz,
    vx: 0,
    vz: 0,
    yaw: 0,
    hp: 60,
    maxHp: 60,
    radius: 0.56,
    speed: 3.0,
    flashTimer: 0,
    hitRecoilTimer: 0,
    shieldBroken: false,
    actionTimer: 0,
    alerted: false,
    alertPingTimer: 0,
  }];
  zr.fireCooldown = 0;
  const quietEv = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px, aimZ: zr.pz - 5, fireHeld: true, novaPressed: false, dashPressed: false }, rng);
  assert.equal(quietEv.zombiesAlerted.length, 0, 'Silent Void Chakram (7m) must not alert distant 14.5m patrol');
  assert.equal(zr.zombies[0].alerted, false);

  zr.setRangeWeapon('sawed_shotgun');
  zr.fireCooldown = 0;
  const loudEv = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px, aimZ: zr.pz - 5, fireHeld: true, novaPressed: false, dashPressed: false }, rng);
  assert.equal(loudEv.zombiesAlerted.length, 1, 'Loud Sawed Shotgun (19m) must alert distant 14.5m patrol');
  assert.equal(zr.zombies[0].alerted, true);
  assert.ok((zr.zombies[0].alertPingTimer ?? 0) > 0, 'Alerted zombie must show overhead ! alert ping timer');

  // 15F. Extraction Loot Pack & Safe Pocket Economy (Extract x1.45 vs Defeat Keeps Safe Pocket!)
  zr.startRun(rng, { districtIndex: 0, weaponId: 'akimbo_9mm', campaignMode: true });
  zr.lootDrops.push(
    { id: 9101, x: zr.px + 0.5, z: zr.pz, tier: 'tech', label: '战术芯片', credits: 28, life: 20, collected: false },
    { id: 9102, x: zr.px + 0.6, z: zr.pz, tier: 'relic', label: '机密黑匣', credits: 110, life: 20, collected: false }
  );
  const lootEv = zr.step(ZR_FIXED_DT, { moveX: 0, moveZ: 0, aimX: zr.px + 4, aimZ: zr.pz, fireHeld: false, novaPressed: false, dashPressed: false }, rng);
  assert.equal(lootEv.lootPicked.length, 2, 'Walking over tactical loot bags must collect both items');
  assert.equal(zr.lootBagCount, 2);
  assert.equal(zr.lootBagValue, 138);
  assert.equal(zr.safePocketValue, 110, 'Safe Pocket must automatically secure the single highest-value relic (110c)');
  const winPay = zr.computeInsurancePayout(true);
  const losePay = zr.computeInsurancePayout(false);
  assert.equal(winPay.lootBonus, Math.round(138 * ZR_LOOT_EXTRACT_MULT), 'Live extraction must pay 1.45x backpack loot bonus');
  assert.equal(losePay.safePocketKept, 110, 'Defeat must still preserve Safe Pocket guaranteed payout (+110c)');
  assert.ok(losePay.totalCredits >= 125, 'Defeat total credits must include Safe Pocket return');

  console.log('[test-sandbox-3] PASS 15: sb-zombie-rescue Duckov Tactical Extraction Gunplay (Mag/Active Reload, Dynamic Bloom/ADS Headshot, Stamina Sprint, Cover Brace, Acoustic Alert & Safe Pocket Loot)');
}

console.log('[test-sandbox-3] ALL 6 VIDEO PROTOTYPE RECREATION TESTS PASSED!');
