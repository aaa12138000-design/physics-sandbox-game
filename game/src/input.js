// Tumble Yard — mouse, touch and keyboard input.
// Build mode: click to place the selected part (ghost preview follows the
// mouse), drag placed parts to move them, erase tool removes parts.
// Play mode: drag any part to grab and fling it. Space plays/pauses,
// R resets, C clears player parts, G cycles gravity, B drops a wrecker.

import { PARTS } from './config.js';
import { spawnPart, removeBody, resetChallenge, clearPlayerParts } from './world.js';
import { wake, wakeAll } from './physics.js';
import { ensureAudio, click, pop } from './audio.js';

export function toWorld(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

export function pickBody(bodies, x, y) {
  // Topmost body first (last in the list draws on top).
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (b.fixed) continue;
    if (b.kind === 'circle') {
      const dx = x - b.x, dy = y - b.y;
      if (dx * dx + dy * dy <= b.r * b.r) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}

export function bindInput(canvas, state, hooks) {
  const mouse = state.mouse;

  function onDown(e) {
    ensureAudio();
    const p = toWorld(canvas, e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true;
    canvas.setPointerCapture?.(e.pointerId);
    if (state.mode === 'build') {
      if (state.selected === 'erase') {
        const hit = pickBody(state.bodies, p.x, p.y);
        if (hit) { removeBody(state, hit); click(); hooks.onChange(); }
        return;
      }
      // Drag an existing part to move it.
      const hit = pickBody(state.bodies, p.x, p.y);
      if (hit) {
        state.dragBody = hit;
        state.dragOffset = { x: p.x - hit.x, y: p.y - hit.y };
        wake(hit);
        return;
      }
      // Otherwise place the selected part (snap to a 10px grid).
      const def = PARTS[state.selected];
      if (!def) return;
      const gx = Math.round(p.x / 10) * 10;
      const gy = Math.round(p.y / 10) * 10;
      const placed = spawnPart(state, state.selected, gx, gy, state.ghostAngle);
      if (placed) { pop(); hooks.onChange(); }
    } else {
      // Play mode: grab a part to fling it.
      const hit = pickBody(state.bodies, p.x, p.y);
      if (hit) {
        state.dragBody = hit;
        state.dragOffset = { x: p.x - hit.x, y: p.y - hit.y };
        wake(hit);
      }
    }
  }

  function onMove(e) {
    const p = toWorld(canvas, e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y;
    if (state.mode === 'build' && state.selected !== 'erase') {
      const def = PARTS[state.selected];
      if (def) {
        state.ghost = {
          kind: def.kind, x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10,
          angle: state.ghostAngle, w: def.w, h: def.h, r: def.r, color: def.color,
        };
      }
    } else {
      state.ghost = null;
    }
  }

  function onUp() {
    mouse.down = false;
    state.dragBody = null;
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); hooks.togglePlay(); }
    else if (k === 'r') { hooks.reset(); }
    else if (k === 'c') { clearPlayerParts(state); hooks.onChange(); }
    else if (k === 'g') { hooks.cycleGravity(); }
    else if (k === 'b') { hooks.dropWrecker(); }
    else if (k === 'escape') { state.selected = 'box'; state.ghost = null; hooks.onChange(); }
    else if (k === 'delete' || k === 'backspace') {
      if (state.dragBody) { removeBody(state, state.dragBody); hooks.onChange(); }
    } else if (['1', '2', '3', '4', '5'].includes(k)) {
      const keys = ['box', 'ball', 'plank', 'wheel', 'wrecker'];
      state.selected = keys[Number(k) - 1];
      state.ghostAngle = 0;
      hooks.onChange();
    } else if (k === 'q' || k === 'e') {
      // Rotate the ghost preview by 15 degrees.
      state.ghostAngle += (k === 'q' ? -1 : 1) * Math.PI / 12;
      hooks.onChange();
    }
  });
}

// Per-frame mouse constraint: in build mode the dragged part follows the
// mouse; in play mode the grabbed part is pulled by a spring so it can be
// flung. Called from the game loop with the fixed dt.
export function applyMouse(state, dt) {
  const b = state.dragBody;
  if (!b || !state.mouse.down) return;
  const tx = state.mouse.x - state.dragOffset.x;
  const ty = state.mouse.y - state.dragOffset.y;
  if (state.mode === 'build') {
    b.x = tx; b.y = ty;
    b.vx = 0; b.vy = 0; b.av = 0;
  } else {
    const k = 0.02, damp = 0.86;
    b.vx = (b.vx + (tx - b.x) * k) * damp;
    b.vy = (b.vy + (ty - b.y) * k) * damp;
    b.av *= 0.9;
    wake(b);
  }
}
