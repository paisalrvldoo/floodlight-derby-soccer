// Match clock (3 real minutes -> 90:00), two halves, half-time, full-time, and possession stats.

import { MATCH } from './constants.js';

export function createMatchClock() {
  return {
    phase: 'title',       // 'title' | 'kickoff' | 'playing' | 'goal' | 'halftime' | 'fulltime'
    half: 1,
    realElapsed: 0,       // 0 .. 180 real seconds
    phaseTimer: 0,
    kickoffTeam: 'home',
    score: { home: 0, away: 0 },
  };
}

export function createMatchStats() {
  return {
    homeShots: 0,
    awayShots: 0,
    homePasses: 0,
    awayPasses: 0,
    homePossSec: 1,
    awayPossSec: 1,
  };
}

export function resetMatchClock(clock, stats) {
  clock.phase = 'kickoff';
  clock.half = 1;
  clock.realElapsed = 0;
  clock.phaseTimer = MATCH.kickoffFreezeSec;
  clock.kickoffTeam = 'home';
  clock.score.home = 0;
  clock.score.away = 0;
  stats.homeShots = 0;
  stats.awayShots = 0;
  stats.homePasses = 0;
  stats.awayPasses = 0;
  stats.homePossSec = 1;
  stats.awayPossSec = 1;
}

export function updateMatchClock(clock, stats, ball, dt, events) {
  if (clock.phase === 'title' || clock.phase === 'fulltime') return;

  if (clock.phase === 'kickoff') {
    clock.phaseTimer -= dt;
    if (clock.phaseTimer <= 0) {
      clock.phase = 'playing';
      events.whistle = 'kickoff';
    }
    return;
  }

  if (clock.phase === 'goal') {
    clock.phaseTimer -= dt;
    if (clock.phaseTimer <= 0) {
      clock.phase = 'kickoff';
      clock.phaseTimer = MATCH.kickoffFreezeSec;
      events.resetKickoff = clock.kickoffTeam;
    }
    return;
  }

  if (clock.phase === 'halftime') {
    clock.phaseTimer -= dt;
    if (clock.phaseTimer <= 0) {
      clock.half = 2;
      clock.kickoffTeam = 'away';
      clock.phase = 'kickoff';
      clock.phaseTimer = MATCH.kickoffFreezeSec;
      events.resetKickoff = 'away';
    }
    return;
  }

  // Live playing clock
  clock.realElapsed = Math.min(MATCH.realDurationSec, clock.realElapsed + dt);

  if (ball.lastTouchTeam === 'home') stats.homePossSec += dt;
  else if (ball.lastTouchTeam === 'away') stats.awayPossSec += dt;

  if (clock.half === 1 && clock.realElapsed >= MATCH.halfRealSec) {
    clock.realElapsed = MATCH.halfRealSec;
    clock.phase = 'halftime';
    clock.phaseTimer = MATCH.halftimePauseSec;
    events.whistle = 'halftime';
  } else if (clock.half === 2 && clock.realElapsed >= MATCH.realDurationSec) {
    clock.realElapsed = MATCH.realDurationSec;
    clock.phase = 'fulltime';
    events.whistle = 'fulltime';
  }
}

export function formatMatchClock(realElapsed) {
  const matchSec = Math.round((realElapsed / MATCH.realDurationSec) * 90 * 60);
  const mins = Math.floor(matchSec / 60);
  const secs = matchSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getHalfLabel(clock) {
  if (clock.phase === 'fulltime') return 'FT';
  if (clock.phase === 'halftime') return 'HT';
  return clock.half === 1 ? '1ST' : '2ND';
}

export function getPossessionSplit(stats) {
  const total = Math.max(0.001, stats.homePossSec + stats.awayPossSec);
  const homePct = Math.round((stats.homePossSec / total) * 100);
  return { home: homePct, away: 100 - homePct };
}
