// screens.js — title/mission map, hangar, victory, defeat, pause and help overlays.
import { VIEW_W, VIEW_H, COLORS, GAME_TITLE, GAME_SUBTITLE, SIGNATURE, KEYS_HELP, clamp } from './config.js';
import { MISSIONS, starLine } from './missions.js';
import { UPGRADES } from './upgrades.js';
import { ISLANDS } from './terrain.js';
import { drawAircraft, rounded } from './aircraft.js';

export const LAYOUT = {
  missionRow: (i) => ({ x: 36, y: 148 + i * 47, w: 560, h: 42 }),
  launchBtn: { x: 36, y: 434, w: 270, h: 38 },
  hangarBtn: { x: 322, y: 434, w: 274, h: 38 },
  upgradeRow: (i) => ({ x: 330, y: 128 + i * 66, w: 620, h: 58 }),
  backBtn: { x: 490, y: 414, w: 300, h: 42 },
};

export function drawTitle(ctx, state) {
  const t = state.time;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#1d7fd1'); g.addColorStop(0.6, '#4db8ef'); g.addColorStop(1, '#0e7fb8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTitleSea(ctx, t);
  // Title block with the signature mechanic named loud.
  ctx.textAlign = 'left';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(10,24,42,.85)'; ctx.lineWidth = 10;
  ctx.strokeText(GAME_TITLE, 34, 64);
  ctx.fillStyle = '#ffffff'; ctx.fillText(GAME_TITLE, 34, 64);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.strokeText(GAME_SUBTITLE.toUpperCase(), 36, 100);
  ctx.fillText(GAME_SUBTITLE.toUpperCase(), 36, 100);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText(`Fly ${SIGNATURE}, deliver cargo, rescue crews, beat the rival — then land it.`, 36, 126);
  // Hero plane parked in the sky at right.
  const demo = { bank: Math.sin(t * 0.7) * 0.22, pitch: 0.12, throttle: 0.72, propSpin: t * 34, hull: 100 };
  drawAircraft(ctx, 1010, 128, 0.92, demo, t, {});
  // Mission list.
  MISSIONS.forEach((m, i) => {
    const r = LAYOUT.missionRow(i);
    const locked = m.id > state.progress.unlocked;
    const selected = state.selected === m.id;
    ctx.fillStyle = selected ? 'rgba(255,201,60,.94)' : 'rgba(10,24,42,.72)';
    rounded(ctx, r.x, r.y, r.w, r.h, 11); ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(120,200,255,.4)';
    ctx.lineWidth = selected ? 3 : 1.6;
    rounded(ctx, r.x, r.y, r.w, r.h, 11); ctx.stroke();
    ctx.fillStyle = selected ? COLORS.ink : '#ffffff';
    ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${m.id}. ${locked ? '🔒 ' : ''}${m.name}`, r.x + 16, r.y + 28);
    ctx.textAlign = 'right';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#8a5a00' : COLORS.gold;
    const stars = state.progress.stars[m.id] || 0;
    ctx.fillText(locked ? 'LOCKED' : `${starLine(stars)}  ● ${m.reward}`, r.x + r.w - 14, r.y + 28);
  });
  const sel = MISSIONS[state.selected - 1];
  // Brief + chart + hangar summary on the right.
  ctx.fillStyle = 'rgba(10,24,42,.78)';
  rounded(ctx, 624, 208, 620, 86, 13); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.2;
  rounded(ctx, 624, 208, 620, 86, 13); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(`MISSION ${sel.id} BRIEF · WIND ${sel.wind.x >= 0 ? '→' : '←'} ${Math.abs(sel.wind.x)} KT · ${sel.time.toUpperCase()}`, 642, 234);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17.5px system-ui, sans-serif';
  wrapText(ctx, sel.brief, 642, 260, 584, 22);
  drawChart(ctx, state, 624, 306, 300, 122);
  drawHangarSummary(ctx, state, 940, 306, 304, 122);
  button(ctx, LAYOUT.launchBtn, `▶  LAUNCH MISSION ${sel.id}`, COLORS.orange, '#ffffff');
  button(ctx, LAYOUT.hangarBtn, `🔧  HANGAR · ● ${state.progress.coins}`, '#12456e', '#ffffff');
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = '700 14.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('1–6 pick · Enter launch · U hangar · H help · T assist', 624, 462);
  if (state.progress.champion) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('🏆 ARCHIPELAGO CHAMPION', VIEW_W - 34, 44);
  }
}

function drawTitleSea(ctx, t) {
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = 0; i < 26; i++) {
    const y = 330 + (i % 6) * 26;
    const x = ((i * 173 + t * 26) % (VIEW_W + 160)) - 80;
    ctx.beginPath(); ctx.ellipse(x, y, 52, 5, 0, 0, 7); ctx.fill();
  }
  for (const [x, y, s] of [[180, 84, 1], [560, 52, 0.7], [760, 96, 0.85]]) {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (const [ox, oy, rr] of [[-42, 6, 30], [0, -8, 40], [44, 6, 32]]) {
      ctx.beginPath(); ctx.ellipse(x + ox * s, y + oy * s, rr * s, rr * 0.5 * s, 0, 0, 7); ctx.fill();
    }
  }
}

function drawChart(ctx, state, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,52,84,.88)';
  rounded(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(80,220,255,.6)'; ctx.lineWidth = 2;
  rounded(ctx, x, y, w, h, 12); ctx.stroke();
  const px = (wx) => x + w / 2 + wx * 0.062;
  const py = (wy) => y + h - 12 - (wy + 1000) * 0.028;
  for (const isl of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(px(isl.x), py(isl.y), Math.max(6, isl.r * 0.04), Math.max(3.5, isl.r * 0.02), 0, 0, 7);
    ctx.fillStyle = isl.h > 150 ? '#8a9a6a' : '#3da856'; ctx.fill();
    ctx.strokeStyle = '#f6d98a'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(0), py(0), 4.4, 0, 7); ctx.fill();
  const m = MISSIONS[state.selected - 1];
  const pts = m.points || (m.target ? [[m.target.x, m.target.y]] : []);
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(px(0), py(0));
  for (const [wx, wy] of pts) ctx.lineTo(px(wx), py(wy));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = COLORS.gold;
  for (const [wx, wy] of pts) { ctx.beginPath(); ctx.arc(px(wx), py(wy), 4.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('ARCHIPELAGO CHART', x + 12, y + 20);
}

function drawHangarSummary(ctx, state, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,24,42,.78)';
  rounded(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.45)'; ctx.lineWidth = 2;
  rounded(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`HANGAR · ● ${state.progress.coins} COINS`, x + 14, y + 24);
  UPGRADES.forEach((u, i) => {
    const lvl = state.progress.upgrades[u.id];
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15.5px system-ui, sans-serif';
    ctx.fillText(`${u.icon} ${u.name}`, x + 14, y + 50 + i * 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.teal;
    ctx.fillText('●'.repeat(lvl) + '○'.repeat(3 - lvl), x + w - 14, y + 50 + i * 19);
    ctx.textAlign = 'left';
  });
}

export function drawHangar(ctx, state) {
  dim(ctx, 0.55);
  panel(ctx, 300, 54, 680, 410, '🔧  THE HANGAR', `● ${state.progress.coins} coins — upgrades are permanent`);
  UPGRADES.forEach((u, i) => {
    const r = LAYOUT.upgradeRow(i);
    const lvl = state.progress.upgrades[u.id];
    const maxed = lvl >= 3;
    const cost = maxed ? null : u.costs[lvl];
    const afford = !maxed && state.progress.coins >= cost;
    ctx.fillStyle = afford ? 'rgba(18,181,165,.24)' : 'rgba(255,255,255,.07)';
    rounded(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = afford ? COLORS.teal : 'rgba(150,180,210,.35)';
    ctx.lineWidth = 2; rounded(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(`${u.icon} ${u.name}`, r.x + 18, r.y + 27);
    ctx.fillStyle = '#9fd8f2';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(u.desc, r.x + 18, r.y + 49);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.teal;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText('●'.repeat(lvl) + '○'.repeat(3 - lvl), r.x + r.w - 150, r.y + 36);
    ctx.fillStyle = maxed ? COLORS.gold : afford ? COLORS.gold : '#ff8a94';
    ctx.fillText(maxed ? 'MAX' : `● ${cost}`, r.x + r.w - 18, r.y + 36);
  });
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Click a row (or press 1–4) to buy · Esc / U to return', VIEW_W / 2, 404);
  button(ctx, LAYOUT.backBtn, '←  BACK TO MISSIONS', COLORS.orange, '#ffffff');
}

export function drawResult(ctx, state) {
  const r = state.result;
  const win = r.win;
  dim(ctx, win ? 0.34 : 0.52);
  const x = 320, y = 34, w = 640, h = 332;
  ctx.fillStyle = win ? 'rgba(12,52,40,.9)' : 'rgba(52,16,24,.9)';
  rounded(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = win ? COLORS.gold : COLORS.red; ctx.lineWidth = 4;
  rounded(ctx, x, y, w, h, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillStyle = win ? COLORS.gold : '#ff8a94';
  ctx.fillText(r.title, VIEW_W / 2, y + 68);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  wrapText(ctx, r.cause, VIEW_W / 2, y + 104, w - 90, 26, true);
  if (win) {
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(starLine(r.stars), VIEW_W / 2, y + 172);
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Landing: ${r.grade} · Score ★ ${r.score} · Earned ● ${r.coins}`, VIEW_W / 2, y + 214);
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = '#cfe9ff';
    ctx.fillText(r.note, VIEW_W / 2, y + 242);
    if (r.champion) {
      ctx.font = '900 23px system-ui, sans-serif';
      ctx.fillStyle = COLORS.gold;
      ctx.fillText('🏆 ARCHIPELAGO CHAMPION — THE SKY IS YOURS', VIEW_W / 2, y + 278);
    }
  } else {
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Score ★ ${r.score} · Second attempts welcome.`, VIEW_W / 2, y + 188);
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd9de';
    wrapText(ctx, r.tip, VIEW_W / 2, y + 224, w - 110, 24, true);
  }
  // Hero aircraft flanks the panel: triumphant upright, or smoking and banked.
  const hero = { bank: win ? 0.1 : -0.72, pitch: win ? 0.14 : -0.3, throttle: win ? 0.55 : 0.08, propSpin: state.time * 30, hull: win ? 100 : 10 };
  drawAircraft(ctx, win ? 168 : VIEW_W - 168, 316, 0.78, hero, state.time, { smoke: !win });
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(win
    ? (r.next ? `Enter — Mission ${r.next}    ·    U — Hangar    ·    Esc — Missions` : 'Enter / Esc — Missions    ·    U — Hangar')
    : 'R / Enter — Fly it again    ·    Esc — Missions', VIEW_W / 2, y + h - 30);
}

export function drawHelp(ctx, state) {
  dim(ctx, 0.6);
  panel(ctx, 340, 52, 600, 386, '✈  HOW TO FLY', 'Throttle discipline wins sorties');
  KEYS_HELP.forEach(([key, what], i) => {
    const y = 150 + i * 36;
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    rounded(ctx, 386, y - 24, 220, 31, 8); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(key, 496, y - 2);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(what, 628, y - 2);
  });
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '700 15.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${SIGNATURE} charge speed + fuel. Land slow, aligned, gentle. H / Esc closes.`, VIEW_W / 2, 414);
}

export function drawPause(ctx) {
  dim(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(10,24,42,.9)'; ctx.lineWidth = 10;
  ctx.strokeText('PAUSED', VIEW_W / 2, 216);
  ctx.fillText('PAUSED', VIEW_W / 2, 216);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('P / Esc resume · R restart · H help · M mute · Q quit to missions', VIEW_W / 2, 258);
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(6,16,30,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
function panel(ctx, x, y, w, h, title, sub) {
  ctx.fillStyle = 'rgba(10,28,48,.96)';
  rounded(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3.4;
  rounded(ctx, x, y, w, h, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, y + 52);
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, y + 80);
}
export function button(ctx, r, label, bg, fg) {
  ctx.fillStyle = bg;
  rounded(ctx, r.x, r.y, r.w, r.h, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
  rounded(ctx, r.x, r.y, r.w, r.h, 11); ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 7);
}
export function wrapText(ctx, text, x, y, maxW, lineH, center = false) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, center ? x : x, cy);
      line = word; cy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}
export { clamp };
