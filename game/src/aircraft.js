// aircraft.js — the courier seaplane, drawn big and built-looking, bank/pitch/prop aware.
import { COLORS } from './config.js';

// Draws the hero aircraft centred at (cx, cy), `scale` px per metre of wingspan-ish.
export function drawAircraft(ctx, cx, cy, scale, plane, time, opts = {}) {
  const bank = plane.bank || 0;
  const pitch = plane.pitch || 0;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 3 * scale - pitch * 16 * scale);
  ctx.rotate(bank * 0.82);
  const s = scale;
  const wingSpan = 330 * s, wingY = -6 * s;
  const lift = Math.sin(Math.abs(bank)) * 26 * s;

  // --- main wing (behind fuselage), orange with teal tips and aileron lines
  wing(ctx, -wingSpan / 2, wingY + lift * Math.sign(bank || 1) * 0.4, wingSpan, 34 * s, bank);
  // --- tailplane
  ctx.fillStyle = '#0e8f83';
  rounded(ctx, -88 * s, 58 * s, 176 * s, 20 * s, 9 * s); ctx.fill();
  ctx.fillStyle = COLORS.orange;
  rounded(ctx, -88 * s, 58 * s, 34 * s, 20 * s, 9 * s); ctx.fill();
  rounded(ctx, 54 * s, 58 * s, 34 * s, 20 * s, 9 * s); ctx.fill();
  // --- vertical fin with the courier stripe and registration
  ctx.beginPath();
  ctx.moveTo(-7 * s, 66 * s); ctx.lineTo(0, 6 * s); ctx.lineTo(26 * s, 20 * s);
  ctx.lineTo(20 * s, 66 * s); ctx.closePath();
  const finGrad = ctx.createLinearGradient(0, 0, 0, 70 * s);
  finGrad.addColorStop(0, '#ffb03a'); finGrad.addColorStop(1, COLORS.orange);
  ctx.fillStyle = finGrad; ctx.fill();
  ctx.fillStyle = COLORS.teal;
  ctx.fillRect(2 * s, 34 * s, 20 * s, 9 * s);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('SC-07', 11 * s, 58 * s);

  // --- fuselage: tapered body, cream top, teal belly, panel shading
  const body = ctx.createLinearGradient(-46 * s, 0, 46 * s, 0);
  body.addColorStop(0, '#d9e6ee'); body.addColorStop(0.32, '#ffffff');
  body.addColorStop(0.72, '#ffe9c9'); body.addColorStop(1, '#c8d8e2');
  ctx.beginPath();
  ctx.moveTo(0, -104 * s);                                   // nose
  ctx.bezierCurveTo(40 * s, -96 * s, 48 * s, -48 * s, 42 * s, 6 * s);
  ctx.bezierCurveTo(36 * s, 52 * s, 20 * s, 76 * s, 0, 80 * s);
  ctx.bezierCurveTo(-20 * s, 76 * s, -36 * s, 52 * s, -42 * s, 6 * s);
  ctx.bezierCurveTo(-48 * s, -48 * s, -40 * s, -96 * s, 0, -104 * s);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(16,35,59,.35)'; ctx.lineWidth = 2 * s; ctx.stroke();
  // courier cheatline
  ctx.beginPath();
  ctx.moveTo(-43 * s, -18 * s); ctx.quadraticCurveTo(0, -4 * s, 43 * s, -18 * s);
  ctx.lineTo(40 * s, 2 * s); ctx.quadraticCurveTo(0, 16 * s, -40 * s, 2 * s);
  ctx.closePath(); ctx.fillStyle = COLORS.orange; ctx.fill();
  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.moveTo(-40 * s, 4 * s); ctx.quadraticCurveTo(0, 18 * s, 40 * s, 4 * s);
  ctx.lineTo(38 * s, 12 * s); ctx.quadraticCurveTo(0, 26 * s, -38 * s, 12 * s);
  ctx.closePath(); ctx.fill();
  // cargo door + rivets + windows
  ctx.strokeStyle = 'rgba(16,35,59,.4)'; ctx.lineWidth = 1.6 * s;
  rounded(ctx, -30 * s, 22 * s, 26 * s, 34 * s, 5 * s); ctx.stroke();
  ctx.fillStyle = '#9fd8f2';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc((18 + i * 0) * s, (26 + i * 15) * s, 5.5 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-18 * s, (62 + i * 0) * s, 0.1, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(16,35,59,.5)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.arc((-36 + i * 9) * s, -30 * s, 1.5 * s, 0, 7); ctx.fill();
  }
  // --- canopy: glossy bubble with pilot silhouette and glint
  const canopy = ctx.createLinearGradient(-30 * s, -92 * s, 30 * s, -40 * s);
  canopy.addColorStop(0, '#bdf0ff'); canopy.addColorStop(0.5, '#3fa8d8'); canopy.addColorStop(1, '#1668a0');
  ctx.beginPath();
  ctx.ellipse(0, -62 * s, 27 * s, 34 * s, 0, 0, 7);
  ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = '#0d3d5c'; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = 'rgba(20,40,60,.75)';
  ctx.beginPath(); ctx.arc(0, -56 * s, 10 * s, 0, 7); ctx.fill();          // helmet
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.arc(0, -60 * s, 10 * s, Math.PI, 0); ctx.fill();    // helmet cap
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(-16 * s, -84 * s); ctx.quadraticCurveTo(-6 * s, -72 * s, -12 * s, -52 * s); ctx.stroke();

  // --- engine cowling + spinning prop blur + hub
  ctx.beginPath(); ctx.ellipse(0, -100 * s, 24 * s, 15 * s, 0, 0, 7);
  ctx.fillStyle = '#12456e'; ctx.fill();
  const blur = 0.35 + (plane.throttle || 0) * 0.5;
  ctx.save();
  ctx.translate(0, -106 * s);
  ctx.beginPath(); ctx.ellipse(0, 0, 74 * s, 17 * s, 0, 0, 7);
  ctx.fillStyle = `rgba(230,244,255,${blur * 0.5})`; ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${blur})`; ctx.lineWidth = 3 * s; ctx.stroke();
  const a = plane.propSpin || 0;
  ctx.strokeStyle = 'rgba(30,45,65,.8)'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * 70 * s, Math.sin(ang) * 15 * s); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 8 * s, 0, 7); ctx.fillStyle = COLORS.gold; ctx.fill();
  ctx.restore();

  // --- pontoons on struts (she is a seaplane; water landings are a feature)
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#33506e'; ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(side * 26 * s, 30 * s); ctx.lineTo(side * 52 * s, 74 * s);
    ctx.moveTo(side * 20 * s, 56 * s); ctx.lineTo(side * 52 * s, 74 * s);
    ctx.stroke();
    const pont = ctx.createLinearGradient(0, 70 * s, 0, 96 * s);
    pont.addColorStop(0, '#ffffff'); pont.addColorStop(1, '#b9d2e0');
    ctx.beginPath();
    ctx.moveTo(side * 30 * s, 84 * s);
    ctx.quadraticCurveTo(side * 52 * s, 68 * s, side * 78 * s, 80 * s);
    ctx.quadraticCurveTo(side * 84 * s, 92 * s, side * 66 * s, 96 * s);
    ctx.lineTo(side * 36 * s, 96 * s);
    ctx.quadraticCurveTo(side * 26 * s, 92 * s, side * 30 * s, 84 * s);
    ctx.fillStyle = pont; ctx.fill();
    ctx.strokeStyle = 'rgba(16,35,59,.35)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
    ctx.fillStyle = COLORS.orange;
    ctx.fillRect(side > 0 ? 58 * s : -78 * s, 80 * s, 20 * s, 6 * s);
  }
  // nav lights: red left, green right, strobe flash
  ctx.fillStyle = '#ff4757';
  ctx.beginPath(); ctx.arc(-wingSpan / 2 + 4 * s, wingY + 8 * s, 5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ed573';
  ctx.beginPath(); ctx.arc(wingSpan / 2 - 4 * s, wingY + 8 * s, 5 * s, 0, 7); ctx.fill();
  if (Math.sin(time * 6) > 0.86) {
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.beginPath(); ctx.arc(0, 80 * s, 6 * s, 0, 7); ctx.fill();
  }
  if (opts.smoke) drawSmoke(ctx, s, time);
  ctx.restore();
}

function wing(ctx, x, y, w, h, bank) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ffb03a'); g.addColorStop(0.55, COLORS.orange); g.addColorStop(1, '#d95d08');
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.55);
  ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.5 - Math.abs(bank) * 6, x + w, y + h * 0.55);
  ctx.lineTo(x + w - 14, y + h);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.62, x + 14, y + h);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(120,50,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COLORS.teal;
  ctx.fillRect(x, y + h * 0.42, 42, h * 0.5);
  ctx.fillRect(x + w - 42, y + h * 0.42, 42, h * 0.5);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SKY', x + w * 0.27, y + h * 0.78);
  ctx.fillText('COURIER', x + w * 0.73, y + h * 0.78);
  ctx.strokeStyle = 'rgba(120,50,0,.4)'; ctx.lineWidth = 1.6;
  for (const fx of [0.18, 0.34, 0.66, 0.82]) {
    ctx.beginPath();
    ctx.moveTo(x + w * fx, y + h * 0.12); ctx.lineTo(x + w * fx, y + h * 0.9); ctx.stroke();
  }
}

function drawSmoke(ctx, s, time) {
  for (let i = 0; i < 7; i++) {
    const t = (time * 1.6 + i / 7) % 1;
    ctx.beginPath();
    ctx.arc(Math.sin(i * 7 + time * 3) * 9 * s, (-86 - t * 60) * s, (5 + t * 15) * s, 0, 7);
    ctx.fillStyle = `rgba(70,76,86,${0.5 * (1 - t)})`;
    ctx.fill();
  }
}

export function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
