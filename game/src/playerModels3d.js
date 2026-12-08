// Roster creation and stylised low-poly 3D player models with numbered kits and limb animation.

import * as THREE from '../vendor/three.module.min.js';
import { TEAMS } from './constants.js';

const HOME_ROSTER = [
  { number: 1, name: 'VANCE', role: 'gk', hx: -48.5, hy: 0, skin: '#e6b898', hair: '#2c221e' },
  { number: 4, name: 'REED', role: 'def', hx: -26, hy: -13, skin: '#c98e68', hair: '#1d1917' },
  { number: 6, name: 'SATO', role: 'def', hx: -24, hy: 13, skin: '#ecc2a1', hair: '#18181f' },
  { number: 7, name: 'MIRA', role: 'att', hx: -8, hy: -12, skin: '#a96c49', hair: '#1c1512' },
  { number: 9, name: 'KOVIC', role: 'att', hx: -6, hy: 10, skin: '#f0c4a2', hair: '#5a3a22' },
];

const AWAY_ROSTER = [
  { number: 1, name: 'ORLOV', role: 'gk', hx: 48.5, hy: 0, skin: '#edc2a4', hair: '#3e2c20' },
  { number: 3, name: 'DIAZ', role: 'def', hx: 26, hy: -13, skin: '#c88c66', hair: '#181414' },
  { number: 5, name: 'BALEK', role: 'def', hx: 24, hy: 13, skin: '#eabca0', hair: '#4a3520' },
  { number: 8, name: 'TARIQ', role: 'att', hx: 11, hy: -11, skin: '#9b6343', hair: '#141212' },
  { number: 11, name: 'ROUX', role: 'att', hx: 10, hy: 11, skin: '#e8bc9d', hair: '#724725' },
];

export function createTeamPlayers() {
  const players = [];
  const addTeam = (teamId, roster) => {
    for (const r of roster) {
      players.push({
        id: `${teamId}_${r.number}`,
        team: teamId,
        number: r.number,
        name: r.name,
        role: r.role,
        homeX: r.hx,
        homeY: r.hy,
        x: r.hx,
        y: r.hy,
        vx: 0,
        vy: 0,
        facing: teamId === 'home' ? 0 : Math.PI,
        stamina: 1,
        runPhase: r.number * 1.1,
        kickTimer: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        diveTimer: 0,
        diveDir: 0,
        celebrate: 0,
        sprinting: false,
        isPressing: false,
        pressTargetX: 0,
        pressTargetY: 0,
        runArrow: null,
        skin: r.skin,
        hair: r.hair,
      });
    }
  };
  addTeam('home', HOME_ROSTER);
  addTeam('away', AWAY_ROSTER);
  return players;
}

export function resetPlayersForKickoff(players, kickoffTeam = 'home') {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.stamina = 1;
    p.kickTimer = 0;
    p.tackleTimer = 0;
    p.tackleCooldown = 0;
    p.diveTimer = 0;
    p.celebrate = 0;
    p.sprinting = false;
    p.isPressing = false;
    p.runArrow = null;
  }
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'att' && p.homeY > 0);
  if (striker) {
    striker.x = kickoffTeam === 'home' ? -3.2 : 3.2;
    striker.y = 0;
  }
}

export function createPlayerMeshes(scene, players, renderer) {
  const group = new THREE.Group();
  const rigMap = new Map();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  const shadowGeo = new THREE.CircleGeometry(1.72, 22);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x031108, transparent: true, opacity: 0.56, depthWrite: false });
  const teamRingGeo = new THREE.RingGeometry(1.52, 2.08, 28);
  const ctrlRingGeo = new THREE.RingGeometry(2.18, 2.66, 28);
  const arrowGeo = new THREE.ConeGeometry(0.66, 1.5, 3);
  arrowGeo.rotateX(Math.PI / 2);

  const geos = createSharedPlayerGeometries();
  for (const p of players) {
    const rig = buildSinglePlayer(p, geos, shadowGeo, shadowMat, teamRingGeo, ctrlRingGeo, arrowGeo, maxAniso);
    group.add(rig.root);
    rigMap.set(p.id, rig);
  }
  scene.add(group);
  return { group, rigMap };
}

export function syncPlayerMeshes(playerRig, players, world) {
  const cel = world.celebration;
  for (const p of players) {
    const rig = playerRig.rigMap.get(p.id);
    if (!rig) continue;

    rig.root.position.set(p.x, 0, p.y);
    const speed = Math.hypot(p.vx, p.vy);
    const stride = speed > 1.2 ? Math.sin(p.runPhase) : 0;

    // Ground selection & pass-target outer rings (permanent teamRing stays visible on every player)
    const isCtrl = p.id === world.controlledId && world.clock.phase !== 'title';
    const isTarget = p.id === world.passTargetId && !isCtrl && world.clock.phase === 'playing';
    rig.ring.visible = isCtrl || isTarget;
    rig.aimArrow.visible = isCtrl && world.clock.phase === 'playing';

    if (isCtrl) {
      const col = p.tackleTimer > 0 ? 0xffea61 : world.shotCharge > 0.04 ? 0xffd53b : 0xffffff;
      rig.ring.material.color.setHex(col);
      rig.ring.material.opacity = 0.96;
      const aim = world.aimAngle ?? p.facing;
      rig.aimArrow.position.set(Math.cos(aim) * 3.15, 0.12, Math.sin(aim) * 3.15);
      rig.aimArrow.rotation.y = Math.PI / 2 - aim;
      rig.aimArrow.material.color.setHex(world.shotCharge > 0.04 ? 0xffd53b : 0x8af6ff);
    } else if (isTarget) {
      rig.ring.material.color.setHex(0x8af6ff);
      rig.ring.material.opacity = 0.65;
    }

    // Body orientation, jump bob, and full-stretch goalkeeper dive tilt
    rig.body.rotation.set(0, Math.PI / 2 - p.facing, 0);
    if (p.diveTimer > 0) {
      const dir = p.diveDir || 1;
      const sideSign = p.team === 'home' ? 1 : -1;
      rig.body.position.y = 2.75;
      rig.body.rotation.z = sideSign * dir * 1.48;
      rig.armL.rotation.set(-3.04, 0, 0.1);
      rig.armR.rotation.set(-3.04, 0, -0.1);
      rig.legL.rotation.x = 0.52;
      rig.legR.rotation.x = -0.24;
      continue;
    }

    const isScorer = cel?.active && p.team === cel.teamId && p.number === cel.scorerNumber;
    const hop = p.celebrate > 0
      ? Math.abs(Math.sin(p.runPhase * 2.1)) * (isScorer ? 0.75 : 1.3)
      : Math.abs(stride) * 0.34;
    rig.body.position.y = p.kickTimer > 0 ? 0.45 : hop;
    rig.body.rotation.x = p.tackleTimer > 0
      ? 0.38
      : p.kickTimer > 0
        ? -0.22
        : isScorer ? 0.14 : speed > 16 ? 0.1 : 0;

    // Swinging limbs (running, dramatic follow-through kick, or goal celebration)
    if (p.kickTimer > 0) {
      rig.legR.rotation.x = -1.42;
      rig.legL.rotation.x = 0.64;
      rig.armL.rotation.set(-0.85, 0, 0.62);
      rig.armR.rotation.set(0.68, 0, -0.52);
    } else if (isScorer && p.celebrate > 0) {
      // Iconic wide arms-out airplane celebration for the goal scorer
      rig.armL.rotation.set(-0.25, 0, 1.38);
      rig.armR.rotation.set(-0.25, 0, -1.38);
      rig.legL.rotation.x = 0.58;
      rig.legR.rotation.x = -0.52;
    } else if (p.celebrate > 0) {
      rig.armL.rotation.set(-2.72, 0, 0.44);
      rig.armR.rotation.set(-2.72, 0, -0.44);
      rig.legL.rotation.x = stride * 0.55;
      rig.legR.rotation.x = -stride * 0.55;
    } else {
      rig.armL.rotation.set(-stride * 0.62, 0, 0.12);
      rig.armR.rotation.set(stride * 0.62, 0, -0.12);
      rig.legL.rotation.x = stride * 0.72;
      rig.legR.rotation.x = -stride * 0.72;
    }
  }
}

function buildSinglePlayer(p, geos, shadowGeo, shadowMat, teamRingGeo, ctrlRingGeo, arrowGeo, maxAniso) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const jerseyHex = isGk
    ? (p.team === 'home' ? '#1de88a' : '#a45eff')
    : (p.team === 'home' ? '#24baff' : '#ff6b22');
  const stripeHex = isGk ? team.gkSecondary : team.secondary;
  const trimHex = isGk ? stripeHex : (p.team === 'home' ? '#f4faff' : '#181b22');
  const bandHex = isGk ? (p.team === 'home' ? '#d8ffec' : '#f3e6ff') : (p.team === 'home' ? '#0a4f8a' : '#f5f7fa');
  const shortsHex = isGk ? '#121926' : team.shorts;
  const socksHex = isGk ? jerseyHex : jerseyHex;
  const emissiveHex = isGk
    ? (p.team === 'home' ? 0x094d2c : 0x38156b)
    : (p.team === 'home' ? 0x0a4470 : 0x6b2205);
  const ringHex = isGk
    ? (p.team === 'home' ? 0x22ff9a : 0xc084ff)
    : (p.team === 'home' ? 0x30cfff : 0xff7828);

  const root = new THREE.Group();
  root.scale.set(1.80, 1.91, 1.80);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Permanent bright team ring under every player for instant thumbnail readability
  const teamRing = new THREE.Mesh(
    teamRingGeo,
    new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
  );
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.06;
  root.add(teamRing);

  const ring = new THREE.Mesh(
    ctrlRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  ring.visible = false;
  root.add(ring);

  const aimArrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0x8af6ff }));
  aimArrow.visible = false;
  root.add(aimArrow);

  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.72 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: jerseyHex,
    roughness: 0.54,
    metalness: 0.04,
    emissive: emissiveHex,
    emissiveIntensity: 0.24,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: shortsHex,
    roughness: 0.60,
    emissive: p.team === 'home' && !isGk ? 0x22384c : 0x06080d,
    emissiveIntensity: 0.14,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: socksHex,
    roughness: 0.62,
    emissive: emissiveHex,
    emissiveIntensity: 0.18,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: p.team === 'home' ? 0x111a28 : 0x13151b, roughness: 0.34, metalness: 0.14 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: p.team === 'home' ? 0xeafff5 : 0xfff5d6,
    roughness: 0.35,
    emissive: 0x334455,
    emissiveIntensity: 0.24,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.50, metalness: 0.04, emissive: p.team === 'home' && !isGk ? 0x20384e : 0x080c14, emissiveIntensity: 0.16 });
  const bandMat = new THREE.MeshStandardMaterial({ color: bandHex, roughness: 0.52 });
  const bootAccentMat = new THREE.MeshStandardMaterial({ color: isGk ? bandHex : (p.team === 'home' ? '#dff6ff' : '#ffd0a1'), roughness: 0.32, metalness: 0.18 });

  // Torso with crisp 2x numbered kit textures on BOTH front and back
  const frontTex = createJerseyTexture(p.team, jerseyHex, stripeHex, team.trim, p.number, isGk, false, maxAniso);
  const backTex = createJerseyTexture(p.team, jerseyHex, stripeHex, team.trim, p.number, isGk, true, maxAniso);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.54,
    metalness: 0.04,
    emissive: emissiveHex,
    emissiveIntensity: 0.22,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.54,
    metalness: 0.04,
    emissive: emissiveHex,
    emissiveIntensity: 0.22,
  });
  for (const m of [jerseyMat, frontMat, backMat]) applyFloodlightRim(m, 0xdff4ff, 0.56, 2.4);
  for (const m of [trimMat, bandMat, shortsMat, sockMat, bootMat, bootAccentMat, gloveMat]) applyFloodlightRim(m, 0xe4f5ff, 0.42, 2.5);
  applyFloodlightRim(skinMat, 0xffe8d2, 0.34, 2.8);
  applyFloodlightRim(hairMat, 0xc8e4ff, 0.26, 3.0);

  const torso = new THREE.Mesh(geos.torso, [
    jerseyMat, jerseyMat, jerseyMat, jerseyMat, frontMat, backMat,
  ]);
  torso.position.y = 4.06;
  torso.castShadow = true;
  body.add(torso);
  addPart(body, geos.collar, trimMat, 5.03, 0, 0.02);

  // Shorts pelvis + contrasting waistband
  const shorts = new THREE.Mesh(geos.pelvis, shortsMat);
  shorts.position.y = 2.80;
  shorts.castShadow = true;
  body.add(shorts);
  addPart(body, geos.waistband, trimMat, 3.10);

  // Neck, athletic head ratio & sculpted hair cap
  addPart(body, geos.neck, skinMat, 5.14);
  const head = new THREE.Mesh(geos.head, skinMat);
  head.position.y = 5.74;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(geos.hair, hairMat);
  hair.position.set(0, 5.78, -0.04);
  hair.rotation.x = -0.14;
  body.add(hair);

  // Arms & legs
  const mats = { jerseyMat, trimMat, bandMat, shortsMat, skinMat, sockMat, bootMat, bootAccentMat, gloveMat };
  const armL = buildArm(geos, mats, isGk);
  armL.position.set(1.14, 4.72, 0);
  body.add(armL);
  const armR = buildArm(geos, mats, isGk);
  armR.position.set(-1.14, 4.72, 0);
  body.add(armR);

  const legL = buildLeg(1, geos, mats);
  legL.position.set(0.43, 2.52, 0);
  body.add(legL);
  const legR = buildLeg(-1, geos, mats);
  legR.position.set(-0.43, 2.52, 0);
  body.add(legR);

  return { root, body, ring, aimArrow, armL, armR, legL, legR };
}

function addPart(parent, geo, mat, y, x = 0, z = 0, shadow = false) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z); mesh.castShadow = shadow;
  parent.add(mesh); return mesh;
}

function applyFloodlightRim(mat, rimHex, strength = 0.45, power = 2.5) {
  const rimColor = new THREE.Color(rimHex);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uRimColor: { value: rimColor }, uRimStrength: { value: strength }, uRimPower: { value: power } });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\nvoid main() {')
      .replace('#include <opaque_fragment>', 'float rimNV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\noutgoingLight += uRimColor * (pow(1.0 - rimNV, uRimPower) * (0.45 + 0.55 * smoothstep(-0.2, 0.75, normal.y)) * uRimStrength);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'floodlight-rim-v1';
}

function createAthleticTorsoGeometry() {
  const geo = new THREE.BoxGeometry(2.14, 1.98, 1.12, 8, 8, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / 1.07, ny = pos.getY(i) / 0.99, nz = pos.getZ(i) / 0.56, t = Math.max(0, Math.min(1, (ny + 1) * 0.5));
    const sx = nx * Math.sqrt(Math.max(0.01, 1 - 0.28 * nz * nz)), sz = nz * Math.sqrt(Math.max(0.01, 1 - 0.28 * nx * nx));
    const w = (0.72 + 0.38 * Math.pow(t, 0.75)) * (t > 0.82 ? 1 - 0.14 * ((t - 0.82) / 0.18) ** 2 : 1);
    const d = (0.82 + 0.24 * Math.sin(t * Math.PI * 0.88)) * (t > 0.84 ? 1 - 0.22 * ((t - 0.84) / 0.16) ** 2 : 1);
    pos.setXYZ(i, sx * 1.07 * w, pos.getY(i) + (ny > 0.5 ? -0.14 * (ny - 0.5) * 2 * nx * nx : 0), sz * 0.56 * d);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal, accum = new Map(), keys = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
    const s = accum.get(k) || [0, 0, 0];
    s[0] += norm.getX(i); s[1] += norm.getY(i); s[2] += norm.getZ(i);
    accum.set(k, s); keys.push(k);
  }
  for (let i = 0; i < pos.count; i++) {
    const s = accum.get(keys[i]), len = Math.hypot(s[0], s[1], s[2]) || 1;
    norm.setXYZ(i, s[0] / len, s[1] / len, s[2] / len);
  }
  norm.needsUpdate = true;
  return geo;
}

function createSharedPlayerGeometries() {
  const xform = (g, sx, sy, sz, rx = 0) => (rx && g.rotateX(rx), g.scale(sx, sy, sz), g);
  const cyl = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
  return {
    torso: createAthleticTorsoGeometry(),
    collar: xform(new THREE.TorusGeometry(0.36, 0.075, 10, 20), 1.05, 1, 0.95, Math.PI / 2),
    pelvis: xform(cyl(0.75, 0.81, 0.66, 18), 1, 1, 0.64), waistband: xform(cyl(0.76, 0.76, 0.11, 18), 1, 1, 0.65),
    neck: cyl(0.25, 0.30, 0.42, 12), shoulder: new THREE.SphereGeometry(0.31, 12, 10),
    head: xform(new THREE.SphereGeometry(0.62, 18, 14), 0.94, 1.07, 0.98),
    hair: xform(new THREE.SphereGeometry(0.66, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), 0.96, 1.06, 1.02),
    sleeve: cyl(0.28, 0.23, 0.78, 12), cuff: cyl(0.244, 0.238, 0.11, 12), forearm: cyl(0.21, 0.16, 0.88, 12),
    hand: xform(new THREE.SphereGeometry(0.20, 10, 8), 0.92, 1.15, 0.78),
    glove: xform(new THREE.SphereGeometry(0.25, 10, 8), 0.95, 1.18, 0.82), wrist: cyl(0.185, 0.195, 0.14, 10),
    thigh: cyl(0.35, 0.29, 0.86), shortHem: cyl(0.298, 0.294, 0.11), shortStripe: new THREE.BoxGeometry(0.05, 0.74, 0.14),
    knee: cyl(0.245, 0.23, 0.56), sock: cyl(0.245, 0.185, 0.96), sockTop: cyl(0.26, 0.254, 0.15), sockBand: cyl(0.246, 0.24, 0.09),
    bootAnkle: cyl(0.20, 0.22, 0.22, 12), bootTrim: cyl(0.208, 0.208, 0.07, 12),
    bootUpper: xform(new THREE.CapsuleGeometry(0.21, 0.44, 6, 12), 1.06, 0.82, 1, Math.PI / 2),
    bootSole: xform(new THREE.CapsuleGeometry(0.19, 0.44, 4, 10), 1.08, 0.34, 1.03, Math.PI / 2),
  };
}

function buildArm(geos, mats, isGk) {
  const g = new THREE.Group();
  addPart(g, geos.shoulder, mats.jerseyMat, -0.02, 0, 0, true);
  addPart(g, geos.sleeve, mats.jerseyMat, -0.40, 0, 0, true);
  addPart(g, geos.cuff, mats.trimMat, -0.77);
  addPart(g, geos.forearm, mats.skinMat, -1.22);
  if (isGk) addPart(g, geos.wrist, mats.trimMat, -1.58);
  addPart(g, isGk ? geos.glove : geos.hand, isGk ? mats.gloveMat : mats.skinMat, isGk ? -1.76 : -1.72);
  return g;
}

function buildLeg(side, geos, mats) {
  const g = new THREE.Group();
  addPart(g, geos.thigh, mats.shortsMat, -0.34, 0, 0, true);
  addPart(g, geos.shortHem, mats.jerseyMat, -0.74);
  addPart(g, geos.shortStripe, mats.jerseyMat, -0.36, side * 0.305).rotation.z = -side * 0.07;
  addPart(g, geos.knee, mats.skinMat, -1.00);
  addPart(g, geos.sock, mats.sockMat, -1.72, 0, 0, true);
  addPart(g, geos.sockTop, mats.trimMat, -1.30); addPart(g, geos.sockBand, mats.bandMat, -1.46);
  addPart(g, geos.bootAnkle, mats.bootMat, -2.23, 0, -0.06); addPart(g, geos.bootTrim, mats.bootAccentMat, -2.18, 0, -0.06);
  addPart(g, geos.bootUpper, mats.bootMat, -2.32, 0, 0.14, true); addPart(g, geos.bootSole, mats.bootAccentMat, -2.44, 0, 0.14);
  return g;
}

function createJerseyTexture(teamId, primary, secondary, trim, number, isGk, isBack, maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.scale(2, 2);
  const poly = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) { ctx.fillStyle = x % 32 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(x, 0, 8, 256); }
  const shade = ctx.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, 'rgba(255,255,255,0.10)'); shade.addColorStop(0.55, 'rgba(255,255,255,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, 256, 256);

  // Team kit panels, shoulder yokes, V-collar & club crest
  ctx.fillStyle = secondary;
  if (isGk) {
    ctx.fillRect(0, 0, 256, 40); ctx.fillRect(0, 232, 256, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.20)'; poly([[0, 40], [128, 72], [256, 40], [256, 54], [128, 86], [0, 54]]); ctx.fill();
  } else if (teamId === 'home') {
    ctx.fillRect(0, 0, 256, 28); ctx.fillStyle = trim; ctx.fillRect(0, 24, 256, 8);
    ctx.fillStyle = 'rgba(242,248,255,0.28)'; ctx.fillRect(0, 32, 28, 224); ctx.fillRect(228, 32, 28, 224);
    ctx.fillStyle = trim; ctx.fillRect(28, 32, 6, 224); ctx.fillRect(222, 32, 6, 224);
    if (!isBack) { ctx.fillStyle = secondary; poly([[86, 0], [128, 44], [170, 0], [154, 0], [128, 28], [102, 0]]); ctx.fill(); }
  } else {
    ctx.fillRect(0, 0, 256, 28); poly([[0, 198], [256, 22], [256, 82], [0, 256]]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,92,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 198); ctx.lineTo(256, 22); ctx.moveTo(0, 256); ctx.lineTo(256, 82); ctx.stroke();
    ctx.fillStyle = secondary; ctx.fillRect(0, 28, 22, 228); ctx.fillRect(234, 28, 22, 228);
  }
  if (!isBack) {
    ctx.fillStyle = trim; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    poly([[178, 44], [206, 44], [206, 66], [192, 78], [178, 66]]); ctx.fill(); ctx.stroke();
  }

  // Big, ultra-crisp 2x shirt number on both front & back for thumbnail readability
  const numStr = String(number);
  const fontSize = isBack
    ? (numStr.length > 1 ? 156 : 186)
    : (numStr.length > 1 ? 122 : 148);
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = isBack ? 32 : 24;
  ctx.strokeStyle = 'rgba(4, 10, 20, 0.99)';
  const numY = isBack ? 142 : 154;
  ctx.strokeText(numStr, 128, numY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(numStr, 128, numY);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
