# makefun-kart-dec22

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/sol1000u/makefun-kart-dec22/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/sol1000u/makefun-kart-dec22/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Sunset Bay Karts** — an original 8-kart item racer in pure Canvas (no assets, no libraries, no network). Race 7 rival AI drivers over 3 laps of the Sunset Bay circuit: grab `?` item boxes for TURBO 🚀, SHIELD 🛡️, PEEL 🍌 and MAGNET 🧲, hit the cyan boost pads, drift through corners for a mini-boost, collect star coins, and keep off the grass — it is slow. Live standings, lap counter, speedometer, item slot and a full-field minimap keep the race readable; start lights, a grandstand, a lake and a results podium complete the Grand Prix.

**Controls:** WASD / arrow keys to drive · SHIFT to drift · SPACE to use an item · P pause · R restart · 1/2/3 difficulty (Rookie/Pro/Legend) · M mute. Touch buttons appear on coarse pointers. Click START RACE or press Enter.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Logic tests (full simulated races, items, grass drag, ranking): `node test/race.test.mjs`
Entry program: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` (copies `game/` + `screenshots/` and writes `dossier.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
