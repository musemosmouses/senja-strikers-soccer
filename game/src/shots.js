// Deterministic screenshot scenes, driven by ?shot=1..4 in the URL.
// Each scene sets the match, the players and the ball to fixed spots, so
// the screenshots are reproducible renders of the game's own code —
// kickoff, open play, a goal celebration and full time.

import { PITCH } from './config.js';
import { resetPositions, applyGoal } from './match.js';
import { spawnConfetti } from './render.js';

function place(match, teamKey, placements) {
  const players = teamKey === 'home' ? match.homePlayers : match.awayPlayers;
  placements.forEach(([index, x, y, facing]) => {
    const p = players[index];
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    if (facing !== undefined) p.facing = facing;
    p.hasBall = false;
  });
}

function setBall(match, x, y, z) {
  match.ball.x = x;
  match.ball.y = y;
  match.ball.z = z || 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.free = true;
}

function giveBall(match, teamKey, index) {
  const players = teamKey === 'home' ? match.homePlayers : match.awayPlayers;
  const p = players[index];
  p.hasBall = true;
  match.ball.free = false;
  match.ball.x = p.x + Math.cos(p.facing) * 18;
  match.ball.y = p.y + Math.sin(p.facing) * 18;
}

export function applyShot(match, shot) {
  resetPositions(match);
  if (shot === 1) {
    // Kickoff: both teams in formation, ball on the centre spot, 0-0.
    match.phase = 'kickoff';
    match.phaseTime = 0.4;
    match.clockSeconds = 0;
    match.scoreHome = 0;
    match.scoreAway = 0;
    giveBall(match, 'home', 4);
    return;
  }
  if (shot === 2) {
    // Open play, mid-first-half: the Strikers build an attack down the
    // right, the Sharks press, score 1-0, clock running.
    match.phase = 'play';
    match.clockSeconds = 62;
    match.scoreHome = 1;
    match.scoreAway = 0;
    place(match, 'home', [
      [0, 60, 340],
      [1, 330, 150],
      [2, 320, 520],
      [3, 560, 330, 0.3],
      [4, 700, 300, -0.2],
    ]);
    place(match, 'away', [
      [0, 990, 350],
      [1, 760, 210],
      [2, 780, 480],
      [3, 640, 380, Math.PI],
      [4, 600, 250, Math.PI],
    ]);
    giveBall(match, 'home', 3);
    match.homePlayers[3].vx = 120;
    match.homePlayers[3].vy = -20;
    return;
  }
  if (shot === 3) {
    // A goal, just scored: the ball in the net, the scorer wheeling away,
    // the crowd up, GOAL! on the board, 2-1 late on.
    match.scoreHome = 1;
    match.scoreAway = 1;
    match.clockSeconds = 118;
    applyGoal(match, 'home');
    match.phase = 'goal';
    match.phaseTime = 0.8;
    match.ball.x = PITCH.width + 16;
    match.ball.y = PITCH.height / 2 + 12;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
    place(match, 'home', [
      [0, 60, 340],
      [1, 330, 150],
      [2, 320, 520],
      [3, 700, 420, -0.6],
      [4, 940, 300, -0.4],
    ]);
    place(match, 'away', [
      [0, 1006, 380],
      [1, 800, 200],
      [2, 820, 500],
      [3, 700, 340, Math.PI],
      [4, 640, 260, Math.PI],
    ]);
    match.lastScorer = match.homePlayers[4];
    match.goalLog = [
      { side: 'home', minute: 23, scorer: 9 },
      { side: 'away', minute: 51, scorer: 10 },
      { side: 'home', minute: 79, scorer: 9 },
    ];
    spawnConfetti(PITCH.width - 60, PITCH.height / 2, 90);
    match.excitement = 1;
    return;
  }
  if (shot === 4) {
    // Full time: the final whistle, the score settled, the result on show.
    match.scoreHome = 3;
    match.scoreAway = 1;
    match.clockSeconds = 150;
    match.phase = 'fulltime';
    match.phaseTime = 0;
    match.goalLog = [
      { side: 'home', minute: 23, scorer: 9 },
      { side: 'away', minute: 51, scorer: 10 },
      { side: 'home', minute: 79, scorer: 9 },
      { side: 'home', minute: 86, scorer: 7 },
    ];
    place(match, 'home', [
      [0, 60, 340],
      [1, 330, 150],
      [2, 320, 520],
      [3, 560, 330],
      [4, 700, 300],
    ]);
    place(match, 'away', [
      [0, 990, 350],
      [1, 760, 210],
      [2, 780, 480],
      [3, 640, 380],
      [4, 600, 250],
    ]);
    setBall(match, PITCH.width / 2 + 80, PITCH.height / 2 - 40, 0);
    return;
  }
}
