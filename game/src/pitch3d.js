// 3D striped mowed grass pitch with crisp white markings, corner flags, and bulging-net 3D goals.

import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './constants.js';

const APRON_W = 160;
const APRON_H = 108;
const GOAL_VIS_H = 7.2;

export function createPitch3D(scene, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  // Mowed turf + procedural grass grain/wear + white markings + floodlight satin sheen
  const turfTex = createPitchTexture(maxAniso);
  const roughTex = createPitchRoughnessTexture(maxAniso);
  const bumpTex = createPitchBumpTexture(maxAniso);
  const turfGeo = new THREE.PlaneGeometry(APRON_W, APRON_H);
  const turfMat = new THREE.MeshStandardMaterial({
    map: turfTex,
    roughnessMap: roughTex,
    bumpMap: bumpTex,
    bumpScale: 0.04,
    roughness: 0.94,
    metalness: 0.05,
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

  const rng = createSeededRng(20260716);

  // Rich dark stadium perimeter turf apron with mowed perimeter collar
  ctx.fillStyle = '#143f18';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1b5320';
  ctx.fillRect(wx(-PITCH.halfW - 3.2), wy(-PITCH.halfH - 2.6), sx((PITCH.halfW + 3.2) * 2), sy((PITCH.halfH + 2.6) * 2));

  // Playable pitch crisp mowed stripes (12 lush natural stadium greens)
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? '#195c1e' : '#2c7d29';
    ctx.fillRect(wx(x0), wy(-PITCH.halfH), sx(stripeW) + 1.5, sy(PITCH.halfH * 2));
  }

  // Cross-mow checker pattern + directional mower roller micro-streaks inside pitch
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx(-PITCH.halfW), wy(-PITCH.halfH), sx(PITCH.halfW * 2), sy(PITCH.halfH * 2));
  ctx.clip();

  const rows = 8;
  const rowH = (PITCH.halfH * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = (r + i) % 2 === 0 ? 'rgba(186, 236, 102, 0.068)' : 'rgba(6, 26, 8, 0.075)';
      ctx.fillRect(wx(-PITCH.halfW + i * stripeW), wy(-PITCH.halfH + r * rowH), sx(stripeW) + 1, sy(rowH) + 1);
    }
  }

  // Subtle mower seam accents & directional mower brush streaks (lengthwise + crosswise)
  ctx.lineWidth = Math.max(1.5, sx(0.1));
  for (let i = 1; i < stripes; i++) {
    const xEdge = wx(-PITCH.halfW + i * stripeW);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(8, 34, 10, 0.14)' : 'rgba(195, 240, 120, 0.10)';
    ctx.beginPath(); ctx.moveTo(xEdge, wy(-PITCH.halfH)); ctx.lineTo(xEdge, wy(PITCH.halfH)); ctx.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const vertical = i < 240;
    const x = wx(-PITCH.halfW + rng() * PITCH.halfW * 2);
    const y = wy(-PITCH.halfH + rng() * PITCH.halfH * 2);
    const len = vertical ? sy(4 + rng() * 14) : sx(5 + rng() * 16);
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(205, 245, 130, 0.032)' : 'rgba(5, 24, 7, 0.038)';
    ctx.lineWidth = 1.4 + rng() * 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(vertical ? x : x + len, vertical ? y + len : y); ctx.stroke();
  }
  ctx.restore();

  // Macro organic chlorophyll variation so turf never reads flat or tiled
  for (let i = 0; i < 110; i++) {
    const cx = rng() * W, cy = rng() * H, rx = 55 + rng() * 150, ry = 35 + rng() * 95;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    grad.addColorStop(0, rng() > 0.48 ? 'rgba(130, 178, 56, 0.042)' : 'rgba(6, 38, 12, 0.048)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // Fine procedural grass-blade / tuft grain & directional micro-fibers across full turf
  const grainTile = createGrassGrainTile(256, 918273);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Realistic match wear & scuffing at goalmouths, penalty spots, and centre spot
  drawWearPatches(ctx, wx, wy, sx, sy, createSeededRng(44109), false);

  // Deep stadium edge vignette (keeps center lush and rich without washing out grass)
  const pool = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.16, W * 0.5, H * 0.5, W * 0.54);
  pool.addColorStop(0, 'rgba(60, 138, 42, 0.05)');
  pool.addColorStop(0.68, 'rgba(0, 18, 8, 0.04)');
  pool.addColorStop(1, 'rgba(0, 10, 18, 0.34)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  // Crisp bright pure white pitch markings with subtle turf-edge contrast shadow
  ctx.save();
  ctx.shadowColor = 'rgba(4, 24, 8, 0.42)';
  ctx.shadowBlur = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(10.0, sx(0.56));
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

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
  ctx.ellipse(wx(0), wy(0), sx(0.72), sy(0.72), 0, 0, Math.PI * 2);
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
    ctx.ellipse(wx(spotX), wy(0), sx(0.62), sy(0.62), 0, 0, Math.PI * 2);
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
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPitchRoughnessTexture(maxAniso) {
  const W = 1536;
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#eaeaea';
  ctx.fillRect(0, 0, W, H);

  const wx = (x) => ((x + APRON_W * 0.5) / APRON_W) * W;
  const wy = (y) => ((y + APRON_H * 0.5) / APRON_H) * H;
  const sx = (dx) => (dx / APRON_W) * W;
  const sy = (dy) => (dy / APRON_H) * H;

  // Alternating mowed stripes: velvety dark bands vs satin floodlight-catching light bands
  const stripes = 12;
  const stripeW = (PITCH.halfW * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? '#e6e6e6' : '#bcbcbc';
    ctx.fillRect(wx(x0), wy(-PITCH.halfH), sx(stripeW) + 1, sy(PITCH.halfH * 2));
  }

  // Cross-mow checker specular sheen modulation
  const rows = 8;
  const rowH = (PITCH.halfH * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = (r + i) % 2 === 0 ? 'rgba(0, 0, 0, 0.055)' : 'rgba(255, 255, 255, 0.055)';
      ctx.fillRect(wx(-PITCH.halfW + i * stripeW), wy(-PITCH.halfH + r * rowH), sx(stripeW) + 1, sy(rowH) + 1);
    }
  }

  // Subtle fibrous grass-blade roughness grain so floodlight sheen shimmers organically
  const grainTile = createGrassGrainTile(256, 331907);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Worn goalmouths, penalty spots, and centre spot are drier/more matte than lush blades
  drawWearPatches(ctx, wx, wy, sx, sy, createSeededRng(44109), true);

  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = maxAniso;
  return tex;
}

function createPitchBumpTexture(maxAniso) {
  const cv = createGrassGrainTile(512, 774123);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 11);
  tex.anisotropy = maxAniso;
  return tex;
}

function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGrassGrainTile(size, seed) {
  const rng = createSeededRng(seed);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');

  // Seamless per-pixel grass tuft grain centered at neutral 128
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(76, Math.min(182, Math.round(128 + (rng() + rng() - 1) * 28)));
    d[i] = Math.max(70, v - 3);
    d[i + 1] = Math.min(190, v + 4);
    d[i + 2] = Math.max(66, v - 7);
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Soft seamless meso-tuft clusters (survive wide broadcast mipmapping)
  for (let i = 0, n = Math.round((size * size) / 420); i < n; i++) {
    const x = rng() * size, y = rng() * size, r = 2.2 + rng() * 5.2;
    ctx.fillStyle = rng() > 0.48 ? 'rgba(196, 212, 168, 0.15)' : 'rgba(54, 72, 48, 0.16)';
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
      ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Crisp wrapped directional micro-fibers (grass blades aligned subtly along mowing axes)
  ctx.lineCap = 'round';
  for (let i = 0, n = Math.round((size * size) / 28); i < n; i++) {
    const x = rng() * size, y = rng() * size;
    const ang = (rng() < 0.32 ? 0 : Math.PI * 0.5) + (rng() - 0.5) * 0.55;
    const len = 2.8 + rng() * 5.8, dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    ctx.strokeStyle = rng() > 0.47 ? 'rgba(214, 232, 178, 0.28)' : 'rgba(38, 56, 36, 0.28)';
    ctx.lineWidth = 0.8 + rng() * 0.9;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const x0 = x + ox, y0 = y + oy;
      if (x0 < -len || x0 > size + len || y0 < -len || y0 > size + len) continue;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx, y0 + dy); ctx.stroke();
    }
  }
  return cv;
}

function drawWearPatches(ctx, wx, wy, sx, sy, rng, isRough) {
  const paintEllipse = (cx, cy, rx, ry, innerCol, midCol) => {
    const prx = sx(rx), pry = sy(ry);
    ctx.save(); ctx.translate(wx(cx), wy(cy)); ctx.scale(1, pry / prx);
    const g = ctx.createRadialGradient(0, 0, prx * 0.08, 0, 0, prx);
    g.addColorStop(0, innerCol); g.addColorStop(0.55, midCol); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, prx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  const paintScuffs = (cx, cy, rx, ry, count, strength) => {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, dist = Math.sqrt(rng());
      ctx.save();
      ctx.translate(wx(cx + Math.cos(a) * rx * dist), wy(cy + Math.sin(a) * ry * dist));
      ctx.rotate(rng() * Math.PI);
      ctx.fillStyle = isRough
        ? `rgba(252, 252, 252, ${(0.24 * strength).toFixed(3)})`
        : rng() > 0.42
          ? `rgba(148, 134, 78, ${(0.28 * strength).toFixed(3)})`
          : `rgba(82, 66, 38, ${(0.26 * strength).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(0, 0, sx(0.18 + rng() * 0.46), sy(0.09 + rng() * 0.22), 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  };

  // Both goalmouths (six-yard box / keeper area) and penalty spots
  for (const s of [-1, 1]) {
    const gx = s * (PITCH.halfW - 2.2), px = s * PITCH.penaltySpotX;
    paintEllipse(gx, 0, 4.4, 6.4,
      isRough ? 'rgba(255, 255, 255, 0.72)' : 'rgba(122, 102, 62, 0.30)',
      isRough ? 'rgba(248, 248, 248, 0.36)' : 'rgba(136, 126, 70, 0.16)');
    paintEllipse(s * (PITCH.halfW - 4.8), 0, 2.8, 4.2,
      isRough ? 'rgba(252, 252, 252, 0.42)' : 'rgba(134, 124, 68, 0.18)',
      isRough ? 'rgba(246, 246, 246, 0.18)' : 'rgba(120, 114, 62, 0.08)');
    paintScuffs(gx, 0, 3.8, 5.6, 52, 1.0);
    paintEllipse(px, 0, 2.6, 2.2,
      isRough ? 'rgba(254, 254, 254, 0.56)' : 'rgba(130, 118, 66, 0.24)',
      isRough ? 'rgba(248, 248, 248, 0.24)' : 'rgba(128, 120, 66, 0.10)');
    paintScuffs(px, 0, 2.2, 1.8, 16, 0.82);
  }

  // Centre spot / kickoff hub wear
  paintEllipse(0, 0, 3.8, 3.2,
    isRough ? 'rgba(252, 252, 252, 0.48)' : 'rgba(126, 118, 66, 0.20)',
    isRough ? 'rgba(246, 246, 246, 0.20)' : 'rgba(118, 114, 62, 0.09)');
  paintScuffs(0, 0, 3.2, 2.7, 22, 0.72);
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
