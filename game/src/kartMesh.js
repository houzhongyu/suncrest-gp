// Detailed 3D kart & leaning driver builder, articulated wheels, boost flames, 3-tier drift sparks, skidmarks, and item visuals.

import * as THREE from '../vendor/three.module.min.js';
import { DRIFT_TIERS, ITEM_TYPES } from './config.js';
import { createItemPrismTexture, createNumberPlateTexture } from './textures.js';

export function createKartVisual(kartState) {
  const { racer } = kartState;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bodyMat = new THREE.MeshStandardMaterial({ color: racer.bodyHex, roughness: 0.28, metalness: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: racer.accentHex, roughness: 0.35, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: racer.accentHex, roughness: 0.3, metalness: 0.6 });

  // Grounded dark soft contact shadow directly under kart
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 20),
    new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.42, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.05;
  root.add(shadowMesh);

  // Lower floor pan & aerodynamic nosecone
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.26, 2.85), darkMat);
  floorPan.position.set(0, 0.42, -0.05);
  floorPan.castShadow = true;
  bodyPivot.add(floorPan);

  const mainChassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 2.3), bodyMat);
  mainChassis.position.set(0, 0.68, -0.1);
  mainChassis.castShadow = true;
  bodyPivot.add(mainChassis);

  // Tapered front nosecone + front bumper wing
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 1.05), bodyMat);
  nose.position.set(0, 0.56, 1.38);
  nose.rotation.x = 0.16;
  nose.castShadow = true;
  bodyPivot.add(nose);

  const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.37, 2.55), accentMat);
  frontStripe.position.set(0, 0.72, 0.22);
  bodyPivot.add(frontStripe);

  const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.44), accentMat);
  frontWing.position.set(0, 0.40, 1.72);
  frontWing.castShadow = true;
  bodyPivot.add(frontWing);

  // Sculpted sidepods
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 1.48), bodyMat);
    pod.position.set(side * 0.86, 0.58, -0.15);
    pod.castShadow = true;
    bodyPivot.add(pod);

    const podTrim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 1.46), accentMat);
    podTrim.position.set(side * 0.86, 0.72, -0.15);
    bodyPivot.add(podTrim);
  }

  // Rear wing spoiler with crisp racing number plate
  const wingStrutL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.32), darkMat);
  wingStrutL.position.set(-0.56, 1.06, -1.35);
  const wingStrutR = wingStrutL.clone();
  wingStrutR.position.x = 0.56;
  bodyPivot.add(wingStrutL, wingStrutR);

  const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.15, 0.52), bodyMat);
  rearWing.position.set(0, 1.38, -1.42);
  rearWing.rotation.x = 0.18;
  rearWing.castShadow = true;
  bodyPivot.add(rearWing);

  const numTex = createNumberPlateTexture(racer.number, '#ffffff', racer.cssColor);
  const numPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.52),
    new THREE.MeshBasicMaterial({ map: numTex, side: THREE.DoubleSide })
  );
  numPlate.position.set(0, 1.04, -1.58);
  numPlate.rotation.y = Math.PI;
  bodyPivot.add(numPlate);

  // Twin chrome exhaust pipes + dynamic layered boost flames
  const boostFlames = [];
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.65, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.18;
    pipe.position.set(side * 0.36, 0.78, -1.52);
    bodyPivot.add(pipe);

    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.4, 10), outerFlameMat);
    outerFlame.rotation.x = -Math.PI / 2;
    outerFlame.position.set(side * 0.36, 0.78, -2.85);
    outerFlame.visible = false;
    bodyPivot.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 1.5, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerFlame.rotation.x = -Math.PI / 2;
    innerFlame.position.set(side * 0.36, 0.78, -2.42);
    innerFlame.visible = false;
    bodyPivot.add(innerFlame);

    boostFlames.push({ outerFlame, outerFlameMat, innerFlame });
  }

  // Articulated 4 rubber slick wheels with alloy rims
  const frontWheelPivots = [];
  const spinWheels = [];
  const wheelCoords = [
    [-0.98, 0.42, 1.05, 0.40, 0.34, true],
    [0.98, 0.42, 1.05, 0.40, 0.34, true],
    [-1.06, 0.47, -1.02, 0.47, 0.44, false],
    [1.06, 0.47, -1.02, 0.47, 0.44, false],
  ];
  for (const [wx, wy, wz, rad, width, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wheelGroup = new THREE.Group();

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, width, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.56, rad * 0.56, width + 0.03, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    pivot.add(wheelGroup);
    bodyPivot.add(pivot);
    if (isFront) frontWheelPivots.push(pivot);
    spinWheels.push(wheelGroup);
  }

  // Stylized leaning racing driver with color-matched helmet & glossy visor
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.85, -0.18);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.40, 0.68, 10),
    new THREE.MeshStandardMaterial({ color: racer.accentHex, roughness: 0.55 })
  );
  torso.position.y = 0.34;
  torso.castShadow = true;
  driverGroup.add(torso);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 14),
    new THREE.MeshStandardMaterial({ color: racer.helmetHex, roughness: 0.18, metalness: 0.25 })
  );
  helmet.position.set(0, 0.92, 0.04);
  helmet.castShadow = true;
  driverGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 14, 10, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.32),
    new THREE.MeshStandardMaterial({ color: racer.visorHex, roughness: 0.1, metalness: 0.8 })
  );
  visor.position.set(0, 0.93, 0.11);
  driverGroup.add(visor);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), darkMat);
  steerWheel.position.set(0, 0.46, 0.62);
  steerWheel.rotation.x = -0.35;
  driverGroup.add(steerWheel);

  bodyPivot.add(driverGroup);

  // Rear tire glow sparks & wheel rims for crisp 3-tier drift readability without obscuring the chassis!
  const sparkGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sparkCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const driftSparkFan = new THREE.Group();
  const sparkShards = [];
  for (let i = 0; i < 22; i++) {
    const isCore = i % 3 === 0;
    const shard = new THREE.Mesh(
      new THREE.ConeGeometry(isCore ? 0.055 : 0.085, isCore ? 0.55 : 0.78, 4),
      isCore ? sparkCoreMat : sparkGlowMat
    );
    shard.visible = false;
    driftSparkFan.add(shard);
    sparkShards.push({
      mesh: shard,
      side: i % 2 === 0 ? -1 : 1,
      seed: (i * 0.37) % 1,
      spread: ((i % 7) - 3) * 0.24,
    });
  }
  // Glowing wheel-base spark emitters directly beside each rear slick
  const wheelGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), sparkGlowMat);
  wheelGlowL.position.set(-1.12, 0.26, -1.18);
  wheelGlowL.visible = false;
  const wheelGlowR = wheelGlowL.clone();
  wheelGlowR.position.x = 1.12;
  driftSparkFan.add(wheelGlowL, wheelGlowR);
  bodyPivot.add(driftSparkFan);

  // Aegis Dome protective shield sphere (clean translucent halo keeping kart color vivid inside)
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.1, 1),
    new THREE.MeshBasicMaterial({
      color: ITEM_TYPES.AEGIS_DOME.hex,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  shieldMesh.position.y = 1.05;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const shieldWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.14, 1),
    new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.52,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldWire.position.y = 1.05;
  shieldWire.visible = false;
  root.add(shieldWire);

  // Slipstream Warp glowing speed halo
  const warpRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.0, 0.16, 8, 24),
    new THREE.MeshBasicMaterial({
      color: ITEM_TYPES.SLIPSTREAM_WARP.hex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  warpRing.position.set(0, 1.0, 0.2);
  warpRing.visible = false;
  bodyPivot.add(warpRing);

  // Single-spin impact star halo (clearly shows spinout state!)
  const spinHalo = new THREE.Group();
  spinHalo.position.set(0, 2.35, 0);
  spinHalo.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), starMat);
    star.position.set(Math.cos(ang) * 1.15, 0, Math.sin(ang) * 1.15);
    spinHalo.add(star);
  }
  root.add(spinHalo);

  // Incoming Seeker Bolt lock-on telegraph ring hovering visibly around targeted kart!
  const threatRing = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.65, 28),
    new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  threatRing.rotation.x = -Math.PI / 2;
  threatRing.position.y = 0.25;
  threatRing.visible = false;
  root.add(threatRing);

  function sync(state, timeSec) {
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(0, state.heading, 0);

    // Shadow stays grounded even during hop or ramp jump!
    shadowMesh.position.y = Math.max(-5, state.groundY - state.y + 0.06);
    const heightScale = Math.max(0.55, 1 - (state.y - state.groundY) * 0.06);
    shadowMesh.scale.setScalar(heightScale);

    // Body pivot applies drift slip angle + single-360 spinAngle + pitch & roll
    bodyPivot.rotation.set(
      state.pitch,
      state.driftSlip + state.spinAngle,
      state.roll
    );

    // Post-hit invulnerability smooth pulse
    const invulnFlash = state.invulnTimer > 0 && state.spinTimer <= 0 && Math.floor(timeSec * 16) % 2 === 0;
    bodyPivot.visible = !invulnFlash;

    // Driver leans into steering & drifting
    driverGroup.rotation.z = -(state.steerVisual * 0.22 + (state.drifting ? state.driftDir * 0.2 : 0));

    // Wheel steering & rolling
    for (const pivot of frontWheelPivots) {
      pivot.rotation.y = -state.steerVisual * 0.42;
    }
    for (const w of spinWheels) {
      w.rotation.x = state.wheelSpin;
    }

    // Twin exhaust boost flames
    const boosting = state.boostTimer > 0 || state.warpTimer > 0;
    for (const f of boostFlames) {
      f.outerFlame.visible = boosting;
      f.innerFlame.visible = boosting;
      if (boosting) {
        const flicker = 0.85 + Math.sin(timeSec * 52 + f.outerFlame.position.x * 10) * 0.28;
        const powerScale = state.warpTimer > 0 ? 1.55 : 1.05 + Math.min(0.45, state.boostPower * 0.015);
        f.outerFlame.scale.set(1.0, flicker * powerScale, 1.0);
        f.innerFlame.scale.set(1.0, flicker * powerScale * 0.9, 1.0);
        f.outerFlameMat.color.setHex(state.warpTimer > 0 ? 0xc084fc : (state.boostColor || 0x38bdf8));
      }
    }

    // 3-Tier Drift Sparks spraying cleanly outward & behind rear slicks (keeps #01 rear wing crisp!)
    const showSparks = state.drifting && state.grounded;
    wheelGlowL.visible = showSparks;
    wheelGlowR.visible = showSparks;
    if (showSparks) {
      const sparkHex = state.driftTier > 0 ? DRIFT_TIERS[state.driftTier - 1].hex : 0xe2e8f0;
      sparkGlowMat.color.setHex(sparkHex);
      const intensity = 0.68 + state.driftTier * 0.34;
      const gPulse = 0.85 + Math.sin(timeSec * 36) * 0.22;
      wheelGlowL.scale.setScalar(gPulse * (0.75 + state.driftTier * 0.2));
      wheelGlowR.scale.setScalar(gPulse * (0.75 + state.driftTier * 0.2));
      for (const sp of sparkShards) {
        const life = (timeSec * 4.2 + sp.seed) % 1;
        sp.mesh.visible = true;
        const outDir = -state.driftDir;
        sp.mesh.position.set(
          sp.side * 1.15 + outDir * (0.35 + life * 2.15 * intensity) + sp.spread * life * 0.6,
          0.18 + Math.sin(life * Math.PI) * 0.82 * intensity,
          -1.22 - life * 1.95 * intensity
        );
        sp.mesh.rotation.set(-1.1 - life * 0.4, 0, outDir * 0.85);
        const s = (1 - life * 0.65) * (0.72 + state.driftTier * 0.26);
        sp.mesh.scale.set(s, s * 1.15, s);
      }
    } else {
      for (const sp of sparkShards) sp.mesh.visible = false;
    }

    // Aegis shield, Slipstream Warp halo, single-spin stars, and incoming threat lock ring
    const shielded = state.shieldTimer > 0;
    shieldMesh.visible = shielded;
    shieldWire.visible = shielded;
    if (shielded) {
      shieldWire.rotation.y = timeSec * 1.8;
      shieldWire.rotation.x = timeSec * 0.9;
    }

    warpRing.visible = state.warpTimer > 0;
    if (state.warpTimer > 0) {
      warpRing.rotation.z = timeSec * 9.0;
      const p = 0.9 + Math.sin(timeSec * 18) * 0.14;
      warpRing.scale.setScalar(p);
    }

    spinHalo.visible = state.spinTimer > 0;
    if (state.spinTimer > 0) {
      spinHalo.rotation.y = timeSec * 11.0;
    }

    const threatened = Boolean(state.incomingThreat && state.incomingThreat.kind === 'SEEKER_BOLT');
    threatRing.visible = threatened;
    if (threatened) {
      const pulse = 0.88 + Math.sin(timeSec * 22) * 0.22;
      threatRing.scale.setScalar(pulse);
    }
  }

  return { root, sync };
}

export function createWorldVfxSystem(scene, itemSystem) {
  // Persistent twin asphalt drift skidmarks (pooled flat quads laid along rear tires)
  const MAX_SKIDS = 260;
  const skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const skids = [];
  let skidCursor = 0;
  for (let i = 0; i < MAX_SKIDS; i++) {
    const m = new THREE.Mesh(skidGeo, skidMat);
    m.visible = false;
    scene.add(m);
    skids.push(m);
  }

  function stampSkidPair(kart) {
    const cosH = Math.cos(kart.heading);
    const sinH = Math.sin(kart.heading);
    const rx = cosH;
    const rz = -sinH;
    for (const side of [-0.95, 0.95]) {
      const quad = skids[skidCursor];
      skidCursor = (skidCursor + 1) % MAX_SKIDS;
      quad.visible = true;
      quad.position.set(
        kart.x - sinH * 1.05 + rx * side,
        kart.groundY + 0.06,
        kart.z - cosH * 1.05 + rz * side
      );
      quad.rotation.y = kart.heading;
    }
  }

  // Floating rotating Item Prisms + floor glow pads
  const prismTex = createItemPrismTexture();
  const prismGeo = new THREE.BoxGeometry(1.75, 1.75, 1.75);
  const prismMat = new THREE.MeshStandardMaterial({
    map: prismTex,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.15,
  });
  const floorRingGeo = new THREE.RingGeometry(0.95, 1.35, 18);
  floorRingGeo.rotateX(-Math.PI / 2);
  const floorRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const boxMeshes = itemSystem.boxes.map((box) => {
    const g = new THREE.Group();
    const cube = new THREE.Mesh(prismGeo, prismMat);
    cube.castShadow = true;
    g.add(cube);

    const ring = new THREE.Mesh(floorRingGeo, floorRingMat);
    ring.position.y = -1.45;
    g.add(ring);

    g.position.set(box.x, box.y, box.z);
    scene.add(g);
    return { group: g, cube, ring };
  });

  // Dynamic pools for Seeker Bolts, Flare Mines, Bursts, and Victory Confetti
  const boltMeshes = new Map();
  const mineMeshes = new Map();
  const burstMeshes = [];

  const confettiGroup = new THREE.Group();
  confettiGroup.visible = false;
  const confettiPieces = [];
  const confettiColors = [0xfacc15, 0xef4444, 0x38bdf8, 0x22c55e, 0xf43f5e, 0xffffff];
  for (let i = 0; i < 80; i++) {
    const piece = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.24),
      new THREE.MeshBasicMaterial({ color: confettiColors[i % confettiColors.length], side: THREE.DoubleSide })
    );
    confettiGroup.add(piece);
    confettiPieces.push({
      mesh: piece,
      angle: (i / 80) * Math.PI * 2,
      radius: 1.5 + (i % 7) * 1.15,
      height: (i % 11) * 0.85,
      speed: 1.8 + (i % 5) * 0.45,
    });
  }
  scene.add(confettiGroup);

  function createBoltMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 1),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.95,
        roughness: 0.18,
      })
    );
    core.scale.set(0.68, 0.68, 1.85);
    g.add(core);

    const noseBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.11, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    noseBand.position.z = 0.2;
    g.add(noseBand);

    const aura = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 4.2, 10),
      new THREE.MeshBasicMaterial({
        color: ITEM_TYPES.SEEKER_BOLT.hex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.z = -2.0;
    g.add(aura);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.48, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    halo.rotation.x = Math.PI / 2;
    g.add(halo);

    scene.add(g);
    return g;
  }

  function createMineMesh() {
    const g = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({
        color: ITEM_TYPES.FLARE_MINE.hex,
        emissive: 0xea580c,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    g.add(orb);

    // Unmistakable glowing ground danger ring so racers read the hazard before hitting!
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.75, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.45;
    g.add(ring);

    scene.add(g);
    return { group: g, orb, ring };
  }

  let skidTick = 0;

  function syncWorld(karts, timeSec, showConfettiAt = null) {
    skidTick++;
    if (skidTick % 2 === 0) {
      for (const k of karts) {
        if (k.drifting && k.grounded && k.speed > 20) {
          stampSkidPair(k);
        }
      }
    }

    // Sync Item Prisms
    for (let i = 0; i < itemSystem.boxes.length; i++) {
      const box = itemSystem.boxes[i];
      const vis = boxMeshes[i];
      vis.group.visible = box.active;
      if (box.active) {
        vis.cube.rotation.y = box.phase;
        vis.cube.rotation.x = Math.sin(box.phase * 0.7) * 0.42;
        vis.cube.position.y = Math.sin(box.phase * 1.4) * 0.35;
      }
    }

    // Sync Seeker Bolts
    const activeBoltIds = new Set();
    for (const bolt of itemSystem.bolts) {
      activeBoltIds.add(bolt.id);
      let mesh = boltMeshes.get(bolt.id);
      if (!mesh) {
        mesh = createBoltMesh();
        boltMeshes.set(bolt.id, mesh);
      }
      mesh.position.set(bolt.x, bolt.y, bolt.z);
      mesh.rotation.y = bolt.heading;
    }
    for (const [id, mesh] of boltMeshes.entries()) {
      if (!activeBoltIds.has(id)) {
        scene.remove(mesh);
        boltMeshes.delete(id);
      }
    }

    // Sync Flare Mines
    const activeMineIds = new Set();
    for (const mine of itemSystem.mines) {
      activeMineIds.add(mine.id);
      let vis = mineMeshes.get(mine.id);
      if (!vis) {
        vis = createMineMesh();
        mineMeshes.set(mine.id, vis);
      }
      vis.group.position.set(mine.x, mine.y, mine.z);
      vis.orb.rotation.y = mine.pulse;
      const p = 0.88 + Math.sin(mine.pulse * 2.2) * 0.18;
      vis.ring.scale.setScalar(p);
    }
    for (const [id, vis] of mineMeshes.entries()) {
      if (!activeMineIds.has(id)) {
        scene.remove(vis.group);
        mineMeshes.delete(id);
      }
    }

    // Sync burst expanding shock rings
    while (burstMeshes.length < itemSystem.bursts.length) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 1.25, 20),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.rotation.x = -Math.PI / 2;
      scene.add(m);
      burstMeshes.push(m);
    }
    for (let i = 0; i < burstMeshes.length; i++) {
      const m = burstMeshes[i];
      if (i < itemSystem.bursts.length) {
        const b = itemSystem.bursts[i];
        const u = b.age / b.duration;
        m.visible = true;
        m.position.set(b.x, b.y, b.z);
        m.scale.setScalar(1 + u * 4.2);
        m.material.color.setHex(b.colorHex);
        m.material.opacity = Math.max(0, 1 - u);
      } else {
        m.visible = false;
      }
    }

    // Celebratory finish-line confetti
    if (showConfettiAt) {
      confettiGroup.visible = true;
      confettiGroup.position.set(showConfettiAt.x, showConfettiAt.y + 0.5, showConfettiAt.z);
      for (const p of confettiPieces) {
        const t = timeSec * p.speed + p.angle;
        const y = ((p.height - timeSec * 2.2) % 9.5 + 9.5) % 9.5;
        p.mesh.position.set(Math.cos(t * 0.6) * p.radius, y, Math.sin(t * 0.6) * p.radius);
        p.mesh.rotation.set(t * 3.1, t * 2.2, t);
      }
    } else {
      confettiGroup.visible = false;
    }
  }

  return {
    syncWorld,
    stampSkidPair,
  };
}
