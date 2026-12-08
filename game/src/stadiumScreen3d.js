// Large far-stand stadium video screen / jumbotron synced to live HUD score, clock, and goal state.

import * as THREE from '../vendor/three.module.min.js';
import { TEAMS } from './constants.js';
import { formatMatchClock, getHalfLabel } from './matchClock.js';

export function createStadiumScreen3D(group, maxAniso = 8) {
  const holder = new THREE.Group();
  // Positioned in the far stand right-center upper tier so it never clashes with top-left HUD,
  // top-center GOAL!/FT overlays, balcony banners, or the far-right corner floodlight tower.
  holder.position.set(35.8, 15.35, -45.2);
  holder.rotation.set(0.05, -0.15, 0);

  const screenW = 21.4;
  const screenH = 7.4;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x263852, roughness: 0.48, metalness: 0.72 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0b1322, roughness: 0.6, metalness: 0.4 });

  // Heavy structural gantry columns anchoring the jumbotron between balcony and roof canopy
  for (const sx of [-7.4, 7.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 11.4, 1.1), steelMat);
    post.position.set(sx, 0.2, -0.95);
    holder.add(post);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(screenW + 2.4, 0.9, 1.4), steelMat);
  topBeam.position.set(0, screenH * 0.5 + 0.85, -0.35);
  holder.add(topBeam);

  // Outer dark aluminum bezel housing
  const casing = new THREE.Mesh(new THREE.BoxGeometry(screenW + 1.5, screenH + 1.3, 1.15), housingMat);
  casing.position.set(0, 0, -0.45);
  holder.add(casing);

  // Glowing side trim bars in Home sky-blue & Away orange
  const leftTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, screenH + 0.9, 0.5),
    new THREE.MeshBasicMaterial({ color: 0x2ec8ff }),
  );
  leftTrim.position.set(-(screenW * 0.5 + 0.55), 0, 0.12);
  holder.add(leftTrim);

  const rightTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, screenH + 0.9, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xff6b22 }),
  );
  rightTrim.position.set(screenW * 0.5 + 0.55, 0, 0.12);
  holder.add(rightTrim);

  // Soft LED screen spill glow sprite behind the display
  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createScreenGlowTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.42,
  }));
  glowSprite.position.set(0, 0, 0.5);
  glowSprite.scale.set(screenW * 1.45, screenH * 1.9, 1);
  holder.add(glowSprite);

  // Live canvas display surface
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;

  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  display.position.set(0, 0, 0.22);
  holder.add(display);

  group.add(holder);

  const screenState = { holder, canvas, ctx, texture, lastKey: '' };
  drawScreenCanvas(screenState, 0, 0, '00:00', '1ST', false, 'home');
  return screenState;
}

export function updateStadiumScreen3D(screen, clock, celebration) {
  if (!screen || !clock) return;
  const home = clock.score?.home ?? 0;
  const away = clock.score?.away ?? 0;
  const timeStr = formatMatchClock(clock.realElapsed ?? 0);
  const halfStr = getHalfLabel(clock);
  const goalActive = Boolean(celebration?.active);
  const goalTeam = celebration?.teamId || 'home';
  const key = `${home}-${away}|${timeStr}|${halfStr}|${goalActive ? goalTeam : ''}`;
  if (key === screen.lastKey) return;
  screen.lastKey = key;
  drawScreenCanvas(screen, home, away, timeStr, halfStr, goalActive, goalTeam);
}

function drawScreenCanvas(screen, home, away, timeStr, halfStr, goalActive, goalTeam) {
  const { ctx, canvas, texture } = screen;
  const W = canvas.width;
  const H = canvas.height;

  // Deep LED stadium screen backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#071428');
  bg.addColorStop(0.55, '#0b1e3b');
  bg.addColorStop(1, '#061020');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Side team-colour header washes
  const homeGlow = ctx.createLinearGradient(0, 0, W * 0.42, 0);
  homeGlow.addColorStop(0, 'rgba(30, 167, 253, 0.42)');
  homeGlow.addColorStop(1, 'rgba(30, 167, 253, 0)');
  ctx.fillStyle = homeGlow;
  ctx.fillRect(0, 0, W * 0.42, H);

  const awayGlow = ctx.createLinearGradient(W, 0, W * 0.58, 0);
  awayGlow.addColorStop(0, 'rgba(255, 100, 34, 0.42)');
  awayGlow.addColorStop(1, 'rgba(255, 100, 34, 0)');
  ctx.fillStyle = awayGlow;
  ctx.fillRect(W * 0.58, 0, W * 0.42, H);

  // Top stadium bar
  ctx.fillStyle = goalActive
    ? (goalTeam === 'away' ? '#ff6422' : '#1ea7fd')
    : 'rgba(14, 34, 62, 0.96)';
  ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(goalActive ? 'GOAL!  ·  FLOODLIGHT ARENA' : 'FLOODLIGHT ARENA  ·  LIVE', W * 0.5, 36);

  // Bold team codes
  ctx.font = '900 94px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7ce0ff';
  ctx.fillText(TEAMS.home.short, 44, 198);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb35c';
  ctx.fillText(TEAMS.away.short, W - 44, 198);

  // Giant central score digits
  ctx.textAlign = 'center';
  ctx.font = '900 156px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${home} - ${away}`, W * 0.5, 204);

  // Bottom live clock strip
  ctx.fillStyle = 'rgba(4, 10, 20, 0.85)';
  ctx.fillRect(0, H - 76, W, 76);
  ctx.fillStyle = halfStr === 'FT' ? '#ffd54f' : '#8de4ff';
  ctx.font = '900 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${halfStr}   ${timeStr}`, W * 0.5, H - 36);

  // Subtle LED horizontal scanlines for authentic jumbotron texture
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 2);

  // Crisp inner LED border
  ctx.strokeStyle = 'rgba(180, 232, 255, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  texture.needsUpdate = true;
}

function createScreenGlowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, 'rgba(140, 220, 255, 0.72)');
  g.addColorStop(0.5, 'rgba(60, 150, 255, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
