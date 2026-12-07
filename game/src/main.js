// Senja Strikers — game loop and wiring. The loop owns the frame clock,
// the human player's controls, and the bridge between the match, the AI,
// the input, the sound and the renderer. Nothing here draws or decides
// tactics; those live in their own files.

import { VIEW, PLAYER_TUNING, PITCH, TEAMS } from './config.js';
import { makeRandom } from './random.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { createMatch, startMatch, updateMatch, isPlaying, allPlayers } from './match.js';
import { updateTeamAI, nearestToBall } from './ai.js';
import {
  moveToward,
  playerSpeed,
  updatePlayerBody,
  tryTrap,
  tryTackle,
  tryKeeperSave,
  shootBall,
  passBall,
  dribbleBall,
  playerDistance,
} from './players.js';
import { createRenderer, canvasToPitch, spawnConfetti } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotParam = Number(params.get('shot') || 0);
const demoMode = params.get('demo') === '1';
const seedParam = Number(params.get('seed') || 20261207);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput(canvas);
const sound = createSound();
const random = makeRandom(seedParam);
const match = createMatch(seedParam);
const renderer = createRenderer(canvas);

let controlled = null;
let time = 0;
let last = performance.now();
let frameCount = 0;
let goalConfettiDone = false;

// Match stats, for the automated playtest and the local scorer: every
// shot, save, tackle, trap and pass, counted per team.
const stats = {
  shots: { home: 0, away: 0 },
  saves: { home: 0, away: 0 },
  tackles: { home: 0, away: 0 },
  traps: { home: 0, away: 0 },
  passes: { home: 0, away: 0 },
};
// Every successful tackle, with positions — the playtest reads it to see
// where duels are won and lost.
const debugLog = [];

if (shotParam >= 1 && shotParam <= 4) {
  applyShot(match, shotParam);
  // The cover scene keeps its kickoff formation; the others hold still.
  if (shotParam !== 1) {
    controlled = match.homePlayers[3];
  }
}

function switchControl() {
  if (match.phase !== 'play') return;
  const next = nearestToBall(match.homePlayers, match.ball);
  if (next && next !== controlled) controlled = next;
}

function humanControl(dt) {
  if (!controlled || match.phase !== 'play') return;
  const [mx, my] = input.moveVector();
  const sprinting = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
  controlled.sprinting = sprinting && controlled.stamina > 0;
  const speed = playerSpeed(controlled, controlled.sprinting);
  if (mx !== 0 || my !== 0) {
    const tx = controlled.x + mx * 120;
    const ty = controlled.y + my * 120;
    moveToward(controlled, tx, ty, speed, dt);
  } else {
    controlled.vx *= Math.exp(-8 * dt);
    controlled.vy *= Math.exp(-8 * dt);
  }

  // Shoot: hold Space to charge, release to fire.
  if (controlled.hasBall) {
    if (input.isDown('Space')) {
      if (!controlled.charging) {
        controlled.charging = true;
        controlled.charge = 0;
      }
      controlled.charge = Math.min(1, controlled.charge + dt / PLAYER_TUNING.chargeTime);
    } else if (controlled.charging) {
      const power = shootBall(controlled, match.ball, controlled.charge, random);
      sound.kick(controlled.charge);
      void power;
      controlled.charging = false;
      controlled.charge = 0;
    }
    // Pass: X to the best teammate ahead, or click a spot on the pitch.
    if (input.wasPressed('KeyX')) {
      const mates = match.homePlayers.filter((p) => p !== controlled && p.role !== 'GK');
      let best = null;
      let bestScore = -Infinity;
      for (const mate of mates) {
        const forward = (mate.x - controlled.x) * 1;
        const dist = playerDistance(controlled, mate);
        const score = forward * 0.8 - dist * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = mate;
        }
      }
      if (best) {
        passBall(controlled, match.ball, best, random);
        sound.pass();
      }
    }
    const mouse = input.mouse();
    if (mouse.clicked) {
      const target = canvasToPitch(mouse.x, mouse.y);
      if (target.x > 0 && target.x < PITCH.width && target.y > 0 && target.y < PITCH.height) {
        // A click pass: the ball goes where the player points.
        const dx = target.x - match.ball.x;
        const dy = target.y - match.ball.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 30) {
          const fake = { x: target.x, y: target.y, vx: 0, vy: 0 };
          passBall(controlled, match.ball, fake, random);
          sound.pass();
        }
      }
    }
  }
}

function onMatchEvent(kind) {
  if (kind === 'goal-home' || kind === 'goal-away') {
    sound.goalCheer();
    sound.crowdSwell();
    spawnConfetti(match.ball.x, match.ball.y, 120);
    goalConfettiDone = true;
  } else if (kind === 'whistle') {
    sound.whistle(true);
  } else if (kind === 'bounce') {
    sound.bounce();
  } else if (kind === 'post') {
    sound.bounce();
  }
}

function onAiAction(kind, player) {
  if (kind === 'shoot') {
    sound.kick(0.8);
    stats.shots[player.team] += 1;
  }
  if (kind === 'pass') {
    sound.pass();
    stats.passes[player.team] += 1;
  }
  void player;
}

function step(dt) {
  time += dt;
  frameCount += 1;
  if (match.phase === 'menu') {
    if (input.wasPressed('Enter') || input.mouse().clicked) {
      sound.unlock();
      sound.click();
      sound.startCrowd();
      startMatch(match);
      controlled = nearestToBall(match.homePlayers, match.ball);
    }
    return;
  }
  if (input.wasPressed('KeyP') && match.phase !== 'fulltime') {
    match.paused = !match.paused;
  }
  if (input.wasPressed('KeyM')) {
    sound.toggleMute();
  }
  if (input.wasPressed('KeyR') && match.phase === 'fulltime') {
    sound.click();
    startMatch(match);
    controlled = nearestToBall(match.homePlayers, match.ball);
    return;
  }
  if (match.paused) return;

  updateMatch(match, dt, onMatchEvent);
  if (match.phase === 'goal' && !goalConfettiDone) {
    spawnConfetti(match.ball.x, match.ball.y, 120);
    goalConfettiDone = true;
  }
  if (match.phase !== 'goal') goalConfettiDone = false;

  // Everyone moves, then the ball is trapped or tackled, then the carrier
  // dribbles it along. Contested balls go to the NEAREST player first,
  // not to whichever team the loop lists first — a fixed home-first order
  // hands the home side every 50/50 ball.
  const players = allPlayers(match);
  const byDistance = [...players].sort(
    (a, b) => playerDistance(a, match.ball) - playerDistance(b, match.ball),
  );
  const humanTeam = demoMode ? null : controlled;
  if (!demoMode) humanControl(dt);
  // Alternate which team thinks first, frame by frame, so neither side
  // gets a permanent first move.
  const homeFirst = frameCount % 2 === 0;
  const first = homeFirst ? 'home' : 'away';
  const second = homeFirst ? 'away' : 'home';
  const firstPlayers = first === 'home' ? match.homePlayers : match.awayPlayers;
  const secondPlayers = second === 'home' ? match.homePlayers : match.awayPlayers;
  const firstTeam = first === 'home' ? TEAMS.home : TEAMS.away;
  const secondTeam = second === 'home' ? TEAMS.home : TEAMS.away;
  const firstControl = first === 'home' ? humanTeam : null;
  updateTeamAI(firstTeam, firstPlayers, secondPlayers, match.ball, dt, random, firstControl, onAiAction);
  updateTeamAI(secondTeam, secondPlayers, firstPlayers, match.ball, dt, random, null, onAiAction);
  for (const p of players) updatePlayerBody(p, dt);
  for (const p of byDistance) {
    if (match.ball.free && tryTrap(p, match.ball)) stats.traps[p.team] += 1;
  }
  // Keepers parry fast shots on goal that get past the line of defence.
  for (const keeper of [match.homePlayers[0], match.awayPlayers[0]]) {
    if (tryKeeperSave(keeper, match.ball)) {
      sound.bounce();
      stats.saves[keeper.team] += 1;
    }
  }
  const carrier = players.find((p) => p.hasBall);
  if (carrier) {
    dribbleBall(carrier, match.ball);
    for (const p of byDistance) {
      if (p.team !== carrier.team && tryTackle(p, carrier, match.ball)) {
        stats.tackles[p.team] += 1;
        debugLog.push({
          t: +match.clockSeconds.toFixed(1),
          tackler: p.id,
          at: [Math.round(p.x), Math.round(p.y)],
          carrier: carrier.id,
          carrierAt: [Math.round(carrier.x), Math.round(carrier.y)],
        });
      }
    }
  }
  // Control follows the ball: switch to the nearest teammate when the
  // carrier changes or the ball goes loose.
  if (!demoMode && isPlaying(match)) {
    if (!controlled || !controlled.hasBall) {
      if (match.ball.free) switchControl();
      else if (carrier && carrier.team === 'home' && carrier !== controlled) {
        controlled = carrier;
      }
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  renderer.render(match, demoMode ? null : controlled, time, dt);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotParam >= 1 && shotParam <= 4) {
  // A screenshot scene renders one still frame and stops the clock, so
  // the capture is the same every time it is taken.
  renderer.render(match, controlled, 0.6, 0);
} else {
  requestAnimationFrame(frame);
}

// Exposed for the automated playtest: state the harness can read.
window.__senja = {
  match,
  stats,
  debugLog,
  get controlled() {
    return controlled;
  },
  start() {
    startMatch(match);
    controlled = nearestToBall(match.homePlayers, match.ball);
  },
};
