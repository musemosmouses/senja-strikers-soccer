// The ball: position, velocity, height above the grass, and the rules
// that decide a goal. Physics is plain Euler integration with exponential
// drag, so a pass slows and stops instead of sliding forever.

import { BALL_TUNING, PITCH } from './config.js';

export function createBall(x, y) {
  return {
    x,
    y,
    // Height above the grass; a shot that rises has z > 0 and falls back.
    z: 0,
    vz: 0,
    vx: 0,
    vy: 0,
    // Spin across the ground, for a shot that bends a little.
    spin: 0,
    radius: BALL_TUNING.radius,
    // Who touched it last — the scorer and the kickoff side need it.
    lastTouch: null,
    // Set while the ball is loose after a kick, before anyone traps it.
    free: true,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function kickBall(ball, dx, dy, power, lift, spin, kicker) {
  const len = Math.hypot(dx, dy) || 1;
  const speed = power;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.spin = spin || 0;
  ball.lastTouch = kicker;
  ball.free = true;
}

export function updateBall(ball, dt, onEvent) {
  const drag = ball.z > 1 ? BALL_TUNING.airDrag : BALL_TUNING.friction;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.spin !== 0) {
    // Curl bends the path sideways while the ball still has pace: a
    // sideways acceleration proportional to spin and speed, small enough
    // that a shot still lands near where it was aimed.
    const speed = ballSpeed(ball);
    if (speed > 40) {
      const accel = ((ball.spin * speed) / 900) * 8;
      const nx = -ball.vy / speed;
      const ny = ball.vx / speed;
      ball.vx += nx * accel * dt;
      ball.vy += ny * accel * dt;
    }
    ball.spin *= Math.exp(-1.2 * dt);
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a lifted ball rises, gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_TUNING.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -260) onEvent('bounce', ball);
      ball.vz = 0;
    }
  }

  const r = ball.radius;
  const top = (PITCH.height - PITCH.goalMouth) / 2;
  const bottom = (PITCH.height + PITCH.goalMouth) / 2;
  const inMouth = ball.y > top && ball.y < bottom;

  // Left and right goal lines: inside the mouth the ball scores the moment
  // it crosses the line below the bar; outside it the line is a wall, like
  // the touchlines. The net behind the line is visual — the goal counts at
  // the line itself, so the ball can never rest behind it unscored.
  if (ball.x < r) {
    if (inMouth && ball.z < 70) {
      if (ball.x < 0) return 'goal-away';
    } else {
      ball.x = r;
      ball.vx = Math.abs(ball.vx) * BALL_TUNING.bounceKeep;
      onEvent('post', ball);
    }
  }
  if (ball.x > PITCH.width - r) {
    if (inMouth && ball.z < 70) {
      if (ball.x > PITCH.width) return 'goal-home';
    } else {
      ball.x = PITCH.width - r;
      ball.vx = -Math.abs(ball.vx) * BALL_TUNING.bounceKeep;
      onEvent('post', ball);
    }
  }
  // Inside the goal mouth the side netting stops the ball from escaping
  // sideways once it has crossed the line.
  if (ball.x < -r || ball.x > PITCH.width + r) {
    if (ball.y < top + r) {
      ball.y = top + r;
      ball.vy = Math.abs(ball.vy) * BALL_TUNING.bounceKeep;
    }
    if (ball.y > bottom - r) {
      ball.y = bottom - r;
      ball.vy = -Math.abs(ball.vy) * BALL_TUNING.bounceKeep;
    }
  }
  // Touchlines top and bottom.
  if (ball.y < r) {
    ball.y = r;
    ball.vy = Math.abs(ball.vy) * BALL_TUNING.bounceKeep;
    onEvent('bounce', ball);
  }
  if (ball.y > PITCH.height - r) {
    ball.y = PITCH.height - r;
    ball.vy = -Math.abs(ball.vy) * BALL_TUNING.bounceKeep;
    onEvent('bounce', ball);
  }

  // A ball that has slowed to a crawl stops dead instead of creeping.
  if (ball.z === 0 && ballSpeed(ball) < BALL_TUNING.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  return null;
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.spin = 0;
  ball.free = true;
}
