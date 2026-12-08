// Stadium backdrop, floodlights, animated crowd, ad boards, mowed pitch, markings, and 3D goals.

import { AD_BOARDS, PITCH, TEAMS } from './constants.js';
import { worldToScreen } from './camera.js';

export function createStadiumFans(rng) {
  const fans = [];
  const rows = 5;
  const cols = 58;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5 + (rng() - 0.5) * 0.45) / cols;
      const isHome = u < 0.48 ? rng() < 0.78 : u > 0.52 ? rng() < 0.16 : rng() < 0.5;
      const neutral = rng() < 0.28;
      let color = '#2a3952';
      if (!neutral) {
        if (isHome) color = rng() < 0.65 ? TEAMS.home.primary : TEAMS.home.secondary;
        else color = rng() < 0.68 ? TEAMS.away.primary : '#ffb35c';
      } else if (rng() < 0.4) {
        color = '#425573';
      }
      const fanTeam = neutral ? 'neutral' : (isHome ? 'home' : 'away');
      fans.push({
        u,
        row: r,
        phase: rng() * Math.PI * 2,
        speed: 1.8 + rng() * 2.4,
        color,
        team: fanTeam,
        skin: rng() < 0.5 ? '#d9a482' : '#8d5b3e',
        flashPhase: rng() * 100,
      });
    }
  }
  return fans;
}

export function drawStadiumAndPitch(ctx, cam, fans, time, goalFlash = 0, scoringTeam = null) {
  const { width: W, height: H } = cam;
  drawNightSkyAndLights(ctx, W, H, time);
  drawCrowdStands(ctx, cam, fans, time, goalFlash, scoringTeam);
  drawAdBoards(ctx, cam);
  drawTurfAndStripes(ctx, cam);
  drawPitchMarkings(ctx, cam, time);
}

function drawNightSkyAndLights(ctx, W, H, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
  sky.addColorStop(0, '#050a14');
  sky.addColorStop(0.55, '#0b1830');
  sky.addColorStop(1, '#11223b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Dark stadium rim canopy behind upper stands
  ctx.fillStyle = '#091120';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.12);
  ctx.quadraticCurveTo(W * 0.5, H * 0.06, W, H * 0.12);
  ctx.lineTo(W, H * 0.34);
  ctx.lineTo(0, H * 0.34);
  ctx.closePath();
  ctx.fill();

  // Four floodlight pylons + volumetric light beams
  const towers = [
    { x: W * 0.11, y: H * 0.085, tx: W * 0.34, ty: H * 0.56 },
    { x: W * 0.31, y: H * 0.065, tx: W * 0.46, ty: H * 0.52 },
    { x: W * 0.69, y: H * 0.065, tx: W * 0.54, ty: H * 0.52 },
    { x: W * 0.89, y: H * 0.085, tx: W * 0.66, ty: H * 0.56 },
  ];

  for (const t of towers) {
    // Pylon mast
    ctx.strokeStyle = '#1e2c44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(t.x, H * 0.17);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    // Volumetric cone
    const beam = ctx.createLinearGradient(t.x, t.y, t.tx, t.ty);
    beam.addColorStop(0, 'rgba(210, 236, 255, 0.17)');
    beam.addColorStop(0.55, 'rgba(180, 224, 255, 0.05)');
    beam.addColorStop(1, 'rgba(180, 224, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(t.x - 16, t.y + 4);
    ctx.lineTo(t.x + 16, t.y + 4);
    ctx.lineTo(t.tx + W * 0.14, t.ty);
    ctx.lineTo(t.tx - W * 0.14, t.ty);
    ctx.closePath();
    ctx.fill();

    // Lamp bank halo
    const pulse = 0.94 + Math.sin(time * 2.1 + t.x) * 0.04;
    const halo = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 62 * pulse);
    halo.addColorStop(0, 'rgba(255, 252, 238, 0.92)');
    halo.addColorStop(0.28, 'rgba(185, 228, 255, 0.35)');
    halo.addColorStop(1, 'rgba(120, 190, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 62 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Lamp housing + LED dots
    ctx.fillStyle = '#e8f5ff';
    ctx.fillRect(t.x - 17, t.y - 6, 34, 11);
    ctx.fillStyle = '#ffffff';
    for (let i = -12; i <= 12; i += 8) {
      ctx.fillRect(t.x + i - 2, t.y - 4, 4, 7);
    }
  }
}

function drawCrowdStands(ctx, cam, fans, time, goalFlash, scoringTeam) {
  const farL = worldToScreen(cam, -PITCH.halfW - 16, -PITCH.halfH - 4.5, 0);
  const standTop = farL.y - cam.height * 0.118;
  const standBot = farL.y + 6;

  // Terraced dark stand background
  const grad = ctx.createLinearGradient(0, standTop, 0, standBot);
  grad.addColorStop(0, '#0a1220');
  grad.addColorStop(0.5, '#121d31');
  grad.addColorStop(1, '#19263d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, standTop, cam.width, standBot - standTop);

  // Subtle team-coloured glow wash across stands during a goal
  if (goalFlash > 0.05 && scoringTeam && TEAMS[scoringTeam]) {
    const teamCol = TEAMS[scoringTeam].primary;
    ctx.save();
    ctx.globalAlpha = 0.22 * goalFlash;
    ctx.fillStyle = teamCol;
    ctx.fillRect(0, standTop, cam.width, standBot - standTop);
    ctx.restore();
  }

  // Subtle horizontal concrete step lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 5; r++) {
    const ry = standTop + 10 + r * ((standBot - standTop - 12) / 5);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(cam.width, ry);
    ctx.stroke();
  }

  // Animated fans (scoring team fans jump high with arms raised in celebration)
  const rowStep = (standBot - standTop - 16) / 5;
  const scorePalette = scoringTeam && TEAMS[scoringTeam] ? TEAMS[scoringTeam] : null;
  for (const f of fans) {
    const fx = farL.x * 0.35 + f.u * (cam.width - farL.x * 0.7);
    const baseY = standTop + 15 + f.row * rowStep;
    const isCheering = goalFlash > 0.05 && (
      !scoringTeam || f.team === scoringTeam || (f.team === 'neutral' && ((f.row + Math.floor(f.u * 20)) % 2 === 0))
    );
    const bounceAmp = isCheering ? 8.2 * goalFlash : (goalFlash > 0.05 ? 2.0 * goalFlash : 1.1);
    const bounce = Math.abs(Math.sin(time * (f.speed + (isCheering ? 7.5 : goalFlash * 4)) + f.phase)) * bounceAmp;
    const fy = baseY - bounce;

    // Raised arms & waving scarves in scoring team colour when cheering a goal
    if (isCheering && scorePalette) {
      const armCol = f.team === scoringTeam ? f.color : scorePalette.accent;
      ctx.strokeStyle = armCol;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      const wave = Math.sin(time * 11 + f.phase) * 1.6;
      ctx.beginPath();
      ctx.moveTo(fx - 3.6, fy - 1.5);
      ctx.lineTo(fx - 7.0 + wave, fy - 9.2);
      ctx.moveTo(fx + 3.6, fy - 1.5);
      ctx.lineTo(fx + 7.0 - wave, fy - 9.2);
      ctx.stroke();
    }

    ctx.fillStyle = isCheering && f.team === 'neutral' && scorePalette ? scorePalette.primary : f.color;
    ctx.beginPath();
    ctx.roundRect(fx - 4.2, fy - 3, 8.4, 7.5, 2.5);
    ctx.fill();

    ctx.fillStyle = f.skin;
    ctx.beginPath();
    ctx.arc(fx, fy - 5.2, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Camera flash shimmer in crowd
    const flashGate = goalFlash > 0.05 ? 0.68 : 0.992;
    const sparkle = Math.sin(time * 13 + f.flashPhase) * Math.sin(time * 7.3 + f.phase * 3);
    if (sparkle > flashGate) {
      const r = goalFlash > 0.05 ? 16 : 5.5;
      const fl = ctx.createRadialGradient(fx, fy - 4, 0.6, fx, fy - 4, r);
      fl.addColorStop(0, 'rgba(255,255,255,1)');
      fl.addColorStop(0.38, 'rgba(205,242,255,0.8)');
      fl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.arc(fx, fy - 4, r, 0, Math.PI * 2);
      ctx.fill();
      if (goalFlash > 0.05) {
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fx - r * 0.85, fy - 4); ctx.lineTo(fx + r * 0.85, fy - 4);
        ctx.moveTo(fx, fy - 4 - r * 0.85); ctx.lineTo(fx, fy - 4 + r * 0.85);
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

function drawTurfAndStripes(ctx, cam) {
  const padX = 18;
  const padYFar = 2.6;
  const padYNear = 14;
  const aTL = worldToScreen(cam, -PITCH.halfW - padX, -PITCH.halfH - padYFar);
  const aTR = worldToScreen(cam, PITCH.halfW + padX, -PITCH.halfH - padYFar);
  const aBR = worldToScreen(cam, PITCH.halfW + padX, PITCH.halfH + padYNear);
  const aBL = worldToScreen(cam, -PITCH.halfW - padX, PITCH.halfH + padYNear);

  // Outer emerald apron
  const apron = ctx.createLinearGradient(0, aTL.y, 0, aBL.y);
  apron.addColorStop(0, '#134424');
  apron.addColorStop(0.5, '#19582e');
  apron.addColorStop(1, '#123d21');
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.moveTo(aTL.x, aTL.y);
  ctx.lineTo(aTR.x, aTR.y);
  ctx.lineTo(aBR.x, aBR.y);
  ctx.lineTo(aBL.x, aBL.y);
  ctx.closePath();
  ctx.fill();

  // Alternating mowed grass stripes inside the playing pitch
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    const x1 = x0 + stripeW;
    const tl = worldToScreen(cam, x0, -PITCH.halfH);
    const tr = worldToScreen(cam, x1, -PITCH.halfH);
    const br = worldToScreen(cam, x1, PITCH.halfH);
    const bl = worldToScreen(cam, x0, PITCH.halfH);

    ctx.fillStyle = i % 2 === 0 ? '#1f7b3c' : '#268f46';
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
  }

  // Floodlight illumination glow over the central turf
  const c = worldToScreen(cam, 0, 0);
  const sheen = ctx.createRadialGradient(c.x, c.y, 40, c.x, c.y, cam.width * 0.48);
  sheen.addColorStop(0, 'rgba(215, 255, 225, 0.14)');
  sheen.addColorStop(0.65, 'rgba(180, 240, 200, 0.04)');
  sheen.addColorStop(1, 'rgba(0, 14, 24, 0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, aTL.y, cam.width, cam.height - aTL.y);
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
    // Subtle turf shadow inside goal
    ctx.fillStyle = 'rgba(0, 12, 8, 0.28)';
    ctx.beginPath();
    ctx.moveTo(flB.x, flB.y);
    ctx.lineTo(blB.x, blB.y);
    ctx.lineTo(bnB.x, bnB.y);
    ctx.lineTo(fnB.x, fnB.y);
    ctx.closePath();
    ctx.fill();

    // Back net & far-side net mesh (dramatic curved billow when bulging)
    drawNetQuad(ctx, blT, bnT, bnB, blB, 7, 5, bulge, side * bulge * 22);
    drawNetQuad(ctx, flT, blT, blB, flB, 4, 5, bulge * 0.6, side * bulge * 10);
    drawNetQuad(ctx, flT, fnT, bnT, blT, 7, 3, bulge * 0.5, side * bulge * 10);

    // Back support frame
    ctx.strokeStyle = 'rgba(215, 228, 240, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(flB.x, flB.y); ctx.lineTo(blB.x, blB.y); ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(blB.x, blB.y); ctx.lineTo(blT.x, blT.y); ctx.lineTo(bnT.x, bnT.y);
    ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(flT.x, flT.y); ctx.lineTo(blT.x, blT.y);
    ctx.stroke();

    // Far post
    drawPost(ctx, flB, flT, 4.4);
  }

  if (layer === 'front' || layer === 'both') {
    // Near-side net mesh
    drawNetQuad(ctx, fnT, bnT, bnB, fnB, 4, 5, bulge * 0.5);
    ctx.strokeStyle = 'rgba(220, 232, 244, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fnB.x, fnB.y); ctx.lineTo(bnB.x, bnB.y);
    ctx.moveTo(fnT.x, fnT.y); ctx.lineTo(bnT.x, bnT.y);
    ctx.stroke();

    // Front crossbar and near post
    drawPost(ctx, flT, fnT, 4.8);
    drawPost(ctx, fnB, fnT, 5.2);
  }
  ctx.restore();
}

function drawNetQuad(ctx, p0, p1, p2, p3, cols, rows, bulge, curveX = 0) {
  ctx.fillStyle = bulge > 0.1 ? 'rgba(235, 248, 255, 0.34)' : 'rgba(225, 240, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo((p0.x + p1.x) * 0.5 + curveX * 0.6, (p0.y + p1.y) * 0.5, p1.x, p1.y);
  ctx.quadraticCurveTo((p1.x + p2.x) * 0.5 + curveX, (p1.y + p2.y) * 0.5, p2.x, p2.y);
  ctx.quadraticCurveTo((p2.x + p3.x) * 0.5 + curveX * 0.6, (p2.y + p3.y) * 0.5, p3.x, p3.y);
  ctx.quadraticCurveTo((p3.x + p0.x) * 0.5 + curveX * 0.2, (p3.y + p0.y) * 0.5, p0.x, p0.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = bulge > 0.1 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(240, 248, 255, 0.44)';
  ctx.lineWidth = bulge > 0.1 ? 1.4 : 1;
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

function drawPost(ctx, a, b, width) {
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = width + 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x + 1.5, a.y + 1.5);
  ctx.lineTo(b.x + 1.5, b.y + 1.5);
  ctx.stroke();

  ctx.strokeStyle = '#f6fbff';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}
