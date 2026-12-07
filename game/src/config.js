// Senja Strikers — tuning constants, pitch geometry and the two teams.
// One place for every number the rest of the game shares, so a balance
// change never means hunting through the physics or the AI.

export const PITCH = {
  width: 1050,
  height: 680,
  lineWidth: 3,
  goalDepth: 30,
  goalMouth: 150,
  goalPost: 7,
  centerCircle: 90,
  penaltyBoxW: 130,
  penaltyBoxH: 320,
  goalBoxW: 55,
  goalBoxH: 190,
  cornerArc: 14,
};

export const MATCH = {
  // Real seconds for a whole match; the clock maps this onto 90:00.
  durationSeconds: 150,
  matchMinutes: 90,
  kickoffPause: 1.1,
  goalCelebration: 2.6,
  maxGoalsForMercy: 99,
};

export const BALL_TUNING = {
  radius: 8,
  // Rolling friction: velocity decays by this fraction per second.
  friction: 0.55,
  // Extra drag while the ball is in the air.
  airDrag: 0.18,
  // How much speed survives a bounce off a post or the frame.
  bounceKeep: 0.62,
  // Gravity pulling a lifted ball back to the grass, in units/s^2.
  gravity: 900,
  // A rolling ball is never allowed to crawl forever.
  stopSpeed: 6,
  // Strong shots lift the ball; the shadow shrinks while it flies.
  maxLift: 95,
};

export const PLAYER_TUNING = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 325,
  // Acceleration toward the wanted velocity, per second.
  accel: 1500,
  // How close the ball must be for a player to own it.
  trapRadius: 26,
  // A tackle steals the ball when the defender gets this close.
  tackleRadius: 20,
  // Stamina: 100 drains while sprinting, refills while walking.
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 20,
  // Sprint below this stamina is refused until it recovers past the floor.
  sprintFloor: 18,
  // A pass travels at this speed plus a share of the receiver's distance.
  passSpeed: 430,
  passLead: 0.55,
  // Shooting: hold to charge; release fires.
  chargeTime: 0.9,
  shotBase: 390,
  shotExtra: 560,
  // Shots charged past this lift the ball off the grass.
  liftThreshold: 0.45,
  // A shot may bend a little sideways for feel, never for cheating.
  curlMax: 60,
};

export const AI_TUNING = {
  // Reaction delay before an AI decision changes, in seconds.
  thinkEvery: 0.12,
  // Defenders start pressing when the carrier is this far inside their half.
  pressRadius: 260,
  // Keepers stay this far off their line at most.
  keeperLine: 46,
  keeperRush: 130,
  // How far a support player drifts toward open space.
  supportDrift: 70,
  // Shooting range for AI attackers, and the chance they take it.
  aiShootRange: 230,
  aiShootChance: 0.42,
  // Goalkeepers dive with this reach bonus.
  keeperReach: 26,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Sawah Strikers',
    short: 'SAW',
    shirt: '#2fae5f',
    shirtDark: '#1e7a40',
    shorts: '#f4f6f0',
    socks: '#2fae5f',
    attackRight: true,
    formation: [
      { role: 'GK', x: 0.045, y: 0.5, number: 1 },
      { role: 'DF', x: 0.24, y: 0.26, number: 2 },
      { role: 'DF', x: 0.24, y: 0.74, number: 3 },
      { role: 'MF', x: 0.48, y: 0.5, number: 7 },
      { role: 'FW', x: 0.68, y: 0.5, number: 9 },
    ],
  },
  away: {
    key: 'away',
    name: 'Pesisir Sharks',
    short: 'PES',
    shirt: '#2f6fd0',
    shirtDark: '#1d4c96',
    shorts: '#101820',
    socks: '#2f6fd0',
    attackRight: false,
    formation: [
      { role: 'GK', x: 0.045, y: 0.5, number: 1 },
      { role: 'DF', x: 0.24, y: 0.26, number: 4 },
      { role: 'DF', x: 0.24, y: 0.74, number: 5 },
      { role: 'MF', x: 0.48, y: 0.5, number: 8 },
      { role: 'FW', x: 0.68, y: 0.5, number: 10 },
    ],
  },
};

export const VIEW = {
  width: 960,
  height: 600,
  // Camera follows the ball but never shows past the stands.
  margin: 60,
};

export const CROWD = {
  rows: 5,
  perRow: 64,
  baseY: 34,
};
