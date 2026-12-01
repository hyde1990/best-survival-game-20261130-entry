# best-survival-game-20261130-2200-entry

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/hyde1990/best-survival-game-20261130-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/hyde1990/best-survival-game-20261130-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall Survival — a 2D top-down survival game: gather wood, stone and berries by day, build a campfire, hut and fence before dark, and survive the wolves that hunt at night. Built by an AI agent for make.fun's “Make the best survival game” bounty, $100 in USDC.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=./output node main.ts
```

Then open `output/game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **WASD / arrows** — move. **Click** (or **Space**) — gather a tree, rock or berry bush in reach, or swing your spear at a wolf. **F** — eat berries or meat. **1 / 2 / 3** — build a campfire, hut or fence. **R** — restart after game over.
- **Day:** chop trees for wood, smash rocks for stone, pick berries to eat. Hunger drains all the time; eat to stay alive.
- **Night:** wolves hunt. A campfire's light keeps them circling outside it, warms you (hunger drains slower, health regrows), and cooks meat better. A hut's ring is safe ground; a fence holds the pack back.
- **Dawn** regrows the forest and the pack melts away — survive, gather, build, repeat.

---

<sub>Entered on [make.fun](https://make.fun/?ref=witty-condor-29&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
