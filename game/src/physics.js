// physics.js — flight model: throttle discipline, banked turns, stall, wind, ground truth.
import { PLANE, WORLD, clamp, wrapAngle } from './config.js';
import { terrainHeight, isOnRunway } from './terrain.js';

export function newPlane(stats) {
  return {
    x: 0, y: -190, alt: 8, heading: 0, speed: 0, throttle: 0,
    bank: 0, pitch: 0, climbRate: 0, onGround: true, airborne: false,
    fuel: stats.fuelMax, hull: stats.hullMax, stalled: false,
    slipstream: 0, propSpin: 0, shake: 0,
  };
}

// input: {roll -1..1, pitch -1..1 (up positive), throttleDelta, throttleSet|null}
// Returns event strings: 'takeoff' | 'touchdown' | 'crash:<cause>' | 'rough' | 'stall'
export function stepPlane(p, input, stats, wind, dt, assist) {
  const events = [];
  // Throttle: disciplined spool, not a teleport.
  if (input.throttleSet !== null && input.throttleSet !== undefined) {
    p.throttle += clamp(input.throttleSet - p.throttle, -dt * 0.9, dt * 0.9);
  } else {
    p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  }
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.5);

  // Bank answers the stick; assist softens the return to level.
  const targetBank = input.roll * PLANE.maxBank;
  const bankRate = assist ? 3.4 : 2.6;
  p.bank += clamp(targetBank - p.bank, -bankRate * dt, bankRate * dt);
  p.pitch += clamp(input.pitch - p.pitch, -3.2 * dt, 3.2 * dt);

  const wasStalled = p.stalled;
  p.stalled = !p.onGround && p.speed < stats.stallSpeed;
  if (p.stalled && !wasStalled) events.push('stall');

  // Speed: thrust vs quadratic drag vs gravity along the flight path.
  // Full throttle balances drag near maxSpeed; climbing trades speed honestly.
  if (p.onGround) {
    p.speed += (p.throttle * 30 - p.speed * 0.16 - (p.throttle < 0.08 ? 11 : 0)) * dt;
  } else {
    const accel = p.throttle * 26
      - 0.00085 * p.speed * p.speed * (1 + Math.abs(p.bank) * 0.35)
      - p.pitch * 6
      + p.slipstream * 9;
    p.speed += accel * dt;
  }
  p.speed = clamp(p.speed, 0, stats.maxSpeed + 30);
  p.slipstream = Math.max(0, p.slipstream - dt * 0.45);

  // Turn: banked lift turns the nose; faster = wider, slower = tighter.
  if (!p.onGround) {
    const authority = clamp(p.speed / 95, 0.35, 1.25);
    p.heading = wrapAngle(p.heading + Math.tan(p.bank) * stats.turnRate * authority * dt * 0.62);
  } else if (p.speed > 8) {
    p.heading = wrapAngle(p.heading + input.roll * 0.5 * dt); // taxi steering
  }

  // Climb: pitch trades speed for altitude; stall drops the nose for you.
  const lift = clamp((p.speed - stats.stallSpeed * 0.72) / 46, 0, 1.15);
  let climb = p.pitch * stats.climb * lift - PLANE.gravitySink * (1 - lift);
  // Approach config: at landing speeds a held-down stick descends firmly but
  // survivably; only a fast dive is truly steep. Pulsing gives a greased -3 m/s.
  if (climb < 0 && p.speed < 125) climb *= 0.38;
  if (p.stalled) climb = -13 - p.pitch * 4;
  if (p.onGround) climb = 0;
  p.climbRate += (climb - p.climbRate) * Math.min(1, dt * 3.2);

  const ms = p.speed * 0.514; // knots -> m/s over the ground plane
  p.x += (Math.sin(p.heading) * ms + wind.x) * dt;
  p.y += (Math.cos(p.heading) * ms + wind.y) * dt;
  p.alt += p.climbRate * dt;
  p.propSpin += dt * (6 + p.throttle * 46);
  p.shake = Math.max(0, p.shake - dt * 2.4);

  // Fuel burn follows the throttle; idle sips, full chat gulps.
  if (!p.onGround || p.throttle > 0.05) {
    p.fuel = Math.max(0, p.fuel - dt * (0.22 + p.throttle * p.throttle * 1.05));
  }

  const ground = terrainHeight(p.x, p.y);
  const floor = Math.max(ground, 0) + 3;
  if (p.onGround) {
    p.alt = floor;
    if (p.speed >= PLANE.takeoffSpeed && p.pitch > 0.12) {
      p.onGround = false; p.airborne = true; p.alt = floor + 1.5;
      events.push('takeoff');
    }
  } else if (p.alt <= floor) {
    p.alt = floor;
    const sink = -p.climbRate;
    const onRw = isOnRunway(p.x, p.y);
    const align = Math.abs((((p.heading * 180) / Math.PI + 90) % 180 + 180) % 180 - 90);
    if (ground < -1) {
      // Water: pontoons save a gentle arrival, speed makes it a crash.
      if (p.speed > 105 || sink > 9) events.push('crash:You ditched too fast — the sea won that round.');
      else { p.onGround = true; events.push('splashdown'); damage(p, 8, stats); }
    } else if (sink > 11 || (p.speed > 128 && !onRw) || Math.abs(p.bank) > 0.85) {
      events.push(sink > 11
        ? 'crash:You flew into the ground — watch the sink rate on final.'
        : 'crash:Too fast and too banked at touchdown.');
    } else {
      p.onGround = true;
      events.push(onRw && align < 38 ? 'touchdown' : 'rough');
      if (!onRw) damage(p, 10 + sink * 1.6, stats);
      else if (sink > 5) damage(p, (sink - 5) * 3, stats);
    }
    p.climbRate = 0;
  }
  if (p.alt > WORLD.ceiling) { p.alt = WORLD.ceiling; p.climbRate = Math.min(p.climbRate, 0); }

  // Soft world edge: a friendly headwind of narration, not a wall.
  const dist = Math.hypot(p.x, p.y);
  if (dist > WORLD.bounds) {
    const back = Math.atan2(-p.x, -p.y);
    p.heading = wrapAngle(p.heading + wrapAngle(back - p.heading) * dt * 0.35);
    events.push('edge');
  }
  return events;
}

export function damage(p, amount, stats) {
  p.hull = Math.max(0, p.hull - amount * stats.damageScale);
  p.shake = Math.min(1, p.shake + 0.55);
  return p.hull <= 0;
}

// Distance/bearing helpers the HUD and objectives share.
export function navTo(p, tx, ty) {
  const dx = tx - p.x, dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  const bearing = Math.atan2(dx, dy);
  return { dist, bearing, rel: wrapAngle(bearing - p.heading) };
}
