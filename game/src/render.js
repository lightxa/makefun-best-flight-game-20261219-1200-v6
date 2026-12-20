// Pseudo 3D renderer: projected terrain mesh, sea, town, rings and runway.
import { terrainHeight, terrainColor, RUNWAY, BUILDINGS, TREES, CLOUDS, hash } from './world.js';

export class Camera {
  constructor(w, h) { this.w = w; this.h = h; this.focal = h * 0.98; }
  set(plane, cockpit) {
    const back = cockpit ? 2 : 36, up = cockpit ? 3.2 : 12;
    const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
    this.x = plane.x - fx * back;
    this.y = plane.y + up;
    this.z = plane.z - fz * back;
    this.heading = plane.heading;
    this.pitch = plane.pitch * 0.82 + (cockpit ? 0 : 0.045);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.right = [Math.cos(this.heading), 0, -Math.sin(this.heading)];
    this.up = [-fx * sp, cp, -fz * sp];
    this.fwd = [fx * cp, sp, fz * cp];
  }
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const depth = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2];
    if (depth < 6) return null;
    const rx = dx * this.right[0] + dy * this.right[1] + dz * this.right[2];
    const uy = dx * this.up[0] + dy * this.up[1] + dz * this.up[2];
    return {
      x: this.w / 2 + (rx / depth) * this.focal,
      y: this.h / 2 - (uy / depth) * this.focal,
      depth, scale: this.focal / depth,
    };
  }
}

const rgbCache = new Map();
function shade(hex, f) {
  let rgb = rgbCache.get(hex);
  if (!rgb) {
    rgb = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    rgbCache.set(hex, rgb);
  }
  const c = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, w, h, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2e6fb7'); g.addColorStop(0.42, '#7db8dd');
  g.addColorStop(0.62, '#cfe8f2'); g.addColorStop(1, '#e8f0e2');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // sun with halo, fixed in the north east sky
  const sun = cam.project(cam.x + 4200, 2600, cam.z + 9000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,248,205,0.95)');
    halo.addColorStop(0.18, 'rgba(255,236,160,0.55)');
    halo.addColorStop(1, 'rgba(255,236,160,0)');
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = '#fff7cf';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2); ctx.fill();
  }
  void time;
}

export function drawTerrain(ctx, cam) {
  const step = 210, x0 = -2730, x1 = 2730;
  const zStart = Math.floor((cam.z - 700) / step) * step;
  const rows = [];
  for (let z = zStart; z <= cam.z + 6200; z += step) {
    const row = [];
    for (let x = x0; x <= x1; x += step) {
      const hgt = terrainHeight(x, z);
      row.push({ x, z, h: hgt, p: cam.project(x, Math.max(hgt, -2), z) });
    }
    rows.push(row);
  }
  const quads = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < rows[r].length - 1; c++) {
      const a = rows[r][c], b = rows[r][c + 1], d = rows[r + 1][c + 1], e = rows[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const depth = (a.p.depth + d.p.depth) / 2;
      if (depth > 6400) continue;
      const midH = (a.h + b.h + d.h + e.h) / 4;
      quads.push({ pts: [a.p, b.p, d.p, e.p], depth, a, midH });
    }
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const base = terrainColor(q.a.x + step / 2, q.a.z + step / 2, q.midH);
    const slope = 0.82 + Math.min(0.36, Math.max(-0.2, (q.pts[3].y - q.pts[0].y) * 0.004));
    const fog = Math.min(0.55, q.depth / 11000);
    poly(ctx, q.pts, shade(base, slope));
    if (fog > 0.04) poly(ctx, q.pts, `rgba(205,228,240,${fog.toFixed(3)})`);
  }
  drawSeaSparkle(ctx, cam);
}

function drawSeaSparkle(ctx, cam) {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 60; i++) {
    const x = -2400 + hash(i, 51) * 1250;
    const z = cam.z - 300 + hash(i, 52) * 5200;
    const p = cam.project(x, 1, z);
    if (!p || p.x < -40 || p.x > cam.w + 40) continue;
    const len = Math.min(46, 14 * p.scale);
    ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
  }
}

export function drawRunway(ctx, cam, time) {
  const { x, z, length, width } = RUNWAY;
  const hw = width / 2, hl = length / 2, y = 5;
  const corners = [
    cam.project(x - hw, y, z - hl), cam.project(x + hw, y, z - hl),
    cam.project(x + hw, y, z + hl), cam.project(x - hw, y, z + hl),
  ];
  if (corners.some((p) => !p)) return;
  // apron and taxiway
  const apron = [cam.project(x + hw, y - 0.4, z - 120), cam.project(x + hw + 260, y - 0.4, z - 120),
    cam.project(x + hw + 260, y - 0.4, z + 260), cam.project(x + hw, y - 0.4, z + 260)];
  if (apron.every(Boolean)) poly(ctx, apron, '#9aa0a3');
  poly(ctx, corners, '#3c4147');
  // threshold piano keys, centreline dashes, edge lights
  for (let i = 0; i < 6; i++) {
    const lx = x - hw + 8 + i * (width - 16) / 5;
    const a = cam.project(lx - 3, y + 0.3, z - hl + 26), b = cam.project(lx + 3, y + 0.3, z - hl + 26);
    const c = cam.project(lx + 3, y + 0.3, z - hl + 96), d = cam.project(lx - 3, y + 0.3, z - hl + 96);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f4f6f7');
  }
  for (let zz = z - hl + 150; zz < z + hl - 60; zz += 130) {
    const a = cam.project(x - 2.4, y + 0.3, zz), b = cam.project(x + 2.4, y + 0.3, zz);
    const c = cam.project(x + 2.4, y + 0.3, zz + 62), d = cam.project(x - 2.4, y + 0.3, zz + 62);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#ffffff');
  }
  const num = cam.project(x, y + 1, z - hl + 215);
  if (num && num.depth < 2600) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.scale(1, 0.42);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(10, 74 * num.scale)}px Verdana`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('36', 0, 0);
    ctx.restore();
  }
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  for (let zz = z - hl; zz <= z + hl; zz += 115) {
    for (const sx of [x - hw - 7, x + hw + 7]) {
      const p = cam.project(sx, y + 2, zz);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,90,${blink})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.4 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  // hangars beside the apron
  for (let i = 0; i < 3; i++) drawBox(ctx, cam, x + 190, z - 60 + i * 150, 120, 90, 34, 0.25 + i * 0.2);
}

function drawBox(ctx, cam, x, z, w, d, h, tone) {
  const base = Math.max(0, terrainHeight(x, z));
  const hw = w / 2, hd = d / 2;
  const c = [
    [x - hw, base, z - hd], [x + hw, base, z - hd], [x + hw, base, z + hd], [x - hw, base, z + hd],
    [x - hw, base + h, z - hd], [x + hw, base + h, z - hd], [x + hw, base + h, z + hd], [x - hw, base + h, z + hd],
  ].map(([px, py, pz]) => cam.project(px, py, pz));
  if (c.some((p) => !p)) return;
  const faces = [
    { pts: [c[4], c[5], c[6], c[7]], f: 1.12 },                    // roof
    { pts: [c[0], c[1], c[5], c[4]], f: 0.86 },                    // south
    { pts: [c[1], c[2], c[6], c[5]], f: 0.68 },                    // east
    { pts: [c[3], c[0], c[4], c[7]], f: 0.98 },                    // west
  ];
  const palette = ['#c8b8a2', '#aebfd0', '#d6c6ae', '#b7c4b2', '#cbb3a4'];
  const baseColor = palette[Math.floor(tone * palette.length) % palette.length];
  for (const face of faces) poly(ctx, face.pts, shade(baseColor, face.f));
  // lit windows on the south face
  const rowsW = Math.min(9, Math.floor(h / 26)), colsW = Math.min(6, Math.floor(w / 18));
  ctx.fillStyle = 'rgba(255,226,140,0.85)';
  for (let r = 0; r < rowsW; r++) for (let col = 0; col < colsW; col++) {
    if (hash(x + r * 7, z + col * 13) < 0.45) continue;
    const u = (col + 0.5) / colsW, v = (r + 0.5) / rowsW;
    const px = c[0].x + (c[1].x - c[0].x) * u + (c[4].x - c[0].x) * v;
    const py = c[0].y + (c[1].y - c[0].y) * u + (c[4].y - c[0].y) * v;
    const s = Math.max(1, 3.2 * c[0].scale);
    ctx.fillRect(px - s / 2, py - s / 2, s, s * 1.3);
  }
}

export function drawTownAndTrees(ctx, cam) {
  const items = [];
  for (const b of BUILDINGS) {
    const dist = Math.hypot(b.x - cam.x, b.z - cam.z);
    if (dist < 4200) items.push({ dist, draw: () => drawBox(ctx, cam, b.x, b.z, b.w, b.d, b.h, b.tone) });
  }
  for (const t of TREES) {
    const dist = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (dist > 2400) continue;
    items.push({
      dist,
      draw: () => {
        const ground = Math.max(0, terrainHeight(t.x, t.z));
        const top = cam.project(t.x, ground + 34 * t.s, t.z);
        const left = cam.project(t.x - 15 * t.s, ground + 4, t.z);
        const right = cam.project(t.x + 15 * t.s, ground + 4, t.z);
        if (!top || !left || !right) return;
        poly(ctx, [left, right, top], '#2e5d3a');
        const mid = cam.project(t.x, ground + 20 * t.s, t.z);
        if (mid) poly(ctx, [{ x: left.x + 3, y: mid.y }, { x: right.x - 3, y: mid.y }, top], '#3a7048');
      },
    });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const item of items) item.draw();
}

export function drawClouds(ctx, cam) {
  const list = CLOUDS.map((c) => ({ c, p: cam.project(c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.depth < 7000)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of list) {
    const r = c.s * p.scale;
    if (r < 6) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.62, 0.14, 0.68], [0.62, 0.16, 0.72], [-0.25, -0.3, 0.62], [0.3, -0.26, 0.58]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * r, p.y + oy * r * 0.5, r * s, r * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,214,232,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.24, r * 0.92, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawRings(ctx, cam, rings, nextIndex, time) {
  const ordered = rings.map((ring) => ({ ring, p: cam.project(ring.x, ring.y, ring.z) }))
    .filter((o) => o.p)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { ring, p } of ordered) {
    const isNext = ring.index === nextIndex;
    const radius = Math.max(4, ring.r * p.scale);
    if (radius > 1400) continue;
    const facing = Math.abs(Math.cos(cam.heading));
    const squash = 0.32 + 0.68 * facing;
    if (isNext) {
      const ground = cam.project(ring.x, Math.max(0, terrainHeight(ring.x, ring.z)), ring.z);
      if (ground) {
        const beam = ctx.createLinearGradient(p.x, p.y, ground.x, ground.y);
        beam.addColorStop(0, 'rgba(255,205,60,0.34)');
        beam.addColorStop(1, 'rgba(255,205,60,0.02)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(p.x - radius * 0.16, p.y); ctx.lineTo(p.x + radius * 0.16, p.y);
        ctx.lineTo(ground.x + radius * 0.1, ground.y); ctx.lineTo(ground.x - radius * 0.1, ground.y);
        ctx.closePath(); ctx.fill();
      }
    }
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.035 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(squash, 1);
    ctx.lineWidth = Math.max(3, radius * 0.13);
    ctx.strokeStyle = ring.done ? 'rgba(64,220,170,0.75)' : isNext ? '#ffc93c' : 'rgba(90,200,235,0.8)';
    ctx.shadowColor = isNext ? 'rgba(255,190,40,0.9)' : 'rgba(80,190,230,0.6)';
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.5, radius * 0.045);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse * 0.9, 0, Math.PI * 2); ctx.stroke();
    // chevrons pointing through the gate
    ctx.fillStyle = isNext ? '#ffdf7e' : 'rgba(200,240,255,0.85)';
    for (const a of [-Math.PI / 2, Math.PI / 2]) {
      const cxp = Math.cos(a) * radius * 0.72, cyp = Math.sin(a) * radius * 0.72;
      ctx.beginPath();
      ctx.moveTo(cxp - radius * 0.14, cyp - Math.sign(cyp) * radius * 0.1);
      ctx.lineTo(cxp + radius * 0.14, cyp - Math.sign(cyp) * radius * 0.1);
      ctx.lineTo(cxp, cyp + Math.sign(cyp) * radius * 0.06);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (p.depth < 3200) {
      ctx.fillStyle = isNext ? '#ffe9a3' : 'rgba(225,245,255,0.9)';
      ctx.font = `bold ${Math.max(13, Math.min(34, radius * 0.34))}px Verdana`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), p.x, p.y - radius - 16);
    }
  }
}
