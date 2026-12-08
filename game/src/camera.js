// Broadcast angled perspective camera mapping world (wx, wy, wz) to canvas (sx, sy).
// Exact planar homography keeps all pitch markings straight and both goals inside the frame.

import { PITCH } from './constants.js';

const CAM_DIST = 130;
const PERSP = 0.72;

export function createCamera(width, height) {
  const cam = {
    width: Math.max(1, width),
    height: Math.max(1, height),
    cx: width * 0.5,
    unitX: 1,
    unitZ: 1,
    horizonY: 0,
    baseDepthY: 1,
    pFar: 1,
    pNear: 1,
    shakeX: 0,
    shakeY: 0,
    shakeTime: 0,
  };
  resizeCamera(cam, width, height);
  return cam;
}

export function resizeCamera(cam, width, height) {
  cam.width = Math.max(1, width);
  cam.height = Math.max(1, height);
  cam.cx = cam.width * 0.5;

  const pFar = CAM_DIST / (CAM_DIST - (-PITCH.halfH) * PERSP);
  const pNear = CAM_DIST / (CAM_DIST - PITCH.halfH * PERSP);
  cam.pFar = pFar;
  cam.pNear = pNear;

  // Fit 16:10-like safe proportions inside any desktop viewport
  const effW = Math.min(cam.width, cam.height * 1.72);
  const effH = Math.min(cam.height, cam.width / 1.45);
  const topFrac = 0.258;
  const botFrac = 0.892;
  const topY = cam.height * 0.5 - effH * 0.5 + effH * topFrac;
  const botY = cam.height * 0.5 - effH * 0.5 + effH * botFrac;

  cam.baseDepthY = (botY - topY) / (pNear - pFar);
  cam.horizonY = topY - cam.baseDepthY * pFar;
  cam.unitX = effW * 0.00705;
  cam.unitZ = effH * 0.0152;
}

export function depthScale(wy) {
  return CAM_DIST / (CAM_DIST - wy * PERSP);
}

export function worldToScreen(cam, wx, wy, wz = 0) {
  const p = depthScale(wy);
  return {
    x: cam.cx + wx * cam.unitX * p + cam.shakeX,
    y: cam.horizonY + cam.baseDepthY * p - wz * cam.unitZ * p + cam.shakeY,
    scale: p,
  };
}

export function screenToWorld(cam, sx, sy) {
  const p = Math.max(0.25, (sy - cam.shakeY - cam.horizonY) / cam.baseDepthY);
  const wy = (CAM_DIST / PERSP) * (1 - 1 / p);
  const wx = (sx - cam.shakeX - cam.cx) / (cam.unitX * p);
  return { x: wx, y: wy };
}

export function triggerCameraShake(cam, duration = 0.35) {
  cam.shakeTime = Math.max(cam.shakeTime, duration);
}

export function updateCameraShake(cam, dt, rng) {
  if (cam.shakeTime > 0) {
    cam.shakeTime = Math.max(0, cam.shakeTime - dt);
    const amp = 6 * (cam.shakeTime / 0.35);
    cam.shakeX = (rng() * 2 - 1) * amp;
    cam.shakeY = (rng() * 2 - 1) * amp;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }
}
