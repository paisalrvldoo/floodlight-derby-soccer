[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/paisalrvldoo/floodlight-derby-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/paisalrvldoo/floodlight-derby-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# FLOODLIGHT DERBY 3D

An original 5-a-side floodlit night soccer game in real 3D for desktop browsers, built with plain ES modules, vendored `three.js` (r170), HTML5 Canvas broadcast HUD, and procedural Web Audio (zero network calls or build step).

**HARBOR KITES** (sky-blue & white) vs **EMBER FOXES** (orange & black) under stadium floodlights.

## Controls
- **WASD / Arrow keys**: Move active player
- **Mouse**: Aim pass or shot
- **Left Click / Space**: Pass along the ground toward aimed teammate
- **Hold Right Click / K**: Charge shot power, release to strike (higher power lifts the ball)
- **Shift**: Sprint (uses stamina, recovers when jogging/walking)
- **E**: Switch control to teammate nearest the ball
- **Q**: Press / tackle near an opponent
- **R**: Restart match at full time

## Run locally
```bash
node serve.ts
```
Open `http://localhost:8080` in Chrome.

## Package & verify
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
