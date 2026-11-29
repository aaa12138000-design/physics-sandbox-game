// Tumble Yard — game loop, HUD wiring and state machine.
// Build with the mouse, press SPACE to run the physics, knock all six
// target crates off the shelf. Original game: no copied names, art or levels.

import { WORLD, GRAVITY, EARTH_G, LIMITS, PARTS } from './config.js';
import { newState, resetChallenge, clearPlayerParts, spawnPart, updateScore, updateHeight, updateDistance } from './world.js';
import { stepWorld, wakeAll } from './physics.js';
import { render, spawnBurst, spawnConfetti, particles } from './render.js';
import { bindInput, applyMouse } from './input.js';
import { applyShot } from './shots.js';
import { ensureAudio, thud, crash, click, pop, fanfare } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = newState();
let gravity = EARTH_G;
let playing = false;
let shotName = '';
let lastImpactAt = 0;
let crashCount = 0;
let crashWindowAt = 0;

// ---- HUD --------------------------------------------------------------------

const el = (id) => document.getElementById(id);
const hud = {
  mode: el('hud-mode'),
  score: el('hud-score'),
  height: el('hud-height'),
  dist: el('hud-dist'),
  gravity: el('hud-gravity'),
  message: el('hud-message'),
  playBtn: el('btn-play'),
  resetBtn: el('btn-reset'),
  clearBtn: el('btn-clear'),
  gravityBtn: el('btn-gravity'),
  wreckerBtn: el('btn-wrecker'),
};

function fmt(n, unit) {
  return `${n.toFixed(1)} ${unit}`;
}

function refreshHud() {
  hud.mode.textContent = state.mode === 'build' ? 'BUILD' : 'PLAY';
  hud.mode.className = state.mode === 'build' ? 'mode-build' : 'mode-play';
  hud.score.textContent = `${state.score} / 6 crates`;
  hud.height.textContent = fmt(state.bestHeight, 'm tower');
  hud.dist.textContent = fmt(state.bestDist, 'm roll');
  hud.gravity.textContent = GRAVITY[state.gravityKey].label;
  hud.playBtn.textContent = state.mode === 'build' ? '▶ Play (Space)' : '❚❚ Pause (Space)';
  hud.message.textContent = state.message;
  hud.message.style.visibility = state.message ? 'visible' : 'hidden';
  statusEl.textContent = `Tumble Yard. ${state.mode} mode. ${state.score} of 6 crates knocked down. Best tower ${state.bestHeight.toFixed(1)} metres. Best roll ${state.bestDist.toFixed(1)} metres.`;
}

function showMessage(text, ms = 2600) {
  state.message = text;
  state.messageUntil = ms === Infinity ? Infinity : performance.now() + ms;
  refreshHud();
}

// ---- actions ------------------------------------------------------------------

function togglePlay() {
  ensureAudio();
  if (state.mode === 'build') {
    state.mode = 'play';
    wakeAll(state.bodies);
    state.ghost = null;
    showMessage('Physics running — drag parts to fling them!');
  } else {
    state.mode = 'build';
    state.ghost = null;
    showMessage('Build mode — place parts, then press Space');
  }
  click();
  refreshHud();
}

function doReset() {
  ensureAudio();
  resetChallenge(state);
  state.mode = 'build';
  state.ghost = null;
  particles.length = 0;
  showMessage('Yard reset — six crates back on the shelf');
  click();
  refreshHud();
}

function doClear() {
  ensureAudio();
  clearPlayerParts(state);
  showMessage('Player parts cleared');
  click();
  refreshHud();
}

function cycleGravity() {
  ensureAudio();
  const keys = ['moon', 'earth', 'jupiter'];
  const i = (keys.indexOf(state.gravityKey) + 1) % keys.length;
  state.gravityKey = keys[i];
  gravity = EARTH_G * GRAVITY[state.gravityKey].mult;
  wakeAll(state.bodies);
  showMessage(`Gravity: ${GRAVITY[state.gravityKey].label}`);
  click();
  refreshHud();
}

function dropWrecker() {
  ensureAudio();
  if (state.bodies.filter((b) => b.isPlayer).length >= LIMITS.maxParts) {
    showMessage('Too many parts — clear some first');
    return;
  }
  const x = 200 + Math.random() * 880;
  const w = spawnPart(state, 'wrecker', x, 90, 0);
  if (w) {
    w.vy = 40;
    pop();
    showMessage('Wrecker dropped!');
    refreshHud();
  }
}

// ---- toolbar ------------------------------------------------------------------

function buildToolbar() {
  const bar = el('toolbar');
  const defs = [
    ['box', '1 · Crate'],
    ['ball', '2 · Ball'],
    ['plank', '3 · Plank'],
    ['wheel', '4 · Wheel'],
    ['wrecker', '5 · Wrecker'],
    ['erase', '⌫ Erase'],
  ];
  for (const [key, label] of defs) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.part = key;
    const swatch = PARTS[key] ? `<span class="swatch" style="background:${PARTS[key].color};border-color:${PARTS[key].edge}"></span>` : '';
    btn.innerHTML = `${swatch}${label}`;
    btn.title = PARTS[key] ? PARTS[key].hint : 'Click a part to remove it';
    btn.addEventListener('click', () => {
      ensureAudio();
      state.selected = key;
      state.ghostAngle = 0;
      if (state.mode === 'play') togglePlay();
      click();
      markSelected();
      refreshHud();
    });
    bar.appendChild(btn);
  }
}

function markSelected() {
  for (const btn of document.querySelectorAll('#toolbar .tool')) {
    btn.classList.toggle('selected', btn.dataset.part === state.selected);
  }
  el('hint').textContent = state.selected === 'erase'
    ? 'Erase: click a part to remove it'
    : (PARTS[state.selected]?.hint ?? '');
}

// ---- impacts ------------------------------------------------------------------

function onImpact(a, b, c, impact) {
  const now = performance.now();
  const strength = Math.min(1, impact / 900);
  if (impact > 420) {
    spawnBurst(c.px, c.py, 6, '#d8c49a', 150);
    if (now - lastImpactAt > 90) {
      thud(strength);
      lastImpactAt = now;
    }
  }
  if (impact > 700) {
    if (now - crashWindowAt > 700) { crashCount = 0; crashWindowAt = now; }
    crashCount++;
    if (crashCount >= 3) {
      crash(0.7);
      crashCount = 0;
    }
  }
}

// ---- loop ---------------------------------------------------------------------

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = WORLD.width * dpr;
  canvas.height = WORLD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let last = performance.now();
let acc = 0;
const STEP = 1 / LIMITS.stepHz;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.mode === 'play' && !shotName) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 8) {
      applyMouse(state, STEP);
      stepWorld(state.bodies, state.statics, STEP, gravity, onImpact);
      acc -= STEP;
      n++;
    }
    state.runTime += dt;
    const cleared = updateScore(state);
    if (cleared === 'cleared') {
      spawnConfetti(640, 240);
      fanfare();
      showMessage('YARD CLEARED! 6 / 6 crates down', 5000);
    }
    updateHeight(state);
    updateDistance(state);
    if (state.messageUntil !== Infinity && performance.now() > state.messageUntil) {
      state.message = '';
    }
    refreshHud();
  } else if (shotName) {
    // Screenshot pose: the scene is already stepped; just render it.
    render(ctx, state, 0);
    return;
  } else {
    applyMouse(state, dt);
    if (state.messageUntil !== Infinity && performance.now() > state.messageUntil) {
      state.message = '';
      refreshHud();
    }
  }
  render(ctx, state, dt);
}

// ---- boot ---------------------------------------------------------------------

function boot() {
  resize();
  window.addEventListener('resize', resize);
  buildToolbar();
  markSelected();

  hud.playBtn.addEventListener('click', togglePlay);
  hud.resetBtn.addEventListener('click', doReset);
  hud.clearBtn.addEventListener('click', doClear);
  hud.gravityBtn.addEventListener('click', cycleGravity);
  hud.wreckerBtn.addEventListener('click', () => {
    ensureAudio();
    if (state.mode === 'play') {
      dropWrecker();
    } else {
      state.selected = 'wrecker';
      markSelected();
      click();
      refreshHud();
    }
  });

  bindInput(canvas, state, {
    togglePlay, reset: doReset, cycleGravity, dropWrecker,
    onChange: () => { markSelected(); refreshHud(); },
  });

  // Screenshot poses run the scene deterministically, then freeze it.
  shotName = applyShot(state, gravity);
  if (shotName) {
    // The build pose stays in build mode (toolbar + ghost preview visible);
    // cover and result poses are frozen mid-play.
    if (shotName !== 'build') state.mode = 'play';
    markSelected();
    refreshHud();
    render(ctx, state, 0);
    return;
  }

  showMessage('Build mode — place parts, then press Space to play', 4000);
  refreshHud();
  requestAnimationFrame(frame);
}

boot();
