// 3D on-pitch tactical overlays: glowing pass-lane arrow, red pressure chevrons/arcs,
// faint dashed forward-run arrows, and sprint speed-lines with turf dust puffs.

import * as THREE from '../vendor/three.module.min.js';
import {
  createDashedRunTexture,
  createDustPuffTexture,
  createLaneChevronTexture,
  createPassBeamTexture,
  createPassHeadTexture,
  createPressureArcTexture,
  createSpeedLineTexture,
} from './tacticalTextures.js';

const MAX_PRESSERS = 4;
const MAX_RUN_ARROWS = 3;
const MAX_SPRINTERS = 6;
const PASS_CHEVRONS = 4;

export function createTacticalOverlays3D(scene, renderer) {
  const group = new THREE.Group();
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
  const passLane = buildPassLane(group, maxAniso);
  const pressers = buildPresserPool(group, maxAniso);
  const runArrows = buildRunArrowPool(group, maxAniso);
  const sprintFx = buildSprintFxPool(group, maxAniso);
  scene.add(group);
  return { group, passLane, pressers, runArrows, sprintFx };
}

export function updateTacticalOverlays3D(overlays, world) {
  const playing = world.clock.phase === 'playing';
  updatePassLane(overlays.passLane, world, playing);
  updatePressers(overlays.pressers, world, playing);
  updateRunArrows(overlays.runArrows, world, playing);
  updateSprintFx(overlays.sprintFx, world, playing);
}

function buildPassLane(group, maxAniso) {
  const laneGroup = new THREE.Group();
  laneGroup.visible = false;

  const beamGeo = new THREE.PlaneGeometry(1, 1);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0.5, 0, 0);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      map: createPassBeamTexture(maxAniso),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 0.11;
  laneGroup.add(beam);

  const headGeo = new THREE.PlaneGeometry(4.4, 4.4);
  headGeo.rotateX(-Math.PI / 2);
  const head = new THREE.Mesh(
    headGeo,
    new THREE.MeshBasicMaterial({ map: createPassHeadTexture(maxAniso), transparent: true, opacity: 0.96, depthWrite: false }),
  );
  head.position.y = 0.13;
  laneGroup.add(head);

  const chevGeo = new THREE.PlaneGeometry(2.7, 3.1);
  chevGeo.rotateX(-Math.PI / 2);
  const chevTex = createLaneChevronTexture(maxAniso);
  const chevrons = [];
  for (let i = 0; i < PASS_CHEVRONS; i++) {
    const ch = new THREE.Mesh(
      chevGeo,
      new THREE.MeshBasicMaterial({ map: chevTex, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    ch.position.y = 0.125;
    laneGroup.add(ch);
    chevrons.push(ch);
  }
  group.add(laneGroup);
  return { group: laneGroup, beam, head, chevrons };
}

function updatePassLane(lane, world, playing) {
  if (!playing) {
    lane.group.visible = false;
    return;
  }
  let fromX = 0;
  let fromY = 0;
  let toX = 0;
  let toY = 0;
  let hasLane = false;

  if (world.passLane && (world.shotMode || world.passLane.timer > 0)) {
    ({ fromX, fromY, toX, toY } = world.passLane);
    hasLane = true;
  } else if (world.ball.ownerId && world.passTargetId) {
    const carrier = world.players.find((p) => p.id === world.ball.ownerId);
    const target = world.players.find((p) => p.id === world.passTargetId);
    if (carrier && target && carrier.id === world.controlledId) {
      fromX = carrier.x;
      fromY = carrier.y;
      toX = target.x;
      toY = target.y;
      hasLane = true;
    }
  }

  if (!hasLane) {
    lane.group.visible = false;
    return;
  }

  const dx = toX - fromX;
  const dy = toY - fromY;
  const fullDist = Math.hypot(dx, dy);
  if (fullDist < 7) {
    lane.group.visible = false;
    return;
  }

  const startOff = 3.2;
  const endOff = 3.6;
  const span = Math.max(2, fullDist - startOff - endOff);
  const angle = Math.atan2(dy, dx);
  lane.group.visible = true;
  lane.group.position.set(fromX + (dx / fullDist) * startOff, 0, fromY + (dy / fullDist) * startOff);
  lane.group.rotation.y = -angle;

  const fade = world.passLane && !world.shotMode ? Math.min(1, world.passLane.timer / 0.35) : 1;
  lane.beam.scale.set(span, 1, 3.4);
  lane.beam.material.opacity = 0.86 * fade;
  lane.head.position.set(span + 0.3, 0.13, 0);
  lane.head.material.opacity = 0.95 * fade;

  const phase = world.shotMode ? 0.55 : (world.time * 1.45) % 1;
  for (let i = 0; i < lane.chevrons.length; i++) {
    const ch = lane.chevrons[i];
    const frac = (i + phase) / lane.chevrons.length;
    ch.position.set(frac * Math.max(1, span - 1.6), 0.125, 0);
    ch.material.opacity = (0.35 + 0.6 * Math.sin(frac * Math.PI)) * fade;
  }
}

function buildPresserPool(group, maxAniso) {
  const tex = createPressureArcTexture(maxAniso);
  const geo = new THREE.PlaneGeometry(11.6, 11.6);
  geo.rotateX(-Math.PI / 2);
  const pool = [];
  for (let i = 0; i < MAX_PRESSERS; i++) {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    mesh.position.y = 0.12;
    mesh.visible = false;
    group.add(mesh);
    pool.push(mesh);
  }
  return pool;
}

function updatePressers(pool, world, playing) {
  let idx = 0;
  if (playing) {
    const pulse = world.shotMode ? 1.0 : 0.88 + Math.sin(world.time * 8) * 0.12;
    for (const p of world.players) {
      if (!p.isPressing || idx >= pool.length) continue;
      const tx = p.pressTargetX ?? world.ball.x;
      const ty = p.pressTargetY ?? world.ball.y;
      const mesh = pool[idx++];
      mesh.visible = true;
      mesh.position.set(p.x, 0.12, p.y);
      mesh.rotation.y = -Math.atan2(ty - p.y, tx - p.x);
      mesh.material.opacity = 0.94 * pulse;
    }
  }
  for (let i = idx; i < pool.length; i++) pool[i].visible = false;
}

function buildRunArrowPool(group, maxAniso) {
  const tex = createDashedRunTexture(maxAniso);
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0.5, 0, 0);
  const pool = [];
  for (let i = 0; i < MAX_RUN_ARROWS; i++) {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.82, depthWrite: false }),
    );
    mesh.position.y = 0.105;
    mesh.visible = false;
    group.add(mesh);
    pool.push(mesh);
  }
  return pool;
}

function updateRunArrows(pool, world, playing) {
  let idx = 0;
  if (playing) {
    for (const p of world.players) {
      if (!p.runArrow || idx >= pool.length) continue;
      const dx = p.runArrow.toX - p.x;
      const dy = p.runArrow.toY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 5.5) continue;
      const startOff = 3.2;
      const len = Math.max(4, Math.min(20, dist - startOff));
      const mesh = pool[idx++];
      mesh.visible = true;
      mesh.position.set(p.x + (dx / dist) * startOff, 0.105, p.y + (dy / dist) * startOff);
      mesh.rotation.y = -Math.atan2(dy, dx);
      mesh.scale.set(len, 1, 3.1);
      mesh.material.opacity = p.runArrow.alpha ?? 0.82;
    }
  }
  for (let i = idx; i < pool.length; i++) pool[i].visible = false;
}

function buildSprintFxPool(group, maxAniso) {
  const streakTex = createSpeedLineTexture(maxAniso);
  const dustTex = createDustPuffTexture(maxAniso);
  const streakGeo = new THREE.PlaneGeometry(5.6, 0.48);
  const dustGeo = new THREE.PlaneGeometry(1.85, 1.85);
  dustGeo.rotateX(-Math.PI / 2);
  const pool = [];

  for (let i = 0; i < MAX_SPRINTERS; i++) {
    const root = new THREE.Group();
    root.visible = false;
    for (const [x, y, z, s] of [[-3.2, 1.5, -0.95, 1.0], [-4.1, 2.35, 0.15, 1.15], [-3.4, 1.15, 0.95, 0.9]]) {
      const m = new THREE.Mesh(
        streakGeo,
        new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.scale.set(s, 1, 1);
      m.rotation.x = -0.58;
      root.add(m);
    }
    for (const [x, y, z, s, op] of [[-2.2, 0.2, -0.7, 1.05, 0.62], [-3.7, 0.25, 0.6, 1.25, 0.48], [-5.1, 0.3, -0.2, 0.95, 0.32]]) {
      const d = new THREE.Mesh(
        dustGeo,
        new THREE.MeshBasicMaterial({ map: dustTex, transparent: true, opacity: op, depthWrite: false }),
      );
      d.position.set(x, y, z);
      d.scale.setScalar(s);
      root.add(d);
    }
    group.add(root);
    pool.push(root);
  }
  return pool;
}

function updateSprintFx(pool, world, playing) {
  let idx = 0;
  if (playing) {
    for (const p of world.players) {
      if (!p.sprinting || idx >= pool.length) continue;
      if (Math.hypot(p.vx, p.vy) < 4) continue;
      const rig = pool[idx++];
      rig.visible = true;
      rig.position.set(p.x, 0, p.y);
      rig.rotation.y = -Math.atan2(p.vy, p.vx);
    }
  }
  for (let i = idx; i < pool.length; i++) pool[i].visible = false;
}
