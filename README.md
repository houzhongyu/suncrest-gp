# suncrest-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/houzhongyu/suncrest-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/houzhongyu/suncrest-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Suncrest GP** is an original, pure-offline 3D browser kart racer built for desktop Chrome with keyboard and mouse controls, zero network requests, and clean modular ES-module architecture.

## Highlights
- **Two Original 3D Circuits with Shortcuts**: **Solstice Bay Circuit** (Timber Pier Jump & Cliff Arch Cut) and **Amber Canyon Loop** (Solar Viaduct Jump & Dry Arroyo Cut), featuring banked curves, clear red-and-cream painted apex curbs, checkered start/finish gantry with live countdown lights, boost chevron pads, and coastal/canyon landmarks.
- **Six Color-Coded Original Drivers**: `#01 SOLA` (Cobalt), `#02 VEX` (Crimson), `#03 KIRA` (Emerald), `#04 DARIO` (Tangerine), `#05 NYX` (Violet), and `#06 ORIN` (Coral-Pink), starting from a staggered 2×3 painted grid.
- **Intentional 3-Tier Hop & Drift**: Hold `Shift` or right-click into corners to hop, carve counter-steered drift arcs leaving twin asphalt skidmarks, and charge Electric Blue (`Mini-Turbo`) → Solar Gold (`Super-Turbo`) → Plasma Magenta (`Ultra-Turbo`) exhaust boosts.
- **Comeback-Tuned Items with Clear Telegraphs**: Floating `?` Item Prisms grant rank-weighted items (`Turbo Cell`, `Seeker Bolt` with target lock-on warning ring, `Flare Mine` with pulsing ground hazard ring, `Aegis Dome` shield, and `Slipstream Warp` comeback surge). Hits trigger one clean 360° spinout with post-hit invulnerability.
- **Pure Web Audio Procedural Sound**: Pitch-tracked engine synth, tire drift scrub, boost ignitions, countdown tones, item chimes, and toggleable coastal arcade synth loop.

## Controls
- **Drive**: `W A S D` or `Arrow Keys`
- **Hop & Drift**: `Shift`, `Z`, `K`, or `Right Mouse Button`
- **Use Item**: `Space`, `E`, `X`, or `Left Mouse Button`
- **Look Back**: `C` or `B` · **Pause**: `P` / `Esc` · **Restart**: `R` · **Mute**: `M`

## Run it

```sh
node serve.ts
# Open http://127.0.0.1:8080 in Chrome

# Build dossier & /output artifacts:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
