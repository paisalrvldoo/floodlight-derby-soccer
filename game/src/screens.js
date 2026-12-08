// Crisp DOM Title screen and upper-middle Full-Time summary panel over the stadium stands.

import { TEAMS } from './constants.js';
import { getPossessionSplit } from './matchClock.js';
import { FOX_CREST_SVG, KITE_CREST_SVG } from './scoreboardHud.js';

let screensDom = null;

function ensureScreensDom() {
  if (screensDom) return screensDom;
  const ui = document.getElementById('ui');
  if (!ui) return null;

  const titleWrap = document.createElement('div');
  titleWrap.className = 'hud-title-wrap hud-hidden';
  titleWrap.innerHTML = `
    <div class="hud-title-card">
      <div class="hud-title-kicker">5-A-SIDE NIGHT STADIUM SOCCER · REAL-TIME 3D</div>
      <div class="hud-title-main">FLOODLIGHT DERBY 3D</div>
      <div class="hud-title-matchup">
        <span class="hud-ft-team is-home">${KITE_CREST_SVG}${TEAMS.home.name}</span>
        <span class="hud-title-vs">VS</span>
        <span class="hud-ft-team is-away">${TEAMS.away.name}${FOX_CREST_SVG}</span>
      </div>
      <div class="hud-title-cta" data-el="cta">CLICK TO KICK OFF</div>
      <div class="hud-title-controls">
        WASD / Arrows: Move &nbsp;·&nbsp; Mouse: Aim &nbsp;·&nbsp; Left Click / Space: Pass<br>
        Hold Right Click / K: Charge Shot &nbsp;·&nbsp; Shift: Sprint &nbsp;·&nbsp; E: Switch &nbsp;·&nbsp; Q: Tackle
      </div>
      <div class="hud-title-note">3-minute match (two 45-min halves) · You control Harbor Kites (Sky Blue)</div>
    </div>`;

  const ftCard = document.createElement('div');
  ftCard.className = 'hud-fulltime hud-hidden';
  ftCard.innerHTML = `
    <div class="hud-ft-head" data-el="head">FULL TIME</div>
    <div class="hud-ft-score-row">
      <span class="hud-ft-team is-home">${KITE_CREST_SVG}${TEAMS.home.short}</span>
      <span class="hud-ft-score" data-el="score">0 - 0</span>
      <span class="hud-ft-team is-away">${TEAMS.away.short}${FOX_CREST_SVG}</span>
    </div>
    <div class="hud-ft-stats">
      ${statRowHtml('shots', 'SHOTS')}
      ${statRowHtml('poss', 'POSSESSION')}
      ${statRowHtml('passes', 'PASSES')}
    </div>
    <div class="hud-ft-cta">PRESS R OR CLICK TO PLAY AGAIN</div>`;

  ui.append(titleWrap, ftCard);
  screensDom = {
    titleWrap,
    ctaEl: titleWrap.querySelector('[data-el="cta"]'),
    ftCard,
    headEl: ftCard.querySelector('[data-el="head"]'),
    scoreEl: ftCard.querySelector('[data-el="score"]'),
    shots: bindStat(ftCard, 'shots'),
    poss: bindStat(ftCard, 'poss'),
    passes: bindStat(ftCard, 'passes'),
  };
  return screensDom;
}

function statRowHtml(key, label) {
  return `<div data-stat="${key}">
    <div class="hud-stat-meta">
      <span data-side="h">0</span>
      <span class="hud-stat-label">${label}</span>
      <span data-side="a">0</span>
    </div>
    <div class="hud-stat-bar">
      <div class="hud-stat-home" data-bar="h" style="width:50%"></div>
      <div class="hud-stat-away" data-bar="a" style="width:50%"></div>
    </div>
  </div>`;
}

function bindStat(root, key) {
  const row = root.querySelector(`[data-stat="${key}"]`);
  return {
    hTxt: row.querySelector('[data-side="h"]'),
    aTxt: row.querySelector('[data-side="a"]'),
    hBar: row.querySelector('[data-bar="h"]'),
    aBar: row.querySelector('[data-bar="a"]'),
  };
}

function setStat(row, homeVal, awayVal, hLabel, aLabel) {
  const total = Math.max(1, homeVal + awayVal);
  const hPct = Math.round((homeVal / total) * 100);
  row.hTxt.textContent = hLabel;
  row.aTxt.textContent = aLabel;
  row.hBar.style.width = `${hPct}%`;
  row.aBar.style.width = `${100 - hPct}%`;
}

export function syncOverlayScreens(world) {
  const d = ensureScreensDom();
  if (!d) return;
  const phase = world.clock.phase;
  d.titleWrap.classList.toggle('hud-hidden', phase !== 'title');
  d.ftCard.classList.toggle('hud-hidden', phase !== 'fulltime');

  if (phase === 'title') {
    const pulse = 0.92 + Math.sin(world.time * 4.5) * 0.08;
    d.ctaEl.style.opacity = pulse.toFixed(3);
  } else if (phase === 'fulltime') {
    const { home, away } = world.clock.score;
    const { stats } = world;
    const poss = getPossessionSplit(stats);
    d.headEl.textContent = home > away
      ? 'FULL TIME · HARBOR KITES WIN'
      : away > home
        ? 'FULL TIME · EMBER FOXES WIN'
        : 'FULL TIME · DERBY DRAW';
    d.scoreEl.textContent = `${home} - ${away}`;
    setStat(d.shots, stats.homeShots, stats.awayShots, String(stats.homeShots), String(stats.awayShots));
    setStat(d.poss, poss.home, poss.away, `${poss.home}%`, `${poss.away}%`);
    setStat(d.passes, stats.homePasses, stats.awayPasses, String(stats.homePasses), String(stats.awayPasses));
  }
}
