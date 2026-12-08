// 3D striped mowed grass pitch with crisp white markings, corner flags, and bulging-net 3D goals.

import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './constants.js';

const APRON_W = 160;
const APRON_H = 108;
const GOAL_VIS_H = 7.2;

export function createPitch3D(scene, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  // Mowed turf + white pitch markings texture + subtle stripe roughness sheen
  const turfTex = createPitchTexture(maxAniso);
  const roughTex = createPitchRoughnessTexture(maxAniso);
  const turfGeo = new THREE.PlaneGeometry(APRON_W, APRON_H);
  const turfMat = new THREE.MeshStandardMaterial({
    map: turfTex,
    roughnessMap: roughTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const turf = new THREE.Mesh(turfGeo, turfMat);
  turf.rotation.x = -Math.PI / 2;
  turf.receiveShadow = true;
  group.add(turf);

  // Subtle dark outer stadium floor beneath stands
  const outerGeo = new THREE.PlaneGeometry(340, 260);
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x0b1524, roughness: 0.95 });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.06;
  group.add(outer);

  // Corner flags
  addCornerFlags(group);

  // Two 3D goals with dynamic back-net meshes
  const netTex = createNetTexture(maxAniso);
  const leftGoal = buildGoal(-1, netTex);
  const rightGoal = buildGoal(1, netTex);
  group.add(leftGoal.group);
  group.add(rightGoal.group);

  scene.add(group);
  return { group, leftGoal, rightGoal };
}

export function updatePitch3D(pitch3d, ball, time) {
  applyNetBulge(pitch3d.leftGoal, ball.netBulgeLeft, -1, ball.y, ball.z, time);
  applyNetBulge(pitch3d.rightGoal, ball.netBulgeRight, 1, ball.y, ball.z, time);
}

function createPitchTexture(maxAniso) {
  const W = 3072;
  const H = 2048;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  const wx = (x) => ((x + APRON_W * 0.5) / APRON_W) * W;
  const wy = (y) => ((y + APRON_H * 0.5) / APRON_H) * H;
  const sx = (dx) => (dx / APRON_W) * W;
  const sy = (dy) => (dy / APRON_H) * H;

  // Rich dark stadium perimeter turf apron
  ctx.fillStyle = '#093d1b';
  ctx.fillRect(0, 0, W, H);

  // Playable pitch mowed vertical stripes (12 deep saturated stadium greens with clear contrast)
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? '#0d6327' : '#1b8a3b';
    ctx.fillRect(wx(x0), wy(-PITCH.halfH), sx(stripeW) + 1.5, sy(PITCH.halfH * 2));
  }

  // Subtle checker + diagonal cross-cut mow pattern inside the pitch
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx(-PITCH.halfW), wy(-PITCH.halfH), sx(PITCH.halfW * 2), sy(PITCH.halfH * 2));
  ctx.clip();

  const rows = 8;
  const rowH = (PITCH.halfH * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < stripes; i++) {
      if ((r + i) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      } else {
        ctx.fillStyle = 'rgba(0, 18, 6, 0.055)';
      }
      ctx.fillRect(wx(-PITCH.halfW + i * stripeW), wy(-PITCH.halfH + r * rowH), sx(stripeW) + 1, sy(rowH) + 1);
    }
  }

  // Faint diagonal mower pass lines for broadcast turf texture
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.024)';
  ctx.lineWidth = sx(1.6);
  for (let d = -PITCH.halfW - PITCH.halfH; d <= PITCH.halfW + PITCH.halfH; d += 5.2) {
    ctx.beginPath();
    ctx.moveTo(wx(d), wy(-PITCH.halfH));
    ctx.lineTo(wx(d + PITCH.halfH * 1.4), wy(PITCH.halfH));
    ctx.stroke();
  }
  ctx.restore();

  // Deep stadium edge vignette (keeps center lush and saturated without washing out grass)
  const pool = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.14, W * 0.5, H * 0.5, W * 0.52);
  pool.addColorStop(0, 'rgba(30, 140, 55, 0.05)');
  pool.addColorStop(0.68, 'rgba(0, 18, 8, 0.04)');
  pool.addColorStop(1, 'rgba(0, 10, 18, 0.36)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  // Crisp bright pure white pitch markings
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(9.5, sx(0.54));
  ctx.lineJoin = 'miter';

  // Outer pitch boundary
  ctx.strokeRect(wx(-PITCH.halfW), wy(-PITCH.halfH), sx(PITCH.halfW * 2), sy(PITCH.halfH * 2));

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(wx(0), wy(-PITCH.halfH));
  ctx.lineTo(wx(0), wy(PITCH.halfH));
  ctx.stroke();

  // Centre circle & centre spot
  ctx.beginPath();
  ctx.ellipse(wx(0), wy(0), sx(PITCH.centreCircleR), sy(PITCH.centreCircleR), 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(wx(0), wy(0), sx(0.72), 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty areas, 6-yard boxes, penalty spots, and arcs
  for (const s of [-1, 1]) {
    const goalX = s * PITCH.halfW;
    const penX = s > 0 ? goalX - PITCH.penaltyW : goalX;
    ctx.strokeRect(wx(penX), wy(-PITCH.penaltyHalfY), sx(PITCH.penaltyW), sy(PITCH.penaltyHalfY * 2));

    const sixX = s > 0 ? goalX - PITCH.sixYardW : goalX;
    ctx.strokeRect(wx(sixX), wy(-PITCH.sixYardHalfY), sx(PITCH.sixYardW), sy(PITCH.sixYardHalfY * 2));

    const spotX = s * PITCH.penaltySpotX;
    ctx.beginPath();
    ctx.arc(wx(spotX), wy(0), sx(0.62), 0, Math.PI * 2);
    ctx.fill();

    // Penalty arc outside the box
    const boxEdgeX = s * (PITCH.halfW - PITCH.penaltyW);
    const dx = Math.abs(boxEdgeX - spotX);
    const arcR = PITCH.centreCircleR;
    if (dx < arcR) {
      const a = Math.acos(dx / arcR);
      ctx.beginPath();
      if (s < 0) ctx.ellipse(wx(spotX), wy(0), sx(arcR), sy(arcR), 0, -a, a);
      else ctx.ellipse(wx(spotX), wy(0), sx(arcR), sy(arcR), 0, Math.PI - a, Math.PI + a);
      ctx.stroke();
    }
  }

  // Corner arcs
  const corners = [
    [-PITCH.halfW, -PITCH.halfH, 0, Math.PI * 0.5],
    [PITCH.halfW, -PITCH.halfH, Math.PI * 0.5, Math.PI],
    [PITCH.halfW, PITCH.halfH, Math.PI, Math.PI * 1.5],
    [-PITCH.halfW, PITCH.halfH, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.ellipse(wx(cx), wy(cy), sx(PITCH.cornerArcR), sy(PITCH.cornerArcR), 0, a0, a1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPitchRoughnessTexture(maxAniso) {
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, 0, W, H);

  const wx = (x) => ((x + APRON_W * 0.5) / APRON_W) * W;
  const wy = (y) => ((y + APRON_H * 0.5) / APRON_H) * H;
  const sx = (dx) => (dx / APRON_W) * W;
  const sy = (dy) => (dy / APRON_H) * H;

  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#a8a8a8';
    ctx.fillRect(wx(x0), wy(-PITCH.halfH), sx(stripeW) + 1, sy(PITCH.halfH * 2));
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = maxAniso;
  return tex;
}

function createNetTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Crisp bright white mesh grid so the goal net pops clearly against dark stands
  ctx.fillStyle = 'rgba(240, 249, 255, 0.14)';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.lineWidth = 9;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildGoal(side, baseNetTex) {
  const g = new THREE.Group();
  const gx = side * PITCH.halfW;
  const W = PITCH.goalHalfY * 2;
  const H = GOAL_VIS_H;
  const D = PITCH.goalDepth;
  const r = 0.36;

  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.1,
    emissive: 0xcce8ff,
    emissiveIntensity: 0.52,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const backBarMat = new THREE.MeshStandardMaterial({
    color: 0xe8f2ff,
    roughness: 0.35,
    metalness: 0.18,
    emissive: 0x3b5068,
    emissiveIntensity: 0.35,
  });

  // Left & right goalposts with subtle stadium-floodlight glow halo
  const postGeo = new THREE.CylinderGeometry(r, r, H, 12);
  const postGlowGeo = new THREE.CylinderGeometry(r * 1.85, r * 1.85, H + 0.3, 10);
  for (const sy of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(gx, H * 0.5, sy * PITCH.goalHalfY);
    post.castShadow = true;
    g.add(post);

    const postGlow = new THREE.Mesh(postGlowGeo, glowMat);
    postGlow.position.set(gx, H * 0.5, sy * PITCH.goalHalfY);
    g.add(postGlow);

    // Top depth bar & back vertical stanchion
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, D, 8), backBarMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(gx + side * D * 0.5, H, sy * PITCH.goalHalfY);
    g.add(topBar);

    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, H, 8), backBarMat);
    backPost.position.set(gx + side * D, H * 0.5, sy * PITCH.goalHalfY);
    g.add(backPost);

    const botBar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, D, 8), backBarMat);
    botBar.rotation.z = Math.PI / 2;
    botBar.position.set(gx + side * D * 0.5, 0.18, sy * PITCH.goalHalfY);
    g.add(botBar);
  }

  // Crossbar + glow halo & back base bar
  const crossGeo = new THREE.CylinderGeometry(r, r, W + r * 2, 12);
  const crossbar = new THREE.Mesh(crossGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(gx, H, 0);
  crossbar.castShadow = true;
  g.add(crossbar);

  const crossGlow = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.85, r * 1.85, W + r * 3, 10), glowMat);
  crossGlow.rotation.x = Math.PI / 2;
  crossGlow.position.set(gx, H, 0);
  g.add(crossGlow);

  const backTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, W, 8), backBarMat);
  backTop.rotation.x = Math.PI / 2;
  backTop.position.set(gx + side * D, H, 0);
  g.add(backTop);

  const backBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, W, 8), backBarMat);
  backBot.rotation.x = Math.PI / 2;
  backBot.position.set(gx + side * D, 0.16, 0);
  g.add(backBot);

  // Back net mesh with fine subdivs for dramatic live bulge/ripple animation
  const backTex = baseNetTex.clone();
  backTex.needsUpdate = true;
  backTex.repeat.set(4.5, 2.0);
  const netMat = new THREE.MeshBasicMaterial({
    map: backTex,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const backGeo = new THREE.PlaneGeometry(W, H, 22, 10);
  const backNet = new THREE.Mesh(backGeo, netMat);
  backNet.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  backNet.position.set(gx + side * D, H * 0.5, 0);
  g.add(backNet);

  // Top & side nets
  const sideTex = baseNetTex.clone();
  sideTex.needsUpdate = true;
  sideTex.repeat.set(1.5, 2.0);
  const sideMat = new THREE.MeshBasicMaterial({
    map: sideTex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const sy of [-1, 1]) {
    const sNet = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
    sNet.position.set(gx + side * D * 0.5, H * 0.5, sy * PITCH.goalHalfY);
    g.add(sNet);
  }
  const topTex = baseNetTex.clone();
  topTex.needsUpdate = true;
  topTex.repeat.set(1.5, 4.5);
  const topGeo = new THREE.PlaneGeometry(D, W, 6, 18);
  const topNet = new THREE.Mesh(
    topGeo,
    new THREE.MeshBasicMaterial({ map: topTex, transparent: true, opacity: 0.84, side: THREE.DoubleSide, depthWrite: false }),
  );
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(gx + side * D * 0.5, H, 0);
  g.add(topNet);

  const basePositions = new Float32Array(backGeo.attributes.position.array);
  const topBasePositions = new Float32Array(topGeo.attributes.position.array);
  return { group: g, backGeo, basePositions, topGeo, topBasePositions };
}

function applyNetBulge(goal, bulge, side, impactY, impactZ, time) {
  const pos = goal.backGeo.attributes.position;
  const base = goal.basePositions;
  const W = PITCH.goalHalfY * 2;
  const H = GOAL_VIS_H;
  const D = PITCH.goalDepth;

  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    let bz = 0;
    if (bulge > 0.01) {
      const worldZ = side > 0 ? bx : -bx;
      const worldY = by + H * 0.5;
      const dist = Math.hypot(worldZ - impactY, worldY - Math.min(H - 0.5, Math.max(0.5, impactZ)));
      const falloff = Math.exp(-(dist * dist) / 14);
      const edgeMask = Math.cos((bx / (W * 0.5)) * Math.PI * 0.46) * Math.cos((by / (H * 0.5)) * Math.PI * 0.44);
      const ripple = 1 + Math.sin(time * 22 - dist * 1.3) * 0.14;
      // Local -Z pushes outward away from the pitch into a visible pocket behind the ball
      bz = -bulge * 6.2 * Math.max(0, edgeMask) * (0.28 + 0.72 * falloff) * ripple;
    }
    pos.setZ(i, bz);
  }
  pos.needsUpdate = true;

  // Billow the top net gently upward & outward near the back edge to match the back-net pocket
  const tPos = goal.topGeo.attributes.position;
  const tBase = goal.topBasePositions;
  for (let i = 0; i < tPos.count; i++) {
    const lx = tBase[i * 3];
    const ly = tBase[i * 3 + 1];
    let dx = 0;
    let dz = 0;
    if (bulge > 0.01) {
      const backFrac = side > 0 ? (lx + D * 0.5) / D : (D * 0.5 - lx) / D;
      const worldZ = -ly;
      const lateral = Math.exp(-((worldZ - impactY) * (worldZ - impactY)) / 24);
      const sideMask = Math.cos((ly / (W * 0.5)) * Math.PI * 0.46);
      const curve = Math.max(0, sideMask) * backFrac * backFrac;
      dx = side * bulge * 2.4 * curve * (0.35 + 0.65 * lateral);
      dz = bulge * 1.15 * Math.sin(backFrac * Math.PI) * Math.max(0, sideMask) * (0.4 + 0.6 * lateral);
    }
    tPos.setX(i, lx + dx);
    tPos.setZ(i, dz);
  }
  tPos.needsUpdate = true;
}

function addCornerFlags(group) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.35 });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.0, 8);
  const flagGeo = new THREE.PlaneGeometry(1.4, 0.85);
  const corners = [
    [-PITCH.halfW, -PITCH.halfH, 0x1ea7fd],
    [-PITCH.halfW, PITCH.halfH, 0x1ea7fd],
    [PITCH.halfW, -PITCH.halfH, 0xff6422],
    [PITCH.halfW, PITCH.halfH, 0xff6422],
  ];
  for (const [cx, cz, col] of corners) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(cx, 1.5, cz);
    group.add(pole);
    const flag = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    flag.position.set(cx + (cx < 0 ? 0.7 : -0.7), 2.55, cz);
    group.add(flag);
  }
}
