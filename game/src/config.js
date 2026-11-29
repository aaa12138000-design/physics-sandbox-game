// Tumble Yard — shared constants for the physics sandbox.
// One logical world: 1280 x 720, 60 px = 1 metre. All sizes in px, time in s.

export const WORLD = {
  width: 1280,
  height: 720,
  groundTop: 640,
  pxPerMetre: 60,
};

export const GRAVITY = {
  // name, multiplier of earth gravity, label shown in the HUD
  moon: { name: 'Moon', mult: 0.35, label: 'Moon 0.35g' },
  earth: { name: 'Earth', mult: 1.0, label: 'Earth 1.0g' },
  jupiter: { name: 'Jupiter', mult: 2.0, label: 'Jupiter 2.0g' },
};

export const EARTH_G = 1500; // px/s^2 at 1.0g

export const LIMITS = {
  maxParts: 60, // player + challenge bodies, not counting statics
  substeps: 2, // physics substeps per 60fps frame
  stepHz: 120, // fixed step rate (2 substeps x 60fps)
};

// The parts a player can spawn from the toolbar.
export const PARTS = {
  box: {
    kind: 'rect', w: 46, h: 46, density: 1.0, rest: 0.15, fric: 0.55,
    color: '#d99a4e', edge: '#8a5a22', label: 'Crate',
    hint: 'A sturdy wooden crate. Stacks well.',
  },
  ball: {
    kind: 'circle', r: 22, density: 0.9, rest: 0.62, fric: 0.35,
    color: '#e4572e', edge: '#8f2f14', label: 'Ball',
    hint: 'A bouncy rubber ball. Good for chaos.',
  },
  plank: {
    kind: 'rect', w: 116, h: 16, density: 0.8, rest: 0.1, fric: 0.6,
    color: '#c98f4a', edge: '#7d5220', label: 'Plank',
    hint: 'A long beam. Bridge gaps, build towers.',
  },
  wheel: {
    kind: 'circle', r: 26, density: 1.1, rest: 0.25, fric: 0.85,
    color: '#2e3440', edge: '#11141b', label: 'Wheel',
    hint: 'A grippy wheel. Rolls down the ramp — how far can it go?',
  },
  wrecker: {
    kind: 'circle', r: 34, density: 4.5, rest: 0.05, fric: 0.4,
    color: '#4a5568', edge: '#1f2733', label: 'Wrecker',
    hint: 'A heavy steel wrecker ball. Drops from the sky. Very destructive.',
  },
};

// The challenge: six target crates in a 3-2-1 pyramid on the shelf.
export const SHELF = { x: 64, y: 470, w: 280, h: 18 };
export const TARGET_COUNT = 6;

// The ramp on the right, for the distance run (a static rotated slab).
export const RAMP = { x: 960, y: 600, w: 260, h: 18, angle: -0.22 };

// Distance markers along the ground, in metres from the ramp foot.
export const MARKERS = [1, 2, 3, 4, 5];

export const COLORS = {
  skyTop: '#8ec9ee',
  skyBottom: '#d9eefb',
  ground: '#7a9a5b',
  groundEdge: '#4c6b34',
  dirt: '#8a6b46',
  shelf: '#a4713b',
  shelfEdge: '#6d4423',
  ramp: '#9aa5b1',
  rampEdge: '#5c6672',
  ghost: 'rgba(255, 255, 255, 0.55)',
  text: '#22303c',
};
