// Detailed 3D kart & leaning driver builder, articulated wheels, boost flames, 3-tier drift sparks, skidmarks, and item visuals.

import * as THREE from '../vendor/three.module.min.js';
import { DRIFT_TIERS, ITEM_TYPES } from './config.js';
import { batchPaint, paintDriverAndBody } from './paint.js';
import { createPositionPip, createStunOrbit } from './signals.js';
import { createNumberPlateTexture } from './textures.js';

export function createKartVisual(kartState) {
  const { racer } = kartState;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bodyMat = new THREE.MeshStandardMaterial({ color: racer.bodyHex, roughness: 0.29, metalness: 0.04, emissive:racer.bodyHex, emissiveIntensity:0.26 });
  const accentMat = new THREE.MeshStandardMaterial({ color: racer.accentHex, roughness: 0.35, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.27 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x25283a, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: racer.accentHex, roughness: 0.3, metalness: 0.19 });

  // Grounded dark soft contact shadow directly under kart
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 20),
    new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.42, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.05;
  root.add(shadowMesh);

  const driverGroup=paintDriverAndBody(bodyPivot,racer,bodyMat,accentMat,darkMat,chromeMat);
  batchPaint(bodyPivot,true);
  batchPaint(driverGroup,true);
  const pip=createPositionPip(racer);
  root.add(pip.sprite);

  const numTex = createNumberPlateTexture(racer.number, '#ffffff', racer.cssColor);
  const numPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.81, 0.54),
    new THREE.MeshBasicMaterial({ map: numTex, side: THREE.DoubleSide })
  );
  numPlate.position.set(0, 0.94, -1.77);
  numPlate.rotation.y = Math.PI;
  bodyPivot.add(numPlate);

  // Twin chrome exhaust pipes + dynamic layered boost flames
  const boostFlames = [];
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.65, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.18;
    pipe.position.set(side * 0.59, 0.70, -1.52);
    bodyPivot.add(pipe);
    const port=new THREE.Mesh(new THREE.CylinderGeometry(0.165,0.165,0.08,14),darkMat);
    port.rotation.x=Math.PI/2;
    port.position.set(side*0.59,0.64,-1.85);
    bodyPivot.add(port);

    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.31, 2.4, 12), outerFlameMat);
    outerFlame.rotation.x = -Math.PI / 2;
    outerFlame.position.set(side * 0.59, 0.70, -2.85);
    outerFlame.visible = false;
    bodyPivot.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.194, 1.64, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerFlame.rotation.x = -Math.PI / 2;
    innerFlame.position.set(side * 0.59, 0.70, -2.42);
    innerFlame.visible = false;
    bodyPivot.add(innerFlame);

    boostFlames.push({ outerFlame, outerFlameMat, innerFlame });
  }

  // Articulated 4 rubber slick wheels with alloy rims
  const frontWheelPivots = [];
  const spinWheels = [];
  const wheelCoords = [
    [-1.08, 0.45, 1.05, 0.45, 0.42, true],
    [1.08, 0.45, 1.05, 0.45, 0.42, true],
    [-1.16, 0.53, -1.06, 0.53, 0.56, false],
    [1.16, 0.53, -1.06, 0.53, 0.56, false],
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

    const lip = new THREE.Mesh(new THREE.TorusGeometry(rad*0.81,0.027,5,22),bodyMat);
    lip.rotation.y=Math.PI/2;
    lip.position.x=Math.sign(wx)*(width*0.5+0.016);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rad*0.29,rad*0.29,width+0.07,6),darkMat);
    hub.rotation.z=Math.PI/2;
    wheelGroup.add(lip,hub);
    for(const side of [-1,1]) {
      const seam=new THREE.Mesh(new THREE.CylinderGeometry(rad+0.004,rad+0.004,0.042,14,1,true),darkMat);
      seam.rotation.z=Math.PI/2;
      seam.position.x=width*side*0.26;
      wheelGroup.add(seam);
    }
    batchPaint(wheelGroup);
    pivot.add(wheelGroup);
    bodyPivot.add(pivot);
    if (isFront) frontWheelPivots.push(pivot);
    spinWheels.push(wheelGroup);
  }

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
  for (let i = 0; i < 34; i++) {
    const isCore = i % 3 === 0;
    const shard = new THREE.Mesh(
      new THREE.ConeGeometry(isCore ? 0.035 : 0.065, isCore ? 0.47 : 0.72, 4),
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
  const wheelGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 8), sparkGlowMat);
  wheelGlowL.position.set(-1.23, 0.24, -1.48);
  wheelGlowL.visible = false;
  const wheelGlowR = wheelGlowL.clone();
  wheelGlowR.position.x = 1.23;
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

  const spinHalo=createStunOrbit();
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
      state.roll, 'YXZ'
    );

    // Post-hit invulnerability smooth pulse
    const invulnFlash = state.invulnTimer > 0 && state.spinTimer <= 0 && Math.floor(timeSec * 16) % 2 === 0;
    bodyMat.emissive.setHex(invulnFlash ? 0xffffff : racer.bodyHex);
    bodyMat.emissiveIntensity=invulnFlash ? 0.88 : 0.26;
    pip.sprite.visible=!state.isPlayer && !state.finished && !state.spinTimer && state.speed>2;
    if(pip.sprite.visible) pip.set(state.rank,!!state.incomingThreat);
    spinHalo.rotation.z=Math.sin(timeSec*9)*0.23;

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
    const boosting = (state.boostTimer > 0 || state.warpTimer > 0) && !state.finished;
    for (const f of boostFlames) {
      f.outerFlame.visible = boosting;
      f.innerFlame.visible = boosting;
      if (boosting) {
        const flicker = 0.82 + Math.sin(timeSec * 52 + f.outerFlame.position.x * 10) * 0.09;
        const powerScale = state.warpTimer > 0 ? 1.55 : 1.05 + Math.min(0.45, state.boostPower * 0.015);
        f.outerFlame.scale.set(1.0, flicker * powerScale, 1.0);
        f.innerFlame.scale.set(1.0, flicker * powerScale * 0.9, 1.0);
        f.outerFlame.position.z=-1.87-f.outerFlame.scale.y*1.2;
        f.innerFlame.position.z=-1.87-f.innerFlame.scale.y*0.82;
        f.outerFlameMat.color.setHex(state.warpTimer > 0 ? 0xc084fc : (state.boostColor || 0x38bdf8));
      }
    }

    // 3-Tier Drift Sparks spraying cleanly outward & behind rear slicks (keeps #01 rear wing crisp!)
    const showSparks = state.drifting && state.grounded && !state.finished;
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
        const side=sp.side;
        const arc=0.69+sp.spread*0.55;
        sp.mesh.position.set(
          side*(1.18+life*(1.22+sp.spread)*intensity),
          0.19+Math.sin(life*Math.PI)*arc*intensity,
          -1.29-life*(1.5+sp.seed)*intensity
        );
        sp.mesh.rotation.set(-Math.PI/2+Math.cos(life*Math.PI)*arc,0,-side*(0.56+sp.spread*0.32));
        const s = (1 - life * 0.65) * (0.72 + state.driftTier * 0.26);
        sp.mesh.scale.set(s, s * 1.15, s);
      }
    } else {
      for (const sp of sparkShards) sp.mesh.visible = false;
    }

    // Aegis shield, Slipstream Warp halo, single-spin stars, and incoming threat lock ring
    const shielded = state.shieldTimer > 0 && !state.finished;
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
