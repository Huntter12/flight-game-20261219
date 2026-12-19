// main.js — Sky Courier game state, mission logic, entities, screens and the loop.
import { VIEW_W, VIEW_H, clamp, wrapAngle } from './config.js';
import { MISSIONS, missionById, gradeLanding } from './missions.js';
import { loadProgress, saveProgress, aircraftStats, buyUpgrade, UPGRADES } from './upgrades.js';
import { newPlane, stepPlane, damage, navTo } from './physics.js';
import { terrainHeight, isOnRunway } from './terrain.js';
import { drawScene } from './render.js';
import { drawHud, objectiveTarget } from './instruments.js';
import { drawTitle, drawHangar, drawResult, drawHelp, drawPause, LAYOUT } from './screens.js';
import { Input } from './input.js';
import { SkyAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new SkyAudio();

const state = {
  screen: 'title',           // title | hangar | flying | paused | help | result
  helpFrom: 'title',
  time: 0,
  progress: loadProgress(),
  selected: 1,
  mission: MISSIONS[0],
  stats: null,
  plane: null,
  objective: null,
  entities: { drones: [], balloons: [], birds: [], cargo: [], rival: null },
  particles: [],
  score: 0,
  missionTime: 0,
  banner: '', bannerSub: '', bannerT: 0,
  message: '', messageT: 0,
  gearHint: '',
  result: null,
  assist: true,
  alarmT: 0,
  landedOnce: false,
  shotMode: false,
};
state.assist = state.progress.assist !== false;
state.selected = clamp(state.progress.unlocked, 1, 6);
resetSortie(state.selected);

function resetSortie(missionId) {
  state.mission = missionById(missionId);
  state.stats = aircraftStats(state.progress);
  state.plane = newPlane(state.stats);
  state.objective = {
    index: 0, done: false, delivered: 0, cratesLeft: state.mission.crates || 0,
    rescued: false, winch: 0, dropCooldown: 0,
  };
  state.score = 0;
  state.missionTime = 0;
  state.particles = [];
  state.landedOnce = false;
  state.gearHint = '';
  spawnEntities();
}

function spawnEntities() {
  const m = state.mission;
  const balloons = [];
  const balloonSpots = [[-420, 620, 150], [620, 880, 175], [-1150, 150, 135], [1180, 1250, 190], [240, 1500, 165], [-700, 2100, 200]];
  balloonSpots.forEach(([x, y, z], i) => balloons.push({ x, y, z, phase: i * 1.7, color: i }));
  const birds = [];
  for (let i = 0; i < 9; i++) {
    birds.push({
      x: Math.sin(i * 2.4) * 700, y: 500 + i * 190, z: 120 + (i % 4) * 26,
      heading: i * 0.8, phase: i * 1.3, speed: 13 + (i % 3) * 3,
    });
  }
  const drones = [];
  if (m.drones) {
    for (let i = 0; i < m.drones; i++) {
      const [x, y, z] = m.points[i % m.points.length];
      drones.push({ x: x + 160, y: y - 120, z: z + 12, phase: i * 2.1, hitCooldown: 0 });
    }
  }
  state.entities = {
    drones, balloons, birds, cargo: [],
    rival: m.rival ? { x: 60, y: -60, z: 90, gate: 0, bank: 0, speed: 46 } : null,
  };
}

function banner(text, sub = '') {
  state.banner = text; state.bannerSub = sub; state.bannerT = 2.6;
}
function message(text) {
  state.message = text; state.messageT = 3.4;
}

function startMission(id) {
  state.selected = id;
  resetSortie(id);
  state.screen = 'flying';
  audio.ensure();
  banner(`MISSION ${id}: ${state.mission.name.toUpperCase()}`,
    'Shift for throttle — rotate at 68 kt with ↑');
  message(state.mission.brief);
}

function finishMission(win, cause, tip = '') {
  const m = state.mission;
  if (win) {
    const p = state.plane;
    const align = Math.abs((((p.heading * 180) / Math.PI + 90) % 180 + 180) % 180 - 90);
    const landing = gradeLanding(p.speed, state.touchSink || 2, align, isOnRunway(p.x, p.y));
    const timeBonus = Math.max(0, Math.round((m.par - state.missionTime) * 2));
    const hullBonus = Math.round((p.hull / state.stats.hullMax) * 60);
    state.score += 200 + landing.stars * 80 + timeBonus + hullBonus;
    const coins = m.reward + landing.stars * 25 + Math.round(timeBonus / 2);
    state.progress.coins += coins;
    const prevStars = state.progress.stars[m.id] || 0;
    state.progress.stars[m.id] = Math.max(prevStars, landing.stars);
    if (m.id >= state.progress.unlocked && m.id < 6) state.progress.unlocked = m.id + 1;
    const champion = m.id === 6;
    if (champion) state.progress.champion = true;
    saveProgress(state.progress);
    state.result = {
      win: true,
      title: champion ? '🏆 CHAMPION!' : '★ MISSION COMPLETE',
      cause, stars: landing.stars, grade: landing.grade, note: landing.note,
      score: state.score, coins, champion,
      next: m.id < 6 ? m.id + 1 : null,
    };
    audio.fanfare(); audio.coin();
    burst(state.plane.x, state.plane.y, state.plane.alt + 14, 42, '#ffc93c');
  } else {
    state.result = {
      win: false, title: '✈ SORTIE LOST', cause, tip,
      score: state.score, coins: 0, stars: 0,
    };
    audio.sad(); audio.thud();
    burst(state.plane.x, state.plane.y, state.plane.alt + 8, 36, '#ff7a1a');
  }
  state.screen = 'result';
}

function burst(x, y, z, n, color) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * (8 + (i % 5) * 4), vy: Math.sin(a) * (8 + (i % 5) * 4),
      vz: 6 + (i % 7) * 2.4, life: 1.4, size: 2.6, color,
    });
  }
}

function dropCargo() {
  const o = state.objective, p = state.plane;
  if (state.mission.kind !== 'cargo' || o.done || p.onGround) return;
  if (o.cratesLeft <= 0 || o.dropCooldown > 0) {
    message(o.cratesLeft <= 0 ? 'No crates left — land and reload at home.' : 'Cargo bay cycling…');
    return;
  }
  o.cratesLeft -= 1;
  o.dropCooldown = 1.1;
  const ms = p.speed * 0.514;
  state.entities.cargo.push({
    x: p.x, y: p.y, z: p.alt - 4,
    vx: Math.sin(p.heading) * ms, vy: Math.cos(p.heading) * ms, vz: p.climbRate,
    spin: 0,
  });
  message(`Crate away! ${o.cratesLeft} left in the bay.`);
  audio.blip(520, 0.2, 'triangle', 0.1, 300);
}

function updateObjective(dt) {
  const m = state.mission, o = state.objective, p = state.plane;
  o.dropCooldown = Math.max(0, o.dropCooldown - dt);
  if (o.done || p.onGround) return;
  if (m.points && o.index < m.points.length) {
    const [x, y, z] = m.points[o.index];
    const d = Math.hypot(p.x - x, p.y - y, (p.alt - z) * 1.15);
    if (d < 46) {
      o.index += 1;
      state.score += 100;
      p.slipstream = 1;
      p.speed = Math.min(state.stats.maxSpeed + 24, p.speed + 13);
      p.fuel = Math.min(state.stats.fuelMax, p.fuel + state.stats.fuelMax * 0.07);
      audio.ring();
      burst(x, y, z, 26, '#ffc93c');
      if (o.index >= m.points.length) {
        o.done = true;
        banner('OBJECTIVE COMPLETE', 'Bring her home — land on the gold beacon runway');
        audio.fanfare();
      } else {
        banner(m.kind === 'finale' ? 'GATE CLEAR!' : 'SLIPSTREAM!',
          `+speed +fuel · ${m.points.length - o.index} to go`);
      }
    }
  }
  if (m.kind === 'rescue' && !o.rescued) {
    const t = m.target;
    const d = Math.hypot(p.x - t.x, p.y - t.y);
    const lowSlow = d < t.r && p.alt < 58 && p.speed < 96;
    if (lowSlow) {
      o.winch = Math.min(1, o.winch + dt / 3.2);
      if (Math.floor(o.winch * 10) !== Math.floor((o.winch - dt / 3.2) * 10)) audio.blip(700 + o.winch * 500, 0.12, 'sine', 0.08);
      if (o.winch >= 1) {
        o.rescued = true; o.done = true;
        state.score += 260;
        banner('CREW ABOARD!', 'Now fly them home and land like a hero');
        audio.fanfare();
      }
    } else {
      o.winch = Math.max(0, o.winch - dt * 0.14);
      if (d < t.r * 1.6) message(p.alt >= 58 ? 'Too high to winch — descend below 190 ft.' : 'Too fast to winch — slow below 96 kt.');
    }
  }
  // Falling crates score on the bullseye.
  for (const c of state.entities.cargo) {
    if (c.landed) continue;
    c.vz += (-16 - c.vz) * Math.min(1, dt * 1.1); // parachute terminal sink
    c.vx *= (1 - dt * 0.22); c.vy *= (1 - dt * 0.22); // parachute drag
    c.x += (c.vx + m.wind.x * 0.7) * dt;
    c.y += (c.vy + m.wind.y * 0.7) * dt;
    c.z += c.vz * dt;
    c.spin += dt * 1.4;
    const ground = Math.max(terrainHeight(c.x, c.y), 0);
    if (c.z <= ground + 2) {
      c.z = ground + 2; c.landed = true;
      const t = m.target;
      const d = Math.hypot(c.x - t.x, c.y - t.y);
      if (d <= t.r) {
        o.delivered += 1;
        const bull = d <= t.r * 0.36;
        state.score += bull ? 220 : 150;
        burst(c.x, c.y, c.z + 8, 30, bull ? '#ffc93c' : '#12b5a5');
        audio.coin();
        if (o.delivered >= m.crates) {
          o.done = true;
          banner('CARGO DELIVERED!', 'Lantern Town lights up — now land at home');
          audio.fanfare();
        } else banner(bull ? 'BULLSEYE!' : 'DELIVERED!', `${m.crates - o.delivered} crate to go`);
      } else {
        message(`Crate splashed ${Math.round(d - t.r)}m wide — lead the target less.`);
        audio.thud();
        if (o.cratesLeft <= 0 && o.delivered < m.crates) {
          message('Out of crates — land at home to reload.');
        }
      }
    }
  }
}

function updateEntities(dt) {
  const p = state.plane, m = state.mission;
  for (const b of state.entities.birds) {
    b.heading += Math.sin(state.time * 0.6 + b.phase) * dt * 0.5;
    b.x += Math.sin(b.heading) * b.speed * dt;
    b.y += Math.cos(b.heading) * b.speed * dt;
    if (Math.hypot(b.x - p.x, b.y - p.y) < 26 && Math.abs(b.z - p.alt) < 16 && !p.onGround) {
      if (damage(p, 7, state.stats)) return finishMission(false, 'A bird strike took the last of the hull.', 'Birds flock near the coasts — climb or offset your line.');
      message('Bird strike! Hull dented.');
      audio.thud();
      b.x += 300; b.y += 300;
    }
  }
  for (const b of state.entities.balloons) {
    b.x += m.wind.x * dt * 0.8;
    if (Math.hypot(b.x - p.x, b.y - p.y) < 34 && Math.abs(b.z - p.alt) < 42 && !p.onGround) {
      if (damage(p, 16, state.stats)) return finishMission(false, 'You tangled with a festival balloon.', 'Balloons drift with the wind — give them a wide, early berth.');
      message('Balloon collision! Hull damaged.');
      audio.thud(); p.shake = 1;
      b.z += 90;
    }
  }
  for (const d of state.entities.drones) {
    d.hitCooldown = Math.max(0, d.hitCooldown - dt);
    const nav = navTo(d, p.x, p.y);
    const chase = nav.dist < 620 && !p.onGround;
    const speed = chase ? 34 : 12;
    const heading = chase ? nav.bearing : state.time * 0.4 + d.phase;
    d.x += Math.sin(heading) * speed * dt;
    d.y += Math.cos(heading) * speed * dt;
    d.z += clamp((p.alt + Math.sin(state.time * 2 + d.phase) * 9) - d.z, -16 * dt, 16 * dt);
    if (chase && nav.dist < 30 && Math.abs(d.z - p.alt) < 20 && d.hitCooldown <= 0) {
      d.hitCooldown = 1.6;
      if (damage(p, 13, state.stats)) return finishMission(false, 'The patrol drones chewed through the hull.', 'Break hard across their nose — drones turn like trucks.');
      message('Drone impact! Break turn!');
      audio.thud();
      burst(p.x, p.y, p.alt, 16, '#ff7a1a');
    }
  }
  const r = state.entities.rival;
  if (r && !p.onGround) {
    const pts = m.points;
    const target = r.gate < pts.length ? pts[r.gate] : [0, 0, 40];
    const nav = navTo(r, target[0], target[1]);
    const desired = nav.bearing;
    const turn = clamp(wrapAngle(desired - (r.heading || 0)), -0.55 * dt, 0.55 * dt);
    r.heading = wrapAngle((r.heading || 0) + turn);
    r.bank = clamp(turn / Math.max(dt, 0.001) * 0.5, -0.8, 0.8);
    r.x += Math.sin(r.heading) * r.speed * dt;
    r.y += Math.cos(r.heading) * r.speed * dt;
    r.z += clamp(target[2] - r.z, -14 * dt, 14 * dt);
    if (nav.dist < 60 && r.gate < pts.length) r.gate += 1;
    if (r.gate >= pts.length && nav.dist < 90 && !state.objective.done) {
      message('The rival is on final! Finish your gates and land first for the bonus.');
    }
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vz -= 9 * dt; pt.life -= dt * 0.75;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateFlying(dt) {
  const p = state.plane, m = state.mission;
  state.missionTime += dt;
  const stick = input.stick();
  const sinkBefore = -p.climbRate;
  const events = stepPlane(p, stick, state.stats, m.wind, dt, state.assist);
  for (const ev of events) {
    if (ev === 'takeoff') { banner('AIRBORNE', 'Follow the gold arrow'); audio.blip(660, 0.25, 'triangle', 0.1, 990); }
    else if (ev === 'stall') { message('STALL! Push the nose down and add throttle.'); audio.alarm(); }
    else if (ev === 'edge') message('Edge of the chart — turning you home.');
    else if (ev.startsWith('crash:')) {
      return finishMission(false, ev.slice(6), 'Final approach: 80 kt, wings level, sink under control.');
    } else if (ev === 'touchdown' || ev === 'rough' || ev === 'splashdown') {
      state.touchSink = Math.max(0, sinkBefore);
      audio.thud();
      if (p.hull <= 0) return finishMission(false, 'The hull gave up on touchdown.', 'Grease it: slower, flatter, aligned with the centreline.');
      if (state.objective.done && isOnRunway(p.x, p.y) && p.speed < 112) {
        const rivalBonus = m.rival && state.entities.rival && state.objective.index >= m.points.length
          && state.entities.rival.gate < m.points.length ? 150 : 0;
        if (rivalBonus) { state.score += rivalBonus; }
        return finishMission(true,
          rivalBonus ? 'You beat the rival home and landed like a champion.' : `Home safe after ${m.name}.`);
      }
      if (state.objective.done) {
        message('Down, but not on the runway — take off and land on the strip to finish.');
      } else if (isOnRunway(p.x, p.y)) {
        // Pit stop: refuel, repair, reload.
        p.fuel = state.stats.fuelMax;
        p.hull = Math.min(state.stats.hullMax, p.hull + 45);
        if (m.kind === 'cargo') state.objective.cratesLeft = m.crates - state.objective.delivered;
        banner('PIT STOP', 'Refuelled, patched, reloaded — throttle up and go again');
        audio.coin();
      } else {
        message(ev === 'splashdown' ? 'Splashdown! Pontoons float — throttle up to take off again.'
          : 'Rough field landing. Throttle up, rotate, and continue the sortie.');
      }
      state.landedOnce = true;
    }
  }
  // Roll-out finish: a fast touchdown that slows on the strip still counts.
  if (state.objective.done && p.onGround && isOnRunway(p.x, p.y) && p.speed < 112 && state.landedOnce) {
    return finishMission(true, `Home safe after ${m.name}.`);
  }
  if (p.fuel <= 0 && p.onGround && p.speed < 6 && !state.objective.done) {
    return finishMission(false, 'Out of fuel on the ground, far from the pumps.', 'SLIPSTREAM RINGS refund fuel — thread them on the way.');
  }
  updateObjective(dt);
  if (state.screen !== 'flying') return;
  updateEntities(dt);
  // Guidance hints that teach throttle discipline.
  if (p.onGround && p.speed < 40 && state.missionTime > 2) state.gearHint = 'HOLD SHIFT — FULL THROTTLE';
  else if (p.onGround && p.speed >= 40) state.gearHint = 'ROTATE ↑ AT 68 KT';
  else if (!p.onGround && p.alt < 60 && state.objective.done) state.gearHint = 'FINAL: 80 KT · WINGS LEVEL';
  else state.gearHint = '';
  state.alarmT -= dt;
  if ((p.stalled || p.fuel < state.stats.fuelMax * 0.12) && state.alarmT <= 0 && !p.onGround) {
    audio.alarm(); state.alarmT = 0.9;
  }
  audio.update(p.throttle, p.speed, true);
}

function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  drawScene(ctx, state);
  drawHud(ctx, state);
  if (state.screen === 'hangar') drawHangar(ctx, state);
  else if (state.screen === 'result') drawResult(ctx, state);
  else if (state.screen === 'help') drawHelp(ctx, state);
  else if (state.screen === 'paused') drawPause(ctx);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (state.shotMode) { draw(); requestAnimationFrame(frame); return; }
  state.time += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.messageT = Math.max(0, state.messageT - dt);
  if (state.screen === 'flying') updateFlying(dt);
  else audio.update(0, 0, false);
  draw();
  requestAnimationFrame(frame);
}

function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

const input = new Input(canvas, (type, data) => {
  audio.ensure();
  if (type === 'wheel' && state.screen === 'flying') {
    const p = state.plane;
    input.touch.throttle = clamp(p.throttle - data * 0.09, 0, 1);
    setTimeout(() => input.clearTouchThrottle(), 900);
    return;
  }
  if (type === 'click' || type === 'touch') {
    const rect = canvas.getBoundingClientRect();
    const cx = type === 'click' ? data.clientX : rect.left + data.x * rect.width;
    const cy = type === 'click' ? data.clientY : rect.top + data.y * rect.height;
    const x = ((cx - rect.left) / rect.width) * VIEW_W;
    const y = ((cy - rect.top) / rect.height) * VIEW_H;
    handleClick(x, y);
    return;
  }
  if (type !== 'key') return;
  const k = data;
  if (k === 'm') { message(audio.toggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (k === 'h') {
    if (state.screen === 'help') state.screen = state.helpFrom;
    else { state.helpFrom = state.screen === 'flying' ? 'paused' : state.screen; state.screen = 'help'; }
    return;
  }
  if (state.screen === 'title') {
    if (k >= '1' && k <= '6') {
      const id = Number(k);
      if (id <= state.progress.unlocked) { state.selected = id; resetSortie(id); audio.blip(740, 0.1, 'triangle', 0.08); }
      else message('Locked — finish the previous mission first.');
    } else if (k === 'enter' || k === ' ') startMission(state.selected);
    else if (k === 'u') state.screen = 'hangar';
    else if (k === 't') toggleAssist();
  } else if (state.screen === 'hangar') {
    if (k === 'escape' || k === 'u') state.screen = 'title';
    else if (k >= '1' && k <= '4') buy(UPGRADES[Number(k) - 1].id);
  } else if (state.screen === 'flying') {
    if (k === 'p' || k === 'escape') state.screen = 'paused';
    else if (k === ' ') dropCargo();
    else if (k === 'r') startMission(state.mission.id);
    else if (k === 't') toggleAssist();
    else if (k === 'q') { state.screen = 'title'; resetSortie(state.selected); }
  } else if (state.screen === 'paused') {
    if (k === 'p' || k === 'escape') state.screen = 'flying';
    else if (k === 'r') startMission(state.mission.id);
    else if (k === 'q') { state.screen = 'title'; resetSortie(state.selected); }
  } else if (state.screen === 'result') {
    const r = state.result;
    if (k === 'u') { state.screen = 'hangar'; }
    else if (k === 'escape') { state.screen = 'title'; resetSortie(state.selected); }
    else if (k === 'enter' || k === 'r' || k === ' ') {
      if (r.win && r.next && k !== 'r') startMission(r.next);
      else startMission(state.mission.id);
    }
  } else if (state.screen === 'help' && k === 'escape') {
    state.screen = state.helpFrom;
  }
});

function toggleAssist() {
  state.assist = !state.assist;
  state.progress.assist = state.assist;
  saveProgress(state.progress);
  message(state.assist ? 'Flight assist ON' : 'Flight assist OFF — raw stick');
}

function buy(id) {
  const res = buyUpgrade(state.progress, id);
  if (res.ok) {
    saveProgress(state.progress);
    state.stats = aircraftStats(state.progress);
    audio.coin();
    message(`Upgraded to level ${res.level}!`);
  } else {
    audio.alarm();
    message(res.why === 'MAX' ? 'Already maxed.' : 'Not enough coins — fly a mission.');
  }
}

function handleClick(x, y) {
  if (state.screen === 'title') {
    for (let i = 0; i < 6; i++) {
      if (inRect(LAYOUT.missionRow(i), x, y)) {
        if (i + 1 <= state.progress.unlocked) {
          if (state.selected === i + 1) startMission(i + 1);
          else { state.selected = i + 1; resetSortie(i + 1); }
        }
        return;
      }
    }
    if (inRect(LAYOUT.launchBtn, x, y)) startMission(state.selected);
    else if (inRect(LAYOUT.hangarBtn, x, y)) state.screen = 'hangar';
  } else if (state.screen === 'hangar') {
    for (let i = 0; i < 4; i++) {
      if (inRect(LAYOUT.upgradeRow(i), x, y)) { buy(UPGRADES[i].id); return; }
    }
    if (inRect(LAYOUT.backBtn, x, y)) state.screen = 'title';
  } else if (state.screen === 'result') {
    const r = state.result;
    if (r.win && r.next) startMission(r.next);
    else startMission(state.mission.id);
  } else if (state.screen === 'help') {
    state.screen = state.helpFrom;
  }
}

// ---- Screenshot hooks: real renders of scripted states (?shot=cover|map|win|loss)
function applyShot(name) {
  state.shotMode = true;
  if (name === 'map') {
    state.progress = { ...state.progress, coins: 340, unlocked: 6, stars: { 1: 3, 2: 2, 3: 3 }, upgrades: { engine: 2, wings: 1, tank: 2, armor: 1 }, champion: false };
    state.selected = 3;
    resetSortie(3);
    state.screen = 'title';
    state.time = 4;
  } else if (name === 'win') {
    state.progress = { ...state.progress, coins: 45, unlocked: 6, champion: true };
    resetSortie(6);
    state.screen = 'flying';
    Object.assign(state.plane, { x: 4, y: -120, alt: 30, heading: 0.02, speed: 76, throttle: 0.34, bank: 0.05, pitch: 0.02, onGround: false, fuel: 58, hull: 88, slipstream: 0.7 });
    state.objective.done = true; state.objective.index = 5;
    state.score = 1240; state.missionTime = 231; state.touchSink = 1.4;
    state.time = 9;
    finishMission(true, 'You beat the rival home and landed like a champion.');
    state.result.coins = 575;
  } else if (name === 'loss') {
    resetSortie(3);
    state.screen = 'flying';
    state.progress.coins = 240;
    Object.assign(state.plane, { x: -1630, y: -720, alt: 36, heading: 0.59, speed: 61, throttle: 0.18, bank: -0.42, pitch: -0.3, onGround: false, fuel: 9, hull: 14 });
    state.objective.winch = 0.62;
    state.score = 180; state.missionTime = 164; state.time = 12;
    burst(state.plane.x, state.plane.y, state.plane.alt + 6, 30, '#ff7a1a');
    state.result = {
      win: false, title: '✈ SORTIE LOST',
      cause: 'You stalled into the storm swell, metres from the boat you came to save.',
      tip: 'Winch window: below 190 ft AND under 96 kt — but never below stall. Throttle is life.',
      score: 180, coins: 0, stars: 0,
    };
    state.screen = 'result';
  } else { // cover: the hero shot — ring ahead, archipelago below, instruments lit
    resetSortie(1);
    state.screen = 'flying';
    Object.assign(state.plane, {
      x: -758, y: 382, alt: 172, heading: -0.04, speed: 126, throttle: 0.78,
      bank: -0.3, pitch: 0.14, onGround: false, hull: 100, slipstream: 0.85,
    });
    state.plane.fuel = state.stats.fuelMax * 0.82;
    state.progress.coins = 215;
    state.objective.index = 2;
    state.score = 200; state.missionTime = 47; state.time = 6;
  }
  draw();
}

const params = new URLSearchParams(location.search);
if (params.has('shot')) applyShot(params.get('shot'));

// Test/debug surface for the scripted playtest (read-only state + real actions).
window.__skyCourier = {
  state, startMission, dropCargo, finishMission, applyShot, buy,
  version: '1.0.0',
};

requestAnimationFrame(frame);
