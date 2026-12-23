# suncrest-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/houzhongyu/suncrest-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/houzhongyu/suncrest-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Suncrest GP** is an original 3D kart racer for desktop browsers. All textures, track meshes, drivers, effects and audio are generated locally. Three.js ships in `game/vendor/`.

![A four-kart battle on the lighthouse bend](screenshots/1-race-action.jpg)

## Race three laps

Choose **Solstice Bay Circuit** or **Amber Canyon Loop**. Each has two shortcuts. Follow the yellow dashed lines on the minimap, look for the striped ramp signs and aim for the luminous chevrons.

- Drive with **WASD** or the **arrow keys**. Hold the accelerator as the last light comes on to launch with a boost.
- Hold **Shift**, **Z**, **K** or the **right mouse button** while steering into a bend. Steer against the slide to widen the arc. Blue, orange and violet sparks mark the three charge levels. Release to fire the turbo.
- Drive through a floating prism. Press **Space**, **E**, **X** or **left click** to fire. The further back you are, the more likely you are to get a comeback item. Shockwave warns the pack before it hits. Aegis blocks one hit, and drivers get a brief grace period after a single spin.
- **C/B** looks back, **P/Esc** pauses, **R** restarts and **M** toggles sound. Race again or switch circuits from the results screen.

## Run locally

Use Node.js 22.18 or newer. No package installation is required.

```sh
node serve.ts
# Open 127.0.0.1:8080 in Chrome.
```

## Reproduce the four browser shots

Append `?shot=action`, `?shot=grid`, `?shot=shortcut` or `?shot=finish` to the local game URL at 1280 × 720. These are paused scenes rendered by the normal game camera, WebGL renderer and HUD. Action sets up a drift and a mine hit. Grid advances the countdown. Shortcut stages a pack on the pier and runs the shockwave, overtake and jump. Finish uses the driving AI to race all three laps with seed 9 and displays the resulting times. Open the URL without parameters to play.

## Verify and build

```sh
node tests/race.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
