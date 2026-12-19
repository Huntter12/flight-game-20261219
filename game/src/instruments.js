// instruments.js — lit panel gauges, huge HUD readouts, nav arrow, radar, warnings.
import { VIEW_W, VIEW_H, COLORS, clamp, headingDeg, compassPoint } from './config.js';
import { ISLANDS } from './terrain.js';
import { rounded } from './aircraft.js';
import { navTo } from './physics.js';

export function drawHud(ctx, state) {
  const { plane, mission, objective, time } = state;
  const altFt = Math.max(0, Math.round(plane.alt * 3.281));
  const spd = Math.round(plane.speed);
  const hdg = headingDeg(plane.heading);
  // Huge readouts, readable at thumbnail size.
  readout(ctx, 14, 12, 168, 'ALT', `${altFt}`, 'FT', plane.alt < 45 && !plane.onGround ? COLORS.red : '#ffffff');
  readout(ctx, 192, 12, 168, 'SPD', `${spd}`, 'KT', plane.stalled ? COLORS.red : '#ffffff');
  readout(ctx, 370, 12, 196, 'HDG', `${String(hdg).padStart(3, '0')}°`, compassPoint(hdg), '#ffffff');
  drawObjectiveCard(ctx, state);
  drawNavArrow(ctx, state);
  drawRadar(ctx, state);
  drawPanel(ctx, state);
  drawBanner(ctx, state);
  // Warnings stack centre-top.
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', COLORS.red]);
  if (plane.fuel < state.stats.fuelMax * 0.18 && !plane.onGround) warnings.push(['LOW FUEL — LAND OR FIND A RING', COLORS.gold]);
  if (plane.hull < state.stats.hullMax * 0.32) warnings.push(['HULL CRITICAL', COLORS.red]);
  if (state.gearHint) warnings.push([state.gearHint, COLORS.teal]);
  warnings.forEach(([text, col], i) => {
    if (Math.sin(time * 7) < -0.55 && col === COLORS.red) return;
    ctx.font = '900 21px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 34;
    const x = VIEW_W / 2 - w / 2, y = 86 + i * 36;
    ctx.fillStyle = 'rgba(10,24,42,.82)';
    rounded(ctx, x, y, w, 32, 9); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; rounded(ctx, x, y, w, 32, 9); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'center';
    ctx.fillText(text, VIEW_W / 2, y + 23);
  });
  if (state.message && state.messageT > 0) {
    ctx.font = '800 19px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 36;
    ctx.fillStyle = 'rgba(10,24,42,.78)';
    rounded(ctx, VIEW_W / 2 - w / 2, VIEW_H - 138, w, 34, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, VIEW_H - 115);
  }
}

function readout(ctx, x, y, w, label, value, unit, col) {
  ctx.fillStyle = 'rgba(10,24,42,.78)';
  rounded(ctx, x, y, w, 66, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.55)'; ctx.lineWidth = 2;
  rounded(ctx, x, y, w, 66, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(label, x + 13, y + 23);
  ctx.fillStyle = col;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(value, x + 12, y + 60);
  const vw = ctx.measureText(value).width;
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(unit, x + 18 + vw, y + 60);
}

function objectiveText(state) {
  const { mission, objective } = state;
  if (objective.done) return ['LAND AT HOME RUNWAY', 'Follow the gold beacon'];
  switch (mission.kind) {
    case 'rings': return [`RING ${objective.index + 1} / ${mission.points.length}`, 'Rings feed speed + fuel'];
    case 'cargo': return [`DELIVERED ${objective.delivered} / ${mission.crates}`, 'SPACE drops a crate — lead the target'];
    case 'rescue': return objective.rescued ? ['CREW ABOARD — GO HOME', 'Land gently, they are watching']
      : ['RESCUE THE BOAT', `Winch: ${Math.round(objective.winch * 100)}% — low + slow`];
    case 'checkpoints': return [`BEACON ${objective.index + 1} / ${mission.points.length}`, 'Drones hunt your hull — out-turn them'];
    case 'finale': return [`RACE GATE ${objective.index + 1} / ${mission.points.length}`,
      state.entities.rival ? `Rival gate ${state.entities.rival.gate + 1}` : 'Beat the rival home'];
    default: return [mission.name, ''];
  }
}

export function objectiveTarget(state) {
  const { mission, objective } = state;
  if (objective.done) return { x: 0, y: 0, z: 30, label: 'RUNWAY' };
  if (mission.points && objective.index < mission.points.length) {
    const [x, y, z] = mission.points[objective.index];
    return { x, y, z, label: mission.kind === 'finale' ? 'GATE' : 'RING' };
  }
  if (mission.target) return { x: mission.target.x, y: mission.target.y, z: 40, label: mission.kind === 'rescue' ? 'SOS' : 'TARGET' };
  return { x: 0, y: 0, z: 30, label: 'RUNWAY' };
}

function drawObjectiveCard(ctx, state) {
  const [main, sub] = objectiveText(state);
  const target = objectiveTarget(state);
  const nav = navTo(state.plane, target.x, target.y);
  const x = VIEW_W - 342, y = 12, w = 328;
  ctx.fillStyle = 'rgba(10,24,42,.8)';
  rounded(ctx, x, y, w, 84, 12); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4;
  rounded(ctx, x, y, w, 84, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`MISSION ${state.mission.id} · ${state.mission.name.toUpperCase()}`, x + 14, y + 22);
  ctx.fillStyle = '#ffffff';
  let mainSize = 27;
  ctx.font = `900 ${mainSize}px system-ui, sans-serif`;
  while (ctx.measureText(main).width > 208 && mainSize > 16) {
    mainSize -= 1.5;
    ctx.font = `900 ${mainSize}px system-ui, sans-serif`;
  }
  ctx.fillText(main, x + 14, y + 52);
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(sub, x + 14, y + 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`${Math.round(nav.dist)}m`, x + w - 14, y + 52);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(target.label, x + w - 14, y + 74);
  // Score / coins / timer strip under the card.
  ctx.fillStyle = 'rgba(10,24,42,.72)';
  rounded(ctx, x, y + 92, w, 34, 9); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, sans-serif';
  const t = Math.floor(state.missionTime);
  ctx.fillText(`★ ${state.score}    ● ${state.progress.coins}    ⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, x + 14, y + 115);
}

function drawNavArrow(ctx, state) {
  const target = objectiveTarget(state);
  const nav = navTo(state.plane, target.x, target.y);
  const cx = VIEW_W / 2, cy = 128;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(nav.rel);
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(15, 14); ctx.lineTo(0, 5); ctx.lineTo(-15, 14);
  ctx.closePath();
  ctx.fillStyle = COLORS.gold; ctx.fill();
  ctx.strokeStyle = 'rgba(16,35,59,.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(16,35,59,.8)'; ctx.lineWidth = 4;
  ctx.strokeText(target.label, cx, cy + 40);
  ctx.fillText(target.label, cx, cy + 40);
}

function drawRadar(ctx, state) {
  const cx = VIEW_W - 86, cy = VIEW_H - 192, r = 64;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = 'rgba(8,30,48,.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(80,220,255,.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(80,220,255,.25)'; ctx.lineWidth = 1.4;
  for (const rr of [r * 0.5, r * 0.78]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke(); }
  const scale = r / 3000;
  const plot = (x, y) => [cx + (x - state.plane.x) * scale, cy - (y - state.plane.y) * scale];
  ctx.fillStyle = '#3da856';
  for (const isl of ISLANDS) {
    const [x, y] = plot(isl.x, isl.y);
    if (Math.hypot(x - cx, y - cy) < r - 4) {
      ctx.beginPath(); ctx.arc(x, y, Math.max(3, isl.r * scale * 0.7), 0, 7); ctx.fill();
    }
  }
  const target = objectiveTarget(state);
  const [tx, ty] = plot(target.x, target.y);
  const td = Math.hypot(tx - cx, ty - cy);
  const cl = td > r - 10 ? (r - 10) / td : 1;
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.arc(cx + (tx - cx) * cl, cy + (ty - cy) * cl, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 4.6, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath();
  ctx.fillStyle = COLORS.orange; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('CHART', cx, cy + r + 16);
}

function drawPanel(ctx, state) {
  const { plane, stats } = state;
  const y = VIEW_H - 92;
  const g = ctx.createLinearGradient(0, y, 0, VIEW_H);
  g.addColorStop(0, '#1d3a56'); g.addColorStop(1, '#0d1f33');
  ctx.fillStyle = g; ctx.fillRect(0, y, VIEW_W, 92);
  ctx.fillStyle = COLORS.gold; ctx.fillRect(0, y, VIEW_W, 3.4);
  // Screws + placard: instruments that look flown, not drawn.
  ctx.fillStyle = '#8fb6d4';
  for (const x of [16, VIEW_W - 16]) { ctx.beginPath(); ctx.arc(x, y + 16, 4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#0a1828';
  rounded(ctx, 36, y + 10, 196, 30, 6); ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SKY COURIER · SC-07', 134, y + 31);
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText('Shift throttle · Space drop · P/H', 134, y + 62);
  ctx.fillText(state.assist ? 'ASSIST ON (T)' : 'ASSIST OFF (T)', 134, y + 80);

  gauge(ctx, 330, y + 44, 37, 'ATTITUDE', (c) => {
    c.save();
    c.beginPath(); c.arc(0, 0, 31, 0, 7); c.clip();
    c.rotate(-plane.bank);
    c.translate(0, clamp(plane.pitch, -1, 1) * 13);
    c.fillStyle = '#3fa8d8'; c.fillRect(-44, -58, 88, 58);
    c.fillStyle = '#8a5a30'; c.fillRect(-44, 0, 88, 58);
    c.fillStyle = '#ffffff'; c.fillRect(-44, -1.6, 88, 3.2);
    c.restore();
    c.strokeStyle = COLORS.gold; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(-19, 0); c.lineTo(-6, 0); c.lineTo(0, 6); c.lineTo(6, 0); c.lineTo(19, 0); c.stroke();
  });
  dialGauge(ctx, 438, y + 44, 37, 'ALT ×100 FT', plane.alt * 3.281 / 3000, `${Math.round(plane.alt * 3.281)}`);
  dialGauge(ctx, 546, y + 44, 37, 'SPEED KT', plane.speed / 210, `${Math.round(plane.speed)}`);
  gauge(ctx, 654, y + 44, 37, 'COMPASS', (c) => {
    c.save(); c.rotate(-plane.heading);
    c.fillStyle = '#ffffff'; c.font = '900 16px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText('N', 0, -17);
    c.fillStyle = '#9fd8f2'; c.font = '900 12px system-ui, sans-serif';
    c.fillText('E', 21, 4); c.fillText('S', 0, 26); c.fillText('W', -21, 4);
    c.restore();
    c.fillStyle = COLORS.gold;
    c.beginPath(); c.moveTo(0, -33); c.lineTo(6, -24); c.lineTo(-6, -24); c.closePath(); c.fill();
  });
  barGauge(ctx, 742, y + 22, 168, 'FUEL', plane.fuel / stats.fuelMax,
    plane.fuel < stats.fuelMax * 0.18 ? COLORS.red : COLORS.teal);
  barGauge(ctx, 742, y + 54, 168, 'HULL', plane.hull / stats.hullMax,
    plane.hull < stats.hullMax * 0.32 ? COLORS.red : COLORS.gold);
  // Throttle quadrant with a chunky lever.
  ctx.fillStyle = '#0a1828';
  rounded(ctx, 946, y + 12, 120, 70, 9); ctx.fill();
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', 1006, y + 28);
  ctx.fillStyle = '#24425f';
  rounded(ctx, 962, y + 38, 88, 13, 6); ctx.fill();
  ctx.fillStyle = COLORS.orange;
  rounded(ctx, 962, y + 38, 88 * plane.throttle, 13, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, 1006, y + 76);
  // Slipstream meter: the signature mechanic, always named.
  ctx.fillStyle = '#0a1828';
  rounded(ctx, 1082, y + 12, 176, 70, 9); ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 14.5px system-ui, sans-serif';
  ctx.fillText('SLIPSTREAM', 1170, y + 30);
  ctx.fillStyle = '#24425f';
  rounded(ctx, 1096, y + 40, 148, 14, 7); ctx.fill();
  ctx.fillStyle = plane.slipstream > 0.04 ? COLORS.gold : '#33506e';
  rounded(ctx, 1096, y + 40, 148 * clamp(plane.slipstream, 0, 1), 14, 7); ctx.fill();
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText('rings charge it', 1170, y + 74);
}

function gauge(ctx, cx, cy, r, label, drawInner) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = '#0a1828'; ctx.fill();
  ctx.strokeStyle = '#4a7396'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); drawInner(ctx); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, Math.PI * 1.15, Math.PI * 1.5);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 11.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r + 1);
}

function dialGauge(ctx, cx, cy, r, label, frac, value) {
  gauge(ctx, cx, cy, r, label, (c) => {
    c.strokeStyle = '#5f87a8'; c.lineWidth = 2.2;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
      c.beginPath();
      c.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
      c.lineTo(Math.cos(a) * 29, Math.sin(a) * 29);
      c.stroke();
    }
    const a = Math.PI * 0.78 + clamp(frac, 0, 1) * Math.PI * 1.44;
    c.strokeStyle = COLORS.gold; c.lineWidth = 3.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); c.stroke();
    c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fillStyle = '#ffffff'; c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 14px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText(value, 0, 21);
  });
}

function barGauge(ctx, x, y, w, label, frac, col) {
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = '#0a1828';
  rounded(ctx, x + 48, y - 9, w - 48, 16, 8); ctx.fill();
  ctx.fillStyle = col;
  if (frac > 0.01) { rounded(ctx, x + 48, y - 9, (w - 48) * clamp(frac, 0, 1), 16, 8); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(clamp(frac, 0, 1) * 100)}%`, x + w + 2, y + 4);
}

function drawBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  const a = clamp(state.bannerT, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(10,24,42,.9)'; ctx.lineWidth = 9;
  ctx.strokeText(state.banner, VIEW_W / 2, 196);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(state.banner, VIEW_W / 2, 196);
  if (state.bannerSub) {
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,24,42,.9)'; ctx.lineWidth = 6;
    ctx.strokeText(state.bannerSub, VIEW_W / 2, 226);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub, VIEW_W / 2, 226);
  }
  ctx.restore();
}
