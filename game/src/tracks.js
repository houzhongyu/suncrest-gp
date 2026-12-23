// Procedural 3D closed-loop tracks, elevation/banking frames, boost pads, item prism rows, and shortcuts.

export function mapShortcutProgress(track, shortcut) {
  const ends = [shortcut.samples[0], shortcut.samples.at(-1)];
  const [from, to] = ends.map(s => findNearestTrackPoint(track, s.x, s.z).t);
  shortcut.entryT = from;
  shortcut.exitT = to;
}

function catmullRom(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * u3
  );
}

function wrap01(t) {
  const m = t % 1;
  return m < 0 ? m + 1 : m;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export const TRACK_DEFINITIONS = [
  {
    id: 'solstice-bay',
    name: 'SOLSTICE BAY CIRCUIT',
    subtitle: 'Mediterranean Solar Coast · 2 Shortcuts',
    theme: 'coastal',
    roadHalfWidth: 10.2,
    curbWidth: 2.15,
    shoulderWidth: 8.6,
    waterLevel: -0.6,
    skyTop: 0x1d78d8,
    skyMid: 0x28bcff,
    skyHorizon: 0xfff5cb,
    fogColor: 0xdbeeff,
    sunColor: 0xfff5dc,
    sunDir: [0.55, 0.72, -0.42],
    terrainColor: 0xd8c394,
    grassColor: 0x4ca95c,
    // 15 clean clockwise control points with generous turn radii and zero overlap
    controlPoints: [
      [-135, 2.0, 95],     // 0: Exit onto Home Straight
      [-135, 2.0, 15],     // 1: Start / Finish Gantry & Grid
      [-135, 2.8, -85],    // 2: End of Home Straight
      [-105, 6.8, -170],   // 3: Turn 1 Solar Apex
      [-20, 10.2, -210],   // 4: Cliff Vista Overlook
      [75, 8.6, -185],     // 5: Cove Entry (Shortcut A entrance)
      [165, 4.5, -135],    // 6: Emerald Cove Bend
      [205, 2.6, -45],     // 7: Beach Hairpin
      [148, 3.0, 26],      // 8: Marina Merge (Shortcut A exit)
      [72, 4.4, 22],       // 9: Inland S-Bend Left
      [56, 7.6, 98],       // 10: Villa Ridge Climb
      [104, 6.8, 170],     // 11: Terrace Sweep
      [24, 5.2, 214],      // 12: Aqueduct Crest (Shortcut B entrance)
      [-68, 3.6, 194],     // 13: Sunset Hairpin
      [-126, 2.2, 154],    // 14: Final Corner Apex
    ],
    // Boost pads: normalized track parameter t, lateral offset (m), width, length
    boostPads: [
      { t: 0.145, offset: -3.2, width: 4.8, length: 10.5 },
      { t: 0.305, offset: 3.0, width: 4.8, length: 10.5 },
      { t: 0.485, offset: -2.5, width: 5.0, length: 11.0 },
      { t: 0.655, offset: 2.8, width: 4.8, length: 10.5 },
      { t: 0.875, offset: 0.0, width: 5.4, length: 11.5 },
    ],
    // Floating Item Prism rows across key decision points
    itemRows: [
      { t: 0.105, offsets: [-5.6, -1.9, 1.9, 5.6] },
      { t: 0.255, offsets: [-5.4, -1.8, 1.8, 5.4] },
      { t: 0.446, offsets: [-6.3, -2.1, 2.1, 6.3] },
      { t: 0.605, offsets: [-5.4, -1.8, 1.8, 5.4] },
      { t: 0.780, offsets: [-5.2, 0.0, 5.2] },
      { t: 0.935, offsets: [-5.0, 0.0, 5.0] },
    ],
    // Two authentic risk-reward shortcuts with explicit 3D splines, ramps, and clear visual cues
    shortcuts: [
      {
        id: 'timber-pier',
        name: 'TIMBER PIER JUMP',
        kind: 'pier',
        entryT: 0.325,
        exitT: 0.515,
        halfWidth: 4.8,
        points: [
          [82, 8.2, -172],
          [104, 6.6, -124],
          [124, 9.4, -76],   // Launch ramp crest over turquoise bay
          [134, 5.8, -28],
          [142, 3.1, 18],
        ],
        hasRampAt: 0.48,
        boostPadAt: 0.34,
      },
      {
        id: 'limestone-arch',
        name: 'CLIFF ARCH CUT',
        kind: 'arch',
        entryT: 0.785,
        exitT: 0.915,
        halfWidth: 4.9,
        points: [
          [44, 5.6, 198],
          [2, 5.0, 174],
          [-44, 4.2, 158],
          [-92, 3.0, 146],
          [-126, 2.2, 128],
        ],
        hasRampAt: null,
        boostPadAt: 0.52,
      },
    ],
  },
  {
    id: 'amber-canyon',
    name: 'AMBER CANYON LOOP',
    subtitle: 'Solar Mesa Gorge · 2 Shortcuts',
    theme: 'canyon',
    roadHalfWidth: 10.0,
    curbWidth: 2.15,
    shoulderWidth: 8.5,
    waterLevel: -4.0,
    skyTop: 0x2659a8,
    skyMid: 0xf49d6e,
    skyHorizon: 0xffe0a8,
    fogColor: 0xf7d8b4,
    sunColor: 0xffe4b5,
    sunDir: [-0.62, 0.64, -0.45],
    terrainColor: 0xc97449,
    grassColor: 0x9b8643,
    controlPoints: [
      [-130, 3.0, 90],
      [-130, 3.0, 10],
      [-130, 4.5, -85],
      [-85, 11.0, -175],
      [15, 14.5, -195],
      [115, 11.5, -160],
      [195, 6.0, -90],
      [185, 3.5, 10],
      [115, 6.0, 55],
      [55, 9.5, 105],
      [92, 8.0, 180],
      [10, 6.5, 212],
      [-78, 4.8, 185],
      [-122, 3.2, 142],
    ],
    boostPads: [
      { t: 0.135, offset: 0.0, width: 5.2, length: 11.0 },
      { t: 0.340, offset: -3.0, width: 4.8, length: 10.5 },
      { t: 0.530, offset: 2.8, width: 4.8, length: 10.5 },
      { t: 0.720, offset: -2.4, width: 4.8, length: 10.5 },
      { t: 0.895, offset: 0.0, width: 5.4, length: 11.5 },
    ],
    itemRows: [
      { t: 0.095, offsets: [-5.4, -1.8, 1.8, 5.4] },
      { t: 0.275, offsets: [-5.2, 0.0, 5.2] },
      { t: 0.470, offsets: [-5.4, -1.8, 1.8, 5.4] },
      { t: 0.675, offsets: [-5.2, 0.0, 5.2] },
      { t: 0.840, offsets: [-5.2, 0.0, 5.2] },
    ],
    shortcuts: [
      {
        id: 'solar-viaduct',
        name: 'SOLAR VIADUCT JUMP',
        kind: 'pier',
        entryT: 0.31,
        exitT: 0.50,
        halfWidth: 4.7,
        points: [
          [98, 11.2, -155],
          [120, 10.0, -104],
          [135, 12.6, -54],
          [134, 8.0, -4],
          [118, 6.0, 44],
        ],
        hasRampAt: 0.48,
        boostPadAt: 0.32,
      },
      {
        id: 'arroyo-cut',
        name: 'DRY ARROYO CUT',
        kind: 'arch',
        entryT: 0.76,
        exitT: 0.90,
        halfWidth: 4.8,
        points: [
          [38, 7.0, 198],
          [-6, 6.2, 174],
          [-56, 5.0, 155],
          [-102, 3.6, 138],
        ],
        hasRampAt: null,
        boostPadAt: 0.5,
      },
    ],
  },
];

function buildOpenSplineSamples(points, segments = 48) {
  const n = points.length;
  const samples = [];
  let totalLen = 0;
  for (let i = 0; i <= segments; i++) {
    const f = (i / segments) * (n - 1);
    const idx = Math.min(n - 2, Math.floor(f));
    const u = f - idx;
    const p0 = points[Math.max(0, idx - 1)];
    const p1 = points[idx];
    const p2 = points[Math.min(n - 1, idx + 1)];
    const p3 = points[Math.min(n - 1, idx + 2)];
    const x = catmullRom(p0[0], p1[0], p2[0], p3[0], u);
    const y = catmullRom(p0[1], p1[1], p2[1], p3[1], u);
    const z = catmullRom(p0[2], p1[2], p2[2], p3[2], u);
    if (i > 0) {
      const prev = samples[i - 1];
      totalLen += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
    }
    samples.push({ x, y, z, u: i / segments, s: totalLen, tx: 0, ty: 0, tz: 0, rx: 1, rz: 0 });
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[Math.max(0, i - 1)];
    const b = samples[Math.min(samples.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].tz = dz / len;
    const hLen = Math.hypot(dx, dz) || 1;
    // Right vector in XZ plane: cross(forward, up) = (-tz, 0, tx) normalized
    samples[i].rx = -dz / hLen;
    samples[i].rz = dx / hLen;
  }
  return { samples, length: totalLen };
}

export function buildTrack(trackId = 'solstice-bay') {
  const def = TRACK_DEFINITIONS.find((t) => t.id === trackId) ?? TRACK_DEFINITIONS[0];
  const pts = def.controlPoints;
  const n = pts.length;
  const rawCount = 720;
  const raw = [];
  let accumLen = 0;

  for (let i = 0; i < rawCount; i++) {
    const f = (i / rawCount) * n;
    const idx = Math.floor(f) % n;
    const u = f - Math.floor(f);
    const p0 = pts[(idx - 1 + n) % n];
    const p1 = pts[idx];
    const p2 = pts[(idx + 1) % n];
    const p3 = pts[(idx + 2) % n];
    const x = catmullRom(p0[0], p1[0], p2[0], p3[0], u);
    const y = catmullRom(p0[1], p1[1], p2[1], p3[1], u);
    const z = catmullRom(p0[2], p1[2], p2[2], p3[2], u);
    if (i > 0) {
      const prev = raw[i - 1];
      accumLen += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
    }
    raw.push({ x, y, z, s: accumLen });
  }
  const closeDist = Math.hypot(raw[0].x - raw[rawCount - 1].x, raw[0].y - raw[rawCount - 1].y, raw[0].z - raw[rawCount - 1].z);
  const totalLength = accumLen + closeDist;

  // Resample at uniform arc-length steps so parameter t is exact track progress!
  const sampleCount = 360;
  const samples = [];
  let rCursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetS = (i / sampleCount) * totalLength;
    while (rCursor < rawCount - 1 && raw[rCursor + 1].s < targetS) {
      rCursor++;
    }
    const a = raw[rCursor];
    const b = raw[(rCursor + 1) % rawCount];
    const segLen = rCursor === rawCount - 1 ? closeDist : (b.s - a.s);
    const alpha = segLen > 1e-6 ? clamp((targetS - a.s) / segLen, 0, 1) : 0;
    samples.push({
      t: i / sampleCount,
      s: targetS,
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
      z: a.z + (b.z - a.z) * alpha,
      tx: 0, ty: 0, tz: 0,
      rx: 1, ry: 0, rz: 0,
      curvature: 0,
      bank: 0,
    });
  }

  // Compute smooth tangents, right vectors, curvature, and subtle banking
  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const next = samples[(i + 2) % sampleCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].tz = dz / len;
    const hLen = Math.hypot(dx, dz) || 1;
    // Right-hand side when facing along tangent (tx, 0, tz) with Y up
    samples[i].rx = -dz / hLen;
    samples[i].rz = dx / hLen;
  }

  for (let i = 0; i < sampleCount; i++) {
    const pPrev = samples[(i - 3 + sampleCount) % sampleCount];
    const pNext = samples[(i + 3) % sampleCount];
    const yawA = Math.atan2(pPrev.tx, pPrev.tz);
    const yawB = Math.atan2(pNext.tx, pNext.tz);
    let diff = yawB - yawA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    samples[i].curvature = diff;
    samples[i].bank = clamp(-diff * 0.22, -0.09, 0.09);
  }

  // Find t index nearest the start/finish gantry (control point 1)
  const startTarget = pts[1];
  let bestStartIdx = 0;
  let bestStartDist = Infinity;
  for (let i = 0; i < sampleCount; i++) {
    const d = Math.hypot(samples[i].x - startTarget[0], samples[i].z - startTarget[2]);
    if (d < bestStartDist) {
      bestStartDist = d;
      bestStartIdx = i;
    }
  }

  // Rotate samples array so t=0 is EXACTLY the checkered Start/Finish line!
  const rotated = [];
  for (let i = 0; i < sampleCount; i++) {
    const src = samples[(bestStartIdx + i) % sampleCount];
    rotated.push({
      ...src,
      t: i / sampleCount,
      s: (i / sampleCount) * totalLength,
    });
  }

  // Build shortcut spline geometry data
  const shortcuts = def.shortcuts.map((sc) => {
    const built = buildOpenSplineSamples(sc.points, 56);
    return {
      ...sc,
      samples: built.samples,
      length: built.length,
    };
  });

  // Compute bounding box for minimap projection
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of rotated) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }

  const track = {
    ...def,
    samples: rotated,
    sampleCount,
    totalLength,
    shortcuts,
    bounds: { minX, maxX, minZ, maxZ },
    boostPadWorld: [],
    itemBoxSpecs: [],
  };

  for (const sc of shortcuts) mapShortcutProgress(track, sc);

  // Precompute boost pad world positions on main track and shortcuts
  for (const bp of def.boostPads) {
    const frame = evaluateTrackFrame(track, bp.t);
    track.boostPadWorld.push({
      x: frame.x + frame.rx * bp.offset,
      y: frame.y + 0.08 - Math.sin(frame.bank) * bp.offset,
      z: frame.z + frame.rz * bp.offset,
      tx: frame.tx,
      ty: frame.ty,
      tz: frame.tz,
      rx: frame.rx,
      rz: frame.rz,
      heading: Math.atan2(frame.tx, frame.tz),
      width: bp.width,
      length: bp.length,
      t: bp.t,
      offset: bp.offset,
      isShortcut: false,
    });
  }
  for (const sc of shortcuts) {
    if (sc.boostPadAt != null) {
      const idx = Math.floor(sc.boostPadAt * (sc.samples.length - 1));
      const f = sc.samples[idx];
      track.boostPadWorld.push({
        x: f.x,
        y: f.y + 0.08,
        z: f.z,
        tx: f.tx,
        ty: f.ty,
        tz: f.tz,
        rx: f.rx,
        rz: f.rz,
        heading: Math.atan2(f.tx, f.tz),
        width: sc.halfWidth * 1.8,
        length: 13.5,
        t: sc.entryT,
        offset: 0,
        isShortcut: true,
        shortcutId: sc.id,
      });
    }
  }

  // Precompute item prism spawns
  let boxId = 0;
  for (const row of def.itemRows) {
    const frame = evaluateTrackFrame(track, row.t);
    for (const off of row.offsets) {
      track.itemBoxSpecs.push({
        id: boxId++,
        t: row.t,
        offset: off,
        x: frame.x + frame.rx * off,
        y: frame.y + 1.85 - Math.sin(frame.bank) * off,
        z: frame.z + frame.rz * off,
      });
    }
  }
  // Bonus item prism inside each shortcut as an extra reward!
  for (const sc of shortcuts) {
    const mid = sc.samples[Math.floor(sc.samples.length * 0.65)];
    track.itemBoxSpecs.push({
      id: boxId++,
      t: (sc.entryT + sc.exitT) * 0.5,
      offset: 0,
      x: mid.x,
      y: mid.y + 1.55,
      z: mid.z,
      isShortcut: true,
    });
  }

  return track;
}

export function evaluateTrackFrame(track, tRaw) {
  const t = wrap01(tRaw);
  const f = t * track.sampleCount;
  const i0 = Math.floor(f) % track.sampleCount;
  const i1 = (i0 + 1) % track.sampleCount;
  const a = f - Math.floor(f);
  const s0 = track.samples[i0];
  const s1 = track.samples[i1];
  const tx = s0.tx + (s1.tx - s0.tx) * a;
  const ty = s0.ty + (s1.ty - s0.ty) * a;
  const tz = s0.tz + (s1.tz - s0.tz) * a;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const rx = s0.rx + (s1.rx - s0.rx) * a;
  const rz = s0.rz + (s1.rz - s0.rz) * a;
  const rLen = Math.hypot(rx, rz) || 1;
  return {
    t,
    x: s0.x + (s1.x - s0.x) * a,
    y: s0.y + (s1.y - s0.y) * a,
    z: s0.z + (s1.z - s0.z) * a,
    tx: tx / tLen,
    ty: ty / tLen,
    tz: tz / tLen,
    rx: rx / rLen,
    rz: rz / rLen,
    curvature: s0.curvature + (s1.curvature - s0.curvature) * a,
    bank: s0.bank + (s1.bank - s0.bank) * a,
    heading: Math.atan2(tx / tLen, tz / tLen),
  };
}

export function findNearestTrackPoint(track, x, z, hintT = null) {
  const n = track.sampleCount;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintT !== null) {
    const center = Math.floor(wrap01(hintT) * n);
    const window = 46;
    for (let k = -window; k <= window; k++) {
      const idx = (center + k + n) % n;
      const s = track.samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Fallback full scan if far from hint (e.g., exiting a shortcut!)
  if (bestDistSq > 48 * 48) {
    for (let i = 0; i < n; i++) {
      const s = track.samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const s = track.samples[bestIdx];
  const dx = x - s.x;
  const dz = z - s.z;
  const along = dx * s.tx + dz * s.tz;
  const refinedT = wrap01((bestIdx + along / (track.totalLength / n)) / n);
  const frame = evaluateTrackFrame(track, refinedT);
  const rdx = x - frame.x;
  const rdz = z - frame.z;
  const lateral = rdx * frame.rx + rdz * frame.rz;
  const dist = Math.abs(lateral);

  return {
    t: refinedT,
    frame,
    lateral,
    dist,
    groundY: frame.y - Math.sin(frame.bank) * lateral,
  };
}

export function evaluateShortcutSurface(track, x, z) {
  let best = null;
  for (const sc of track.shortcuts) {
    const arr = sc.samples;
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const dx = x - arr[i].x;
      const dz = z - arr[i].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    const d = Math.sqrt(bestD2);
    if (d <= sc.halfWidth + 2.2) {
      const s = arr[bestIdx];
      const lateral = (x - s.x) * s.rx + (z - s.z) * s.rz;
      const along = (x - s.x) * s.tx + (z - s.z) * s.tz;
      if ((s.u === 0 && along < -0.5) || (s.u === 1 && along > 0.5)) continue;
      const onDeck = Math.abs(lateral) <= sc.halfWidth;
      const isRamp = sc.hasRampAt != null && Math.abs(s.u - sc.hasRampAt) < 0.018;
      const portion = clamp((s.s + along) / sc.length, 0, 1);
      const mappedT = sc.entryT + portion * (sc.exitT - sc.entryT);
      if (!best || d < best.dist) {
        best = {
          shortcut: sc,
          u: s.u,
          mappedT,
          groundY: s.y + s.ty * along,
          lateral,
          dist: d,
          onDeck,
          isRamp,
          tx: s.tx,
          ty: s.ty,
          tz: s.tz,
          rx: s.rx,
          rz: s.rz,
        };
      }
    }
  }
  return best;
}

export function getGridSlotTransform(track, slotIndex) {
  // Staggered 2x3 starting grid immediately behind the checkered finish line (t slightly < 1)
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2;
  const distBack = 6.7 + row * 7.6 + col * 0.85;
  const t = wrap01(1.0 - distBack / track.totalLength);
  const frame = evaluateTrackFrame(track, t);
  const lateral = col === 0 ? -4.2 : 4.2;
  return {
    t,
    x: frame.x + frame.rx * lateral,
    y: frame.y,
    z: frame.z + frame.rz * lateral,
    heading: frame.heading,
    lateral,
  };
}
