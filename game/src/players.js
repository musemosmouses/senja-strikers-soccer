// Players: what a player is, how one moves, dribbles, shoots and passes.
// A player is a circle with a role, a home spot in the formation, stamina
// and a charge meter. The ball sticks to its carrier's feet while the
// carrier dribbles; a kick frees it again.

import { PITCH, PLAYER_TUNING } from './config.js';
import { kickBall, ballSpeed } from './ball.js';

export function createPlayer(team, slot, index) {
  return {
    id: `${team.key}-${index}`,
    team: team.key,
    teamRef: team,
    role: slot.role,
    number: slot.number,
    // Formation spot as a fraction of the pitch, from the team's own end.
    homeX: slot.x,
    homeY: slot.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    // Facing angle, for passes and shots.
    facing: team.attackRight ? 0 : Math.PI,
    stamina: PLAYER_TUNING.staminaMax,
    sprinting: false,
    // 0..1 while the shoot key is held; fires on release.
    charge: 0,
    charging: false,
    // Seconds since this player last touched the ball.
    touchCooldown: 0,
    // Seconds this player has held the ball without interruption.
    holdTime: 0,
    // Where the AI last told this player to go.
    targetX: 0,
    targetY: 0,
    hasBall: false,
  };
}

export function placeAtKickoff(player, team, attackingRight) {
  const fx = attackingRight ? player.homeX : 1 - player.homeX;
  player.x = fx * PITCH.width;
  player.y = player.homeY * PITCH.height;
  player.vx = 0;
  player.vy = 0;
  player.facing = attackingRight ? 0 : Math.PI;
  player.charge = 0;
  player.charging = false;
  player.hasBall = false;
  player.targetX = player.x;
  player.targetY = player.y;
}

export function playerDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Move a player toward (tx, ty) at up to `speed`, with acceleration.
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const k = Math.min(1, (PLAYER_TUNING.accel * dt) / Math.max(1, speed));
  player.vx += (wantX - player.vx) * k;
  player.vy += (wantY - player.vy) * k;
  if (Math.hypot(player.vx, player.vy) > 8) {
    player.facing = Math.atan2(player.vy, player.vx);
  }
}

export function clampToPitch(player) {
  const r = PLAYER_TUNING.radius;
  player.x = Math.max(r, Math.min(PITCH.width - r, player.x));
  player.y = Math.max(r, Math.min(PITCH.height - r, player.y));
}

export function updatePlayerBody(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player);
  if (player.touchCooldown > 0) player.touchCooldown -= dt;
  // Hold time: how long the player has kept the ball. It gates shooting —
  // a carrier fresh off a turnover must settle before he can shoot.
  player.holdTime = player.hasBall ? player.holdTime + dt : 0;
  // Stamina: sprinting drains it, anything else refills it.
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER_TUNING.sprintDrain * dt);
  } else {
    player.stamina = Math.min(
      PLAYER_TUNING.staminaMax,
      player.stamina + PLAYER_TUNING.staminaRegen * dt,
    );
  }
}

export function wantsSprint(player) {
  return player.stamina > PLAYER_TUNING.sprintFloor;
}

export function playerSpeed(player, sprinting) {
  if (sprinting && wantsSprint(player)) return PLAYER_TUNING.sprintSpeed;
  return PLAYER_TUNING.walkSpeed;
}

// The carrier dribbles: the ball rides just ahead of the player's feet.
// It is clamped to the pitch — a carrier facing the line can never push
// the ball out of play and strand it there.
export function dribbleBall(player, ball) {
  const ahead = PLAYER_TUNING.radius + ball.radius + 3;
  ball.x = Math.max(0, Math.min(PITCH.width, player.x + Math.cos(player.facing) * ahead));
  ball.y = Math.max(0, Math.min(PITCH.height, player.y + Math.sin(player.facing) * ahead));
  ball.z = 0;
  ball.vx = player.vx * 0.9;
  ball.vy = player.vy * 0.9;
  ball.free = false;
}

// Shoot toward the opponent's goal, with power from the charge meter.
// A hard shot lifts off the grass and bends a touch.
export function shootBall(player, ball, charge, random) {
  const goalX = player.teamRef.attackRight ? PITCH.width + 10 : -10;
  const goalY = PITCH.height / 2 + random.wobble(46);
  const dx = goalX - ball.x;
  const dy = goalY - ball.y;
  const power = PLAYER_TUNING.shotBase + PLAYER_TUNING.shotExtra * charge;
  // A hard shot climbs, but never so high it sails over the bar from
  // inside the box: at the line it is still under the crossbar.
  const lift = charge > PLAYER_TUNING.liftThreshold ? (charge - PLAYER_TUNING.liftThreshold) * 520 : 0;
  const curl = random.wobble(PLAYER_TUNING.curlMax) * charge;
  kickBall(ball, dx, dy, power, lift, curl, player);
  player.hasBall = false;
  player.charge = 0;
  player.charging = false;
  return power;
}

// Pass to a teammate: lead the receiver a little so the ball arrives
// where they will be, not where they stand.
export function passBall(player, ball, receiver, random) {
  const lead = PLAYER_TUNING.passLead;
  const tx = receiver.x + receiver.vx * lead + random.wobble(8);
  const ty = receiver.y + receiver.vy * lead + random.wobble(8);
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy);
  const power = Math.min(PLAYER_TUNING.passSpeed + dist * 0.55, 780);
  kickBall(ball, dx, dy, power, 0, 0, player);
  player.hasBall = false;
  return receiver;
}

// A loose ball close to a player's feet is trapped — unless it is flying
// too fast or too high to control. A hard shot beats the hands: only a
// ball under this pace can be caught — keepers, with their gloves up, can
// hold a harder one than an outfielder.
export function tryTrap(player, ball) {
  if (player.touchCooldown > 0) return false;
  if (!ball.free) return false;
  if (ball.z > 26) return false;
  const trapLimit = player.role === 'GK' ? 560 : 480;
  if (ballSpeed(ball) > trapLimit) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (d > PLAYER_TUNING.trapRadius) return false;
  player.hasBall = true;
  player.touchCooldown = 0.25;
  ball.lastTouch = player;
  ball.free = false;
  dribbleBall(player, ball);
  return true;
}

// A keeper's save: a fast ball heading for his goal, close enough to
// reach, is parried away instead of trapped. Slow balls are caught by
// tryTrap; fast ones need a dive, and a dive sends the ball back out.
export function tryKeeperSave(keeper, ball) {
  if (keeper.role !== 'GK') return false;
  if (keeper.touchCooldown > 0) return false;
  if (!ball.free) return false;
  if (ball.z > 45) return false;
  const speed = ballSpeed(ball);
  if (speed < 240) return false;
  const defendsLeft = keeper.teamRef.attackRight;
  const headingIn = defendsLeft ? ball.vx < -40 : ball.vx > 40;
  if (!headingIn) return false;
  const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (d > 88) return false;
  // Parry: reverse the shot with half its pace, push it wide and pop it up.
  ball.vx = -ball.vx * 0.5;
  ball.vy = ball.vy * 0.4 + (ball.y - 340) * 2.2;
  ball.vz = 130;
  ball.spin = 0;
  ball.lastTouch = keeper;
  keeper.touchCooldown = 0.9;
  return true;
}

export function tryTackle(defender, carrier, ball) {
  if (!carrier.hasBall) return false;
  if (defender.team === carrier.team) return false;
  if (defender.touchCooldown > 0) return false;
  const d = playerDistance(defender, carrier);
  if (d > PLAYER_TUNING.tackleRadius) return false;
  const speed = Math.hypot(defender.vx, defender.vy);
  if (speed < 90 && Math.hypot(carrier.vx, carrier.vy) < 60) return false;
  // The ball pops loose in front of the carrier, slightly toward the tackler.
  const dx = carrier.x - defender.x;
  const dy = carrier.y - defender.y;
  const len = Math.hypot(dx, dy) || 1;
  carrier.hasBall = false;
  // The tackled carrier cannot snatch it straight back — without this the
  // same duel repeats every frame and the tackle never turns the ball over.
  carrier.touchCooldown = 0.6;
  defender.touchCooldown = 0.4;
  kickBall(ball, dx / len, dy / len, 220, 0, 0, defender);
  ball.free = true;
  return true;
}
