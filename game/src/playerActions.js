// Human player control: movement, sprint/stamina, passing, rising shots, player switch, and tackles.

import { PHYSICS, PITCH } from './constants.js';
import { screenToWorld } from './scene3d.js';
import { kickBall } from './ballPhysics.js';

export function findNearestHomePlayer(players, x, y, excludeId = null) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== 'home' || p.role === 'gk' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best || players.find((p) => p.team === 'home' && p.role !== 'gk');
}

export function findPassTarget(players, passer, aimAngle) {
  const dirX = Math.cos(aimAngle);
  const dirY = Math.sin(aimAngle);
  let best = null;
  let bestScore = -Infinity;

  for (const p of players) {
    if (p.team !== passer.team || p.id === passer.id) continue;
    const dx = p.x - passer.x;
    const dy = p.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4 || dist > 78) continue;
    const dot = (dx * dirX + dy * dirY) / dist;
    if (dot < 0.22) continue;
    const score = dot * 3.0 - dist * 0.018 + (p.role === 'att' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function updateHumanControl(world, input, cam, dt, events) {
  const { players, ball } = world;

  // Auto-select home ball carrier when they pick up the ball
  if (ball.ownerId) {
    const carrier = players.find((p) => p.id === ball.ownerId);
    if (carrier && carrier.team === 'home' && carrier.role !== 'gk') {
      world.controlledId = carrier.id;
    }
  }

  // Manual switch with E to teammate nearest the ball
  if (input.state.switchPressed) {
    const next = findNearestHomePlayer(players, ball.x, ball.y, world.controlledId);
    if (next) world.controlledId = next.id;
  }

  let active = players.find((p) => p.id === world.controlledId);
  if (!active) {
    active = findNearestHomePlayer(players, ball.x, ball.y);
    world.controlledId = active.id;
  }

  const move = input.getMoveVector();
  const moving = Math.hypot(move.x, move.y) > 0.05;
  const sprinting = moving && input.isSprinting() && active.stamina > 0.06;
  active.sprinting = sprinting;
  active.isPressing = false;
  active.runArrow = null;

  if (sprinting) {
    active.stamina = Math.max(0, active.stamina - PHYSICS.staminaDrain * dt);
  } else {
    const rate = moving ? PHYSICS.staminaRecover * 0.55 : PHYSICS.staminaRecover * 1.15;
    active.stamina = Math.min(1, active.stamina + rate * dt);
  }

  // Compute aim angle from mouse on pitch (or facing direction if mouse not moved yet)
  if (input.state.mouseMoved) {
    const mWorld = screenToWorld(cam, input.state.mouseX, input.state.mouseY);
    world.aimAngle = Math.atan2(mWorld.y - active.y, mWorld.x - active.x);
  } else if (moving) {
    world.aimAngle = Math.atan2(move.y, move.x);
  }

  // Movement velocity with slight dribble control penalty when carrying
  const hasBall = ball.ownerId === active.id;
  const baseSpeed = sprinting ? PHYSICS.playerSprintSpeed : PHYSICS.playerWalkSpeed;
  const speed = hasBall ? baseSpeed * 0.92 : baseSpeed;
  const lungeBoost = active.tackleTimer > 0 ? 1.38 : 1;

  active.vx = move.x * speed * lungeBoost;
  active.vy = move.y * speed * lungeBoost;
  active.x = Math.max(-PITCH.halfW + 1.5, Math.min(PITCH.halfW - 1.5, active.x + active.vx * dt));
  active.y = Math.max(-PITCH.halfH + 1.5, Math.min(PITCH.halfH - 1.5, active.y + active.vy * dt));

  if (moving) {
    active.facing = Math.atan2(move.y, move.x);
    active.runPhase += dt * (sprinting ? 14.5 : 10.5);
  } else if (hasBall) {
    active.facing = world.aimAngle;
  }

  // Highlight pass target when home has ball
  world.passTargetId = hasBall ? (findPassTarget(players, active, world.aimAngle)?.id ?? null) : null;

  // Ground Pass (Left click or Space)
  if (input.state.passPressed && hasBall) {
    const target = findPassTarget(players, active, world.aimAngle);
    let angle = world.aimAngle;
    let power = PHYSICS.passSpeedMin + 8;
    if (target) {
      const leadX = target.x + target.vx * 0.22;
      const leadY = target.y + target.vy * 0.22;
      angle = Math.atan2(leadY - ball.y, leadX - ball.x);
      const dist = Math.hypot(leadX - ball.x, leadY - ball.y);
      power = Math.max(PHYSICS.passSpeedMin, Math.min(PHYSICS.passSpeedMax, 22 + dist * 0.65));
      world.controlledId = target.role === 'gk' ? world.controlledId : target.id;
    }
    kickBall(ball, active, Math.cos(angle) * power, Math.sin(angle) * power, 0.8, '#7ce0ff');
    world.passLane = target
      ? { fromX: active.x, fromY: active.y, toX: target.x + target.vx * 0.22, toY: target.y + target.vy * 0.22, timer: 0.9 }
      : null;
    world.shotCharge = 0;
    world.stats.homePasses++;
    events.pass = true;
  }

  // Shot charge & release (Hold Right click or K)
  if (hasBall && input.state.shootHeld) {
    world.shotCharge = Math.min(1, world.shotCharge + dt * 1.35);
  } else if (hasBall && input.state.shootReleased && world.shotCharge > 0.04) {
    const pwr = Math.max(0.18, world.shotCharge);
    const speedShot = PHYSICS.shotSpeedMin + (PHYSICS.shotSpeedMax - PHYSICS.shotSpeedMin) * pwr;
    const liftZ = 2.8 + PHYSICS.shotLiftMax * Math.pow(pwr, 1.15);
    const aim = world.aimAngle;
    kickBall(ball, active, Math.cos(aim) * speedShot, Math.sin(aim) * speedShot, liftZ, '#ffcf48');
    world.shotCharge = 0;
    world.stats.homeShots++;
    events.shot = true;
  } else if (!hasBall || !input.state.shootHeld) {
    world.shotCharge = Math.max(0, world.shotCharge - dt * 3);
  }

  // Press / Tackle (Q)
  if (input.state.tacklePressed && !hasBall && active.tackleCooldown <= 0) {
    active.tackleTimer = 0.22;
    active.tackleCooldown = PHYSICS.tackleCooldown;
    const opp = ball.ownerId ? players.find((p) => p.id === ball.ownerId && p.team !== active.team) : null;
    if (opp && Math.hypot(opp.x - active.x, opp.y - active.y) < PHYSICS.tackleRange) {
      ball.ownerId = active.id;
      ball.lastTouchTeam = 'home';
      ball.lastTouchPlayer = active;
      opp.kickTimer = 0.55;
      events.tackle = true;
    }
  }
}
