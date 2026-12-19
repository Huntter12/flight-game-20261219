// config.js — every tuning constant for Sky Courier in one place.
export const GAME_TITLE = 'SKY COURIER';
export const GAME_SUBTITLE = 'Archipelago Rescue';
export const SIGNATURE = 'SLIPSTREAM RINGS';
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const WORLD = {
  seaLevel: 0,
  ceiling: 420,          // metres; HUD shows feet
  runway: { x: 0, y: 0, halfWidth: 20, halfLength: 240, heading: 0 },
  bounds: 3400,          // soft world edge, metres from origin
};
export const PLANE = {
  stallSpeed: 52,        // knots
  cruiseSpeed: 118,
  maxSpeed: 178,
  takeoffSpeed: 68,
  maxBank: 1.05,         // radians
  maxClimb: 26,          // metres per second
  gravitySink: 7.5,
};
export const COLORS = {
  skyTop: '#1d7fd1', skyMid: '#4db8ef', skyLow: '#bfeeff',
  sea: '#0e7fb8', seaDeep: '#0a5f96', foam: '#eaffff',
  sand: '#f6d98a', grass: '#58c24e', forest: '#2e8f47',
  rock: '#8a7a68', snow: '#ffffff',
  ink: '#10233b', panel: '#14283f', panelEdge: '#2c4a68',
  gold: '#ffc93c', orange: '#ff7a1a', teal: '#12b5a5',
  red: '#ef3f4c', cream: '#fff7e0',
};
export const KEYS_HELP = [
  ['← → / A D', 'Bank and turn'],
  ['↑ ↓ / W S', 'Climb / descend'],
  ['Shift / Ctrl', 'Throttle up / down'],
  ['Space', 'Drop cargo / action'],
  ['Mouse', 'Steer toward pointer, wheel = throttle'],
  ['P · H · R · M', 'Pause · Help · Restart · Mute'],
  ['1–6 · Enter', 'Pick mission · Launch'],
];
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  let d = Math.round((rad * 180) / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}
export function compassPoint(deg) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
}
// Deterministic seeded RNG (mulberry32) so terrain, towns and shots never drift.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
