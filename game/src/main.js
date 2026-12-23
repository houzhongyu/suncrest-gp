// Entry point for Suncrest GP: Three.js WebGL renderer, chase camera with FOV boost surge, fixed-timestep loop, and ?shot= capture support.

import * as THREE from '../vendor/three.module.min.js';
import { FIXED_DT } from './config.js';
import { TRACK_DEFINITIONS } from './tracks.js';
import { createRaceSimulation } from './race.js';
import { createHudController } from './hud.js';
import { createInputController } from './input.js';
import { createKartVisual } from './kartMesh.js';
import { createSkidsItemTrailsAndConfetti } from './effects.js';
import { buildTrackScene } from './scene.js';
import { createAudioEngine } from './audio.js';
import { captureRaceMoment } from './moments.js';

function loadTrackSession(trackId, startMode = 'title') {
  shotFrozen = false;
  if(scenePack) disposeCircuit(scenePack.scene);
  sim = createRaceSimulation(trackId, raceSeed);
  scenePack = buildTrackScene(sim.state.track);
  kartVisuals = new Map();

  for (const k of sim.state.karts) {
    const vis = createKartVisual(k);
    scenePack.scene.add(vis.root);
    kartVisuals.set(k.id, vis);
  }
  vfxSystem = createSkidsItemTrailsAndConfetti(scenePack.scene, sim.state.itemSystem);
  hud.setSelectedTrack(trackId);
  initializedCam = false;
  cameraShake = 0;

  if (startMode === 'countdown') {
    sim.startCountdown();
  }
  syncAllVisuals(0);
}

function updateBoostChaseCamera(dt, lookBack) {
  const { playerKart, mode, cameraOverride, simTime } = sim.state;
  if (!playerKart) return;

  if (cameraOverride) {
    camera.fov = cameraOverride.fov ?? 56;
    camera.updateProjectionMatrix();
    camera.position.set(...cameraOverride.pos);
    camera.lookAt(...cameraOverride.lookAt);
    return;
  }

  let desiredPos = new THREE.Vector3();
  let desiredLook = new THREE.Vector3();
  let targetFov = 60;

  if (mode === 'title') {
    // Scenic low orbit sweeping across the 6 karts lined up beneath the checkered gantry
    const orbitAngle = Math.sin(simTime * 0.25) * 0.42;
    const h = playerKart.heading + orbitAngle;
    desiredPos.set(
      playerKart.x - Math.sin(h) * 16.5 + Math.cos(h) * 4.5,
      playerKart.y + 5.2,
      playerKart.z - Math.cos(h) * 16.5 - Math.sin(h) * 4.5
    );
    desiredLook.set(
      playerKart.x + Math.sin(playerKart.heading) * 12,
      playerKart.y + 2.8,
      playerKart.z + Math.cos(playerKart.heading) * 12
    );
    targetFov = 54;
  } else if (mode === 'countdown') {
    const grid=sim.state.track.samples[0];
    desiredPos.set(grid.x-grid.tx*40.5,grid.y+10.6,grid.z-grid.tz*40.5);
    desiredLook.set(grid.x-grid.tx*8,grid.y+2.85,grid.z-grid.tz*8);
    targetFov=49;
  } else if (mode === 'finished') {
    const a=playerKart.heading+0.52+Math.sin(simTime*0.68)*0.06;
    desiredPos.set(playerKart.x+Math.sin(a)*8.2,playerKart.y+3.18,playerKart.z+Math.cos(a)*8.2);
    desiredLook.set(playerKart.x+Math.cos(a)*3.3,playerKart.y+1.65,playerKart.z-Math.sin(a)*3.3);
    targetFov=54;
  } else {
    // Crisp arcade chase camera with dynamic boost FOV surge & subtle drift offset
    const boosting = playerKart.boostTimer > 0 || playerKart.warpTimer > 0;
    const dirSign = lookBack ? -1 : 1;
    const dist = playerKart.activeShortcutId ? 11.45 : boosting ? 9.85 : 8.5;
    const height = playerKart.activeShortcutId ? 5.2 : 4.35;
    const camHeading = playerKart.heading + playerKart.driftSlip * 0.19;

    desiredPos.set(
      playerKart.x - Math.sin(camHeading) * dist * dirSign,
      playerKart.y + height,
      playerKart.z - Math.cos(camHeading) * dist * dirSign
    );
    desiredLook.set(
      playerKart.x + Math.sin(camHeading) * 16.0 * dirSign,
      playerKart.y + (playerKart.activeShortcutId ? -0.4 : 0.48),
      playerKart.z + Math.cos(camHeading) * 16.0 * dirSign
    );
    targetFov = playerKart.warpTimer > 0 ? 68 : boosting ? 59 : 54;
  }

  if (!initializedCam || dt <= 0) {
    cameraCurrentPos.copy(desiredPos);
    cameraLookTarget.copy(desiredLook);
    camera.fov = targetFov;
    initializedCam = true;
  } else {
    const posLerp = Math.min(1, dt * 8.5);
    const lookLerp = Math.min(1, dt * 11.0);
    cameraCurrentPos.lerp(desiredPos, posLerp);
    cameraLookTarget.lerp(desiredLook, lookLerp);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
  }

  if (cameraShake > 0) {
    cameraShake = Math.max(0, cameraShake - dt * 2.4);
    const mag = cameraShake * 0.45;
    camera.position.set(
      cameraCurrentPos.x + (Math.sin(simTime * 68) * mag),
      cameraCurrentPos.y + (Math.cos(simTime * 54) * mag * 0.7),
      cameraCurrentPos.z
    );
  } else {
    camera.position.copy(cameraCurrentPos);
  }

  camera.updateProjectionMatrix();
  camera.lookAt(cameraLookTarget);
}

function disposeCircuit(scene) {
  const resources = new Set();
  scene.traverse(obj => {
    if (obj.geometry && !obj.isSprite) resources.add(obj.geometry);
    if (obj.shadow) resources.add(obj.shadow);
    for (const mat of [obj.material].flat()) {
      if(!mat) continue;
      resources.add(mat);
      if(mat.map) resources.add(mat.map);
    }
  });
  resources.forEach(obj => obj.dispose());
}

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.4, 1400);
const audio = createAudioEngine();

const params = new URLSearchParams(window.location.search);
const shotParam = ['grid','action','finish','shortcut'].includes(params.get('shot')) ? params.get('shot') : null;
let selectedTrackId = params.get('track') || TRACK_DEFINITIONS[0].id;
let raceSeed = Number(params.get('seed')) || (shotParam==='finish' ? 9 : 2026);

let sim = null;
let scenePack = null;
let kartVisuals = new Map();
let vfxSystem = null;
let cameraCurrentPos = new THREE.Vector3();
let cameraLookTarget = new THREE.Vector3();
let cameraShake = 0;
let initializedCam = false;
let shotFrozen = false;

const hud = createHudController({
  onStartRace: () => {
    audio.unlock();
    if (sim && sim.state.mode === 'title') {
      sim.startCountdown();
    }
  },
  onSelectTrack: (trackId) => {
    audio.unlock();
    if (trackId && trackId !== selectedTrackId) {
      selectedTrackId = trackId;
      loadTrackSession(selectedTrackId, 'title');
    }
  },
  onResume: () => {
    if (sim && sim.state.mode === 'paused') {
      sim.state.mode = 'racing';
    }
  },
  onRestart: () => {
    audio.unlock();
    raceSeed += 1;
    loadTrackSession(selectedTrackId, 'countdown');
  },
  onSwitchTrack: () => {
    audio.unlock();
    const curIdx = TRACK_DEFINITIONS.findIndex((t) => t.id === selectedTrackId);
    const nextTrack = TRACK_DEFINITIONS[(curIdx + 1) % TRACK_DEFINITIONS.length];
    selectedTrackId = nextTrack.id;
    loadTrackSession(selectedTrackId, 'countdown');
  },
  onToggleMute: () => {
    audio.unlock();
    const isMuted = audio.toggleMute();
    hud.setMuteIcon(isMuted);
  },
  onTogglePause: () => {
    togglePause();
  },
});

const input = createInputController(canvas, {
  onUserGesture: () => audio.unlock(),
  onPauseToggle: () => togglePause(),
  onRestart: () => {
    if (sim && sim.state.mode !== 'title') {
      audio.unlock();
      raceSeed += 1;
      loadTrackSession(selectedTrackId, 'countdown');
    }
  },
  onMuteToggle: () => {
    audio.unlock();
    hud.setMuteIcon(audio.toggleMute());
  },
  onConfirm: () => {
    audio.unlock();
    if (sim && sim.state.mode === 'title') {
      sim.startCountdown();
    } else if (sim && sim.state.mode === 'finished') {
      raceSeed += 1;
      loadTrackSession(selectedTrackId, 'countdown');
    }
  },
});

function togglePause() {
  if (!sim) return;
  if (sim.state.mode === 'racing') {
    sim.state.mode = 'paused';
  } else if (sim.state.mode === 'paused') {
    sim.state.mode = 'racing';
  }
}

function syncAllVisuals(dt, lookBack = false) {
  const { karts, playerKart, countdown, mode, simTime } = sim.state;
  for (const k of karts) {
    const vis = kartVisuals.get(k.id);
    vis.root.visible = !k.finished || k.isPlayer;
    if (vis.root.visible) vis.sync(k, simTime);
  }
  const confettiPos = mode === 'finished' ? playerKart : null;
  vfxSystem.syncWorld(karts, simTime, confettiPos);
  scenePack.updateEnvironment(simTime, playerKart, countdown, mode === 'racing' || mode === 'finished');
  updateBoostChaseCamera(dt, lookBack);
  hud.update(sim.state, dt, simTime);
  renderer.render(scenePack.scene, camera);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  hud.syncResize(w, h);
  if (shotFrozen || sim?.state.mode === 'paused') syncAllVisuals(0);
}

window.addEventListener('resize', handleResize);
handleResize();
loadTrackSession(selectedTrackId, 'title');

// Deterministic ?shot= showcase mode for crisp browser captures of real engine states
if (shotParam) {
  captureRaceMoment(shotParam, sim, vfxSystem, hud);
  shotFrozen = true;
  initializedCam = false;
  syncAllVisuals(0, false);
}

// Expose read-only diagnostics & clean control helper for headless QA testing
window.__SUNCREST__ = {
  getState: () => ({
    mode: sim.state.mode,
    frame: {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...renderer.info.memory,fov:camera.fov},
    trackId: sim.state.track.id,
    raceTime: sim.state.raceTime,
    player: {
      x: sim.state.playerKart.x,
      y: sim.state.playerKart.y,
      z: sim.state.playerKart.z,
      speed: sim.state.playerKart.speed,
      lap: sim.state.playerKart.lap,
      rank: sim.state.playerKart.rank,
      drifting: sim.state.playerKart.drifting,
      driftTier: sim.state.playerKart.driftTier,
      heldItem: sim.state.playerKart.heldItem,
      boostTimer: sim.state.playerKart.boostTimer,
      shortcutsTaken: sim.state.playerKart.shortcutsTaken,
      finished: sim.state.playerKart.finished,
    },
    karts: sim.state.karts.map((k) => ({
      id: k.id,
      rank: k.rank,
      lap: k.lap,
      speed: Math.round(k.speed),
      trackT: Number(k.trackT.toFixed(3)),
    })),
  }),
  startRace: () => sim.startCountdown(),
  stepFrames: (n, ctrl = { throttle: 1, brake: 0, steer: 0, drift: false, useItem: false }) => {
    for (let i = 0; i < n; i++) {
      sim.step(ctrl, FIXED_DT, {});
    }
    syncAllVisuals(FIXED_DT, false);
  },
};

let prevNow = performance.now();
let accumulator = 0;

function tick(now) {
  requestAnimationFrame(tick);
  if (shotFrozen) {
    return;
  }

  const rawDt = Math.min(0.05, (now - prevNow) / 1000);
  prevNow = now;
  accumulator += rawDt;

  if (accumulator < FIXED_DT) return;
  const playerInput = input.sample();
  if (sim.state.mode === 'paused') {
    accumulator = 0;
    audio.updateContinuous(sim.state.playerKart, false, rawDt);
    hud.update(sim.state, 0, sim.state.simTime);
    return;
  }

  while (accumulator >= FIXED_DT) {
    sim.step(playerInput, FIXED_DT, {
      onCountdownBeep: (isGo) => audio.playCountdownBeep(isGo),
      onCallout: (text, color, dur) => hud.showCallout(text, color, dur),
      onPlayerFinish: () => hud.showCallout('CHECKERED FLAG!', '#facc15', 2.2),
    });

    // Trigger camera micro-shake on impact or boost
    for (const ev of sim.state.playerKart.events) {
      if (ev.type === 'spin_hit') cameraShake = 1.0;
      else if (ev.type === 'boost') cameraShake = Math.max(cameraShake, 0.35);
    }
    audio.handleKartEvents(sim.state.playerKart);
    playerInput.useItem = false;
    accumulator -= FIXED_DT;
  }

  audio.updateContinuous(sim.state.playerKart, sim.state.mode === 'racing', rawDt);
  syncAllVisuals(rawDt, playerInput.lookBack);
}

requestAnimationFrame(tick);
