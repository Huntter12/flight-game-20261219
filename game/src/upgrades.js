// upgrades.js — the hangar: four upgrade lines bought with mission coins.
export const UPGRADES = [
  { id: 'engine', name: 'Turbo Engine', icon: '⚙', desc: '+top speed, +climb', costs: [90, 180, 320] },
  { id: 'wings', name: 'Feather Wings', icon: '🪽', desc: 'sharper turns, softer stall', costs: [80, 160, 300] },
  { id: 'tank', name: 'Long Tank', icon: '⛽', desc: '+45% fuel per level', costs: [70, 150, 280] },
  { id: 'armor', name: 'Hull Plating', icon: '🛡', desc: 'tougher hull, gentler bumps', costs: [80, 170, 310] },
];

export function freshProgress() {
  return {
    coins: 60,
    unlocked: 1,
    stars: {},            // missionId -> best stars
    upgrades: { engine: 0, wings: 0, tank: 0, armor: 0 },
    champion: false,
    assist: true,
  };
}

// Derived aircraft numbers after upgrades — physics reads only this.
export function aircraftStats(progress) {
  const u = progress.upgrades;
  return {
    maxSpeed: 178 + u.engine * 14,
    climb: 26 + u.engine * 3.5,
    turnRate: 0.62 + u.wings * 0.11,
    stallSpeed: 52 - u.wings * 4,
    fuelMax: 100 * (1 + u.tank * 0.45),
    hullMax: 100 + u.armor * 35,
    damageScale: 1 - u.armor * 0.16,
  };
}

export function buyUpgrade(progress, id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = progress.upgrades[id];
  if (!def || level >= def.costs.length) return { ok: false, why: 'MAX' };
  const cost = def.costs[level];
  if (progress.coins < cost) return { ok: false, why: 'NEED COINS' };
  progress.coins -= cost;
  progress.upgrades[id] = level + 1;
  return { ok: true, cost, level: level + 1 };
}

const SAVE_KEY = 'sky-courier-progress-v1';
export function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return Object.assign(freshProgress(), JSON.parse(raw));
  } catch (e) { /* private mode: fly unsaved */ }
  return freshProgress();
}
export function saveProgress(progress) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (e) { /* ignore */ }
}
