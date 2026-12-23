// Pure Web Audio API procedural sound engine: pitch-tracked kart synth, drift tires, boost, items, and coastal music.

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineGain = null;
  let engineFilter = null;
  let driftNoiseGain = null;
  let muted = false;
  let initialized = false;
  let musicStep = 0;
  let musicAccum = 0;

  // Original upbeat sunlit coastal chord progression (Fmaj7 - G6 - Em7 - Am9 bass + bright lead)
  const BASS_NOTES = [174.61, 174.61, 196.0, 196.0, 164.81, 164.81, 220.0, 220.0];
  const ARP_NOTES = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 783.99];

  function unlock() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.36;
      masterGain.connect(ctx.destination);

      // Continuous kart engine synthesizer
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.4;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 72;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 144;

      engineOscA.connect(engineFilter);
      engineOscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOscA.start();
      engineOscB.start();

      // Filtered white noise for tire drift scrub
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1450;
      band.Q.value = 3.2;

      driftNoiseGain = ctx.createGain();
      driftNoiseGain.gain.value = 0.0;

      noiseSrc.connect(band);
      band.connect(driftNoiseGain);
      driftNoiseGain.connect(masterGain);
      noiseSrc.start();

      initialized = true;
    } catch {
      initialized = false;
    }
  }

  function playTone(freq, duration, type = 'triangle', volume = 0.25, endFreq = null) {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function updateContinuous(playerKart, racingActive, dt) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    if (!playerKart) {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      driftNoiseGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const speedFrac = Math.min(1.4, Math.abs(playerKart.speed) / 64);
    const boostAdd = playerKart.boostTimer > 0 || playerKart.warpTimer > 0 ? 32 : 0;
    const baseFreq = 64 + speedFrac * 120 + boostAdd;
    engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.05);
    engineOscB.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.05);
    engineFilter.frequency.setTargetAtTime(280 + speedFrac * 780 + boostAdd * 12, now, 0.06);
    engineGain.gain.setTargetAtTime(racingActive ? 0.14 : 0.06, now, 0.08);

    const driftVol = playerKart.drifting && playerKart.grounded ? 0.10 + playerKart.driftTier * 0.035 : 0;
    driftNoiseGain.gain.setTargetAtTime(driftVol, now, 0.05);

    // Lightweight rhythmic coastal arcade groove during active racing
    if (racingActive && !playerKart.finished) {
      musicAccum += dt;
      if (musicAccum >= 0.24) {
        musicAccum -= 0.24;
        const bass = BASS_NOTES[musicStep % BASS_NOTES.length];
        const arp = ARP_NOTES[musicStep % ARP_NOTES.length];
        if (musicStep % 2 === 0) {
          playTone(bass, 0.19, 'triangle', 0.09, bass * 0.98);
        }
        playTone(arp, 0.14, 'sine', 0.055, arp * 1.01);
        musicStep = (musicStep + 1) % 32;
      }
    }
  }

  function handleKartEvents(playerKart) {
    if (!initialized || muted || !playerKart) return;
    for (const ev of playerKart.events) {
      if (ev.type === 'hop') {
        playTone(210, 0.09, 'sine', 0.18, 340);
      } else if (ev.type === 'drift_tier_up') {
        const pitch = 440 + ev.tier * 170;
        playTone(pitch, 0.14, 'triangle', 0.22, pitch * 1.25);
      } else if (ev.type === 'boost') {
        playTone(180, 0.34, 'sawtooth', 0.24, 520);
        playTone(360, 0.28, 'triangle', 0.18, 760);
      } else if (ev.type === 'item_pickup') {
        playTone(520, 0.10, 'triangle', 0.22, 880);
      } else if (ev.type === 'item_ready') {
        playTone(660, 0.12, 'triangle', 0.22, 990);
      } else if (ev.type === 'item_use') {
        playTone(420, 0.18, 'sawtooth', 0.20, 740);
      } else if (ev.type === 'spin_hit') {
        playTone(460, 0.45, 'sawtooth', 0.28, 95);
      } else if (ev.type === 'shield_block') {
        playTone(540, 0.22, 'sine', 0.25, 1080);
      } else if (ev.type === 'shortcut') {
        playTone(587.33, 0.16, 'triangle', 0.24, 880);
        setTimeout(() => playTone(880, 0.20, 'triangle', 0.24, 1174.66), 90);
      } else if (ev.type === 'lap_complete') {
        playTone(523.25, 0.15, 'triangle', 0.26);
        setTimeout(() => playTone(659.25, 0.15, 'triangle', 0.26), 110);
        setTimeout(() => playTone(783.99, 0.25, 'triangle', 0.28), 220);
      } else if (ev.type === 'finish') {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, idx) => {
          setTimeout(() => playTone(f, 0.45, 'triangle', 0.26), idx * 100);
        });
      }
    }
  }

  function playCountdownBeep(isGo = false) {
    if (!initialized || muted) return;
    if (isGo) {
      playTone(880, 0.38, 'triangle', 0.30, 1046.5);
    } else {
      playTone(440, 0.16, 'triangle', 0.24);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, ctx.currentTime, 0.04);
    }
    return muted;
  }

  return {
    unlock,
    updateContinuous,
    handleKartEvents,
    playCountdownBeep,
    toggleMute,
    isMuted: () => muted,
  };
}
