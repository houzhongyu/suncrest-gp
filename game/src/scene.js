// Three.js sunlit 3D world builder: sky dome, lighting, ocean/canyon terrain, track ribbons, curbs, shortcuts, and coastal landmarks.

import * as THREE from '../vendor/three.module.min.js';
import {
  createAsphaltTexture,
  createBoostPadTexture,
  createCheckerTexture,
  createCornerChevronTexture,
  createCurbTexture,
  createGantryBannerTexture,
  createOceanTexture,
  createPierTexture,
  createShoulderTexture,
} from './textures.js';
import { evaluateTrackFrame, getGridSlotTransform } from './tracks.js';

import { batchPaint } from './paint.js';
import { buildBeaconIsland, markShortcutRamp } from './coast.js';

function buildBankedTrackRibbon(samples, leftOffset, rightOffset, yOffset, uScale, vTileLength, closed = true) {
  const count = closed ? samples.length : samples.length - 1;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  let accumV = 0;
  const ringCount = closed ? samples.length + 1 : samples.length;

  for (let i = 0; i < ringCount; i++) {
    const s = samples[i % samples.length];
    if (i > 0) {
      const prev = samples[(i - 1) % samples.length];
      accumV += Math.hypot(s.x - prev.x, s.y - prev.y, s.z - prev.z);
    }
    const v = accumV / vTileLength;
    const bank = s.bank ?? 0;

    const lx = s.x + s.rx * leftOffset;
    const ly = s.y + yOffset - Math.sin(bank) * leftOffset;
    const lz = s.z + s.rz * leftOffset;

    const rx = s.x + s.rx * rightOffset;
    const ry = s.y + yOffset - Math.sin(bank) * rightOffset;
    const rz = s.z + s.rz * rightOffset;

    positions.push(lx, ly, lz, rx, ry, rz);

    // Up normal slightly tilted with road banking
    const nx = -s.rx * Math.sin(bank);
    const ny = Math.cos(bank);
    const nz = -s.rz * Math.sin(bank);
    normals.push(nx, ny, nz, nx, ny, nz);
    uvs.push(0, v, uScale, v);
  }

  for (let i = 0; i < count; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Counter-clockwise winding viewed from +Y up: (b-a) x (c-a) points +Y
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildSkyDome(track) {
  const geo = new THREE.SphereGeometry(780, 32, 20);
  const pos = geo.attributes.position;
  const colors = [];
  const top = new THREE.Color(track.skyTop);
  const mid = new THREE.Color(track.skyMid);
  const horizon = new THREE.Color(track.skyHorizon);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 780;
    if (y > 0.28) {
      tmp.copy(mid).lerp(top, Math.min(1, (y - 0.28) / 0.65));
    } else if (y > -0.05) {
      tmp.copy(horizon).lerp(mid, Math.max(0, (y + 0.05) / 0.33));
    } else {
      tmp.copy(horizon);
    }
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(geo, mat);
}

function createPalmTree(scale = 1) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.88 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22a655, roughness: 0.62, side: THREE.DoubleSide });

  let y = 0;
  let leanX = 0;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.32 - i * 0.03, 0.38 - i * 0.03, 2.2, 6), trunkMat);
    seg.position.set(leanX, y + 1.0, 0);
    seg.rotation.z = -0.07 * (i + 1);
    seg.castShadow = true;
    group.add(seg);
    y += 1.95;
    leanX += 0.24 * (i + 0.6);
  }

  const crown = new THREE.Group();
  crown.position.set(leanX-0.6, y + 0.2, 0);
  for (let f = 0; f < 10; f++) {
    const angle = (f / 10) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.4, 4), leafMat);
    frond.scale.set(1.04, 1.18, 0.38);
    frond.position.set(Math.cos(angle) * 2.1, -0.3, Math.sin(angle) * 2.1);
    frond.rotation.set(0,-angle,-Math.PI*(f%2?0.59:0.45),'YXZ');
    frond.castShadow = true;
    crown.add(frond);
  }
  group.add(crown);
  group.scale.setScalar(scale);
  return group;
}

function createCoastalVilla(scale = 1, accentColor = 0xd95338) {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.3 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(11, 7.5, 8.5), wallMat);
  base.position.y = 3.75;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.8, 4), roofMat);
  roof.position.y = 9.3;
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  group.add(roof);

  // Warm sunlit windows on front facade
  for (const wx of [-3.0, 0, 3.0]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), winMat);
    win.position.set(wx, 4.4, 4.28);
    group.add(win);
  }

  group.scale.setScalar(scale);
  return group;
}

function createGrandstand(length = 42) {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

  // Tiered spectator steps
  for (let tier = 0; tier < 4; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(length, 1.4, 2.4), concreteMat);
    step.position.set(0, 0.7 + tier * 1.3, tier * 2.1);
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);

    // Colorful spectator dots along each tier
    const colors = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316, 0xffffff];
    for (let x = -length * 0.45; x <= length * 0.45; x += 1.55) {
      const fanMat = new THREE.MeshStandardMaterial({
        color: colors[Math.abs(Math.floor(x * 7 + tier * 3)) % colors.length],
        roughness: 0.65,
      });
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.39, 1.12, 7), fanMat);
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.37,9,6),new THREE.MeshStandardMaterial({color:tier%2 ? 0xffbb85:0xdd8954}));
      head.position.set(x,2.74+tier*1.3,tier*2.1);
      group.add(head);
      fan.position.set(x, 1.9 + tier * 1.3, tier * 2.1);
      group.add(fan);
    }
  }

  // Sun canopy roof + support pillars
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.5, 11), roofMat);
  canopy.position.set(0, 10.6, 3.6);
  canopy.rotation.x = 0.14;
  canopy.castShadow = true;
  group.add(canopy);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(length + 2.2, 0.85, 0.4), trimMat);
  fascia.position.set(0, 9.7, -1.7);
  group.add(fascia);

  for (const px of [-length * 0.44, 0, length * 0.44]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 10.2, 8), concreteMat);
    post.position.set(px, 5.1, 7.6);
    group.add(post);
  }
  return group;
}

function createSailboat() {
  const group = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.1, 7.4),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 })
  );
  hull.position.y = 0.4;
  group.add(hull);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.3, 7.45),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
  );
  stripe.position.y = 0.65;
  group.add(stripe);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 10.5, 6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  mast.position.y = 5.6;
  group.add(mast);

  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 1.5, 0.1,
    0, 10.2, 0.1,
    0, 1.8, -4.4,
  ], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.6, side: THREE.DoubleSide })
  );
  group.add(sail);

  return group;
}

function isClearOfTrack(track, x, z, minRoadDist = 26) {
  for (let i = 0; i < track.samples.length; i += 3) {
    const s = track.samples[i];
    if (Math.hypot(x - s.x, z - s.z) < minRoadDist) return false;
  }
  for (const sc of track.shortcuts) {
    for (let i = 0; i < sc.samples.length; i += 2) {
      const s = sc.samples[i];
      if (Math.hypot(x - s.x, z - s.z) < 16) return false;
    }
  }
  return true;
}

export function buildTrackScene(track) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(track.fogColor, 0.00248);

  // Sky dome & glowing solar disc
  scene.add(buildSkyDome(track));

  const sunVec = new THREE.Vector3(...track.sunDir).normalize();
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(28, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false })
  );
  sunDisc.position.copy(sunVec).multiplyScalar(540);
  scene.add(sunDisc);

  // Crisp sunlit lighting rig
  const hemiLight = new THREE.HemisphereLight(0xfffbff, 0xdacbf2, 2.02);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(track.sunColor, 2.17);
  sunLight.position.copy(sunVec).multiplyScalar(190);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 420;
  const shadowSpan = 69;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Fluffy high coastal clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 320 + (i % 3) * 75;
    const cloud = new THREE.Group();
    for (let b = 0; b < 3; b++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(16 + (b === 1 ? 8 : 0), 10, 8), cloudMat);
      puff.scale.set(1.5, 0.65, 1.0);
      puff.position.set((b - 1) * 16, b === 1 ? 5 : 0, (b % 2) * 5);
      cloud.add(puff);
    }
    cloud.position.set(Math.cos(a) * r, 87 + (i % 4) * 17, Math.sin(a) * r);
    scene.add(cloud);
  }

  // Sparkling ocean or canyon basin plane
  const oceanTex = createOceanTexture();
  const waterMat = track.theme === 'coastal'
    ? new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.25, metalness: 0.12 })
    : new THREE.MeshStandardMaterial({ color: 0x9c5230, roughness: 0.95 });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = track.waterLevel;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Main island terrain apron positioned below road elevation (leaves turquoise bay open on the eastern cove!)
  const islandGeo = new THREE.CylinderGeometry(182, 224, 2.2, 40);
  const islandMat = new THREE.MeshStandardMaterial({ color: track.grassColor, roughness: 0.92 });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(-54, track.waterLevel + 0.15, 44);
  island.scale.set(1.04, 1, 1.24);
  island.receiveShadow = true;
  scene.add(island);

  // Road, curbs, and off-road shoulder ribbons
  const asphaltTex = createAsphaltTexture(track.theme);
  const curbTex = createCurbTexture(track.theme);
  const shoulderTex = createShoulderTexture(track.theme);
  const hw = track.roadHalfWidth;
  const cw = track.curbWidth;
  const sw = track.shoulderWidth;

  const roadMesh = new THREE.Mesh(
    buildBankedTrackRibbon(track.samples, -hw, hw, 0.0, 1, 18, true),
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.78, metalness: 0.06, side: THREE.DoubleSide })
  );
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Support embankment skirt under elevated road sections so track always feels grounded and solid
  const roadSkirtMat = new THREE.MeshStandardMaterial({
    color: track.theme === 'canyon' ? 0xa35634 : 0xc6b087,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const skirtLeftGeo = buildBankedTrackRibbon(track.samples, -(hw + cw + sw + 9), -(hw + cw + sw), -4.5, 1, 24, true);
  const skirtRightGeo = buildBankedTrackRibbon(track.samples, hw + cw + sw, hw + cw + sw + 9, -4.5, 1, 24, true);
  scene.add(new THREE.Mesh(skirtLeftGeo, roadSkirtMat));
  scene.add(new THREE.Mesh(skirtRightGeo, roadSkirtMat));

  // Crisp raised alternating red-and-cream apex curbs along BOTH road edges!
  const curbMat = new THREE.MeshStandardMaterial({ map:curbTex, emissive:0xffffff,emissiveMap:curbTex,emissiveIntensity:0.22,side:THREE.DoubleSide });
  const leftCurb = new THREE.Mesh(buildBankedTrackRibbon(track.samples, -(hw + cw), -hw, 0.06, 1, 12.6, true), curbMat);
  const rightCurb = new THREE.Mesh(buildBankedTrackRibbon(track.samples, hw, hw + cw, 0.06, 1, 12.6, true), curbMat);
  leftCurb.receiveShadow = true;
  rightCurb.receiveShadow = true;
  scene.add(leftCurb, rightCurb);

  // Off-road sandy/grassy shoulders
  const shoulderMat = new THREE.MeshStandardMaterial({ map: shoulderTex, roughness: 0.92, side: THREE.DoubleSide });
  const leftShoulder = new THREE.Mesh(buildBankedTrackRibbon(track.samples, -(hw + cw + sw), -(hw + cw), -0.04, 1, 16, true), shoulderMat);
  const rightShoulder = new THREE.Mesh(buildBankedTrackRibbon(track.samples, hw + cw, hw + cw + sw, -0.04, 1, 16, true), shoulderMat);
  leftShoulder.receiveShadow = true;
  rightShoulder.receiveShadow = true;
  scene.add(leftShoulder, rightShoulder);

  // Sleek outer motorsport guardrail ribbon along both shoulder edges
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide });
  const leftRail = new THREE.Mesh(buildBankedTrackRibbon(track.samples, -(hw + cw + sw - 0.1), -(hw + cw + sw - 0.7), 0.92, 1, 14, true), railMat);
  const rightRail = new THREE.Mesh(buildBankedTrackRibbon(track.samples, hw + cw + sw - 0.7, hw + cw + sw - 0.1, 0.92, 1, 14, true), railMat);
  // Leave the actual route openings clear, including the solid crash barrier.
  for (const side of [-1,1]){
    const rail=side<0?leftRail:rightRail;
    const edge=side*(hw+cw+sw-0.35);
    const verts=rail.geometry.attributes.position;
    for(let i=0;i<=track.samples.length;i++){
      const s=track.samples[i%track.samples.length];
      const gap=side>0 && track.shortcuts.some(sc=>Math.min(Math.abs(s.t-sc.entryT),Math.abs(s.t-sc.exitT))<0.036);
      const y=s.y-Math.sin(s.bank)*edge+(gap?-1.4:0);
      for(let j=0;j<2;j++) verts.setXYZ(i*2+j,s.x+s.rx*edge,y+1.08*j,s.z+s.rz*edge);
    }
    rail.geometry.computeVertexNormals();
    scene.add(rail);
  }

  // Outer guardrail posts & crisp corner chevron warning boards
  const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.35, 6);
  const postWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const postCoralMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
  const chevronMat = new THREE.MeshStandardMaterial({ map: createCornerChevronTexture(), roughness: 0.45 });

  for (let i = 0; i < track.samples.length; i += 4) {
    const s = track.samples[i];
    // Skip posts at shortcut openings so shortcuts stay wide open and visually inviting!
    const nearShortcut = track.shortcuts.some(
      (sc) => Math.abs(s.t - sc.entryT) < 0.032 || Math.abs(s.t - sc.exitT) < 0.032
    );
    if (nearShortcut) continue;

    for (const side of [-1, 1]) {
      const edgeDist = hw + cw + sw - 0.5;
      const px = s.x + s.rx * side * edgeDist;
      const pz = s.z + s.rz * side * edgeDist;
      const post = new THREE.Mesh(postGeo, (i / 4) % 2 === 0 ? postWhiteMat : postCoralMat);
      post.position.set(px, s.y + 0.65 - Math.sin(s.bank)*side*edgeDist, pz);
      scene.add(post);
    }

    // Place crisp yellow-black directional chevron sign on outer side of sharp corners
    if (Math.abs(s.curvature) > 0.18 && i % 8 === 0) {
      const outerSide = s.curvature > 0 ? 1 : -1;
      const dist = hw + cw + 4.8;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.7, 0.35), chevronMat);
      sign.position.set(s.x + s.rx * outerSide * dist, s.y + 2.1-Math.sin(s.bank)*outerSide*dist, s.z + s.rz * outerSide * dist);
      sign.rotation.y = Math.atan2(s.tx, s.tz) + (outerSide > 0 ? -0.35 : 0.35);
      if (outerSide>0) sign.rotation.z=Math.PI;
      sign.castShadow = true;
      scene.add(sign);
    }
  }

  // Checkered Start/Finish Line & 6 Painted Starting Grid Boxes
  const startFrame = evaluateTrackFrame(track, 0);
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(hw * 2, 6.8),
    new THREE.MeshBasicMaterial({map:createCheckerTexture()})
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -startFrame.heading;
  startLine.position.set(startFrame.x, startFrame.y + 0.045, startFrame.z);
  startLine.receiveShadow = true;
  scene.add(startLine);

  const gridBoxMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.92 });
  for (let slot = 0; slot < 6; slot++) {
    const g = getGridSlotTransform(track, slot);
    const boxGroup = new THREE.Group();
    boxGroup.position.set(g.x, g.y + 0.04, g.z);
    boxGroup.rotation.y = g.heading;

    // Front stop bar + left/right bracket ticks painted cleanly on asphalt
    const frontBar = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.42), gridBoxMat);
    frontBar.rotation.x = -Math.PI / 2;
    frontBar.position.set(0, 0, 2.4);
    const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.2), gridBoxMat);
    leftBar.rotation.x = -Math.PI / 2;
    leftBar.position.set(-1.6, 0, 1.45);
    const rightBar = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.2), gridBoxMat);
    rightBar.rotation.x = -Math.PI / 2;
    rightBar.position.set(1.6, 0, 1.45);
    boxGroup.add(frontBar, leftBar, rightBar);
    scene.add(boxGroup);
  }

  // Monumental Start/Finish Gantry Arch with interactive 3-2-1-GO Signal Lights!
  const gantry = new THREE.Group();
  gantry.position.set(startFrame.x, startFrame.y, startFrame.z);
  gantry.rotation.y = startFrame.heading;

  const towerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const accentTowerMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.48 });
  const spanHalf = hw + cw + 1.6;
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 12.6, 2.2), towerMat);
    tower.position.set(side * spanHalf, 6.3, 0);
    tower.castShadow = true;
    gantry.add(tower);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.15, 3.0, 2.3), accentTowerMat);
    stripe.position.set(side * spanHalf, 2.2, 0);
    gantry.add(stripe);
  }

  const bannerTex = createGantryBannerTexture(track.name);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(spanHalf * 2 + 2.4, 3.8, 1.4),
    [
      accentTowerMat, accentTowerMat, accentTowerMat, accentTowerMat,
      new THREE.MeshBasicMaterial({ map: bannerTex }),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    ]
  );
  banner.position.set(0, 11.4, 0);
  banner.castShadow = true;
  gantry.add(banner);

  // Four overhead race countdown light pods visible from BOTH grid side (-Z) and finish side (+Z)!
  const lightBox = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 2.0, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  lightBox.position.set(0, 8.6, 0);
  gantry.add(lightBox);

  const gantryLights = [];
  for (let i = 0; i < 4; i++) {
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x111827,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });
    const lampFront = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), lampMat);
    lampFront.position.set(-3.6 + i * 2.4, 8.6, -0.68);
    const lampBack = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), lampMat);
    lampBack.position.set(-3.6 + i * 2.4, 8.6, 0.68);
    gantry.add(lampFront, lampBack);
    gantryLights.push(lampMat);
  }
  scene.add(gantry);

  // Boost Chevron Pads (with animated UV flow)
  const boostTex = createBoostPadTexture();
  const boostMat = new THREE.MeshStandardMaterial({
    map: boostTex,
    emissive: 0x0284c7,
    emissiveMap: boostTex,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  for (const pad of track.boostPadWorld) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pad.width, pad.length), boostMat);
    mesh.rotation.set(-Math.PI/2-Math.asin(pad.ty),pad.heading+Math.PI,0,'YXZ');
    mesh.position.set(pad.x, pad.y + 0.08, pad.z);
    scene.add(mesh);
  }

  // Explicit 3D Shortcut Structures (Timber Pier Jump & Limestone Cliff Arch)
  const pierTex = createPierTexture(track.theme);
  const pierMat = new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.72, side: THREE.DoubleSide });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 });
  const goldBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: track.theme === 'canyon' ? 0xc2653b : 0xe7d9be,
    roughness: 0.85,
  });

  for (const sc of track.shortcuts) {
    markShortcutRamp(scene,sc,buildBankedTrackRibbon,boostMat);
    const scMesh = new THREE.Mesh(
      buildBankedTrackRibbon(sc.samples, -sc.halfWidth, sc.halfWidth, 0.04, 1, 11, false),
      pierMat
    );
    scMesh.receiveShadow = true;
    scMesh.castShadow = true;
    scene.add(scMesh);

    // Timber pilings supporting elevated pier bridges over water/gorge
    if (sc.kind === 'pier') {
      for (let i = 4; i < sc.samples.length - 4; i += 6) {
        const s = sc.samples[i];
        const h = Math.max(2, s.y - track.waterLevel + 1.5);
        for (const side of [-1, 1]) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, h, 8), pilingMat);
          piling.position.set(s.x + s.rx * side * (sc.halfWidth - 0.5), s.y - h * 0.5, s.z + s.rz * side * (sc.halfWidth - 0.5));
          scene.add(piling);
        }
      }
    } else if (sc.kind === 'arch') {
      // Grand limestone archway spanning the off-road shortcut cut!
      const mid = sc.samples[Math.floor(sc.samples.length * 0.45)];
      const arch = new THREE.Group();
      arch.position.set(mid.x, mid.y, mid.z);
      arch.rotation.y = Math.atan2(mid.tx, mid.tz);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.5, 3.4), stoneMat);
        pillar.position.set(side * (sc.halfWidth + 1.8), 5.75, 0);
        pillar.castShadow = true;
        arch.add(pillar);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry((sc.halfWidth + 3.2) * 2, 2.8, 3.8), stoneMat);
      lintel.position.set(0, 11.8, 0);
      lintel.castShadow = true;
      arch.add(lintel);
      scene.add(arch);
    }

    // Golden entrance marker portal posts so players spot shortcuts naturally while racing!
    const ent = sc.samples[3];
    const portal = new THREE.Group();
    portal.position.set(ent.x, ent.y, ent.z);
    portal.rotation.y = Math.atan2(ent.tx, ent.tz);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.2, 8), goldBeaconMat);
      pole.position.set(side * (sc.halfWidth + 0.6), 3.1, 0);
      portal.add(pole);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((sc.halfWidth + 1.0) * 2, 0.65, 0.5), goldBeaconMat);
    bar.position.set(0, 6.2, 0);
    portal.add(bar);
    scene.add(portal);
  }

  // Alternating sail flags outline the outer edges of the exposed turns.
  for(let i=0;i<track.samples.length;i+=5) {
    const s=track.samples[i];
    if(Math.abs(s.curvature)<0.14) continue;
    const side=Math.sign(s.curvature), d=side*(hw+cw+sw-1);
    const flag=new THREE.Group();
    flag.position.set(s.x+s.rx*d,s.y-Math.sin(s.bank)*d,s.z+s.rz*d);
    flag.rotation.y=Math.atan2(s.tx,s.tz)+side*0.7;
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.106,7.5,6),towerMat);
    mast.position.y=3.7;
    const cloth=new THREE.Mesh(new THREE.BoxGeometry(1.64,5.25,0.12),i%2?accentTowerMat:new THREE.MeshStandardMaterial({color:0x0861ee}));
    cloth.position.set(0.82,4.8,0);
    cloth.rotation.z=-0.09;
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.61,0.16),towerMat);
    stripe.position.set(0.81,5.2,0);
    stripe.rotation.z=0.28;
    flag.add(mast,cloth,stripe);scene.add(flag);
  }

  // Spectator Grandstands beside the Home Straight and Marina Merge
  const gs1 = createGrandstand(48);
  gs1.position.set(startFrame.x - 19, startFrame.y, startFrame.z - 12);
  gs1.rotation.y = -Math.PI * 0.5;
  scene.add(gs1);

  const gs2 = createGrandstand(38);
  gs2.position.set(startFrame.x + 19, startFrame.y, startFrame.z + 18);
  gs2.rotation.y = Math.PI * 0.5;
  scene.add(gs2);

  // Scenic Mediterranean Villas, Palm Trees, Hills, and Sailboats (all verified clear of road!)
  const hillMat = new THREE.MeshStandardMaterial({
    color: track.theme === 'canyon' ? 0xb85c34 : 0x56a85c,
    roughness: 0.92,
  });
  const cliffPositions = [
    [-210, -165, 42, 28],
    [-40, -295, 58, 36],
    [135, -265, 46, 30],
    [-225, 110, 48, 26],
    [-10, 290, 56, 32],
    [185, 210, 52, 30],
    [-25, 90, 26, 16],
    [-35, -60, 28, 18],
  ];
  for (const [hx, hz, rad, height] of cliffPositions) {
    if (!isClearOfTrack(track, hx, hz, rad * 0.65 + 16)) continue;
    const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(rad,0), hillMat);
    hill.position.set(hx,track.waterLevel-0.4,hz);
    hill.scale.y=height/rad;
    hill.receiveShadow = true;
    scene.add(hill);
  }

  const villaSpots = [
    [-190, -50, 1.3, 0.9, 0xd95338],
    [-188, -110, 1.15, 0.7, 0xe87b35],
    [-70, -252, 1.4, 0.2, 0xd95338],
    [25, -255, 1.3, -0.3, 0xca4332],
    [-15, 112, 1.25, 2.4, 0xe87b35],
    [15, 262, 1.35, 3.0, 0xd95338],
    [152, 200, 1.25, 2.2, 0xc94a36],
  ];
  for (const [vx, vz, vs, rot, roofCol] of villaSpots) {
    if (!isClearOfTrack(track, vx, vz, 24)) continue;
    const villa = createCoastalVilla(vs, roofCol);
    villa.position.set(vx, 1.2, vz);
    villa.rotation.y = rot;
    scene.add(villa);
  }

  // Deterministic palm / cypress placement ringing the circuit with generous clearance
  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < track.samples.length; i += 6) {
    const s = track.samples[i];
    for (const side of [-1, 1]) {
      const dist = hw + cw + sw + 3.5 + rand() * 10;
      const tx = s.x + s.rx * side * dist;
      const tz = s.z + s.rz * side * dist;
      // Don't plant palms in the open eastern bay water
      if (track.theme === 'coastal' && tx > 110 && tz < -15 && tz > -160) continue;
      if (!isClearOfTrack(track, tx, tz, hw + cw + sw + 2.5)) continue;
      const palm = createPalmTree(0.9 + rand() * 0.55);
      palm.position.set(tx, Math.max(0.5, s.y - 0.8), tz);
      palm.rotation.y = rand() * Math.PI * 2;
      scene.add(palm);
    }
  }

  if(track.theme==='coastal') {
    buildBeaconIsland(scene,249,28,track.waterLevel,0.86);
    buildBeaconIsland(scene,-185,-127,track.waterLevel,0.84);
  }
  batchPaint(scene);

  // Sailboats on the sparkling turquoise bay (coastal theme)
  const boats = [];
  if (track.theme === 'coastal') {
    const boatCoords = [
      [275, -135, 0.6],
      [295, -25, -0.4],
      [255, 85, 1.1],
      [165,-82,0.85],
      [210, -210, -0.8],
    ];
    for (const [bx, bz, rot] of boatCoords) {
      const boat = createSailboat();
      boat.position.set(bx, track.waterLevel + 0.1, bz);
      boat.rotation.y = rot;
      scene.add(boat);
      boats.push({ mesh: boat, baseZ: bz, phase: bx * 0.1 });
    }
  }

  function updateEnvironment(timeSec, focusPos, countdownVal, racingActive) {
    // Scroll boost pad glow & subtle ocean wave shimmer
    boostTex.offset.y = -timeSec * 1.9;
    if (track.theme === 'coastal') {
      oceanTex.offset.x = Math.sin(timeSec * 0.18) * 0.25;
      oceanTex.offset.y = timeSec * 0.04;
      for (const b of boats) {
        b.mesh.position.y = track.waterLevel + 0.12 + Math.sin(timeSec * 1.5 + b.phase) * 0.18;
        b.mesh.rotation.z = Math.sin(timeSec * 1.2 + b.phase) * 0.04;
      }
    }

    // Keep crisp shadow frustum centered around active player kart
    if (focusPos) {
      sunLight.target.position.set(focusPos.x, focusPos.y, focusPos.z);
      sunLight.position.set(
        focusPos.x + sunVec.x * 165,
        focusPos.y + sunVec.y * 165,
        focusPos.z + sunVec.z * 165
      );
    }

    // Drive Start/Finish gantry 3-2-1-GO signal lights
    if (racingActive) {
      for (const mat of gantryLights) {
        mat.color.setHex(0x22c55e);
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 1.6;
      }
    } else {
      const litCount = countdownVal <= 0.2 ? 4 : countdownVal <= 1.1 ? 3 : countdownVal <= 2.1 ? 2 : 1;
      for (let i = 0; i < gantryLights.length; i++) {
        if (i < litCount) {
          const isAmber = litCount === 3 && i === 2;
          const col = isAmber ? 0xf59e0b : 0xef4444;
          gantryLights[i].color.setHex(col);
          gantryLights[i].emissive.setHex(col);
          gantryLights[i].emissiveIntensity = 1.5;
        } else {
          gantryLights[i].color.setHex(0x1e293b);
          gantryLights[i].emissive.setHex(0x111827);
          gantryLights[i].emissiveIntensity = 0.15;
        }
      }
    }
  }

  return {
    scene,
    updateEnvironment,
  };
}
