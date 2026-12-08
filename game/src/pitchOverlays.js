// On-pitch tactical and action overlays: pass-lane preview, power-shot arc & badge, dust puffs, aim reticle.

import { worldToScreen } from './camera.js';

export function updateDustPuffs(puffs, players, dt, rng) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const d = puffs[i];
    d.life -= dt;
    if (d.life <= 0) {
      puffs.splice(i, 1);
      continue;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.r += dt * 4.2;
  }

  for (const p of players) {
    if (!p.sprinting) continue;
    if (rng() < dt * 18) {
      const backX = -Math.cos(p.facing) * (1.2 + rng() * 1.1);
      const backY = -Math.sin(p.facing) * (1.2 + rng() * 1.1);
      puffs.push({
        x: p.x + backX + (rng() - 0.5) * 0.9,
        y: p.y + backY + (rng() - 0.5) * 0.9,
        vx: -p.vx * 0.14 + (rng() - 0.5) * 2,
        vy: -p.vy * 0.14 + (rng() - 0.5) * 2,
        r: 4.5 + rng() * 3.5,
        life: 0.36,
        maxLife: 0.36,
      });
    }
  }
}

export function drawDustPuffs(ctx, cam, puffs) {
  if (!puffs || puffs.length === 0) return;
  ctx.save();
  for (const d of puffs) {
    const pos = worldToScreen(cam, d.x, d.y, 0.25);
    const s = pos.scale * (cam.height / 800);
    const alpha = Math.max(0, Math.min(1, d.life / d.maxLife)) * 0.58;
    ctx.fillStyle = `rgba(232, 245, 224, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, d.r * s * 1.25, d.r * s * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPassLane(ctx, cam, from, to) {
  if (!from || !to) return;
  const a = worldToScreen(cam, from.x, from.y, 0.15);
  const b = worldToScreen(cam, to.x, to.y, 0.15);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 12) return;

  ctx.save();
  // Soft cyan broadcast tactical corridor glow
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.24)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // Crisp inner dashed pass lane
  ctx.strokeStyle = 'rgba(220, 254, 255, 0.95)';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([11, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Directional flow chevrons along the pass corridor
  const ang = Math.atan2(dy, dx);
  ctx.strokeStyle = 'rgba(130, 248, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  for (const frac of [0.28, 0.56, 0.80]) {
    const cx = a.x + dx * frac;
    const cy = a.y + dy * frac;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang - 0.65) * 9, cy - Math.sin(ang - 0.65) * 9);
    ctx.lineTo(cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4);
    ctx.lineTo(cx - Math.cos(ang + 0.65) * 9, cy - Math.sin(ang + 0.65) * 9);
    ctx.stroke();
  }

  // Arrowhead pointing into the receiver's run
  const tipX = b.x - Math.cos(ang) * 16;
  const tipY = b.y - Math.sin(ang) * 16;
  ctx.fillStyle = '#8ef8ff';
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(ang) * 11, tipY + Math.sin(ang) * 11);
  ctx.lineTo(tipX - Math.cos(ang - 0.55) * 12, tipY - Math.sin(ang - 0.55) * 12);
  ctx.lineTo(tipX - Math.cos(ang + 0.55) * 12, tipY - Math.sin(ang + 0.55) * 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawAimReticle(ctx, cam, worldPos) {
  if (!worldPos) return;
  const p = worldToScreen(cam, worldPos.x, worldPos.y, 0.1);
  const s = p.scale * (cam.height / 800);
  const rx = 15 * s;
  const ry = 8.5 * s;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Four cardinal crosshair ticks
  ctx.beginPath();
  ctx.moveTo(-rx - 6 * s, 0); ctx.lineTo(-rx + 4 * s, 0);
  ctx.moveTo(rx - 4 * s, 0); ctx.lineTo(rx + 6 * s, 0);
  ctx.moveTo(0, -ry - 4 * s); ctx.lineTo(0, -ry + 3 * s);
  ctx.moveTo(0, ry - 3 * s); ctx.lineTo(0, ry + 4 * s);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPowerShotArc(ctx, cam, arc) {
  if (!arc || !arc.points || arc.points.length < 2) return;
  const pts = arc.points.map((pt) => worldToScreen(cam, pt.x, pt.y, pt.z));

  ctx.save();
  // Warm golden glow along the rising shot trajectory
  ctx.strokeStyle = 'rgba(255, 200, 56, 0.34)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Crisp dotted rising trajectory arc toward the top corner
  ctx.strokeStyle = 'rgba(255, 244, 178, 0.96)';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);

  // Bright target ring at the top-corner destination
  const end = pts[pts.length - 1];
  const g = ctx.createRadialGradient(end.x, end.y, 1, end.x, end.y, 14);
  g.addColorStop(0, 'rgba(255, 248, 190, 0.95)');
  g.addColorStop(1, 'rgba(255, 160, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(end.x, end.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPowerShotBadge(ctx, cam, arc) {
  if (!arc || !arc.labelWorld) return;
  const lp = worldToScreen(cam, arc.labelWorld.x, arc.labelWorld.y, arc.labelWorld.z);
  const pw = 112;
  const ph = 25;
  ctx.save();
  ctx.translate(lp.x, lp.y);
  ctx.rotate(-0.07);
  ctx.shadowColor = 'rgba(255, 140, 30, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(10, 17, 30, 0.94)';
  ctx.strokeStyle = '#ffcf48';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 12.5);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffe585';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POWER SHOT', 0, 0.5);
  ctx.restore();
}
