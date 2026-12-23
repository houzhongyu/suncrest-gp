// Motorsport broadcast HUD: lap counter, 1st/6 rank badge, item roulette slot, speedometer, drift gauge, live minimap, and overlays.

import { DRIFT_TIERS, ITEM_TYPES, PHYSICS, TOTAL_LAPS } from './config.js';

export function renderFinishPodium(el, raceState) {
  const player = raceState.playerKart;
  const ord = formatOrdinal(player.rank);
  el.finishBanner.textContent = player.rank === 1
    ? '1ST PLACE!'
    : `${ord.num}${ord.suf} PLACE — FINISH!`;
  el.finishBanner.dataset.rank = String(player.rank);
  el.finishSub.textContent = `${raceState.track.name} · ${TOTAL_LAPS} LAPS COMPLETE`;

  const standings = [...raceState.karts].sort((a, b) => a.rank - b.rank);
  el.finishTable.innerHTML = standings.map((k) => {
    const o = formatOrdinal(k.rank);
    const timeTxt = k.finishTime != null
      ? formatRaceTime(k.finishTime)
      : 'RACING';
    return `
      <tr class="${k.isPlayer ? 'is-player' : ''}">
        <td class="pos">${o.num}${o.suf}</td>
        <td class="racer"><span class="dot" style="background:${k.racer.cssColor}"></span>#${k.number} ${k.name}${k.isPlayer ? ' (YOU)' : ''}</td>
        <td class="time">${timeTxt}</td>
      </tr>
    `;
  }).join('');

  el.finishStats.innerHTML = `
    <div class="stat-pill"><span>TOTAL TIME</span><strong>${formatRaceTime(player.finishTime ?? raceState.raceTime)}</strong></div>
    <div class="stat-pill"><span>BEST LAP</span><strong>${formatRaceTime(player.bestLapTime ?? (raceState.raceTime / TOTAL_LAPS))}</strong></div>
    <div class="stat-pill"><span>DRIFT BOOSTS</span><strong>${player.driftBoostsCount}</strong></div>
    <div class="stat-pill"><span>SHORTCUTS</span><strong>${player.shortcutsTaken}</strong></div>
  `;
}

const ITEM_SVGS = {
  SHOCKWAVE: '<svg viewBox="0 0 48 48"><path d="M8 8Q-5 24 8 40M40 8Q53 24 40 40M14 13Q4 24 14 35M34 13Q44 24 34 35" stroke="#ff4287" stroke-width="4" fill="none"/><path d="M26 6L14 28H23L20 42L35 20H26Z" fill="#fff068"/></svg>',
  TURBO_CELL: `<svg viewBox="0 0 48 48" width="42" height="42"><path d="M27 4L10 27h12l-3 17 19-24H26l1-16z" fill="#22c55e" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  SEEKER_BOLT: `<svg viewBox="0 0 48 48" width="42" height="42"><circle cx="24" cy="24" r="16" fill="none" stroke="#a5f3fc" stroke-width="3" stroke-dasharray="6 4"/><polygon points="24,6 35,34 24,27 13,34" fill="#06b6d4" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  FLARE_MINE: `<svg viewBox="0 0 48 48" width="42" height="42"><circle cx="24" cy="24" r="10" fill="#f97316" stroke="#ffffff" stroke-width="2.5"/><path d="M24 5v6M24 37v6M5 24h6M37 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4" stroke="#fed7aa" stroke-width="3.2" stroke-linecap="round"/></svg>`,
  AEGIS_DOME: `<svg viewBox="0 0 48 48" width="42" height="42"><path d="M24 5l15 6v12c0 10-6.5 16.5-15 20-8.5-3.5-15-10-15-20V11l15-6z" fill="#14b8a6" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  SLIPSTREAM_WARP: `<svg viewBox="0 0 48 48" width="42" height="42"><polygon points="24,4 29,18 44,18 32,27 36,42 24,33 12,42 16,27 4,18 19,18" fill="#a855f7" stroke="#fde047" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
};

export function formatRaceTime(sec) {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return '--:--.--';
  const totalMs = Math.round(sec * 100);
  const cs = totalMs % 100;
  const totalSec = Math.floor(totalMs / 100);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function formatOrdinal(rank) {
  if (rank === 1) return { num: '1', suf: 'ST' };
  if (rank === 2) return { num: '2', suf: 'ND' };
  if (rank === 3) return { num: '3', suf: 'RD' };
  return { num: String(rank), suf: 'TH' };
}

export function createHudController(callbacks = {}) {
  const el = {
    hudRoot: document.getElementById('hud'),
    lapValue: document.getElementById('hud-lap'),
    timeValue: document.getElementById('hud-time'),
    rankBadge: document.getElementById('hud-rank-badge'),
    rankNum: document.getElementById('hud-rank-num'),
    rankSuf: document.getElementById('hud-rank-suf'),
    itemSlot: document.getElementById('hud-item-slot'),
    itemIcon: document.getElementById('hud-item-icon'),
    itemName: document.getElementById('hud-item-name'),
    itemHint: document.getElementById('hud-item-hint'),
    speedVal: document.getElementById('hud-speed'),
    driftFill: document.getElementById('hud-drift-fill'),
    driftLabel: document.getElementById('hud-drift-label'),
    callout: document.getElementById('hud-callout'),
    threatBanner: document.getElementById('hud-threat'),
    minimap: document.getElementById('minimap'),
    speedLines: document.getElementById('speed-lines'),
    muteBtn: document.getElementById('btn-mute'),
    pauseBtn: document.getElementById('btn-pause'),
    titleOverlay: document.getElementById('overlay-title'),
    startBtn: document.getElementById('btn-start-race'),
    trackBtns: document.querySelectorAll('[data-track-id]'),
    pauseOverlay: document.getElementById('overlay-pause'),
    resumeBtn: document.getElementById('btn-resume'),
    restartBtn: document.getElementById('btn-restart'),
    finishOverlay: document.getElementById('overlay-finish'),
    finishBanner: document.getElementById('finish-rank-banner'),
    finishSub: document.getElementById('finish-subline'),
    finishTable: document.getElementById('finish-standings'),
    finishStats: document.getElementById('finish-stats'),
    playAgainBtn: document.getElementById('btn-play-again'),
    switchTrackBtn: document.getElementById('btn-switch-track'),
  };

  const mapCtx = el.minimap.getContext('2d');
  const speedCtx = el.speedLines.getContext('2d');

  let activeCalloutText = '';
  let activeCalloutColor = '#fde047';
  let calloutTimer = 0;

  // Bind clickable controls
  el.startBtn.addEventListener('click', () => callbacks.onStartRace?.());
  el.resumeBtn.addEventListener('click', () => callbacks.onResume?.());
  el.restartBtn.addEventListener('click', () => callbacks.onRestart?.());
  el.playAgainBtn.addEventListener('click', () => callbacks.onRestart?.());
  el.switchTrackBtn.addEventListener('click', () => callbacks.onSwitchTrack?.());
  el.muteBtn.addEventListener('click', () => callbacks.onToggleMute?.());
  el.pauseBtn.addEventListener('click', () => callbacks.onTogglePause?.());
  el.trackBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-track-id');
      callbacks.onSelectTrack?.(id);
    });
  });

  function setSelectedTrack(trackId) {
    el.trackBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-track-id') === trackId);
    });
  }

  function showCallout(text, color = '#fde047', duration = 1.25) {
    activeCalloutText = text;
    activeCalloutColor = color;
    calloutTimer = duration;
  }

  function setMuteIcon(isMuted) {
    el.muteBtn.textContent = isMuted ? 'SOUND OFF' : 'SOUND ON';
  }

  function drawMinimap(track, karts) {
    const w = el.minimap.width;
    const h = el.minimap.height;
    mapCtx.clearRect(0, 0, w, h);

    const pad = 16;
    const spanX = Math.max(1, track.bounds.maxX - track.bounds.minX);
    const spanZ = Math.max(1, track.bounds.maxZ - track.bounds.minZ);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5;
    const offY = (h - spanZ * scale) * 0.5;

    const proj = (x, z) => [
      offX + (x - track.bounds.minX) * scale,
      offY + (z - track.bounds.minZ) * scale,
    ];

    // Main loop outline (dark border + bright road interior)
    mapCtx.lineJoin = 'round';
    mapCtx.lineCap = 'round';
    mapCtx.beginPath();
    track.samples.forEach((s, idx) => {
      const [px, py] = proj(s.x, s.z);
      if (idx === 0) mapCtx.moveTo(px, py);
      else mapCtx.lineTo(px, py);
    });
    mapCtx.closePath();
    mapCtx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    mapCtx.lineWidth = 10;
    mapCtx.stroke();
    mapCtx.strokeStyle = '#e2e8f0';
    mapCtx.lineWidth = 5.5;
    mapCtx.stroke();

    // Highlight shortcut paths in bold dashed sunlit gold!
    mapCtx.save();
    mapCtx.setLineDash([4, 3]);
    mapCtx.strokeStyle = '#fbbf24';
    mapCtx.lineWidth = 3.2;
    for (const sc of track.shortcuts) {
      mapCtx.beginPath();
      sc.samples.forEach((s, idx) => {
        const [px, py] = proj(s.x, s.z);
        if (idx === 0) mapCtx.moveTo(px, py);
        else mapCtx.lineTo(px, py);
      });
      mapCtx.stroke();
    }
    mapCtx.restore();

    // Checkered start line pip
    const st = track.samples[0];
    const [sx, sy] = proj(st.x, st.z);
    mapCtx.fillStyle = '#ffffff';
    mapCtx.fillRect(sx - 5, sy - 2.5, 10, 5);
    mapCtx.fillStyle = '#0f172a';
    mapCtx.fillRect(sx - 5, sy - 2.5, 5, 2.5);
    mapCtx.fillRect(sx, sy, 5, 2.5);

    // Draw rival dots first, player kart dot on top with crisp white halo
    const ordered = [...karts].sort((a, b) => (a.isPlayer ? 1 : -1));
    for (const k of ordered) {
      const [kx, ky] = proj(k.x, k.z);
      mapCtx.beginPath();
      mapCtx.arc(kx, ky, k.isPlayer ? 5.6 : 4.2, 0, Math.PI * 2);
      mapCtx.fillStyle = k.racer.cssColor;
      mapCtx.fill();
      mapCtx.lineWidth = k.isPlayer ? 2.4 : 1.5;
      mapCtx.strokeStyle = k.isPlayer ? '#ffffff' : '#0f172a';
      mapCtx.stroke();
    }
  }

  function drawSpeedLines(intensity, timeSec, color = '#e0f2fe') {
    const w = el.speedLines.width;
    const h = el.speedLines.height;
    speedCtx.clearRect(0, 0, w, h);
    if (intensity <= 0.04) return;

    const cx = w * 0.5;
    const cy = h * 0.48;
    const count = 49;
    speedCtx.save();
    speedCtx.strokeStyle = color;
    speedCtx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.sin(timeSec * 3 + i) * 0.03;
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 22 + i * 2.1);
      const rInner = Math.min(w, h) * (0.44 + pulse * 0.08);
      const rOuter = Math.max(w, h) * 0.76;
      speedCtx.globalAlpha = intensity * (0.31 + pulse * 0.48);
      speedCtx.strokeStyle = i%3===0 ? color : '#ffffff';
      speedCtx.lineWidth = 1.2 + pulse * 3.8;
      speedCtx.beginPath();
      speedCtx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      speedCtx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      speedCtx.stroke();
    }
    speedCtx.restore();
  }

  function syncResize(w, h) {
    if (el.speedLines.width !== w || el.speedLines.height !== h) {
      el.speedLines.width = w;
      el.speedLines.height = h;
    }
  }

  function update(raceState, dt, timeSec) {
    const { mode, playerKart, track, karts, countdown, raceTime } = raceState;

    el.titleOverlay.classList.toggle('hidden', mode !== 'title');
    el.pauseOverlay.classList.toggle('hidden', mode !== 'paused');
    el.finishOverlay.classList.toggle('hidden', mode !== 'finished');
    el.hudRoot.classList.toggle('hidden', mode === 'title');
    el.hudRoot.classList.toggle('is-finished', mode === 'finished');

    if (mode === 'finished') {
      renderFinishPodium(el, raceState);
    }

    if (!playerKart) return;

    // Top-left lap & clock
    const shownLap = Math.min(TOTAL_LAPS, playerKart.lap);
    el.lapValue.textContent = `LAP ${shownLap} / ${TOTAL_LAPS}`;
    el.timeValue.textContent = formatRaceTime(raceTime);

    // Top-right rank badge
    const ord = formatOrdinal(playerKart.rank);
    el.rankNum.textContent = ord.num;
    el.rankSuf.textContent = ord.suf;
    el.rankBadge.dataset.rank = String(playerKart.rank);

    // Top-center item slot
    const pulse = !playerKart.heldItem && raceState.itemSystem.waves.some(w => w.ownerId===playerKart.id);
    const shownItemKey = pulse ? 'SHOCKWAVE' : playerKart.rouletteTimer > 0 ? playerKart.roulettePreview : playerKart.heldItem;
    if (shownItemKey && ITEM_TYPES[shownItemKey]) {
      const spec = ITEM_TYPES[shownItemKey];
      el.itemSlot.classList.add('has-item');
      el.itemSlot.classList.toggle('rolling', playerKart.rouletteTimer > 0);
      el.itemSlot.style.borderColor = spec.color;
      el.itemIcon.innerHTML = ITEM_SVGS[shownItemKey] ?? '';
      el.itemName.textContent = playerKart.rouletteTimer > 0 ? 'ROLLING...' : spec.name;
      el.itemName.style.color = spec.accent;
      el.itemHint.textContent = pulse ? 'PULSE ACTIVE' : playerKart.rouletteTimer > 0 ? 'PICKUP' : 'SPACE / CLICK';
    } else {
      el.itemSlot.classList.remove('has-item', 'rolling');
      el.itemSlot.style.borderColor = 'rgba(255,255,255,0.28)';
      el.itemIcon.innerHTML = mode==='countdown'
        ? '<svg viewBox="0 0 48 48"><path d="M7 43V6" stroke="white" stroke-width="3"/><path fill="#ffd532" d="M9 6h32v23H9z"/><path fill="#15233f" d="M9 6h8v8H9zm16 0h8v8h-8zM17 14h8v8h-8zm16 0h8v8h-8zM9 22h8v7H9zm16 0h8v7h-8z"/></svg>'
        : '<span class="empty-q">?</span>';
      el.itemName.textContent = mode==='countdown' ? track.name.replace(' CIRCUIT','').replace(' LOOP','') : 'ITEM BOX';
      el.itemName.style.color = '#cbd5e1';
      el.itemHint.textContent = mode==='countdown' ? '3 LAPS   /   2 SHORTCUTS' : 'HIT PRISMS';
    }

    // Bottom-right speedometer & drift/boost gauge
    const kmh = Math.round(Math.abs(playerKart.speed) * PHYSICS.speedToKmh);
    el.speedVal.textContent = `${kmh}`;

    if (playerKart.warpTimer > 0) {
      el.driftFill.style.width = `${Math.min(100, (playerKart.warpTimer / 3.4) * 100)}%`;
      el.driftFill.style.background = 'linear-gradient(90deg, #a855f7, #fde047)';
      el.driftLabel.textContent = 'SLIPSTREAM WARP!';
      el.driftLabel.style.color = '#f5d0fe';
    } else if (playerKart.boostTimer > 0) {
      el.driftFill.style.width = `${Math.min(100, (playerKart.boostTimer / 1.8) * 100)}%`;
      el.driftFill.style.background = 'linear-gradient(90deg, #38bdf8, #fbbf24)';
      el.driftLabel.textContent = playerKart.drifting
        ? 'DRIFT '+playerKart.driftTier+'   /   BOOST'
        : playerKart.boostLabel || 'BOOST ACTIVE!';
      el.driftLabel.style.color = '#fde047';
    } else if (playerKart.drifting) {
      const pct = Math.min(100, (playerKart.driftCharge / DRIFT_TIERS[2].chargeTime) * 100);
      const tierSpec = playerKart.driftTier > 0 ? DRIFT_TIERS[playerKart.driftTier - 1] : null;
      el.driftFill.style.width = `${Math.max(12, pct)}%`;
      el.driftFill.style.background = tierSpec ? tierSpec.color : '#94a3b8';
      el.driftLabel.textContent = tierSpec ? `DRIFT TIER ${tierSpec.tier} · ${tierSpec.label}` : 'DRIFT CHARGING...';
      el.driftLabel.style.color = tierSpec ? tierSpec.color : '#e2e8f0';
    } else {
      const speedPct = Math.min(100, (kmh / 185) * 100);
      el.driftFill.style.width = `${speedPct}%`;
      el.driftFill.style.background = 'linear-gradient(90deg, #2563eb, #38bdf8)';
      el.driftLabel.textContent = 'HOLD SHIFT TO DRIFT';
      el.driftLabel.style.color = '#cbd5e1';
    }

    // Incoming item warning telegraph (readable BEFORE hit!)
    if (playerKart.incomingThreat && mode === 'racing') {
      const t = playerKart.incomingThreat;
      el.threatBanner.classList.remove('hidden');
      el.threatBanner.textContent = t.kind === 'SHOCKWAVE' ? 'SHOCKWAVE   /   SHIELD NOW' : t.kind === 'SEEKER_BOLT'
        ? `⚠ INCOMING SEEKER BOLT (${Math.round(t.dist)}m)`
        : `⚠ FLARE MINE AHEAD (${Math.round(t.dist)}m)`;
    } else if (playerKart.wrongWay && mode === 'racing') {
      el.threatBanner.classList.remove('hidden');
      el.threatBanner.textContent = '↺ WRONG WAY — TURN AROUND';
    } else {
      el.threatBanner.classList.add('hidden');
    }

    // Center countdown or dynamic callout banner
    if (calloutTimer > 0) calloutTimer = Math.max(0, calloutTimer - dt);

    if (mode === 'countdown') {
      const secLeft = Math.ceil(countdown);
      el.callout.classList.remove('hidden');
      if (countdown <= 0.15) {
        el.callout.textContent = 'GO!';
        el.callout.style.color = '#4ade80';
      } else {
        el.callout.textContent = `${secLeft}`;
        el.callout.style.color = secLeft === 1 ? '#fbbf24' : '#ffffff';
      }
      el.callout.classList.add('is-countdown');
    } else if (mode==='racing' && playerKart.drifting && playerKart.driftTier>0 && playerKart.boostTimer>0) {
      el.callout.classList.remove('hidden','is-countdown');
      el.callout.textContent = 'DRIFT  +  '+DRIFT_TIERS[playerKart.driftTier-1].label;
      el.callout.style.color = '#ffda22';
    } else if (calloutTimer > 0 && activeCalloutText) {
      el.callout.classList.remove('hidden', 'is-countdown');
      el.callout.textContent = activeCalloutText;
      el.callout.style.color = activeCalloutColor;
    } else {
      el.callout.classList.add('hidden');
    }

    // Minimap & radial boost speed lines
    drawMinimap(track, karts);
    const boostIntensity = playerKart.warpTimer > 0
      ? 0.92
      : playerKart.boostTimer > 0
        ? Math.min(0.85, 0.45 + playerKart.boostTimer * 0.4)
        : 0;
    const lineCol = playerKart.warpTimer > 0 ? '#f0abfc' : '#fde047';
    drawSpeedLines(mode === 'racing' ? boostIntensity : 0, timeSec, lineCol);
  }

  return {
    setSelectedTrack,
    showCallout,
    setMuteIcon,
    syncResize,
    update,
  };
}
