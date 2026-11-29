// Tumble Yard — deterministic screenshot poses (?shot=cover|build|result).
// Each pose builds a fixed scene from a seed, runs the physics a fixed
// number of steps, and freezes the frame, so screenshots are real renders
// of the game's own code and reproducible.

import { WORLD, SHELF, PARTS } from './config.js';
import { spawnPart, resetChallenge } from './world.js';
import { stepWorld } from './physics.js';
import { spawnBurst, spawnConfetti, advanceParticles } from './render.js';

// mulberry32 — a tiny seeded RNG.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function runSteps(state, gravity, steps, onImpact) {
  const dt = 1 / 120;
  for (let i = 0; i < steps; i++) {
    stepWorld(state.bodies, state.statics, dt, gravity, onImpact);
  }
}

// Cover: a tall tower mid-collapse with the wrecker ball swinging through it
// and parts flying. The most dramatic frame the game can show.
export function poseCover(state, gravity) {
  resetChallenge(state);
  const rand = rng(7);
  // A tall, slightly wonky tower of crates and planks on the ground, centre.
  const cx = 560;
  let y = WORLD.groundTop;
  const layers = [
    ['box', 'box', 'box'],
    ['plank'],
    ['box', 'box'],
    ['plank'],
    ['box'],
    ['ball'],
  ];
  for (const layer of layers) {
    if (layer[0] === 'plank') {
      y -= 8;
      spawnPart(state, 'plank', cx + (rand() - 0.5) * 14, y, (rand() - 0.5) * 0.1);
      y -= 8;
    } else if (layer[0] === 'ball') {
      spawnPart(state, 'ball', cx + 10, y - 22, 0);
      y -= 44;
    } else {
      for (let i = 0; i < layer.length; i++) {
        const dx = (i - (layer.length - 1) / 2) * 48;
        spawnPart(state, 'box', cx + dx + (rand() - 0.5) * 6, y - 23, (rand() - 0.5) * 0.08);
      }
      y -= 46;
    }
  }
  // A wheel vehicle at the top of the ramp, about to roll.
  spawnPart(state, 'wheel', 900, 540, 0);
  spawnPart(state, 'wheel', 950, 540, 0);
  spawnPart(state, 'plank', 925, 512, -0.2);
  // The wrecker, dropped from the sky toward the tower.
  const w = spawnPart(state, 'wrecker', 700, 180, 0);
  if (w) { w.vx = -260; w.vy = 60; }
  state.mode = 'play';
  state.score = 4;
  state.bestHeight = 4.2;
  state.bestDist = 1.8;
  // ~0.7 s in: the tower is mid-topple, the wrecker is through it, dust up.
  runSteps(state, gravity, 85, (a, b, c, impact) => {
    if (impact > 260) spawnBurst(c.px, c.py, 5, '#d8c49a', 130);
  });
  state.message = 'WRECKER INCOMING!';
  state.messageUntil = Infinity;
}

// Build: build mode with a half-finished bridge and the ghost preview of a
// plank, toolbar front and centre.
export function poseBuild(state) {
  resetChallenge(state);
  state.mode = 'build';
  // Two piers and a half-laid bridge.
  spawnPart(state, 'box', 430, WORLD.groundTop - 23, 0);
  spawnPart(state, 'box', 430, WORLD.groundTop - 69, 0);
  spawnPart(state, 'box', 430, WORLD.groundTop - 115, 0);
  spawnPart(state, 'box', 660, WORLD.groundTop - 23, 0);
  spawnPart(state, 'box', 660, WORLD.groundTop - 69, 0);
  spawnPart(state, 'box', 660, WORLD.groundTop - 115, 0);
  spawnPart(state, 'plank', 545, WORLD.groundTop - 146, 0.02);
  spawnPart(state, 'ball', 545, WORLD.groundTop - 180, 0);
  state.selected = 'plank';
  state.ghostAngle = 0.05;
  state.ghost = {
    kind: 'rect', x: 545, y: WORLD.groundTop - 210, angle: 0.05,
    w: PARTS.plank.w, h: PARTS.plank.h, color: PARTS.plank.color,
  };
  state.message = 'BUILD MODE — place parts, then press SPACE to play';
  state.messageUntil = Infinity;
}

// Result: the yard cleared — crates scattered on the ground, confetti in the
// air, the score banner up.
export function poseResult(state, gravity) {
  resetChallenge(state);
  const rand = rng(21);
  // Scatter the target crates across the ground as if knocked off.
  for (const b of state.bodies) {
    if (!b.isTarget) continue;
    b.x = 180 + rand() * 700;
    b.y = WORLD.groundTop - 24 - rand() * 30;
    b.angle = (rand() - 0.5) * 1.6;
    b.vx = (rand() - 0.5) * 120;
    b.vy = -40 - rand() * 80;
  }
  // A wheel that rolled far down the distance run.
  const wheel = spawnPart(state, 'wheel', 1180, WORLD.groundTop - 26, 0);
  if (wheel) wheel.vx = 40;
  state.mode = 'play';
  state.score = 6;
  state.cleared = true;
  state.bestHeight = 4.2;
  state.bestDist = 4.6;
  spawnConfetti(640, 240);
  // Let the burst spread for ~0.45 s so the frame catches it mid-air.
  for (let i = 0; i < 28; i++) advanceParticles(0.016);
  runSteps(state, gravity, 40);
  state.message = 'YARD CLEARED! 6 / 6 crates down';
  state.messageUntil = Infinity;
}

// Apply a ?shot= pose. Returns the shot name, or '' when none was asked for.
export function applyShot(state, gravity) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || '';
  if (shot === 'cover') poseCover(state, gravity);
  else if (shot === 'build') poseBuild(state);
  else if (shot === 'result') poseResult(state, gravity);
  return shot;
}
