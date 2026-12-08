// Seeded PRNG and deterministic ?shot=cover|goal|attack|fulltime&seed=N scenes from live game state.

import { MATCH } from './constants.js';
import { triggerGoalCelebration, updateGoalCelebration } from './goalCelebration.js';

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
  p.diveTimer = extra.diveTimer ?? 0;
  p.diveDir = extra.diveDir ?? 0;
  p.celebrate = extra.celebrate ?? 0;
}

function buildTrail(x0, y0, z0, x1, y1, z1, steps = 13, arcZ = 0) {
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

  if (shotName === 'cover') {
    clock.phase = 'playing';
    clock.half = 2;
    clock.score = { home: 1, away: 1 };
    clock.realElapsed = matchTimeToReal(63, 12);
    world.controlledId = 'home_9';
    world.aimAngle = -0.22;
    world.shotCharge = 0.84;

    placePlayer(players, 'home_1', -47.5, 1, 0, { vx: 1 });
    placePlayer(players, 'home_4', -16, -14, 0.15, { vx: 12, vy: 2, runPhase: 1.2 });
    placePlayer(players, 'home_6', -5, 16, -0.1, { vx: 14, vy: -3, runPhase: 2.5 });
    placePlayer(players, 'home_7', 16, -15, 0.35, { vx: 17, vy: 5, runPhase: 4.1 });
    placePlayer(players, 'home_9', 23.5, 7.5, -0.24, { vx: 15, vy: -4, runPhase: 5.2, stamina: 0.76 });

    placePlayer(players, 'away_1', 48.2, 2.2, Math.PI, { diveTimer: 0.38, diveDir: -1 });
    placePlayer(players, 'away_3', 31, -9, 2.6, { vx: -10, vy: 6, runPhase: 2.1 });
    placePlayer(players, 'away_5', 18, 13.5, -0.6, { vx: 13, vy: -8, runPhase: 0.9 });
    placePlayer(players, 'away_8', -1, -5, 0.1, { vx: 12, vy: 2, runPhase: 3.4 });
    placePlayer(players, 'away_11', -21, 11, 0.05, { vx: 9, vy: -2, runPhase: 4.8 });

    ball.ownerId = null;
    ball.x = 36.2;
    ball.y = 1.4;
    ball.z = 4.4;
    ball.vx = 54;
    ball.vy = -12;
    ball.vz = 3.5;
    ball.trailColor = '#ffcf48';
    ball.trail = buildTrail(25.2, 6.6, 0.3, 36.2, 1.4, 4.4, 14, 0.9);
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

    placePlayer(players, 'home_1', -46, 0, 0, { celebrate: 1, runPhase: 1.3 });
    placePlayer(players, 'home_4', -11, -13, 0.2, { celebrate: 1, runPhase: 2.2 });
    placePlayer(players, 'home_6', 4, 15, -0.15, { celebrate: 1, runPhase: 3.1 });
    placePlayer(players, 'home_7', 24, -12, 0.5, { celebrate: 1, runPhase: 0.7 });
    placePlayer(players, 'home_9', 30, 8, -0.25, { celebrate: 1, runPhase: 1.8, stamina: 0.68 });

    placePlayer(players, 'away_1', 46.8, 5.2, Math.PI, { diveTimer: 0.3, diveDir: -1 });
    placePlayer(players, 'away_3', 35, -8, 0.1, { vx: 0 });
    placePlayer(players, 'away_5', 22, 17, -0.3, { vx: 0 });
    placePlayer(players, 'away_8', -4, -3, 0.1, { vx: 0 });
    placePlayer(players, 'away_11', -20, 12, 0, { vx: 0 });

    ball.ownerId = null;
    ball.inGoalSide = 1;
    ball.x = 57.6;
    ball.y = -3.4;
    ball.z = 2.6;
    ball.netBulgeRight = 1.0;
    ball.trailColor = '#ffd54f';
    ball.trail = buildTrail(41.5, 2.2, 3.6, 57.6, -3.4, 2.6, 13, 0.7);

    const scorer = players.find((p) => p.id === 'home_9');
    triggerGoalCelebration(celebration, 'home', scorer, cam, 1, rng);
    updateGoalCelebration(celebration, 0.32);
    return;
  }

  if (shotName === 'attack') {
    clock.phase = 'playing';
    clock.half = 2;
    clock.score = { home: 2, away: 1 };
    clock.realElapsed = matchTimeToReal(78, 40);
    world.controlledId = 'home_6';
    world.passTargetId = 'home_7';
    world.aimAngle = -0.68;
    world.shotCharge = 0;

    placePlayer(players, 'home_1', -48, 2, 0);
    placePlayer(players, 'home_4', -24, -15, 0.2, { vx: 11, vy: 2, runPhase: 2.8 });
    placePlayer(players, 'home_6', -11, 14.5, -0.68, { vx: 14, vy: -6, runPhase: 4.4, stamina: 0.68 });
    placePlayer(players, 'home_7', 17.5, -10.5, 0.12, { vx: 21, vy: -3, runPhase: 1.5, stamina: 0.74 });
    placePlayer(players, 'home_9', 27, 13, -0.35, { vx: 18, vy: -5, runPhase: 3.7 });

    placePlayer(players, 'away_1', 48.5, -2.2, Math.PI);
    placePlayer(players, 'away_3', 28, -4.5, 2.7, { vx: -12, vy: -4, runPhase: 2.3 });
    placePlayer(players, 'away_5', 14, 15, 2.9, { vx: -13, vy: -2, runPhase: 5.0 });
    placePlayer(players, 'away_8', -4.5, -3.5, 2.1, { vx: -14, vy: 8, runPhase: 1.1 });
    placePlayer(players, 'away_11', -20, 6, 0.3, { vx: 10, vy: 3, runPhase: 3.9 });

    ball.ownerId = null;
    ball.x = 6.2;
    ball.y = -0.5;
    ball.z = 0.25;
    ball.vx = 40;
    ball.vy = -24;
    ball.trailColor = '#5ef2ff';
    ball.trail = buildTrail(-9.0, 12.6, 0.1, 6.2, -0.5, 0.25, 14, 0.2);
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

    // Position all players outside the upper-middle FT card so every player & both goals stay clear
    placePlayer(players, 'home_1', -47, 2, 0, { celebrate: 1, runPhase: 1.0 });
    placePlayer(players, 'home_4', -32, -8, 0.1, { celebrate: 1, runPhase: 2.0 });
    placePlayer(players, 'home_6', -22, 18, -0.1, { celebrate: 1, runPhase: 3.0 });
    placePlayer(players, 'home_7', -10, 12, 0.1, { celebrate: 1, runPhase: 4.0 });
    placePlayer(players, 'home_9', 6, 17, -0.2, { celebrate: 1, runPhase: 1.6, stamina: 0.72 });

    placePlayer(players, 'away_1', 47, 2, Math.PI);
    placePlayer(players, 'away_3', 33, -7, Math.PI);
    placePlayer(players, 'away_5', 28, 16, Math.PI);
    placePlayer(players, 'away_8', 18, 9, Math.PI);
    placePlayer(players, 'away_11', -34, 15, 0);

    ball.ownerId = null;
    ball.x = 0;
    ball.y = 4.5;
    ball.z = 0;
    ball.trail.length = 0;
  }
}
