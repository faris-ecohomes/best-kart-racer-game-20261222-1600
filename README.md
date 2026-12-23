# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/faris-ecohomes/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/faris-ecohomes/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Rivalread GP** — a chase-camera kart racer whose rival reads you. 12 tracks · 24 racers · 18 items · 9 cups · 1 rival who reads you.

Vexa Mirror watches your habits — drifting, inside/outside lines, item-holding, boost timing, braking, peel placement — and her READ meter climbs every time you repeat yourself. She blocks your favourite line, drops peels exactly where you drive, and at 70% she forces a decision: **[1] FEINT** (−0.8 s, her read collapses) or **[2] HOLD LINE** (+40 boost, her counter lands in 3 s). Vary your driving, burn a Mirror Veil, or lie with the kart.

Full game: pseudo-3D painterly circuits with hills, banners, grandstands and balloons; 12-kart grid; drift-boost, boost pads and a shortcut gate on every track; position-weighted item roulette (comeback items for the back, defence for the lead); laps, positions, best lap, coins, podium results and Vexa's verdict.

Controls: arrows/WASD drive · SHIFT drift (release for boost) · E/SPACE item · B burn boost meter · 1/2 answer Vexa · P pause · R restart · M menu. Mouse: click tracks/start, hold sides to steer, click the item slot or a decision card.

## Run it

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ + screenshots/, writes dossier.json
```

Screenshot states (real game, posed): `?shot=cover`, `?shot=codex`, `?shot=grid`, `?shot=finish`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
