// 3D soccer ball mesh with classic pentagon texture, grass shadow, and glowing shot/pass trail.

import * as THREE from '../vendor/three.module.min.js';

const BALL_VIS_R = 1.48;
const MAX_TRAIL = 16;

export function createBall3D(scene) {
  const group = new THREE.Group();

  const tex = createBallTexture();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_VIS_R, 20, 16),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.32,
      metalness: 0.06,
      emissive: 0x222936,
      emissiveIntensity: 0.25,
    }),
  );
  sphere.castShadow = true;
  group.add(sphere);

  // Separated ground shadow on grass so airborne shots read clearly
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(BALL_VIS_R * 1.15, 16),
    new THREE.MeshBasicMaterial({ color: 0x031108, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // Pooled 3D trail beads behind fast shots and passes
  const trailGeo = new THREE.SphereGeometry(1, 8, 8);
  const trailBeads = [];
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
  }

  scene.add(group);
  return { group, sphere, shadow, trailBeads };
}

export function syncBall3D(ball3d, ball) {
  ball3d.sphere.position.set(ball.x, BALL_VIS_R + ball.z, ball.y);
  ball3d.sphere.rotation.set(ball.rot * 0.7, ball.rot * 0.45, -ball.rot * 0.9);

  // Scale & soften ground shadow with ball altitude
  const shrink = Math.max(0.48, 1 - ball.z * 0.055);
  ball3d.shadow.position.set(ball.x, 0.05, ball.y);
  ball3d.shadow.scale.set(shrink, shrink, 1);
  ball3d.shadow.material.opacity = Math.max(0.2, 0.54 - ball.z * 0.035);

  const len = Math.min(MAX_TRAIL, ball.trail.length);
  const color = new THREE.Color(ball.trailColor || '#7ce0ff');
  for (let i = 0; i < MAX_TRAIL; i++) {
    const bead = ball3d.trailBeads[i];
    if (i < len) {
      const pt = ball.trail[ball.trail.length - len + i];
      const t = (i + 1) / (len + 1);
      const rad = BALL_VIS_R * (0.28 + t * 0.56);
      bead.visible = true;
      bead.position.set(pt.x, BALL_VIS_R * 0.9 + pt.z, pt.y);
      bead.scale.setScalar(rad);
      bead.material.color.copy(color);
      bead.material.opacity = t * 0.62;
    } else {
      bead.visible = false;
    }
  }
}

function createBallTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d');

  // Crisp pure white base leather
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle seam lines
  ctx.strokeStyle = '#c4cfdc';
  ctx.lineWidth = 3;
  for (let y = 32; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Classic dark pentagon panels distributed across the sphere
  ctx.fillStyle = '#151b26';
  const rows = [
    { y: 26, count: 5, offset: 0, r: 22 },
    { y: 92, count: 5, offset: 51, r: 26 },
    { y: 164, count: 5, offset: 0, r: 26 },
    { y: 230, count: 5, offset: 51, r: 22 },
  ];
  for (const row of rows) {
    const step = 512 / row.count;
    for (let i = 0; i < row.count; i++) {
      const cx = (i * step + row.offset) % 512;
      drawPentagon(ctx, cx, row.y, row.r);
      if (cx < row.r) drawPentagon(ctx, cx + 512, row.y, row.r);
      if (cx > 512 - row.r) drawPentagon(ctx, cx - 512, row.y, row.r);
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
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
