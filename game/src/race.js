// Deterministic fixed-timestep race simulation coordinator, countdown, split times and standings.

import { COUNTDOWN_SECONDS, FIXED_DT, DRIFT_TIERS, RACERS, TOTAL_LAPS } from './config.js';
import { buildTrack, getGridSlotTransform } from './tracks.js';
import { createKartState, resolveKartCollisions, stepKartPhysics, triggerBoost } from './physics.js';
import { activateHeldItem, createItemSystem, stepItemSystem } from './items.js';
import { computeAiControl, createAiDrivers } from './ai.js';

export function updateFinishStandings(karts) {
  const ordered = karts.slice().sort((a,b) => b.totalProgress - a.totalProgress);
  ordered.forEach((kart,i) => { kart.rank = i + 1; });
}

function createSeededRng(seed = 1) {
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

  const gridOrder = [RACERS[1], RACERS[2], RACERS[3], RACERS[4], RACERS[5], RACERS[0]];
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
    elapsedAfterFinish: 0,
    cameraOverride: null,
  };

  function updateRankings() {
    updateFinishStandings(state.karts);
  }

  function startCountdown() {
    state.mode = 'countdown';
    state.countdown = COUNTDOWN_SECONDS;
    state.lastCountdownTick = 4;
    state.raceTime = 0;
    state.launchCharge = 0;
  }

  function step(playerInput, dt = FIXED_DT, callbacks = {}) {
    if (state.mode === 'paused') return;
    state.simTime += dt;

    if (state.mode === 'title') {
      return;
    }

    if (state.mode === 'countdown') {
      state.countdown -= dt;
      // Reward well-timed throttle hold near GO! with a clean grid-launch boost
      if (playerInput.throttle > 0.5 && state.countdown < 1.25) {
        state.launchCharge = Math.min(1.25, state.launchCharge + dt);
      } else {
        state.launchCharge = 0;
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
        if (state.launchCharge >= 0.35) {
          triggerBoost(state.playerKart, 1.15, 22.0, 0x4ade80, 'GRID LAUNCH!');
          callbacks.onCallout?.('PERFECT LAUNCH!', '#4ade80', 1.2);
        }
      }
      return;
    }

    if (state.mode === 'racing' || state.mode === 'finished') {
      if (state.mode === 'finished') state.elapsedAfterFinish += dt;
      const oldRank = state.playerKart.rank;
      const eventQueue = [];
      if (state.mode === 'racing') {
        state.raceTime += dt;
      }

      // Handle player item activation
      if (state.mode === 'racing' && playerInput.useItem && !state.playerKart.finished) {
        state.playerKart.events.length = 0;
        if (activateHeldItem(state.itemSystem, state.playerKart, state.karts, state.track)) {
          eventQueue.push(...state.playerKart.events);
        }
      }

      // Freeze finishers at the stripe while the rest of the field completes the lap.
      for (const k of state.karts) {
        if (k.finished) { k.events.length = 0; continue; }
        let ctrl;
        if (k.isPlayer && !k.finished && state.mode === 'racing') {
          ctrl = playerInput;
        } else {
          const driver = state.aiDrivers.get(k.id);
          ctrl = computeAiControl(k, driver, state.track, state.itemSystem, state.karts, state.playerKart, dt, state.rng);
        }
        stepKartPhysics(k, ctrl, state.track, dt, state.raceTime + state.elapsedAfterFinish, true);
      }

      state.playerKart.events.push(...eventQueue);
      resolveKartCollisions(state.karts.filter(k => !k.finished));
      stepItemSystem(state.itemSystem, state.karts, state.track, dt);
      updateRankings();

      const p = state.playerKart;
      if (p.activeShortcutId && p.rank < oldRank) {
        callbacks.onCallout?.('SHORTCUT  /  P' + oldRank + ' → P' + p.rank, '#ffd329', 1.45);
      }

      // Emit player HUD callouts for big race moments
      for (const ev of state.playerKart.events) {
        if (ev.type === 'drift_release') {
          const col = DRIFT_TIERS[ev.tier - 1].color;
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

  return { state, step, startCountdown, updateRankings };
}
