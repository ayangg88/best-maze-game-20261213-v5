# PEARL REEF — Outswim the Tide

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/ayangg88/best-maze-game-20261213-v5.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A clean, high-contrast underwater maze game: you are a big orange fish in a
coral reef of deep-indigo walls on pale sand — and **the tide is coming in**.
Find the **golden shell key**, open the **clam gate**, and swim out through
the green **EXIT** banner to the treasure, across six hand-made reefs, before
the rising water floods the maze row by row from the bottom.

## How to play

- **Keyboard:** WASD or arrow keys to swim tile to tile.
- **Mouse:** click any tile and the fish swims there along the shortest path.
  Panel buttons restart, toggle sound, and jump between levels.
- **R** restart the reef · **N** next reef after escaping · **M** sound on/off.
- Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
  http://localhost:8080). Static files only, no network, no build step.

## The run: timed, counted, charted

- Every run is **timed** (⏱ clock with a par time per reef) and **counted**
  (🐾 moves, ● pearls collected out of the reef's total).
- The **reef chart** in the side panel fills in as you swim — sand for water
  you have charted, pink for the coral beside it, with a live "% charted" bar.
- Escaping earns a 1–3 star rating against par; best times are kept in
  `localStorage`.

## Reef mechanics

- **The tide** 🌊 — while you swim, deep-blue water floods one more row of
  the reef from the bottom every 8 seconds, foam edge and all, tracked by the
  **TIDE gauge** in the panel (rows flooded, dry rows left, %). Caught in a
  flooded row when it rises, you are washed to the nearest dry tile for **+3s**
  — forgiving, never fatal, but the low corridors (and the EXIT row) do not
  stay safe for long.
- **Shell key & clam gate** — every exit is sealed behind a barred clam; only
  the golden shell key opens it.
- **Pearls** — glowing collectibles tucked into dead ends, counted in the HUD.
- **Jellyfish** — pink patrollers drift the corridors; a sting costs **+5s**
  and washes you back to the start.
- **Currents** — turquoise ≫ tiles shove you along, tile after tile.
- **Whirlpools** — paired spirals spin you across the reef.
- A simple golden-dot trail streams behind the fish. The board is deliberately
  uncluttered — flat pale sand, solid indigo walls with a single coral accent
  on some — so every corridor reads instantly. WebAudio blips mark pearls,
  the key, the gate, stings, the rising tide and the escape fanfare.

## Levels

1. Shallow Garden · 2. Jelly Drift · 3. Current Lane · 4. Whirlpool Bend ·
5. Clam Cathedral · 6. The Deep Pearl — each verified solvable: key reachable
with the gate locked, exit reachable only through the opened clam.

Screenshots are real renders of the game (`?shot=cover|play|portal|win` scenes,
listed in `shots.json`). `main.ts` hands the game in via
`vendor/makefun-game.ts`.

Built for make.fun — join via my referral code **ye9vf8mj**:
https://make.fun/?ref=ye9vf8mj
