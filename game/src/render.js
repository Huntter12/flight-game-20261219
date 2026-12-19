// render.js — chase-view pseudo-3D: sky, terrain mesh, runway, props, rings, traffic.
import { VIEW_W, VIEW_H, COLORS, clamp, hash2 } from './config.js';
import { terrainHeight, groundColor, PROPS, CLOUDS, ISLANDS } from './terrain.js';
import { drawAircraft } from './aircraft.js';

// Camera sits behind and above the aircraft; world points project through it.
export class Camera {
  constructor(plane) {
    const h = plane.heading;
    this.fx = Math.sin(h); this.fy = Math.cos(h);
    this.rx = Math.cos(h); this.ry = -Math.sin(h);
    this.x = plane.x - this.fx * 62;
    this.y = plane.y - this.fy * 62;
    this.z = plane.alt + 17 - plane.pitch * 9;
    this.focal = VIEW_W * 0.92;
    this.horizon = VIEW_H * 0.40 + plane.pitch * 34;
    this.roll = -plane.bank * 0.34;
  }
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y;
    const f = dx * this.fx + dy * this.fy;
    if (f < 8) return null;
    const r = dx * this.rx + dy * this.ry;
    let sx = VIEW_W / 2 + (r / f) * this.focal;
    let sy = this.horizon - ((z - this.z) / f) * this.focal;
    const cx = VIEW_W / 2, cy = VIEW_H * 0.46;
    const cos = Math.cos(this.roll), sin = Math.sin(this.roll);
    const ox = sx - cx, oy = sy - cy;
    sx = cx + ox * cos - oy * sin;
    sy = cy + ox * sin + oy * cos;
    return { x: sx, y: sy, f, scale: this.focal / f };
  }
}

export function drawScene(ctx, state) {
  const { plane, mission, time } = state;
  const cam = new Camera(plane);
  drawSky(ctx, mission, plane, time);
  drawTerrain(ctx, cam, plane, mission);
  drawRunway(ctx, cam, state);
  drawClouds(ctx, cam, plane, mission, time);
  drawObjectiveWorld(ctx, cam, state);
  drawProps(ctx, cam, plane, time);
  drawTraffic(ctx, cam, state);
  if (mission.storm) drawStorm(ctx, cam, state);
  drawParticles(ctx, cam, state);
  // Hero aircraft, large and centre-frame, with damage smoke when hurt.
  const shakeX = plane.shake > 0 ? (Math.random() - 0.5) * 9 * plane.shake : 0;
  const shakeY = plane.shake > 0 ? (Math.random() - 0.5) * 7 * plane.shake : 0;
  drawAircraft(ctx, VIEW_W / 2 + shakeX, VIEW_H * 0.60 + shakeY, 1.06, plane, time,
    { smoke: plane.hull < state.stats.hullMax * 0.45 });
  drawSpeedLines(ctx, plane, time);
  return cam;
}

function skyPalette(mission) {
  if (mission.time === 'night') return ['#0b1e4b', '#1d3a7a', '#4a5fa5', '#ffd9a0'];
  if (mission.time === 'dusk') return ['#3a4a9e', '#e2703a', '#ffb36b', '#ffe3ae'];
  return [COLORS.skyTop, COLORS.skyMid, COLORS.skyLow, '#fff3b0'];
}

function drawSky(ctx, mission, plane, time) {
  const [top, mid, low, sunCol] = skyPalette(mission);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.72);
  g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun (or moon) swings with heading so turns feel real.
  const sunRel = ((2.35 - plane.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const sunX = VIEW_W / 2 + sunRel * 520;
  const sunY = mission.time === 'night' ? 62 : mission.time === 'dusk' ? 168 : 74;
  if (sunX > -120 && sunX < VIEW_W + 120) {
    const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
    glow.addColorStop(0, sunCol); glow.addColorStop(0.25, 'rgba(255,240,190,.55)');
    glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.beginPath(); ctx.arc(sunX, sunY, mission.time === 'night' ? 24 : 34, 0, 7);
    ctx.fillStyle = mission.time === 'night' ? '#f4f7ff' : '#fff7cf'; ctx.fill();
    if (mission.time === 'night') {
      ctx.beginPath(); ctx.arc(sunX - 11, sunY - 6, 20, 0, 7);
      ctx.fillStyle = '#16295e'; ctx.fill();
    }
  }
  if (mission.time === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 7) * VIEW_W, sy = hash2(i, 13) * VIEW_H * 0.5;
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Distant island silhouettes on the horizon, parallaxed by heading.
  ctx.fillStyle = mission.time === 'night' ? 'rgba(24,44,92,.85)' : 'rgba(46,110,160,.5)';
  for (let i = 0; i < 7; i++) {
    const rel = ((i * 0.9 - plane.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const x = VIEW_W / 2 + rel * 560;
    const w = 260 + hash2(i, 3) * 240, hgt = 34 + hash2(i, 5) * 52;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, VIEW_H * 0.42);
    ctx.quadraticCurveTo(x, VIEW_H * 0.42 - hgt, x + w / 2, VIEW_H * 0.42);
    ctx.closePath(); ctx.fill();
  }
}

const ROWS = (() => {
  const rows = [];
  let f = 26;
  while (f < 3000) { rows.push(f); f *= 1.16; }
  return rows;
})();

function drawTerrain(ctx, cam, plane, mission) {
  const cols = 27;
  const night = mission.time === 'night';
  // Build the projected grid once, then paint far rows first.
  const grid = ROWS.map((f) => {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const r = (c / (cols - 1) - 0.5) * 2 * f * 1.25;
      const wx = cam.x + cam.fx * f + cam.rx * r;
      const wy = cam.y + cam.fy * f + cam.ry * r;
      const h = terrainHeight(wx, wy);
      row.push({ p: cam.project(wx, wy, Math.max(h, -1)), h, wx, wy });
    }
    return row;
  });
  for (let ri = grid.length - 2; ri >= 0; ri--) {
    for (let c = 0; c < cols - 1; c++) {
      const a = grid[ri][c], b = grid[ri][c + 1], d = grid[ri + 1][c + 1], e = grid[ri + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const h = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(a.h - d.h) / Math.max(30, ROWS[ri + 1] - ROWS[ri]);
      const sparkle = hash2(Math.round(a.wx / 90), Math.round(a.wy / 90));
      let col = groundColor(h, slope, sparkle);
      if (night) col = shade(col, 0.42);
      else if (mission.time === 'dusk') col = shade(col, 0.8);
      // Distance haze melts the far field into the sky.
      const f = ROWS[ri];
      ctx.fillStyle = f > 1700 ? mix(col, mission.time === 'night' ? '#1d3a7a' : '#a8dcf5', clamp((f - 1700) / 1400, 0, 0.75)) : col;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      if (h > -1 && h < 2.2) { // foam lace on the shoreline
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.stroke();
      }
    }
  }
}

function drawRunway(ctx, cam, state) {
  const corners = [[-20, -240], [20, -240], [20, 240], [-20, 240]]
    .map(([x, y]) => cam.project(x, y, 6.4));
  if (corners.some((c) => !c)) return;
  const night = state.mission.time === 'night';
  poly(ctx, corners, night ? '#2b3448' : '#3d4756');
  // Threshold stripes, centreline dashes, edge lights.
  for (let i = -4; i <= 4; i++) {
    stripe(ctx, cam, i * 4 - 1.2, -232, i * 4 + 1.2, -196, '#ffffff');
    stripe(ctx, cam, i * 4 - 1.2, 196, i * 4 + 1.2, 232, '#ffffff');
  }
  for (let y = -170; y <= 170; y += 42) stripe(ctx, cam, -1.4, y, 1.4, y + 22, '#ffe9a8');
  for (let y = -240; y <= 240; y += 40) {
    for (const x of [-23, 23]) {
      const p = cam.project(x, y, 7);
      if (!p) continue;
      const r = clamp(3.2 * p.scale, 1.5, 7);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7);
      ctx.fillStyle = night || state.mission.time === 'dusk' ? '#ffd94d' : '#fff3b0'; ctx.fill();
      if (night) {
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7);
        ctx.fillStyle = 'rgba(255,217,77,.25)'; ctx.fill();
      }
    }
  }
  // Approach beacon: a light pillar so home is findable from anywhere.
  const top = cam.project(0, 0, 260), base = cam.project(0, 0, 6);
  if (top && base && state.objective.done) {
    const g = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
    g.addColorStop(0, 'rgba(255,201,60,.5)'); g.addColorStop(1, 'rgba(255,201,60,0)');
    ctx.strokeStyle = g; ctx.lineWidth = clamp(26 * base.scale, 3, 30);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  }
}

function stripe(ctx, cam, x1, y1, x2, y2, col) {
  const pts = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => cam.project(x, y, 6.6));
  if (pts.some((p) => !p)) return;
  poly(ctx, pts, col);
}
function poly(ctx, pts, col) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}

function drawObjectiveWorld(ctx, cam, state) {
  const { mission, objective, time } = state;
  const pts = mission.points || [];
  pts.forEach(([x, y, z], i) => {
    if (i < objective.index) return;
    const p = cam.project(x, y, z);
    if (!p || p.f > 3200) return;
    const isNext = i === objective.index && !objective.done;
    const radius = clamp(34 * p.scale, 7, 150);
    const pulse = 1 + Math.sin(time * 4) * 0.045;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, 7);
    ctx.strokeStyle = isNext ? COLORS.gold : 'rgba(80,220,255,.55)';
    ctx.lineWidth = clamp(7 * p.scale, 2.5, 15); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.86 * pulse, 0, 7);
    ctx.strokeStyle = isNext ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = clamp(2.4 * p.scale, 1, 5); ctx.stroke();
    if (isNext) {
      // Chevrons spin around the live ring: SLIPSTREAM RINGS read at a glance.
      ctx.fillStyle = COLORS.orange;
      for (let k = 0; k < 4; k++) {
        const a = time * 1.7 + (k * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a); ctx.translate(radius * 1.16, 0); ctx.rotate(Math.PI / 2);
        const s = clamp(11 * p.scale, 4, 20);
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.6); ctx.lineTo(0, s * 0.7); ctx.lineTo(s, -s * 0.6);
        ctx.lineTo(s, s * 0.1); ctx.lineTo(0, s * 1.25); ctx.lineTo(-s, s * 0.1);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (radius > 26) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${clamp(17 * p.scale, 11, 26)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(16,35,59,.8)'; ctx.lineWidth = 4;
        const label = mission.kind === 'finale' ? 'RACE GATE' : 'SLIPSTREAM';
        ctx.strokeText(label, 0, -radius - 12);
        ctx.fillText(label, 0, -radius - 12);
      }
    }
    ctx.restore();
  });
  // Cargo / rescue target: a lit bullseye on the ground with a beacon pillar.
  if ((mission.kind === 'cargo' || mission.kind === 'rescue') && !objective.done) {
    const t = mission.target;
    for (const [rr, col] of [[t.r, 'rgba(239,63,76,.75)'], [t.r * 0.66, 'rgba(255,255,255,.85)'], [t.r * 0.36, 'rgba(239,63,76,.9)']]) {
      const ringPts = [];
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const p = cam.project(t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr, Math.max(terrainHeight(t.x, t.y), 0) + 2);
        if (p) ringPts.push(p);
      }
      if (ringPts.length > 8) poly(ctx, ringPts, col);
    }
    const base = cam.project(t.x, t.y, Math.max(terrainHeight(t.x, t.y), 0));
    const top = cam.project(t.x, t.y, 300);
    if (base && top) {
      const g = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
      g.addColorStop(0, 'rgba(255,90,90,.45)'); g.addColorStop(1, 'rgba(255,90,90,0)');
      ctx.strokeStyle = g; ctx.lineWidth = clamp(30 * base.scale, 3, 34);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    }
    if (mission.kind === 'rescue') drawBoat(ctx, cam, t.x, t.y, time, true);
  }
}

function drawBoat(ctx, cam, x, y, time, distress) {
  const p = cam.project(x, y, 2 + Math.sin(time * 1.8) * 1.6);
  if (!p) return;
  const s = clamp(p.scale, 0.05, 2.4);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(time * 1.8) * 0.06);
  ctx.fillStyle = '#e8483f';
  ctx.beginPath();
  ctx.moveTo(-34 * s, 0); ctx.lineTo(34 * s, 0); ctx.lineTo(24 * s, 13 * s); ctx.lineTo(-24 * s, 13 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-13 * s, -16 * s, 26 * s, 16 * s);
  ctx.fillStyle = '#12456e'; ctx.fillRect(-9 * s, -13 * s, 7 * s, 7 * s); ctx.fillRect(3 * s, -13 * s, 7 * s, 7 * s);
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(16 * s, 0); ctx.lineTo(16 * s, -34 * s); ctx.stroke();
  if (distress) {
    ctx.fillStyle = Math.sin(time * 6) > 0 ? '#ffd94d' : '#ff5a5a';
    ctx.beginPath(); ctx.arc(16 * s, -38 * s, 6 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(11, 15 * s)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(16,35,59,.85)'; ctx.lineWidth = 4;
    ctx.strokeText('SOS — FLY LOW & SLOW', 0, -52 * s);
    ctx.fillText('SOS — FLY LOW & SLOW', 0, -52 * s);
  }
  ctx.restore();
}

function drawProps(ctx, cam, plane, time) {
  const visible = [];
  for (const prop of PROPS) {
    const dx = prop.x - plane.x, dy = prop.y - plane.y;
    if (dx * dx + dy * dy > 2100 * 2100) continue;
    const p = cam.project(prop.x, prop.y, prop.z);
    if (p && p.x > -80 && p.x < VIEW_W + 80) visible.push({ prop, p });
  }
  visible.sort((a, b) => b.p.f - a.p.f);
  for (const { prop, p } of visible) {
    const s = clamp(p.scale, 0.04, 1.9);
    ctx.save(); ctx.translate(p.x, p.y);
    if (prop.kind === 'house') {
      const w = prop.s * 1.7 * s, hgt = prop.s * 1.15 * s;
      const walls = ['#fff3d6', '#ffd9c2', '#d6f0ff', '#ffe3ec', '#e6ffd6'][Math.floor(prop.hue * 5) % 5];
      const roofs = ['#e8483f', '#ff7a1a', '#12b5a5', '#7a4fd0', '#12456e'][Math.floor(prop.hue * 7) % 5];
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.beginPath(); ctx.ellipse(0, 2 * s, w * 0.62, hgt * 0.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = walls; ctx.fillRect(-w / 2, -hgt, w, hgt);
      ctx.fillStyle = roofs;
      ctx.beginPath();
      ctx.moveTo(-w * 0.62, -hgt); ctx.lineTo(0, -hgt * 1.55); ctx.lineTo(w * 0.62, -hgt);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(-w * 0.3, -hgt * 0.72, w * 0.2, hgt * 0.26);
      ctx.fillRect(w * 0.12, -hgt * 0.72, w * 0.2, hgt * 0.26);
    } else if (prop.kind === 'palm' || prop.kind === 'pine') {
      const hgt = prop.s * 2.1 * s;
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(1.4, 3.4 * s);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3 * s, -hgt * 0.6, 6 * s, -hgt); ctx.stroke();
      if (prop.kind === 'palm') {
        ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = Math.max(1.6, 3.6 * s);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + prop.hue;
          ctx.beginPath(); ctx.moveTo(6 * s, -hgt);
          ctx.quadraticCurveTo(6 * s + Math.cos(a) * hgt * 0.4, -hgt - hgt * 0.22,
            6 * s + Math.cos(a) * hgt * 0.62, -hgt + hgt * 0.12);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#1f7a3d';
        for (let i = 0; i < 3; i++) {
          const w = hgt * (0.52 - i * 0.13), y0 = -hgt * (0.32 + i * 0.26);
          ctx.beginPath();
          ctx.moveTo(-w / 2, y0); ctx.lineTo(w / 2, y0); ctx.lineTo(0, y0 - hgt * 0.42);
          ctx.closePath(); ctx.fill();
        }
      }
    } else if (prop.kind === 'lighthouse') {
      const hgt = prop.s * 2.2 * s, w = prop.s * 0.62 * s;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e8483f' : '#ffffff';
        const y0 = -hgt * (i / 5), y1 = -hgt * ((i + 1) / 5);
        const w0 = w * (1 - i * 0.07), w1 = w * (1 - (i + 1) * 0.07);
        ctx.beginPath();
        ctx.moveTo(-w0 / 2, y0); ctx.lineTo(w0 / 2, y0); ctx.lineTo(w1 / 2, y1); ctx.lineTo(-w1 / 2, y1);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#12456e'; ctx.fillRect(-w * 0.34, -hgt - 12 * s, w * 0.68, 13 * s);
      const beam = 0.5 + 0.5 * Math.sin(time * 1.4 + prop.hue * 9);
      ctx.beginPath(); ctx.arc(0, -hgt - 6 * s, (5 + beam * 5) * s, 0, 7);
      ctx.fillStyle = '#ffe98a'; ctx.fill();
    } else if (prop.kind === 'tower') {
      const hgt = prop.s * 1.9 * s;
      ctx.strokeStyle = '#5a6b7d'; ctx.lineWidth = Math.max(1.6, 4 * s);
      ctx.beginPath();
      ctx.moveTo(-13 * s, 0); ctx.lineTo(0, -hgt); ctx.lineTo(13 * s, 0);
      ctx.moveTo(-9 * s, -hgt * 0.4); ctx.lineTo(9 * s, -hgt * 0.4);
      ctx.moveTo(-5 * s, -hgt * 0.72); ctx.lineTo(5 * s, -hgt * 0.72);
      ctx.stroke();
      ctx.fillStyle = Math.sin(time * 4 + prop.x) > 0 ? '#ff4757' : '#7a1620';
      ctx.beginPath(); ctx.arc(0, -hgt - 4 * s, 4.6 * s, 0, 7); ctx.fill();
    } else if (prop.kind === 'boat') {
      ctx.restore();
      drawBoat(ctx, cam, prop.x, prop.y, time + prop.hue * 8, false);
      continue;
    }
    ctx.restore();
  }
}

function drawTraffic(ctx, cam, state) {
  const { entities, time } = state;
  for (const b of entities.balloons) {
    const p = cam.project(b.x, b.y, b.z + Math.sin(time * 0.7 + b.phase) * 4);
    if (!p) continue;
    const s = clamp(p.scale, 0.05, 2.2);
    ctx.save(); ctx.translate(p.x, p.y);
    const stripes = ['#ef3f4c', '#ffc93c', '#12b5a5', '#7a4fd0'];
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -26 * s, (30 - Math.abs(i - 1.5) * 7) * s, 34 * s, 0, 0, 7);
      ctx.fillStyle = stripes[(i + b.color) % 4];
      ctx.globalAlpha = i === 0 ? 1 : 0.55;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(-14 * s, 2 * s); ctx.lineTo(-8 * s, 18 * s);
    ctx.moveTo(14 * s, 2 * s); ctx.lineTo(8 * s, 18 * s); ctx.stroke();
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-10 * s, 18 * s, 20 * s, 13 * s);
    ctx.restore();
  }
  for (const d of entities.drones) {
    const p = cam.project(d.x, d.y, d.z);
    if (!p) continue;
    const s = clamp(p.scale, 0.06, 2.6);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#26313f'; ctx.lineWidth = 4 * s;
    for (const [ox, oy] of [[-22, -9], [22, -9], [-22, 11], [22, 11]]) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ox * s, oy * s); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(ox * s, oy * s, 15 * s, 4.4 * s, 0, 0, 7);
      ctx.fillStyle = 'rgba(200,225,245,.75)'; ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 17 * s, 12 * s, 0, 0, 7);
    ctx.fillStyle = '#39485c'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 2 * s, 6.4 * s, 0, 7);
    ctx.fillStyle = Math.sin(time * 7 + d.phase) > 0 ? '#ff2e3e' : '#8f1220'; ctx.fill();
    ctx.restore();
  }
  for (const bird of entities.birds) {
    const p = cam.project(bird.x, bird.y, bird.z);
    if (!p) continue;
    const s = clamp(p.scale, 0.05, 1.6);
    const flap = Math.sin(time * 11 + bird.phase) * 9 * s;
    ctx.strokeStyle = '#20344c'; ctx.lineWidth = Math.max(1.6, 3.4 * s); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 17 * s, p.y - flap);
    ctx.quadraticCurveTo(p.x - 5 * s, p.y + 3 * s, p.x, p.y);
    ctx.quadraticCurveTo(p.x + 5 * s, p.y + 3 * s, p.x + 17 * s, p.y - flap);
    ctx.stroke();
  }
  for (const c of entities.cargo) {
    const p = cam.project(c.x, c.y, c.z);
    if (!p) continue;
    const s = clamp(p.scale, 0.06, 2.4);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(c.spin);
    ctx.fillStyle = '#c98a4b'; ctx.fillRect(-13 * s, -13 * s, 26 * s, 26 * s);
    ctx.strokeStyle = '#7a4d20'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(-13 * s, -13 * s, 26 * s, 26 * s);
    ctx.beginPath(); ctx.moveTo(-13 * s, 0); ctx.lineTo(13 * s, 0); ctx.stroke();
    ctx.restore();
    if (c.z > terrainHeight(c.x, c.y) + 30) { // little parachute
      ctx.beginPath(); ctx.arc(p.x, p.y - 30 * s, 22 * s, Math.PI, 0);
      ctx.fillStyle = '#ef3f4c'; ctx.fill();
    }
  }
  if (entities.rival) {
    const r = entities.rival;
    const p = cam.project(r.x, r.y, r.z);
    if (p) {
      const fake = { bank: r.bank, pitch: 0, throttle: 0.9, propSpin: time * 40, hull: 100 };
      drawAircraft(ctx, p.x, p.y, clamp(p.scale * 0.62, 0.08, 1.1), fake, time, {});
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(16,35,59,.85)'; ctx.lineWidth = 4;
      ctx.strokeText('RIVAL', p.x, p.y - 66 * clamp(p.scale, 0.2, 1.4));
      ctx.fillText('RIVAL', p.x, p.y - 66 * clamp(p.scale, 0.2, 1.4));
    }
  }
}

function drawClouds(ctx, cam, plane, mission, time) {
  const drift = time * (mission.wind.x * 1.6);
  for (const cloud of CLOUDS) {
    const p = cam.project(cloud.x + drift, cloud.y, cloud.z);
    if (!p || p.f > 3400 || p.f < 320) continue;
    const s = clamp(p.scale, 0.05, 1.5);
    const w = Math.min(300, cloud.s * s);
    if (w < 14) continue;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = cloud.dark && mission.storm ? 'rgba(52,60,82,.92)'
      : mission.time === 'night' ? 'rgba(120,140,190,.5)' : 'rgba(255,255,255,.92)';
    for (const [ox, oy, rr] of [[-0.42, 0.08, 0.34], [-0.16, -0.1, 0.44], [0.14, -0.14, 0.5], [0.42, 0.06, 0.36], [0, 0.12, 0.42]]) {
      ctx.beginPath(); ctx.ellipse(ox * w, oy * w * 0.5, rr * w, rr * w * 0.52, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = mission.time === 'night' ? 'rgba(70,90,140,.5)' : 'rgba(180,220,245,.55)';
    ctx.beginPath(); ctx.ellipse(0, w * 0.14, w * 0.52, w * 0.13, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
}

function drawStorm(ctx, cam, state) {
  const t = state.mission.target;
  const p = cam.project(t.x, t.y, 250);
  if (!p) return;
  const s = clamp(p.scale, 0.1, 2);
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(40,48,72,.94)';
  for (const [ox, oy, rr] of [[-160, 20, 130], [-60, -30, 160], [60, -36, 170], [170, 16, 125], [0, 34, 180]]) {
    ctx.beginPath(); ctx.ellipse(ox * s, oy * s, rr * s, rr * 0.52 * s, 0, 0, 7); ctx.fill();
  }
  // Rain streaks under the cell.
  ctx.strokeStyle = 'rgba(170,215,255,.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const rx = (hash2(i, Math.floor(state.time * 3)) - 0.5) * 620 * s;
    const ry = 60 * s + hash2(i, 31) * 190 * s;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 9 * s, ry + 30 * s); ctx.stroke();
  }
  if (Math.sin(state.time * 0.9) > 0.93) { // lightning fork
    ctx.strokeStyle = '#fff6a8'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30 * s, 60 * s); ctx.lineTo(6 * s, 130 * s); ctx.lineTo(34 * s, 128 * s); ctx.lineTo(2 * s, 215 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, cam, state) {
  for (const pt of state.particles) {
    const p = cam.project(pt.x, pt.y, pt.z);
    if (!p) continue;
    const r = clamp(pt.size * p.scale, 1, 16);
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx, plane, time) {
  if (plane.speed < 132 || plane.onGround) return;
  const strength = clamp((plane.speed - 132) / 70, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const a = hash2(i, Math.floor(time * 9)) * Math.PI * 2;
    const r0 = 300 + hash2(i, 3) * 260, len = 34 + strength * 66;
    const cx = VIEW_W / 2, cy = VIEW_H * 0.46;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.55);
    ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 0.55);
    ctx.stroke();
  }
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}
export function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return `rgb(${r},${g},${bl})`;
}
export { ISLANDS };
