// Competitive rival kart AI: apex-hugging racing lines, corner drifting, hazard dodging, shortcut attempts, and item tactics.

import { evaluateTrackFrame } from './tracks.js';
import { activateHeldItem } from './items.js';

export function aimRacingLine(kart, track, meters) {
  return evaluateTrackFrame(track, kart.trackT + meters / track.totalLength);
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

export function createAiDrivers(karts) {
  const drivers = new Map();
  for (const k of karts) {
    drivers.set(k.id, {
      laneOffset: k.racer.preferredLane * 6.5,
      laneSwitchTimer: 1.5 + k.slotIndex * 0.6,
      itemHoldDelay: 1.2 + k.slotIndex * 0.35,
      activeShortcut: null,
      shortcutStepIdx: 0,
      lastDecision: null,
    });
  }
  return drivers;
}

export function computeAiControl(kart, driver, track, itemSystem, karts, playerKart, dt, rng) {
  driver.laneSwitchTimer -= dt;
  if (driver.laneSwitchTimer <= 0) {
    driver.laneSwitchTimer = 2.2 + rng() * 2.5;
    driver.laneOffset = (kart.racer.preferredLane + (rng() - 0.5) * 0.35) * 6.4;
  }

  // Decide whether to enter an upcoming shortcut when boosting or skilled
  if (!driver.activeShortcut) {
    for (const sc of track.shortcuts) {
      const deltaT = sc.entryT - kart.trackT;
      const decision = sc.id + kart.lap;
      if (deltaT > 0.002 && deltaT < 0.036 && driver.lastDecision !== decision) {
        driver.lastDecision = decision;
        const wantsShortcut = (kart.boostTimer > 0.2 || kart.heldItem === 'TURBO_CELL' || rng() < 0.26 * kart.racer.aggression);
        if (wantsShortcut) {
          driver.activeShortcut = sc;
          driver.shortcutStepIdx = 0;
          if (kart.heldItem === 'TURBO_CELL' && kart.rouletteTimer <= 0) {
            activateHeldItem(itemSystem, kart, karts, track);
          }
          break;
        }
      }
    }
  }

  let targetX;
  let targetZ;
  let upcomingCurvature = 0;

  // A missed fork must not keep steering the kart into the outside wall.
  if (driver.activeShortcut && !kart.activeShortcutId &&
      (kart.trackT > driver.activeShortcut.entryT + 0.026 ||
       kart.events.some(e => e.type === 'wall_scrape'))) {
    driver.activeShortcut = null;
  }
  if (driver.activeShortcut) {
    const samples = driver.activeShortcut.samples;
    while (driver.shortcutStepIdx < samples.length - 1) {
      const s = samples[driver.shortcutStepIdx];
      if (Math.hypot(s.x - kart.x, s.z - kart.z) < 14 || (kart.x-s.x)*s.tx + (kart.z-s.z)*s.tz > 0) {
        driver.shortcutStepIdx += 1;
      } else {
        break;
      }
    }
    const aimIdx = Math.min(samples.length - 1, driver.shortcutStepIdx + 4);
    targetX = samples[aimIdx].x;
    targetZ = samples[aimIdx].z;
    if (driver.shortcutStepIdx >= samples.length - 4 || kart.trackT > driver.activeShortcut.exitT + 0.01) {
      driver.activeShortcut = null;
    }
  } else {
    // Look ahead along the main track spline, biasing toward the inside apex of upcoming bends
    const lookFrame = aimRacingLine(kart, track, 14 + kart.speed * 0.18);
    const farFrame = aimRacingLine(kart, track, 38);
    upcomingCurvature = farFrame.curvature;

    // Apex bias: hug inside of sharp corners for faster racing lines
    const apexOffset = clamp(-upcomingCurvature * 22.0, -5.8, 5.8);
    let desiredOffset = clamp(driver.laneOffset * 0.55 + apexOffset * 0.65, -track.roadHalfWidth + 2.3, track.roadHalfWidth - 2.3);

    // Dodge Flare Mines sitting near our line
    for (const mine of itemSystem.mines) {
      const dist = Math.hypot(mine.x - kart.x, mine.z - kart.z);
      if (dist < 28) {
        const mineLat = (mine.x - lookFrame.x) * lookFrame.rx + (mine.z - lookFrame.z) * lookFrame.rz;
        if (Math.abs(mineLat - desiredOffset) < 4.5) {
          desiredOffset += mineLat > 0 ? -5.5 : 5.5;
          desiredOffset = clamp(desiredOffset, -track.roadHalfWidth + 2.0, track.roadHalfWidth - 2.0);
        }
      }
    }

    targetX = lookFrame.x + lookFrame.rx * desiredOffset;
    targetZ = lookFrame.z + lookFrame.rz * desiredOffset;
  }

  const desiredHeading = Math.atan2(targetX - kart.x, targetZ - kart.z);
  const angleError = wrapAngle(desiredHeading - kart.heading);

  // Remember steering convention: negative steer turns left (+heading), positive steer turns right (-heading)
  const steer = clamp(-angleError * 3.2, -1, 1);

  // Engage real corner drifts on sustained bends!
  const shouldDrift = !driver.activeShortcut &&
    Math.abs(upcomingCurvature) > 0.14 &&
    Math.abs(angleError) > 0.16 &&
    kart.speed > 36 &&
    kart.driftCharge < 1.55;

  // Fair rubber-band pacing keeps packs tight and exciting while letting skilled players win cleanly
  let pace = kart.racer.skill;
  if (playerKart && !kart.isPlayer && !playerKart.finished) {
    const gap = kart.totalProgress - playerKart.totalProgress;
    if (gap > 0.14) {
      pace *= 0.90; // Slight breather if AI gets far ahead
    } else if (gap < -0.18) {
      pace *= 1.05; // Gentle catch-up for pack racing
    }
  }
  const limit = 64 * pace - Math.max(0, Math.abs(upcomingCurvature) - 0.24) * 27;
  const throttle = kart.speed > limit && !kart.boostTimer ? 0 : clamp(pace, 0.72, 1);

  // Tactical item usage
  if (kart.heldItem && kart.rouletteTimer <= 0) {
    driver.itemHoldDelay -= dt;
    const defensiveTrigger = kart.incomingThreat && (kart.heldItem === 'AEGIS_DOME' || kart.heldItem === 'FLARE_MINE');
    if (defensiveTrigger || driver.itemHoldDelay <= 0) {
      activateHeldItem(itemSystem, kart, karts, track);
      driver.itemHoldDelay = 1.6 + rng() * 2.2;
    }
  }

  return {
    throttle,
    brake: 0,
    steer,
    drift: shouldDrift,
    useItem: false,
  };
}
