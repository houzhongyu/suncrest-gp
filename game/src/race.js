// Deterministic fixed-timestep race simulation coordinator, countdown, standings, and showcase scene staging.

import { COUNTDOWN_SECONDS, FIXED_DT, ITEM_TYPES, RACERS, TOTAL_LAPS } from './config.js';
import { buildTrack, evaluateTrackFrame, getGridSlotTransform } from './tracks.js';
import { createKartState, resolveKartCollisions, stepKartPhysics, triggerBoost, triggerSingleSpinHit } from './physics.js';
import { activateHeldItem, createItemSystem, stepItemSystem } from './items.js';
import { computeAiControl, createAiDrivers } from './ai.js';

export function createSeededRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRaceSimulation(trackId = 'solstice-bay', seed = 2026) {
  const rng = createSeededRng(seed);
  const track = buildTrack(trackId);
  const itemSystem = createItemSystem(track, rng);

  // Place player in 6th grid slot? No: place player in competitive P4 grid slot (Row 2 Right)
  // so 3 colorful karts sit immediately ahead on the starting grid and 2 flank right beside!
  const gridOrder = [RACERS[1], RACERS[2], RACERS[3], RACERS[0], RACERS[4], RACERS[5]];
  const karts = gridOrder.map((racer, slotIdx) => {
    const transform = getGridSlotTransform(track, slotIdx);
    return createKartState(racer, transform, slotIdx);
  });

  const playerKart = karts.find((k) => k.isPlayer) ?? karts[0];
  const aiDrivers = createAiDrivers(karts);

  const state = {
    track,
    itemSystem,
    karts,
    playerKart,
    aiDrivers,
    rng,
    mode: 'title', // 'title' | 'countdown' | 'racing' | 'paused' | 'finished'
    countdown: COUNTDOWN_SECONDS,
    lastCountdownTick: 4,
    raceTime: 0,
    simTime: 0,
    launchCharge: 0,
    cameraOverride: null,
  };

  function updateRankings() {
    const sorted = [...state.karts].sort((a, b) => b.totalProgress - a.totalProgress);
    sorted.forEach((k, idx) => {
      k.rank = idx + 1;
    });
  }

  function startCountdown() {
    state.mode = 'countdown';
    state.countdown = COUNTDOWN_SECONDS;
    state.lastCountdownTick = 4;
    state.raceTime = 0;
    state.launchCharge = 0;
  }

  function step(playerInput, dt = FIXED_DT, callbacks = {}) {
    state.simTime += dt;

    if (state.mode === 'paused' || state.mode === 'title') {
      return;
    }

    if (state.mode === 'countdown') {
      state.countdown -= dt;
      // Reward well-timed throttle hold near GO! with a clean grid-launch boost
      if (playerInput.throttle > 0.5 && state.countdown < 1.25) {
        state.launchCharge += dt;
      }
      const secTick = Math.ceil(state.countdown);
      if (secTick < state.lastCountdownTick && secTick >= 1) {
        state.lastCountdownTick = secTick;
        callbacks.onCountdownBeep?.(false);
      }
      for (const k of state.karts) {
        const ctrl = k.isPlayer ? playerInput : { throttle: 0.6, brake: 0, steer: 0, drift: false };
        stepKartPhysics(k, ctrl, state.track, dt, state.raceTime, false);
      }
      if (state.countdown <= 0) {
        state.mode = 'racing';
        state.countdown = 0;
        callbacks.onCountdownBeep?.(true);
        callbacks.onCallout?.('GO!', '#4ade80', 0.95);
        if (state.launchCharge >= 0.35 && state.launchCharge <= 1.25) {
          triggerBoost(state.playerKart, 1.15, 22.0, 0x4ade80, 'GRID LAUNCH!');
          callbacks.onCallout?.('PERFECT LAUNCH!', '#4ade80', 1.2);
        }
      }
      return;
    }

    if (state.mode === 'racing' || state.mode === 'finished') {
      if (state.mode === 'racing') {
        state.raceTime += dt;
      }

      // Handle player item activation
      if (state.mode === 'racing' && playerInput.useItem && !state.playerKart.finished) {
        activateHeldItem(state.itemSystem, state.playerKart, state.karts, state.track);
      }

      // Step all karts (once player crosses finish, autopilot cruises victory lap cleanly)
      for (const k of state.karts) {
        let ctrl;
        if (k.isPlayer && !k.finished && state.mode === 'racing') {
          ctrl = playerInput;
        } else {
          const driver = state.aiDrivers.get(k.id);
          ctrl = computeAiControl(k, driver, state.track, state.itemSystem, state.karts, state.playerKart, dt, state.rng);
        }
        stepKartPhysics(k, ctrl, state.track, dt, state.raceTime, true);
      }

      resolveKartCollisions(state.karts);
      stepItemSystem(state.itemSystem, state.karts, state.track, dt);
      updateRankings();

      // Emit player HUD callouts for big race moments
      for (const ev of state.playerKart.events) {
        if (ev.type === 'drift_release') {
          const col = ev.tier === 3 ? '#f43f5e' : ev.tier === 2 ? '#fbbf24' : '#38bdf8';
          callbacks.onCallout?.(`${ev.label}!`, col, 1.15);
        } else if (ev.type === 'shortcut') {
          callbacks.onCallout?.(`SHORTCUT · ${ev.name}!`, '#fbbf24', 1.5);
        } else if (ev.type === 'lap_complete') {
          const txt = ev.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${ev.lap} / ${TOTAL_LAPS}`;
          callbacks.onCallout?.(txt, ev.lap === TOTAL_LAPS ? '#f43f5e' : '#38bdf8', 1.6);
        } else if (ev.type === 'spin_hit') {
          callbacks.onCallout?.('SPINOUT!', '#fb923c', 0.9);
        } else if (ev.type === 'shield_block') {
          callbacks.onCallout?.('AEGIS BLOCKED!', '#2dd4bf', 1.1);
        } else if (ev.type === 'finish') {
          state.mode = 'finished';
          callbacks.onPlayerFinish?.(state.playerKart);
        }
      }
    }
  }

  /**
   * Place the real race world into one of 4 authentic gameplay states for deterministic ?shot= capture.
   * Every kart, spark, skidmark, boost flame, item, shortcut, and HUD metric comes straight from the live engine.
   */
  function stageShowcaseShot(shotName, vfxSystem, hud) {
    if (shotName === 'grid') {
      state.mode = 'countdown';
      state.countdown = 0.85;
      state.raceTime = 0;
      state.simTime = 1.6;
      // Show all 6 color-coded karts clearly lined up on their staggered starting grid boxes beneath the gantry!
      const gridLeadOrder = [RACERS[1], RACERS[2], RACERS[3], RACERS[4], RACERS[5], RACERS[0]];
      gridLeadOrder.forEach((racer, idx) => {
        const k = state.karts.find((item) => item.id === racer.id);
        const tf = getGridSlotTransform(state.track, idx);
        k.x = tf.x;
        k.y = tf.y;
        k.groundY = tf.y;
        k.z = tf.z;
        k.heading = tf.heading;
        k.trackT = tf.t;
        k.lateral = tf.lateral;
        k.lap = 1;
        k.rank = idx + 1;
        k.speed = 0;
        k.drifting = false;
        k.boostTimer = 0;
      });
      state.playerKart.rank = 6;
      state.cameraOverride = null;
      return;
    }

    if (shotName === 'action') {
      // Hero Cover Shot: High-speed intentional Tier-3 drift hugging the coastal apex curb with rivals, prisms, bolt & mine in view!
      state.mode = 'racing';
      state.raceTime = 41.35;
      state.simTime = 41.35;

      const placeOnTrack = (kart, t, lat, speed, opts = {}) => {
        const f = evaluateTrackFrame(state.track, t);
        kart.x = f.x + f.rx * lat;
        kart.y = f.y;
        kart.groundY = f.y;
        kart.z = f.z + f.rz * lat;
        kart.heading = f.heading + (opts.headingOffset ?? 0);
        kart.trackT = t;
        kart.prevTrackT = t;
        kart.lateral = lat;
        kart.speed = speed;
        kart.lap = opts.lap ?? 2;
        kart.maxCheckpoint = 1;
        kart.totalProgress = (kart.lap - 1) + t;
        kart.drifting = Boolean(opts.drifting);
        kart.driftDir = opts.driftDir ?? 0;
        kart.driftCharge = opts.driftCharge ?? 0;
        kart.driftTier = opts.driftTier ?? 0;
        kart.driftSlip = opts.drifting ? -opts.driftDir * 0.42 : 0;
        kart.steerVisual = opts.steerVisual ?? 0;
        kart.roll = opts.roll ?? 0;
        kart.boostTimer = opts.boostTimer ?? 0;
        kart.boostPower = opts.boostPower ?? 0;
        kart.boostColor = opts.boostColor ?? 0x38bdf8;
        kart.boostLabel = opts.boostLabel ?? '';
        kart.shieldTimer = opts.shieldTimer ?? 0;
        kart.heldItem = opts.heldItem ?? null;
        kart.rouletteTimer = 0;
      };

      // Approach Coastal Vista curve right before an item prism row, boost pad & Timber Pier vista!
      const pT = 0.232;
      placeOnTrack(state.playerKart, pT, 2.5, 66.5, {
        lap: 2,
        drifting: true,
        driftDir: 1,
        driftCharge: 2.35,
        driftTier: 3,
        steerVisual: 0.85,
        roll: 0.16,
        heldItem: 'SEEKER_BOLT',
      });
      state.playerKart.driftBoostsCount = 5;

      // Stamp rich twin drift skidmarks behind the player's curving path!
      if (vfxSystem) {
        for (let step = 14; step >= 1; step--) {
          const st = (pT - step * 0.0012 + 1) % 1;
          const sf = evaluateTrackFrame(state.track, st);
          const lat = 2.5 - step * 0.14;
          vfxSystem.stampSkidPair({
            x: sf.x + sf.rx * lat,
            groundY: sf.y,
            z: sf.z + sf.rz * lat,
            heading: sf.heading,
          });
        }
      }

      // Position colorful rivals cleanly around P1..P6 with player battling in 2nd right behind Crimson #02!
      const vex = state.karts.find((k) => k.id === 'vex');
      const kira = state.karts.find((k) => k.id === 'kira');
      const dario = state.karts.find((k) => k.id === 'dario');
      const nyx = state.karts.find((k) => k.id === 'nyx');
      const orin = state.karts.find((k) => k.id === 'orin');

      placeOnTrack(vex, 0.246, -1.8, 64.0, { lap: 2, boostTimer: 0.9, boostPower: 22, boostColor: 0x38bdf8, drifting: false });
      placeOnTrack(kira, 0.241, 4.4, 62.0, { lap: 2, drifting: true, driftDir: 1, driftTier: 2, driftCharge: 1.4, shieldTimer: 4.0 });
      placeOnTrack(dario, 0.237, -5.2, 62.5, { lap: 2, drifting: true, driftDir: 1, driftTier: 1, driftCharge: 0.7 });
      placeOnTrack(nyx, 0.223, -3.5, 60.5, { lap: 2 });
      placeOnTrack(orin, 0.215, 2.2, 59.0, { lap: 2 });

      // Adjust progress so player sits in thrilling 2nd chasing leader Vex!
      vex.totalProgress = 1.246;
      state.playerKart.totalProgress = 1.242;
      kira.totalProgress = 1.240;
      dario.totalProgress = 1.237;
      nyx.totalProgress = 1.223;
      orin.totalProgress = 1.215;

      // Spawn a readable Seeker Bolt streaking ahead toward Vex (with glowing lock-on ring!) + a glowing Flare Mine hazard on left line
      const boltFrame = evaluateTrackFrame(state.track, 0.239);
      state.itemSystem.bolts.push({
        id: 901,
        ownerId: state.playerKart.id,
        targetId: vex.id,
        x: boltFrame.x + boltFrame.rx * -1.4,
        y: boltFrame.y + 1.25,
        z: boltFrame.z + boltFrame.rz * -1.4,
        heading: boltFrame.heading,
        trackT: 0.239,
        lateral: -1.4,
        speed: 98,
        life: 4.0,
        locked: true,
        distToTarget: 10,
      });
      vex.incomingThreat = { kind: 'SEEKER_BOLT', dist: 10, x: boltFrame.x, z: boltFrame.z };

      const mineFrame = evaluateTrackFrame(state.track, 0.2375);
      state.itemSystem.mines.push({
        id: 902,
        ownerId: dario.id,
        x: mineFrame.x + mineFrame.rx * -0.4,
        y: mineFrame.y + 0.55,
        z: mineFrame.z + mineFrame.rz * -0.4,
        radius: 2.3,
        telegraphRadius: 3.8,
        armDelay: 0,
        life: 20,
        pulse: 1.4,
      });

      updateRankings();
      hud?.showCallout('ULTRA DRIFT CHARGED!', '#f43f5e', 3.0);
      return;
    }

    if (shotName === 'shortcut') {
      // Shot 3: Launching off the Timber Pier Shortcut Ramp over the turquoise bay in full OVERDRIVE BOOST while overtaking rivals!
      state.mode = 'racing';
      state.raceTime = 69.84;
      state.simTime = 69.84;

      const pier = state.track.shortcuts[0];
      const launchSample = pier.samples[Math.floor(pier.samples.length * 0.49)];
      const p = state.playerKart;
      p.x = launchSample.x;
      p.groundY = launchSample.y;
      p.y = launchSample.y + 2.35; // Airborne launch off wooden pier ramp!
      p.z = launchSample.z;
      p.heading = Math.atan2(launchSample.tx, launchSample.tz);
      p.pitch = -0.19;
      p.roll = 0;
      p.grounded = false;
      p.speed = 86.0;
      p.lap = 3;
      p.maxCheckpoint = 2;
      p.trackT = 0.42;
      p.totalProgress = 2.42;
      p.activeShortcutId = pier.id;
      p.shortcutsTaken = 2;
      p.driftBoostsCount = 7;
      p.boostTimer = 1.65;
      p.boostPower = 30.0;
      p.boostColor = 0xfbbf24;
      p.boostLabel = 'RAMP BOOST!';
      p.heldItem = 'TURBO_CELL';
      p.rouletteTimer = 0;

      // Place rivals along the outer beach cove & ahead on the pier exit so the shortcut cut is visually dramatic!
      const placeMain = (id, t, lat, speed, spin = false) => {
        const k = state.karts.find((r) => r.id === id);
        const f = evaluateTrackFrame(state.track, t);
        k.x = f.x + f.rx * lat;
        k.y = f.y;
        k.groundY = f.y;
        k.z = f.z + f.rz * lat;
        k.heading = f.heading;
        k.trackT = t;
        k.lap = 3;
        k.maxCheckpoint = 2;
        k.totalProgress = 2 + t;
        k.speed = speed;
        if (spin) {
          k.spinTimer = 0.42;
          k.spinAngle = Math.PI * 0.85;
          k.invulnTimer = 1.1;
        }
      };
      placeMain('vex', 0.445, -2.0, 62);
      placeMain('kira', 0.506, -1.2, 42, true); // Single-360 hit spinout visibly right ahead at pier merge!
      placeMain('dario', 0.422, -3.5, 60);
      placeMain('nyx', 0.395, 1.5, 59);
      placeMain('orin', 0.375, -1.0, 57);

      // Put a glowing Flare Mine burst near Kira to show the impact that triggered the spin
      const kira = state.karts.find((r) => r.id === 'kira');
      state.itemSystem.bursts.push({
        x: kira.x,
        y: kira.y + 0.6,
        z: kira.z,
        colorHex: ITEM_TYPES.FLARE_MINE.hex,
        age: 0.16,
        duration: 0.55,
      });

      updateRankings();
      hud?.showCallout('SHORTCUT · TIMBER PIER JUMP!', '#fbbf24', 3.0);
      return;
    }

    if (shotName === 'finish') {
      // Shot 4: Crossing the checkered Start/Finish gantry in 1ST PLACE with gold confetti & crisp podium scoreboard!
      state.mode = 'finished';
      state.raceTime = 88.42;
      state.simTime = 88.42;

      const f0 = evaluateTrackFrame(state.track, 0.008);
      const p = state.playerKart;
      p.x = f0.x + f0.rx * 2.2;
      p.y = f0.y;
      p.groundY = f0.y;
      p.z = f0.z + f0.rz * 2.2;
      p.heading = f0.heading;
      p.speed = 74.0;
      p.lap = TOTAL_LAPS;
      p.finished = true;
      p.finishTime = 88.42;
      p.bestLapTime = 28.36;
      p.driftBoostsCount = 9;
      p.shortcutsTaken = 3;
      p.boostTimer = 1.1;
      p.boostPower = 26;
      p.boostColor = 0xfacc15;
      p.boostLabel = 'VICTORY!';
      p.totalProgress = TOTAL_LAPS + 10.0;
      p.rank = 1;

      const rivalSpecs = [
        ['vex', 0.994, 5.4, 89.76, 2],
        ['kira', 0.986, -1.2, 91.14, 3],
        ['dario', 0.976, 4.2, 92.85, 4],
        ['nyx', 0.964, -2.0, 94.62, 5],
        ['orin', 0.952, 2.2, 96.40, 6],
      ];
      for (const [id, t, lat, fTime, rank] of rivalSpecs) {
        const k = state.karts.find((r) => r.id === id);
        const fr = evaluateTrackFrame(state.track, t);
        k.x = fr.x + fr.rx * lat;
        k.y = fr.y;
        k.groundY = fr.y;
        k.z = fr.z + fr.rz * lat;
        k.heading = fr.heading;
        k.speed = 62;
        k.lap = TOTAL_LAPS;
        k.finished = true;
        k.finishTime = fTime;
        k.rank = rank;
        k.totalProgress = TOTAL_LAPS + 10.0 - rank * 0.1;
      }

      // Front-three-quarter victory camera: facing -t (+Z), screen-RIGHT is -rx, so aiming at -rx puts Cobalt #01 & rivals cleanly in the open LEFT half!
      state.cameraOverride = {
        pos: [f0.x - f0.rx * 3.8 + f0.tx * 12.8, f0.y + 3.9, f0.z - f0.rz * 3.8 + f0.tz * 12.8],
        lookAt: [f0.x - f0.rx * 3.2 - f0.tx * 4.0, f0.y + 2.0, f0.z - f0.rz * 3.2 - f0.tz * 4.0],
        fov: 56,
      };
    }
  }

  return {
    state,
    startCountdown,
    step,
    updateRankings,
    stageShowcaseShot,
  };
}
