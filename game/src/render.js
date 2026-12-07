// Rendering: the whole picture — stands and crowd, the striped pitch,
// the goals and nets, the players and the ball, the scoreboard, and the
// banners. One fixed camera shows the entire ground, so every screenshot
// holds the pitch, both goals, both teams, the ball, the score and the
// clock at once.

import { PITCH, TEAMS, VIEW, CROWD } from './config.js';
import { clockText, scoreText, matchResult, resultLine } from './match.js';
import { mulberry32 } from './random.js';

// World shown on screen: the pitch plus the stands around it.
const WORLD = { x0: -95, y0: -78, x1: PITCH.width + 95, y1: PITCH.height + 78 };
const SCALE = Math.min(
  VIEW.width / (WORLD.x1 - WORLD.x0),
  VIEW.height / (WORLD.y1 - WORLD.y0),
);
const OFF_X = (VIEW.width - (WORLD.x1 - WORLD.x0) * SCALE) / 2 - WORLD.x0 * SCALE;
const OFF_Y = (VIEW.height - (WORLD.y1 - WORLD.y0) * SCALE) / 2 - WORLD.y0 * SCALE;

function sx(x) {
  return x * SCALE + OFF_X;
}
function sy(y) {
  return y * SCALE + OFF_Y;
}

// The crowd is seeded once, so the same faces sit in the same seats.
const crowdRand = mulberry32(20261207);
const CROWD_COLORS = ['#e8e4d8', '#d94f3d', '#f2c14e', '#4e8fd9', '#7bc47f', '#e07fb0', '#f4f6f0', '#8a6fd9'];
const crowdDots = [];
for (let side = 0; side < 2; side++) {
  for (let row = 0; row < CROWD.rows; row++) {
    for (let i = 0; i < CROWD.perRow; i++) {
      const x = -70 + (i + 0.5) * ((PITCH.width + 140) / CROWD.perRow) + crowdRand() * 6;
      const y = side === 0
        ? -CROWD.baseY - row * 11
        : PITCH.height + CROWD.baseY + row * 11;
      crowdDots.push({
        x,
        y,
        color: CROWD_COLORS[Math.floor(crowdRand() * CROWD_COLORS.length)],
        jump: crowdRand() * Math.PI * 2,
        size: 3 + crowdRand() * 2.5,
      });
    }
  }
}

const confetti = [];
export function spawnConfetti(x, y, count) {
  const rand = mulberry32((Date.now() % 100000) + count * 7919);
  for (let i = 0; i < count; i++) {
    confetti.push({
      x,
      y,
      vx: (rand() - 0.5) * 320,
      vy: -rand() * 260 - 60,
      life: 1.6 + rand() * 0.8,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      size: 3 + rand() * 4,
      spin: (rand() - 0.5) * 9,
      angle: rand() * Math.PI,
    });
  }
}

function updateConfetti(dt) {
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.life -= dt;
    if (c.life <= 0) {
      confetti.splice(i, 1);
      continue;
    }
    c.vy += 520 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
}

function drawCrowd(ctx, time, excitement) {
  ctx.save();
  ctx.fillStyle = '#232a33';
  ctx.fillRect(sx(-95), sy(-78), (PITCH.width + 190) * SCALE, 62 * SCALE);
  ctx.fillRect(sx(-95), sy(PITCH.height + 16), (PITCH.width + 190) * SCALE, 62 * SCALE);
  for (const dot of crowdDots) {
    const bounce = excitement > 0.15 ? Math.abs(Math.sin(time * 9 + dot.jump)) * 7 * excitement : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(sx(dot.x), sy(dot.y - bounce), dot.size * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoards(ctx) {
  const ads = ['SENJA CUP', 'KAMPUNG CUP', 'SAWAH STRIKERS', 'PESISIR SHARKS', 'MAKE.FUN'];
  ctx.save();
  ctx.font = `bold ${Math.round(13 * SCALE + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    const x = 60 + i * 210;
    ctx.fillStyle = i % 2 === 0 ? '#f2c14e' : '#e8e4d8';
    ctx.fillRect(sx(x), sy(PITCH.height + 4), 190 * SCALE, 12 * SCALE);
    ctx.fillStyle = '#1c2430';
    ctx.fillText(ads[i], sx(x + 95), sy(PITCH.height + 10));
  }
  ctx.restore();
}

function drawPitch(ctx) {
  ctx.save();
  // Mowed stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da35d' : '#35944f';
    ctx.fillRect(
      sx((PITCH.width / stripes) * i),
      sy(0),
      (PITCH.width / stripes) * SCALE + 1,
      PITCH.height * SCALE,
    );
  }
  ctx.strokeStyle = 'rgba(244, 246, 240, 0.92)';
  ctx.lineWidth = PITCH.lineWidth * SCALE;
  ctx.fillStyle = 'rgba(244, 246, 240, 0.92)';
  // Boundary.
  ctx.strokeRect(sx(0), sy(0), PITCH.width * SCALE, PITCH.height * SCALE);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(sx(PITCH.width / 2), sy(0));
  ctx.lineTo(sx(PITCH.width / 2), sy(PITCH.height));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx(PITCH.width / 2), sy(PITCH.height / 2), PITCH.centerCircle * SCALE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx(PITCH.width / 2), sy(PITCH.height / 2), 4 * SCALE, 0, Math.PI * 2);
  ctx.fill();
  // Boxes on both ends.
  for (const left of [true, false]) {
    const x0 = left ? 0 : PITCH.width - PITCH.penaltyBoxW;
    const gy0 = (PITCH.height - PITCH.penaltyBoxH) / 2;
    ctx.strokeRect(sx(x0), sy(gy0), PITCH.penaltyBoxW * SCALE, PITCH.penaltyBoxH * SCALE);
    const gx0 = left ? 0 : PITCH.width - PITCH.goalBoxW;
    const by0 = (PITCH.height - PITCH.goalBoxH) / 2;
    ctx.strokeRect(sx(gx0), sy(by0), PITCH.goalBoxW * SCALE, PITCH.goalBoxH * SCALE);
    ctx.beginPath();
    ctx.arc(sx(left ? PITCH.penaltyBoxW + 62 : PITCH.width - PITCH.penaltyBoxW - 62), sy(PITCH.height / 2), 4 * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: a quarter circle inside each corner.
  const corners = [
    [0, 0, 0, Math.PI / 2],
    [PITCH.width, 0, Math.PI / 2, Math.PI],
    [0, PITCH.height, -Math.PI / 2, 0],
    [PITCH.width, PITCH.height, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(sx(cx), sy(cy), PITCH.cornerArc * SCALE, a0, a1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGoal(ctx, left) {
  const top = (PITCH.height - PITCH.goalMouth) / 2;
  const bottom = (PITCH.height + PITCH.goalMouth) / 2;
  const mouthX = left ? 0 : PITCH.width;
  const netX = left ? -PITCH.goalDepth : PITCH.width + PITCH.goalDepth;
  ctx.save();
  // Net: faint mesh behind the mouth.
  ctx.fillStyle = 'rgba(232, 228, 216, 0.16)';
  const nx0 = Math.min(mouthX, netX);
  ctx.fillRect(sx(nx0), sy(top), PITCH.goalDepth * SCALE, (bottom - top) * SCALE);
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.35)';
  ctx.lineWidth = 1;
  for (let y = top; y <= bottom; y += 14) {
    ctx.beginPath();
    ctx.moveTo(sx(nx0), sy(y));
    ctx.lineTo(sx(nx0 + PITCH.goalDepth), sy(y));
    ctx.stroke();
  }
  for (let x = 0; x <= PITCH.goalDepth; x += 14) {
    ctx.beginPath();
    ctx.moveTo(sx(nx0 + x), sy(top));
    ctx.lineTo(sx(nx0 + x), sy(bottom));
    ctx.stroke();
  }
  // Posts and crossbar, bright white so the goal reads at a glance.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = PITCH.goalPost * SCALE;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx(mouthX), sy(top));
  ctx.lineTo(sx(mouthX), sy(bottom));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx(mouthX), sy(top));
  ctx.lineTo(sx(netX), sy(top));
  ctx.moveTo(sx(mouthX), sy(bottom));
  ctx.lineTo(sx(netX), sy(bottom));
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, player, controlled, time) {
  const x = sx(player.x);
  const y = sy(player.y);
  const r = 13 * SCALE;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + r * 0.7, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle with a darker ring, shorts arc below.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = player.teamRef.shirt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = player.teamRef.shirtDark;
  ctx.stroke();
  // Shorts.
  ctx.fillStyle = player.teamRef.shorts;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.55, r * 0.62, 0, Math.PI);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.95)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y - r * 0.08);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(player.facing) * (r + 5), y + Math.sin(player.facing) * (r + 5));
  ctx.stroke();
  // Controlled player: a bright ring and a pulsing marker.
  if (controlled) {
    const pulse = 1 + Math.sin(time * 5) * 0.12;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, (r + 6) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x, y - r - 16);
    ctx.lineTo(x - 6, y - r - 24);
    ctx.lineTo(x + 6, y - r - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Shot charge: an arc filling around the player.
  if (player.charging && player.charge > 0) {
    ctx.strokeStyle = player.charge > 0.7 ? '#ff5a3c' : '#ffd94d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r + 10, -Math.PI / 2, -Math.PI / 2 + player.charge * Math.PI * 2);
    ctx.stroke();
  }
  // Stamina: a thin bar under the controlled player.
  if (controlled) {
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - w / 2, y + r + 8, w, 5);
    ctx.fillStyle = player.stamina > 25 ? '#7be495' : '#ff8a5c';
    ctx.fillRect(x - w / 2, y + r + 8, (w * player.stamina) / 100, 5);
  }
  ctx.restore();
}

function drawBall(ctx, ball) {
  const liftScale = 1 + (ball.z / 220);
  const x = sx(ball.x);
  const y = sy(ball.y - ball.z * 0.55);
  const r = 8 * SCALE * liftScale;
  ctx.save();
  // Shadow stays on the grass and shrinks as the ball climbs.
  const shadowR = 8 * SCALE * Math.max(0.45, 1 - ball.z / 260);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(sx(ball.x), sy(ball.y) + 4, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white with dark patches, so it reads at speed.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#1c2430';
  ctx.stroke();
  ctx.fillStyle = '#1c2430';
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.2, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + r * 0.45, y + r * 0.35, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawConfetti(ctx) {
  ctx.save();
  for (const c of confetti) {
    ctx.save();
    ctx.translate(sx(c.x), sy(c.y));
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.restore();
}

function drawScoreboard(ctx, match) {
  const w = 340;
  const h = 44;
  const x = (VIEW.width - w) / 2;
  const y = 10;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 22, 30, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('SAW', x + 52, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(scoreText(match), x + w / 2, y + h / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PES', x + w - 52, y + h / 2);
  // Clock sits under the score, in its own chip.
  const cw = 92;
  ctx.fillStyle = 'rgba(16, 22, 30, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x + (w - cw) / 2, y + h + 6, cw, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(clockText(match), x + w / 2, y + h + 19);
  ctx.restore();
}

function banner(ctx, lines, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = VIEW.width / 2;
  // High on the screen, so the ball at the centre spot stays visible.
  const cy = VIEW.height / 2 - 130;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  ctx.fillRect(0, cy - 74, VIEW.width, 148);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(lines[0], cx, cy - 16);
  ctx.fillStyle = '#f4f6f0';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(lines[1], cx, cy + 38);
  ctx.restore();
}

function drawMenu(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('SENJA STRIKERS', VIEW.width / 2, 150);
  ctx.fillStyle = '#f4f6f0';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Kampung Cup — Sawah Strikers vs Pesisir Sharks', VIEW.width / 2, 196);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2dc';
  const lines = [
    'WASD / arrows — move    SPACE (hold) — charge shot, release to shoot',
    'X — pass to a teammate    Click the pitch — pass there    SHIFT — sprint',
    'First to lead at 90:00 takes the Kampung Cup. 5-a-side, one match.',
    '',
    'Press ENTER or click to kick off',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 268 + i * 32));
  ctx.restore();
}

function drawFullTime(ctx, match) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 24, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Sawah Strikers ${match.scoreHome} — ${match.scoreAway} Pesisir Sharks`, VIEW.width / 2, 200);
  ctx.fillStyle = '#f4f6f0';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(resultLine(match), VIEW.width / 2, 248);
  ctx.fillStyle = '#c8d2dc';
  ctx.font = '19px system-ui, sans-serif';
  if (match.goalLog.length === 0) {
    ctx.fillText('No goals — a goalless derby under the lights.', VIEW.width / 2, 300);
  } else {
    match.goalLog.forEach((goal, i) => {
      const who = goal.side === 'home' ? 'SAW' : 'PES';
      const scorer = goal.scorer ? ` (#${goal.scorer})` : '';
      ctx.fillText(`${goal.minute}'  ${who} goal${scorer}`, VIEW.width / 2, 300 + i * 28);
    });
  }
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 300 + match.goalLog.length * 28 + 44);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f6f0';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 44);
  ctx.restore();
}

function drawHint(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 22, 30, 0.72)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const text = 'WASD move · SPACE shoot · X pass · SHIFT sprint · P pause · M mute';
  const w = ctx.measureText(text).width + 20;
  ctx.beginPath();
  ctx.roundRect(10, VIEW.height - 30, w, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#c8d2dc';
  ctx.fillText(text, 20, VIEW.height - 19);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    render(match, controlled, time, dt) {
      updateConfetti(dt);
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#1d2733';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(ctx, time, match.excitement);
      drawPitch(ctx);
      drawGoal(ctx, true);
      drawGoal(ctx, false);
      drawBoards(ctx);
      const players = [...match.homePlayers, ...match.awayPlayers];
      // Sort by y so nearer players draw over farther ones.
      players.sort((a, b) => a.y - b.y);
      for (const p of players) drawPlayer(ctx, p, p === controlled, time);
      drawBall(ctx, match.ball);
      drawConfetti(ctx);
      drawScoreboard(ctx, match);
      drawHint(ctx);
      if (match.phase === 'menu') drawMenu(ctx);
      if (match.phase === 'kickoff') {
        banner(ctx, ['KICK-OFF', match.kickoffSide === 'home' ? 'Sawah Strikers to start' : 'Pesisir Sharks to start'], '#f4f6f0');
      }
      if (match.phase === 'goal') {
        const scorer = match.lastGoal === 'home' ? 'Sawah Strikers' : 'Pesisir Sharks';
        const num = match.lastScorer ? ` — #${match.lastScorer.number} scores!` : ' scores!';
        banner(ctx, ['GOAL!', `${scorer}${num}`], '#ffd94d');
      }
      if (match.phase === 'fulltime') drawFullTime(ctx, match);
      if (match.paused && match.phase !== 'menu') drawPause(ctx);
    },
  };
}

// Convert a canvas pixel back to pitch coordinates, for click-to-pass.
export function canvasToPitch(px, py) {
  return { x: (px - OFF_X) / SCALE, y: (py - OFF_Y) / SCALE };
}
