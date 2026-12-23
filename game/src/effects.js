import * as THREE from '../vendor/three.module.min.js';
import { ITEM_TYPES } from './config.js';
import { createItemPrismTexture } from './textures.js';
import { createPositionPip, createPulseRings } from './signals.js';

export function createSkidsItemTrailsAndConfetti(scene, itemSystem) {
  // Persistent twin asphalt drift skidmarks (pooled flat quads laid along rear tires)
  const MAX_SKIDS = 260;
  const skidGeo = new THREE.PlaneGeometry(0.47, 2.45);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.72,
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
    const yaw = kart.heading + (kart.driftSlip || 0);
    const cosH = Math.cos(yaw);
    const sinH = Math.sin(yaw);
    const rx = cosH;
    const rz = -sinH;
    for (const side of [-0.95, 0.95]) {
      const quad = skids[skidCursor];
      skidCursor = (skidCursor + 1) % MAX_SKIDS;
      quad.visible = true;
      quad.position.set(
        kart.x - sinH * 1.05 + rx * side,
        kart.groundY + 0.105 + (kart.roll || 0)*side*0.43,
        kart.z - cosH * 1.05 + rz * side
      );
      quad.rotation.y = kart.heading;
    }
  }

  // Floating rotating Item Prisms + floor glow pads
  const prismTex = createItemPrismTexture();
  const prismGeo = new THREE.BoxGeometry(2.2,2.2,2.2);
  const prismMat = new THREE.MeshBasicMaterial({map:prismTex});
  const syncPulse = createPulseRings(scene);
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
    ring.position.y = -1.36;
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

    const marker=createPositionPip({cssColor:'#ff5d00'});
    marker.set(0,true);
    marker.sprite.position.y=1.65;
    g.add(marker.sprite);
    scene.add(g);
    return { group: g, orb, ring };
  }

  // Reuse retired projectiles. Their resources stay attached until the circuit is disposed.
  const spareBolts = [], spareMines = [];
  let skidTick = 0;

  function syncWorld(karts, timeSec, showConfettiAt = null) {
    syncPulse(itemSystem.waves);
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
        vis.cube.rotation.y = box.phase*0.49;
        vis.cube.rotation.x = Math.sin(box.phase * 0.7) * 0.21;
        vis.cube.position.y = Math.sin(box.phase * 1.4) * 0.35;
      }
    }

    // Sync Seeker Bolts
    const activeBoltIds = new Set();
    for (const bolt of itemSystem.bolts) {
      activeBoltIds.add(bolt.id);
      let mesh = boltMeshes.get(bolt.id);
      if (!mesh) {
        mesh = spareBolts.pop() ?? createBoltMesh();
        mesh.visible = true;
        boltMeshes.set(bolt.id, mesh);
      }
      mesh.position.set(bolt.x, bolt.y, bolt.z);
      mesh.rotation.y = bolt.heading;
    }
    for (const [id, mesh] of boltMeshes.entries()) {
      if (!activeBoltIds.has(id)) {
        mesh.visible = false;
        spareBolts.push(mesh);
        boltMeshes.delete(id);
      }
    }

    // Sync Flare Mines
    const activeMineIds = new Set();
    for (const mine of itemSystem.mines) {
      activeMineIds.add(mine.id);
      let vis = mineMeshes.get(mine.id);
      if (!vis) {
        vis = spareMines.pop() ?? createMineMesh();
        vis.group.visible = true;
        mineMeshes.set(mine.id, vis);
      }
      vis.group.position.set(mine.x, mine.y, mine.z);
      vis.orb.rotation.y = mine.pulse;
      const p = 0.88 + Math.sin(mine.pulse * 2.2) * 0.18;
      vis.ring.scale.setScalar(p);
    }
    for (const [id, vis] of mineMeshes.entries()) {
      if (!activeMineIds.has(id)) {
        vis.group.visible = false;
        spareMines.push(vis);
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
