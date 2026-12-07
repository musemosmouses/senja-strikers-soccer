// Team AI: where each player runs, when the carrier passes or shoots,
// and how the keeper reads the ball. The human team's off-ball players
// use the same brain — only the controlled player listens to the keys.

import { AI_TUNING, PITCH, PLAYER_TUNING } from './config.js';
import { moveToward, playerSpeed, shootBall, passBall, playerDistance } from './players.js';

function attackDir(team) {
  return team.attackRight ? 1 : -1;
}

function ownGoalX(team) {
  return team.attackRight ? 0 : PITCH.width;
}

function enemyGoalX(team) {
  return team.attackRight ? PITCH.width : 0;
}

function formationSpot(player, team, ball) {
  // The formation slides with the ball: the whole team shifts up and down
  // the pitch as play moves, instead of standing on painted spots.
  const dir = attackDir(team);
  const fx = team.attackRight ? player.homeX : 1 - player.homeX;
  const baseX = fx * PITCH.width;
  const shift = (ball.x - PITCH.width / 2) * 0.38 * (player.role === 'GK' ? 0.1 : 1);
  const x = baseX + shift * dir * 0.6;
  const y = player.homeY * PITCH.height + (ball.y - PITCH.height / 2) * 0.3;
  return { x, y };
}

function bestPassTarget(carrier, teammates, ball, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    // Prefer a teammate ahead of the ball, in space, toward the goal.
    const forward = (mate.x - ball.x) * attackDir(carrier.teamRef);
    const nearestFoe = Math.min(...opponents.map((o) => playerDistance(mate, o)));
    const dist = playerDistance(carrier, mate);
    if (dist < 40 || dist > 520) continue;
    const score = forward * 0.9 + nearestFoe * 1.6 - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function carrierDecide(carrier, teammates, opponents, ball, dt, random, onAction) {
  const goalX = enemyGoalX(carrier.teamRef);
  const goalDist = Math.hypot(goalX - ball.x, PITCH.height / 2 - ball.y);
  const nearestFoe = Math.min(...opponents.map((o) => playerDistance(carrier, o)));
  // A keeper who collects the ball distributes it upfield at once — the
  // game never stalls with a keeper holding the ball on his line.
  if (carrier.role === 'GK') {
    const target = bestPassTarget(carrier, teammates, ball, opponents);
    if (target && random.chance(dt * 5)) {
      passBall(carrier, ball, target, random);
      onAction('pass', carrier, target);
      return;
    }
    const upfield = carrier.teamRef.attackRight ? carrier.x + 200 : carrier.x - 200;
    moveToward(carrier, upfield, PITCH.height / 2, playerSpeed(carrier, false), dt);
    return;
  }
  // Shoot when close and the lane is there — but only once the carrier has
  // settled on the ball. First-time shots straight off a turnover are how
  // a match turns into a shooting gallery.
  if (carrier.holdTime > 0.35 && goalDist < AI_TUNING.aiShootRange && random.chance(AI_TUNING.aiShootChance * dt * 4)) {
    const charge = 0.45 + random.value() * 0.45;
    const power = shootBall(carrier, ball, charge, random);
    onAction('shoot', carrier, power);
    return;
  }
  // Pass when pressed or when a teammate is clearly better placed.
  if (nearestFoe < 52 && random.chance(dt * 6)) {
    const target = bestPassTarget(carrier, teammates, ball, opponents);
    if (target) {
      passBall(carrier, ball, target, random);
      onAction('pass', carrier, target);
      return;
    }
  }
  // Otherwise dribble up the pitch, steering away from the nearest foe.
  const foe = opponents.reduce((a, b) =>
    playerDistance(carrier, a) < playerDistance(carrier, b) ? a : b,
  );
  let tx = carrier.x + attackDir(carrier.teamRef) * 260;
  let ty = PITCH.height / 2 + (carrier.y - PITCH.height / 2) * 0.4;
  if (playerDistance(carrier, foe) < 90) {
    const away = Math.atan2(carrier.y - foe.y, carrier.x - foe.x);
    tx = carrier.x + Math.cos(away) * 160;
    ty = carrier.y + Math.sin(away) * 160;
  }
  const sprint = goalDist < 420 && carrier.stamina > 40;
  carrier.sprinting = sprint;
  moveToward(carrier, tx, ty, playerSpeed(carrier, sprint), dt);
}

function keeperDecide(keeper, team, ball, dt) {
  const line = team.attackRight
    ? AI_TUNING.keeperLine
    : PITCH.width - AI_TUNING.keeperLine;
  const ballComing = team.attackRight ? ball.vx < -60 : ball.vx > 60;
  const ballNear = team.attackRight
    ? ball.x < PITCH.width * 0.32
    : ball.x > PITCH.width * 0.68;
  const ballLoose = ball.free && ballSpeedOf(ball) < 220;
  const distToBall = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  // Rush out only when the ball is close and slow enough to smother;
  // charging at everything leaves the goal empty behind him.
  if (ballNear && (ballComing || ballLoose) && distToBall < 120) {
    // Rush out and smother it.
    keeper.sprinting = false;
    moveToward(keeper, ball.x, ball.y, PLAYER_TUNING.walkSpeed * 1.08, dt);
    return;
  }
  // Hold the line, tracking the ball's height across the mouth.
  const trackY = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.6;
  const clampedY = Math.max(
    PITCH.height / 2 - 62,
    Math.min(PITCH.height / 2 + 62, trackY),
  );
  keeper.sprinting = false;
  moveToward(keeper, line, clampedY, PLAYER_TUNING.walkSpeed * 0.9, dt);
}

function ballSpeedOf(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

function defenderDecide(player, team, ball, opponents, dt, isPresser) {
  const carrier = opponents.find((o) => o.hasBall);
  const spot = formationSpot(player, team, ball);
  if (carrier && isPresser) {
    // The designated presser always closes on the carrier, from wherever
    // he stands — a press that waits for goal-side shape never arrives.
    const d = playerDistance(player, carrier);
    player.sprinting = player.stamina > 30 && d > 120;
    moveToward(player, carrier.x, carrier.y, playerSpeed(player, player.sprinting), dt);
    return;
  }
  player.sprinting = false;
  moveToward(player, spot.x, spot.y, playerSpeed(player, false), dt);
}

function supportDecide(player, team, ball, teammates, dt) {
  const carrier = teammates.find((t) => t.hasBall);
  const spot = formationSpot(player, team, ball);
  if (!carrier) {
    player.sprinting = false;
    moveToward(player, spot.x, spot.y, playerSpeed(player, false), dt);
    return;
  }
  // Drift into space ahead of the carrier, away from the nearest marker.
  const dir = attackDir(team);
  const tx = Math.max(
    30,
    Math.min(
      PITCH.width - 30,
      spot.x + dir * AI_TUNING.supportDrift + (carrier.x - spot.x) * 0.2,
    ),
  );
  const ty = spot.y;
  player.sprinting = false;
  moveToward(player, tx, ty, playerSpeed(player, false), dt);
}

// One AI tick for a whole team. `controlled` is the human-driven player
// (or null when the AI runs both sides); it is skipped here.
export function updateTeamAI(team, players, opponents, ball, dt, random, controlled, onAction) {
  // A loose, slow ball is chased by the nearest outfield player — nobody
  // stands on their formation spot while the ball sits free. A loose fast
  // ball is chased to where it will be, so passes get collected instead
  // of rolling dead.
  const looseBall = ball.free;
  const chaser = looseBall ? nearestToBall(players, ball) : null;
  // One designated presser per team: the outfield player nearest the
  // opponent's carrier. He always closes, so both defences press alike.
  const oppCarrier = opponents.find((o) => o.hasBall);
  let presser = null;
  if (oppCarrier) {
    let bestD = Infinity;
    for (const p of players) {
      if (p.role === 'GK' || p === controlled) continue;
      const d = playerDistance(p, oppCarrier);
      if (d < bestD) {
        bestD = d;
        presser = p;
      }
    }
  }
  for (const player of players) {
    if (player === controlled) continue;
    if (player === chaser) {
      player.sprinting = player.stamina > 30;
      const lead = 0.3;
      const tx = Math.max(0, Math.min(PITCH.width, ball.x + ball.vx * lead));
      const ty = Math.max(0, Math.min(PITCH.height, ball.y + ball.vy * lead));
      moveToward(player, tx, ty, playerSpeed(player, player.sprinting), dt);
      continue;
    }
    // A player with the ball decides what to do with it — keepers
    // included, so a keeper who collects it distributes instead of
    // standing on his line with it.
    if (player.hasBall) {
      carrierDecide(player, players, opponents, ball, dt, random, onAction);
      continue;
    }
    if (player.role === 'GK') {
      keeperDecide(player, team, ball, dt, random);
      continue;
    }
    const ownCarrier = players.some((p) => p.hasBall);
    if (ownCarrier) supportDecide(player, team, ball, players, dt);
    else defenderDecide(player, team, ball, opponents, dt, player === presser);
  }
}

// The player nearest a loose ball on a team, for auto-switching control.
export function nearestToBall(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = playerDistance(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
