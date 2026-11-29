// Tumble Yard — a small custom 2D physics engine, written from scratch.
// Circles and rotated rectangles (OBBs). Impulse resolution with restitution
// and Coulomb friction, positional correction, and a simple sleep system so
// towers settle instead of jittering forever. No libraries, no network.

let nextId = 1;

export function makeBody(def) {
  const b = {
    id: nextId++,
    kind: def.kind, // 'circle' | 'rect'
    x: def.x, y: def.y,
    vx: 0, vy: 0,
    angle: def.angle ?? 0, av: 0,
    rest: def.rest ?? 0.2,
    fric: def.fric ?? 0.5,
    color: def.color, edge: def.edge,
    label: def.label ?? '',
    isTarget: def.isTarget ?? false, // challenge crate on the shelf
    isPlayer: def.isPlayer ?? false,
    fixed: def.fixed ?? false, // static: never moves
    asleep: false, sleepTime: 0,
    w: def.w ?? 0, h: def.h ?? 0, r: def.r ?? 0,
    density: def.density ?? 1,
  };
  if (b.kind === 'circle') {
    b.mass = Math.PI * b.r * b.r * b.density;
    b.inertia = 0.5 * b.mass * b.r * b.r;
  } else {
    b.mass = b.w * b.h * b.density;
    b.inertia = (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  }
  if (b.fixed) {
    b.mass = Infinity;
    b.inertia = Infinity;
  }
  b.invMass = b.mass === Infinity ? 0 : 1 / b.mass;
  b.invInertia = b.inertia === Infinity ? 0 : 1 / b.inertia;
  return b;
}

// ---- geometry helpers -------------------------------------------------------

function rectAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function rectCorners(b) {
  const hw = b.w / 2, hh = b.h / 2;
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => ({
    x: b.x + px * c - py * s,
    y: b.y + px * s + py * c,
  }));
}

// Project an OBB onto an axis; returns [min, max].
function projectRect(b, ax, ay) {
  const corners = rectCorners(b);
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function projectCircle(c, ax, ay) {
  const d = c.x * ax + c.y * ay;
  return [d - c.r, d + c.r];
}

// ---- collision detection ----------------------------------------------------
// Returns null, or { nx, ny, pen, px, py } (unit normal, penetration, contact).

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  return { nx, ny, pen: rr - d, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function collideCircleRect(c, r) {
  // Move the circle into the rect's local frame.
  const cos = Math.cos(-r.angle), sin = Math.sin(-r.angle);
  const dx = c.x - r.x, dy = c.y - r.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const hw = r.w / 2, hh = r.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let ddx = lx - cx, ddy = ly - cy;
  const d2 = ddx * ddx + ddy * ddy;
  if (d2 > c.r * c.r) return null;
  let nx, ny, pen, px, py;
  if (d2 > 1e-9) {
    // Circle centre outside the rect: normal points from the closest point.
    const d = Math.sqrt(d2);
    const lnx = ddx / d, lny = ddy / d;
    pen = c.r - d;
    const wc = Math.cos(r.angle), ws = Math.sin(r.angle);
    nx = lnx * wc - lny * ws;
    ny = lnx * ws + lny * wc;
    px = r.x + (cx * wc - cy * ws);
    py = r.y + (cx * ws + cy * wc);
  } else {
    // Centre inside the rect: push out along the smallest exit axis.
    const exits = [
      { d: hw - Math.abs(lx), nx: lx >= 0 ? 1 : -1, ny: 0 },
      { d: hh - Math.abs(ly), nx: 0, ny: ly >= 0 ? 1 : -1 },
    ];
    const e = exits[0].d < exits[1].d ? exits[0] : exits[1];
    const wc = Math.cos(r.angle), ws = Math.sin(r.angle);
    nx = e.nx * wc - e.ny * ws;
    ny = e.nx * ws + e.ny * wc;
    pen = c.r + e.d;
    px = c.x - nx * c.r;
    py = c.y - ny * c.r;
  }
  return { nx, ny, pen, px, py };
}

function collideRectRect(a, b) {
  const axes = [...rectAxes(a), ...rectAxes(b)];
  let bestPen = Infinity, bestNx = 0, bestNy = 0;
  for (const ax of axes) {
    const [amin, amax] = projectRect(a, ax.x, ax.y);
    const [bmin, bmax] = projectRect(b, ax.x, ax.y);
    const overlap = Math.min(amax, bmax) - Math.max(amin, bmin);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      bestNx = ax.x;
      bestNy = ax.y;
    }
  }
  // Face the normal from a toward b.
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * bestNx + dy * bestNy < 0) { bestNx = -bestNx; bestNy = -bestNy; }
  // Contact point: average of the deepest corners of b inside a.
  const corners = rectCorners(b);
  let px = 0, py = 0, n = 0;
  for (const p of corners) {
    const rx = p.x - a.x, ry = p.y - a.y;
    const c = Math.cos(-a.angle), s = Math.sin(-a.angle);
    const lx = rx * c - ry * s, ly = rx * s + ry * c;
    if (Math.abs(lx) <= a.w / 2 + 1 && Math.abs(ly) <= a.h / 2 + 1) {
      px += p.x; py += p.y; n++;
    }
  }
  if (n === 0) { px = (a.x + b.x) / 2; py = (a.y + b.y) / 2; }
  else { px /= n; py /= n; }
  return { nx: bestNx, ny: bestNy, pen: bestPen, px, py };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'rect') {
    const c = collideCircleRect(a, b);
    return c ? { ...c, nx: -c.nx, ny: -c.ny } : null; // normal must point a -> b
  }
  if (a.kind === 'rect' && b.kind === 'circle') return collideCircleRect(b, a);
  return collideRectRect(a, b);
}

// ---- resolution -------------------------------------------------------------

function applyImpulse(a, b, c) {
  // Positional correction (split by inverse mass).
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return 0;
  const percent = 0.6;
  const corr = (c.pen * percent) / totalInv;
  a.x -= c.nx * corr * a.invMass;
  a.y -= c.ny * corr * a.invMass;
  b.x += c.nx * corr * b.invMass;
  b.y += c.ny * corr * b.invMass;

  // Velocity at the contact point (linear + angular).
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const vax = a.vx - a.av * ray, vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby, vby = b.vy + b.av * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn > 0) return 0; // separating

  const raCn = rax * c.ny - ray * c.nx;
  const rbCn = rbx * c.ny - rby * c.nx;
  const kn = totalInv + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
  const rest = Math.max(a.rest, b.rest);
  const jn = -(vn * (1 + (vn < -60 ? rest : 0))) / kn;
  const jx = jn * c.nx, jy = jn * c.ny;
  a.vx -= jx * a.invMass; a.vy -= jy * a.invMass;
  a.av -= (rax * jy - ray * jx) * a.invInertia;
  b.vx += jx * b.invMass; b.vy += jy * b.invMass;
  b.av += (rbx * jy - rby * jx) * b.invInertia;

  // Friction (Coulomb, clamped by mu * |jn|).
  const tx = -c.ny, ty = c.nx;
  const vtx = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const vty = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const vt = vtx * tx + vty * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const kt = totalInv + raCt * raCt * a.invInertia + rbCt * rbCt * b.invInertia;
  let jt = -vt / kt;
  const mu = Math.sqrt(a.fric * b.fric);
  jt = Math.max(-mu * Math.abs(jn), Math.min(mu * Math.abs(jn), jt));
  a.vx -= jt * tx * a.invMass; a.vy -= jt * ty * a.invMass;
  a.av -= (rax * (jt * ty) - ray * (jt * tx)) * a.invInertia;
  b.vx += jt * tx * b.invMass; b.vy += jt * ty * b.invMass;
  b.av += (rbx * (jt * ty) - rby * (jt * tx)) * b.invInertia;

  return Math.abs(vn); // impact speed, for sound + particles
}

// ---- world step -------------------------------------------------------------

export function stepWorld(bodies, statics, dt, gravity, onImpact) {
  const all = bodies.concat(statics);
  // Integrate.
  for (const b of bodies) {
    if (b.asleep) continue;
    b.vy += gravity * dt;
    b.vx *= 0.9995; b.vy *= 0.9995; b.av *= 0.995;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
  }
  // Collide (a few relaxation passes so stacks settle).
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (a.fixed && b.fixed) continue;
        if (a.asleep && b.asleep) continue;
        const c = collide(a, b);
        if (!c) continue;
        const impact = applyImpulse(a, b, c);
        if (impact > 140 && onImpact) onImpact(a, b, c, impact);
        if (a.asleep) wake(a);
        if (b.asleep) wake(b);
      }
    }
  }
  // Sleep check: near-still bodies doze off so towers stop jittering.
  for (const b of bodies) {
    if (b.fixed) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 9 && Math.abs(b.av) < 0.12) {
      b.sleepTime += dt;
      if (b.sleepTime > 0.75) {
        b.asleep = true;
        b.vx = 0; b.vy = 0; b.av = 0;
      }
    } else {
      b.sleepTime = 0;
    }
  }
}

export function wake(b) {
  b.asleep = false;
  b.sleepTime = 0;
}

export function wakeAll(bodies) {
  for (const b of bodies) wake(b);
}
