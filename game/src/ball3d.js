// 3D soccer ball mesh with classic pentagon texture, grass shadow, and glowing shot/pass trail.

import * as THREE from '../vendor/three.module.min.js';

const BALL_VIS_R = 2.04;
const MAX_TRAIL = 22;

export function createBall3D(scene, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  const tex = createBallTexture(maxAniso);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_VIS_R, 24, 18),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.26,
      metalness: 0.04,
      emissive: 0x3a4352,
      emissiveIntensity: 0.34,
    }),
  );
  sphere.castShadow = true;
  group.add(sphere);

  // Subtle bright rim-outline shell so the ball reads sharply against turf and white nets
  const rimShell = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_VIS_R * 1.11, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfffbe0,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  sphere.add(rimShell);

  // Clear dark ground shadow directly on grass under the ball so airborne shots pop
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(BALL_VIS_R * 1.38, 24),
    new THREE.MeshBasicMaterial({ color: 0x010904, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  group.add(shadow);

  // Pooled 3D trail beads + additive glow halos behind fast shots and passes
  const trailGeo = new THREE.SphereGeometry(1, 10, 10);
  const trailBeads = [];
  const trailHalos = [];
  for (let i = 0; i < MAX_TRAIL; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7ce0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const bead = new THREE.Mesh(trailGeo, mat);
    bead.visible = false;
    group.add(bead);
    trailBeads.push(bead);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff5c0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(trailGeo, haloMat);
    halo.visible = false;
    group.add(halo);
    trailHalos.push(halo);
  }

  scene.add(group);
  return { group, sphere, shadow, trailBeads, trailHalos };
}

export function syncBall3D(ball3d, ball) {
  ball3d.sphere.position.set(ball.x, BALL_VIS_R + ball.z, ball.y);
  ball3d.sphere.rotation.set(ball.rot * 0.7, ball.rot * 0.45, -ball.rot * 0.9);

  // Keep ground shadow unmistakable under high airborne power shots
  const shrink = Math.max(0.68, 1 - ball.z * 0.036);
  ball3d.shadow.position.set(ball.x, 0.06, ball.y);
  ball3d.shadow.scale.set(shrink, shrink, 1);
  ball3d.shadow.material.opacity = Math.max(0.46, 0.74 - ball.z * 0.028);

  const len = Math.min(MAX_TRAIL, ball.trail.length);
  const color = new THREE.Color(ball.trailColor || '#7ce0ff');
  const coreColor = color.clone().lerp(new THREE.Color(0xffffff), 0.35);
  const bx = ball.x;
  const by = BALL_VIS_R + ball.z;
  const bz = ball.y;
  for (let i = 0; i < MAX_TRAIL; i++) {
    const bead = ball3d.trailBeads[i];
    const halo = ball3d.trailHalos[i];
    if (i < len) {
      const pt = ball.trail[ball.trail.length - len + i];
      const py = BALL_VIS_R * 0.96 + pt.z;
      const distToBall = Math.hypot(pt.x - bx, py - by, pt.y - bz);
      // Stop trail cleanly behind the ball so its pentagon pattern is never washed out
      if (distToBall < BALL_VIS_R * 1.15) {
        bead.visible = false;
        halo.visible = false;
        continue;
      }
      const t = (i + 1) / (len + 1);
      const rad = BALL_VIS_R * (0.18 + t * 0.42);

      bead.visible = true;
      bead.position.set(pt.x, py, pt.y);
      bead.scale.setScalar(rad);
      bead.material.color.copy(t > 0.65 ? coreColor : color);
      bead.material.opacity = 0.14 + t * 0.54;

      halo.visible = true;
      halo.position.set(pt.x, py, pt.y);
      halo.scale.setScalar(rad * 1.48);
      halo.material.color.copy(color);
      halo.material.opacity = t * 0.18;
    } else {
      bead.visible = false;
      halo.visible = false;
    }
  }
}

function createBallTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const ctx = cv.getContext('2d');

  // Crisp pure white base leather
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle seam lines
  ctx.strokeStyle = '#becad9';
  ctx.lineWidth = 5;
  for (let y = 64; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Classic dark pentagon panels distributed across the sphere
  ctx.fillStyle = '#111722';
  const rows = [
    { y: 52, count: 5, offset: 0, r: 46 },
    { y: 184, count: 5, offset: 102, r: 54 },
    { y: 328, count: 5, offset: 0, r: 54 },
    { y: 460, count: 5, offset: 102, r: 46 },
  ];
  for (const row of rows) {
    const step = 1024 / row.count;
    for (let i = 0; i < row.count; i++) {
      const cx = (i * step + row.offset) % 1024;
      drawPentagon(ctx, cx, row.y, row.r);
      if (cx < row.r) drawPentagon(ctx, cx + 1024, row.y, row.r);
      if (cx > 1024 - row.r) drawPentagon(ctx, cx - 1024, row.y, row.r);
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function drawPentagon(ctx, cx, cy, rad) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
