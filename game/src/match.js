// The match: phases, the clock, the score, kickoffs and full time.
// Phases: menu -> kickoff -> play -> goal -> kickoff -> ... -> fulltime.
// The clock runs 00:00 to 90:00 over MATCH.durationSeconds of real time.

import { MATCH, PITCH, TEAMS } from './config.js';
import { createBall, resetBall, updateBall } from './ball.js';
import { createPlayer, placeAtKickoff } from './players.js';

export function createMatch(seed) {
  const homePlayers = TEAMS.home.formation.map((slot, i) => createPlayer(TEAMS.home, slot, i));
  const awayPlayers = TEAMS.away.formation.map((slot, i) => createPlayer(TEAMS.away, slot, i));
  const match = {
    phase: 'menu',
    phaseTime: 0,
    clockSeconds: 0,
    scoreHome: 0,
    scoreAway: 0,
    // Which side kicks off next: 'home' or 'away'.
    kickoffSide: 'home',
    lastGoal: null,
    lastScorer: null,
    seed,
    ball: createBall(PITCH.width / 2, PITCH.height / 2),
    homePlayers,
    awayPlayers,
    // Goals in order, for the full-time screen.
    goalLog: [],
    // Crowd excitement 0..1, decays; the render reads it.
    excitement: 0,
    paused: false,
  };
  resetPositions(match);
  return match;
}

export function allPlayers(match) {
  return [...match.homePlayers, ...match.awayPlayers];
}

export function clockMinutes(match) {
  return (match.clockSeconds / MATCH.durationSeconds) * MATCH.matchMinutes;
}

export function clockText(match) {
  const total = Math.floor(clockMinutes(match));
  const mm = Math.min(90, total);
  const ss = Math.floor((clockMinutes(match) - total) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function scoreText(match) {
  return `${match.scoreHome} - ${match.scoreAway}`;
}

export function isPlaying(match) {
  return match.phase === 'play';
}

export function resetPositions(match) {
  for (const p of match.homePlayers) placeAtKickoff(p, TEAMS.home, true);
  for (const p of match.awayPlayers) placeAtKickoff(p, TEAMS.away, false);
  resetBall(match.ball, PITCH.width / 2, PITCH.height / 2);
  // The kickoff side's forward starts with the ball at the centre spot.
  const kickoffTeam = match.kickoffSide === 'home' ? match.homePlayers : match.awayPlayers;
  const forward = kickoffTeam.find((p) => p.role === 'FW');
  if (forward) {
    forward.x = PITCH.width / 2 - (match.kickoffSide === 'home' ? 24 : -24);
    forward.y = PITCH.height / 2;
    forward.hasBall = true;
    match.ball.free = false;
  }
  // Kickoff grace: nobody else may trap or tackle for a second, so the
  // kickoff side gets a clean first touch instead of losing the ball to
  // the midfielder standing next to the centre spot — otherwise every
  // kickoff chains straight into another goal against them.
  for (const p of [...match.homePlayers, ...match.awayPlayers]) {
    if (p !== forward) p.touchCooldown = 1.0;
  }
}

export function startMatch(match) {
  match.phase = 'kickoff';
  match.phaseTime = 0;
  match.clockSeconds = 0;
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.goalLog = [];
  match.lastGoal = null;
  match.lastScorer = null;
  match.kickoffSide = 'home';
  match.excitement = 0;
  resetPositions(match);
}

export function applyGoal(match, side) {
  if (side === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.lastGoal = side;
  const scorer = side === 'home' ? match.homePlayers : match.awayPlayers;
  const carrier = match.ball.lastTouch;
  match.lastScorer = carrier && carrier.team === side ? carrier : null;
  match.goalLog.push({
    side,
    minute: Math.floor(clockMinutes(match)),
    scorer: match.lastScorer ? match.lastScorer.number : null,
  });
  match.phase = 'goal';
  match.phaseTime = 0;
  match.excitement = 1;
  // The team that conceded kicks off again.
  match.kickoffSide = side === 'home' ? 'away' : 'home';
}

// Advance the phase machine. `onEvent` carries sounds and banners out:
// 'goal-home' | 'goal-away' | 'whistle' | 'bounce' | 'post'.
export function updateMatch(match, dt, onEvent) {
  match.phaseTime += dt;
  if (match.excitement > 0) match.excitement = Math.max(0, match.excitement - dt * 0.25);

  if (match.phase === 'kickoff') {
    if (match.phaseTime >= MATCH.kickoffPause) {
      match.phase = 'play';
      match.phaseTime = 0;
    }
    return;
  }
  if (match.phase === 'goal') {
    if (match.phaseTime >= MATCH.goalCelebration) {
      resetPositions(match);
      match.phase = 'kickoff';
      match.phaseTime = 0;
    }
    return;
  }
  if (match.phase !== 'play') return;

  match.clockSeconds += dt;
  const result = updateBall(match.ball, dt, onEvent);
  if (result === 'goal-home') {
    applyGoal(match, 'home');
    onEvent('goal-home', match.ball);
    return;
  }
  if (result === 'goal-away') {
    applyGoal(match, 'away');
    onEvent('goal-away', match.ball);
    return;
  }
  if (match.clockSeconds >= MATCH.durationSeconds) {
    match.phase = 'fulltime';
    match.phaseTime = 0;
    onEvent('whistle', match.ball);
  }
}

export function matchResult(match) {
  if (match.scoreHome > match.scoreAway) return 'home';
  if (match.scoreAway > match.scoreHome) return 'away';
  return 'draw';
}

export function resultLine(match) {
  const winner = matchResult(match);
  if (winner === 'home') return 'Sawah Strikers take the Kampung Cup!';
  if (winner === 'away') return 'Pesisir Sharks take the Kampung Cup!';
  return 'Honours even — a derby to remember.';
}
