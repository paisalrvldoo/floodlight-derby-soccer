// Broadcast TV HUD: crisp DOM scoreboard, clock, overhead player tag, meters, and compact canvas radar.

import { PITCH, TEAMS } from './constants.js';
import { formatMatchClock, getHalfLabel } from './matchClock.js';
import { worldToScreen } from './scene3d.js';

export const KITE_CREST_SVG = `<svg class="hud-crest" viewBox="-12 -12 24 24" aria-hidden="true">
  <polygon points="0,-10 8.5,-1 0,10 -8.5,-1" fill="#ffffff" stroke="#082747" stroke-width="1.8"/>
  <polygon points="0,-5.2 4.5,-0.8 0,4.5 -4.5,-0.8" fill="#1ea7fd"/>
</svg>`;

export const FOX_CREST_SVG = `<svg class="hud-crest" viewBox="-12 -12 24 24" aria-hidden="true">
  <polygon points="-7.8,-9 -2.5,-3.5 2.5,-3.5 7.8,-9 8.5,0.5 0,9.2 -8.5,0.5" fill="#181a21" stroke="#ffd0a1" stroke-width="1.6"/>
  <polygon points="-4.5,-1 0,5.5 4.5,-1" fill="#ff6422"/>
</svg>`;

let dom = null;

function ensureHudDom() {
  if (dom) return dom;
  const ui = document.getElementById('ui');
  if (!ui) return null;

  const scorebar = document.createElement('div');
  scorebar.className = 'hud-scorebar';
  scorebar.innerHTML = `
    <div class="hud-score-main">
      <span class="hud-chip hud-chip-home"></span>
      <div class="hud-team hud-team-home">${KITE_CREST_SVG}<span class="hud-team-short">${TEAMS.home.short}</span></div>
      <div class="hud-score-well"><span class="hud-score-num" data-el="score">0 - 0</span></div>
      <div class="hud-team hud-team-away"><span class="hud-team-short">${TEAMS.away.short}</span>${FOX_CREST_SVG}</div>
      <span class="hud-chip hud-chip-away"></span>
    </div>
    <div class="hud-clock-box">
      <span class="hud-half" data-el="half">1ST</span>
      <span class="hud-clock" data-el="clock">00:00</span>
    </div>`;

  const overhead = document.createElement('div');
  overhead.className = 'hud-overhead hud-hidden';
  overhead.innerHTML = `
    <div class="hud-overhead-pill"><span class="hud-overhead-num" data-el="tagNum">#9</span><span class="hud-overhead-name" data-el="tagName">KOVIC</span></div>
    <div class="hud-overhead-stam" data-el="miniStamWrap">
      <div class="hud-overhead-stam-fill" data-el="miniStam"></div>
    </div>
    <svg class="hud-overhead-arrow" viewBox="0 0 16 10" aria-hidden="true"><polygon class="hud-arrow-fill" points="1.4,1.2 14.6,1.2 8,8.8" stroke="#040d1a" stroke-width="1.6" stroke-linejoin="round"/><polygon points="4.4,2.2 11.6,2.2 8,6" fill="rgba(255,255,255,0.44)"/></svg>`;

  const powerChip = document.createElement('div');
  powerChip.className = 'hud-power-chip hud-hidden';
  powerChip.textContent = 'POWER SHOT';

  const meters = document.createElement('div');
  meters.className = 'hud-meters hud-hidden';
  meters.innerHTML = `
    <div class="hud-jersey-badge" data-el="num">9</div>
    <div class="hud-bars-col">
      <div class="hud-player-name" data-el="name">KOVIC</div>
      <div class="hud-bar-row">
        <span class="hud-bar-lbl">STAMINA</span>
        <div class="hud-bar-track"><div class="hud-bar-fill" data-el="stamina"></div></div>
      </div>
      <div class="hud-bar-row">
        <span class="hud-bar-lbl">POWER</span>
        <div class="hud-bar-track is-power"><div class="hud-bar-fill is-power" data-el="power"></div></div>
      </div>
    </div>`;

  const controls = document.createElement('div');
  controls.className = 'hud-controls hud-hidden';
  controls.textContent = 'WASD Move · LMB/Space Pass · Hold RMB/K Shoot · Shift Sprint · E Switch · Q Tackle';

  const halftime = document.createElement('div');
  halftime.className = 'hud-halftime hud-hidden';
  halftime.textContent = 'HALF TIME';

  ui.append(scorebar, overhead, powerChip, meters, controls, halftime);
  dom = {
    scoreEl: scorebar.querySelector('[data-el="score"]'),
    halfEl: scorebar.querySelector('[data-el="half"]'),
    clockEl: scorebar.querySelector('[data-el="clock"]'),
    overhead,
    tagNumEl: overhead.querySelector('[data-el="tagNum"]'),
    tagNameEl: overhead.querySelector('[data-el="tagName"]'),
    miniStamWrap: overhead.querySelector('[data-el="miniStamWrap"]'),
    miniStamEl: overhead.querySelector('[data-el="miniStam"]'),
    powerChip,
    meters,
    numEl: meters.querySelector('[data-el="num"]'),
    nameEl: meters.querySelector('[data-el="name"]'),
    staminaEl: meters.querySelector('[data-el="stamina"]'),
    powerEl: meters.querySelector('[data-el="power"]'),
    controls,
    halftime,
  };
  return dom;
}

export function drawScoreboardHud(ctx, width, height, world, cam) {
  const { clock, players, controlledId, shotCharge } = world;
  const h = ensureHudDom();
  if (h) {
    h.scoreEl.textContent = `${clock.score.home} - ${clock.score.away}`;
    const halfLabel = getHalfLabel(clock);
    h.halfEl.textContent = halfLabel;
    h.halfEl.classList.toggle('is-ft', halfLabel === 'FT');
    h.clockEl.textContent = formatMatchClock(clock.realElapsed);
    h.halftime.classList.toggle('hud-hidden', clock.phase !== 'halftime');

    const active = clock.phase !== 'title' ? players.find((p) => p.id === controlledId) : null;
    const showOverhead = Boolean(active && cam && clock.phase !== 'fulltime');
    h.overhead.classList.toggle('hud-hidden', !showOverhead);
    if (showOverhead) {
      const top = worldToScreen(cam, active.x, active.y, 13.2);
      if (top.visible) {
        h.overhead.style.left = `${Math.round(top.x)}px`;
        h.overhead.style.top = `${Math.round(top.y - 5)}px`;
        h.tagNumEl.textContent = `#${active.number}`;
        h.tagNameEl.textContent = active.name;
        h.overhead.classList.toggle('is-charging', shotCharge > 0.04);
        h.overhead.classList.toggle('is-sprinting', Boolean(active.sprinting));
        const showMiniStam = clock.phase === 'playing';
        h.miniStamWrap.classList.toggle('hud-hidden', !showMiniStam);
        if (showMiniStam) {
          const pct = Math.round(Math.max(0, Math.min(1, active.stamina)) * 100);
          h.miniStamEl.style.width = `${pct}%`;
          h.miniStamEl.classList.toggle('is-low', active.stamina <= 0.35);
        }
      } else {
        h.overhead.classList.add('hud-hidden');
      }
    }

    const showPowerChip = Boolean(
      cam && clock.phase === 'playing' && (world.powerShotChip || (world.ball.z > 4.2 && world.ball.vx > 38)),
    );
    h.powerChip.classList.toggle('hud-hidden', !showPowerChip);
    if (showPowerChip) {
      const pt = worldToScreen(cam, world.ball.x - 1.2, world.ball.y - 0.6, world.ball.z + 5.2);
      if (pt.visible) {
        h.powerChip.style.left = `${Math.round(pt.x)}px`;
        h.powerChip.style.top = `${Math.round(pt.y)}px`;
      } else {
        h.powerChip.classList.add('hud-hidden');
      }
    }

    const showMatchHud = clock.phase !== 'title';
    h.meters.classList.toggle('hud-hidden', !active);
    h.controls.classList.toggle('hud-hidden', !showMatchHud);
    if (active) {
      h.meters.classList.toggle('is-charging', shotCharge > 0.04);
      h.numEl.textContent = String(active.number);
      h.nameEl.textContent = active.name;
      const stamPct = Math.round(Math.max(0, Math.min(1, active.stamina)) * 100);
      h.staminaEl.style.width = `${stamPct}%`;
      h.staminaEl.classList.toggle('is-low', active.stamina <= 0.35);
      const pwrPct = Math.round(Math.max(0, Math.min(1, shotCharge)) * 100);
      h.powerEl.style.width = `${pwrPct}%`;
    }
  }

  if (clock.phase === 'playing' && cam) {
    drawSprintStaminaBars(ctx, world, cam);
  }
  if (clock.phase !== 'title') {
    drawMiniRadar(ctx, width, height, world);
  }
}

function drawSprintStaminaBars(ctx, world, cam) {
  ctx.save();
  for (const p of world.players) {
    if (!p.sprinting || p.id === world.controlledId) continue;
    const top = worldToScreen(cam, p.x, p.y, 12.6);
    if (!top.visible) continue;
    const bw = 48;
    const bh = 7;
    const bx = Math.round(top.x - bw * 0.5);
    const by = Math.round(top.y - bh - 4);
    const pct = Math.max(0, Math.min(1, p.stamina));

    ctx.fillStyle = 'rgba(6, 15, 28, 0.90)';
    ctx.strokeStyle = p.team === 'home' ? 'rgba(94, 242, 255, 0.85)' : 'rgba(255, 130, 82, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 2.5);
    ctx.fill();

    ctx.fillStyle = pct <= 0.35 ? '#ff6b4a' : '#2be68b';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(3, Math.round(bw * pct)), bh, 2.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawMiniRadar(ctx, width, height, world) {
  // Broadcast TV tactical mini-radar tucked cleanly below the near touchline
  const rw = 152, rh = 76, pad = 7;
  const rx = Math.round((width - rw) * 0.5), ry = height - rh - 8;
  const iw = rw - pad * 2, ih = rh - pad * 2, px0 = rx + pad, py0 = ry + pad;
  const cx = rx + rw * 0.5, cy = ry + rh * 0.5;
  const mx = (wx) => px0 + ((wx + PITCH.halfW) / (PITCH.halfW * 2)) * iw;
  const my = (wy) => py0 + ((wy + PITCH.halfH) / (PITCH.halfH * 2)) * ih;
  const dot = (x, y, r, fill, stroke, lw = 1) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };

  ctx.save();
  // Bevelled dark glass outer frame + drop shadow + crisp hairline border + top specular edge
  const frameGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  frameGrad.addColorStop(0, 'rgba(17, 31, 52, 0.94)');
  frameGrad.addColorStop(0.55, 'rgba(7, 15, 28, 0.96)');
  frameGrad.addColorStop(1, 'rgba(4, 10, 20, 0.98)');
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = frameGrad; ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 9); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.44)'; ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.roundRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1, 9); ctx.stroke();
  const specGrad = ctx.createLinearGradient(rx + 10, ry, rx + rw - 10, ry);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  specGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.36)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
  ctx.strokeStyle = specGrad; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(rx + 10, ry + 1.5); ctx.lineTo(rx + rw - 10, ry + 1.5); ctx.stroke();

  // Recessed emerald pitch with subtle mowed stripes and crisp markings
  const turfGrad = ctx.createLinearGradient(px0, py0, px0, py0 + ih);
  turfGrad.addColorStop(0, 'rgba(19, 86, 46, 0.88)'); turfGrad.addColorStop(1, 'rgba(13, 66, 35, 0.92)');
  ctx.fillStyle = turfGrad; ctx.fillRect(px0, py0, iw, ih);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let i = 0; i < 6; i += 2) ctx.fillRect(px0 + (i * iw) / 6, py0, iw / 6, ih);

  ctx.strokeStyle = 'rgba(232, 252, 240, 0.78)'; ctx.lineWidth = 1;
  ctx.strokeRect(px0 + 0.5, py0 + 0.5, iw - 1, ih - 1);
  ctx.beginPath(); ctx.moveTo(cx, py0 + 0.5); ctx.lineTo(cx, py0 + ih - 0.5); ctx.stroke();
  dot(cx, cy, 9.5, null, 'rgba(232, 252, 240, 0.78)', 1);
  dot(cx, cy, 1.3, 'rgba(232, 252, 240, 0.82)');

  const penW = (PITCH.penaltyW / (PITCH.halfW * 2)) * iw;
  const penH = ((PITCH.penaltyHalfY * 2) / (PITCH.halfH * 2)) * ih;
  const sixW = penW * 0.36, sixH = penH * 0.46, goalH = Math.max(8, sixH * 0.58);
  ctx.strokeRect(px0 + 0.5, cy - penH * 0.5, penW, penH);
  ctx.strokeRect(px0 + iw - penW - 0.5, cy - penH * 0.5, penW, penH);
  ctx.strokeRect(px0 + 0.5, cy - sixH * 0.5, sixW, sixH);
  ctx.strokeRect(px0 + iw - sixW - 0.5, cy - sixH * 0.5, sixW, sixH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(px0 - 1.5, cy - goalH * 0.5); ctx.lineTo(px0 - 1.5, cy + goalH * 0.5);
  ctx.moveTo(px0 + iw + 1.5, cy - goalH * 0.5); ctx.lineTo(px0 + iw + 1.5, cy + goalH * 0.5);
  ctx.stroke();

  // Glowing crisp team dots + highlighted controlled player + high-contrast ball dot
  let ctrl = null;
  for (const p of world.players) {
    if (p.id === world.controlledId) { ctrl = p; continue; }
    const px = mx(p.x), py = my(p.y), isHome = p.team === 'home';
    dot(px, py, 4.6, isHome ? 'rgba(36, 186, 255, 0.32)' : 'rgba(255, 107, 34, 0.32)');
    dot(px, py, 2.85, isHome ? '#2bc0ff' : '#ff6f24', '#05101d', 1);
  }
  if (ctrl) {
    const px = mx(ctrl.x), py = my(ctrl.y);
    dot(px, py, 6.2, 'rgba(255, 213, 79, 0.34)');
    dot(px, py, 5.2, null, '#ffd54f', 1.4);
    dot(px, py, 3.3, '#38ccff', '#ffffff', 1.1);
  }
  const bx = mx(Math.max(-PITCH.halfW, Math.min(PITCH.halfW, world.ball.x)));
  const by = my(Math.max(-PITCH.halfH, Math.min(PITCH.halfH, world.ball.y)));
  dot(bx, by, 4.8, 'rgba(255, 224, 102, 0.48)');
  dot(bx, by, 3.2, '#040c16');
  dot(bx, by, 2.3, '#ffffff');
  ctx.restore();
}
