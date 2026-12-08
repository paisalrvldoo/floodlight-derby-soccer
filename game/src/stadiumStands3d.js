// Multi-tier curved stadium stands, corner wrap bowls, roof canopy, floodlight gantries, and atmospheric haze.

import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './constants.js';

export const STAND_SPEC = {
  farHalfX: 54,
  cornerRadius: 16.5,
  cornerCenterZ: -23.0,
  endMinZ: -23.0,
  endMaxZ: 34.0,
  farCurveDepth: 2.6,
  lowerRows: [
    { off: 0.7, y: 2.35 },
    { off: 3.1, y: 4.05 },
    { off: 5.5, y: 5.75 },
  ],
  upperRows: [
    { off: 8.8, y: 12.1 },
    { off: 11.2, y: 14.3 },
    { off: 13.6, y: 16.5 },
  ],
};

/** Maps a bowl coordinate along far stand, curved corners, or end stands to world (x, z, rotY). */
export function sampleBowlPoint(zone, t, radialOff) {
  const S = STAND_SPEC;
  if (zone === 'far') {
    const x = t * S.farHalfX;
    const curveZ = -S.farCurveDepth * (1 - t * t);
    const z = -39.2 + curveZ - radialOff;
    const slope = (2 * S.farCurveDepth * t) / S.farHalfX;
    return { x, z, rotY: Math.atan(slope) };
  }
  if (zone === 'cornerL' || zone === 'cornerR') {
    const side = zone === 'cornerL' ? -1 : 1;
    const angle = t * (Math.PI * 0.5); // 0 = end stand junction, PI/2 = far stand junction
    const r = S.cornerRadius + radialOff;
    const cx = side * (S.farHalfX - 1.5);
    const cz = S.cornerCenterZ;
    const x = cx + side * Math.cos(angle) * r;
    const z = cz - Math.sin(angle) * r;
    const rotY = Math.atan2(-side * Math.cos(angle), Math.sin(angle));
    return { x, z, rotY };
  }
  const side = zone === 'endL' ? -1 : 1;
  const z = S.endMinZ + t * (S.endMaxZ - S.endMinZ);
  const x = side * (S.farHalfX - 1.5 + S.cornerRadius + radialOff);
  return { x, z, rotY: side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5 };
}

export function buildGrandStands(group) {
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x152236, roughness: 0.9 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1f324e, roughness: 0.84 });
  const darkVoidMat = new THREE.MeshStandardMaterial({ color: 0x070d18, roughness: 0.95 });
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0x223654, roughness: 0.72, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0c1627, roughness: 0.65, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x384d6b, roughness: 0.45, metalness: 0.68 });
  const skyboxGlassMat = new THREE.MeshBasicMaterial({ color: 0x325d8a });

  const zones = [
    { zone: 'far', segs: 14 },
    { zone: 'cornerL', segs: 5 },
    { zone: 'cornerR', segs: 5 },
    { zone: 'endL', segs: 6 },
    { zone: 'endR', segs: 6 },
  ];

  for (const { zone, segs } of zones) {
    for (let s = 0; s < segs; s++) {
      const t0 = zone === 'far' ? -1 + (2 * s) / segs : s / segs;
      const t1 = zone === 'far' ? -1 + (2 * (s + 1)) / segs : (s + 1) / segs;
      const tm = (t0 + t1) * 0.5;
      const isHome = zone === 'cornerL' || zone === 'endL' || (zone === 'far' && tm < 0);
      const ribbonHex = isHome ? 0x2ec8ff : 0xff6b22;

      // Pitch-side parapet wall
      addBowlSegment(group, zone, t0, t1, -0.4, 2.2, 1.0, concreteMat, 1.1);

      // Lower tier (3 steep concrete seating steps)
      STAND_SPEC.lowerRows.forEach((row, idx) => {
        addBowlSegment(group, zone, t0, t1, row.off, row.y, 2.65, idx % 2 === 0 ? concreteMat : stepMat, row.y * 0.5);
      });

      // Recessed dark concourse void between lower & upper tiers + structural columns
      addBowlSegment(group, zone, t0, t1, 7.6, 4.4, 3.4, darkVoidMat, 8.6);
      if (s % 2 === 0) {
        const colPt = sampleBowlPoint(zone, tm, 6.9);
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.0, 0.95), steelMat);
        col.position.set(colPt.x, 8.8, colPt.z);
        col.rotation.y = colPt.rotY;
        group.add(col);
      }

      // Cantilevered upper-tier balcony fascia + glowing LED team-colour ribbon
      addBowlSegment(group, zone, t0, t1, 6.6, 2.2, 2.6, balconyMat, 11.15);
      addBowlSegment(
        group, zone, t0, t1, 5.25, 0.52, 0.45,
        new THREE.MeshBasicMaterial({ color: ribbonHex }), 12.05,
      );

      // Upper tier (3 steeper seating steps rising high toward the canopy)
      STAND_SPEC.upperRows.forEach((row, idx) => {
        addBowlSegment(group, zone, t0, t1, row.off, row.y - 10.0, 2.65, idx % 2 === 0 ? stepMat : concreteMat, 10.0 + (row.y - 10.0) * 0.5);
      });

      // Upper hospitality skybox wall & rear structural backing
      addBowlSegment(group, zone, t0, t1, 15.8, 5.6, 1.4, darkVoidMat, 19.6);
      addBowlSegment(group, zone, t0, t1, 15.0, 1.45, 0.35, skyboxGlassMat, 18.9);

      // Cantilevered roof canopy overhanging the upper bowl + glowing canopy front trim
      const roof = addBowlSegment(group, zone, t0, t1, 10.0, 1.25, 14.0, roofMat, 21.1, true);
      if (roof) roof.rotateX(0.14);
      addBowlSegment(
        group, zone, t0, t1, 3.1, 0.48, 0.55,
        new THREE.MeshBasicMaterial({ color: 0x9ce0ff }), 20.1,
      );

      // Radial steel roof trusses under the canopy
      if (s % 2 === 0) {
        const truss = addBowlSegment(group, zone, t0, t1, 9.6, 0.55, 13.0, steelMat, 20.45, true);
        if (truss) {
          truss.scale.x = 0.08;
          truss.rotateX(0.14);
        }
      }
    }
  }
}

function addBowlSegment(group, zone, t0, t1, radialOff, height, depth, mat, centerY, isRoof = false) {
  const p0 = sampleBowlPoint(zone, t0, radialOff);
  const p1 = sampleBowlPoint(zone, t1, radialOff);
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return null;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len + 0.65, height, depth), mat);
  mesh.position.set((p0.x + p1.x) * 0.5, centerY, (p0.z + p1.z) * 0.5);
  const mid = sampleBowlPoint(zone, (t0 + t1) * 0.5, radialOff);
  mesh.rotation.y = mid.rotY;
  if (!isRoof) mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function buildGrandFloodlights(group) {
  const glowTex = createStarGlowTexture('#ffffff', '#8ad6ff');
  const beamTex = createLightConeTexture();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4f6e, roughness: 0.45, metalness: 0.72 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x152236, roughness: 0.55 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const outerBeamGeo = new THREE.CylinderGeometry(24, 3.8, 76, 20, 1, true);
  const innerBeamGeo = new THREE.CylinderGeometry(11, 2.0, 66, 16, 1, true);

  // Corner roof-mounted towers + overhead canopy light gantries (clear of goals and video screen)
  const rigs = [
    { x: -62, y: 20.0, z: -38.5, target: [-10, 0, -2], width: 12.0, height: 4.6, beamOp: 0.21, tower: true },
    { x: 62, y: 20.0, z: -38.5, target: [10, 0, -2], width: 12.0, height: 4.6, beamOp: 0.21, tower: true },
    { x: -18, y: 20.4, z: -42.6, target: [-10, 0, 4], width: 10.5, height: 3.4, beamOp: 0.14, tower: false },
    { x: 8, y: 20.4, z: -42.6, target: [10, 0, 4], width: 10.5, height: 3.4, beamOp: 0.14, tower: false },
    { x: -72, y: 26.0, z: 24.0, target: [-16, 0, 8], width: 10.0, height: 4.0, beamOp: 0.13, tower: true },
    { x: 72, y: 26.0, z: 24.0, target: [16, 0, 8], width: 10.0, height: 4.0, beamOp: 0.13, tower: true },
  ];

  const sprites = [];
  for (const r of rigs) {
    if (r.tower) {
      // Twin-leg steel pylon anchored behind the corner canopy
      for (const off of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, r.y + 4, 8), steelMat);
        leg.position.set(r.x + off, (r.y + 4) * 0.5, r.z - 2.4);
        group.add(leg);
      }
      const brace = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.55), steelMat);
      brace.position.set(r.x, r.y - 2.0, r.z - 2.4);
      group.add(brace);
    } else {
      // Roof gantry suspension struts
      for (const off of [-3.4, 3.4]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 0.55), steelMat);
        strut.position.set(r.x + off, r.y + 1.4, r.z - 0.8);
        group.add(strut);
      }
    }

    const bank = new THREE.Group();
    bank.position.set(r.x, r.y, r.z);
    bank.lookAt(r.target[0], r.target[1], r.target[2]);

    bank.add(new THREE.Mesh(new THREE.BoxGeometry(r.width, r.height, 1.4), headMat));
    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(r.width - 1.1, r.height - 0.9), lampMat);
    lamps.position.z = 0.74;
    bank.add(lamps);

    // Volumetric light cones cutting down through the night air
    const outerBeam = new THREE.Mesh(
      outerBeamGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xbfe8ff,
        transparent: true,
        opacity: r.beamOp,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    outerBeam.rotation.x = Math.PI * 0.5;
    outerBeam.position.z = 38.5;
    bank.add(outerBeam);

    const innerBeam = new THREE.Mesh(
      innerBeamGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xfff8e2,
        transparent: true,
        opacity: r.beamOp * 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    innerBeam.rotation.x = Math.PI * 0.5;
    innerBeam.position.z = 33.5;
    bank.add(innerBeam);
    group.add(bank);

    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: r.tower ? 0.64 : 0.42,
    }));
    sp.position.set(r.x * 0.97, r.y - 0.2, r.z * 0.97);
    const sc = r.tower ? 19 : 13;
    sp.scale.set(sc, sc, 1);
    group.add(sp);
    sprites.push(sp);
  }

  return sprites;
}

export function buildAtmosphericHaze(group) {
  const hazeTex = createHazeGradientTexture();
  const makeMat = (color, opacity) => new THREE.MeshBasicMaterial({
    map: hazeTex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Soft cool stadium night-air haze curtain separating pitch apron from rising stands
  const farHaze = new THREE.Mesh(new THREE.PlaneGeometry(168, 20), makeMat(0x7ac8ff, 0.12));
  farHaze.position.set(0, 10.2, -38.4);
  group.add(farHaze);

  // Upper canopy mist scatter layer catching floodlight bounce
  const highHaze = new THREE.Mesh(new THREE.PlaneGeometry(182, 14), makeMat(0xcceeff, 0.09));
  highHaze.position.set(0, 17.5, -45.5);
  group.add(highHaze);

  // Side end-stand haze layers flanking behind both goals
  for (const s of [-1, 1]) {
    const sideHaze = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 18),
      makeMat(s < 0 ? 0x55beff : 0xff9452, 0.11),
    );
    sideHaze.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    sideHaze.position.set(s * (PITCH.halfW + 12.6), 10.0, 2);
    group.add(sideHaze);
  }
}

function createHazeGradientTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.58, 'rgba(255,255,255,0.34)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLightConeTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255, 252, 240, 0.94)');
  g.addColorStop(0.24, 'rgba(215, 242, 255, 0.48)');
  g.addColorStop(0.65, 'rgba(170, 224, 255, 0.16)');
  g.addColorStop(1, 'rgba(150, 210, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarGlowTexture(innerHex, outerHex) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const cx = 128;
  const cy = 128;

  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 124);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.22, outerHex);
  g.addColorStop(0.55, 'rgba(120, 200, 255, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(cx, cy);
  const drawRay = (angle, len, thickness, alpha) => {
    ctx.save();
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(-len, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, `rgba(255,253,245,${alpha})`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-len, -thickness * 0.5, len * 2, thickness);
    ctx.restore();
  };
  drawRay(0, 124, 10, 0.88);
  drawRay(Math.PI * 0.5, 88, 6, 0.58);
  drawRay(Math.PI * 0.25, 74, 4, 0.36);
  drawRay(-Math.PI * 0.25, 74, 4, 0.36);
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
