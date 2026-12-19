# Sky Courier: Archipelago Rescue ✈️

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Huntter12/flight-game-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Huntter12/flight-game-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

An original chase-view flight game built for the make.fun bounty
**[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200)**.

You fly **SC-07**, a bright orange courier seaplane, over a sunlit archipelago of
ten islands — sea, coasts, palm cays, a canyon isle, Lantern Town, a lighthouse,
harbour boats and one very tall Storm Crown. The signature mechanic is the
**SLIPSTREAM RINGS**: thread a gold ring and it feeds you speed and fuel, so the
fast line is also the fuel line.

## The six sorties

1. **Slipstream Slalom** — 8 gold rings over Palm Cay.
2. **Cargo for Lantern Town** — parachute 2 crates onto the bullseye (lead the target!).
3. **Storm Rescue** — winch a stranded crew off their boat, low and slow, in a storm cell.
4. **Canyon Gates** — 8 low gates where terrain is the opponent.
5. **Drone Alley Delivery** — 4 beacons while patrol drones hunt your hull.
6. **Crosswind Finale** — a night race against the rival courier, then a crosswind landing.

Every sortie ends the honest way: land back on the home runway. Touchdown speed,
sink rate and alignment grade the landing (GREASED IT earns three stars), and
coins buy permanent hangar upgrades — turbo engine, feather wings, long tank,
hull plating. Fuel, hull damage, stall, wind, balloons, birds and drones turn
each flight into decisions. Pit stops on the runway refuel, repair and reload.

## Controls

| Input | Action |
| --- | --- |
| ← → / A D | Bank and turn |
| ↑ ↓ / W S | Climb / descend |
| Shift / Ctrl | Throttle up / down |
| Space | Drop cargo |
| Mouse | Hold to steer, wheel = throttle |
| Touch | Drag to steer |
| P · H · R · M · T | Pause · Help · Restart · Mute · Assist toggle |
| 1–6 · Enter · U | Pick mission · Launch · Hangar |

The lit instrument panel carries attitude, altimeter, airspeed and compass
gauges plus fuel, hull, throttle and slipstream meters; huge ALT / SPD / HDG
readouts and a chart keep you oriented. Sound is pure WebAudio synthesis —
engine, wind, ring chimes, alarms, fanfares. No assets, no network, no build
step: procedural art and a deterministic seeded archipelago.

## How to run

Serve the folder with any static server and open `game/index.html`:

```sh
python3 -m http.server 8080
# then visit http://localhost:8080/game/
```

To hand the entry in (copies `game/` + `screenshots/` to the output directory
and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source map

- `game/src/config.js` — tuning constants, colours, seeded RNG
- `game/src/terrain.js` — island heightfield, runway, towns, lighthouse, clouds
- `game/src/aircraft.js` — the courier seaplane, drawn bank/pitch/prop aware
- `game/src/physics.js` — throttle, banked turns, stall, wind, ground truth
- `game/src/missions.js` — six sorties and landing grades
- `game/src/upgrades.js` — hangar upgrades and saved progress
- `game/src/render.js` — chase-view pseudo-3D world rendering
- `game/src/instruments.js` — lit gauges, huge HUD, nav arrow, chart
- `game/src/screens.js` — mission map, hangar, victory/defeat, help, pause
- `game/src/input.js` — keyboard, mouse and touch as one stick
- `game/src/audio.js` — WebAudio engine/wind/chime synthesis
- `game/src/main.js` — game state, mission logic, entities, the loop
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the kit library
