// 3D stadium stands, instanced jumping crowd, glowing perimeter ad boards, and corner floodlight towers.

import * as THREE from '../vendor/three.module.min.js';
import { AD_BOARDS, PITCH } from './constants.js';

const _dummy = new THREE.Object3D();

export function createStadium3D(scene, rng, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  buildStands(group);
  buildAdBoards(group, maxAniso);
  const floodlights = buildFloodlights(group);
  const crowd = buildCrowd(group, rng);
  const flashes = buildStandFlashes(group, rng);

  scene.add(group);
  return { group, crowd, flashes, floodlights };
}

export function updateStadium3D(stadium, time, celebration) {
  const { crowd, flashes } = stadium;
  const excited = celebration.active ? 1.0 : 0.14;
  const jumpAmp = celebration.active ? 1.05 : 0.14;

  // Update crowd vertical bounce (both torsos and heads jump on goals!)
  for (let i = 0; i < crowd.count; i++) {
    const b = crowd.base[i];
    const wave = Math.sin(time * (celebration.active ? 10.5 : 2.6) + b.phase);
    const hop = Math.max(0, wave) * jumpAmp * b.enthusiasm;
    _dummy.position.set(b.x, b.y + hop, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(1, 1 + hop * 0.1, 1);
    _dummy.updateMatrix();
    crowd.mesh.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(b.x, b.y + 0.98 + hop, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    crowd.headMesh.setMatrixAt(i, _dummy.matrix);
  }
  crowd.mesh.instanceMatrix.needsUpdate = true;
  crowd.headMesh.instanceMatrix.needsUpdate = true;

  // Camera flash sparkles across the stands (intense burst during goals)
  const flashBoost = celebration.flashIntensity ?? 0;
  for (let i = 0; i < flashes.length; i++) {
    const f = flashes[i];
    const pulse = Math.sin(time * f.speed + f.phase);
    const thresh = flashBoost > 0.1 ? 0.52 : 0.94;
    const on = pulse > thresh ? (pulse - thresh) / (1 - thresh) : 0;
    const sc = on * (2.6 + flashBoost * 3.4);
    f.sprite.scale.set(sc, sc, 1);
    f.sprite.material.opacity = on * (0.55 + excited * 0.45);
  }
}

function buildStands(group) {
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x162236, roughness: 0.9 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1f304a, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0e182a, roughness: 0.7, metalness: 0.25 });

  // Perimeter low pitch wall
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x111b2c, roughness: 0.8 });
  const farWall = new THREE.Mesh(new THREE.BoxGeometry(134, 2.0, 1.2), wallMat);
  farWall.position.set(0, 1.0, -38.8);
  group.add(farWall);

  // Sleek far main stand (4 dense rising tiers along -Z, wide enough to meet end stands cleanly)
  for (let t = 0; t < 4; t++) {
    const h = 1.9 + t * 2.05;
    const z = -41.0 - t * 3.1;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(162, h, 3.2), t % 2 === 0 ? concreteMat : stepMat);
    tier.position.set(0, h * 0.5, z);
    tier.receiveShadow = true;
    group.add(tier);
  }

  // Far stand canopy roof + stadium LED ribbon accent
  const roof = new THREE.Mesh(new THREE.BoxGeometry(164, 1.1, 13), roofMat);
  roof.position.set(0, 13.0, -49.5);
  roof.rotation.x = 0.08;
  group.add(roof);

  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(162, 0.65, 0.6),
    new THREE.MeshBasicMaterial({ color: 0x4fd0ff }),
  );
  ribbon.position.set(0, 12.2, -43.2);
  group.add(ribbon);

  // Left (Home Kites) and Right (Away Foxes) end stands behind both goals
  for (const s of [-1, 1]) {
    for (let t = 0; t < 4; t++) {
      const h = 1.8 + t * 1.95;
      const x = s * (65.5 + t * 3.1);
      const tier = new THREE.Mesh(new THREE.BoxGeometry(3.2, h, 92), t % 2 === 0 ? concreteMat : stepMat);
      tier.position.set(x, h * 0.5, -8);
      tier.receiveShadow = true;
      group.add(tier);
    }
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.85, 86),
      new THREE.MeshBasicMaterial({ color: s < 0 ? 0x1ea7fd : 0xff6422 }),
    );
    accent.position.set(s * 64.0, 2.2, -6);
    group.add(accent);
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

  // Endline ad boards flanking both goals
  const endGeo = new THREE.BoxGeometry(0.5, boardH, 16);
  for (const s of [-1, 1]) {
    let idx = s < 0 ? 0 : 2;
    for (const cz of [-21.5, 21.5]) {
      const tex = textures[(idx++) % textures.length];
      const mesh = new THREE.Mesh(endGeo, new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.set(s * 61.8, boardH * 0.5, cz);
      group.add(mesh);
    }
  }
}

function createAdTexture(board, maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = board.bg;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = board.accent;
  ctx.fillRect(0, 0, 1024, 20);
  ctx.fillRect(0, 172, 1024, 20);
  ctx.fillStyle = board.fg;
  ctx.font = '900 88px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(board.text, 512, 100);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildFloodlights(group) {
  const glowTex = createGlowTexture('#fff8e6', '#9ed8ff');
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4d68, roughness: 0.5, metalness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1a2638, roughness: 0.6 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffef4 });

  const towers = [
    [-55, -42, 12.4],
    [55, -42, 12.4],
    [-68, 38, 28],
    [68, 38, 28],
  ];
  const sprites = [];

  for (const [tx, tz, th] of towers) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.0, th, 8), poleMat);
    pole.position.set(tx, th * 0.5, tz);
    group.add(pole);

    const bank = new THREE.Group();
    bank.position.set(tx, th, tz);
    bank.lookAt(0, 0, 0);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.4, 4.0, 1.3), headMat);
    bank.add(frame);

    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.1), lampMat);
    lamps.position.z = 0.7;
    bank.add(lamps);
    group.add(bank);

    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    }));
    sp.position.set(tx * 0.96, th, tz * 0.96);
    sp.scale.set(24, 24, 1);
    group.add(sp);
    sprites.push(sp);
  }
  return sprites;
}

function createGlowTexture(innerHex, outerHex) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.28, outerHex);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCrowd(group, rng) {
  const base = [];
  const colors = [];
  const homeCols = [0x1ea7fd, 0x5fd0ff, 0xf2f8ff, 0x106bb5, 0x3b4d66];
  const awayCols = [0xff6422, 0xffa74f, 0x262a33, 0xd43f0c, 0xf0e4d8];
  const mixCols = [0x1ea7fd, 0xff6422, 0xf2f8ff, 0xffd54f, 0x526580];

  const pushFan = (x, y, z, rotY, palette) => {
    base.push({ x, y, z, rotY, phase: rng() * Math.PI * 2, enthusiasm: 0.7 + rng() * 0.6 });
    colors.push(palette[Math.floor(rng() * palette.length)]);
  };

  // Far stand spectators (4 dense rows matching full-width stand)
  for (let t = 0; t < 4; t++) {
    const y = 2.45 + t * 2.05;
    const z = -41.0 - t * 3.1;
    for (let x = -74; x <= 74; x += 1.85) {
      if (rng() < 0.08) continue;
      const pal = x < -8 ? homeCols : x > 8 ? awayCols : mixCols;
      pushFan(x + (rng() - 0.5) * 0.5, y, z + (rng() - 0.5) * 0.4, 0, pal);
    }
  }

  // Left & right end stand spectators
  for (const s of [-1, 1]) {
    const pal = s < 0 ? homeCols : awayCols;
    for (let t = 0; t < 4; t++) {
      const y = 2.35 + t * 1.95;
      const x = s * (65.5 + t * 3.1);
      for (let z = -34; z <= 30; z += 2.0) {
        if (rng() < 0.1) continue;
        pushFan(x + (rng() - 0.5) * 0.45, y, z + (rng() - 0.5) * 0.5, s < 0 ? Math.PI / 2 : -Math.PI / 2, pal);
      }
    }
  }

  const geo = new THREE.BoxGeometry(1.0, 1.38, 0.66);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.05 });
  const mesh = new THREE.InstancedMesh(geo, mat, base.length);
  const headGeo = new THREE.SphereGeometry(0.42, 7, 6);
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, base.length);
  const skinCols = [0xe8bc9c, 0xc78d68, 0xf2ccb0, 0x9b6444, 0xd9a27e];
  const c = new THREE.Color();

  for (let i = 0; i < base.length; i++) {
    const b = base[i];
    _dummy.position.set(b.x, b.y, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    mesh.setColorAt(i, c.setHex(colors[i]));

    _dummy.position.set(b.x, b.y + 0.98, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    headMesh.setMatrixAt(i, _dummy.matrix);
    headMesh.setColorAt(i, c.setHex(skinCols[i % skinCols.length]));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  group.add(headMesh);

  return { mesh, headMesh, base, count: base.length };
}

function buildStandFlashes(group, rng) {
  const tex = createGlowTexture('#ffffff', '#9ce4ff');
  const flashes = [];
  for (let i = 0; i < 34; i++) {
    const onFar = i < 22;
    const side = i % 2 === 0 ? -1 : 1;
    const x = onFar ? (rng() - 0.5) * 124 : side * (66 + rng() * 10);
    const y = 3.2 + rng() * 6.8;
    const z = onFar ? -40.5 - rng() * 10 : (rng() - 0.5) * 62;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }));
    sp.position.set(x, y, z);
    group.add(sp);
    flashes.push({ sprite: sp, phase: rng() * Math.PI * 2, speed: 6 + rng() * 10 });
  }
  return flashes;
}
