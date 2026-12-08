// 3D confetti & firework burst particles, crowd flash surge, and broadcast GOAL! banner.

import * as THREE from '../vendor/three.module.min.js';
import { PITCH, TEAMS } from './constants.js';

const MAX_PARTICLES = 180;
const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

export function createGoalCelebration(scene) {
  const geo = new THREE.PlaneGeometry(0.95, 0.55);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
  mesh.count = 0;
  mesh.frustumCulled = false;
  if (scene) scene.add(mesh);

  return {
    active: false,
    timer: 0,
    teamId: 'home',
    scorerNumber: 9,
    scorerName: 'KOVIC',
    flashIntensity: 0,
    particles: [],
    mesh,
  };
}

export function triggerGoalCelebration(cel, teamId, scorer, _cam, goalSide, rng) {
  const team = TEAMS[teamId] || TEAMS.home;
  cel.active = true;
  cel.timer = 2.8;
  cel.teamId = teamId;
  cel.scorerNumber = scorer?.number ?? 9;
  cel.scorerName = scorer?.name ?? (teamId === 'home' ? 'KOVIC' : 'ROUX');
  cel.flashIntensity = 1.0;
  cel.particles.length = 0;

  const palette = [team.primary, team.accent, '#ffffff', '#ffd54f'];
  const gx = goalSide * (PITCH.halfW + 3.5);

  // 3D confetti fountain behind the scoring goal + stadium canopy shower
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const isGoalBurst = i < 100;
    const angle = rng() * Math.PI * 2;
    const horiz = isGoalBurst ? 6 + rng() * 18 : 2 + rng() * 6;
    const p = {
      x: isGoalBurst ? gx + (rng() - 0.5) * 8 : (rng() - 0.5) * 110,
      y: isGoalBurst ? 3.5 + rng() * 6 : 16 + rng() * 14,
      z: isGoalBurst ? (rng() - 0.5) * 18 : -36 + rng() * 44,
      vx: isGoalBurst ? Math.cos(angle) * horiz - goalSide * 3 : (rng() - 0.5) * 7,
      vy: isGoalBurst ? 11 + rng() * 18 : -2 - rng() * 5,
      vz: isGoalBurst ? Math.sin(angle) * horiz : (rng() - 0.5) * 6,
      rx: rng() * Math.PI * 2,
      ry: rng() * Math.PI * 2,
      rz: rng() * Math.PI * 2,
      vrx: (rng() - 0.5) * 10,
      vry: (rng() - 0.5) * 10,
      scale: isGoalBurst ? 0.9 + rng() * 0.9 : 1.0 + rng() * 0.85,
      color: palette[Math.floor(rng() * palette.length)],
      life: 1.8 + rng() * 1.6,
    };
    cel.particles.push(p);
    cel.mesh.setColorAt(i, _col.set(p.color));
  }
  if (cel.mesh.instanceColor) cel.mesh.instanceColor.needsUpdate = true;
  syncParticlesMesh(cel);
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

  const drag = Math.pow(0.96, dt * 60);
  for (let i = cel.particles.length - 1; i >= 0; i--) {
    const p = cel.particles[i];
    p.life -= dt;
    if (p.life <= 0 || p.y < 0.15) {
      cel.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vx *= drag;
    p.vz *= drag;
    p.vy = Math.max(-7.5, p.vy - 16 * dt);
    p.rx += p.vrx * dt;
    p.ry += p.vry * dt;
  }

  syncParticlesMesh(cel);
}

function syncParticlesMesh(cel) {
  const n = Math.min(MAX_PARTICLES, cel.particles.length);
  cel.mesh.count = n;
  for (let i = 0; i < n; i++) {
    const p = cel.particles[i];
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(p.rx, p.ry, p.rz);
    const fade = Math.min(1, p.life / 0.5);
    _dummy.scale.setScalar(p.scale * fade);
    _dummy.updateMatrix();
    cel.mesh.setMatrixAt(i, _dummy.matrix);
    cel.mesh.setColorAt(i, _col.set(p.color));
  }
  cel.mesh.instanceMatrix.needsUpdate = true;
  if (cel.mesh.instanceColor) cel.mesh.instanceColor.needsUpdate = true;
}

export function drawGoalCelebration(ctx, width, _height, cel) {
  if (!cel.active) return;

  const team = TEAMS[cel.teamId] || TEAMS.home;
  const bw = Math.min(410, width * 0.36);
  const bh = 84;
  const bx = (width - bw) * 0.5;
  const by = 18;

  ctx.save();
  ctx.shadowColor = team.primary;
  ctx.shadowBlur = 26;
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  grad.addColorStop(0, '#0a2548');
  grad.addColorStop(0.5, team.primary);
  grad.addColorStop(1, '#0a2548');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 13);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.68)';
  ctx.lineWidth = 4.5;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('GOAL!', width * 0.5, by + 33);
  ctx.fillText('GOAL!', width * 0.5, by + 33);

  ctx.fillStyle = '#ffd54f';
  ctx.font = '800 14.5px system-ui, sans-serif';
  ctx.fillText(`${team.name}  ·  #${cel.scorerNumber} ${cel.scorerName}`, width * 0.5, by + 66);
  ctx.restore();
}
