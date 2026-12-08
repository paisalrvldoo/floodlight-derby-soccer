// 3D grand stadium coordinator: curved multi-tier stands, video screen, 2x crowd, ad boards, and flashes.

import * as THREE from '../vendor/three.module.min.js';
import { AD_BOARDS, PITCH } from './constants.js';
import {
  buildAtmosphericHaze,
  buildGrandFloodlights,
  buildGrandStands,
  createStarGlowTexture,
} from './stadiumStands3d.js';
import { buildGrandCrowd, updateGrandCrowd } from './stadiumCrowd3d.js';
import { createStadiumScreen3D, updateStadiumScreen3D } from './stadiumScreen3d.js';

export function createStadium3D(scene, rng, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  buildGrandStands(group);
  buildAdBoards(group, maxAniso);
  const floodlights = buildGrandFloodlights(group);
  buildAtmosphericHaze(group);
  const screen = createStadiumScreen3D(group, maxAniso);
  const crowd = buildGrandCrowd(group, rng, maxAniso);
  const flashes = buildStandFlashes(group, rng);

  scene.add(group);
  return { group, crowd, flashes, floodlights, screen };
}

export function updateStadium3D(stadium, time, celebration, clock) {
  const { crowd, flashes, screen } = stadium;
  const active = Boolean(celebration?.active);
  const excited = active ? 1.0 : 0.16;

  updateGrandCrowd(crowd, time, celebration);
  updateStadiumScreen3D(screen, clock, celebration);

  // Camera flash sparkles across lower & upper tiers (subtle in live play + bright burst on goals)
  const flashBoost = celebration?.flashIntensity ?? 0;
  for (let i = 0; i < flashes.length; i++) {
    const f = flashes[i];
    const pulse = Math.sin(time * f.speed + f.phase);
    const thresh = flashBoost > 0.1 ? 0.02 : 0.78;
    const on = pulse > thresh ? (pulse - thresh) / (1 - thresh) : 0;
    const sc = on * (flashBoost > 0.1 ? 4.6 + flashBoost * 5.6 : 2.5);
    f.sprite.scale.set(sc, sc, 1);
    f.sprite.material.opacity = on * (flashBoost > 0.1 ? 1.0 : 0.88 + excited * 0.12);
  }
}

function buildAdBoards(group, maxAniso) {
  const textures = AD_BOARDS.map((b) => createAdTexture(b, maxAniso));
  const boardH = 2.45;

  // Far touchline LED ad boards (8 panels)
  const farCount = 8;
  const farSpan = PITCH.halfW * 2;
  const segW = farSpan / farCount;
  for (let i = 0; i < farCount; i++) {
    const tex = textures[i % textures.length];
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.35, boardH, 0.5), mat);
    mesh.position.set(-PITCH.halfW + segW * (i + 0.5), boardH * 0.5, -36.5);
    group.add(mesh);
  }

  // Endline ad boards flanking both goals with generous clear space around goal nets
  const endGeo = new THREE.BoxGeometry(0.5, boardH, 14.5);
  for (const s of [-1, 1]) {
    let idx = s < 0 ? 0 : 2;
    for (const cz of [-23.2, 23.2]) {
      const tex = textures[(idx++) % textures.length];
      const mesh = new THREE.Mesh(endGeo, new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.set(s * 64.6, boardH * 0.5, cz);
      group.add(mesh);
    }
  }
}

function createAdTexture(board, maxAniso) {
  const W = 2048;
  const H = 384;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, board.bg);
  grad.addColorStop(0.5, board.bg);
  grad.addColorStop(1, '#060c14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(140, 0);
  ctx.lineTo(64, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W - 64, 0);
  ctx.lineTo(W - 140, H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = board.accent;
  ctx.fillRect(0, 0, W, 38);
  ctx.fillRect(0, H - 38, W, 38);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(0, 38, W, 6);

  ctx.font = '900 184px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0, 6, 14, 0.85)';
  ctx.strokeText(board.text, W * 0.5, H * 0.52);
  ctx.fillStyle = board.fg;
  ctx.fillText(board.text, W * 0.5, H * 0.52);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildStandFlashes(group, rng) {
  const tex = createStarGlowTexture('#ffffff', '#b5ebff');
  const flashes = [];
  for (let i = 0; i < 110; i++) {
    const onFar = i < 76;
    const side = i % 3 === 0 ? 1 : -1;
    const x = onFar ? (rng() - 0.5) * 144 : side * (70 + rng() * 14);
    const y = 3.8 + rng() * 14.5;
    const z = onFar ? -41.5 - rng() * 14 : (rng() - 0.5) * 62;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }));
    sp.position.set(x, y, z);
    group.add(sp);
    flashes.push({ sprite: sp, phase: rng() * Math.PI * 2, speed: 5 + rng() * 9 });
  }
  return flashes;
}
