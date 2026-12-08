// Broadcast TV HUD: compact top-left scoreboard + clock, overhead player marker, bottom radar, and power bar.

import { PITCH, TEAMS } from './constants.js';
import { formatMatchClock, getHalfLabel } from './matchClock.js';
import { worldToScreen } from './scene3d.js';

export function drawScoreboardHud(ctx, width, height, world, cam) {
  const { clock, players, controlledId, shotCharge } = world;

  drawTopLeftScoreboard(ctx, clock);

  if (clock.phase === 'halftime') {
    drawHalfTimePill(ctx, width, height);
  }

  if (clock.phase !== 'title') {
    const active = players.find((p) => p.id === controlledId);
    if (active && cam && clock.phase !== 'fulltime') {
      drawControlledOverheadMarker(ctx, cam, active, shotCharge);
    }
    if (active) {
      drawPlayerMeters(ctx, height, active, shotCharge);
    }
    drawMiniRadar(ctx, width, height, world);
    drawControlsStrip(ctx, width, height);
  }
}

function drawTopLeftScoreboard(ctx, clock) {
  const x = 18;
  const y = 16;
  const h = 44;
  const scoreW = 248;
  const clockW = 108;
  const totalW = scoreW + clockW;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;

  // Main dark broadcast pill
  ctx.fillStyle = 'rgba(9, 16, 30, 0.94)';
  ctx.beginPath();
  ctx.roundRect(x, y, totalW, h, 9);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Home colour chip (left) & Away colour chip (right of score section)
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, 10, h - 4, [7, 0, 0, 7]);
  ctx.fill();

  ctx.fillStyle = TEAMS.away.primary;
  ctx.fillRect(x + scoreW - 10, y + 2, 10, h - 4);

  // Clock box on right
  ctx.fillStyle = 'rgba(18, 30, 52, 0.96)';
  ctx.beginPath();
  ctx.roundRect(x + scoreW, y + 2, clockW - 2, h - 4, [0, 7, 7, 0]);
  ctx.fill();

  // Crisp outer border
  ctx.strokeStyle = 'rgba(205, 232, 255, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, totalW, h, 9);
  ctx.stroke();

  // Team crests & short names
  drawKiteCrest(ctx, x + 28, y + h * 0.5, 10);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.short, x + 44, y + h * 0.5 + 1);

  drawFoxCrest(ctx, x + scoreW - 26, y + h * 0.5, 10);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.short, x + scoreW - 42, y + h * 0.5 + 1);

  // Bold scoreline "1 - 1"
  const scoreMid = x + scoreW * 0.5;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${clock.score.home} - ${clock.score.away}`, scoreMid, y + h * 0.5 + 1);

  // Half badge + match clock
  const halfLabel = getHalfLabel(clock);
  const clockMid = x + scoreW + clockW * 0.5;
  ctx.fillStyle = halfLabel === 'FT' ? '#ffd54f' : '#7ce0ff';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText(halfLabel, clockMid, y + 13);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatMatchClock(clock.realElapsed), clockMid, y + 30);

  ctx.restore();
}

function drawControlledOverheadMarker(ctx, cam, player, shotCharge) {
  const top = worldToScreen(cam, player.x, player.y, 7.9);
  if (!top.visible) return;

  const label = `#${player.number} ${player.name}`;
  ctx.save();
  ctx.font = '800 12px system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 16;
  const bh = 21;
  const bx = top.x - tw * 0.5;
  const by = top.y - bh - 12;

  // Name & number tag above head
  ctx.fillStyle = 'rgba(7, 16, 30, 0.88)';
  ctx.strokeStyle = shotCharge > 0.04 ? '#ffd54f' : '#5ef2ff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx, by, tw, bh, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, top.x, by + bh * 0.5 + 0.5);

  // Downward glowing marker arrow right below pill
  const ay = by + bh + 3;
  ctx.fillStyle = shotCharge > 0.04 ? '#ffd54f' : '#5ef2ff';
  ctx.beginPath();
  ctx.moveTo(top.x, ay + 8);
  ctx.lineTo(top.x - 6.5, ay);
  ctx.lineTo(top.x + 6.5, ay);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniRadar(ctx, width, height, world) {
  const rw = 168;
  const rh = 92;
  const rx = (width - rw) * 0.5;
  const ry = height - rh - 14;
  const pad = 7;
  const iw = rw - pad * 2;
  const ih = rh - pad * 2;

  const mx = (wx) => rx + pad + ((wx + PITCH.halfW) / (PITCH.halfW * 2)) * iw;
  const my = (wy) => ry + pad + ((wy + PITCH.halfH) / (PITCH.halfH * 2)) * ih;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 18, 28, 0.84)';
  ctx.strokeStyle = 'rgba(165, 220, 255, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 8);
  ctx.fill();
  ctx.stroke();

  // Mini pitch turf & white lines
  ctx.fillStyle = 'rgba(26, 114, 56, 0.62)';
  ctx.fillRect(rx + pad, ry + pad, iw, ih);

  ctx.strokeStyle = 'rgba(235, 250, 240, 0.62)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + pad, ry + pad, iw, ih);
  ctx.beginPath();
  ctx.moveTo(rx + rw * 0.5, ry + pad);
  ctx.lineTo(rx + rw * 0.5, ry + pad + ih);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw * 0.5, ry + rh * 0.5, 11, 0, Math.PI * 2);
  ctx.stroke();

  const penW = (PITCH.penaltyW / (PITCH.halfW * 2)) * iw;
  const penH = ((PITCH.penaltyHalfY * 2) / (PITCH.halfH * 2)) * ih;
  ctx.strokeRect(rx + pad, ry + (rh - penH) * 0.5, penW, penH);
  ctx.strokeRect(rx + pad + iw - penW, ry + (rh - penH) * 0.5, penW, penH);

  // Team player dots
  for (const p of world.players) {
    const px = mx(p.x);
    const py = my(p.y);
    const isCtrl = p.id === world.controlledId;
    ctx.fillStyle = p.team === 'home' ? TEAMS.home.primary : TEAMS.away.primary;
    ctx.beginPath();
    ctx.arc(px, py, isCtrl ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isCtrl ? '#ffd54f' : '#06111c';
    ctx.lineWidth = isCtrl ? 1.6 : 1;
    ctx.stroke();
  }

  // Ball dot
  const bx = mx(Math.max(-PITCH.halfW, Math.min(PITCH.halfW, world.ball.x)));
  const by = my(Math.max(-PITCH.halfH, Math.min(PITCH.halfH, world.ball.y)));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawPlayerMeters(ctx, height, player, shotCharge) {
  const x = 18;
  const y = height - 68;
  const w = 266;
  const h = 54;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 15, 28, 0.88)';
  ctx.strokeStyle = shotCharge > 0.04 ? 'rgba(255, 213, 79, 0.72)' : 'rgba(124, 224, 255, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Jersey badge
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 10, 34, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x + 25, y + 28);

  const labelX = x + 50;
  const barX = x + 108;
  const barW = 146;

  ctx.fillStyle = '#eaf6ff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.name, labelX, y + 14);
  ctx.fillStyle = 'rgba(195, 225, 250, 0.84)';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.fillText('STAMINA', labelX, y + 28);
  ctx.fillText('POWER', labelX, y + 42);

  // Stamina bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX, y + 23, barW, 8);
  ctx.fillStyle = player.stamina > 0.35 ? '#2be68b' : '#ff6b4a';
  ctx.fillRect(barX, y + 23, barW * Math.max(0, Math.min(1, player.stamina)), 8);

  // Shot power bar
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, y + 36, barW, 10);
  const pwr = Math.max(0, Math.min(1, shotCharge));
  if (pwr > 0.01) {
    const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pg.addColorStop(0, '#3be882');
    pg.addColorStop(0.55, '#ffd54f');
    pg.addColorStop(1, '#ff5722');
    ctx.fillStyle = pg;
    ctx.fillRect(barX, y + 36, barW * pwr, 10);
    ctx.strokeStyle = 'rgba(255, 240, 175, 0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, y + 36, barW * pwr, 10);
  }
  ctx.restore();
}

function drawControlsStrip(ctx, width, height) {
  const text = 'WASD Move · LMB/Space Pass · Hold RMB/K Shoot · Shift Sprint · E Switch · Q Tackle';
  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 20;
  const x = width - tw - 16;
  const y = height - 38;
  ctx.fillStyle = 'rgba(8, 15, 28, 0.74)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, tw, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(225, 240, 255, 0.86)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + tw * 0.5, y + 12.5);
  ctx.restore();
}

function drawHalfTimePill(ctx, width, height) {
  ctx.save();
  const w = 240;
  const h = 50;
  const x = (width - w) * 0.5;
  const y = height * 0.2;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.92)';
  ctx.strokeStyle = '#7ce0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HALF TIME', width * 0.5, y + 26);
  ctx.restore();
}

export function drawKiteCrest(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#082747';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.85, -r * 0.1);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.85, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1ea7fd';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.52);
  ctx.lineTo(r * 0.45, -r * 0.08);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.45, -r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFoxCrest(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#181a21';
  ctx.strokeStyle = '#ffd0a1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.78, -r * 0.9);
  ctx.lineTo(-r * 0.25, -r * 0.35);
  ctx.lineTo(r * 0.25, -r * 0.35);
  ctx.lineTo(r * 0.78, -r * 0.9);
  ctx.lineTo(r * 0.85, r * 0.05);
  ctx.lineTo(0, r * 0.92);
  ctx.lineTo(-r * 0.85, r * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff6422';
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.1);
  ctx.lineTo(0, r * 0.55);
  ctx.lineTo(r * 0.45, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
