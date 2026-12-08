// Dense ~2x-scale instanced stadium crowd, team colour blocks, scarves, waving flags, stand banners, and foreground strip.

import * as THREE from '../vendor/three.module.min.js';
import { sampleBowlPoint, STAND_SPEC } from './stadiumStands3d.js';

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

const HOME_COLS = [0x1ea7fd, 0x3ec5ff, 0xf2f8ff, 0x0f7fd4, 0x7ce0ff];
const AWAY_COLS = [0xff6422, 0xff8c36, 0x1d212b, 0xd9430f, 0x2c3240];
const SKIN_COLS = [0xe8bc9c, 0xc78d68, 0xf2ccb0, 0x9b6444, 0xd9a27e];

export function buildGrandCrowd(group, rng, maxAniso = 8) {
  const base = [];
  const colors = [];

  const pushFan = (x, y, z, rotY, section, isForeground = false) => {
    const pal = section === 'home' ? HOME_COLS : AWAY_COLS;
    const col = pal[Math.floor(rng() * pal.length)];
    base.push({
      x, y, z, rotY, section, isForeground,
      phase: rng() * Math.PI * 2,
      enthusiasm: 0.78 + rng() * 0.62,
      liveArmsUp: rng() < (isForeground ? 0.28 : 0.36),
      liveScarf: !isForeground && rng() < 0.16,
      goalScarf: !isForeground && rng() < 0.72,
      scale: isForeground ? 1.15 : 0.94 + rng() * 0.16,
    });
    colors.push(col);
  };

  const allRows = [...STAND_SPEC.lowerRows, ...STAND_SPEC.upperRows];
  const zoneDefs = [
    { zone: 'far', count: 52, tMin: -0.99, tMax: 0.99 },
    { zone: 'cornerL', count: 14, tMin: 0.04, tMax: 0.96 },
    { zone: 'cornerR', count: 14, tMin: 0.04, tMax: 0.96 },
    { zone: 'endL', count: 24, tMin: 0.02, tMax: 0.96 },
    { zone: 'endR', count: 24, tMin: 0.02, tMax: 0.96 },
  ];

  for (const { zone, count, tMin, tMax } of zoneDefs) {
    allRows.forEach((row, rowIdx) => {
      const isUpper = rowIdx >= STAND_SPEC.lowerRows.length;
      for (let k = 0; k < count; k++) {
        if (rng() < 0.03) continue;
        const t = tMin + ((k + 0.5) / count) * (tMax - tMin);
        const pt = sampleBowlPoint(zone, t, row.off);
        // Leave clean space for the far-stand video scoreboard structure in the upper tier
        if (zone === 'far' && isUpper && pt.x > 22.5 && pt.x < 49.5) continue;
        const section = (zone === 'cornerL' || zone === 'endL' || (zone === 'far' && pt.x < 0)) ? 'home' : 'away';
        pushFan(
          pt.x + (rng() - 0.5) * 0.4,
          row.y + 0.95,
          pt.z + (rng() - 0.5) * 0.35,
          pt.rotY,
          section,
          false,
        );
      }
    });
  }

  // Near-side foreground crowd heads/shoulders/arms tucked along the very bottom frame edge
  for (let x = -47; x <= 47; x += 2.35) {
    const section = x < 0 ? 'home' : 'away';
    pushFan(x + (rng() - 0.5) * 0.5, 0.25 + rng() * 0.3, 43.4 + (rng() - 0.5) * 0.8, Math.PI, section, true);
  }

  // ~2x-scale readable spectator geometries (bold torsos, large heads, clear raised arms, big scarves)
  const bodyGeo = new THREE.BoxGeometry(1.72, 2.25, 1.1);
  const headGeo = new THREE.SphereGeometry(0.82, 8, 7);
  const armGeo = new THREE.BoxGeometry(0.54, 1.8, 0.52);
  const scarfGeo = new THREE.BoxGeometry(3.35, 0.72, 0.24);

  const bodyMesh = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.78 }), base.length);
  const headMesh = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.74 }), base.length);
  const armLMesh = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ roughness: 0.72 }), base.length);
  const armRMesh = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ roughness: 0.72 }), base.length);
  const scarfMesh = new THREE.InstancedMesh(scarfGeo, new THREE.MeshBasicMaterial({ map: createScarfTexture() }), base.length);

  for (let i = 0; i < base.length; i++) {
    const b = base[i];
    _col.setHex(colors[i]);
    if (b.isForeground) _col.multiplyScalar(0.35);
    bodyMesh.setColorAt(i, _col);
    armLMesh.setColorAt(i, _col);
    armRMesh.setColorAt(i, _col);

    _col.setHex(SKIN_COLS[i % SKIN_COLS.length]);
    if (b.isForeground) _col.multiplyScalar(0.38);
    headMesh.setColorAt(i, _col);

    const scHex = b.section === 'home' ? (i % 2 === 0 ? 0x2ec8ff : 0xffffff) : (i % 2 === 0 ? 0xff6e24 : 0xffcf56);
    scarfMesh.setColorAt(i, _col.setHex(scHex));
  }

  for (const m of [bodyMesh, headMesh, armLMesh, armRMesh, scarfMesh]) {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  const banners = buildStandBanners(group, maxAniso);
  const flags = buildWavingFlags(group, maxAniso);

  const crowd = { bodyMesh, headMesh, armLMesh, armRMesh, scarfMesh, base, count: base.length, banners, flags };
  updateGrandCrowd(crowd, 0, { active: false });
  return crowd;
}

export function updateGrandCrowd(crowd, time, celebration) {
  const active = Boolean(celebration?.active);
  const scoringTeam = celebration?.teamId || 'home';

  for (let i = 0; i < crowd.count; i++) {
    const b = crowd.base[i];
    const cheering = active && b.section === scoringTeam;
    const wave = Math.sin(time * (cheering ? 10.6 : 2.8) + b.phase);
    const hop = cheering
      ? (0.9 + Math.max(0, wave) * 2.1) * b.enthusiasm * (b.isForeground ? 0.35 : 1.0)
      : Math.max(0, wave) * (b.isForeground ? 0.14 : 0.26) * b.enthusiasm;
    const s = b.scale;

    _dummy.position.set(b.x, b.y + hop, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(s, s * (1 + hop * 0.05), s);
    _dummy.updateMatrix();
    crowd.bodyMesh.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(b.x, b.y + 1.68 * s + hop, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    crowd.headMesh.setMatrixAt(i, _dummy.matrix);

    const cosR = Math.cos(b.rotY);
    const sinR = Math.sin(b.rotY);
    const armsUp = cheering || b.liveArmsUp;
    const armOut = (armsUp ? 1.24 : 1.08) * s;
    const armY = b.y + hop + (armsUp ? 1.85 : 0.12) * s;
    const armTilt = armsUp ? 0.32 + Math.sin(time * 7 + b.phase) * 0.12 : 0.05;

    _dummy.position.set(b.x - cosR * armOut, armY, b.z + sinR * armOut);
    _dummy.rotation.set(0, b.rotY, armTilt);
    _dummy.scale.set(s, s * (armsUp ? 1.14 : 0.92), s);
    _dummy.updateMatrix();
    crowd.armLMesh.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(b.x + cosR * armOut, armY, b.z - sinR * armOut);
    _dummy.rotation.set(0, b.rotY, -armTilt);
    _dummy.scale.set(s, s * (armsUp ? 1.14 : 0.92), s);
    _dummy.updateMatrix();
    crowd.armRMesh.setMatrixAt(i, _dummy.matrix);

    const showScarf = (cheering && b.goalScarf) || (!active && b.liveScarf);
    if (showScarf) {
      const sway = Math.sin(time * (cheering ? 9.2 : 3.2) + b.phase) * 0.2;
      _dummy.position.set(b.x, b.y + hop + 2.85 * s, b.z);
      _dummy.rotation.set(0, b.rotY, sway);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      crowd.scarfMesh.setMatrixAt(i, _dummy.matrix);
    } else {
      _dummy.position.set(0, -60, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      crowd.scarfMesh.setMatrixAt(i, _dummy.matrix);
    }
  }

  for (const m of [crowd.bodyMesh, crowd.headMesh, crowd.armLMesh, crowd.armRMesh, crowd.scarfMesh]) {
    m.instanceMatrix.needsUpdate = true;
  }

  // Animate giant waving team flags in the stands
  for (const f of crowd.flags) {
    const boost = active && f.section === scoringTeam ? 2.4 : 1.0;
    f.pivot.rotation.z = f.baseTilt + Math.sin(time * 3.4 * boost + f.phase) * 0.22 * boost;
    f.cloth.rotation.y = Math.sin(time * 5.2 * boost + f.phase) * 0.28;
  }
}

function buildStandBanners(group, maxAniso) {
  const specs = [
    { zone: 'far', t: -0.68, text: 'FLY HIGH KITES', bg: '#09345e', fg: '#ffffff', accent: '#36ccff', w: 22 },
    { zone: 'far', t: -0.18, text: 'HARBOR END', bg: '#0c4375', fg: '#eef9ff', accent: '#7ce0ff', w: 18 },
    { zone: 'far', t: 0.24, text: 'EMBER NATION', bg: '#5a1b07', fg: '#fff3e2', accent: '#ff7024', w: 20 },
    { zone: 'cornerR', t: 0.45, text: 'FEAR THE FOXES', bg: '#3e1409', fg: '#ffd6a3', accent: '#ff8c38', w: 18 },
    { zone: 'endL', t: 0.36, text: 'SKY BLUE PRIDE', bg: '#0b3b68', fg: '#ffffff', accent: '#2ec8ff', w: 22 },
    { zone: 'endR', t: 0.36, text: 'EMBER DEN', bg: '#4e1809', fg: '#fff0dd', accent: '#ff6e24', w: 22 },
  ];

  const meshes = [];
  for (const b of specs) {
    const pt = sampleBowlPoint(b.zone, b.t, 5.05);
    const tex = createBannerTexture(b.text, b.bg, b.fg, b.accent, maxAniso);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w, 1.95),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    mesh.position.set(pt.x, 11.05, pt.z);
    mesh.rotation.y = pt.rotY;
    group.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

function buildWavingFlags(group, maxAniso) {
  const homeTex = createFlagTexture('#0f8ce6', '#f2f8ff', 'KIT', maxAniso);
  const awayTex = createFlagTexture('#f05214', '#161a24', 'FOX', maxAniso);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6f0ff, roughness: 0.4 });
  const spots = [
    { zone: 'far', t: -0.84, off: 4.5, y: 7.4, section: 'home', tilt: 0.14 },
    { zone: 'far', t: -0.44, off: 10.6, y: 15.0, section: 'home', tilt: -0.1 },
    { zone: 'far', t: -0.10, off: 4.4, y: 7.2, section: 'home', tilt: 0.12 },
    { zone: 'cornerL', t: 0.52, off: 8.6, y: 12.8, section: 'home', tilt: 0.15 },
    { zone: 'endL', t: 0.32, off: 5.2, y: 8.2, section: 'home', tilt: 0.1 },
    { zone: 'far', t: 0.16, off: 4.4, y: 7.2, section: 'away', tilt: -0.14 },
    { zone: 'far', t: 0.88, off: 4.6, y: 7.5, section: 'away', tilt: -0.12 },
    { zone: 'cornerR', t: 0.52, off: 8.6, y: 12.8, section: 'away', tilt: -0.15 },
    { zone: 'endR', t: 0.32, off: 5.2, y: 8.2, section: 'away', tilt: -0.1 },
  ];

  const flags = [];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const pt = sampleBowlPoint(s.zone, s.t, s.off);
    const pivot = new THREE.Group();
    pivot.position.set(pt.x, s.y, pt.z);
    pivot.rotation.y = pt.rotY;
    pivot.rotation.z = s.tilt;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 6.2, 6), poleMat);
    pole.position.y = 3.1;
    pivot.add(pole);

    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.7),
      new THREE.MeshBasicMaterial({ map: s.section === 'home' ? homeTex : awayTex, side: THREE.DoubleSide }),
    );
    cloth.position.set(2.25, 4.75, 0);
    pivot.add(cloth);
    group.add(pivot);
    flags.push({ pivot, cloth, section: s.section, baseTilt: s.tilt, phase: i * 1.15 });
  }
  return flags;
}

function createBannerTexture(text, bg, fg, accent, maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1024, 16);
  ctx.fillRect(0, 112, 1024, 16);
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, 512, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFlagTexture(c1, c2, label, maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 52, 256, 56);
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = c1;
  ctx.fillText(label, 128, 82);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createScarfTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 32;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = 'rgba(18, 42, 74, 0.44)';
  for (let x = 8; x < 128; x += 26) ctx.fillRect(x, 0, 12, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
