// World geometry, team palettes, match timing, and tuning constants for FLOODLIGHT DERBY.

export const PITCH = {
  halfW: 54,
  halfH: 33,
  goalHalfY: 7.4,
  goalDepth: 4.2,
  goalHeight: 4.8,
  penaltyW: 15.5,
  penaltyHalfY: 16.5,
  sixYardW: 6.2,
  sixYardHalfY: 10.5,
  penaltySpotX: 43.2,
  centreCircleR: 9.2,
  cornerArcR: 2.2,
};

export const MATCH = {
  realDurationSec: 180,     // 3 real minutes = 90:00 match clock
  halfRealSec: 90,          // 90 real seconds per half
  halftimePauseSec: 2.6,
  goalCelebrateSec: 2.8,
  kickoffFreezeSec: 0.7,
};

export const PHYSICS = {
  gravity: 42,
  ballRadius: 1.08,
  groundFriction: 0.985,
  airDrag: 0.996,
  bounceRestitution: 0.62,
  playerRadius: 1.75,
  playerWalkSpeed: 18.5,
  playerSprintSpeed: 28.5,
  gkSpeed: 19.0,
  staminaDrain: 0.42,
  staminaRecover: 0.24,
  tackleRange: 4.2,
  tackleCooldown: 0.85,
  passSpeedMin: 34,
  passSpeedMax: 48,
  shotSpeedMin: 40,
  shotSpeedMax: 72,
  shotLiftMax: 16.5,
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'HARBOR KITES',
    short: 'KIT',
    primary: '#1ea7fd',
    secondary: '#f2f8ff',
    trim: '#0a4f8a',
    shorts: '#eaf4ff',
    socks: '#1ea7fd',
    gkPrimary: '#16c97b',
    gkSecondary: '#0b4f38',
    accent: '#7ce0ff',
    attackDir: 1, // attacks right goal (+X)
  },
  away: {
    id: 'away',
    name: 'EMBER FOXES',
    short: 'FOX',
    primary: '#ff6422',
    secondary: '#1d1f26',
    trim: '#a62a00',
    shorts: '#1c1e24',
    socks: '#ff6422',
    gkPrimary: '#8c4dff',
    gkSecondary: '#2d145c',
    accent: '#ffb35c',
    attackDir: -1, // attacks left goal (-X)
  },
};

export const AD_BOARDS = [
  { text: 'HARBOR AIR', bg: '#0c2c52', fg: '#7ce0ff', accent: '#1ea7fd' },
  { text: 'EMBER BREW', bg: '#3b150c', fg: '#ffb35c', accent: '#ff6422' },
  { text: 'FLOODLIGHT CUP', bg: '#131d2e', fg: '#ffffff', accent: '#ffd54f' },
  { text: 'KITEWORKS', bg: '#0b3556', fg: '#e6f6ff', accent: '#36c5f0' },
  { text: 'FOXGLOVE GEAR', bg: '#2b1815', fg: '#ffd7b8', accent: '#ff6422' },
  { text: 'NORTH QUAY', bg: '#0f2830', fg: '#8ff5cc', accent: '#16c97b' },
];
