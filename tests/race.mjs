import { captureRaceMoment } from '../game/src/moments.js';
import assert from 'node:assert/strict';
import { createRaceSimulation } from '../game/src/race.js';
import { TRACK_DEFINITIONS } from '../game/src/tracks.js';
import { stepKartPhysics, triggerSingleSpinHit, chargeDriftTurbo } from '../game/src/physics.js';
import { activateHeldItem, stepItemSystem } from '../game/src/items.js';
import { computeAiControl } from '../game/src/ai.js';
import { FIXED_DT as dt } from '../game/src/config.js';

const input = { throttle:1, brake:0, steer:0, drift:false };
const { playerKart:p, track, karts, itemSystem } = createRaceSimulation().state;
p.driftDir = 1;
p.drifting = true;
for (const [ticks, tier] of [[26,1],[36,2],[41,3]]) {
  for (let i=0;i<ticks;i++) chargeDriftTurbo(p,1,dt);
  assert.equal(p.driftTier,tier);
}
stepKartPhysics(p,input,track,dt,0,true);
assert.equal(p.driftBoostsCount,1);
assert.ok(p.boostTimer > 0);
assert.ok(triggerSingleSpinHit(p));
let angle = 0, ticks = 0;
while (p.spinTimer > 0) {
  stepKartPhysics(p,input,track,dt,0,true);
  assert.ok(p.spinAngle >= angle);
  angle = p.spinAngle;
  assert.equal(triggerSingleSpinHit(p),false);
  assert.ok(++ticks < 60);
}
assert.equal(angle, 2*Math.PI);
assert.ok(p.invulnTimer > 0);
const rival=karts[4];
rival.shieldTimer=1;
p.heldItem='SHOCKWAVE';
activateHeldItem(itemSystem,p,karts,track);
for(let i=0;i<22;i++) stepItemSystem(itemSystem,karts,track,dt);
assert.equal(rival.incomingThreat.kind,'SHOCKWAVE');
assert.equal(rival.spinTimer,0);
for(let i=0;i<55;i++) stepItemSystem(itemSystem,karts,track,dt);
assert.equal(rival.shieldTimer,0);
assert.equal(rival.spinTimer,0);
assert.ok(p.itemsHitCount > 0);
assert.equal(itemSystem.waves.length,0);

for (const def of TRACK_DEFINITIONS) {
  const results = [];
  for (let seed=1; seed <= 12; seed++) {
    const sim = createRaceSimulation(def.id,seed);
    const s = sim.state, player = s.playerKart;
    sim.startCountdown();
    for (let i=0; i<60*125 && !s.karts.every(k=>k.finished); i++) {
      const ctrl = s.mode==='racing'
        ? computeAiControl(player,s.aiDrivers.get(player.id),s.track,s.itemSystem,s.karts,player,dt,s.rng)
        : input;
      sim.step(ctrl);
    }
    const stuck = s.karts.filter(k=>!k.finished);
    assert.deepEqual(stuck.map(k => [def.id, seed, k.id, k.lap, k.trackT, k.surface]),[]);
    assert.equal(s.mode, 'finished');
    assert.ok(s.karts.every(k=>k.lap===3 && k.finishTime>30 && k.bestLapTime>10));
    assert.equal(new Set(s.karts.map(k=>k.rank)).size, 6);
    results.push([player.rank, player.finishTime, player.shortcutsTaken]);
  }
  console.log(JSON.stringify({track:def.id,races:results.length,finishers:results.length*6,
    wins:results.filter(r=>r[0]===1).length, bestTime:Math.min(...results.map(r=>r[1])), shortcuts:results.reduce((n,r)=>n+r[2],0)}));
}

// A full-throttle countdown must never miss its launch due to an extra fixed tick.
const launch = createRaceSimulation();
launch.startCountdown();
while (launch.state.mode === 'countdown') launch.step(input);
assert.ok(launch.state.playerKart.boostTimer > 0);
launch.state.mode='paused';
launch.step(input);
assert.equal(launch.state.raceTime, 0);

// A point-blank seeker warns for the fuse duration and can still turn onto its target.
const pack = createRaceSimulation().state;
const owner = pack.playerKart, target = pack.karts[4];
const duel = [owner, target];
owner.heldItem='SEEKER_BOLT';
assert.ok(activateHeldItem(pack.itemSystem,owner,duel,pack.track));
for (let i=0;i<17;i++) stepItemSystem(pack.itemSystem,duel,pack.track,dt);
assert.equal(target.incomingThreat.kind,'SEEKER_BOLT');
assert.equal(target.spinTimer,0);
for (let i=0;i<30;i++) stepItemSystem(pack.itemSystem,duel,pack.track,dt);
assert.ok(target.spinTimer>0);

for (const name of ['grid','action','shortcut','finish']) {
  const sim = createRaceSimulation('solstice-bay',name==='finish'?9:2026);
  let callout = '';
  captureRaceMoment(name,sim,{stampSkidPair(){}},{showCallout(text){callout=text;}});
  const {mode,karts,playerKart:k,itemSystem:items} = sim.state;
  if (name==='grid') {
    assert.equal(mode,'countdown');
    assert.equal(new Set(karts.map(v=>v.racer.bodyHex)).size,6);
  } else if (name==='action') {
    assert.deepEqual([k.lap,k.rank,k.driftTier,k.heldItem],[2,2,2,'SEEKER_BOLT']);
    assert.ok(k.boostTimer>0 && karts[0].spinTimer>0);
  } else if (name==='shortcut') {
    assert.match(callout,/P4 → P3/);
    assert.ok(k.activeShortcutId && !k.grounded && k.boostTimer>0);
    assert.ok(items.waves.length && karts.some(v=>v.spinTimer>0));
  } else {
    assert.equal(mode,'finished');
    assert.equal(k.rank,1);
    assert.ok(karts.every(v=>v.finished && v.finishTime>=k.finishTime));
  }
}
console.log('Verified launch, pause, seeker warning, drift, spin, shield and all four photo states.');
