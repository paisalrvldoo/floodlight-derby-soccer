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
      ${KITE_CREST_SVG}
      <span class="hud-team-short">${TEAMS.home.short}</span>
      <span class="hud-score-num" data-el="score">0 - 0</span>
      <span class="hud-team-short">${TEAMS.away.short}</span>
      ${FOX_CREST_SVG}
    </div>
    <span class="hud-chip hud-chip-away"></span>
    <div class="hud-clock-box">
      <span class="hud-half" data-el="half">1ST</span>
      <span class="hud-clock" data-el="clock">00:00</span>
    </div>`;

  const overhead = document.createElement('div');
  overhead.className = 'hud-overhead hud-hidden';
  overhead.innerHTML = `
    <div class="hud-overhead-pill" data-el="tag"></div>
    <div class="hud-overhead-stam" data-el="miniStamWrap">
      <div class="hud-overhead-stam-fill" data-el="miniStam"></div>
    </div>
    <div class="hud-overhead-arrow"></div>`;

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
    tagEl: overhead.querySelector('[data-el="tag"]'),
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
        h.overhead.style.top = `${Math.round(top.y - 4)}px`;
        h.tagEl.textContent = `#${active.number} ${active.name}`;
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
  // Compact bottom-centre radar tucked cleanly below the near touchline so it never covers players
  const rw = 136;
  const rh = 72;
  const rx = Math.round((width - rw) * 0.5);
  const ry = height - rh - 10;
  const pad = 6;
  const iw = rw - pad * 2;
  const ih = rh - pad * 2;

  const mx = (wx) => rx + pad + ((wx + PITCH.halfW) / (PITCH.halfW * 2)) * iw;
  const my = (wy) => ry + pad + ((wy + PITCH.halfH) / (PITCH.halfH * 2)) * ih;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 18, 28, 0.88)';
  ctx.strokeStyle = 'rgba(165, 220, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(26, 122, 60, 0.68)';
  ctx.fillRect(rx + pad, ry + pad, iw, ih);

  ctx.strokeStyle = 'rgba(235, 250, 240, 0.68)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + pad, ry + pad, iw, ih);
  ctx.beginPath();
  ctx.moveTo(rx + rw * 0.5, ry + pad);
  ctx.lineTo(rx + rw * 0.5, ry + pad + ih);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw * 0.5, ry + rh * 0.5, 9, 0, Math.PI * 2);
  ctx.stroke();

  const penW = (PITCH.penaltyW / (PITCH.halfW * 2)) * iw;
  const penH = ((PITCH.penaltyHalfY * 2) / (PITCH.halfH * 2)) * ih;
  ctx.strokeRect(rx + pad, ry + (rh - penH) * 0.5, penW, penH);
  ctx.strokeRect(rx + pad + iw - penW, ry + (rh - penH) * 0.5, penW, penH);

  for (const p of world.players) {
    const px = mx(p.x);
    const py = my(p.y);
    const isCtrl = p.id === world.controlledId;
    ctx.fillStyle = p.team === 'home' ? '#24baff' : '#ff6b22';
    ctx.beginPath();
    ctx.arc(px, py, isCtrl ? 3.8 : 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isCtrl ? '#ffd54f' : '#06111c';
    ctx.lineWidth = isCtrl ? 1.5 : 1;
    ctx.stroke();
  }

  const bx = mx(Math.max(-PITCH.halfW, Math.min(PITCH.halfW, world.ball.x)));
  const by = my(Math.max(-PITCH.halfH, Math.min(PITCH.halfH, world.ball.y)));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
