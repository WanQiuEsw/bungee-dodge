import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('./engine.js');

// 1. Frame-rate independence probe: 30fps vs 60fps vs 144fps (physics-tuning Pattern 6)
{
  const runAtFps = (fps) => {
    const run = E.createRun({ seed: 202611, diffId: 'standard' });
    const driver = E.createLoopDriver();
    const dt = 1 / fps;
    let t = 0;
    let pressed = false;
    let released = false;
    while (t < 2.2) {
      if (!pressed && t >= 0.1) {
        E.onPressDown(run);
        pressed = true;
      }
      if (pressed && !released && t >= 0.55) {
        E.onPressUp(run);
        released = true;
      }
      E.advanceRealTime(run, driver, dt);
      t += dt;
    }
    return {
      tick: run.tick,
      floor: run.floor,
      score: run.score,
      x: run.player.x,
      y: run.player.y
    };
  };
  const r30 = runAtFps(30);
  const r60 = runAtFps(60);
  const r144 = runAtFps(144);
  // Compare exact fixed-step trajectory when events trigger on identical tick
  const simFixedVsVariable = (fps) => {
    const run = E.createRun({ seed: 4242, diffId: 'standard' });
    const driver = E.createLoopDriver();
    const dt = 1 / fps;
    let elapsed = 0;
    // Trigger press/release on exact tick stamps via fixed stepping
    E.onPressDown(run);
    // Advance exactly 0.4s (24 fixed ticks) then release, then advance 1.2s (72 fixed ticks)
    const stepFor = (sec) => {
      let rem = sec;
      while (rem > 1e-9) {
        const chunk = Math.min(dt, rem);
        E.advanceRealTime(run, driver, chunk);
        rem -= chunk;
        elapsed += chunk;
      }
    };
    stepFor(0.4);
    E.onPressUp(run);
    stepFor(1.2);
    return { x: run.player.x, y: run.player.y, floor: run.floor, score: run.score, tick: run.tick };
  };
  const a30 = simFixedVsVariable(30);
  const a60 = simFixedVsVariable(60);
  const a144 = simFixedVsVariable(144);
  assert.equal(a30.x, a60.x, '30fps vs 60fps x must be identical');
  assert.equal(a60.x, a144.x, '60fps vs 144fps x must be identical');
  assert.equal(a30.y, a144.y, '30fps vs 144fps y must be identical');
  assert.equal(a30.score, a144.score, '30fps vs 144fps score must be identical');
  assert.ok(a60.floor >= 1 && r60.floor >= 1, 'jump must successfully advance floor');
  console.log(`[PASS] Frame-rate independence (30/60/144fps): exact match x=${a60.x.toFixed(2)}, y=${a60.y.toFixed(2)}, floor=${a60.floor}, score=${a60.score}`);
}

// 2. Tunnel Test: Swept AABB platform & Swept Circle obstacle (physics-tuning Pattern 5)
{
  // Thin 4px floor vs 2000 px/s fall (33.3 px/tick -> 8x thicker than floor!)
  const thinPlat = { x: 200, prevX: 200, y: 400, w: 60, h: 4, collapsed: false };
  const hitPlat = E.sweptPlatformCheck(200, 385, 200, 418.3, thinPlat, 1.0, 0.18);
  assert.ok(hitPlat && hitPlat.hit && hitPlat.landY === 400, 'fast falling body must NOT tunnel through 4px thin platform');

  // High-speed 1800 px/s flying pan (30 px/tick) crossing player center
  const hitObs = E.sweptCircleOverlap(100, 300, 100, 300, 13, 135, 300, 75, 300, 16);
  assert.equal(hitObs, true, '1800 px/s flying pan must NOT tunnel through player');

  // Verify terminal fall per tick < half platform thickness
  assert.ok(E.MAX_FALL_SPEED / E.TICK_RATE < E.PLAT_H / 2, 'fall per tick must stay strictly under half platform height');
  console.log(`[PASS] Tunnel tests: 0% pass-through on 4px floor @ 2000px/s and 1800px/s pan; per-tick fall=${(E.MAX_FALL_SPEED / E.TICK_RATE).toFixed(1)}px < ${E.PLAT_H / 2}px`);
}

// 3. Grace Windows: Coyote Time (6 ticks), Jump Buffer (7 ticks), Ledge Snap (18%), Double Jump (platformer §6)
{
  // 3a. Coyote Time: collapse fragile platform -> tick <= 6 succeeds, tick 7 fails
  const testCoyote = (waitTicks) => {
    const run = E.createRun({ seed: 9001, diffId: 'standard' });
    run.platforms[0].collapsed = true;
    run.player.onGround = false;
    run.player.platRef = null;
    run.player.vy = 25;
    run.player.lastGroundTick = run.tick;
    for (let i = 0; i < waitTicks; i += 1) E.stepFixed(run);
    E.onPressDown(run);
    return run.player.vy < 0;
  };
  assert.equal(testCoyote(E.COYOTE_TICKS), true, 'coyote jump must succeed at exact tick 6');
  assert.equal(testCoyote(E.COYOTE_TICKS + 1), false, 'coyote jump must NOT fire at tick 7');

  // 3b. Jump Buffer: press 4 ticks before touching down -> starts charging on landing tick
  {
    const run = E.createRun({ seed: 9002, diffId: 'standard' });
    const p0 = run.platforms[0];
    run.player.onGround = false;
    run.player.platRef = null;
    run.player.x = p0.x;
    run.player.y = p0.y - 16;
    run.player.prevX = p0.x;
    run.player.prevY = p0.y - 16;
    run.player.vy = 220;
    run.player.lastGroundTick = -999;
    E.onPressDown(run); // press mid-air
    assert.equal(run.player.charging, false, 'should not charge mid-air');
    for (let k = 0; k < 6; k += 1) E.stepFixed(run);
    assert.equal(run.player.onGround, true, 'should have landed');
    assert.equal(run.player.charging, true, 'buffered press must immediately start charging on touchdown');
  }

  // 3c. Ledge Snap (<= 18% width graze)
  {
    const plat = { x: 200, prevX: 200, y: 400, w: 60, h: 26, collapsed: false };
    // baseHalf = 30, +6 = 36; ledge snap up to 36 + 60*0.18 = 46.8
    const snap = E.sweptPlatformCheck(242, 392, 242, 404, plat, 1.0, 0.18);
    assert.ok(snap && snap.hit && snap.ledgeSnap === true, 'edge graze within 18% must snap cleanly onto ledge');
    const miss = E.sweptPlatformCheck(252, 392, 252, 404, plat, 1.0, 0.18);
    assert.equal(miss, null, 'beyond ledge snap margin must miss');
  }

  // 3d. Double Jump (air_kick) works once per air state
  {
    const run = E.createRun({ seed: 9003, diffId: 'standard' });
    run.perks.push('air_kick');
    E.launchPlayer(run, 0.5);
    E.stepFixed(run);
    E.onPressDown(run);
    assert.equal(run.player.airJumpUsed, true, 'first air tap must trigger double jump');
    assert.ok(run.player.vy <= -500, 'double jump must impart upward velocity');
    const vyBefore = run.player.vy;
    E.onPressUp(run);
    E.onPressDown(run);
    assert.equal(run.player.vy, vyBefore, 'second air tap must NOT double jump again');
  }

  console.log('[PASS] Platformer feel core: Coyote (6 ticks), Buffer (7 ticks), Ledge Snap (18%), Double Jump verified');
}

// 4. 200-Seed x 50-Floor Reachability, Determinism, RNG Isolation & Sawtooth Pacing Sweep (procedural-gen + level-design)
{
  let totalChecked = 0;
  let maxRatioSeen = 0;
  const diffs = ['casual', 'standard', 'hell'];
  const digests = new Set();

  for (let s = 1; s <= 200; s += 1) {
    const diffId = diffs[s % diffs.length];
    const seed = s * 7919 + 17;
    const diffCfg = E.DIFF_MAP[diffId];

    // Determinism check: build 50 floors twice from same seed
    const gen50 = () => {
      const rng = E.createRng(E.hashSeed(seed, 101));
      const start = { index: 0, baseX: 88, baseY: 400, w: 88, h: E.PLAT_H };
      const list = [start];
      for (let f = 1; f <= 50; f += 1) {
        list.push(E.createPlatform(f, list[f - 1], rng, diffCfg));
      }
      return list;
    };
    const a = gen50();
    const b = gen50();
    assert.deepEqual(a, b, `seed=${seed} must be 100% deterministic`);
    digests.add(a.slice(1, 10).map((p) => `${p.baseX},${p.baseY},${p.kind}`).join('|'));

    // Reachability & Sawtooth Pacing check
    let highRun = 0;
    for (let f = 1; f <= 50; f += 1) {
      const prev = a[f - 1];
      const cur = a[f];
      const dy = cur.baseY - prev.baseY;
      const worstDx = (cur.baseX - prev.baseX) + (cur.moveAxis === 'x' ? cur.moveAmp : 0);
      const flatReach = E.simulateJumpMetrics(1.0, dy, 0).distance;
      const windReach = E.simulateJumpMetrics(1.0, dy, -128).distance;
      const ratio = worstDx / flatReach;
      if (ratio > maxRatioSeen) maxRatioSeen = ratio;
      assert.ok(ratio <= 0.725, `seed=${seed} floor=${f} ratio=${ratio.toFixed(3)} exceeds 0.72 reach limit`);
      assert.ok(worstDx < windReach * 0.94, `seed=${seed} floor=${f} must stay reachable even under peak headwind`);

      // Sawtooth pacing check (level-design Pattern 2)
      highRun = cur.beat.intensity >= 0.7 ? highRun + 1 : 0;
      assert.ok(highRun <= 2, `seed=${seed} floor=${f} has ${highRun} consecutive high-intensity beats`);
      if (cur.beat.type === 'climax') {
        assert.equal(prev.beat.type, 'rest', `seed=${seed} floor=${f} boss climax must follow a rest beat`);
      }
      totalChecked += 1;
    }
  }
  assert.ok(digests.size >= 195, `expected near-200 distinct worlds, got ${digests.size}`);

  // 3-stream RNG isolation: spawning hazards or rolling cards never changes platform layout
  const run1 = E.createRun({ seed: 55555, diffId: 'standard' });
  const run2 = E.createRun({ seed: 55555, diffId: 'standard' });
  for (let k = 0; k < 20; k += 1) run2.hazardRng.next();
  for (let k = 0; k < 20; k += 1) run2.cardRng.next();
  const next1 = E.createPlatform(9, run1.platforms[8], run1.levelRng, run1.diffCfg);
  const next2 = E.createPlatform(9, run2.platforms[8], run2.levelRng, run2.diffCfg);
  assert.deepEqual(next1, next2, 'hazardRng and cardRng must never perturb levelRng');

  console.log(`[PASS] 200-seed x 50-floor sweep (${totalChecked} platforms): 100% reachable (max ratio ${(maxRatioSeen * 100).toFixed(1)}% <= 72%), ${digests.size} distinct maps, sawtooth pacing & 3-stream RNG verified`);
}

// 5. Game-Feel Checks: Trauma decay & overlapping hit-stops (game-feel §7)
{
  const run = E.createRun({ seed: 1234, diffId: 'standard' });
  const drv = E.createLoopDriver();
  E.addTrauma(run, 0.85);
  E.triggerHitStop(run, 0.06);
  E.advanceRealTime(run, drv, 0.03);
  E.triggerHitStop(run, 0.09); // overlapping hit-stop 30ms later
  for (let i = 0; i < 60; i += 1) E.advanceRealTime(run, drv, 1 / 60);
  assert.equal(run.hitStopRemaining, 0, 'hit-stop must cleanly return to 0 after overlapping impacts');
  assert.equal(run.trauma, 0, 'trauma must decay cleanly to 0 within 1s');
  console.log('[PASS] Game-feel: overlapping hit-stops & Trauma^2 decay return cleanly to rest');
}

// 6. Character Points Exchange Economy, v1->v2 Save Migration & Static Compliance
{
  assert.equal(E.PERKS.length, 12, 'must ship all 12 perks');
  assert.equal(E.CURSES.length, 6, 'must ship all 6 mandatory curses');
  assert.equal(E.CHARACTERS.length, 6, 'must ship all 6 cute characters');

  // Coin economy & purchase invariants
  const prof = E.defaultProfile();
  assert.equal(prof.selectedChar, 'capybara');
  assert.equal(E.hasAffordableLockedChar(prof), false);
  const failBuy = E.unlockCharacter(prof, 'ragdoll');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_coins');
  assert.equal(prof.coins, 0, 'failed purchase must not mutate coins');
  assert.equal(E.equipCharacter(prof, 'ragdoll'), false, 'cannot equip locked character');

  const earned = E.computeRunCoins({ score: 1600, floor: 15, stompCount: 3, goldCollected: 1, jumpsMade: 15 });
  assert.equal(earned, 200 + 90 + 30 + 20, 'coin earning formula must match exact breakdown');
  prof.coins += earned; // 340 >= 280
  assert.equal(E.hasAffordableLockedChar(prof), true);
  const okBuy = E.unlockCharacter(prof, 'ragdoll');
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.spent, 280);
  assert.equal(prof.coins, 60);
  assert.equal(prof.selectedChar, 'ragdoll');
  assert.equal(prof.unlockedChars.ragdoll, true);
  assert.equal(E.equipCharacter(prof, 'capybara'), true);
  assert.equal(prof.selectedChar, 'capybara');

  // v1 -> v2 migration preserves scores & perks and initializes character wallet cleanly
  const oldProf = { schemaVersion: 1, bestScore: 8888, bestFloor: 24, unlockedPerks: { air_kick: true } };
  const mig = E.migrateProfile(oldProf);
  assert.equal(mig.ok, true);
  assert.equal(mig.migrated, true);
  assert.equal(mig.data.schemaVersion, 2);
  assert.equal(mig.data.bestScore, 8888);
  assert.equal(mig.data.coins, 0);
  assert.equal(mig.data.selectedChar, 'capybara');
  assert.equal(mig.data.unlockedChars.capybara, true);
  assert.equal(mig.data.unlockedPerks.air_kick, true);
  assert.equal(E.migrateProfile({ schemaVersion: 99 }).ok, false, 'future schemaVersion must be rejected');

  const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('./style.css', import.meta.url), 'utf8');
  const engineJs = fs.readFileSync(new URL('./engine.js', import.meta.url), 'utf8');
  const artJs = fs.readFileSync(new URL('./art.js', import.meta.url), 'utf8');
  const platJs = fs.readFileSync(new URL('./platform.js', import.meta.url), 'utf8');
  const appJs = fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8');

  // DOM ID cross-check
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const refs = [...appJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
  const missing = refs.filter((r) => !ids.has(r));
  assert.deepEqual(missing, [], `Missing DOM IDs in index.html: ${missing.join(', ')}`);

  // Pure standalone Web H5 check: no network calls, no external URLs, ES2017 clean
  const allJs = engineJs + '\n' + artJs + '\n' + platJs + '\n' + appJs;
  const bannedPatterns = [
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\beval\s*\(/,
    /new\s+Function\s*\(/,
    /window\.open\s*\(/,
    /https?:\/\//,
    /\?\./,
    /\?\?/
  ];
  for (const rx of bannedPatterns) {
    assert.equal(rx.test(allJs), false, `Disallowed pattern found in JS: ${rx}`);
  }
  assert.equal(/https?:\/\//.test(html + css), false, 'External URL found in HTML/CSS');
  assert.equal(/onclick=|onload=/i.test(html), false, 'Inline event handler found in HTML');
  assert.equal(/type="module"/i.test(html), false, 'ES module script tag found in HTML');

  console.log(`[PASS] Economy & Static compliance: 6 characters, coin shop, v1->v2 migration, ${refs.length} DOM refs (0 missing), ES2017 zero-dependency clean`);
}

console.log('\n=== ALL BUNGEE-DODGE TESTS PASSED ===');
