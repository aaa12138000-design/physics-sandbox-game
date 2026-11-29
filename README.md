# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aaa12138000-design/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aaa12138000-design/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumble Yard** — a 2D physics sandbox with a custom engine written from scratch. Build towers and vehicles from crates, balls, planks, wheels and a heavy wrecker ball, then press Space and watch the physics run: knock all six target crates off the shelf, build the tallest tower, and roll a wheel as far down the ramp as you can. Moon / Earth / Jupiter gravity, synthesized WebAudio sounds, no libraries, no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html` from any static server.

## Play

- **Build mode**: pick a part in the toolbar (keys 1–5), click to place it. Drag placed parts to move them. Q / E rotates the ghost preview. Erase tool (or Delete) removes parts.
- **Space**: run / pause the physics. In play mode, drag any part to grab and fling it.
- **R**: reset the yard (six crates back on the shelf). **C**: clear your parts. **G**: cycle gravity. **B**: drop a wrecker ball from the sky.
- **Goals**: crates knocked down (0 / 6), tallest tower in metres, farthest wheel roll in metres — all live in the HUD.

## Layout

- `game/index.html` + `game/style.css` — the page and HUD styling.
- `game/src/config.js` — world size, gravity, part definitions, shelf and ramp.
- `game/src/physics.js` — the custom engine: circles and rotated boxes, SAT collision, impulse + friction, sleep.
- `game/src/render.js` — canvas drawing: scene, materials, particles, ghost preview.
- `game/src/world.js` — statics, the challenge setup, spawning, scoring.
- `game/src/input.js` — mouse / touch / keyboard, drag-to-move, grab-to-fling.
- `game/src/audio.js` — synthesized WebAudio sounds (thud, crash, click, pop, fanfare).
- `game/src/shots.js` — deterministic `?shot=` poses for the screenshots.
- `game/src/main.js` — game loop, HUD wiring, state machine.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` via `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
