// missions.js — six sorties, each with a different goal, weather and reward.
export const MISSIONS = [
  {
    id: 1, name: 'Slipstream Slalom', kind: 'rings', reward: 120, par: 150,
    brief: 'Thread 8 gold rings over Palm Cay. Every ring feeds your slipstream: +speed, +fuel.',
    wind: { x: 2, y: 0 }, time: 'day', storm: false,
    points: [
      [-260, 520, 120], [-560, 760, 150], [-880, 900, 185], [-1080, 640, 150],
      [-820, 420, 110], [-480, 300, 95], [-200, 180, 80], [0, 420, 90],
    ],
  },
  {
    id: 2, name: 'Cargo for Lantern Town', kind: 'cargo', reward: 170, par: 210,
    brief: 'Carry 2 crates to the lit target in Lantern Town. SPACE drops — lead the target, mind the fall.',
    wind: { x: -4, y: 2 }, time: 'day', storm: false,
    target: { x: 880, y: 1720, r: 85 }, crates: 2,
  },
  {
    id: 3, name: 'Storm Rescue', kind: 'rescue', reward: 230, par: 240,
    brief: 'A fishing boat is stranded in the storm cell. Fly low and slow over it to winch the crew up, then bring them home.',
    wind: { x: 9, y: -5 }, time: 'dusk', storm: true,
    target: { x: -1500, y: -520, r: 120 },
  },
  {
    id: 4, name: 'Canyon Gates', kind: 'rings', reward: 260, par: 220,
    brief: 'Eight low gates through Canyon Isle. Terrain is the opponent: stay fast, stay honest.',
    wind: { x: 3, y: 3 }, time: 'day', storm: false,
    points: [
      [-120, 900, 130], [-300, 1200, 150], [-430, 1500, 190], [-380, 1820, 215],
      [-120, 2050, 190], [180, 1900, 150], [420, 1550, 125], [380, 1150, 110],
    ],
  },
  {
    id: 5, name: 'Drone Alley Delivery', kind: 'checkpoints', reward: 320, par: 230,
    brief: 'Four beacons past Gull Rock while patrol drones hunt your hull. Out-turn them, then land.',
    wind: { x: -6, y: -2 }, time: 'dusk', storm: false, drones: 4,
    points: [[700, 200, 130], [1250, -350, 150], [1650, -800, 170], [900, -950, 130]],
  },
  {
    id: 6, name: 'Crosswind Finale', kind: 'finale', reward: 450, par: 260,
    brief: 'Night race against the rival courier around Storm Crown, then a crosswind landing. Champion takes the sky.',
    wind: { x: 14, y: 0 }, time: 'night', storm: false, rival: true,
    points: [[500, 1100, 170], [250, 2100, 230], [-250, 2550, 260], [-650, 1700, 200], [-350, 800, 140]],
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

// Landing grade from touchdown speed, sink rate and runway alignment.
export function gradeLanding(speedKt, sinkMs, alignDeg, onRunway) {
  if (!onRunway) return { grade: 'ROUGH', stars: 1, note: 'Off-runway arrival — the pontoons earned their keep.' };
  const score = 100
    - Math.max(0, speedKt - 72) * 1.1
    - Math.max(0, sinkMs - 2.2) * 9
    - alignDeg * 1.6;
  if (score >= 88) return { grade: 'GREASED IT', stars: 3, note: 'Butter. The tower applauded.' };
  if (score >= 68) return { grade: 'SMOOTH', stars: 2, note: 'A landing to sign your name to.' };
  if (score >= 45) return { grade: 'FIRM', stars: 1, note: 'Down, safe, and only slightly bounced.' };
  return { grade: 'HEAVY', stars: 1, note: 'The runway will remember that one.' };
}

export function starLine(stars) {
  return '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
}
