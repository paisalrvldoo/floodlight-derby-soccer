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

  // Rich stadium perimeter turf apron
  ctx.fillStyle = '#13572a';
  ctx.fillRect(0, 0, W, H);

  // Playable pitch mowed vertical stripes (12 alternating vibrant greens)
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? '#1d8a3f' : '#2aa650';
    ctx.fillRect(wx(x0), wy(-PITCH.halfH), sx(stripeW) + 1.5, sy(PITCH.halfH * 2));
  }

  // Subtle horizontal cross-cut mow sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  const rows = 6;
  const rowH = (PITCH.halfH * 2) / rows;
  for (let r = 0; r < rows; r += 2) {
    ctx.fillRect(wx(-PITCH.halfW), wy(-PITCH.halfH + r * rowH), sx(PITCH.halfW * 2), sy(rowH));
  }

  // Warm overhead floodlight pool across the playing surface
  const pool = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.06, W * 0.5, H * 0.5, W * 0.46);
  pool.addColorStop(0, 'rgba(232, 255, 214, 0.16)');
  pool.addColorStop(0.65, 'rgba(185, 244, 200, 0.05)');
  pool.addColorStop(1, 'rgba(0, 14, 24, 0.26)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  // Crisp bright white pitch markings
  ctx.strokeStyle = 'rgba(252, 254, 255, 0.98)';
  ctx.fillStyle = 'rgba(252, 254, 255, 0.98)';
  ctx.lineWidth = Math.max(8, sx(0.46));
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
  ctx.fillStyle = 'rgba(235, 246, 255, 0.16)';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(252, 254, 255, 0.94)';
  ctx.lineWidth = 7;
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
  const r = 0.3;

  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.18,
    emissive: 0x1a2634,
    emissiveIntensity: 0.35,
  });
  const backBarMat = new THREE.MeshStandardMaterial({ color: 0xd0dceb, roughness: 0.45, metalness: 0.25 });

  // Left & right goalposts
  const postGeo = new THREE.CylinderGeometry(r, r, H, 12);
  for (const sy of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(gx, H * 0.5, sy * PITCH.goalHalfY);
    post.castShadow = true;
    g.add(post);

    // Top depth bar & back vertical stanchion
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, D, 8), backBarMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(gx + side * D * 0.5, H, sy * PITCH.goalHalfY);
    g.add(topBar);

    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, H, 8), backBarMat);
    backPost.position.set(gx + side * D, H * 0.5, sy * PITCH.goalHalfY);
    g.add(backPost);

    const botBar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, D, 8), backBarMat);
    botBar.rotation.z = Math.PI / 2;
    botBar.position.set(gx + side * D * 0.5, 0.16, sy * PITCH.goalHalfY);
    g.add(botBar);
  }

  // Crossbar & back base bar
  const crossGeo = new THREE.CylinderGeometry(r, r, W + r * 2, 12);
  const crossbar = new THREE.Mesh(crossGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(gx, H, 0);
  crossbar.castShadow = true;
  g.add(crossbar);

  const backTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, W, 8), backBarMat);
  backTop.rotation.x = Math.PI / 2;
  backTop.position.set(gx + side * D, H, 0);
  g.add(backTop);

  const backBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, W, 8), backBarMat);
  backBot.rotation.x = Math.PI / 2;
  backBot.position.set(gx + side * D, 0.16, 0);
  g.add(backBot);

  // Back net mesh with subdivs for live bulge/ripple animation
  const backTex = baseNetTex.clone();
  backTex.needsUpdate = true;
  backTex.repeat.set(4.5, 2.0);
  const netMat = new THREE.MeshBasicMaterial({
    map: backTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const backGeo = new THREE.PlaneGeometry(W, H, 14, 7);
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
    opacity: 0.85,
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
  const topNet = new THREE.Mesh(
    new THREE.PlaneGeometry(D, W),
    new THREE.MeshBasicMaterial({ map: topTex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
  );
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(gx + side * D * 0.5, H, 0);
  g.add(topNet);

  const basePositions = new Float32Array(backGeo.attributes.position.array);
  return { group: g, backGeo, basePositions };
}

function applyNetBulge(goal, bulge, side, impactY, impactZ, time) {
  const pos = goal.backGeo.attributes.position;
  const base = goal.basePositions;
  const W = PITCH.goalHalfY * 2;
  const H = GOAL_VIS_H;

  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    let bz = 0;
    if (bulge > 0.01) {
      const worldZ = side > 0 ? bx : -bx;
      const worldY = by + H * 0.5;
      const dist = Math.hypot(worldZ - impactY, worldY - Math.min(H - 0.5, Math.max(0.5, impactZ)));
      const falloff = Math.exp(-(dist * dist) / 22);
      const edgeMask = Math.cos((bx / (W * 0.5)) * Math.PI * 0.48) * Math.cos((by / (H * 0.5)) * Math.PI * 0.48);
      const ripple = 1 + Math.sin(time * 24 - dist * 1.4) * 0.16;
      // Local -Z pushes outward away from the pitch for both left & right rotated planes
      bz = -bulge * 3.8 * Math.max(0, edgeMask) * (0.38 + 0.62 * falloff) * ripple;
    }
    pos.setZ(i, bz);
  }
  pos.needsUpdate = true;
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
