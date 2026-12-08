// Stadium backdrop, floodlights, animated crowd, ad boards, mowed pitch, markings, and 3D goals.

import { AD_BOARDS, PITCH, TEAMS } from './constants.js';
import { worldToScreen } from './camera.js';

export function createStadiumFans(rng) {
  const fans = [];
  const rows = 7;
  const cols = 88;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5 + (rng() - 0.5) * 0.52) / cols;
      const isHome = u < 0.47 ? rng() < 0.82 : u > 0.53 ? rng() < 0.14 : rng() < 0.5;
      const neutral = rng() < 0.24;
      let color = '#283852';
      if (!neutral) {
        if (isHome) color = rng() < 0.64 ? TEAMS.home.primary : (rng() < 0.6 ? TEAMS.home.secondary : '#4fc7ff');
        else color = rng() < 0.66 ? TEAMS.away.primary : (rng() < 0.6 ? '#ffb35c' : '#d94814');
      } else if (rng() < 0.45) {
        color = '#3f5372';
      }
      const fanTeam = neutral ? 'neutral' : (isHome ? 'home' : 'away');
      fans.push({
        u,
        row: r,
        phase: rng() * Math.PI * 2,
        speed: 1.9 + rng() * 2.5,
        color,
        team: fanTeam,
        skin: rng() < 0.5 ? '#d9a482' : '#8d5b3e',
        flashPhase: rng() * 120,
        size: 0.88 + rng() * 0.24,
        hasScarf: !neutral && rng() < 0.34,
      });
    }
  }
  return fans;
}

export function drawStadiumAndPitch(ctx, cam, fans, time, goalFlash = 0, scoringTeam = null, isFullTime = false) {
  const { width: W, height: H } = cam;
  drawNightSkyAndLights(ctx, W, H, time, goalFlash);
  drawCrowdStands(ctx, cam, fans, time, goalFlash, scoringTeam, isFullTime);
  drawAdBoards(ctx, cam);
  drawTurfAndStripes(ctx, cam, time);
  drawPitchMarkings(ctx, cam, time);
}

function drawNightSkyAndLights(ctx, W, H, time, goalFlash = 0) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
  sky.addColorStop(0, '#040912');
  sky.addColorStop(0.55, '#0a162b');
  sky.addColorStop(1, '#10213a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Dark stadium rim canopy behind upper stands
  ctx.fillStyle = '#070e1c';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.115);
  ctx.quadraticCurveTo(W * 0.5, H * 0.055, W, H * 0.115);
  ctx.lineTo(W, H * 0.34);
  ctx.lineTo(0, H * 0.34);
  ctx.closePath();
  ctx.fill();

  // Four floodlight pylons + volumetric light beams with subtle night flicker
  const towers = [
    { x: W * 0.105, y: H * 0.082, tx: W * 0.32, ty: H * 0.56 },
    { x: W * 0.305, y: H * 0.062, tx: W * 0.45, ty: H * 0.52 },
    { x: W * 0.695, y: H * 0.062, tx: W * 0.55, ty: H * 0.52 },
    { x: W * 0.895, y: H * 0.082, tx: W * 0.68, ty: H * 0.56 },
  ];

  for (let idx = 0; idx < towers.length; idx++) {
    const t = towers[idx];
    const flicker = 0.94 + Math.sin(time * 7.3 + idx * 2.1) * 0.035 + Math.sin(time * 17.1 + idx) * 0.025;
    const boost = 1 + goalFlash * 0.18;

    ctx.strokeStyle = '#1d2b44';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(t.x, H * 0.17);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    const beam = ctx.createLinearGradient(t.x, t.y, t.tx, t.ty);
    beam.addColorStop(0, `rgba(218, 240, 255, ${(0.20 * flicker * boost).toFixed(3)})`);
    beam.addColorStop(0.55, `rgba(182, 226, 255, ${(0.06 * flicker).toFixed(3)})`);
    beam.addColorStop(1, 'rgba(180, 224, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(t.x - 18, t.y + 4);
    ctx.lineTo(t.x + 18, t.y + 4);
    ctx.lineTo(t.tx + W * 0.145, t.ty);
    ctx.lineTo(t.tx - W * 0.145, t.ty);
    ctx.closePath();
    ctx.fill();

    const haloR = 68 * flicker * boost;
    const halo = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, haloR);
    halo.addColorStop(0, 'rgba(255, 253, 242, 0.96)');
    halo.addColorStop(0.28, 'rgba(190, 232, 255, 0.38)');
    halo.addColorStop(1, 'rgba(120, 190, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(t.x, t.y, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#edf7ff';
    ctx.fillRect(t.x - 18, t.y - 6, 36, 11);
    ctx.fillStyle = '#ffffff';
    for (let i = -12; i <= 12; i += 8) {
      ctx.fillRect(t.x + i - 2.2, t.y - 4, 4.4, 7);
    }
  }
}

function drawCrowdStands(ctx, cam, fans, time, goalFlash, scoringTeam, isFullTime) {
  const farL = worldToScreen(cam, -PITCH.halfW - 16, -PITCH.halfH - 4.5, 0);
  const standTop = farL.y - cam.height * 0.122;
  const standBot = farL.y + 6;
  const standH = standBot - standTop;

  const grad = ctx.createLinearGradient(0, standTop, 0, standBot);
  grad.addColorStop(0, '#070e1b');
  grad.addColorStop(0.45, '#101b2f');
  grad.addColorStop(1, '#1a2842');
  ctx.fillStyle = grad;
  ctx.fillRect(0, standTop, cam.width, standH);

  if (goalFlash > 0.05 && scoringTeam && TEAMS[scoringTeam]) {
    const teamCol = TEAMS[scoringTeam].primary;
    ctx.save();
    ctx.globalAlpha = (isFullTime ? 0.15 : 0.24) * goalFlash;
    ctx.fillStyle = teamCol;
    if (isFullTime) {
      const wx = scoringTeam === 'home' ? 0 : cam.width * 0.48;
      ctx.fillRect(wx, standTop, cam.width * 0.52, standH);
    } else {
      ctx.fillRect(0, standTop, cam.width, standH);
    }
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 7; r++) {
    const ry = standTop + 8 + r * ((standH - 12) / 7);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(cam.width, ry);
    ctx.stroke();
  }

  const rowStep = (standH - 14) / 7;
  const scorePalette = scoringTeam && TEAMS[scoringTeam] ? TEAMS[scoringTeam] : null;
  for (const f of fans) {
    const fx = farL.x * 0.25 + f.u * (cam.width - farL.x * 0.5);
    const depth = 0.78 + (f.row / 6) * 0.28;
    const sz = f.size * depth;
    const baseY = standTop + 12 + f.row * rowStep;

    const isGoalCheer = !isFullTime && goalFlash > 0.05 && (
      !scoringTeam || f.team === scoringTeam || (f.team === 'neutral' && ((f.row + Math.floor(f.u * 24)) % 2 === 0))
    );
    const isFtCheer = isFullTime && scoringTeam && f.team === scoringTeam;
    const isCheering = isGoalCheer || isFtCheer;

    const bounceAmp = isGoalCheer ? 9.5 * goalFlash : isFtCheer ? 5.2 : (goalFlash > 0.05 ? 2.0 * goalFlash : 1.0);
    const bounce = Math.abs(Math.sin(time * (f.speed + (isGoalCheer ? 8.2 : isFtCheer ? 5.5 : 0)) + f.phase)) * bounceAmp;
    const fy = baseY - bounce;

    if (isCheering && scorePalette) {
      const armCol = f.team === scoringTeam ? f.color : scorePalette.accent;
      ctx.strokeStyle = armCol;
      ctx.lineWidth = 2.0 * sz;
      ctx.lineCap = 'round';
      const wave = Math.sin(time * 12 + f.phase) * 1.8 * sz;
      ctx.beginPath();
      ctx.moveTo(fx - 3.3 * sz, fy - 1.2 * sz);
      ctx.lineTo(fx - 6.8 * sz + wave, fy - 9.2 * sz);
      ctx.moveTo(fx + 3.3 * sz, fy - 1.2 * sz);
      ctx.lineTo(fx + 6.8 * sz - wave, fy - 9.2 * sz);
      ctx.stroke();

      if (f.hasScarf) {
        ctx.strokeStyle = isFtCheer ? '#ffd54f' : scorePalette.secondary;
        ctx.lineWidth = 1.6 * sz;
        ctx.beginPath();
        ctx.moveTo(fx - 6.8 * sz + wave, fy - 9.2 * sz);
        ctx.quadraticCurveTo(fx, fy - 12.2 * sz - wave * 0.6, fx + 6.8 * sz - wave, fy - 9.2 * sz);
        ctx.stroke();
      }
    }

    ctx.fillStyle = isGoalCheer && f.team === 'neutral' && scorePalette ? scorePalette.primary : f.color;
    ctx.globalAlpha = 0.68 + (f.row / 6) * 0.32;
    ctx.beginPath();
    ctx.roundRect(fx - 3.9 * sz, fy - 2.8 * sz, 7.8 * sz, 7.0 * sz, 2.2 * sz);
    ctx.fill();

    ctx.fillStyle = f.skin;
    ctx.beginPath();
    ctx.arc(fx, fy - 4.9 * sz, 2.25 * sz, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const flashGate = isGoalCheer ? 0.72 : (goalFlash > 0.05 && !isFullTime ? 0.80 : isFtCheer ? 0.94 : 0.985);
    const sparkle = Math.sin(time * 13.7 + f.flashPhase) * Math.sin(time * 7.9 + f.phase * 3.1);
    if (sparkle > flashGate) {
      const strong = !isFullTime && goalFlash > 0.05;
      const r = strong ? (14 + (sparkle - flashGate) * 26) : (isFtCheer ? 9 : 6.2);
      const fl = ctx.createRadialGradient(fx, fy - 4, 0.5, fx, fy - 4, r);
      fl.addColorStop(0, 'rgba(255,255,255,1)');
      fl.addColorStop(0.35, isFtCheer ? 'rgba(255, 224, 120, 0.82)' : 'rgba(205, 244, 255, 0.85)');
      fl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.arc(fx, fy - 4, r, 0, Math.PI * 2);
      ctx.fill();
      if (strong || isFtCheer) {
        ctx.strokeStyle = isFtCheer ? 'rgba(255, 238, 170, 0.9)' : 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = strong ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.moveTo(fx - r * 0.9, fy - 4); ctx.lineTo(fx + r * 0.9, fy - 4);
        ctx.moveTo(fx, fy - 4 - r * 0.9); ctx.lineTo(fx, fy - 4 + r * 0.9);
        ctx.stroke();
      }
    }
  }
}

function drawAdBoards(ctx, cam) {
  const boardY = -PITCH.halfH - 2.6;
  const totalW = PITCH.halfW * 2 + 12;
  const segW = totalW / AD_BOARDS.length;
  const boardH = 2.6;

  for (let i = 0; i < AD_BOARDS.length; i++) {
    const b = AD_BOARDS[i];
    const x0 = -totalW * 0.5 + i * segW;
    const x1 = x0 + segW - 0.5;
    const bl = worldToScreen(cam, x0, boardY, 0);
    const br = worldToScreen(cam, x1, boardY, 0);
    const tl = worldToScreen(cam, x0, boardY, boardH);
    const tr = worldToScreen(cam, x1, boardY, boardH);

    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = b.accent;
    ctx.fillRect(tl.x, tl.y, tr.x - tl.x, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = b.fg;
    ctx.font = `700 ${Math.max(10, Math.round((tr.x - tl.x) * 0.082))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, (tl.x + br.x) * 0.5, (tl.y + br.y) * 0.5 + 1.5);
    ctx.restore();
  }
}

function drawTurfAndStripes(ctx, cam, time = 0) {
  const padX = 18;
  const padYFar = 2.6;
  const padYNear = 14;
  const aTL = worldToScreen(cam, -PITCH.halfW - padX, -PITCH.halfH - padYFar);
  const aTR = worldToScreen(cam, PITCH.halfW + padX, -PITCH.halfH - padYFar);
  const aBR = worldToScreen(cam, PITCH.halfW + padX, PITCH.halfH + padYNear);
  const aBL = worldToScreen(cam, -PITCH.halfW - padX, PITCH.halfH + padYNear);

  // Outer emerald apron
  const apron = ctx.createLinearGradient(0, aTL.y, 0, aBL.y);
  apron.addColorStop(0, '#0f381e');
  apron.addColorStop(0.5, '#144c27');
  apron.addColorStop(1, '#0c2f19');
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.moveTo(aTL.x, aTL.y);
  ctx.lineTo(aTR.x, aTR.y);
  ctx.lineTo(aBR.x, aBR.y);
  ctx.lineTo(aBL.x, aBL.y);
  ctx.closePath();
  ctx.fill();

  // Stronger alternating mowed grass stripes with subtle vertical depth shading
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  const darkStripe = ctx.createLinearGradient(0, aTL.y, 0, aBL.y);
  darkStripe.addColorStop(0, '#14622e');
  darkStripe.addColorStop(0.55, '#1b7a3a');
  darkStripe.addColorStop(1, '#176c32');

  const lightStripe = ctx.createLinearGradient(0, aTL.y, 0, aBL.y);
  lightStripe.addColorStop(0, '#238e44');
  lightStripe.addColorStop(0.55, '#2da854');
  lightStripe.addColorStop(1, '#269448');

  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    const x1 = x0 + stripeW;
    const tl = worldToScreen(cam, x0, -PITCH.halfH);
    const tr = worldToScreen(cam, x1, -PITCH.halfH);
    const br = worldToScreen(cam, x1, PITCH.halfH);
    const bl = worldToScreen(cam, x0, PITCH.halfH);

    ctx.fillStyle = i % 2 === 0 ? darkStripe : lightStripe;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
  }

  // Four overlapping elliptical floodlight pools of light on the grass
  const pools = [
    { wx: -34, wy: -6, rx: 0.28, ry: 0.22, a: 0.13 },
    { wx: -12, wy: 4, rx: 0.30, ry: 0.24, a: 0.14 },
    { wx: 12, wy: 4, rx: 0.30, ry: 0.24, a: 0.14 },
    { wx: 34, wy: -6, rx: 0.28, ry: 0.22, a: 0.13 },
  ];
  const flicker = 0.96 + Math.sin(time * 6.4) * 0.04;
  ctx.save();
  for (const pl of pools) {
    const sc = worldToScreen(cam, pl.wx, pl.wy);
    const rad = cam.width * pl.rx;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.scale(1, pl.ry / pl.rx);
    const g = ctx.createRadialGradient(0, 0, rad * 0.08, 0, 0, rad);
    g.addColorStop(0, `rgba(232, 255, 226, ${(pl.a * flicker).toFixed(3)})`);
    g.addColorStop(0.55, `rgba(200, 248, 212, ${(pl.a * 0.42 * flicker).toFixed(3)})`);
    g.addColorStop(1, 'rgba(200, 248, 212, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft stadium night vignette around outer apron and corners
  const c = worldToScreen(cam, 0, 2);
  const vig = ctx.createRadialGradient(c.x, c.y, cam.width * 0.24, c.x, c.y, cam.width * 0.62);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.68, 'rgba(3, 12, 22, 0.14)');
  vig.addColorStop(1, 'rgba(2, 8, 18, 0.50)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, aTL.y, cam.width, cam.height - aTL.y);
  ctx.restore();
}

function drawPitchMarkings(ctx, cam, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 250, 255, 0.92)';
  ctx.fillStyle = 'rgba(244, 250, 255, 0.95)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  const line = (x0, y0, x1, y1) => {
    const p0 = worldToScreen(cam, x0, y0);
    const p1 = worldToScreen(cam, x1, y1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  };

  const rect = (x0, y0, x1, y1) => {
    const p0 = worldToScreen(cam, x0, y0);
    const p1 = worldToScreen(cam, x1, y0);
    const p2 = worldToScreen(cam, x1, y1);
    const p3 = worldToScreen(cam, x0, y1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.stroke();
  };

  const arc = (cx, cy, r, a0, a1, steps = 28) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const p = worldToScreen(cam, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };

  const spot = (x, y, rad = 3.6) => {
    const p = worldToScreen(cam, x, y);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rad * p.scale, rad * 0.62 * p.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Outer pitch boundary & halfway line
  rect(-PITCH.halfW, -PITCH.halfH, PITCH.halfW, PITCH.halfH);
  line(0, -PITCH.halfH, 0, PITCH.halfH);
  arc(0, 0, PITCH.centreCircleR, 0, Math.PI * 2, 40);
  spot(0, 0, 4.2);

  // Left & right penalty areas, 6-yard boxes, penalty spots, penalty arcs
  for (const s of [-1, 1]) {
    const gx = s * PITCH.halfW;
    rect(gx, -PITCH.penaltyHalfY, gx - s * PITCH.penaltyW, PITCH.penaltyHalfY);
    rect(gx, -PITCH.sixYardHalfY, gx - s * PITCH.sixYardW, PITCH.sixYardHalfY);
    spot(s * PITCH.penaltySpotX, 0, 3.2);
    const arcCenter = s * PITCH.penaltySpotX;
    if (s === -1) arc(arcCenter, 0, 7.6, -0.78, 0.78, 18);
    else arc(arcCenter, 0, 7.6, Math.PI - 0.78, Math.PI + 0.78, 18);
  }

  // Corner arcs & waving corner flags
  arc(-PITCH.halfW, -PITCH.halfH, PITCH.cornerArcR, 0, Math.PI * 0.5, 10);
  arc(PITCH.halfW, -PITCH.halfH, PITCH.cornerArcR, Math.PI * 0.5, Math.PI, 10);
  arc(PITCH.halfW, PITCH.halfH, PITCH.cornerArcR, Math.PI, Math.PI * 1.5, 10);
  arc(-PITCH.halfW, PITCH.halfH, PITCH.cornerArcR, Math.PI * 1.5, Math.PI * 2, 10);

  for (const [fx, fy] of [
    [-PITCH.halfW, -PITCH.halfH], [PITCH.halfW, -PITCH.halfH],
    [-PITCH.halfW, PITCH.halfH], [PITCH.halfW, PITCH.halfH],
  ]) {
    const base = worldToScreen(cam, fx, fy, 0);
    const top = worldToScreen(cam, fx, fy, 2.3);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    const wave = Math.sin(time * 5 + fx) * 2.5;
    ctx.fillStyle = fx < 0 ? TEAMS.home.primary : TEAMS.away.primary;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + (fx < 0 ? 10 : -10), top.y + 3 + wave * 0.4);
    ctx.lineTo(top.x, top.y + 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawGoal(ctx, cam, side, bulge = 0, layer = 'both') {
  const gx = side * PITCH.halfW;
  const bx = side * (PITCH.halfW + PITCH.goalDepth + bulge * 4.4);
  const yFar = -PITCH.goalHalfY;
  const yNear = PITCH.goalHalfY;
  const h = PITCH.goalHeight;

  const flB = worldToScreen(cam, gx, yFar, 0);
  const flT = worldToScreen(cam, gx, yFar, h);
  const fnB = worldToScreen(cam, gx, yNear, 0);
  const fnT = worldToScreen(cam, gx, yNear, h);
  const blB = worldToScreen(cam, bx, yFar, 0);
  const blT = worldToScreen(cam, bx, yFar, h * 0.92);
  const bnB = worldToScreen(cam, bx, yNear, 0);
  const bnT = worldToScreen(cam, bx, yNear, h * 0.92);

  ctx.save();
  if (layer === 'back' || layer === 'both') {
    // Deep recessed turf shadow inside goal mouth
    const floorGrad = ctx.createLinearGradient(flB.x, flB.y, blB.x, blB.y);
    floorGrad.addColorStop(0, 'rgba(0, 10, 6, 0.22)');
    floorGrad.addColorStop(1, 'rgba(0, 10, 8, 0.46)');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(flB.x, flB.y);
    ctx.lineTo(blB.x, blB.y);
    ctx.lineTo(bnB.x, bnB.y);
    ctx.lineTo(fnB.x, fnB.y);
    ctx.closePath();
    ctx.fill();

    // Depth-shaded back net, far-side net, and floodlit roof net
    drawNetQuad(ctx, blT, bnT, bnB, blB, 8, 5, bulge, side * bulge * 24, 'back');
    drawNetQuad(ctx, flT, blT, blB, flB, 4, 5, bulge * 0.6, side * bulge * 10, 'back');
    drawNetQuad(ctx, flT, fnT, bnT, blT, 8, 3, bulge * 0.5, side * bulge * 10, 'roof');

    // Metallic depth-shaded back support stanchions
    ctx.strokeStyle = 'rgba(175, 198, 218, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(flB.x, flB.y); ctx.lineTo(blB.x, blB.y); ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(blB.x, blB.y); ctx.lineTo(blT.x, blT.y); ctx.lineTo(bnT.x, bnT.y);
    ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(flT.x, flT.y); ctx.lineTo(blT.x, blT.y);
    ctx.stroke();

    // Far post (slightly cooler/thinner for perspective depth)
    drawPost(ctx, flB, flT, 4.6, 0.88);
  }

  if (layer === 'front' || layer === 'both') {
    // Near-side net mesh (brighter floodlit foreground)
    drawNetQuad(ctx, fnT, bnT, bnB, fnB, 4, 5, bulge * 0.5, 0, 'front');
    ctx.strokeStyle = 'rgba(218, 234, 248, 0.84)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(fnB.x, fnB.y); ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(fnT.x, fnT.y); ctx.lineTo(bnT.x, bnT.y);
    ctx.stroke();

    // Front crossbar and near post with cylindrical shading
    drawPost(ctx, flT, fnT, 5.2, 1.0);
    drawPost(ctx, fnB, fnT, 5.8, 1.0);
  }
  ctx.restore();
}

function drawNetQuad(ctx, p0, p1, p2, p3, cols, rows, bulge, curveX = 0, shade = 'front') {
  const isBack = shade === 'back';
  const isRoof = shade === 'roof';
  const fillGrad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
  if (bulge > 0.1) {
    fillGrad.addColorStop(0, isRoof ? 'rgba(245, 252, 255, 0.40)' : 'rgba(232, 248, 255, 0.36)');
    fillGrad.addColorStop(1, 'rgba(130, 175, 205, 0.24)');
  } else {
    fillGrad.addColorStop(0, isRoof ? 'rgba(235, 248, 255, 0.22)' : isBack ? 'rgba(170, 205, 228, 0.14)' : 'rgba(225, 242, 255, 0.18)');
    fillGrad.addColorStop(1, isBack ? 'rgba(14, 34, 48, 0.24)' : 'rgba(40, 68, 86, 0.12)');
  }
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo((p0.x + p1.x) * 0.5 + curveX * 0.6, (p0.y + p1.y) * 0.5, p1.x, p1.y);
  ctx.quadraticCurveTo((p1.x + p2.x) * 0.5 + curveX, (p1.y + p2.y) * 0.5, p2.x, p2.y);
  ctx.quadraticCurveTo((p2.x + p3.x) * 0.5 + curveX * 0.6, (p2.y + p3.y) * 0.5, p3.x, p3.y);
  ctx.quadraticCurveTo((p3.x + p0.x) * 0.5 + curveX * 0.2, (p3.y + p0.y) * 0.5, p0.x, p0.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = bulge > 0.1
    ? 'rgba(255, 255, 255, 0.78)'
    : isBack ? 'rgba(198, 222, 240, 0.38)' : isRoof ? 'rgba(242, 250, 255, 0.54)' : 'rgba(236, 246, 255, 0.52)';
  ctx.lineWidth = bulge > 0.1 ? 1.4 : (isBack ? 0.95 : 1.1);
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  for (let i = 1; i < cols; i++) {
    const t = i / cols;
    const top = lerp(p0, p1, t);
    const bot = lerp(p3, p2, t);
    const midX = (top.x + bot.x) * 0.5 + curveX * Math.sin(t * Math.PI);
    const midY = (top.y + bot.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(midX, midY, bot.x, bot.y);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const t = j / rows;
    const left = lerp(p0, p3, t);
    const right = lerp(p1, p2, t);
    const midX = (left.x + right.x) * 0.5 + curveX * Math.sin(t * Math.PI);
    const midY = (left.y + right.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.quadraticCurveTo(midX, midY, right.x, right.y);
    ctx.stroke();
  }
}

function drawPost(ctx, a, b, width, brightness = 1) {
  ctx.lineCap = 'round';
  // Soft drop shadow behind cylindrical post
  ctx.strokeStyle = 'rgba(2, 10, 14, 0.44)';
  ctx.lineWidth = width + 2.4;
  ctx.beginPath();
  ctx.moveTo(a.x + 1.8, a.y + 2.0);
  ctx.lineTo(b.x + 1.8, b.y + 2.0);
  ctx.stroke();

  // Shaded underside / cylindrical metal core
  ctx.strokeStyle = brightness < 0.95 ? '#b9cadb' : '#c8daea';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // Bright floodlight specular highlight ridge along post face
  ctx.strokeStyle = brightness < 0.95 ? '#e6f2fc' : '#ffffff';
  ctx.lineWidth = Math.max(1.5, width * 0.46);
  ctx.beginPath();
  ctx.moveTo(a.x - 0.8, a.y - 0.6);
  ctx.lineTo(b.x - 0.8, b.y - 0.6);
  ctx.stroke();
}
