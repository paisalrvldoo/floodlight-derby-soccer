// Title screen and upper-middle Full-Time summary panel leaving pitch, goals, and players visible.

import { TEAMS } from './constants.js';
import { getPossessionSplit } from './matchClock.js';
import { drawFoxCrest, drawKiteCrest } from './scoreboardHud.js';

export function drawTitleScreen(ctx, width, height, time) {
  ctx.save();
  // Subtle night vignette over pitch
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.45, width * 0.14, width * 0.5, height * 0.5, width * 0.65);
  vig.addColorStop(0, 'rgba(5, 11, 22, 0.25)');
  vig.addColorStop(1, 'rgba(4, 9, 18, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  const w = Math.min(540, width * 0.62);
  const h = 304;
  const x = (width - w) * 0.5;
  const y = Math.max(82, (height - h) * 0.44);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = 'rgba(8, 16, 30, 0.9)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(124, 224, 255, 0.52)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // League subtitle & main game logo
  ctx.fillStyle = '#ffd54f';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('5-A-SIDE NIGHT STADIUM SOCCER', width * 0.5, y + 30);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT DERBY', width * 0.5, y + 72);

  // Team matchup strip
  const midY = y + 126;
  drawKiteCrest(ctx, width * 0.5 - 154, midY, 16);
  ctx.fillStyle = TEAMS.home.accent;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.name, width * 0.5 - 130, midY + 1);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VS', width * 0.5 + 4, midY + 1);

  drawFoxCrest(ctx, width * 0.5 + 162, midY, 16);
  ctx.fillStyle = TEAMS.away.accent;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.name, width * 0.5 + 138, midY + 1);

  // Pulsing Kick Off CTA button
  const pulse = 0.94 + Math.sin(time * 4.5) * 0.06;
  const bw = 270;
  const bh = 44;
  const bx = width * 0.5 - bw * 0.5;
  const by = y + 166;
  const btn = ctx.createLinearGradient(bx, by, bx + bw, by);
  btn.addColorStop(0, '#1ea7fd');
  btn.addColorStop(1, '#12c48b');
  ctx.fillStyle = btn;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#06111e';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLICK TO KICK OFF', width * 0.5, by + bh * 0.5 + 1);

  // Controls guide
  ctx.fillStyle = 'rgba(220, 238, 255, 0.86)';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows: Move   ·   Mouse: Aim   ·   Left Click / Space: Pass', width * 0.5, y + 236);
  ctx.fillText('Hold Right Click / K: Charge Shot   ·   Shift: Sprint   ·   E: Switch   ·   Q: Tackle', width * 0.5, y + 258);

  ctx.fillStyle = 'rgba(150, 185, 220, 0.72)';
  ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText('3-minute match (two 45-min halves)  ·  You control Harbor Kites (Sky Blue)', width * 0.5, y + 284);
  ctx.restore();
}

export function drawFullTimeScreen(ctx, width, height, world) {
  const { clock, stats } = world;
  const poss = getPossessionSplit(stats);

  // Positioned in the upper-middle band (below scoreboard, above midfield/centre circle)
  // so both left & right goals, players, ball, and top scoreboard remain completely visible.
  const w = Math.round(Math.min(444, width * 0.38));
  const h = 216;
  const x = Math.round((width - w) * 0.5);
  const y = 78;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 6;
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(11, 21, 39, 0.97)');
  bg.addColorStop(1, 'rgba(6, 12, 23, 0.97)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Winner accent bar along top edge
  const { home, away } = clock.score;
  const accentCol = home > away ? TEAMS.home.primary : away > home ? TEAMS.away.primary : '#ffd54f';
  ctx.fillStyle = accentCol;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, 4, [12, 12, 0, 0]);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 213, 79, 0.76)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 14);
  ctx.stroke();

  // Result header
  const headline = home > away
    ? 'FULL TIME  ·  HARBOR KITES WIN'
    : away > home
      ? 'FULL TIME  ·  EMBER FOXES WIN'
      : 'FULL TIME  ·  DERBY DRAW';

  ctx.fillStyle = '#ffe066';
  ctx.font = '900 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline, Math.round(width * 0.5), y + 24);

  // Score row with crests
  const scoreY = y + 55;
  drawKiteCrest(ctx, x + 52, scoreY, 13.5);
  ctx.fillStyle = TEAMS.home.accent;
  ctx.font = '800 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.short, x + 74, scoreY + 1);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 33px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${home}  -  ${away}`, Math.round(width * 0.5), scoreY + 1);

  ctx.fillStyle = TEAMS.away.accent;
  ctx.font = '800 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.away.short, x + w - 74, scoreY + 1);
  drawFoxCrest(ctx, x + w - 52, scoreY, 13.5);

  // Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 24, y + 79.5);
  ctx.lineTo(x + w - 24, y + 79.5);
  ctx.stroke();

  // Match stats rows
  drawStatBar(ctx, x + 28, y + 97, w - 56, 'SHOTS', stats.homeShots, stats.awayShots, String(stats.homeShots), String(stats.awayShots));
  drawStatBar(ctx, x + 28, y + 127, w - 56, 'POSSESSION', poss.home, poss.away, `${poss.home}%`, `${poss.away}%`);
  drawStatBar(ctx, x + 28, y + 157, w - 56, 'PASSES', stats.homePasses, stats.awayPasses, String(stats.homePasses), String(stats.awayPasses));

  // Replay prompt pill
  ctx.fillStyle = 'rgba(30, 167, 253, 0.25)';
  ctx.strokeStyle = 'rgba(130, 228, 255, 0.65)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(Math.round(width * 0.5 - 114) + 0.5, y + 180.5, 228, 26, 13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#eff9ff';
  ctx.font = '800 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', Math.round(width * 0.5), y + 194);

  ctx.restore();
}

function drawStatBar(ctx, x, y, w, label, homeVal, awayVal, homeTxt, awayTxt) {
  const total = Math.max(1, homeVal + awayVal);
  const homeFrac = homeVal / total;

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(homeTxt, x, y);
  ctx.textAlign = 'right';
  ctx.fillText(awayTxt, x + w, y);

  ctx.fillStyle = 'rgba(212, 232, 250, 0.82)';
  ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, Math.round(x + w * 0.5), y);

  const barY = y + 9;
  const barH = 6;
  const split = Math.round(w * homeFrac);
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(x, barY, Math.max(2, split - 1), barH, [3, 0, 0, 3]);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.primary;
  ctx.beginPath();
  ctx.roundRect(x + split + 1, barY, Math.max(2, w - split - 1), barH, [0, 3, 3, 0]);
  ctx.fill();
}
