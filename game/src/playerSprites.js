// Roster creation and chunky, readable 5-a-side player rendering with kit patterns and animations.

import { TEAMS } from './constants.js';
import { worldToScreen } from './camera.js';

const HOME_ROSTER = [
  { number: 1, name: 'VANCE', role: 'gk', hx: -48.5, hy: 0, skin: '#e6b898', hair: '#2c221e' },
  { number: 4, name: 'REED', role: 'def', hx: -26, hy: -13, skin: '#c98e68', hair: '#1d1917' },
  { number: 6, name: 'SATO', role: 'def', hx: -24, hy: 13, skin: '#ecc2a1', hair: '#18181f' },
  { number: 7, name: 'MIRA', role: 'att', hx: -8, hy: -12, skin: '#a96c49', hair: '#1c1512' },
  { number: 9, name: 'KOVIC', role: 'att', hx: -6, hy: 10, skin: '#f0c4a2', hair: '#5a3a22' },
];

const AWAY_ROSTER = [
  { number: 1, name: 'ORLOV', role: 'gk', hx: 48.5, hy: 0, skin: '#edc2a4', hair: '#3e2c20' },
  { number: 3, name: 'DIAZ', role: 'def', hx: 26, hy: -13, skin: '#c88c66', hair: '#181414' },
  { number: 5, name: 'BALEK', role: 'def', hx: 24, hy: 13, skin: '#eabca0', hair: '#4a3520' },
  { number: 8, name: 'TARIQ', role: 'att', hx: 11, hy: -11, skin: '#9b6343', hair: '#141212' },
  { number: 11, name: 'ROUX', role: 'att', hx: 10, hy: 11, skin: '#e8bc9d', hair: '#724725' },
];

export function createTeamPlayers() {
  const players = [];
  const addTeam = (teamId, roster) => {
    for (const r of roster) {
      players.push({
        id: `${teamId}_${r.number}`,
        team: teamId,
        number: r.number,
        name: r.name,
        role: r.role,
        homeX: r.hx,
        homeY: r.hy,
        x: r.hx,
        y: r.hy,
        vx: 0,
        vy: 0,
        facing: teamId === 'home' ? 0 : Math.PI,
        stamina: 1,
        runPhase: r.number * 1.1,
        kickTimer: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        diveTimer: 0,
        diveDir: 0,
        celebrate: 0,
        dejected: 0,
        pressing: false,
        sprinting: false,
        skin: r.skin,
        hair: r.hair,
      });
    }
  };
  addTeam('home', HOME_ROSTER);
  addTeam('away', AWAY_ROSTER);
  return players;
}

export function resetPlayersForKickoff(players, kickoffTeam = 'home') {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.stamina = 1;
    p.kickTimer = 0;
    p.tackleTimer = 0;
    p.tackleCooldown = 0;
    p.diveTimer = 0;
    p.celebrate = 0;
    p.dejected = 0;
    p.pressing = false;
    p.sprinting = false;
  }
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'att' && p.homeY > 0);
  if (striker) {
    striker.x = kickoffTeam === 'home' ? -3.2 : 3.2;
    striker.y = 0;
  }
}

export function drawPlayer(ctx, cam, p, opts = {}) {
  const pos = worldToScreen(cam, p.x, p.y, 0);
  const s = Math.pow(pos.scale, 1.56) * (cam.height / 800) * 1.42;
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const speed = Math.hypot(p.vx, p.vy);
  const stride = speed > 1.2 ? Math.sin(p.runPhase) : 0;
  const isSliding = p.celebrate === 2;
  const isKicking = p.kickTimer > 0 && !isSliding && p.diveTimer <= 0;
  const isDejected = p.dejected > 0 && p.celebrate <= 0;
  const bob = p.celebrate === 1
    ? Math.abs(Math.sin(p.runPhase * 2.2)) * 9.5 * s
    : isSliding
      ? -7 * s
      : isDejected
        ? -2.5 * s
        : Math.abs(stride) * 3.2 * s;
  const faceDir = Math.cos(p.facing) >= 0 ? 1 : -1;

  ctx.save();
  ctx.translate(pos.x, pos.y);

  // Soft elliptical shadow offset away from the far stadium floodlights + grounded contact shadow
  const shDx = (p.x / 54) * 5.2 * s + 3.0 * s;
  const shDy = 5.4 * s;
  drawSoftEllipticalShadow(ctx, shDx, shDy, (isSliding ? 25 : 19.5) * s, 8.2 * s, 0.42);
  drawSoftEllipticalShadow(ctx, 0, 1.8 * s, (isSliding ? 18 : 13.5) * s, 5.2 * s, 0.48);

  // Turf spray behind knee-sliding scorer
  if (isSliding) {
    ctx.strokeStyle = 'rgba(185, 245, 195, 0.75)';
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-faceDir * 8 * s, (1 + i * 2.5) * s);
      ctx.lineTo(-faceDir * (24 + Math.abs(i) * 4) * s, (-2 + i * 3.2) * s);
      ctx.stroke();
    }
  }

  // Pressing defender ground accent arc
  if (opts.pressing || p.pressing) {
    ctx.strokeStyle = 'rgba(255, 68, 68, 0.85)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 18.5 * s, 7.6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Controlled player selection ring + aim arrow + shot power bar
  if (opts.isControlled) {
    drawControlRing(ctx, s, opts.aimAngle ?? p.facing, opts.shotCharge ?? 0, opts.tackleActive);
  } else if (opts.isPassTarget) {
    ctx.strokeStyle = 'rgba(124, 224, 255, 0.9)';
    ctx.lineWidth = 2.6 * s;
    ctx.setLineDash([5 * s, 4 * s]);
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 18.5 * s, 8.0 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Diving, sliding, or mid-kick body tilt
  if (p.diveTimer > 0) {
    const tilt = (p.diveDir || 1) * 0.95;
    ctx.translate(0, -14 * s);
    ctx.rotate(tilt);
    ctx.translate(0, 14 * s);
  } else if (isSliding) {
    ctx.translate(0, -14 * s);
    ctx.rotate(-faceDir * 0.24);
    ctx.translate(0, 14 * s);
  } else if (isKicking) {
    ctx.translate(0, -18 * s);
    ctx.rotate(-faceDir * 0.14);
    ctx.translate(0, 18 * s);
  }

  const jersey = isGk ? team.gkPrimary : team.primary;
  const stripe = isGk ? team.gkSecondary : team.secondary;
  const shorts = isGk ? '#121822' : team.shorts;
  const socks = isGk ? team.gkPrimary : team.socks;

  // Legs & boots (pose-specific: slide, mid-kick follow-through, or running stride)
  const legSwing = stride * 8.8 * s;
  if (isSliding) {
    drawLeg(ctx, -5 * s, -15 * s - bob, -faceDir * 17 * s, -2 * s, s, p.skin, socks);
    drawLeg(ctx, 5 * s, -15 * s - bob, -faceDir * 11 * s, 1 * s, s, p.skin, socks);
  } else if (isKicking) {
    // Plant foot grounded, striking leg swung high through the shot
    drawLeg(ctx, -faceDir * 5.5 * s, -17 * s - bob, -faceDir * 8 * s, 0, s, p.skin, socks);
    drawLeg(ctx, faceDir * 4.5 * s, -17 * s - bob, faceDir * 18.5 * s, -10.5 * s, s, p.skin, socks);
  } else {
    drawLeg(ctx, -5.5 * s, -17 * s - bob, -5.5 * s - legSwing, 0, s, p.skin, socks);
    drawLeg(ctx, 5.5 * s, -17 * s - bob, 5.5 * s + legSwing, 0, s, p.skin, socks);
  }

  // Shorts with subtle depth shading
  ctx.fillStyle = shorts;
  ctx.strokeStyle = '#070f19';
  ctx.lineWidth = 1.7 * s;
  ctx.beginPath();
  ctx.roundRect(-11.8 * s, -28 * s - bob, 23.6 * s, 13 * s, 4 * s);
  ctx.fill();
  const shortShade = ctx.createLinearGradient(0, -28 * s - bob, 0, -15 * s - bob);
  shortShade.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  shortShade.addColorStop(1, 'rgba(0, 8, 20, 0.24)');
  ctx.fillStyle = shortShade;
  ctx.fill();
  ctx.stroke();

  // Jersey torso with kit pattern, cylindrical shading, and floodlight rim highlight
  const torsoY = (-50 + (isDejected ? 3 : 0)) * s - bob;
  ctx.fillStyle = jersey;
  ctx.beginPath();
  ctx.roundRect(-14 * s, torsoY, 28 * s, 25.5 * s, 7.2 * s);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-14 * s, torsoY, 28 * s, 25.5 * s, 7.2 * s);
  ctx.clip();
  ctx.fillStyle = stripe;
  if (p.team === 'home') {
    ctx.fillRect(-14.5 * s, torsoY, 29 * s, 6.2 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-14.5 * s, torsoY + 6.2 * s, 8 * s, 20 * s);
  } else {
    ctx.beginPath();
    ctx.moveTo(-14.5 * s, torsoY + 18.5 * s);
    ctx.lineTo(14.5 * s, torsoY + 2 * s);
    ctx.lineTo(14.5 * s, torsoY + 10 * s);
    ctx.lineTo(-14.5 * s, torsoY + 26.5 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Cylindrical 3D torso lighting (top floodlight sheen -> bottom shadow)
  const torsoLit = ctx.createLinearGradient(0, torsoY, 0, torsoY + 25.5 * s);
  torsoLit.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  torsoLit.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  torsoLit.addColorStop(1, 'rgba(4, 10, 22, 0.28)');
  ctx.fillStyle = torsoLit;
  ctx.fillRect(-15 * s, torsoY, 30 * s, 26 * s);
  ctx.restore();

  // Crisp dark silhouette outline + subtle bright top-shoulder floodlight rim light
  ctx.strokeStyle = '#07101c';
  ctx.lineWidth = 2.0 * s;
  ctx.beginPath();
  ctx.roundRect(-14 * s, torsoY, 28 * s, 25.5 * s, 7.2 * s);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(225, 246, 255, 0.72)';
  ctx.lineWidth = 1.45 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.2 * s, torsoY + 1.2 * s);
  ctx.quadraticCurveTo(0, torsoY - 0.8 * s, 11.2 * s, torsoY + 1.2 * s);
  ctx.stroke();

  // Arms (arms-wide slide, raised celebration V, mid-kick balance, dejected hands-on-hips, or running swing)
  if (isSliding) {
    drawArm(ctx, -13.8 * s, torsoY + 6 * s, -27 * s, torsoY - 3 * s, s, jersey, p.skin, isGk);
    drawArm(ctx, 13.8 * s, torsoY + 6 * s, 27 * s, torsoY - 3 * s, s, jersey, p.skin, isGk);
  } else if (p.celebrate > 0) {
    drawArm(ctx, -13.8 * s, torsoY + 5 * s, -22 * s, torsoY - 16 * s, s, jersey, p.skin, isGk);
    drawArm(ctx, 13.8 * s, torsoY + 5 * s, 22 * s, torsoY - 16 * s, s, jersey, p.skin, isGk);
  } else if (isKicking) {
    drawArm(ctx, -faceDir * 13.8 * s, torsoY + 5 * s, -faceDir * 24 * s, torsoY - 5 * s, s, jersey, p.skin, isGk);
    drawArm(ctx, faceDir * 13.8 * s, torsoY + 5 * s, faceDir * 21 * s, torsoY + 14 * s, s, jersey, p.skin, isGk);
  } else if (isDejected) {
    drawArm(ctx, -13.8 * s, torsoY + 7 * s, -15.5 * s, torsoY + 24 * s, s, jersey, p.skin, isGk);
    drawArm(ctx, 13.8 * s, torsoY + 7 * s, 15.5 * s, torsoY + 24 * s, s, jersey, p.skin, isGk);
  } else {
    drawArm(ctx, -14.2 * s, torsoY + 5 * s, -20.2 * s, torsoY + 16 * s + stride * 5.2 * s, s, jersey, p.skin, isGk);
    drawArm(ctx, 14.2 * s, torsoY + 5 * s, 20.2 * s, torsoY + 16 * s - stride * 5.2 * s, s, jersey, p.skin, isGk);
  }

  // Bigger, ultra-readable shirt number
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(4, 9, 18, 0.92)';
  ctx.lineWidth = 3.5 * s;
  ctx.lineJoin = 'round';
  ctx.font = `900 ${Math.round(15.6 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(p.number), 0, torsoY + 14.8 * s);
  ctx.fillText(String(p.number), 0, torsoY + 14.8 * s);

  // Head, hair & top floodlight rim highlight
  const headY = (-60.5 + (isDejected ? 7.5 : 0)) * s - bob;
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = '#09101b';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.arc(0, headY, 9.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hair;
  ctx.beginPath();
  if (isDejected) {
    ctx.arc(0, headY - 0.5 * s, 9.3 * s, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(0, headY + 2.2 * s, -9.0 * s, headY - 0.5 * s);
  } else {
    ctx.arc(0, headY - 2 * s, 9.2 * s, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, headY - 4.5 * s, -8.8 * s, headY - 2 * s);
  }
  ctx.fill();

  // Subtle floodlight rim arc along crown of head
  ctx.strokeStyle = 'rgba(230, 246, 255, 0.52)';
  ctx.lineWidth = 1.3 * s;
  ctx.beginPath();
  ctx.arc(0, headY, 8.9 * s, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  // Directional eyes (looking down at grass when dejected)
  const lookX = Math.cos(p.facing) * 4.2 * s;
  const eyeY = isDejected ? headY + 4.4 * s : headY + 1 * s;
  ctx.fillStyle = '#14171f';
  ctx.beginPath();
  ctx.arc(lookX - 1.5 * s, eyeY, 1.3 * s, 0, Math.PI * 2);
  ctx.arc(lookX + 2.2 * s, eyeY, 1.3 * s, 0, Math.PI * 2);
  ctx.fill();

  // Small overhead stamina bar while controlled player is sprinting
  if (opts.showStaminaBar) {
    drawOverheadStamina(ctx, headY - 17 * s, s, p.stamina);
  }

  // Red pressure chevrons above pressing opponents
  if (opts.pressing || p.pressing) {
    drawPressureChevrons(ctx, headY - 16 * s, s);
  }

  ctx.restore();
}

function drawSoftEllipticalShadow(ctx, cx, cy, rx, ry, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(0.1, rx));
  const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  g.addColorStop(0, `rgba(1, 12, 6, ${alpha})`);
  g.addColorStop(0.62, `rgba(2, 14, 8, ${(alpha * 0.55).toFixed(3)})`);
  g.addColorStop(1, 'rgba(2, 14, 8, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLeg(ctx, x0, y0, x1, y1, s, skin, socks) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(7, 15, 25, 0.72)';
  ctx.lineWidth = 7.2 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1 - 1.5 * s);
  ctx.stroke();

  ctx.strokeStyle = skin;
  ctx.lineWidth = 5.2 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
  ctx.stroke();

  ctx.strokeStyle = socks;
  ctx.lineWidth = 5.0 * s;
  ctx.beginPath();
  ctx.moveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
  ctx.lineTo(x1, y1 - 2 * s);
  ctx.stroke();

  ctx.fillStyle = '#12151c';
  ctx.beginPath();
  ctx.ellipse(x1 + 1.5 * s, y1, 5.4 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawArm(ctx, x0, y0, x1, y1, s, sleeve, skin, isGk) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(7, 15, 25, 0.72)';
  ctx.lineWidth = 7.4 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  ctx.strokeStyle = sleeve;
  ctx.lineWidth = 5.4 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo((x0 + x1) * 0.52, (y0 + y1) * 0.52);
  ctx.stroke();

  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.4 * s;
  ctx.beginPath();
  ctx.moveTo((x0 + x1) * 0.52, (y0 + y1) * 0.52);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  if (isGk) {
    ctx.fillStyle = '#f8fcff';
    ctx.strokeStyle = '#09111d';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.arc(x1, y1, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawControlRing(ctx, s, aimAngle, shotCharge, tackleActive) {
  const ringColor = tackleActive ? '#ffea61' : '#5ef2ff';
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 20 * s, 8.6 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Aim direction arrow on pitch plane
  const ax = Math.cos(aimAngle) * 29 * s;
  const ay = Math.sin(aimAngle) * 12.5 * s + 2 * s;
  ctx.fillStyle = shotCharge > 0.02 ? '#ffcf33' : '#7cf6ff';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - Math.cos(aimAngle - 0.55) * 9 * s, ay - Math.sin(aimAngle - 0.55) * 4.5 * s);
  ctx.lineTo(ax - Math.cos(aimAngle + 0.55) * 9 * s, ay - Math.sin(aimAngle + 0.55) * 4.5 * s);
  ctx.closePath();
  ctx.fill();

  // Shot power charge meter below feet when charging or firing a power shot
  if (shotCharge > 0.02) {
    const bw = 42 * s;
    const bh = 7.2 * s;
    const bx = -bw * 0.5;
    const by = 13.5 * s;
    ctx.fillStyle = 'rgba(6, 14, 24, 0.9)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 3.5 * s);
    ctx.fill();
    ctx.stroke();

    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#3be882');
    grad.addColorStop(0.55, '#ffd54f');
    grad.addColorStop(1, '#ff4d1c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * Math.min(1, shotCharge), bh, 2.5 * s);
    ctx.fill();
  }
}

function drawOverheadStamina(ctx, y, s, stamina) {
  const bw = 36 * s;
  const bh = 5.5 * s;
  const bx = -bw * 0.5;
  ctx.fillStyle = 'rgba(6, 14, 26, 0.88)';
  ctx.strokeStyle = 'rgba(180, 235, 255, 0.72)';
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.roundRect(bx - 1.5, y - 1.5, bw + 3, bh + 3, 3 * s);
  ctx.fill();
  ctx.stroke();

  const frac = Math.max(0, Math.min(1, stamina));
  ctx.fillStyle = frac > 0.4 ? '#2ef296' : frac > 0.2 ? '#ffd54f' : '#ff5733';
  ctx.beginPath();
  ctx.roundRect(bx, y, bw * frac, bh, 2 * s);
  ctx.fill();
}

function drawPressureChevrons(ctx, y, s) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const cy = y - i * 6.5 * s;
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.78)';
    ctx.lineWidth = 4.2 * s;
    ctx.beginPath();
    ctx.moveTo(-6.5 * s, cy - 3.8 * s);
    ctx.lineTo(0, cy + 1.8 * s);
    ctx.lineTo(6.5 * s, cy - 3.8 * s);
    ctx.stroke();

    ctx.strokeStyle = i === 0 ? '#ff3d3d' : '#ff7b4a';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(-6.5 * s, cy - 3.8 * s);
    ctx.lineTo(0, cy + 1.8 * s);
    ctx.lineTo(6.5 * s, cy - 3.8 * s);
    ctx.stroke();
  }
  ctx.restore();
}
