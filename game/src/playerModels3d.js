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
  }
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'att' && p.homeY > 0);
  if (striker) {
    striker.x = kickoffTeam === 'home' ? -3.2 : 3.2;
    striker.y = 0;
  }
}

export function createPlayerMeshes(scene, players) {
  const group = new THREE.Group();
  const rigMap = new Map();

  const shadowGeo = new THREE.CircleGeometry(1.75, 18);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x041209, transparent: true, opacity: 0.45, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(1.85, 2.32, 24);
  const arrowGeo = new THREE.ConeGeometry(0.65, 1.45, 3);
  arrowGeo.rotateX(Math.PI / 2);

  for (const p of players) {
    const rig = buildSinglePlayer(p, shadowGeo, shadowMat, ringGeo, arrowGeo);
    group.add(rig.root);
    rigMap.set(p.id, rig);
  }
  scene.add(group);
  return { group, rigMap };
}

export function syncPlayerMeshes(playerRig, players, world) {
  for (const p of players) {
    const rig = playerRig.rigMap.get(p.id);
    if (!rig) continue;

    rig.root.position.set(p.x, 0, p.y);
    const speed = Math.hypot(p.vx, p.vy);
    const stride = speed > 1.2 ? Math.sin(p.runPhase) : 0;

    // Ground selection & pass-target rings
    const isCtrl = p.id === world.controlledId && world.clock.phase !== 'title';
    const isTarget = p.id === world.passTargetId && !isCtrl && world.clock.phase === 'playing';
    rig.ring.visible = isCtrl || isTarget;
    rig.aimArrow.visible = isCtrl && world.clock.phase === 'playing';

    if (isCtrl) {
      const col = p.tackleTimer > 0 ? 0xffea61 : world.shotCharge > 0.04 ? 0xffcf33 : 0x5ef2ff;
      rig.ring.material.color.setHex(col);
      rig.ring.material.opacity = 0.92;
      const aim = world.aimAngle ?? p.facing;
      rig.aimArrow.position.set(Math.cos(aim) * 3.1, 0.12, Math.sin(aim) * 3.1);
      rig.aimArrow.rotation.y = Math.PI / 2 - aim;
      rig.aimArrow.material.color.setHex(world.shotCharge > 0.04 ? 0xffcf33 : 0x7cf6ff);
    } else if (isTarget) {
      rig.ring.material.color.setHex(0x7ce0ff);
      rig.ring.material.opacity = 0.55;
    }

    // Body orientation, jump bob, and goalkeeper dive tilt
    rig.body.rotation.set(0, Math.PI / 2 - p.facing, 0);
    if (p.diveTimer > 0) {
      const dir = p.diveDir || 1;
      const sideSign = p.team === 'home' ? 1 : -1;
      rig.body.position.y = 1.9;
      rig.body.rotation.z = sideSign * dir * 1.32;
      rig.armL.rotation.x = -2.85;
      rig.armR.rotation.x = -2.85;
      rig.legL.rotation.x = 0.42;
      rig.legR.rotation.x = -0.32;
      continue;
    }

    const hop = p.celebrate > 0
      ? Math.abs(Math.sin(p.runPhase * 2.1)) * 1.35
      : Math.abs(stride) * 0.32;
    rig.body.position.y = hop;
    rig.body.rotation.x = p.tackleTimer > 0 ? 0.38 : speed > 16 ? 0.1 : 0;

    // Swinging limbs (running, kicking, or goal celebration)
    if (p.kickTimer > 0) {
      rig.legR.rotation.x = -0.95;
      rig.legL.rotation.x = 0.42;
      rig.armL.rotation.x = -0.65;
      rig.armR.rotation.x = 0.55;
    } else if (p.celebrate > 0) {
      rig.armL.rotation.x = -2.75;
      rig.armR.rotation.x = -2.75;
      rig.armL.rotation.z = 0.38;
      rig.armR.rotation.z = -0.38;
      rig.legL.rotation.x = stride * 0.35;
      rig.legR.rotation.x = -stride * 0.35;
    } else {
      rig.armL.rotation.z = 0.1;
      rig.armR.rotation.z = -0.1;
      rig.legL.rotation.x = stride * 0.72;
      rig.legR.rotation.x = -stride * 0.72;
      rig.armL.rotation.x = -stride * 0.62;
      rig.armR.rotation.x = stride * 0.62;
    }
  }
}

function buildSinglePlayer(p, shadowGeo, shadowMat, ringGeo, arrowGeo) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const jerseyHex = isGk ? team.gkPrimary : team.primary;
  const stripeHex = isGk ? team.gkSecondary : team.secondary;
  const shortsHex = isGk ? '#151c27' : team.shorts;
  const socksHex = isGk ? team.gkPrimary : team.socks;

  const root = new THREE.Group();
  root.scale.setScalar(1.14);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  ring.visible = false;
  root.add(ring);

  const aimArrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0x7cf6ff }));
  aimArrow.visible = false;
  root.add(aimArrow);

  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.85 });
  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.58 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.65 });
  const sockMat = new THREE.MeshStandardMaterial({ color: socksHex, roughness: 0.65 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x12161e, roughness: 0.45 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf6fbff, roughness: 0.4 });

  // Torso with numbered kit texture on both front and back
  const shirtTex = createJerseyTexture(p.team, jerseyHex, stripeHex, p.number, isGk);
  const faceMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.52 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.1, 1.12), [
    jerseyMat, jerseyMat, jerseyMat, jerseyMat, faceMat, faceMat,
  ]);
  torso.position.y = 3.72;
  torso.castShadow = true;
  body.add(torso);

  // Shorts pelvis block
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.92, 1.04), shortsMat);
  shorts.position.y = 2.34;
  shorts.castShadow = true;
  body.add(shorts);

  // Head + hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.84, 14, 12), skinMat);
  head.position.y = 5.42;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 5.5, -0.05);
  body.add(hair);

  // Arms & legs
  const armL = buildArm(jerseyMat, skinMat, isGk ? gloveMat : skinMat);
  armL.position.set(1.26, 4.55, 0);
  body.add(armL);
  const armR = buildArm(jerseyMat, skinMat, isGk ? gloveMat : skinMat);
  armR.position.set(-1.26, 4.55, 0);
  body.add(armR);

  const legL = buildLeg(shortsMat, skinMat, sockMat, bootMat);
  legL.position.set(0.48, 2.05, 0);
  body.add(legL);
  const legR = buildLeg(shortsMat, skinMat, sockMat, bootMat);
  legR.position.set(-0.48, 2.05, 0);
  body.add(legR);

  return { root, body, ring, aimArrow, armL, armR, legL, legR };
}

function buildArm(sleeveMat, skinMat, handMat) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, 0.54), sleeveMat);
  sleeve.position.y = -0.36;
  sleeve.castShadow = true;
  g.add(sleeve);

  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.42), skinMat);
  forearm.position.y = -1.16;
  g.add(forearm);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), handMat);
  hand.position.y = -1.68;
  g.add(hand);
  return g;
}

function buildLeg(shortsMat, skinMat, sockMat, bootMat) {
  const g = new THREE.Group();
  const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.62), shortsMat);
  thigh.position.y = -0.28;
  thigh.castShadow = true;
  g.add(thigh);

  const knee = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), skinMat);
  knee.position.y = -0.82;
  g.add(knee);

  const sock = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.48), sockMat);
  sock.position.y = -1.36;
  sock.castShadow = true;
  g.add(sock);

  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.9), bootMat);
  boot.position.set(0, -1.84, 0.16);
  g.add(boot);
  return g;
}

function createJerseyTexture(teamId, primary, secondary, number, isGk) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = secondary;
  if (isGk) {
    ctx.fillRect(0, 0, 128, 22);
    ctx.fillRect(0, 106, 128, 22);
  } else if (teamId === 'home') {
    ctx.fillRect(0, 0, 128, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 26, 36, 102);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(128, 10);
    ctx.lineTo(128, 42);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();
  }

  // Bold readable jersey number
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(6, 12, 22, 0.9)';
  ctx.strokeText(String(number), 64, 72);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(number), 64, 72);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
