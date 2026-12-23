// Comeback item boxes, rank-weighted item roulette, Seeker Bolts, Flare Mines, Aegis Dome, and Slipstream Warp.

import { ITEM_TYPES, ITEM_WEIGHTS_BY_RANK } from './config.js';
import { evaluateTrackFrame } from './tracks.js';
import { triggerBoost, triggerSingleSpinHit } from './physics.js';

export function rollComebackItemForRank(rank, rng) {
  const table = ITEM_WEIGHTS_BY_RANK[Math.min(6, Math.max(1, rank))] ?? ITEM_WEIGHTS_BY_RANK[3];
  let total = 0;
  for (const [, w] of table) total += w;
  let pick = rng() * total;
  for (const [id, w] of table) {
    pick -= w;
    if (pick <= 0) return id;
  }
  return table[0][0];
}

export function stepShockwaveWarnings(system, karts, dt) {
  for (const wave of system.waves) {
    const owner = karts.find(k => k.id === wave.ownerId);
    wave.age += dt;
    wave.x = owner.x;
    wave.z = owner.z;
    wave.y = owner.groundY + 0.45;
    wave.radius = Math.max(0, wave.age - 0.42) * 34;
    for (const rival of karts) {
      if (rival === owner || rival.finished || wave.touched.has(rival.id)) continue;
      const d = Math.hypot(rival.x - wave.x, rival.z - wave.z);
      if (d > 22) continue;
      rival.incomingThreat = { kind: 'SHOCKWAVE', dist: d, x: wave.x, z: wave.z };
      if (wave.radius > 0 && d <= wave.radius + 1.4) {
        wave.touched.add(rival.id);
        if (triggerSingleSpinHit(rival, owner.id, 'SHOCKWAVE')) owner.itemsHitCount++;
        system.bursts.push({ x:rival.x, y:rival.y+0.6, z:rival.z,
          colorHex: 0xffba00, age:0, duration:0.55 });
      }
    }
  }
  system.waves = system.waves.filter(w => w.radius < 22);
}

const ITEM_KEYS = Object.keys(ITEM_TYPES);

export function createItemSystem(track, rng) {
  return {
    rng,
    boxes: track.itemBoxSpecs.map((spec) => ({
      ...spec,
      active: true,
      respawnTimer: 0,
      phase: spec.id * 0.75,
    })),
    waves: [],
    bolts: [],       // Homing Seeker Bolts racing along track with lock-on telegraph
    mines: [],       // Deployed Flare Mines with visible pulsing hazard rings
    bursts: [],      // Short-lived visual burst events for renderer
    nextEntityId: 1,
  };
}

export function activateHeldItem(itemSystem, kart, karts, track) {
  if (!kart.heldItem || kart.rouletteTimer > 0 || kart.spinTimer > 0) return false;
  const itemId = kart.heldItem;
  kart.heldItem = null;

  if (itemId === 'SHOCKWAVE') {
    itemSystem.waves.push({ ownerId:kart.id, age:0, radius:0, touched:new Set(),
      x:kart.x, y:kart.groundY+0.45, z:kart.z });
    triggerBoost(kart, 1.9, 26, ITEM_TYPES.SHOCKWAVE.hex, 'SHOCKWAVE!');
    kart.events.push({ type:'item_use', itemId });
    return true;
  }

  if (itemId === 'TURBO_CELL') {
    triggerBoost(kart, 1.85, 29.0, ITEM_TYPES.TURBO_CELL.hex, 'TURBO CELL!');
    kart.events.push({ type: 'item_use', itemId });
    return true;
  }

  if (itemId === 'AEGIS_DOME') {
    kart.shieldTimer = 7.5;
    kart.events.push({ type: 'item_use', itemId });
    return true;
  }

  if (itemId === 'SLIPSTREAM_WARP') {
    kart.warpTimer = 3.4;
    kart.invulnTimer = Math.max(kart.invulnTimer, 3.6);
    triggerBoost(kart, 3.4, 34.0, ITEM_TYPES.SLIPSTREAM_WARP.hex, 'SLIPSTREAM WARP!');
    kart.events.push({ type: 'item_use', itemId });
    return true;
  }

  if (itemId === 'FLARE_MINE') {
    const dropDist = 4.6;
    const mx = kart.x - Math.sin(kart.heading) * dropDist;
    const mz = kart.z - Math.cos(kart.heading) * dropDist;
    itemSystem.mines.push({
      id: itemSystem.nextEntityId++,
      ownerId: kart.id,
      x: mx,
      y: kart.groundY + 0.55,
      z: mz,
      radius: 2.3,
      telegraphRadius: 3.8,
      armDelay: 0.45,
      life: 24.0,
      pulse: 0,
    });
    kart.events.push({ type: 'item_use', itemId });
    return true;
  }

  if (itemId === 'SEEKER_BOLT') {
    // Pick target: racer immediately ahead in race standings (or leader if player is 2nd, or 2nd if 1st)
    const sorted = [...karts].sort((a, b) => a.rank - b.rank);
    const myPos = sorted.findIndex((k) => k.id === kart.id);
    const target = myPos > 0 ? sorted[myPos - 1] : sorted[1];
    const startX = kart.x + Math.sin(kart.heading) * 3.8;
    const startZ = kart.z + Math.cos(kart.heading) * 3.8;

    itemSystem.bolts.push({
      id: itemSystem.nextEntityId++,
      ownerId: kart.id,
      targetId: target ? target.id : null,
      x: startX,
      y: kart.y + 1.15,
      z: startZ,
      heading: kart.heading,
      trackT: (kart.trackT + 0.004) % 1,
      lateral: kart.lateral,
      speed: 98.0,
      life: 6.5,
      fuse: 0.30,
      locked: false,
      distToTarget: 999,
    });
    kart.events.push({ type: 'item_use', itemId });
    return true;
  }

  return false;
}

export function stepItemSystem(itemSystem, karts, track, dt) {
  // Decay visual bursts
  for (let i = itemSystem.bursts.length - 1; i >= 0; i--) {
    itemSystem.bursts[i].age += dt;
    if (itemSystem.bursts[i].age >= itemSystem.bursts[i].duration) {
      itemSystem.bursts.splice(i, 1);
    }
  }

  // Clear per-tick incoming threat telegraphs before recomputing
  for (const k of karts) {
    k.incomingThreat = null;
  }

  stepShockwaveWarnings(itemSystem, karts, dt);

  // Respawn & check pickup on floating Item Prisms
  for (const box of itemSystem.boxes) {
    box.phase += dt * 2.4;
    if (!box.active) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) {
        box.active = true;
      }
      continue;
    }
    for (const k of karts) {
      if (k.finished || k.heldItem || k.rouletteTimer > 0) continue;
      const dx = k.x - box.x;
      const dz = k.z - box.z;
      const dy = Math.abs(k.y + 0.9 - box.y);
      if (dx * dx + dz * dz <= 3.1 * 3.1 && dy <= 3.0) {
        box.active = false;
        box.respawnTimer = 4.5;
        itemSystem.bursts.push({
          x: box.x,
          y: box.y,
          z: box.z,
          colorHex: 0x38bdf8,
          age: 0,
          duration: 0.45,
        });
        if (!k.heldItem && k.rouletteTimer <= 0) {
          k.rouletteTimer = 0.78;
          k.heldItem = rollComebackItemForRank(k.rank, itemSystem.rng);
          k.roulettePreview = ITEM_KEYS[Math.floor(itemSystem.rng() * ITEM_KEYS.length)];
          k.events.push({ type: 'item_pickup' });
        }
        break;
      }
    }
  }

  // Update item roulette animation per kart
  for (const k of karts) {
    if (k.rouletteTimer > 0) {
      k.rouletteTimer = Math.max(0, k.rouletteTimer - dt);
      const cycleIdx = Math.floor(k.rouletteTimer * 18) % ITEM_KEYS.length;
      k.roulettePreview = ITEM_KEYS[cycleIdx];
      if (k.rouletteTimer <= 0) {
        k.roulettePreview = k.heldItem;
        k.events.push({ type: 'item_ready', itemId: k.heldItem });
      }
    }
  }

  // Update Flare Mines (clear ground hazard rings + collision)
  for (let i = itemSystem.mines.length - 1; i >= 0; i--) {
    const mine = itemSystem.mines[i];
    mine.life -= dt;
    mine.pulse += dt * 5.2;
    if (mine.armDelay > 0) mine.armDelay = Math.max(0, mine.armDelay - dt);
    if (mine.life <= 0) {
      itemSystem.mines.splice(i, 1);
      continue;
    }
    let exploded = false;
    for (const k of karts) {
      if (mine.armDelay > 0 && k.id === mine.ownerId) continue;
      const d = Math.hypot(k.x - mine.x, k.z - mine.z);
      if (d < 36 && !k.incomingThreat) {
        // Warn kart ahead if mine is directly in front of them
        const fx = Math.sin(k.heading);
        const fz = Math.cos(k.heading);
        const dot = ((mine.x - k.x) * fx + (mine.z - k.z) * fz) / (d || 1);
        if (dot > 0.78) {
          k.incomingThreat = { kind: 'MINE', dist: d, x: mine.x, z: mine.z };
        }
      }
      if (mine.armDelay <= 0 && d <= mine.radius && Math.abs(k.y - mine.y) < 2.2) {
        const hit = triggerSingleSpinHit(k, mine.ownerId, 'FLARE_MINE');
        if (hit) {
          const owner = karts.find((r) => r.id === mine.ownerId);
          if (owner) owner.itemsHitCount += 1;
        }
        itemSystem.bursts.push({
          x: mine.x,
          y: mine.y + 0.5,
          z: mine.z,
          colorHex: ITEM_TYPES.FLARE_MINE.hex,
          age: 0,
          duration: 0.55,
        });
        exploded = true;
        break;
      }
    }
    if (exploded) {
      itemSystem.mines.splice(i, 1);
    }
  }

  // Update Seeker Bolts (spline tracking + smooth terminal lock-on + clear warning telegraph)
  for (let i = itemSystem.bolts.length - 1; i >= 0; i--) {
    const bolt = itemSystem.bolts[i];
    bolt.life -= dt;
    bolt.fuse = Math.max(0, bolt.fuse - dt);
    if (bolt.life <= 0) {
      itemSystem.bolts.splice(i, 1);
      continue;
    }

    const target = karts.find((k) => k.id === bolt.targetId);
    const distToTarget = target ? Math.hypot(target.x - bolt.x, target.z - bolt.z) : 999;
    bolt.distToTarget = distToTarget;

    if (target && distToTarget < 68) {
      bolt.locked = true;
      target.incomingThreat = {
        kind: 'SEEKER_BOLT',
        dist: distToTarget,
        x: bolt.x,
        z: bolt.z,
      };
      // Give even a point-blank target time to counter with a mine or shield.
      if (bolt.fuse > 0 && distToTarget < 26) {
        bolt.x += Math.sin(bolt.heading) * Math.min(target.speed, 58) * dt;
        bolt.z += Math.cos(bolt.heading) * Math.min(target.speed, 58) * dt;
        continue;
      }
      // Smooth homing steering directly onto target kart
      const desiredHeading = Math.atan2(target.x - bolt.x, target.z - bolt.z);
      let diff = desiredHeading - bolt.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Tighten the turning radius near a slower rival so the bolt cannot orbit them.
      const turn = dt * Math.max(7.5, 2 * bolt.speed / Math.max(1, distToTarget));
      bolt.heading += Math.max(-turn, Math.min(turn, diff));
      bolt.x += Math.sin(bolt.heading) * bolt.speed * dt;
      bolt.z += Math.cos(bolt.heading) * bolt.speed * dt;
      bolt.y += (target.y + 1.15 - bolt.y) * Math.min(1, dt * 8);
    } else {
      // Follow main track spline forward swiftly until entering lock-on cone
      bolt.trackT = (bolt.trackT + (bolt.speed * dt) / track.totalLength) % 1;
      bolt.lateral *= Math.max(0, 1 - dt * 2.5);
      const frame = evaluateTrackFrame(track, bolt.trackT);
      const nx = frame.x + frame.rx * bolt.lateral;
      const nz = frame.z + frame.rz * bolt.lateral;
      bolt.heading = Math.atan2(nx - bolt.x, nz - bolt.z);
      bolt.x = nx;
      bolt.z = nz;
      bolt.y = frame.y + 1.15;
    }

    // Intercept check against Flare Mines (a mine dropped behind can block a Seeker Bolt!)
    let destroyed = false;
    for (let m = itemSystem.mines.length - 1; m >= 0; m--) {
      const mine = itemSystem.mines[m];
      if (Math.hypot(mine.x - bolt.x, mine.z - bolt.z) < 2.8) {
        itemSystem.mines.splice(m, 1);
        itemSystem.bursts.push({
          x: bolt.x,
          y: bolt.y,
          z: bolt.z,
          colorHex: 0x06b6d4,
          age: 0,
          duration: 0.5,
        });
        destroyed = true;
        break;
      }
    }
    if (destroyed) {
      itemSystem.bolts.splice(i, 1);
      continue;
    }

    // Hit check against karts
    for (const k of karts) {
      if (k.id === bolt.ownerId || bolt.fuse > 0) continue;
      if (Math.hypot(k.x - bolt.x, k.z - bolt.z) <= 2.35 && Math.abs(k.y + 1.0 - bolt.y) <= 2.8) {
        const hit = triggerSingleSpinHit(k, bolt.ownerId, 'SEEKER_BOLT');
        if (hit) {
          const owner = karts.find((r) => r.id === bolt.ownerId);
          if (owner) owner.itemsHitCount += 1;
        }
        itemSystem.bursts.push({
          x: bolt.x,
          y: bolt.y,
          z: bolt.z,
          colorHex: ITEM_TYPES.SEEKER_BOLT.hex,
          age: 0,
          duration: 0.55,
        });
        destroyed = true;
        break;
      }
    }
    if (destroyed) {
      itemSystem.bolts.splice(i, 1);
    }
  }
}
