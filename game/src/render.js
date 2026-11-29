// Tumble Yard — canvas rendering: the scene, the bodies, particles, ghost.
// Everything is drawn in code; there are no image files.

import { WORLD, SHELF, RAMP, MARKERS, COLORS } from './config.js';

// Dust / spark particles from hard impacts. {x, y, vx, vy, life, max, size, color}
export const particles = [];

export function spawnBurst(x, y, n, color, speed = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0, max: 0.45 + Math.random() * 0.35,
      size: 2 + Math.random() * 4, color,
    });
  }
}

export function spawnConfetti(x, y) {
  const colors = ['#e4572e', '#f2c14e', '#3f8f5f', '#4a7fb5', '#e58bb1'];
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = 260 + Math.random() * 320;
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0, max: 1.2 + Math.random() * 0.8,
      size: 3 + Math.random() * 4, color: colors[i % colors.length],
      confetti: true,
    });
  }
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.max) { particles.splice(i, 1); continue; }
    p.vy += p.confetti ? 500 * dt : 900 * dt;
    p.vx *= 0.99;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// Advance particles without rendering (used by screenshot poses so a
// confetti burst is caught mid-air instead of at its spawn point).
export function advanceParticles(dt) {
  stepParticles(dt);
}

function drawBody(g, b) {
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.angle);
  g.fillStyle = b.color;
  g.strokeStyle = b.edge;
  g.lineWidth = 2.5;
  if (b.kind === 'circle') {
    g.beginPath();
    g.arc(0, 0, b.r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Hub + spokes so rolling reads clearly (wheels and balls alike).
    g.beginPath();
    g.arc(0, 0, Math.max(4, b.r * 0.32), 0, Math.PI * 2);
    g.fillStyle = b.edge;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-b.r * 0.75, 0);
    g.lineTo(b.r * 0.75, 0);
    g.moveTo(0, -b.r * 0.75);
    g.lineTo(0, b.r * 0.75);
    g.stroke();
    // Gloss highlight.
    g.beginPath();
    g.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fill();
  } else {
    const hw = b.w / 2, hh = b.h / 2;
    g.fillRect(-hw, -hh, b.w, b.h);
    g.strokeRect(-hw, -hh, b.w, b.h);
    // Wood grain lines.
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-hw + 4, -hh / 2);
    g.lineTo(hw - 4, -hh / 2);
    g.moveTo(-hw + 4, hh / 2);
    g.lineTo(hw - 4, hh / 2);
    g.stroke();
    // Cross planks on target crates.
    if (b.isTarget) {
      g.strokeStyle = 'rgba(0,0,0,0.28)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-hw + 3, -hh + 3);
      g.lineTo(hw - 3, hh - 3);
      g.moveTo(hw - 3, -hh + 3);
      g.lineTo(-hw + 3, hh - 3);
      g.stroke();
    }
    // Corner bolts.
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (const [bx, by] of [[-hw + 6, -hh + 6], [hw - 6, -hh + 6], [-hw + 6, hh - 6], [hw - 6, hh - 6]]) {
      g.beginPath();
      g.arc(bx, by, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  if (b.asleep) {
    // A faint "Z" so settled parts read as asleep, not frozen.
    g.fillStyle = 'rgba(34,48,60,0.35)';
    g.font = 'bold 13px sans-serif';
    g.fillText('z', b.x + (b.kind === 'circle' ? b.r * 0.5 : b.w / 2 - 8), b.y - (b.kind === 'circle' ? b.r * 0.5 : b.h / 2 - 4));
  }
}

function drawStatic(g, s) {
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  const hw = s.w / 2, hh = s.h / 2;
  if (s.material === 'shelf') {
    g.fillStyle = COLORS.shelf;
    g.strokeStyle = COLORS.shelfEdge;
    g.lineWidth = 2;
    g.fillRect(-hw, -hh, s.w, s.h);
    g.strokeRect(-hw, -hh, s.w, s.h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (const bx of [-hw + 12, 0, hw - 12]) {
      g.beginPath();
      g.arc(bx, 0, 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (s.material === 'ramp') {
    g.fillStyle = COLORS.ramp;
    g.strokeStyle = COLORS.rampEdge;
    g.lineWidth = 2;
    g.fillRect(-hw, -hh, s.w, s.h);
    g.strokeRect(-hw, -hh, s.w, s.h);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-hw + 8, -hh + 4);
    g.lineTo(hw - 8, -hh + 4);
    g.stroke();
  } else {
    g.fillStyle = COLORS.ground;
    g.fillRect(-hw, -hh, s.w, s.h);
  }
  g.restore();
}

function drawBackground(g) {
  const grad = g.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.75, COLORS.skyBottom);
  grad.addColorStop(0.75, '#cfe6b8');
  grad.addColorStop(1, '#b8d39a');
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Distant hills.
  g.fillStyle = 'rgba(122,154,91,0.45)';
  g.beginPath();
  g.moveTo(0, WORLD.groundTop);
  g.quadraticCurveTo(300, 540, 640, WORLD.groundTop);
  g.quadraticCurveTo(980, 560, WORLD.width, WORLD.groundTop);
  g.lineTo(WORLD.width, WORLD.groundTop + 2);
  g.lineTo(0, WORLD.groundTop + 2);
  g.fill();
  // Sun.
  g.fillStyle = 'rgba(255, 236, 160, 0.95)';
  g.beginPath();
  g.arc(1150, 90, 42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 236, 160, 0.35)';
  g.beginPath();
  g.arc(1150, 90, 62, 0, Math.PI * 2);
  g.fill();
  // Clouds.
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [860, 140, 0.85]]) {
    g.beginPath();
    g.arc(cx, cy, 22 * s, 0, Math.PI * 2);
    g.arc(cx + 24 * s, cy - 6 * s, 18 * s, 0, Math.PI * 2);
    g.arc(cx + 48 * s, cy, 20 * s, 0, Math.PI * 2);
    g.fill();
  }
  // Ground dirt strip + grass edge.
  g.fillStyle = COLORS.dirt;
  g.fillRect(0, WORLD.groundTop + 10, WORLD.width, WORLD.height - WORLD.groundTop - 10);
  g.fillStyle = COLORS.groundEdge;
  g.fillRect(0, WORLD.groundTop, WORLD.width, 4);
  // Distance markers on the ground, right of the ramp foot.
  g.font = 'bold 14px sans-serif';
  g.textAlign = 'center';
  for (const m of MARKERS) {
    const x = 960 + m * WORLD.pxPerMetre;
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, WORLD.groundTop);
    g.lineTo(x, WORLD.groundTop + 16);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillText(`${m}m`, x, WORLD.groundTop + 34);
  }
  g.fillStyle = 'rgba(34,48,60,0.55)';
  g.font = '12px sans-serif';
  g.textAlign = 'left';
  g.fillText('DISTANCE RUN — roll a wheel down the ramp', 940, WORLD.groundTop - 8);
}

function drawGhost(g, ghost) {
  if (!ghost) return;
  g.save();
  g.translate(ghost.x, ghost.y);
  g.rotate(ghost.angle);
  g.globalAlpha = 0.55;
  g.fillStyle = ghost.color;
  g.strokeStyle = '#22303c';
  g.lineWidth = 2;
  g.setLineDash([6, 4]);
  if (ghost.kind === 'circle') {
    g.beginPath();
    g.arc(0, 0, ghost.r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else {
    g.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    g.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
  }
  g.restore();
}

export function render(g, state, dt) {
  stepParticles(dt);
  g.clearRect(0, 0, WORLD.width, WORLD.height);
  drawBackground(g);
  for (const s of state.statics) drawStatic(g, s);
  // Soft shadows under dynamic bodies.
  for (const b of state.bodies) {
    if (b.fixed) continue;
    const groundY = WORLD.groundTop;
    const h = Math.max(0, groundY - b.y);
    if (h < 160) {
      const a = 0.16 * (1 - h / 160);
      g.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
      g.beginPath();
      g.ellipse(b.x, groundY + 6, (b.kind === 'circle' ? b.r : b.w / 2) * 0.9, 6, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const b of state.bodies) drawBody(g, b);
  drawGhost(g, state.ghost);
  // Particles on top.
  for (const p of particles) {
    const a = 1 - p.life / p.max;
    g.globalAlpha = a;
    g.fillStyle = p.color;
    if (p.confetti) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.life * 9);
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      g.restore();
    } else {
      g.beginPath();
      g.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}
