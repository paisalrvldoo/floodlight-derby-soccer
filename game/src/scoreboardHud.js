// Broadcast TV scoreboard (crests, KIT vs FOX score, match clock) and bottom player HUD.

import { TEAMS } from './constants.js';
import { formatMatchClock, getHalfLabel } from './matchClock.js';

export function drawScoreboardHud(ctx, width, height, world) {
  const { clock, players, controlledId, shotCharge } = world;
  drawTopScoreboard(ctx, width, clock);

  if (clock.phase === 'halftime') {
    drawHalfTimePill(ctx, width, height);
  }

  if (clock.phase !== 'title') {
    const active = players.find((p) => p.id === controlledId);
    if (active) drawPlayerMeters(ctx, height, active, shotCharge);
    drawControlsStrip(ctx, width, height);
  }
}

function drawTopScoreboard(ctx, width, clock) {
  const w = Math.round(Math.min(448, width * 0.42));
  const h = 52;
  const x = Math.round((width - w) * 0.5);
  const y = 14;
  const centerW = 114;
  const wingW = Math.round((w - centerW) * 0.5);

  ctx.save();
  // Drop shadow & sleek broadcast frame
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#09111f';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Left wing: HARBOR KITES
  const lg = ctx.createLinearGradient(x, y, x + wingW, y + h);
  lg.addColorStop(0, '#0a3a6d');
  lg.addColorStop(0.55, '#178be6');
  lg.addColorStop(1, '#26b0ff');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, wingW - 2, h - 4, [8, 0, 0, 8]);
  ctx.fill();

  // Right wing: EMBER FOXES
  const rg = ctx.createLinearGradient(x + w - wingW, y, x + w, y + h);
  rg.addColorStop(0, '#ff6e2b');
  rg.addColorStop(0.45, '#e84c14');
  rg.addColorStop(1, '#751f05');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.roundRect(x + w - wingW, y + 2, wingW - 2, h - 4, [0, 8, 8, 0]);
  ctx.fill();

  // Center dark clock box
  const cg = ctx.createLinearGradient(0, y, 0, y + h);
  cg.addColorStop(0, '#121c30');
  cg.addColorStop(1, '#070c16');
  ctx.fillStyle = cg;
  ctx.fillRect(x + wingW, y + 2, centerW, h - 4);

  // Subtle top broadcast glass bevel highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, Math.round((h - 4) * 0.44), [8, 8, 2, 2]);
  ctx.fill();

  // Crisp divider hairlines around center clock
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + wingW + 0.5, y + 3);
  ctx.lineTo(x + wingW + 0.5, y + h - 3);
  ctx.moveTo(x + w - wingW - 0.5, y + 3);
  ctx.lineTo(x + w - wingW - 0.5, y + h - 3);
  ctx.stroke();

  // Outer crisp metallic border
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 10);
  ctx.stroke();

  // Team crests
  drawKiteCrest(ctx, x + 26, y + h * 0.5, 13.5);
  drawFoxCrest(ctx, x + w - 26, y + h * 0.5, 13.5);

  // Team short names with subtle dark shadow for HD legibility
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.short, x + 47, y + h * 0.5 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.short, x + w - 47, y + h * 0.5 + 1);

  // Big crisp scores
  ctx.font = '900 31px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(clock.score.home), x + wingW - 14, y + h * 0.5 + 1);
  ctx.textAlign = 'left';
  ctx.fillText(String(clock.score.away), x + w - wingW + 14, y + h * 0.5 + 1);

  // Half badge + match clock in center
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const halfLabel = getHalfLabel(clock);
  ctx.fillStyle = halfLabel === 'FT' ? '#ffd54f' : '#7ee4ff';
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(halfLabel, Math.round(width * 0.5), y + 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatMatchClock(clock.realElapsed), Math.round(width * 0.5), y + 35);

  ctx.restore();
}

export function drawKiteCrest(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#082747';
  ctx.lineWidth = 2;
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
  ctx.moveTo(0, -r * 0.55);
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
  ctx.lineWidth = 1.8;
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

function drawPlayerMeters(ctx, height, player, shotCharge) {
  const x = 18;
  const y = Math.round(height - 66);
  const w = 260;
  const h = 50;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 14, 26, 0.9)';
  ctx.strokeStyle = 'rgba(130, 226, 255, 0.48)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Player jersey badge with subtle vertical sheen
  const bg = ctx.createLinearGradient(x + 8, y + 9, x + 8, y + 41);
  bg.addColorStop(0, '#36bcff');
  bg.addColorStop(1, '#0e7ad6');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 9, 34, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x + 25, y + 26);

  const labelX = x + 50;
  const barX = x + 108;
  const barW = 140;

  ctx.fillStyle = '#f0f8ff';
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.name, labelX, y + 14);
  ctx.fillStyle = 'rgba(195, 226, 250, 0.85)';
  ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
  ctx.fillText('STAMINA', labelX, y + 26);
  ctx.fillText('POWER', labelX, y + 39);

  // Stamina bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(barX, y + 22, barW, 7, 3.5);
  ctx.fill();
  const stamW = Math.round(barW * Math.max(0, Math.min(1, player.stamina)));
  if (stamW > 0) {
    ctx.fillStyle = player.stamina > 0.35 ? '#2ef296' : '#ff6b4a';
    ctx.beginPath();
    ctx.roundRect(barX, y + 22, stamW, 7, 3.5);
    ctx.fill();
  }

  // Shot power bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(barX, y + 35, barW, 7, 3.5);
  ctx.fill();
  const pwr = Math.max(0, Math.min(1, shotCharge));
  if (pwr > 0.01) {
    const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pg.addColorStop(0, '#5ef2ff');
    pg.addColorStop(0.55, '#ffd54f');
    pg.addColorStop(1, '#ff5722');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(barX, y + 35, Math.round(barW * pwr), 7, 3.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawControlsStrip(ctx, width, height) {
  const text = 'WASD Move · LMB/Space Pass · Hold RMB/K Shoot · Shift Sprint · E Switch · Q Tackle';
  ctx.save();
  ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
  const tw = Math.ceil(ctx.measureText(text).width) + 24;
  const x = Math.round(width - tw - 18);
  const y = Math.round(height - 40);
  ctx.fillStyle = 'rgba(7, 14, 26, 0.8)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, tw, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(232, 245, 255, 0.9)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(x + tw * 0.5), y + 12.5);
  ctx.restore();
}

function drawHalfTimePill(ctx, width, height) {
  ctx.save();
  const w = 260;
  const h = 54;
  const x = (width - w) * 0.5;
  const y = height * 0.24;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.9)';
  ctx.strokeStyle = '#7ce0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HALF TIME', width * 0.5, y + 28);
  ctx.restore();
}
