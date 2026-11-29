// Tumble Yard — world state: statics, the challenge setup, spawning, scoring.
// Scoring: crates knocked off the shelf, tallest tower, farthest wheel roll.

import { WORLD, SHELF, RAMP, TARGET_COUNT, PARTS } from './config.js';
import { makeBody, wakeAll } from './physics.js';

export function buildStatics() {
  const statics = [];
  // Ground.
  statics.push(makeBody({
    kind: 'rect', x: WORLD.width / 2, y: WORLD.groundTop + 40,
    w: WORLD.width + 80, h: 80, fixed: true, color: '#7a9a5b', edge: '#4c6b34',
  }));
  // Left + right walls (keep parts in the yard).
  statics.push(makeBody({
    kind: 'rect', x: -30, y: WORLD.height / 2, w: 60, h: WORLD.height * 2,
    fixed: true, color: '#7a9a5b', edge: '#4c6b34',
  }));
  statics.push(makeBody({
    kind: 'rect', x: WORLD.width + 30, y: WORLD.height / 2, w: 60, h: WORLD.height * 2,
    fixed: true, color: '#7a9a5b', edge: '#4c6b34',
  }));
  // The shelf (a wooden ledge holding the target crates).
  statics.push(Object.assign(makeBody({
    kind: 'rect', x: SHELF.x + SHELF.w / 2, y: SHELF.y + SHELF.h / 2,
    w: SHELF.w, h: SHELF.h, fixed: true, color: '#a4713b', edge: '#6d4423',
  }), { material: 'shelf' }));
  // The ramp (a tilted steel slab on the right).
  statics.push(Object.assign(makeBody({
    kind: 'rect', x: RAMP.x, y: RAMP.y, w: RAMP.w, h: RAMP.h,
    angle: RAMP.angle, fixed: true, color: '#9aa5b1', edge: '#5c6672',
  }), { material: 'ramp' }));
  return statics;
}

// Six target crates in a 3-2-1 pyramid on the shelf.
export function buildTargets() {
  const crates = [];
  const s = 46;
  const baseY = SHELF.y - s / 2;
  const cx = SHELF.x + SHELF.w / 2;
  const rows = [[-s, 0, s], [-s / 2, s / 2], [0]];
  for (let r = 0; r < rows.length; r++) {
    for (const dx of rows[r]) {
      crates.push(makeBody({
        kind: 'rect', x: cx + dx, y: baseY - r * s,
        w: s, h: s, density: 1.0, rest: 0.12, fric: 0.55,
        color: '#e0a458', edge: '#8a5a22', label: 'Target',
        isTarget: true, isPlayer: false,
      }));
    }
  }
  return crates;
}

export function newState() {
  const statics = buildStatics();
  const bodies = buildTargets();
  return {
    statics,
    bodies,
    mode: 'build', // 'build' | 'play'
    gravityKey: 'earth',
    selected: 'box', // toolbar part key, or 'erase'
    ghostAngle: 0,
    ghost: null,
    dragBody: null,
    dragOffset: { x: 0, y: 0 },
    mouse: { x: 0, y: 0, down: false },
    score: 0, // crates knocked down
    cleared: false,
    bestHeight: 0, // metres, tallest player stack
    bestDist: 0, // metres, farthest wheel roll
    runTime: 0,
    message: '',
    messageUntil: 0,
    wheelStartX: new Map(), // body id -> x where the wheel started rolling
  };
}

export function spawnPart(state, key, x, y, angle = 0) {
  const def = PARTS[key];
  if (!def) return null;
  const playerCount = state.bodies.filter((b) => b.isPlayer).length;
  if (playerCount >= 60) return null;
  const b = makeBody({
    kind: def.kind, x, y, angle,
    w: def.w, h: def.h, r: def.r,
    density: def.density, rest: def.rest, fric: def.fric,
    color: def.color, edge: def.edge, label: def.label,
    isPlayer: true,
  });
  state.bodies.push(b);
  return b;
}

export function removeBody(state, body) {
  const i = state.bodies.indexOf(body);
  if (i >= 0) state.bodies.splice(i, 1);
  if (state.dragBody === body) state.dragBody = null;
}

export function resetChallenge(state) {
  state.bodies = buildTargets();
  state.score = 0;
  state.cleared = false;
  state.bestHeight = 0;
  state.bestDist = 0;
  state.runTime = 0;
  state.dragBody = null;
  state.message = '';
  wakeAll(state.bodies);
}

export function clearPlayerParts(state) {
  state.bodies = state.bodies.filter((b) => !b.isPlayer);
  state.dragBody = null;
}

// A target crate counts as knocked down once it has fallen off the shelf
// (below the shelf top + a margin, or past the shelf's right edge).
export function updateScore(state) {
  let down = 0;
  for (const b of state.bodies) {
    if (!b.isTarget) continue;
    if (b.y > SHELF.y + 60 || b.x > SHELF.x + SHELF.w + 30) down++;
  }
  const wasCleared = state.cleared;
  state.score = down;
  if (down >= TARGET_COUNT && !wasCleared) {
    state.cleared = true;
    return 'cleared';
  }
  return null;
}

// Tallest player part above the ground, in metres. Only settled parts
// count — a wrecker ball in free fall is not a tower.
export function updateHeight(state) {
  let top = WORLD.groundTop;
  for (const b of state.bodies) {
    if (!b.isPlayer) continue;
    if (Math.hypot(b.vx, b.vy) > 60) continue;
    // Topmost extent: circle top, or a rotated rect's highest corner.
    let t;
    if (b.kind === 'circle') {
      t = b.y - b.r;
    } else {
      const c = Math.abs(Math.cos(b.angle)), s = Math.abs(Math.sin(b.angle));
      t = b.y - (c * b.h / 2 + s * b.w / 2);
    }
    if (t < top) top = t;
  }
  const h = (WORLD.groundTop - top) / WORLD.pxPerMetre;
  if (h > state.bestHeight) state.bestHeight = h;
}

// Farthest a wheel has rolled right of the ramp foot, in metres.
export function updateDistance(state) {
  const footX = 940;
  for (const b of state.bodies) {
    if (!b.isPlayer || b.label !== 'Wheel') continue;
    if (!state.wheelStartX.has(b.id)) state.wheelStartX.set(b.id, b.x);
    if (b.x > footX) {
      const d = (b.x - footX) / WORLD.pxPerMetre;
      if (d > state.bestDist) state.bestDist = d;
    }
  }
}
