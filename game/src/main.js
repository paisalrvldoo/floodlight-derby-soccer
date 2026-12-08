// Main game loop, 3D scene synchronization, broadcast camera, and shot-scene entry for FLOODLIGHT DERBY 3D.

import { MATCH } from './constants.js';
import {
  createScene3D,
  resizeScene3D,
  setWideBroadcastCamera,
  triggerCameraShake,
  updateBroadcastCamera,
} from './scene3d.js';
import { createPitch3D, updatePitch3D } from './pitch3d.js';
import { createStadium3D, updateStadium3D } from './stadium3d.js';
import {
  createPlayerMeshes,
  createTeamPlayers,
  resetPlayersForKickoff,
  syncPlayerMeshes,
} from './playerModels3d.js';
import { createBall, resetBall, updateBallPhysics } from './ballPhysics.js';
import { createBall3D, syncBall3D } from './ball3d.js';
import { createTacticalOverlays3D, updateTacticalOverlays3D } from './tacticalOverlays3d.js';
import { createInput } from './input.js';
import { findNearestHomePlayer, updateHumanControl } from './playerActions.js';
import { updateTeamAI } from './teamAI.js';
import { createMatchClock, createMatchStats, resetMatchClock, updateMatchClock } from './matchClock.js';
import { drawScoreboardHud } from './scoreboardHud.js';
import {
  createGoalCelebration,
  drawGoalCelebration,
  triggerGoalCelebration,
  updateGoalCelebration,
} from './goalCelebration.js';
import { createCrowdAudio } from './crowdAudio.js';
import { syncOverlayScreens } from './screens.js';
import { applyShotScene, createRng, parseShotParams } from './shots.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');
const statusEl = document.getElementById('status');

const { shot: shotName, seed } = parseShotParams();
const rng = createRng(seed);

const { renderer, scene, cam } = createScene3D(glCanvas);
const pitch3d = createPitch3D(scene, renderer);
const stadium3d = createStadium3D(scene, rng, renderer);
const input = createInput(hudCanvas);
const audio = createCrowdAudio();

const world = {
  rng,
  time: 0,
  shotMode: false,
  scene,
  players: createTeamPlayers(),
  ball: createBall(),
  clock: createMatchClock(),
  stats: createMatchStats(),
  celebration: createGoalCelebration(scene),
  controlledId: 'home_9',
  passTargetId: null,
  passLane: null,
  aimAngle: 0,
  shotCharge: 0,
};

const playerRig = createPlayerMeshes(scene, world.players, renderer);
const ball3d = createBall3D(scene, renderer);
const tactical3d = createTacticalOverlays3D(scene, renderer);

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function fitCanvases() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  resizeScene3D(renderer, cam, w, h);
}

function startNewMatch() {
  audio.unlock();
  cam.wideMode = false;
  resetMatchClock(world.clock, world.stats);
  resetPlayersForKickoff(world.players, 'home');
  resetBall(world.ball, 0, 0);
  world.celebration.active = false;
  world.celebration.particles.length = 0;
  world.celebration.mesh.count = 0;
  world.controlledId = 'home_9';
  world.passLane = null;
  world.shotCharge = 0;
  announce('Kick off: Harbor Kites versus Ember Foxes');
}

function setupKickoff(team) {
  resetPlayersForKickoff(world.players, team);
  resetBall(world.ball, 0, 0);
  world.controlledId = findNearestHomePlayer(world.players, 0, 0)?.id ?? 'home_9';
  world.passLane = null;
  world.shotCharge = 0;
}

function step(dt) {
  world.time += dt;
  updateBroadcastCamera(cam, world.ball, dt, world.rng);
  updateGoalCelebration(world.celebration, dt);

  if (world.shotMode) return;

  if (world.clock.phase === 'title') {
    cam.wideMode = true;
    if (input.state.startPressed) startNewMatch();
    input.consumeFrameEvents();
    return;
  }

  if (world.clock.phase === 'fulltime') {
    cam.wideMode = true;
    if (input.state.restartPressed || input.state.startPressed) startNewMatch();
    input.consumeFrameEvents();
    return;
  }

  const events = {};
  updateMatchClock(world.clock, world.stats, world.ball, dt, events);

  if (events.whistle) {
    audio.playWhistle(events.whistle);
    if (events.whistle === 'fulltime') {
      announce(`Full time. Harbor Kites ${world.clock.score.home}, Ember Foxes ${world.clock.score.away}.`);
    }
  }
  if (events.resetKickoff) setupKickoff(events.resetKickoff);

  if (world.clock.phase === 'playing') {
    if (world.passLane) {
      world.passLane.timer -= dt;
      if (world.passLane.timer <= 0) world.passLane = null;
    }
    updateHumanControl(world, input, cam, dt, events);
    updateTeamAI(world, dt, events);
    updateBallPhysics(world.ball, world.players, dt, events);

    if (events.pass) audio.playPass();
    if (events.shot) audio.playKick(0.9);
    if (events.tackle) audio.playTackle();
    if (events.postHit) {
      audio.playPostHit();
      triggerCameraShake(cam, 0.22);
    }
    if (events.save) audio.playKick(0.5);

    if (events.goal) {
      const scoringTeam = events.goal;
      world.clock.score[scoringTeam]++;
      world.clock.phase = 'goal';
      world.clock.phaseTimer = MATCH.goalCelebrateSec;
      world.clock.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
      world.shotCharge = 0;

      const scorer = (world.ball.lastTouchPlayer && world.ball.lastTouchPlayer.team === scoringTeam)
        ? world.ball.lastTouchPlayer
        : world.players.find((p) => p.team === scoringTeam && p.role === 'att');

      for (const p of world.players) {
        if (p.team === scoringTeam) p.celebrate = 1;
      }

      const goalSide = scoringTeam === 'home' ? 1 : -1;
      triggerGoalCelebration(world.celebration, scoringTeam, scorer, cam, goalSide, world.rng);
      triggerCameraShake(cam, 0.35);
      audio.playGoalRoar();
      audio.playWhistle('kickoff');
      announce(`Goal for ${scoringTeam === 'home' ? 'Harbor Kites' : 'Ember Foxes'}! Score ${world.clock.score.home} to ${world.clock.score.away}.`);
    }
  } else if (world.clock.phase === 'goal') {
    updateBallPhysics(world.ball, world.players, dt, events);
    for (const p of world.players) {
      if (p.celebrate > 0) p.runPhase += dt * 7;
    }
  }

  input.consumeFrameEvents();
}

function render() {
  updatePitch3D(pitch3d, world.ball, world.time);
  updateStadium3D(stadium3d, world.time, world.celebration, world.clock);
  syncPlayerMeshes(playerRig, world.players, world);
  syncBall3D(ball3d, world.ball);
  updateTacticalOverlays3D(tactical3d, world);

  renderer.render(scene, cam.camera);

  const W = cam.width;
  const H = cam.height;
  hudCtx.clearRect(0, 0, W, H);

  drawGoalCelebration(hudCtx, W, H, world.celebration);
  drawScoreboardHud(hudCtx, W, H, world, cam);
  syncOverlayScreens(world);
}

window.addEventListener('resize', fitCanvases);
fitCanvases();
resetPlayersForKickoff(world.players, 'home');

if (shotName) {
  setWideBroadcastCamera(cam);
  applyShotScene(world, cam, shotName, rng);
  render();
  requestAnimationFrame(() => render());
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    step(dt);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
