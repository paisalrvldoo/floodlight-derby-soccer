// Procedural canvas textures for 3D tactical pitch overlays: pass lane, pressure chevrons, run arrows, sprint FX.

import * as THREE from '../vendor/three.module.min.js';

function makeTex(cv, maxAniso) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPassBeamTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  const vGrad = ctx.createLinearGradient(0, 0, 0, 128);
  vGrad.addColorStop(0, 'rgba(56, 234, 255, 0)');
  vGrad.addColorStop(0.28, 'rgba(64, 236, 255, 0.36)');
  vGrad.addColorStop(0.5, 'rgba(185, 252, 255, 0.78)');
  vGrad.addColorStop(0.72, 'rgba(64, 236, 255, 0.36)');
  vGrad.addColorStop(1, 'rgba(56, 234, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(224, 254, 255, 0.76)';
  ctx.fillRect(10, 58, 492, 12);
  ctx.fillStyle = 'rgba(84, 240, 255, 0.58)';
  ctx.fillRect(10, 24, 492, 5);
  ctx.fillRect(10, 99, 492, 5);

  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 512, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
  hGrad.addColorStop(0.14, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.88, 'rgba(255,255,255,1)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0.2)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 512, 128);
  return makeTex(cv, maxAniso);
}

export function createPassHeadTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.shadowColor = '#3ceeff';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#c8fcff';
  ctx.strokeStyle = '#14d4ff';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(222, 128);
  ctx.lineTo(66, 36);
  ctx.lineTo(104, 128);
  ctx.lineTo(66, 220);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return makeTex(cv, maxAniso);
}

export function createLaneChevronTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 192;
  cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.shadowColor = '#28e6ff';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#d4fdff';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(56, 30);
  ctx.lineTo(148, 96);
  ctx.lineTo(56, 162);
  ctx.stroke();
  return makeTex(cv, maxAniso);
}

export function createPressureArcTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Front-facing crimson pressure arc around pressing defender (+X is toward carrier)
  ctx.shadowColor = '#ff1c30';
  ctx.shadowBlur = 20;
  ctx.strokeStyle = '#ff2838';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 150, -1.1, 1.1);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ff9d92';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 150, -0.98, 0.98);
  ctx.stroke();

  // Two crisp red pressure chevrons aimed at the ball carrier
  const drawChev = (xTip, halfH, w, lw, col) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(28, 4, 8, 0.78)';
    ctx.lineWidth = lw + 9;
    ctx.beginPath();
    ctx.moveTo(xTip - w, cy - halfH);
    ctx.lineTo(xTip, cy);
    ctx.lineTo(xTip - w, cy + halfH);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  drawChev(454, 50, 38, 18, '#ff2d3e');
  drawChev(494, 40, 30, 15, '#ff7d6e');
  return makeTex(cv, maxAniso);
}

export function createDashedRunTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.shadowColor = 'rgba(120, 236, 255, 0.9)';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = 'rgba(232, 252, 255, 0.94)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.setLineDash([42, 28]);
  ctx.beginPath();
  ctx.moveTo(16, 64);
  ctx.lineTo(436, 64);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.lineWidth = 15;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(414, 24);
  ctx.lineTo(486, 64);
  ctx.lineTo(414, 104);
  ctx.stroke();
  return makeTex(cv, maxAniso);
}

export function createSpeedLineTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 32;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(200, 248, 255, 0)');
  g.addColorStop(0.55, 'rgba(220, 252, 255, 0.74)');
  g.addColorStop(0.88, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 7, 256, 18);
  return makeTex(cv, maxAniso);
}

export function createDustPuffTexture(maxAniso) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  g.addColorStop(0, 'rgba(238, 255, 232, 0.88)');
  g.addColorStop(0.5, 'rgba(182, 234, 180, 0.45)');
  g.addColorStop(1, 'rgba(140, 210, 145, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return makeTex(cv, maxAniso);
}
