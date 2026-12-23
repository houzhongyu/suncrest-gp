// Arcade kart physics: steering, hop-and-drift 3-tier boost charging, shortcuts, collisions, and single-spin hits.

import { DRIFT_TIERS, PHYSICS, TOTAL_LAPS } from './config.js';
import { evaluateShortcutSurface, evaluateTrackFrame, findNearestTrackPoint } from './tracks.js';

export function triggerSingleSpinHit(kart, attackerId = null, sourceKind = 'hazard') {
  if (kart.finished || kart.warpTimer > 0 || kart.invulnTimer > 0 || kart.spinTimer > 0) {
    return false;
  }
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.invulnTimer = 0.85;
    kart.events.push({ type: 'shield_block', sourceKind });
    return false;
  }
  // Exact single 360-degree spinout with clean recovery and post-hit immunity
  kart.spinTimer = PHYSICS.spinDuration;
  kart.spinAngle = 0;
  kart.invulnTimer = PHYSICS.invulnDuration;
  kart.drifting = false;
  kart.driftDir = 0;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  kart.heading = wrapAngle(kart.heading + kart.driftSlip);
  kart.driftSlip = 0;
  kart.boostTimer = kart.boostPower = 0;
  kart.grounded = false;
  kart.speed = Math.min(kart.speed * 0.32, 16.0);
  kart.vy = Math.max(kart.vy, 5.2);
  kart.events.push({ type: 'spin_hit', attackerId, sourceKind });
  return true;
}

export function chargeDriftTurbo(kart, steerInput, dt) {
  const apexCommit = (steerInput * kart.driftDir) > 0.2 ? 1.28 : 0.86;
  kart.driftCharge += dt * apexCommit;
  let newTier = 0;
  for (const spec of DRIFT_TIERS) {
    if (kart.driftCharge >= spec.chargeTime) newTier = spec.tier;
  }
  if (newTier > kart.driftTier) {
    kart.driftTier = newTier;
    kart.events.push({ type: 'drift_tier_up', tier: newTier });
  }
}

export function launchShortcutBoost(kart, shortcut) {
  kart.vy = PHYSICS.rampImpulse;
  kart.grounded = false;
  kart.rampCooldown = 1.4;
  triggerBoost(kart, 1.15, 22.0, 0xfbbf24, 'RAMP BOOST!');
  kart.events.push({ type: 'ramp_jump', name: shortcut.name });
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function createKartState(racer, slotTransform, slotIndex) {
  return {
    id: racer.id,
    name: racer.name,
    number: racer.number,
    racer,
    isPlayer: racer.isPlayer,
    slotIndex,
    // Spatial transform
    x: slotTransform.x,
    y: slotTransform.y,
    z: slotTransform.z,
    vy: 0,
    heading: slotTransform.heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    steerVisual: 0,
    wheelSpin: 0,
    groundY: slotTransform.y,
    grounded: true,
    surface: 'road',       // 'road' | 'curb' | 'offroad' | 'shortcut'
    // Drift state
    drifting: false,
    driftDir: 0,           // -1 left, +1 right
    driftCharge: 0,
    driftTier: 0,
    driftSlip: 0,
    hopLock: false,
    // Boost & power-up state
    boostTimer: 0,
    boostPower: 0,
    boostColor: 0x38bdf8,
    boostLabel: '',
    warpTimer: 0,
    shieldTimer: 0,
    // Hit & single-360 spinout state
    spinTimer: 0,
    spinAngle: 0,
    invulnTimer: 0,
    // Item state
    heldItem: null,
    rouletteTimer: 0,
    roulettePreview: null,
    incomingThreat: null,  // { kind, dist, x, z } for telegraph warning
    // Track progress & stats
    trackT: slotTransform.t,
    prevTrackT: slotTransform.t,
    lateral: slotTransform.lateral,
    lap: 1,
    maxCheckpoint: 0,      // 0..3 quarter-lap checkpoints prevent reverse-lap exploits
    totalProgress: slotTransform.t - 1.0,
    rank: slotIndex + 1,
    finished: false,
    finishTime: null,
    lapStartTime: 0,
    bestLapTime: null,
    lastLapTime: null,
    activeShortcutId: null,
    shortcutsTaken: 0,
    driftBoostsCount: 0,
    itemsHitCount: 0,
    padCooldown: 0,
    rampCooldown: 0,
    wrongWay: false,
    // Event flags consumed by renderer & audio each tick
    events: [],
  };
}

export function triggerBoost(kart, duration, power, colorHex, label = 'BOOST!') {
  kart.boostTimer = Math.max(kart.boostTimer, duration);
  kart.boostPower = Math.max(kart.boostPower, power);
  kart.boostColor = colorHex;
  kart.boostLabel = label;
  kart.speed = Math.max(kart.speed, PHYSICS.maxSpeed * 0.88 + power * 0.45);
  kart.events.push({ type: 'boost', label, colorHex, power });
}

export function stepKartPhysics(kart, control, track, dt, raceTime, racingActive) {
  kart.events.length = 0;

  if (kart.padCooldown > 0) kart.padCooldown = Math.max(0, kart.padCooldown - dt);
  if (kart.rampCooldown > 0) kart.rampCooldown = Math.max(0, kart.rampCooldown - dt);
  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  if (kart.warpTimer > 0) kart.warpTimer = Math.max(0, kart.warpTimer - dt);

  // During countdown, allow revving feedback & grid launch charge without moving forward
  if (!racingActive) {
    kart.steerVisual += (control.steer * 0.5 - kart.steerVisual) * Math.min(1, dt * 10);
    return;
  }

  const throttle = clamp(control.throttle, 0, 1);
  const brake = clamp(control.brake, 0, 1);
  const steerInput = clamp(control.steer, -1, 1);
  const driftHeld = Boolean(control.drift);

  // Update active single-360 spinout (rotates cleanly from 0 -> 2*PI exactly once)
  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    const frac = 1 - kart.spinTimer / PHYSICS.spinDuration;
    // Ease-out cubic so spin starts snappy and settles cleanly facing forward
    const eased = 1 - Math.pow(1 - frac, 2.2);
    kart.spinAngle = eased * Math.PI * 2;

  } else {
    kart.spinAngle = 0;
  }

  const spinning = kart.spinAngle > 0;
  const boosting = kart.boostTimer > 0 || kart.warpTimer > 0;

  if (kart.boostTimer > 0) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.boostTimer <= 0) {
      kart.boostPower = 0;
      kart.boostLabel = '';
    }
  }

  // Hop & Drift state machine
  if (!driftHeld) {
    kart.hopLock = false;
    if (kart.drifting) {
      // Release charged drift boost!
      if (kart.driftTier > 0) {
        const tierSpec = DRIFT_TIERS[kart.driftTier - 1];
        triggerBoost(kart, tierSpec.boostDuration, tierSpec.boostPower, tierSpec.hex, tierSpec.label);
        kart.driftBoostsCount += 1;
        kart.events.push({ type: 'drift_release', tier: kart.driftTier, label: tierSpec.label });
      }
      kart.drifting = false;
      kart.driftDir = 0;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    }
  } else if (!spinning) {
    if (!kart.drifting && !kart.hopLock && kart.grounded) {
      // Crisp hop impulse on initial press
      kart.vy = PHYSICS.hopImpulse;
      kart.grounded = false;
      kart.hopLock = true;
      kart.events.push({ type: 'hop' });
      if (Math.abs(steerInput) > 0.14 && kart.speed >= PHYSICS.driftMinSpeed) {
        kart.drifting = true;
        kart.driftDir = steerInput > 0 ? 1 : -1;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      }
    } else if (!kart.drifting && kart.hopLock && Math.abs(steerInput) > 0.22 && kart.speed >= PHYSICS.driftMinSpeed) {
      // Lock drift mid-hop once player steers into the corner
      kart.drifting = true;
      kart.driftDir = steerInput > 0 ? 1 : -1;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    }
  }

  if (kart.drifting) {
    if (kart.speed < PHYSICS.driftMinSpeed * 0.65 || spinning) {
      kart.drifting = false;
      kart.driftDir = 0;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    } else {
      // Charge builds faster when carving into the apex (rewarding intentional cornering)
      chargeDriftTurbo(kart, steerInput, dt);
    }
  }

  // Steering angular velocity
  const speedRatio = clamp(Math.abs(kart.speed) / PHYSICS.maxSpeed, 0.15, 1.0);
  if (!spinning) {
    if (kart.drifting) {
      // Counter-steering control: steering into drift tightens turn; counter-steering widens arc cleanly
      const sameDir = steerInput * kart.driftDir; // -1..+1
      const rate = sameDir >= 0
        ? PHYSICS.driftSteerBase + (PHYSICS.driftSteerInner - PHYSICS.driftSteerBase) * sameDir
        : PHYSICS.driftSteerBase + (PHYSICS.driftSteerOuter - PHYSICS.driftSteerBase) * (-sameDir);
      const turnRate = -kart.driftDir * rate * (0.72 + 0.28 * speedRatio);
      kart.heading = wrapAngle(kart.heading + turnRate * dt);
    } else {
      const dirSign = kart.speed >= -0.5 ? 1 : -1;
      const turnFactor = 0.65 + 0.35 * (1 - 0.35 * speedRatio);
      kart.heading = wrapAngle(kart.heading - steerInput * PHYSICS.steerRate * turnFactor * dirSign * dt);
    }
  }

  // Slipstream Warp gentle lane-centering assist so comeback warp feels controllable & exhilarating
  if (kart.warpTimer > 0 && !spinning && !kart.activeShortcutId) {
    const aheadFrame = evaluateTrackFrame(track, kart.trackT + 0.025);
    const targetHeading = Math.atan2(aheadFrame.x - kart.x, aheadFrame.z - kart.z);
    const deltaH = wrapAngle(targetHeading - kart.heading);
    kart.heading = wrapAngle(kart.heading + clamp(deltaH, -2.8 * dt, 2.8 * dt));
  }

  // Longitudinal speed integration
  const offroadNow = kart.surface === 'offroad' && !boosting && kart.grounded;
  let maxTop = PHYSICS.maxSpeed;
  if (kart.warpTimer > 0) {
    maxTop += PHYSICS.warpTopBonus;
  } else if (kart.boostTimer > 0) {
    maxTop += Math.max(PHYSICS.boostTopBonus * 0.7, kart.boostPower);
  }
  if (offroadNow) {
    maxTop *= PHYSICS.offroadSpeedScale;
  }

  if (spinning) {
    kart.speed = Math.max(0, kart.speed - 28.0 * dt);
  } else if (kart.warpTimer > 0) {
    kart.speed += (maxTop - kart.speed) * Math.min(1, dt * 6.5);
  } else if (throttle > 0) {
    const accel = kart.boostTimer > 0 ? PHYSICS.accelRate * 1.9 : PHYSICS.accelRate;
    if (kart.speed < maxTop) {
      kart.speed = Math.min(maxTop, kart.speed + accel * throttle * dt);
    } else {
      const decel = offroadNow ? PHYSICS.offroadDrag : PHYSICS.coastDrag * 1.1;
      kart.speed = Math.max(maxTop, kart.speed - decel * dt);
    }
  } else if (brake > 0) {
    if (kart.speed > 1.0) {
      kart.speed = Math.max(0, kart.speed - PHYSICS.brakeRate * brake * dt);
    } else {
      kart.speed = Math.max(-PHYSICS.reverseMaxSpeed, kart.speed - PHYSICS.accelRate * 0.7 * brake * dt);
    }
  } else {
    const drag = offroadNow ? PHYSICS.offroadDrag : PHYSICS.coastDrag;
    if (kart.speed > 0) kart.speed = Math.max(0, kart.speed - drag * dt);
    else if (kart.speed < 0) kart.speed = Math.min(0, kart.speed + drag * dt);
  }

  // Advance horizontal position (travel heading slightly lags chassis visual yaw when drifting)
  const moveHeading = kart.heading;
  const vx = Math.sin(moveHeading) * kart.speed;
  const vz = Math.cos(moveHeading) * kart.speed;
  kart.x += vx * dt;
  kart.z += vz * dt;

  // Evaluate surface against shortcuts first, then main track
  const scHit = evaluateShortcutSurface(track, kart.x, kart.z);
  const nearest = findNearestTrackPoint(track, kart.x, kart.z, kart.trackT);

  const maxOuterWall = track.roadHalfWidth + track.curbWidth + track.shoulderWidth;
  let targetGroundY = nearest.groundY;
  let effectiveT = nearest.t;

  if (scHit && (scHit.onDeck || kart.activeShortcutId === scHit.shortcut.id)) {
    kart.surface = 'shortcut';
    if (scHit.u > 0.10 && scHit.u < 0.94 && !spinning) {
      const delta = wrapAngle(Math.atan2(scHit.tx, scHit.tz) - kart.heading);
      kart.heading += delta * Math.min(1, dt * (kart.grounded ? 3.8 : 2));
    }
    targetGroundY = scHit.groundY;
    effectiveT = scHit.mappedT;
    if (kart.activeShortcutId !== scHit.shortcut.id && scHit.u > 0.12 && scHit.u < 0.85) {
      kart.activeShortcutId = scHit.shortcut.id;
      kart.shortcutsTaken += 1;
      kart.events.push({ type: 'shortcut', name: scHit.shortcut.name });
    }
    // Launch off Timber Pier / Viaduct jump ramp!
    if (scHit.isRamp && !spinning && kart.grounded && kart.rampCooldown <= 0 && kart.speed > 26) {
      launchShortcutBoost(kart, scHit.shortcut);
    }
    // Soft deck side rails on elevated pier so karts don't drop into ocean accidentally
    if (scHit.shortcut.kind === 'pier' && scHit.u > 0.09 && scHit.u < 0.93 && Math.abs(scHit.lateral) > scHit.shortcut.halfWidth - 0.6) {
      const clampedLat = clamp(scHit.lateral, -(scHit.shortcut.halfWidth - 0.6), scHit.shortcut.halfWidth - 0.6);
      const corr = clampedLat - scHit.lateral;
      kart.x += scHit.rx * corr;
      kart.z += scHit.rz * corr;
      kart.speed *= 0.94;
    }
  } else {
    if (kart.activeShortcutId && (!scHit || scHit.u > 0.92 || scHit.u < 0.05)) {
      kart.activeShortcutId = null;
    }
    const absLat = Math.abs(nearest.lateral);
    if (absLat <= track.roadHalfWidth) {
      kart.surface = 'road';
    } else if (absLat <= track.roadHalfWidth + track.curbWidth) {
      kart.surface = 'curb';
    } else {
      kart.surface = 'offroad';
    }

    // Enforce smooth outer safety barrier unless kart is transitioning onto a shortcut entry/exit
    const nearShortcutZone = scHit !== null;
    if (!nearShortcutZone && absLat > maxOuterWall) {
      const sign = nearest.lateral > 0 ? 1 : -1;
      const clampedLat = sign * maxOuterWall;
      kart.x = nearest.frame.x + nearest.frame.rx * (clampedLat - sign * 0.28);
      kart.z = nearest.frame.z + nearest.frame.rz * (clampedLat - sign * 0.28);
      kart.speed = Math.max(12.0, kart.speed * (1 - PHYSICS.wallRestitution * 0.45));
      // Gently align heading along track tangent on guardrail brush so walls never feel sticky
      const wallHeading = nearest.frame.heading;
      const diff = wrapAngle(wallHeading - kart.heading);
      if (!spinning) kart.heading = wrapAngle(kart.heading + diff * 0.52 + sign * 0.09);
      kart.events.push({ type: 'wall_scrape' });
    }
  }

  // Vertical motion (hop, jump ramp, elevation tracking)
  kart.groundY = targetGroundY;
  if (!kart.grounded || kart.y > targetGroundY + 0.08) {
    kart.vy -= PHYSICS.gravity * dt;
    kart.y += kart.vy * dt;
    if (kart.y <= targetGroundY) {
      kart.y = targetGroundY;
      if (kart.vy < -6) {
        kart.events.push({ type: 'land' });
      }
      kart.vy = 0;
      kart.grounded = true;
    }
  } else {
    kart.y = targetGroundY;
    kart.vy = 0;
    kart.grounded = true;
  }

  // Check boost chevron pads
  if (!spinning && kart.padCooldown <= 0 && kart.grounded) {
    for (const pad of track.boostPadWorld) {
      const dx = kart.x - pad.x;
      const dz = kart.z - pad.z;
      const along = dx * pad.tx + dz * pad.tz;
      const across = dx * pad.rx + dz * pad.rz;
      if (Math.abs(along) <= pad.length * 0.55 && Math.abs(across) <= pad.width * 0.62) {
        kart.padCooldown = 0.65;
        triggerBoost(kart, 1.2, 24.0, 0x22d3ee, 'BOOST PAD!');
        break;
      }
    }
  }

  // Smooth visual steering, drift slip angle, wheel rotation, and pitch/roll
  const targetSlip = kart.drifting ? -kart.driftDir * PHYSICS.driftSlipVisual : 0;
  kart.driftSlip += (targetSlip - kart.driftSlip) * Math.min(1, dt * 11);
  kart.steerVisual += (steerInput - kart.steerVisual) * Math.min(1, dt * 12);
  kart.wheelSpin += (kart.speed * dt) / 0.45;
  const targetPitch = kart.grounded ? -nearest.frame.ty * 0.65 : clamp(-kart.vy * 0.022, -0.28, 0.32);
  kart.pitch += (targetPitch - kart.pitch) * Math.min(1, dt * 10);
  const targetRoll = (kart.drifting ? kart.driftDir * 0.105 : steerInput * 0.06) + nearest.frame.bank;
  kart.roll += (targetRoll - kart.roll) * Math.min(1, dt * 10);

  // Wrong-way detection
  const headingDot = Math.sin(kart.heading) * nearest.frame.tx + Math.cos(kart.heading) * nearest.frame.tz;
  kart.wrongWay = !kart.activeShortcutId && kart.speed > 10 && headingDot < -0.35;

  // Checkpoint and lap progression (cleanly supports shortcut jumps too!)
  const prevT = kart.trackT;
  kart.prevTrackT = prevT;
  kart.trackT = effectiveT;
  kart.lateral = nearest.lateral;

  if (effectiveT >= 0.20 && effectiveT < 0.50 && kart.maxCheckpoint === 0) kart.maxCheckpoint = 1;
  if (effectiveT >= 0.48 && effectiveT < 0.78 && kart.maxCheckpoint >= 1) kart.maxCheckpoint = Math.max(kart.maxCheckpoint, 2);
  if (effectiveT >= 0.74 && kart.maxCheckpoint >= 2) kart.maxCheckpoint = Math.max(kart.maxCheckpoint, 3);

  // Detect forward crossing of Start/Finish line (t=0)
  if (prevT > 0.82 && effectiveT < 0.18 && kart.maxCheckpoint >= 3) {
    const lapDur = raceTime - kart.lapStartTime;
    kart.lastLapTime = lapDur;
    if (kart.bestLapTime === null || lapDur < kart.bestLapTime) {
      kart.bestLapTime = lapDur;
    }
    kart.lapStartTime = raceTime;
    kart.maxCheckpoint = 0;

    if (!kart.finished) {
      if (kart.lap >= TOTAL_LAPS) {
        kart.finished = true;
        kart.finishTime = raceTime;
        kart.events.push({ type: 'finish', rank: kart.rank, finishTime: raceTime });
      } else {
        kart.lap += 1;
        kart.events.push({ type: 'lap_complete', lap: kart.lap, lapTime: lapDur });
      }
    }
  }

  // Continuous monotonic race progress for live 1st..6th ranking
  let lapOffset = kart.lap - 1;
  if (kart.finished) {
    kart.totalProgress = TOTAL_LAPS + 10.0 - (kart.finishTime ?? raceTime) * 0.001;
  } else {
    // Handle start grid slot (t ~ 0.96 before crossing start line on lap 1)
    if (kart.maxCheckpoint === 0 && effectiveT > 0.75) {
      kart.totalProgress = lapOffset + effectiveT - 1;
    } else {
      kart.totalProgress = lapOffset + effectiveT;
    }
  }
}

export function resolveKartCollisions(karts) {
  const minDist = PHYSICS.kartRadius * 2.05;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      if (Math.abs(a.y - b.y) > 2.4) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const nz = dz / dist;
        const push = (minDist - dist) * 0.52;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;

        // Shielded or warping kart knocks rival outward with a crisp bump
        if ((a.shieldTimer > 0 || a.warpTimer > 0) && b.shieldTimer <= 0 && b.warpTimer <= 0) {
          b.x += nx * 1.1;
          b.z += nz * 1.1;
          b.speed *= 0.84;
          a.events.push({ type: 'bump', other: b.id });
        } else if ((b.shieldTimer > 0 || b.warpTimer > 0) && a.shieldTimer <= 0 && a.warpTimer <= 0) {
          a.x -= nx * 1.1;
          a.z -= nz * 1.1;
          a.speed *= 0.84;
          b.events.push({ type: 'bump', other: a.id });
        } else {
          const avg = (a.speed + b.speed) * 0.5;
          a.speed = a.speed * 0.75 + avg * 0.22;
          b.speed = b.speed * 0.75 + avg * 0.22;
        }
      }
    }
  }
}
