// Main game loop, simulation wiring, depth-sorted rendering, and shot-scene entry for FLOODLIGHT DERBY.

import { MATCH } from './constants.js';
import { createCamera, resizeCamera, triggerCameraShake, updateCameraShake } from './camera.js';
import { createStadiumFans, drawGoal, drawStadiumAndPitch } from './pitchRenderer.js';
import { createTeamPlayers, drawPlayer, resetPlayersForKickoff } from './playerSprites.js';
import { createBall, drawBall, resetBall, updateBallPhysics } from './ballPhysics.js';
import { createInput } from './input.js';
import { findNearestHomePlayer, updateHumanControl } from './playerActions.js';
import { updateTeamAI } from './teamAI.js';
import { createMatchClock, createMatchStats, resetMatchClock, updateMatchClock } from './matchClock.js';
import { drawScoreboardHud } from './scoreboardHud.js';
import { createGoalCelebration, drawGoalCelebration, triggerGoalCelebration, triggerVictoryConfetti, updateGoalCelebration } from './goalCelebration.js';
import { createCrowdAudio } from './crowdAudio.js';
import { drawAimReticle, drawDustPuffs, drawPassLane, drawPowerShotArc, drawPowerShotBadge, updateDustPuffs } from './pitchOverlays.js';
import { drawFullTimeScreen, drawTitleScreen } from './screens.js';
import { applyShotScene, createRng, parseShotParams } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const statusEl = document.getElementById('status');
let currentDpr = 1;

const { shot: shotName, seed } = parseShotParams();
const rng = createRng(seed);
const cam = createCamera(window.innerWidth, window.innerHeight);
const input = createInput(canvas);
const audio = createCrowdAudio();

const world = {
  rng,
  time: 0,
  shotMode: false,
  fans: createStadiumFans(rng),
  players: createTeamPlayers(),
  ball: createBall(),
  clock: createMatchClock(),
  stats: createMatchStats(),
  celebration: createGoalCelebration(),
  controlledId: 'home_9',
  passTargetId: null,
  passLane: null,
  aimAngle: 0,
  aimWorld: null,
  shotCharge: 0,
  powerShotArc: null,
  powerShotTimer: 0,
  dustPuffs: [],
  showOverheadStamina: false,
};

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function fitCanvas() {
  currentDpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(window.innerWidth));
  const h = Math.max(1, Math.round(window.innerHeight));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.width = Math.round(w * currentDpr);
  canvas.height = Math.round(h * currentDpr);
  ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  resizeCamera(cam, w, h);
}

function startNewMatch() {
  audio.unlock();
  resetMatchClock(world.clock, world.stats);
  resetPlayersForKickoff(world.players, 'home');
  resetBall(world.ball, 0, 0);
  world.celebration.active = false;
  world.celebration.particles.length = 0;
  world.controlledId = 'home_9';
  world.shotCharge = 0;
  world.passLane = null;
  world.powerShotArc = null;
  world.powerShotTimer = 0;
  world.dustPuffs.length = 0;
  announce('Kick off: Harbor Kites versus Ember Foxes');
}

function setupKickoff(team) {
  resetPlayersForKickoff(world.players, team);
  resetBall(world.ball, 0, 0);
  world.controlledId = findNearestHomePlayer(world.players, 0, 0)?.id ?? 'home_9';
  world.shotCharge = 0;
  world.passLane = null;
  world.powerShotArc = null;
  world.powerShotTimer = 0;
}

function step(dt) {
  world.time += dt;
  updateCameraShake(cam, dt, world.rng);
  updateGoalCelebration(world.celebration, dt);

  if (world.shotMode) return;

  if (world.clock.phase === 'title') {
    if (input.state.startPressed) startNewMatch();
    input.consumeFrameEvents();
    return;
  }

  if (world.clock.phase === 'fulltime') {
    if (input.state.restartPressed || input.state.startPressed) startNewMatch();
    input.consumeFrameEvents();
    return;
  }

  const events = {};
  updateMatchClock(world.clock, world.stats, world.ball, dt, events);

  if (events.whistle) {
    audio.playWhistle(events.whistle);
    if (events.whistle === 'fulltime') {
      const { home, away } = world.clock.score;
      for (const p of world.players) {
        p.pressing = false;
        p.sprinting = false;
        if (home > away) {
          p.celebrate = p.team === 'home' ? 1 : 0;
          p.dejected = p.team === 'away' ? 1 : 0;
        } else if (away > home) {
          p.celebrate = p.team === 'away' ? 1 : 0;
          p.dejected = p.team === 'home' ? 1 : 0;
        }
      }
      if (home !== away) {
        triggerVictoryConfetti(world.celebration, home > away ? 'home' : 'away', cam, world.rng);
      }
      announce(`Full time. Harbor Kites ${home}, Ember Foxes ${away}.`);
    }
  }
  if (events.resetKickoff) setupKickoff(events.resetKickoff);

  if (world.clock.phase === 'playing') {
    updateHumanControl(world, input, cam, dt, events);
    updateTeamAI(world, dt, events);
    updateBallPhysics(world.ball, world.players, dt, events);
    updateDustPuffs(world.dustPuffs, world.players, dt, world.rng);
    if (world.powerShotTimer > 0) {
      world.powerShotTimer = Math.max(0, world.powerShotTimer - dt);
      if (world.powerShotTimer <= 0) world.powerShotArc = null;
    }

    if (events.pass) audio.playPass();
    if (events.shot) audio.playKick(0.9);
    if (events.tackle) audio.playTackle();
    if (events.postHit) {
      audio.playPostHit();
      triggerCameraShake(cam, 0.2);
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
        p.pressing = false;
        p.sprinting = false;
        if (p.team === scoringTeam) {
          p.celebrate = scorer && p.id === scorer.id ? 2 : 1;
          p.dejected = 0;
        } else {
          p.celebrate = 0;
          p.dejected = 1;
        }
      }

      const goalSide = scoringTeam === 'home' ? 1 : -1;
      triggerGoalCelebration(world.celebration, scoringTeam, scorer, cam, goalSide, world.rng);
      triggerCameraShake(cam, 0.35);
      audio.playGoalRoar();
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
  const W = cam.width;
  const H = cam.height;
  ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, W, H);

  const isFullTime = world.clock.phase === 'fulltime';
  const ftWinner = isFullTime
    ? (world.clock.score.home > world.clock.score.away ? 'home' : world.clock.score.away > world.clock.score.home ? 'away' : null)
    : null;
  const scoringTeam = world.celebration.flashIntensity > 0.05 ? world.celebration.teamId : ftWinner;
  const crowdFlash = world.celebration.flashIntensity > 0.05 ? world.celebration.flashIntensity : (ftWinner ? 0.45 : 0);
  drawStadiumAndPitch(ctx, cam, world.fans, world.time, crowdFlash, scoringTeam, isFullTime);

  // Draw goal back nets before entities so balls inside the goal sit authentically inside the net
  drawGoal(ctx, cam, -1, world.ball.netBulgeLeft, 'back');
  drawGoal(ctx, cam, 1, world.ball.netBulgeRight, 'back');

  // Ground-plane tactical overlays (pass lane preview, aim reticle, sprint dust puffs, shot arc)
  if (world.clock.phase === 'playing') {
    drawPassLane(ctx, cam, world.passLane?.from, world.passLane?.to);
    drawAimReticle(ctx, cam, world.aimWorld);
    drawDustPuffs(ctx, cam, world.dustPuffs);
    if (world.powerShotArc) drawPowerShotArc(ctx, cam, world.powerShotArc);
  }

  // Depth-sort all players and ball by ground Y coordinate (back to front)
  const drawList = [
    ...world.players.map((p) => ({ kind: 'player', y: p.y, ref: p })),
    { kind: 'ball', y: world.ball.y + 0.15, ref: world.ball },
  ];
  drawList.sort((a, b) => a.y - b.y);

  for (const item of drawList) {
    if (item.kind === 'ball') {
      drawBall(ctx, cam, item.ref);
    } else {
      const p = item.ref;
      const isControlled = p.id === world.controlledId && world.clock.phase !== 'title';
      drawPlayer(ctx, cam, p, {
        isControlled,
        isPassTarget: p.id === world.passTargetId && !isControlled && world.clock.phase === 'playing',
        aimAngle: world.aimAngle,
        shotCharge: isControlled ? world.shotCharge : 0,
        tackleActive: p.tackleTimer > 0,
        showStaminaBar: isControlled && world.clock.phase === 'playing' && (p.sprinting || world.showOverheadStamina),
      });
    }
  }

  // "POWER SHOT" pop label cleanly above pitch entities
  if (world.clock.phase === 'playing' && world.powerShotArc) {
    drawPowerShotBadge(ctx, cam, world.powerShotArc);
  }

  // Draw goal front posts, crossbars, and near side-nets over interior entities
  drawGoal(ctx, cam, -1, world.ball.netBulgeLeft, 'front');
  drawGoal(ctx, cam, 1, world.ball.netBulgeRight, 'front');

  drawGoalCelebration(ctx, W, H, world.celebration);
  drawScoreboardHud(ctx, W, H, world);

  if (world.clock.phase === 'title') {
    drawTitleScreen(ctx, W, H, world.time);
  } else if (world.clock.phase === 'fulltime') {
    drawFullTimeScreen(ctx, W, H, world);
  }
}

window.addEventListener('resize', fitCanvas);
fitCanvas();
resetPlayersForKickoff(world.players, 'home');

if (shotName) {
  applyShotScene(world, cam, shotName, rng);
  render();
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
