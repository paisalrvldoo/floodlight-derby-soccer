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

  for (const p of players) {
    const rig = buildSinglePlayer(p, shadowGeo, shadowMat, teamRingGeo, ctrlRingGeo, arrowGeo, maxAniso);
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

function buildSinglePlayer(p, shadowGeo, shadowMat, teamRingGeo, ctrlRingGeo, arrowGeo, maxAniso) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const jerseyHex = isGk
    ? (p.team === 'home' ? '#1de88a' : '#a45eff')
    : (p.team === 'home' ? '#24baff' : '#ff6b22');
  const stripeHex = isGk ? team.gkSecondary : team.secondary;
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

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.82 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: jerseyHex,
    roughness: 0.34,
    metalness: 0.08,
    emissive: emissiveHex,
    emissiveIntensity: 0.48,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: shortsHex,
    roughness: 0.55,
    emissive: p.team === 'home' && !isGk ? 0x22384c : 0x06080d,
    emissiveIntensity: 0.22,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: socksHex,
    roughness: 0.52,
    emissive: emissiveHex,
    emissiveIntensity: 0.28,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x10151f, roughness: 0.38 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: p.team === 'home' ? 0xeafff5 : 0xfff5d6,
    roughness: 0.35,
    emissive: 0x334455,
    emissiveIntensity: 0.3,
  });

  // Torso with crisp 2x numbered kit textures on BOTH front and back
  const frontTex = createJerseyTexture(p.team, jerseyHex, stripeHex, p.number, isGk, false, maxAniso);
  const backTex = createJerseyTexture(p.team, jerseyHex, stripeHex, p.number, isGk, true, maxAniso);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.34,
    metalness: 0.08,
    emissive: emissiveHex,
    emissiveIntensity: 0.42,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.34,
    metalness: 0.08,
    emissive: emissiveHex,
    emissiveIntensity: 0.42,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.16, 1.16), [
    jerseyMat, jerseyMat, jerseyMat, jerseyMat, frontMat, backMat,
  ]);
  torso.position.y = 3.74;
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

function createJerseyTexture(teamId, primary, secondary, number, isGk, isBack, maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.scale(2, 2);

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  // Bold team collar & kit pattern
  ctx.fillStyle = secondary;
  if (isGk) {
    ctx.fillRect(0, 0, 256, 36);
    ctx.fillRect(0, 224, 256, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 36, 256, 12);
  } else if (teamId === 'home') {
    ctx.fillRect(0, 0, 256, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    if (!isBack) {
      ctx.fillRect(0, 36, 44, 220);
      ctx.fillRect(212, 36, 44, 220);
    } else {
      ctx.fillRect(0, 228, 256, 28);
    }
  } else {
    ctx.fillRect(0, 0, 256, 32);
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.lineTo(256, 24);
    ctx.lineTo(256, 78);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Big, ultra-crisp 2x shirt number on both front & back for thumbnail readability
  const numStr = String(number);
  const fontSize = isBack
    ? (numStr.length > 1 ? 156 : 186)
    : (numStr.length > 1 ? 132 : 158);
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = isBack ? 34 : 28;
  ctx.strokeStyle = 'rgba(4, 10, 20, 0.99)';
  const numY = isBack ? 142 : 146;
  ctx.strokeText(numStr, 128, numY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(numStr, 128, numY);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
