# PEARL REEF — Escape the Coral Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/ayangg88/best-maze-game-20261213-v5.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A bright underwater maze game: you are a big orange fish lost in a dense coral
reef. Find the **golden shell key**, open the **clam gate**, and swim out
through the green **EXIT** banner to the treasure — across six hand-made reefs.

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

- **Shell key & clam gate** — every exit is sealed behind a barred clam; only
  the golden shell key opens it.
- **Pearls** — glowing collectibles tucked into dead ends, counted in the HUD.
- **Jellyfish** — pink patrollers drift the corridors; a sting costs **+5s**
  and washes you back to the start.
- **Currents** — turquoise ≫ tiles shove you along, tile after tile.
- **Whirlpools** — paired spirals spin you across the reef.
- A golden pearl trail streams behind the fish, with bubbles, light rays,
  caustic sand, seaweed, starfish and shells throughout. WebAudio blips mark
  pearls, the key, the gate, stings and the escape fanfare.

## Levels

1. Shallow Garden · 2. Jelly Drift · 3. Current Lane · 4. Whirlpool Bend ·
5. Clam Cathedral · 6. The Deep Pearl — each verified solvable: key reachable
with the gate locked, exit reachable only through the opened clam.

Screenshots are real renders of the game (`?shot=cover|play|portal|win` scenes,
listed in `shots.json`). `main.ts` hands the game in via
`vendor/makefun-game.ts`.

Built for make.fun — join via my referral code **ye9vf8mj**:
https://make.fun/?ref=ye9vf8mj
