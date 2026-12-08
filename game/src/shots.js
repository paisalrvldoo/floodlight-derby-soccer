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
  p.kickTimer = extra.kickTimer ?? 0;
  p.celebrate = extra.celebrate ?? 0;
  p.sprinting = Boolean(extra.sprinting);
  p.isPressing = Boolean(extra.isPressing);
  p.pressTargetX = extra.pressTargetX ?? 0;
  p.pressTargetY = extra.pressTargetY ?? 0;
  p.runArrow = extra.runArrow ?? null;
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
  world.powerShotChip = false;
  world.passTargetId = null;
  world.passLane = null;
  world.time = 4.2;

  if (shotName === 'cover') {
    clock.phase = 'playing';
    clock.half = 2;
    clock.score = { home: 1, away: 1 };
    clock.realElapsed = matchTimeToReal(63, 12);
    world.controlledId = 'home_9';
    world.aimAngle = -0.36;
    world.shotCharge = 0.92;
    world.powerShotChip = true;

    placePlayer(players, 'home_1', -47.2, 1.5, 0.06, { vx: 1 });
    placePlayer(players, 'home_4', -18, -14, 0.25, { vx: 12, vy: 2, runPhase: 1.2 });
    placePlayer(players, 'home_6', -8, 22, 0.15, { vx: 15, vy: -2, runPhase: 2.5 });
    placePlayer(players, 'home_7', 13, -15, 0.42, { vx: 17, vy: 5, runPhase: 4.1 });
    placePlayer(players, 'home_9', 18.5, 11.8, -0.44, { vx: 16, vy: -5, runPhase: 5.2, kickTimer: 0.24, stamina: 0.78 });

    placePlayer(players, 'away_1', 47.4, 1.8, Math.PI, { diveTimer: 0.44, diveDir: -1 });
    placePlayer(players, 'away_3', 29.5, -12.5, 2.35, { vx: -10, vy: 6, runPhase: 2.1 });
    placePlayer(players, 'away_5', 11.5, 21.8, -0.45, { vx: 13, vy: -8, runPhase: 0.9 });
    placePlayer(players, 'away_8', 0, -4, 0.2, { vx: 12, vy: 2, runPhase: 3.4 });
    placePlayer(players, 'away_11', -24, 19, 0.25, { vx: 9, vy: -2, runPhase: 4.8 });

    ball.ownerId = null;
    ball.x = 37.8;
    ball.y = -1.6;
    ball.z = 7.2;
    ball.vx = 58;
    ball.vy = -14;
    ball.vz = 4.2;
    ball.trailColor = '#ffd84d';
    ball.trail = buildTrail(20.6, 10.4, 0.7, 37.8, -1.6, 7.2, 20, 2.4);
    return;
  }

  if (shotName === 'goal') {
    clock.phase = 'goal';
    clock.half = 2;
    clock.score = { home: 2, away: 1 };
    clock.realElapsed = matchTimeToReal(64, 5);
    world.controlledId = 'home_9';
    world.aimAngle = 2.35;
    world.shotCharge = 0;

    placePlayer(players, 'home_1', -47, 1, 0.05, { celebrate: 1, runPhase: 1.3 });
    placePlayer(players, 'home_4', -18, -11, 0.35, { vx: 15, vy: 6, celebrate: 1, runPhase: 2.2 });
    placePlayer(players, 'home_6', 0, 21.5, -0.1, { vx: 20, vy: -3, celebrate: 1, runPhase: 3.1 });
    placePlayer(players, 'home_7', 13, -7, 0.72, { vx: 18, vy: 12, celebrate: 1, runPhase: 0.7 });
    placePlayer(players, 'home_9', 21, 18.5, 2.05, { vx: -12, vy: 8, celebrate: 1, runPhase: 1.8, stamina: 0.68 });

    placePlayer(players, 'away_1', 47.5, 4.8, Math.PI, { diveTimer: 0.3, diveDir: -1 });
    placePlayer(players, 'away_3', 35, -13, 0.15, { vx: 0 });
    placePlayer(players, 'away_5', 36, 21.5, -1.65, { vx: 0 });
    placePlayer(players, 'away_8', -4, 1, 0.1, { vx: 0 });
    placePlayer(players, 'away_11', -26, 19, 0.1, { vx: 0 });

    ball.ownerId = null;
    ball.inGoalSide = 1;
    ball.x = 58.6;
    ball.y = -1.6;
    ball.z = 3.2;
    ball.netBulgeRight = 1.0;
    ball.trailColor = '#ffd54f';
    ball.trail = buildTrail(41.0, 2.8, 3.8, 58.6, -1.6, 3.2, 14, 0.75);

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
    world.passLane = { fromX: -15, fromY: 20, toX: 16, toY: -11, timer: 1.0 };
    world.aimAngle = -0.78;
    world.shotCharge = 0;

    placePlayer(players, 'home_1', -48, 2, 0.05);
    placePlayer(players, 'home_4', -30, -14, 0.25, { vx: 12, vy: 2, runPhase: 2.8 });
    placePlayer(players, 'home_6', -15, 20, -0.78, {
      vx: 16, vy: -9, runPhase: 4.4, kickTimer: 0.14, stamina: 0.66, sprinting: true,
    });
    placePlayer(players, 'home_7', 16, -11, -0.26, {
      vx: 25, vy: -6, runPhase: 1.5, stamina: 0.74, sprinting: true,
      runArrow: { toX: 37, toY: -17.5, alpha: 0.92 },
    });
    placePlayer(players, 'home_9', 27, 20, -0.35, { vx: 18, vy: -5, runPhase: 3.7 });

    placePlayer(players, 'away_1', 48.5, -2.0, Math.PI);
    placePlayer(players, 'away_3', 31, 4.5, 2.95, { vx: -12, vy: -4, runPhase: 2.3 });
    placePlayer(players, 'away_5', 14, 22, 2.85, { vx: -14, vy: -2, runPhase: 5.0 });
    placePlayer(players, 'away_8', -7, 1.5, 1.98, {
      vx: -11, vy: 16, runPhase: 1.1, stamina: 0.62,
      isPressing: true, pressTargetX: -15, pressTargetY: 20,
    });
    placePlayer(players, 'away_11', -25, 10, 0.78, {
      vx: 15, vy: 15, runPhase: 3.9, stamina: 0.56,
      isPressing: true, pressTargetX: -15, pressTargetY: 20,
    });

    ball.ownerId = null;
    ball.x = 3.8;
    ball.y = 1.2;
    ball.z = 0.4;
    ball.vx = 40;
    ball.vy = -38;
    ball.trailColor = '#5ef2ff';
    ball.trail = buildTrail(-12.6, 17.6, 0.18, 3.8, 1.2, 0.4, 15, 0.28);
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

    // Spread players clearly across pitch including near half while FT card sits cleanly over stands
    placePlayer(players, 'home_1', -47, 2, 0.08, { celebrate: 1, runPhase: 1.0 });
    placePlayer(players, 'home_4', -28, -12, 0.2, { celebrate: 1, runPhase: 2.0 });
    placePlayer(players, 'home_6', -20, 22, -0.25, { celebrate: 1, runPhase: 3.0 });
    placePlayer(players, 'home_7', -8, -8, 0.35, { celebrate: 1, runPhase: 4.0 });
    placePlayer(players, 'home_9', 10, 21, 2.55, { celebrate: 1, runPhase: 1.6, stamina: 0.72 });

    placePlayer(players, 'away_1', 47.5, 2, Math.PI);
    placePlayer(players, 'away_3', 30, -10, Math.PI - 0.15);
    placePlayer(players, 'away_5', 28, 20, Math.PI + 0.2);
    placePlayer(players, 'away_8', 18, 4, Math.PI);
    placePlayer(players, 'away_11', -34, 16, 0.15);

    ball.ownerId = null;
    ball.x = 0;
    ball.y = 0;
    ball.z = 0;
    ball.trail.length = 0;
  }
}
