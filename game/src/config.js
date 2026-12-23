// Core constants, physics tuning, racer roster, drift tiers, and comeback item catalog for Suncrest GP.

export const FIXED_DT = 1 / 60;
export const TOTAL_LAPS = 3;
export const COUNTDOWN_SECONDS = 3.2;

export const PHYSICS = {
  maxSpeed: 64.0,           // Base top speed in world units/sec (~160 km/h on HUD)
  boostTopBonus: 26.0,      // Extra top speed while boosting
  warpTopBonus: 36.0,       // Comeback Slipstream Warp speed surge
  reverseMaxSpeed: 18.0,
  accelRate: 44.0,
  brakeRate: 56.0,
  coastDrag: 14.0,
  offroadSpeedScale: 0.62,  // Sand/grass penalty unless boosting or on shortcut pier
  offroadDrag: 26.0,
  steerRate: 1.38,
  driftSteerBase: 0.78,
  driftSteerInner: 1.50,
  driftSteerOuter: 0.16,
  driftSlipVisual: 0.53,    // Visual chassis yaw offset while drifting (radians)
  driftMinSpeed: 24.0,
  hopImpulse: 9.8,
  rampImpulse: 18.5,
  gravity: 34.0,
  kartRadius: 1.55,
  wallRestitution: 0.35,
  spinDuration: 0.72,       // Exactly one smooth 360-degree spinout
  invulnDuration: 1.65,     // Post-hit immunity so a hit never chain-stuns
  speedToKmh: 2.55,
};

export const DRIFT_TIERS = [
  { tier: 1, chargeTime: 0.52, boostDuration: 0.85, boostPower: 18.0, label: 'MINI-TURBO', color: '#00caff', hex: 0x00caff },
  { tier: 2, chargeTime: 1.28, boostDuration: 1.45, boostPower: 25.0, label: 'SUPER-TURBO', color: '#ff8c12', hex: 0xff8c12 },
  { tier: 3, chargeTime: 2.15, boostDuration: 2.15, boostPower: 32.0, label: 'ULTRA-TURBO', color: '#ca55ff', hex: 0xca55ff },
];

export const ITEM_TYPES = {
  SHOCKWAVE: {
    id: 'SHOCKWAVE', name: 'SHOCKWAVE', shortLabel: 'PULSE',
    color: '#ff4287', accent: '#ffdbed', hex: 0xff2673,
    description: 'Warn nearby drivers, then blast past them on a ring of energy',
  },
  TURBO_CELL: {
    id: 'TURBO_CELL',
    name: 'TURBO CELL',
    shortLabel: 'TURBO',
    color: '#22c55e',
    accent: '#bbf7d0',
    hex: 0x22c55e,
    description: 'Instant overdrive burst & off-road shortcut immunity',
  },
  SEEKER_BOLT: {
    id: 'SEEKER_BOLT',
    name: 'SEEKER BOLT',
    shortLabel: 'BOLT',
    color: '#06b6d4',
    accent: '#a5f3fc',
    hex: 0x06b6d4,
    description: 'Homing plasma dart with clear target lock warning',
  },
  FLARE_MINE: {
    id: 'FLARE_MINE',
    name: 'FLARE MINE',
    shortLabel: 'MINE',
    color: '#f97316',
    accent: '#fed7aa',
    hex: 0xf97316,
    description: 'Drops a glowing hazard beacon behind your kart',
  },
  AEGIS_DOME: {
    id: 'AEGIS_DOME',
    name: 'AEGIS DOME',
    shortLabel: 'SHIELD',
    color: '#14b8a6',
    accent: '#99f6e4',
    hex: 0x14b8a6,
    description: 'Protective halo blocking one incoming hit + bump boost',
  },
  SLIPSTREAM_WARP: {
    id: 'SLIPSTREAM_WARP',
    name: 'SLIPSTREAM WARP',
    shortLabel: 'WARP',
    color: '#a855f7',
    accent: '#f5d0fe',
    hex: 0xa855f7,
    description: 'Comeback lightning surge cutting clean through off-road',
  },
};

// Comeback-tuned item weights by current race rank (1..6)
export const ITEM_WEIGHTS_BY_RANK = {
  1: [
    ['FLARE_MINE', 42],
    ['AEGIS_DOME', 36],
    ['TURBO_CELL', 22],
  ],
  2: [
    ['TURBO_CELL', 34],
    ['SEEKER_BOLT', 34],
    ['AEGIS_DOME', 18],
    ['FLARE_MINE', 14],
  ],
  3: [
    ['SHOCKWAVE', 16], ['SEEKER_BOLT', 22],
    ['TURBO_CELL', 36],
    ['AEGIS_DOME', 16],
    ['FLARE_MINE', 10],
  ],
  4: [
    ['TURBO_CELL', 34],
    ['SEEKER_BOLT', 34],
    ['SHOCKWAVE', 18], ['SLIPSTREAM_WARP', 2],
    ['AEGIS_DOME', 12],
  ],
  5: [
    ['SHOCKWAVE', 24], ['SLIPSTREAM_WARP', 14],
    ['SEEKER_BOLT', 32],
    ['TURBO_CELL', 30],
  ],
  6: [
    ['SHOCKWAVE', 27], ['SLIPSTREAM_WARP', 21],
    ['TURBO_CELL', 30],
    ['SEEKER_BOLT', 22],
  ],
};

// Six completely original drivers & high-contrast color-coded karts
export const RACERS = [
  {
    id: 'sola',
    name: 'SOLA',
    number: '01',
    isPlayer: true,
    bodyHex: 0x0053ff,
    accentHex: 0xffffff,
    helmetHex: 0x086bff,
    visorHex: 0xfacc15,
    cssColor: '#2563eb',
    skill: 1.0,
    preferredLane: 0.0,
    aggression: 0.7,
  },
  {
    id: 'vex',
    name: 'VEX',
    number: '02',
    isPlayer: false,
    bodyHex: 0xff092c,
    accentHex: 0xfff3d6,
    helmetHex: 0xff1c29,
    visorHex: 0x00caff,
    cssColor: '#ef4444',
    skill: 0.995,
    preferredLane: -0.22,
    aggression: 0.85,
  },
  {
    id: 'kira',
    name: 'KIRA',
    number: '03',
    isPlayer: false,
    bodyHex: 0x00eb89,
    accentHex: 0xd9f99d,
    helmetHex: 0x00d67f,
    visorHex: 0xfef08a,
    cssColor: '#10b981',
    skill: 0.975,
    preferredLane: 0.24,
    aggression: 0.65,
  },
  {
    id: 'dario',
    name: 'DARIO',
    number: '04',
    isPlayer: false,
    bodyHex: 0xffd500,
    accentHex: 0x1e293b,
    helmetHex: 0xffda00,
    visorHex: 0x67e8f9,
    cssColor: '#ffda00',
    skill: 0.955,
    preferredLane: -0.35,
    aggression: 0.72,
  },
  {
    id: 'nyx',
    name: 'NYX',
    number: '05',
    isPlayer: false,
    bodyHex: 0x9225ff,
    accentHex: 0xe2e8f0,
    helmetHex: 0xa33bff,
    visorHex: 0x22d3ee,
    cssColor: '#8b5cf6',
    skill: 0.938,
    preferredLane: 0.34,
    aggression: 0.8,
  },
  {
    id: 'orin',
    name: 'ORIN',
    number: '06',
    isPlayer: false,
    bodyHex: 0xff6200,
    accentHex: 0xfff9da,
    helmetHex: 0xff6700,
    visorHex: 0xfde047,
    cssColor: '#ff6900',
    skill: 0.92,
    preferredLane: 0.08,
    aggression: 0.6,
  },
];
