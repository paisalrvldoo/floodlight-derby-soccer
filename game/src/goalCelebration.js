// Goal celebration: confetti/firework bursts, crowd camera-flash surge, and broadcast GOAL! banner.

import { TEAMS } from './constants.js';
import { worldToScreen } from './camera.js';

export function createGoalCelebration() {
  return {
    active: false,
    timer: 0,
    teamId: 'home',
    scorerNumber: 9,
    scorerName: 'KOVIC',
    flashIntensity: 0,
    particles: [],
  };
}

export function triggerGoalCelebration(cel, teamId, scorer, cam, goalSide, rng) {
  const team = TEAMS[teamId] || TEAMS.home;
  cel.active = true;
  cel.timer = 2.8;
  cel.teamId = teamId;
  cel.scorerNumber = scorer?.number ?? 9;
  cel.scorerName = scorer?.name ?? (teamId === 'home' ? 'KOVIC' : 'ROUX');
  cel.flashIntensity = 1.0;
  cel.particles.length = 0;

  const palette = [team.primary, team.accent, '#ffffff', '#ffd54f'];
  const goalPos = worldToScreen(cam, goalSide * 54, 0, 3);

  // Firework burst behind the scoring goal + stadium confetti rain
  for (let i = 0; i < 110; i++) {
    const isFirework = i < 48;
    const angle = rng() * Math.PI * 2;
    const speed = isFirework ? 110 + rng() * 240 : 40 + rng() * 140;
    cel.particles.push({
      x: isFirework ? goalPos.x + (rng() - 0.5) * 80 : cam.width * (0.12 + rng() * 0.76),
      y: isFirework ? goalPos.y - 25 + (rng() - 0.5) * 40 : cam.height * (0.08 + rng() * 0.24),
      vx: isFirework ? Math.cos(angle) * speed : (rng() - 0.5) * 90,
      vy: isFirework ? Math.sin(angle) * speed - 70 : -30 - rng() * 90,
      size: isFirework ? 3.5 + rng() * 4 : 5 + rng() * 6,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 10,
      color: palette[Math.floor(rng() * palette.length)],
      kind: isFirework ? 'spark' : 'confetti',
      life: 1.4 + rng() * 1.6,
      maxLife: 3.0,
    });
  }
}

export function updateGoalCelebration(cel, dt) {
  if (!cel.active && cel.particles.length === 0) return;

  if (cel.active) {
    cel.timer = Math.max(0, cel.timer - dt);
    cel.flashIntensity = Math.min(1, cel.timer / 1.4);
    if (cel.timer <= 0) cel.active = false;
  } else {
    cel.flashIntensity = Math.max(0, cel.flashIntensity - dt * 1.5);
  }

  for (let i = cel.particles.length - 1; i >= 0; i--) {
    const p = cel.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      cel.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === 'spark' ? 230 : 120) * dt;
    p.vx *= Math.pow(0.98, dt * 60);
    p.rot += p.vrot * dt;
  }
}

export function drawGoalCelebration(ctx, width, height, cel) {
  if (!cel.active && cel.particles.length === 0) return;

  ctx.save();
  // Confetti & firework sparks
  for (const p of cel.particles) {
    const alpha = Math.max(0, Math.min(1, p.life / 0.8));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.kind === 'spark') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Broadcast GOAL! banner placed cleanly below top scoreboard without covering pitch goals
  if (cel.active) {
    const team = TEAMS[cel.teamId] || TEAMS.home;
    const bw = Math.min(460, width * 0.42);
    const bh = 88;
    const bx = (width - bw) * 0.5;
    const by = 78;

    ctx.shadowColor = team.primary;
    ctx.shadowBlur = 24;
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    grad.addColorStop(0, 'rgba(9, 17, 32, 0.94)');
    grad.addColorStop(0.5, team.trim);
    grad.addColorStop(1, 'rgba(9, 17, 32, 0.94)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = team.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Big GOAL! typography
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 5;
    ctx.font = '900 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('GOAL!', width * 0.5, by + 35);
    ctx.fillText('GOAL!', width * 0.5, by + 35);

    // Scorer badge strip
    ctx.fillStyle = '#ffd54f';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`${team.name}  ·  #${cel.scorerNumber} ${cel.scorerName}`, width * 0.5, by + 70);
  }
  ctx.restore();
}
