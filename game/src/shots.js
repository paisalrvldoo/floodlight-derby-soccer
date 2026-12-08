// Seeded PRNG and deterministic ?shot=cover|goal|attack|fulltime&seed=N scenes from live game state.

import { MATCH } from './constants.js';
import { triggerGoalCelebration, triggerVictoryConfetti, updateGoalCelebration } from './goalCelebration.js';

export function createRng(seed = 1) {
  let s = (Number(seed) || 1) >>> 0;
  if (s === 0) s = 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') ?? '1') || 1;
  return { shot, seed };
}

function matchTimeToReal(mins, secs) {
  return ((mins * 60 + secs) / (90 * 60)) * MATCH.realDurationSec;
}

function placePlayer(players, id, x, y, facing, extra = {}) {
  const p = players.find((pl) => pl.id === id);
  if (!p) return;
  p.x = x;
  p.y = y;
  p.facing = facing;
  p.vx = extra.vx ?? 0;
  p.vy = extra.vy ?? 0;
  p.runPhase = extra.runPhase ?? p.number;
  p.stamina = extra.stamina ?? 0.82;
  p.kickTimer = extra.kickTimer ?? 0;
  p.diveTimer = extra.diveTimer ?? 0;
  p.diveDir = extra.diveDir ?? 0;
  p.celebrate = extra.celebrate ?? 0;
  p.dejected = extra.dejected ?? 0;
  p.pressing = extra.pressing ?? false;
  p.sprinting = extra.sprinting ?? false;
}

function buildTrail(x0, y0, z0, x1, y1, z1, steps = 14, arcZ = 0) {
  const trail = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const z = z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * arcZ;
    trail.push({ x, y, z });
  }
  return trail;
}

export function applyShotScene(world, cam, shotName, rng) {
  const { players, ball, clock, stats, celebration } = world;
  world.shotMode = true;
  world.time = 4.2;
  world.passTargetId = null;
  world.passLane = null;
  world.aimWorld = null;
  world.powerShotArc = null;
  world.powerShotTimer = 0;
  world.dustPuffs.length = 0;
  world.showOverheadStamina = false;

  if (shotName === 'cover') {
    clock.phase = 'playing';
    clock.half = 2;
    clock.score = { home: 1, away: 1 };
    clock.realElapsed = matchTimeToReal(63, 12);
    world.controlledId = 'home_9';
    world.aimAngle = -0.46;
    world.shotCharge = 0.92;

    // Spread all 10 players across the entire pitch, with 4 larger players in the lower half
    placePlayer(players, 'home_1', -47.5, 1, 0, { vx: 1 });
    placePlayer(players, 'home_4', -20, -17, 0.12, { vx: 12, vy: 2, runPhase: 1.2 });
    placePlayer(players, 'home_6', -8, 25, -0.1, { vx: 15, vy: -3, runPhase: 2.5 });
    placePlayer(players, 'home_7', 11, -19, 0.28, { vx: 18, vy: 5, runPhase: 4.1 });
    placePlayer(players, 'home_9', 21.5, 13.5, -0.46, { vx: 14, vy: -5, kickTimer: 0.22, stamina: 0.74 });

    placePlayer(players, 'away_1', 48.2, 2.0, Math.PI, { diveTimer: 0.4, diveDir: -1 });
    placePlayer(players, 'away_3', 34.5, -17.0, 2.2, { vx: -11, vy: 8, runPhase: 2.1 });
    placePlayer(players, 'away_5', 10.5, 23.5, -0.68, { vx: 15, vy: -10, runPhase: 0.9 });
    placePlayer(players, 'away_8', -4, -6, 0.1, { vx: 13, vy: 3, runPhase: 3.4 });
    placePlayer(players, 'away_11', -29, 20.5, 0.05, { vx: 10, vy: -2, runPhase: 4.8 });

    // Rising power shot high in the air with clear shadow far below and dotted arc to top corner
    ball.ownerId = null;
    ball.x = 37.5;
    ball.y = 3.2;
    ball.z = 7.4;
    ball.vx = 56;
    ball.vy = -18;
    ball.vz = 4.2;
    ball.trailColor = '#ffcf48';
    ball.trail = buildTrail(23.2, 12.2, 0.6, 37.5, 3.2, 7.4, 15, 1.4);

    const arcPoints = [
      ...buildTrail(23.2, 12.2, 0.6, 37.5, 3.2, 7.4, 10, 1.4),
      ...buildTrail(37.5, 3.2, 7.4, 53.6, -5.4, 4.3, 10, 0.9).slice(1),
    ];
    world.powerShotArc = {
      points: arcPoints,
      labelWorld: { x: 22.0, y: -1.8, z: 6.2 },
    };
    return;
  }

  if (shotName === 'goal') {
    clock.phase = 'goal';
    clock.half = 2;
    clock.score = { home: 2, away: 1 };
    clock.realElapsed = matchTimeToReal(64, 5);
    world.controlledId = 'home_9';
    world.aimAngle = 0;
    world.shotCharge = 0;

    // Scorer knee-slides with arms wide; teammates sprint toward him celebrating; opponents heads down
    placePlayer(players, 'home_1', -46.5, 1, 0, { celebrate: 1, runPhase: 1.3 });
    placePlayer(players, 'home_4', -20, -13, 0.2, { celebrate: 1, runPhase: 2.2 });
    placePlayer(players, 'home_6', 11.5, 22.5, -0.45, { celebrate: 1, vx: 20, vy: -9, runPhase: 1.55 });
    placePlayer(players, 'home_7', 20, -3.5, 0.95, { celebrate: 1, vx: 14, vy: 18, runPhase: 1.45 });
    placePlayer(players, 'home_9', 29.5, 14.5, -0.22, { celebrate: 2, runPhase: 1.8, stamina: 0.68 });

    placePlayer(players, 'away_1', 46.8, 5.2, Math.PI, { diveTimer: 0.32, diveDir: -1 });
    placePlayer(players, 'away_3', 35, -14, 0.1, { dejected: 1 });
    placePlayer(players, 'away_5', 38.5, 24.5, -2.6, { dejected: 1 });
    placePlayer(players, 'away_8', -6, -6, 0.1, { dejected: 1 });
    placePlayer(players, 'away_11', -25, 22.5, 0, { dejected: 1 });

    ball.ownerId = null;
    ball.inGoalSide = 1;
    ball.x = 58.2;
    ball.y = -2.2;
    ball.z = 2.8;
    ball.netBulgeRight = 1.0;
    ball.trailColor = '#ffd54f';
    ball.trail = buildTrail(41.0, 2.8, 4.2, 58.2, -2.2, 2.8, 13, 0.8);

    const scorer = players.find((p) => p.id === 'home_9');
    triggerGoalCelebration(celebration, 'home', scorer, cam, 1, rng);
    updateGoalCelebration(celebration, 0.32);
    celebration.flashIntensity = 1.0;
    return;
  }

  if (shotName === 'attack') {
    clock.phase = 'playing';
    clock.half = 2;
    clock.score = { home: 2, away: 1 };
    clock.realElapsed = matchTimeToReal(78, 40);
    world.controlledId = 'home_6';
    world.passTargetId = 'home_7';
    world.aimAngle = -0.74;
    world.shotCharge = 0;
    world.showOverheadStamina = true;

    // Controlled passer sprinting in lower half with dust puffs & overhead stamina; two opponents pressing with red chevrons
    placePlayer(players, 'home_1', -47.5, 1, 0);
    placePlayer(players, 'home_4', -28, -16, 0.2, { vx: 11, vy: 2, runPhase: 2.8 });
    placePlayer(players, 'home_6', -14.0, 22.0, -0.72, {
      vx: 22, vy: -12, runPhase: 4.4, stamina: 0.64, sprinting: true,
    });
    placePlayer(players, 'home_7', 16.5, -12.0, 0.08, { vx: 21, vy: -2, runPhase: 1.5, stamina: 0.74 });
    placePlayer(players, 'home_9', 29.5, 20.5, -0.35, { vx: 18, vy: -5, runPhase: 3.7 });

    placePlayer(players, 'away_1', 48.2, -2.2, Math.PI);
    placePlayer(players, 'away_3', 32.5, -8, 2.7, { vx: -12, vy: -4, runPhase: 2.3 });
    placePlayer(players, 'away_5', 11.5, 24, 2.9, { vx: -13, vy: -2, runPhase: 5.0 });
    placePlayer(players, 'away_8', -3.0, 4.5, 2.1, { vx: -15, vy: 12, runPhase: 1.1, pressing: true });
    placePlayer(players, 'away_11', -27.0, 17.5, 0.25, { vx: 15, vy: 5, runPhase: 3.9, pressing: true });

    // Dashed pass lane from passer to receiver's forward run + mouse aim reticle
    world.passLane = {
      from: { x: -14.0, y: 22.0 },
      to: { x: 22.8, y: -11.5 },
    };
    world.aimWorld = { x: 25.0, y: -11.8 };

    // Sprint dust puffs trailing behind controlled player's boots
    world.dustPuffs.push(
      { x: -16.8, y: 23.6, vx: 0, vy: 0, r: 7.5, life: 0.32, maxLife: 0.36 },
      { x: -19.4, y: 24.9, vx: 0, vy: 0, r: 9.5, life: 0.24, maxLife: 0.36 },
      { x: -21.8, y: 26.0, vx: 0, vy: 0, r: 11.0, life: 0.16, maxLife: 0.36 },
    );

    // Ground pass travelling cleanly along the dashed lane with cyan trail
    ball.ownerId = null;
    ball.x = 5.0;
    ball.y = 4.8;
    ball.z = 0.2;
    ball.vx = 42;
    ball.vy = -34;
    ball.trailColor = '#5ef2ff';
    ball.trail = buildTrail(-11.2, 19.8, 0.1, 5.0, 4.8, 0.2, 14, 0.18);
    return;
  }

  if (shotName === 'fulltime') {
    clock.phase = 'fulltime';
    clock.half = 2;
    clock.score = { home: 2, away: 1 };
    clock.realElapsed = MATCH.realDurationSec;
    stats.homeShots = 9;
    stats.awayShots = 5;
    stats.homePasses = 26;
    stats.awayPasses = 18;
    stats.homePossSec = 57;
    stats.awayPossSec = 43;
    world.controlledId = 'home_9';
    world.shotCharge = 0;

    // Winners (Harbor Kites) arms up celebrating; losers (Ember Foxes) heads down; all clear of upper-middle stats panel
    placePlayer(players, 'home_1', -47, 2, 0, { celebrate: 1, runPhase: 1.0 });
    placePlayer(players, 'home_4', -35, -2.5, 0.1, { celebrate: 1, runPhase: 2.0 });
    placePlayer(players, 'home_6', -16, 24.5, -0.1, { celebrate: 1, runPhase: 3.0 });
    placePlayer(players, 'home_7', -9.5, 13.0, 0.1, { celebrate: 1, runPhase: 4.0 });
    placePlayer(players, 'home_9', 10.5, 23.5, -0.2, { celebrate: 1, runPhase: 1.6, stamina: 0.72 });

    placePlayer(players, 'away_1', 47, 2, Math.PI, { dejected: 1 });
    placePlayer(players, 'away_3', 35, -3.5, Math.PI, { dejected: 1 });
    placePlayer(players, 'away_5', 29.5, 21.5, Math.PI, { dejected: 1 });
    placePlayer(players, 'away_8', 18.5, 9.5, Math.PI, { dejected: 1 });
    placePlayer(players, 'away_11', -32, 20.5, 0, { dejected: 1 });

    ball.ownerId = null;
    ball.x = 0;
    ball.y = 6.5;
    ball.z = 0;
    ball.trail.length = 0;

    triggerVictoryConfetti(celebration, 'home', cam, rng);
  }
}
