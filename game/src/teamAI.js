// 5-a-side tactical AI: formation shape, support runs, pressing, away offense, and diving keepers.

import { PHYSICS, PITCH, TEAMS } from './constants.js';
import { kickBall } from './ballPhysics.js';

export function updateTeamAI(world, dt, events) {
  const { players, ball, rng } = world;
  const carrier = ball.ownerId ? players.find((p) => p.id === ball.ownerId) : null;

  // Identify single primary presser for each team so players keep shape instead of clumping
  const presserId = {
    home: findClosestOutfield(players, 'home', ball.x, ball.y, world.controlledId),
    away: findClosestOutfield(players, 'away', ball.x, ball.y, null),
  };

  for (const p of players) {
    if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
    if (p.tackleTimer > 0) p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);

    if (p.id === world.controlledId) continue;

    if (p.role === 'gk') {
      p.isPressing = false;
      p.sprinting = false;
      p.runArrow = null;
      updateGoalkeeper(p, world, dt, events);
      continue;
    }

    p.isPressing = false;
    p.sprinting = false;
    p.runArrow = null;

    const attackDir = TEAMS[p.team].attackDir;
    const teamHasBall = carrier ? carrier.team === p.team : ball.lastTouchTeam === p.team;
    const isCarrier = carrier && carrier.id === p.id;

    if (isCarrier && p.team === 'away') {
      updateAwayCarrier(p, world, dt, rng, events);
      continue;
    }

    let tx = p.homeX;
    let ty = p.homeY;
    let speed = PHYSICS.playerWalkSpeed * 0.88;

    if (!teamHasBall && presserId[p.team] === p.id) {
      // Press the ball carrier or chase loose ball
      tx = ball.x - attackDir * 1.4;
      ty = ball.y;
      speed = PHYSICS.playerSprintSpeed * 0.84;
      const distPress = Math.hypot((carrier ? carrier.x : ball.x) - p.x, (carrier ? carrier.y : ball.y) - p.y);
      if (distPress < 24) {
        p.isPressing = true;
        p.pressTargetX = carrier ? carrier.x : ball.x;
        p.pressTargetY = carrier ? carrier.y : ball.y;
        p.sprinting = distPress > 5;
      }

      // Away AI tackle attempt when closing in on home carrier
      if (p.team === 'away' && carrier && carrier.team === 'home' && p.tackleCooldown <= 0) {
        if (Math.hypot(carrier.x - p.x, carrier.y - p.y) < PHYSICS.tackleRange * 0.88 && rng() < dt * 2.2) {
          p.tackleTimer = 0.2;
          p.tackleCooldown = 1.4;
          ball.ownerId = p.id;
          ball.lastTouchTeam = 'away';
          ball.lastTouchPlayer = p;
          carrier.kickTimer = 0.45;
          events.tackle = true;
        }
      }
    } else if (teamHasBall) {
      // Shape shifts forward and attackers make support runs into wide channels
      const shiftX = Math.max(-20, Math.min(24, ball.x * 0.55 + attackDir * 14));
      tx = clampX(p.homeX + shiftX);
      const wideSign = p.homeY >= 0 ? 1 : -1;
      ty = clampY(p.homeY * 0.85 + (p.role === 'att' ? wideSign * 4.5 : ball.y * 0.25));
      if (p.role === 'att' && Math.abs(ball.x - p.x) < 26) {
        tx = clampX(tx + attackDir * 10);
      }
      if (p.team === 'home' && p.role === 'att' && (tx - p.x) > 6 && Math.hypot(tx - p.x, ty - p.y) > 7) {
        p.runArrow = { toX: tx, toY: ty, alpha: 0.72 };
        p.sprinting = Math.hypot(tx - p.x, ty - p.y) > 11;
      }
      speed = PHYSICS.playerWalkSpeed * 0.94;
    } else {
      // Defensive shape tracks ball while protecting central lane
      const shiftX = Math.max(-24, Math.min(20, ball.x * 0.48 - attackDir * 10));
      tx = clampX(p.homeX + shiftX);
      ty = clampY(p.homeY * 0.72 + ball.y * 0.35);
      speed = PHYSICS.playerWalkSpeed * 0.84;
    }

    moveToward(p, tx, ty, speed, dt);
    p.stamina = Math.min(1, p.stamina + PHYSICS.staminaRecover * 0.6 * dt);
  }

  separatePlayers(players);
}

function updateAwayCarrier(p, world, dt, rng, events) {
  const { ball, players } = world;
  const goalX = -PITCH.halfW;
  const distToGoal = Math.hypot(goalX - p.x, -p.y);

  // Check if a home defender is pressing closely
  const nearestDef = players
    .filter((o) => o.team === 'home' && o.role !== 'gk')
    .reduce((best, o) => {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      return d < best.d ? { p: o, d } : best;
    }, { p: null, d: Infinity });

  // Take a shot when in range of the left goal
  if (p.x < -17 && distToGoal < 38 && rng() < dt * 1.9) {
    const targetY = (rng() > 0.5 ? 1 : -1) * (PITCH.goalHalfY * 0.58);
    const angle = Math.atan2(targetY - ball.y, goalX - ball.x);
    const power = 48 + rng() * 14;
    kickBall(ball, p, Math.cos(angle) * power, Math.sin(angle) * power, 6.5 + rng() * 5.5, '#ff9c47');
    world.stats.awayShots++;
    events.shot = true;
    return;
  }

  // Pass to a forward teammate if closely pressed
  if (nearestDef.d < 7.5 && rng() < dt * 2.6) {
    const mate = players.find((m) => m.team === 'away' && m.id !== p.id && m.role !== 'gk' && m.x < p.x + 4);
    if (mate) {
      const angle = Math.atan2(mate.y - ball.y, mate.x - ball.x);
      const speed = 38;
      kickBall(ball, p, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.8, '#ffb35c');
      world.stats.awayPasses++;
      events.pass = true;
      return;
    }
  }

  // Otherwise dribble smartly toward goal while steering slightly away from presser
  let tx = goalX + 12;
  let ty = p.y * 0.5;
  if (nearestDef.p && nearestDef.d < 12) {
    ty += p.y >= nearestDef.p.y ? 7 : -7;
  }
  moveToward(p, tx, clampY(ty), PHYSICS.playerWalkSpeed * 0.92, dt);
}

function updateGoalkeeper(gk, world, dt, events) {
  const { ball, players } = world;
  const side = gk.team === 'home' ? -1 : 1;
  const homeX = side * (PITCH.halfW - 4.4);

  // Distribute ball shortly after catching
  if (ball.ownerId === gk.id) {
    gk.vx *= 0.8;
    gk.vy *= 0.8;
    gk.facing = side === -1 ? 0 : Math.PI;
    gk.kickTimer = (gk.kickTimer || 0) - dt;
    if (gk.kickTimer <= -0.4) {
      const mate = players.find((m) => m.team === gk.team && m.role !== 'gk');
      const angle = mate ? Math.atan2(mate.y - gk.y, mate.x - gk.x) : (side === -1 ? 0 : Math.PI);
      kickBall(ball, gk, Math.cos(angle) * 40, Math.sin(angle) * 40, 2.2, TEAMS[gk.team].accent);
      if (gk.team === 'home') world.stats.homePasses++;
      else world.stats.awayPasses++;
      events.pass = true;
    }
    return;
  }

  // Detect fast incoming shot and trigger dive
  const incoming = (side === -1 && ball.vx < -22 && ball.x < -12) || (side === 1 && ball.vx > 22 && ball.x > 12);
  if (incoming && gk.diveTimer <= 0 && Math.abs(ball.x - homeX) < 28) {
    const tImpact = Math.max(0.05, (homeX - ball.x) / ball.vx);
    const predY = ball.y + ball.vy * tImpact;
    if (Math.abs(predY) < PITCH.goalHalfY + 2 && Math.abs(predY - gk.y) > 1.8) {
      gk.diveTimer = 0.45;
      gk.diveDir = Math.sign(predY - gk.y);
      gk.vy = gk.diveDir * 24;
    }
  }

  if (gk.diveTimer > 0) {
    gk.y = Math.max(-PITCH.goalHalfY, Math.min(PITCH.goalHalfY, gk.y + gk.vy * dt));
    gk.vy *= Math.pow(0.92, dt * 60);
    return;
  }

  // Track ball angle along goal line
  const targetY = Math.max(-PITCH.goalHalfY + 1.4, Math.min(PITCH.goalHalfY - 1.4, ball.y * 0.42));
  const advanceX = homeX - side * Math.max(0, 1 - Math.abs(ball.x - homeX) / 45) * 2.2;
  moveToward(gk, advanceX, targetY, PHYSICS.gkSpeed, dt);
  gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
}

function findClosestOutfield(players, team, x, y, excludeId) {
  let bestId = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'gk' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      bestId = p.id;
    }
  }
  return bestId;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.7) {
    p.vx *= 0.75;
    p.vy *= 0.75;
    return;
  }
  const s = Math.min(speed, dist * 5.2);
  p.vx = (dx / dist) * s;
  p.vy = (dy / dist) * s;
  p.x = clampX(p.x + p.vx * dt);
  p.y = clampY(p.y + p.vy * dt);
  p.facing = Math.atan2(dy, dx);
  p.runPhase += dt * (s * 0.55);
}

function separatePlayers(players) {
  const minD = PHYSICS.playerRadius * 2.1;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < minD) {
        const push = (minD - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x = clampX(a.x - nx * push);
        a.y = clampY(a.y - ny * push);
        b.x = clampX(b.x + nx * push);
        b.y = clampY(b.y + ny * push);
      }
    }
  }
}

function clampX(x) { return Math.max(-PITCH.halfW + 1.4, Math.min(PITCH.halfW - 1.4, x)); }
function clampY(y) { return Math.max(-PITCH.halfH + 1.4, Math.min(PITCH.halfH - 1.4, y)); }
