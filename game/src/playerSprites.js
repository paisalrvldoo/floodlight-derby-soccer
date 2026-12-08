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
  }
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'att' && p.homeY > 0);
  if (striker) {
    striker.x = kickoffTeam === 'home' ? -3.2 : 3.2;
    striker.y = 0;
  }
}

export function drawPlayer(ctx, cam, p, opts = {}) {
  const pos = worldToScreen(cam, p.x, p.y, 0);
  const s = pos.scale * (cam.height / 800) * 1.16;
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const speed = Math.hypot(p.vx, p.vy);
  const stride = speed > 1.2 ? Math.sin(p.runPhase) : 0;
  const bob = p.celebrate > 0
    ? Math.abs(Math.sin(p.runPhase * 2.2)) * 10 * s
    : Math.abs(stride) * 3.2 * s;

  ctx.save();
  ctx.translate(pos.x, pos.y);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(2, 12, 8, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 16 * s, 6.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled player selection ring + aim arrow + shot power arc
  if (opts.isControlled) {
    drawControlRing(ctx, s, opts.aimAngle ?? p.facing, opts.shotCharge ?? 0, opts.tackleActive);
  } else if (opts.isPassTarget) {
    ctx.strokeStyle = 'rgba(124, 224, 255, 0.85)';
    ctx.lineWidth = 2.4 * s;
    ctx.setLineDash([5 * s, 4 * s]);
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 18 * s, 7.8 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Diving rotation for goalkeepers
  if (p.diveTimer > 0) {
    const tilt = (p.diveDir || 1) * 0.95;
    ctx.translate(0, -14 * s);
    ctx.rotate(tilt);
    ctx.translate(0, 14 * s);
  }

  const jersey = isGk ? team.gkPrimary : team.primary;
  const stripe = isGk ? team.gkSecondary : team.secondary;
  const shorts = isGk ? '#121822' : team.shorts;
  const socks = isGk ? team.gkPrimary : team.socks;

  // Legs & boots
  const legSwing = stride * 8.5 * s;
  drawLeg(ctx, -5.5 * s, -17 * s - bob, -5.5 * s - legSwing, 0, s, p.skin, socks);
  drawLeg(ctx, 5.5 * s, -17 * s - bob, 5.5 * s + legSwing, 0, s, p.skin, socks);

  // Shorts
  ctx.fillStyle = shorts;
  ctx.strokeStyle = '#09111b';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.roundRect(-11.5 * s, -28 * s - bob, 23 * s, 13 * s, 4 * s);
  ctx.fill();
  ctx.stroke();

  // Jersey torso
  const torsoY = -50 * s - bob;
  ctx.fillStyle = jersey;
  ctx.beginPath();
  ctx.roundRect(-13.5 * s, torsoY, 27 * s, 25 * s, 7 * s);
  ctx.fill();

  // Distinctive kit pattern (white shoulder stripe for Kites, charcoal sash for Foxes)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-13.5 * s, torsoY, 27 * s, 25 * s, 7 * s);
  ctx.clip();
  ctx.fillStyle = stripe;
  if (p.team === 'home') {
    ctx.fillRect(-14 * s, torsoY, 28 * s, 6.5 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-14 * s, torsoY + 6.5 * s, 8 * s, 20 * s);
  } else {
    ctx.beginPath();
    ctx.moveTo(-14 * s, torsoY + 18 * s);
    ctx.lineTo(14 * s, torsoY + 2 * s);
    ctx.lineTo(14 * s, torsoY + 10 * s);
    ctx.lineTo(-14 * s, torsoY + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = '#0a121d';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.roundRect(-13.5 * s, torsoY, 27 * s, 25 * s, 7 * s);
  ctx.stroke();

  // Arms (raised in celebration or swinging while running)
  const armRaise = p.celebrate > 0 ? -18 * s : stride * 5 * s;
  drawArm(ctx, -14 * s, torsoY + 5 * s, -20 * s, torsoY + 16 * s + armRaise, s, jersey, p.skin, isGk);
  drawArm(ctx, 14 * s, torsoY + 5 * s, 20 * s, torsoY + 16 * s - (p.celebrate > 0 ? 18 * s : stride * 5 * s), s, jersey, p.skin, isGk);

  // Bold readable shirt number
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(5, 10, 18, 0.85)';
  ctx.lineWidth = 3 * s;
  ctx.font = `900 ${Math.round(13.5 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(p.number), 0, torsoY + 14.5 * s);
  ctx.fillText(String(p.number), 0, torsoY + 14.5 * s);

  // Head & hair
  const headY = -60 * s - bob;
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = '#0b111c';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(0, headY, 9.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(0, headY - 2 * s, 9.2 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(0, headY - 4.5 * s, -8.8 * s, headY - 2 * s);
  ctx.fill();

  // Small directional eye dot showing facing
  const lookX = Math.cos(p.facing) * 4.2 * s;
  ctx.fillStyle = '#14171f';
  ctx.beginPath();
  ctx.arc(lookX - 1.5 * s, headY + 1 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.arc(lookX + 2.2 * s, headY + 1 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLeg(ctx, x0, y0, x1, y1, s, skin, socks) {
  ctx.strokeStyle = skin;
  ctx.lineWidth = 5.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
  ctx.stroke();

  ctx.strokeStyle = socks;
  ctx.lineWidth = 5.2 * s;
  ctx.beginPath();
  ctx.moveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
  ctx.lineTo(x1, y1 - 2 * s);
  ctx.stroke();

  ctx.fillStyle = '#12151c';
  ctx.beginPath();
  ctx.ellipse(x1 + 1.5 * s, y1, 5.2 * s, 2.7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawArm(ctx, x0, y0, x1, y1, s, sleeve, skin, isGk) {
  ctx.strokeStyle = sleeve;
  ctx.lineWidth = 5.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo((x0 + x1) * 0.52, (y0 + y1) * 0.52);
  ctx.stroke();

  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.6 * s;
  ctx.beginPath();
  ctx.moveTo((x0 + x1) * 0.52, (y0 + y1) * 0.52);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  if (isGk) {
    ctx.fillStyle = '#f8fcff';
    ctx.beginPath();
    ctx.arc(x1, y1, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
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

  // Radial shot power charge bar below feet when charging
  if (shotCharge > 0.02) {
    const bw = 34 * s;
    const bh = 5.5 * s;
    const bx = -bw * 0.5;
    const by = 12.5 * s;
    ctx.fillStyle = 'rgba(6, 14, 24, 0.8)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    const col = shotCharge > 0.78 ? '#ff5722' : shotCharge > 0.45 ? '#ffc82e' : '#3be882';
    ctx.fillStyle = col;
    ctx.fillRect(bx, by, bw * Math.min(1, shotCharge), bh);
  }
}
