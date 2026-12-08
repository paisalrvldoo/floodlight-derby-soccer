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
  const w = Math.min(440, width * 0.42);
  const h = 50;
  const x = (width - w) * 0.5;
  const y = 14;
  const centerW = 110;
  const wingW = (w - centerW) * 0.5;

  ctx.save();
  // Drop shadow & sleek broadcast frame
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#0c1524';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Left wing: HARBOR KITES
  const lg = ctx.createLinearGradient(x, y, x + wingW, y);
  lg.addColorStop(0, '#0c3f73');
  lg.addColorStop(1, '#1ea7fd');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, wingW - 2, h - 4, [8, 0, 0, 8]);
  ctx.fill();

  // Right wing: EMBER FOXES
  const rg = ctx.createLinearGradient(x + w - wingW, y, x + w, y);
  rg.addColorStop(0, '#ff6422');
  rg.addColorStop(1, '#7a2206');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.roundRect(x + w - wingW, y + 2, wingW - 2, h - 4, [0, 8, 8, 0]);
  ctx.fill();

  // Center dark clock box
  ctx.fillStyle = '#0a101d';
  ctx.fillRect(x + wingW, y + 2, centerW, h - 4);

  // Outer crisp metallic border
  ctx.strokeStyle = 'rgba(210, 235, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.stroke();

  // Team crests
  drawKiteCrest(ctx, x + 26, y + h * 0.5, 13);
  drawFoxCrest(ctx, x + w - 26, y + h * 0.5, 13);

  // Team short names
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.short, x + 46, y + h * 0.5 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.short, x + w - 46, y + h * 0.5 + 1);

  // Big crisp scores
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(clock.score.home), x + wingW - 14, y + h * 0.5 + 1);
  ctx.textAlign = 'left';
  ctx.fillText(String(clock.score.away), x + w - wingW + 14, y + h * 0.5 + 1);

  // Half badge + match clock in center
  const halfLabel = getHalfLabel(clock);
  ctx.fillStyle = halfLabel === 'FT' ? '#ffd54f' : '#7ce0ff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(halfLabel, width * 0.5, y + 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatMatchClock(clock.realElapsed), width * 0.5, y + 34);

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
  const y = height - 66;
  const w = 258;
  const h = 50;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 15, 28, 0.86)';
  ctx.strokeStyle = 'rgba(124, 224, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Player jersey badge
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 9, 34, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x + 25, y + 26);

  const labelX = x + 50;
  const barX = x + 106;
  const barW = 140;

  ctx.fillStyle = '#eaf6ff';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.name, labelX, y + 14);
  ctx.fillStyle = 'rgba(190, 220, 245, 0.8)';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.fillText('STAMINA', labelX, y + 26);
  ctx.fillText('POWER', labelX, y + 39);

  // Stamina bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX, y + 22, barW, 7);
  ctx.fillStyle = player.stamina > 0.35 ? '#2be68b' : '#ff6b4a';
  ctx.fillRect(barX, y + 22, barW * Math.max(0, Math.min(1, player.stamina)), 7);

  // Shot power bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX, y + 35, barW, 7);
  const pwr = Math.max(0, Math.min(1, shotCharge));
  if (pwr > 0.01) {
    const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pg.addColorStop(0, '#5ef2ff');
    pg.addColorStop(0.55, '#ffd54f');
    pg.addColorStop(1, '#ff5722');
    ctx.fillStyle = pg;
    ctx.fillRect(barX, y + 35, barW * pwr, 7);
  }
  ctx.restore();
}

function drawControlsStrip(ctx, width, height) {
  const text = 'WASD Move · LMB/Space Pass · Hold RMB/K Shoot · Shift Sprint · E Switch · Q Tackle';
  ctx.save();
  ctx.font = '600 11.5px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 24;
  const x = width - tw - 18;
  const y = height - 40;
  ctx.fillStyle = 'rgba(8, 15, 28, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, tw, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(225, 240, 255, 0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + tw * 0.5, y + 12.5);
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
