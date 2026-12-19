// terrain.js — the archipelago: island heightfield, runway, towns, lighthouse, props.
import { WORLD, makeRng, clamp } from './config.js';

// Each island is a smooth gaussian hill; the max of them is the ground.
export const ISLANDS = [
  { x: 0, y: 0, r: 620, h: 34, name: 'Home Atoll' },
  { x: -950, y: 780, r: 560, h: 120, name: 'Palm Cay' },
  { x: 1050, y: 650, r: 640, h: 165, name: 'Kite Peak' },
  { x: -420, y: 1650, r: 720, h: 210, name: 'Canyon Isle' },
  { x: 880, y: 1750, r: 580, h: 96, name: 'Lantern Town' },
  { x: -1450, y: -420, r: 600, h: 88, name: 'Turtle Bay' },
  { x: 1500, y: -650, r: 700, h: 150, name: 'Gull Rock' },
  { x: 120, y: 2650, r: 820, h: 240, name: 'Storm Crown' },
  { x: -1750, y: 1250, r: 520, h: 110, name: 'Fig Island' },
  { x: 1950, y: 1150, r: 560, h: 130, name: 'Ember Isle' },
];

export function terrainHeight(x, y) {
  let h = -14;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dy = y - isl.y;
    const d2 = (dx * dx + dy * dy) / (isl.r * isl.r);
    if (d2 < 4) h = Math.max(h, isl.h * Math.exp(-d2 * 1.65) - 6);
  }
  // Flatten the home field so the runway sits on a honest plateau.
  const rw = WORLD.runway;
  const ax = Math.abs(x - rw.x), ay = Math.abs(y - rw.y);
  if (ax < 150 && ay < 380) {
    const t = clamp(Math.min((150 - ax) / 90, (380 - ay) / 120), 0, 1);
    h = h * (1 - t) + 6 * t;
  }
  return h;
}

export function isOnRunway(x, y) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) <= rw.halfWidth && Math.abs(y - rw.y) <= rw.halfLength;
}

export function groundColor(h, slope, sparkle) {
  if (h < -3) return sparkle > 0.93 ? '#1289c4' : '#0a659e';
  if (h < 0.5) return sparkle > 0.6 ? '#35b6d9' : '#1593c4';
  if (h < 3) return '#f6d98a';
  if (h < 16) return sparkle > 0.5 ? '#63cc52' : '#55bd49';
  if (h < 55) return sparkle > 0.45 ? '#3da856' : '#2e8f47';
  if (h < 110) return slope > 0.55 ? '#8a7a68' : '#3f9e57';
  if (h < 175) return slope > 0.35 ? '#97836d' : '#6f9a5e';
  return '#f4fbff';
}

// Static props, seeded once: houses, palms, pines, lighthouse, harbour boats.
export const PROPS = buildProps();
function buildProps() {
  const rng = makeRng(20261219);
  const props = [];
  const townAt = (cx, cy, n, spread) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (rng() - 0.5) * spread, y = cy + (rng() - 0.5) * spread;
      const h = terrainHeight(x, y);
      if (h > 2 && h < 60) props.push({ kind: 'house', x, y, z: h, s: 9 + rng() * 9, hue: rng() });
    }
  };
  townAt(120, -90, 26, 300);          // home town beside the runway
  townAt(880, 1700, 34, 420);         // Lantern Town
  townAt(-950, 740, 18, 340);
  townAt(1500, -700, 16, 360);
  for (const isl of ISLANDS) {
    for (let i = 0; i < 90; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * isl.r * 0.92;
      const x = isl.x + Math.cos(a) * d, y = isl.y + Math.sin(a) * d;
      const h = terrainHeight(x, y);
      if (h > 3 && h < 95 && !isOnRunway(x, y)) {
        props.push({ kind: h < 22 ? 'palm' : 'pine', x, y, z: h, s: 8 + rng() * 10, hue: rng() });
      }
    }
  }
  props.push({ kind: 'lighthouse', x: 330, y: 300, z: terrainHeight(330, 300), s: 46, hue: 0 });
  props.push({ kind: 'lighthouse', x: -1250, y: -180, z: terrainHeight(-1250, -180), s: 40, hue: 0.5 });
  props.push({ kind: 'tower', x: 1050, y: 650, z: terrainHeight(1050, 650), s: 52, hue: 0 });
  props.push({ kind: 'tower', x: -420, y: 1650, z: terrainHeight(-420, 1650), s: 48, hue: 0 });
  for (let i = 0; i < 14; i++) {
    const x = (rng() - 0.5) * 3600, y = rng() * 3200 - 900;
    if (terrainHeight(x, y) < -4) props.push({ kind: 'boat', x, y, z: 0, s: 16 + rng() * 12, hue: rng() });
  }
  return props;
}

// Clouds drift on the wind; positions are seeded, motion is time-based.
export const CLOUDS = (() => {
  const rng = makeRng(777);
  const list = [];
  for (let i = 0; i < 46; i++) {
    list.push({
      x: (rng() - 0.5) * 5200, y: rng() * 5200 - 1600,
      z: 190 + rng() * 170, s: 90 + rng() * 190, dark: rng() > 0.82,
    });
  }
  return list;
})();
