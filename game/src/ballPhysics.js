// 3D soccer ball physics, goal-line/post detection, and dribble control.

import { PHYSICS, PITCH, TEAMS } from './constants.js';

export function createBall() {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rot: 0,
    ownerId: null,
    lastTouchTeam: 'home',
    lastTouchPlayer: null,
    pickupLock: 0,
    trail: [],
    trailColor: '#7ce0ff',
    netBulgeLeft: 0,
    netBulgeRight: 0,
    inGoalSide: 0,
  };
}

export function resetBall(ball, x = 0, y = 0) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = null;
  ball.pickupLock = 0;
  ball.trail.length = 0;
  ball.inGoalSide = 0;
}

export function kickBall(ball, player, vx, vy, vz, trailColor) {
  ball.ownerId = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.pickupLock = 0.14;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.trailColor = trailColor || TEAMS[player.team].accent;
  player.kickTimer = 0.24;
}

export function updateBallPhysics(ball, players, dt, events) {
  ball.netBulgeLeft = Math.max(0, ball.netBulgeLeft - dt * 0.9);
  ball.netBulgeRight = Math.max(0, ball.netBulgeRight - dt * 0.9);
  if (ball.pickupLock > 0) ball.pickupLock = Math.max(0, ball.pickupLock - dt);

  const owner = ball.ownerId ? players.find((p) => p.id === ball.ownerId) : null;
  if (owner) {
    const reach = 2.15;
    ball.x = owner.x + Math.cos(owner.facing) * reach;
    ball.y = owner.y + Math.sin(owner.facing) * reach;
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.vz = 0;
    ball.rot += Math.hypot(owner.vx, owner.vy) * dt * 0.35;
    if (ball.trail.length > 0) ball.trail.shift();
    clampBallToPitch(ball);
    return;
  }

  // Integrate free-flight 3D motion
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  const speed2D = Math.hypot(ball.vx, ball.vy);
  ball.rot += speed2D * dt * 0.26;

  if (ball.z > 0.01 || ball.vz > 0) {
    ball.vz -= PHYSICS.gravity * dt;
    const drag = Math.pow(PHYSICS.airDrag, dt * 60);
    ball.vx *= drag;
    ball.vy *= drag;
  }

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -4.5) {
      ball.vz = -ball.vz * PHYSICS.bounceRestitution;
      events.bounce = true;
    } else {
      ball.vz = 0;
      const fric = Math.pow(PHYSICS.groundFriction, dt * 60);
      ball.vx *= fric;
      ball.vy *= fric;
    }
  }

  // Record motion trail for passes & shots
  if (speed2D > 18 || ball.z > 0.8) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 16) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  // Inside goal already (during goal celebration)
  if (ball.inGoalSide !== 0) {
    const s = ball.inGoalSide;
    const maxX = PITCH.halfW + PITCH.goalDepth - 0.9;
    if (s > 0) ball.x = Math.min(maxX, Math.max(PITCH.halfW + 0.7, ball.x));
    else ball.x = Math.max(-maxX, Math.min(-PITCH.halfW - 0.7, ball.x));
    ball.y = Math.max(-PITCH.goalHalfY + 0.9, Math.min(PITCH.goalHalfY - 0.9, ball.y));
    ball.vx *= Math.pow(0.86, dt * 60);
    ball.vy *= Math.pow(0.86, dt * 60);
    return;
  }

  // Goal-line and goalpost checks
  const inMouthY = Math.abs(ball.y) < PITCH.goalHalfY - 0.45;
  const nearPostY = Math.abs(Math.abs(ball.y) - PITCH.goalHalfY) < 1.15;

  for (const s of [-1, 1]) {
    const pastLine = s > 0 ? ball.x > PITCH.halfW : ball.x < -PITCH.halfW;
    if (!pastLine) continue;

    if (inMouthY && ball.z < PITCH.goalHeight - 0.25) {
      if (Math.abs(ball.x) > PITCH.halfW + 0.65) {
        ball.inGoalSide = s;
        if (s > 0) ball.netBulgeRight = 1.0;
        else ball.netBulgeLeft = 1.0;
        ball.vx *= 0.28;
        ball.vy *= 0.35;
        events.goal = s > 0 ? 'home' : 'away';
        return;
      }
    } else if ((nearPostY && ball.z < PITCH.goalHeight + 0.6) || (inMouthY && Math.abs(ball.z - PITCH.goalHeight) < 0.8)) {
      ball.x = s * (PITCH.halfW - 0.6);
      ball.vx = -ball.vx * 0.72;
      ball.vy += (ball.y > 0 ? 1 : -1) * 6;
      events.postHit = true;
    } else {
      // Bounce crisply off endline boards to keep 5-a-side flow electric
      ball.x = s * (PITCH.halfW - 0.2);
      ball.vx = -ball.vx * 0.68;
    }
  }

  // Sideline touchline rebound
  if (Math.abs(ball.y) > PITCH.halfH - 0.2) {
    ball.y = Math.sign(ball.y) * (PITCH.halfH - 0.2);
    ball.vy = -ball.vy * 0.72;
  }

  // Player pickup & goalkeeper saves
  if (ball.pickupLock <= 0 && ball.z < 3.1) {
    for (const p of players) {
      if (p.kickTimer > 0) continue;
      const reach = p.role === 'gk' ? (p.diveTimer > 0 ? 4.0 : 3.0) : 2.35;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < reach) {
        if (p.role === 'gk' && speed2D > 36 && ball.z > 0.6) {
          // Diving parry!
          const dir = p.team === 'home' ? 1 : -1;
          ball.vx = dir * 24 + (p.y > 0 ? 4 : -4);
          ball.vy = (ball.y - p.y) * 5;
          ball.vz = 6.5;
          ball.pickupLock = 0.22;
          ball.lastTouchTeam = p.team;
          ball.lastTouchPlayer = p;
          events.save = true;
          break;
        }
        if (ball.z < 2.2) {
          ball.ownerId = p.id;
          ball.lastTouchTeam = p.team;
          ball.lastTouchPlayer = p;
          events.pickup = p;
          break;
        }
      }
    }
  }
}

function clampBallToPitch(ball) {
  ball.x = Math.max(-PITCH.halfW + 0.5, Math.min(PITCH.halfW - 0.5, ball.x));
  ball.y = Math.max(-PITCH.halfH + 0.5, Math.min(PITCH.halfH - 0.5, ball.y));
}
