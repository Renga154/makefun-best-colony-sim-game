// The steward: a rule-abiding player used to stage the screenshot scenes (and to test the balance). It
// only does what a player can do: place blueprints it can pay for, set wall payment, answer events. It
// holds a widening stretch of coast round the Hall with paid walls, puts pans and weirs on the flats in
// front of them, and grows the village inland along a build plan.
import { COLS } from './config.js';
import { BUILDING_BY_ID } from './data/buildings.js';
import { chooseEvent, bedCount } from './sim/world.js';
import { foodDays } from './sim/needs.js';
import { crowded, findSpot } from './sim/siting.js';
import { buildingAt, canAfford, orderBuilding, storeCapacity } from './sim/structures.js';
import { guardOf } from './sim/tide.js';

/** Inland plan: [type, how many, the condition under which it is wanted]. */
const PLAN = [
  ['quarry', 1, () => true],
  ['cottage', 1, (w) => bedCount(w) < w.colonists.length + 2],
  ['barley', 2, () => true],
  ['kelprake', 1, () => true],
  ['peatcut', 1, () => true],
  ['smokehouse', 1, () => true],
  ['bakehouse', 1, () => true],
  ['storehouse', 1, (w) => w.day > 3],
  ['cottage', 6, (w) => bedCount(w) < w.colonists.length + 2],
  ['tideclock', 1, () => true],
  ['ropewalk', 1, () => true],
  ['boilinghouse', 1, (w) => w.stock.kelp > 15],
  ['orepit', 1, () => true],
  ['smithy', 1, () => true],
  ['chapel', 1, (w) => w.day > 8],
  ['granary', 1, (w) => w.day > 10],
  ['sheepfold', 1, (w) => w.day > 10],
  ['weaver', 1, (w) => w.day > 12],
  ['netloft', 1, (w) => w.day > 14],
  ['woodcutter', 2, (w) => w.day > 12],
  ['quarry', 2, (w) => w.day > 9],
  ['alehouse', 1, (w) => w.day > 12],
  ['well', 2, (w) => w.day > 12],
  ['longhouse', 2, (w) => bedCount(w) < w.colonists.length + 3],
  ['barley', 3, (w) => w.day > 14],
  ['lighthouse', 1, (w) => w.day > 16],
  ['infirmary', 1, (w) => w.day > 18],
  ['bathhouse', 1, (w) => w.day > 20],
  ['exchange', 1, (w) => w.day > 26],
  ['stilthouse', 1, (w) => w.day > 20],
  ['peatcut', 2, (w) => w.day > 14],
  ['peatcut', 3, (w) => w.day > 24 && w.stock.peat < 40],
  ['smokehouse', 2, (w) => w.day > 22],
  ['cottage', 9, (w) => bedCount(w) < w.colonists.length + 2],
  ['longhouse', 3, (w) => bedCount(w) < w.colonists.length + 3],
  ['bakehouse', 2, (w) => w.day > 26],
  ['boilinghouse', 2, (w) => w.day > 28 && w.stock.kelp > 20],
  ['barley', 4, (w) => w.day > 30],
  ['stilthouse', 2, (w) => w.day > 32],
  ['granary', 2, (w) => w.day > 34],
];

export function createAutopilot(world, options = {}) {
  const hall = world.buildings.find((b) => b.type === 'hall');
  const centre = hall.col + 1;
  const hallRow = hall.row;
  let lastHour = -1;
  const maxBlueprints = options.maxBlueprints ?? 2;
  const reach = options.reach ?? ((day) => Math.min(9, 3 + Math.floor(day / 2)));

  /** Unwalled coast is no place for a house: keep inland buildings three rows from any open shore. */
  function avoid(c, r, def) {
    if (world.day < 22 && crowded(world, c, r, def)) return true;
    for (let x = c; x < c + def.w; x += 1) if (r + def.h > world.shore[x] - (guardOf(world, x) ? 2 : 4)) return true;
    return false;
  }

  function blueprints() {
    return world.buildings.filter((b) => b.progress < 1).length;
  }

  function tryOrder(type, col, row, avoidFn = avoid) {
    const def = BUILDING_BY_ID[type];
    if (!canAfford(world, def.cost)) return false;
    const spot = findSpot(world, type, col, row, false, avoidFn);
    if (!spot) return false;
    return orderBuilding(world, type, spot.col, spot.row).ok;
  }

  /** Walls first: the held stretch widens with the days; nearest the Hall first. */
  function wallUp() {
    // Never hold more coast than the salt can pay for: three spring tides' worth in hand per wall (six in
    // the stormy seasons), except for the first few walls round the Hall.
    const walls = world.count('seawall');
    const stormy = world.day % 40 >= 20;
    if (walls >= 7 && world.stock.salt < (walls + 1) * (stormy ? 8 : 4)) return;
    const r = reach(world.day);
    const cols = [];
    for (let d = 0; d <= r; d += 1) {
      if (centre - d >= 0) cols.push(centre - d);
      if (d && centre + d < COLS) cols.push(centre + d);
    }
    for (const col of cols) {
      const row = world.shore[col] - 1;
      if (row < 1) continue;
      const here = buildingAt(world, col, row);
      if (here) continue;
      // Later on, a Breakwater holds two columns for less salt than two walls.
      const next = col + 1;
      if (world.day > 20 && next < COLS && world.shore[next] === world.shore[col] && !buildingAt(world, next, row) && canAfford(world, BUILDING_BY_ID.breakwater.cost) && world.has('quarry')) {
        if (orderBuilding(world, 'breakwater', col, row).ok) return;
      }
      if (!canAfford(world, BUILDING_BY_ID.seawall.cost)) return;
      if (orderBuilding(world, 'seawall', col, row).ok) return;
    }
  }

  /** Pans, weirs and rakes on the flats in front of held columns. */
  function workFlats() {
    const held = [];
    for (let col = 0; col < COLS; col += 1) if (guardOf(world, col) && !buildingAt(world, col, world.shore[col])) held.push(col);
    if (!held.length) return;
    held.sort((a, z) => Math.abs(a - centre) - Math.abs(z - centre));
    const pans = world.count('saltpan') + world.buildings.filter((b) => b.type === 'saltpan' && b.progress < 1).length;
    const weirs = world.count('weir') + world.buildings.filter((b) => b.type === 'weir' && b.progress < 1).length;
    const rakes = world.count('kelprake');
    const oysters = world.buildings.filter((b) => b.type === 'oysterbed').length;
    const want = pans < 3 + Math.floor(world.day / 3) ? 'saltpan' : weirs < 1 + Math.floor(world.day / 7) ? 'weir' : rakes < 1 + Math.floor(world.day / 16) ? 'kelprake'
      : world.has('weir') && world.day > 8 && oysters < Math.floor(world.day / 10) ? 'oysterbed' : world.has('ropewalk') && world.day > 16 && world.buildings.filter((b) => b.type === 'windpump').length < 2 ? 'windpump' : null;
    if (!want || !canAfford(world, BUILDING_BY_ID[want].cost)) return;
    const col = want === 'saltpan' ? held[0] : held[held.length - 1];
    orderBuilding(world, want, col, world.shore[col]);
  }

  function growVillage() {
    const cap = storeCapacity(world);
    const held = Object.values(world.stock).reduce((a, b) => a + b, 0);
    const building = world.buildings.some((b) => b.type === 'storehouse' && b.progress < 1);
    if (held > cap * 0.8 && !building && tryOrder('storehouse', centre - 3, hallRow + 2)) return;
    for (const [type, count, wanted] of PLAN) {
      const have = world.buildings.filter((b) => b.type === type).length;
      if (have >= count || !wanted(world)) continue;
      const def = BUILDING_BY_ID[type];
      if (def.requires && !world.has(def.requires)) continue;
      if (type === 'lighthouse') {
        if (tryOrder(type, centre + 4, world.shore[centre + 4], (c, r, d) => crowded(world, c, r, d))) return;
        continue;
      }
      const anchor = def.place === 'woods' ? [6, 2] : def.place === 'rock' ? [centre, 1] : def.place === 'bog' ? [3, 8] : [centre, hallRow - 1];
      if (!canAfford(world, def.cost)) {
        // Save up for it rather than skip ahead, unless what is missing is slow to come (tools, rope).
        const slow = Object.entries(def.cost).every(([res, n]) => (world.stock[res] ?? 0) >= n || res === 'tools' || res === 'rope');
        if (slow) continue;
        return;
      }
      if (tryOrder(type, anchor[0], anchor[1])) return;
    }
  }

  /** Salt for the walls comes before salt for the fish: idle the smokehouse when the walls are short. */
  function steerTrades() {
    const short = world.stock.salt < world.saltWanted;
    for (const b of world.buildings) {
      if (b.type !== 'smokehouse') continue;
      const want = short ? 0 : b.def.workers;
      if (b.wanted !== want) {
        b.wanted = want;
        world.jobsDirty = true;
      }
    }
  }

  return {
    think() {
      const hour = Math.floor(world.hour);
      if (hour === lastHour) return;
      lastHour = hour;
      if (world.pending) chooseEvent(world, foodDays(world) < 2 && world.pending.event.id === 'grainship' ? 0 : world.stock.salt > 40 ? 0 : world.pending.event.choice.length - 1);
      if (world.hour < 6 || world.hour > 19) return;
      steerTrades();
      if (blueprints() >= maxBlueprints + 1) return;
      wallUp();
      if (blueprints() >= maxBlueprints + 1) return;
      workFlats();
      if (blueprints() >= maxBlueprints) return;
      growVillage();
    },
  };
}
