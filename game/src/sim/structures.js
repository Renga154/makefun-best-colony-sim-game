// Buildings on the map: placing them (with the reason when they cannot go somewhere), the occupancy grid,
// paying their cost, and removing them when the sea takes them.
import { COLS, ROWS } from '../config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { idx, inBounds, isWater, T_BOG, T_FLAT, T_GRASS, T_MEADOW, T_PINE, T_POLDER, T_ROCK, T_SAND } from './map.js';

const OPEN_LAND = new Set([T_GRASS, T_MEADOW, T_SAND, T_POLDER]);
const TOUCH = { bog: T_BOG, rock: T_ROCK, woods: T_PINE };

export function buildingAt(world, col, row) {
  if (!inBounds(col, row)) return null;
  const id = world.occupy[idx(col, row)];
  return id ? world.byId.get(id) ?? null : null;
}

export function hasBuilt(world, type) {
  return world.buildings.some((b) => b.type === type && b.progress >= 1);
}

export function countBuilt(world, type) {
  let n = 0;
  for (const b of world.buildings) if (b.type === type && b.progress >= 1) n += 1;
  return n;
}

export function canAfford(world, cost) {
  for (const [res, amount] of Object.entries(cost)) if ((world.stock[res] ?? 0) < amount) return false;
  return true;
}

/** Why `def` cannot stand with its top-left at (col,row), or null when it can. */
export function placementProblem(world, def, col, row, ignoreCost = false) {
  if (def.nobuild) return 'Cannot be built';
  if (def.requires && !hasBuilt(world, def.requires)) return `Needs a ${BUILDING_BY_ID[def.requires].name} first`;
  if (col < 0 || row < 0 || col + def.w > COLS || row + def.h > ROWS) return 'Off the map';
  for (let r = row; r < row + def.h; r += 1) {
    for (let c = col; c < col + def.w; c += 1) {
      if (world.occupy[idx(c, r)]) return 'Something already stands here';
    }
  }
  const at = (c, r) => world.terrain[idx(c, r)];
  if (def.place === 'flat') {
    for (let r = row; r < row + def.h; r += 1) for (let c = col; c < col + def.w; c += 1) if (at(c, r) !== T_FLAT) return 'Must stand on the tidal flats';
  } else {
    for (let r = row; r < row + def.h; r += 1) {
      for (let c = col; c < col + def.w; c += 1) {
        const code = at(c, r);
        if (isWater(code)) return 'Must stand on dry land';
        const allowed = OPEN_LAND.has(code) || (TOUCH[def.place] !== undefined && code === TOUCH[def.place]);
        if (!allowed) return code === T_PINE ? 'Pinewood: clear land only' : code === T_ROCK ? 'Bare rock' : 'Soft bog';
        if (def.place === 'meadow' && code === T_SAND) return 'Barley will not take in sand';
      }
    }
    if (def.place === 'edge') {
      for (let c = col; c < col + def.w; c += 1) {
        if (world.shore[c] !== row + def.h) return 'Must stand on the shore, facing the flats';
      }
    }
    if (TOUCH[def.place] !== undefined) {
      let touches = false;
      for (let r = row - 1; r <= row + def.h && !touches; r += 1) {
        for (let c = col - 1; c <= col + def.w; c += 1) {
          if (inBounds(c, r) && at(c, r) === TOUCH[def.place]) {
            touches = true;
            break;
          }
        }
      }
      if (!touches) return `Must touch ${def.place === 'woods' ? 'pinewood' : def.place}`;
    }
  }
  if (!ignoreCost && !canAfford(world, def.cost)) return 'Not enough materials';
  return null;
}

/** Put a building (or a blueprint, progress 0) on the map and return it. */
export function addBuilding(world, type, col, row, progress = 0) {
  const def = BUILDING_BY_ID[type];
  const b = {
    uid: world.nextUid++,
    type,
    def,
    col,
    row,
    progress,
    cycle: 0,
    paid: true,
    workers: [],
    wanted: def.workers,
    builtDay: progress >= 1 ? world.day : -1,
    made: 0,
    idleReason: '',
  };
  world.buildings.push(b);
  world.byId.set(b.uid, b);
  for (let r = row; r < row + def.h; r += 1) for (let c = col; c < col + def.w; c += 1) world.occupy[idx(c, r)] = b.uid;
  return b;
}

/** Place a blueprint the player asked for, paying its cost at once. */
export function orderBuilding(world, type, col, row) {
  const def = BUILDING_BY_ID[type];
  const problem = placementProblem(world, def, col, row);
  if (problem) return { ok: false, reason: problem };
  for (const [res, amount] of Object.entries(def.cost)) world.stock[res] -= amount;
  const b = addBuilding(world, type, col, row, 0);
  return { ok: true, building: b };
}

export function removeBuilding(world, b) {
  const def = b.def;
  for (let r = b.row; r < b.row + def.h; r += 1) {
    for (let c = b.col; c < b.col + def.w; c += 1) if (world.occupy[idx(c, r)] === b.uid) world.occupy[idx(c, r)] = 0;
  }
  world.buildings = world.buildings.filter((x) => x !== b);
  world.byId.delete(b.uid);
  for (const person of world.colonists) {
    if (person.job === b.uid) person.job = null;
    if (person.home === b.uid) person.home = null;
    if (person.site === b.uid) person.site = null;
  }
}

/** The tile a colonist stands on to work at `b`: its bottom-middle tile (a flat building's own tile). */
export function workSpot(b) {
  return { col: b.col + Math.floor((b.def.w - 1) / 2), row: b.row + b.def.h - 1 };
}

/** Store capacity: the Hall and every finished Storehouse. */
export function storeCapacity(world) {
  let cap = 0;
  for (const b of world.buildings) if (b.progress >= 1 && b.def.store) cap += b.def.store;
  return cap;
}

export function stores(world) {
  return world.buildings.filter((b) => b.progress >= 1 && b.def.store);
}
