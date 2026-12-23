// Procedural Canvas2D texture generators for crisp offline visuals with zero external image dependencies.

import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTexture(theme = 'coastal') {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Rich warm charcoal base with subtle surface tonal variation
  ctx.fillStyle = theme === 'canyon' ? '#38333a' : '#2d333f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker rubber racing groove along center-left and center-right tire lines
  const groove = ctx.createLinearGradient(0, 0, 512, 0);
  groove.addColorStop(0.0, 'rgba(20,24,32,0.0)');
  groove.addColorStop(0.22, 'rgba(15,18,26,0.22)');
  groove.addColorStop(0.5, 'rgba(20,24,32,0.08)');
  groove.addColorStop(0.78, 'rgba(15,18,26,0.22)');
  groove.addColorStop(1.0, 'rgba(20,24,32,0.0)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral asphalt speckle (deterministic pseudo-random)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const lum = rand() > 0.5 ? 255 : 10;
    const alpha = 0.03 + rand() * 0.05;
    ctx.fillStyle = `rgba(${lum},${lum},${lum},${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp outer white boundary lines (clear edge readability!)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(10, 0, 14, 512);
  ctx.fillRect(488, 0, 14, 512);

  // Subtle dashed center-line racing rhythm stripes
  ctx.fillStyle = 'rgba(255, 245, 220, 0.36)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 64);
  }

  return finalizeTexture(c, 1, 1, true);
}

export function createCurbTexture(theme = 'coastal') {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const stripeA = theme === 'canyon' ? '#ea580c' : '#ef4444';
  const stripeB = '#fff7e6';
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(0, i * 64, 128, 64);
  }
  // Subtle bevel shadow on inner/outer edges for 3D crispness
  const edge = ctx.createLinearGradient(0, 0, 128, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.22)');
  edge.addColorStop(0.18, 'rgba(255,255,255,0.14)');
  edge.addColorStop(0.82, 'rgba(255,255,255,0.08)');
  edge.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 128, 256);

  return finalizeTexture(c, 1, 1, true);
}

export function createCheckerTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  return finalizeTexture(c, 1, 1, true);
}

export function createGantryBannerTexture(trackName = 'SUNCREST GP') {
  const c = makeCanvas(1024, 256);
  const ctx = c.getContext('2d');

  // Deep nautical navy gradient with golden trim
  const bg = ctx.createLinearGradient(0, 0, 1024, 0);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.5, '#1e3a8a');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Diagonal sunlit gold & coral speed stripes on left/right
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(28, 22); ctx.lineTo(118, 22); ctx.lineTo(82, 234); ctx.lineTo(-8, 234);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(906, 22); ctx.lineTo(996, 22); ctx.lineTo(960, 234); ctx.lineTo(870, 234);
  ctx.fill();

  // Checkered edge accent bars
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(130 + col * 24, 44 + row * 42, 24, 42);
      ctx.fillRect(846 + col * 24, 44 + row * 42, 24, 42);
    }
  }

  // Bold title typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 84px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('SUNCREST GP', 512, 108);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(trackName, 512, 186);

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createBoostPadTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  // Dark metallic surround
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 512);

  // Glowing side rails
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(8, 0, 14, 512);
  ctx.fillRect(234, 0, 14, 512);

  // Three crisp high-energy glowing chevrons pointing along -V (forward)
  const colors = ['#22d3ee', '#38bdf8', '#fde047'];
  for (let i = 0; i < 3; i++) {
    const baseY = 120 + i * 150;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(128, baseY - 70);
    ctx.lineTo(222, baseY + 12);
    ctx.lineTo(222, baseY + 62);
    ctx.lineTo(128, baseY - 20);
    ctx.lineTo(34, baseY + 62);
    ctx.lineTo(34, baseY + 12);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(c, 1, 1, true);
}

export function createPierTexture(theme = 'coastal') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = theme === 'canyon' ? '#9a5b32' : '#b8814a';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal weathered planks
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(255,240,210,0.12)' : 'rgba(60,30,10,0.12)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(40,20,8,0.45)';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  // Bright sunlit golden shortcut guide strips on edges
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(10, 0, 14, 256);
  ctx.fillRect(232, 0, 14, 256);

  // Subtle center shortcut chevron painted on deck
  ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
  ctx.beginPath();
  ctx.moveTo(128, 42);
  ctx.lineTo(176, 118);
  ctx.lineTo(152, 118);
  ctx.lineTo(128, 82);
  ctx.lineTo(104, 118);
  ctx.lineTo(80, 118);
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(c, 1, 1, true);
}

export function createShoulderTexture(theme = 'coastal') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = theme === 'canyon' ? '#c86f42' : '#d9c493';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,230,0.18)' : 'rgba(110,70,35,0.16)';
    ctx.fillRect(x, y, 3, 3);
  }
  return finalizeTexture(c, 1, 1, true);
}

export function createOceanTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#0ea5c6');
  g.addColorStop(0.5, '#14b8d4');
  g.addColorStop(1, '#0891b2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Shimmering sunlit wave highlights
  ctx.strokeStyle = 'rgba(224, 250, 255, 0.28)';
  ctx.lineWidth = 4;
  for (let y = 16; y < 512; y += 36) {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4 + y * 0.1) * 7;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  return finalizeTexture(c, 18, 18, true);
}

export function createItemPrismTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(0.5, '#f59e0b');
  g.addColorStop(1, '#ec4899');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp glowing diamond border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 228, 228);

  // Bold high-contrast "?" badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.arc(128, 128, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 136);

  return finalizeTexture(c, 1, 1, true);
}

export function createNumberPlateTexture(numberStr, bgHex = '#ffffff', textHex = '#0f172a') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = textHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = textHex;
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numberStr, 64, 68);
  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createCornerChevronTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#111827';
  for (let x = 24; x < 240; x += 78) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 42, 64);
    ctx.lineTo(x, 116);
    ctx.lineTo(x + 28, 116);
    ctx.lineTo(x + 70, 64);
    ctx.lineTo(x + 28, 12);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(c, 1, 1, true);
}
