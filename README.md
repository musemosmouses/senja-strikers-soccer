# Senja Strikers — Kampung Cup

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/musemosmouses/senja-strikers-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/musemosmouses/senja-strikers-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original 5-a-side arcade soccer game that runs offline in a desktop browser
from static files. Built for the [make.fun "Make the best soccer game"](https://make.fun/c/best-soccer-game-20261207-1600)
competition.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step.

- **Move:** WASD or arrow keys — you control the teammate nearest the ball.
- **Shoot:** hold Space to charge, release to shoot. Harder shots rise and curl.
- **Pass:** X passes to the teammate in the direction you face; click anywhere
  on the pitch to pass toward that spot.
- **Sprint:** hold Shift — it drains stamina, which refills when you ease off.
- **Restart:** R after full time, P pauses, M mutes.

Sawah Strikers (green) take on Pesisir Sharks (blue) in a 90-minute match
compressed into two and a half minutes of real time. Score more than the
Sharks before the whistle: goals trigger a crowd roar, confetti and a
kickoff reset; at 90:00 the full-time screen shows the result.

## What's inside

- `game/src/config.js` — pitch, teams, tuning constants
- `game/src/random.js` — seeded random (deterministic AI)
- `game/src/input.js` — keyboard and mouse
- `game/src/sound.js` — synthesized WebAudio effects (no audio files)
- `game/src/ball.js` — ball physics: friction, bounces, rising shots, goals
- `game/src/players.js` — players: movement, stamina, shooting, passing
- `game/src/ai.js` — team AI: formations, pressing, marking, keeper
- `game/src/match.js` — match state: clock, score, kickoff, full time
- `game/src/render.js` — pitch, crowd, players, ball, HUD
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=1..4`)
- `game/src/main.js` — game loop and wiring
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only)

## Screenshots

`?shot=1` kickoff, `?shot=2` open play, `?shot=3` goal celebration,
`?shot=4` full time. `?demo=1` lets the AI play both sides.

## License

MIT — see [LICENSE](LICENSE).
