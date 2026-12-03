// The estuary map: terrain codes, the seeded generator and the shoreline. Each column keeps the row of
// its first water tile (shore[col]); that row is the tidal flats and everything below it is open sea.
// The tide moves shore[col] up, a windpump moves it down.
import { COLS, ROWS } from '../config.js';
import { createRandom } from '../random.js';

export const T_GRASS = 0;
export const T_MEADOW = 1;
export const T_PINE = 2;
export const T_ROCK = 3;
export const T_BOG = 4;
export const T_SAND = 5;
export const T_FLAT = 6;
export const T_SEA = 7;
export const T_POLDER = 8;

export const TERRAIN_NAMES = ['Grass', 'Meadow', 'Pinewood', 'Rock', 'Bog', 'Sand', 'Tidal flat', 'Open sea', 'Polder'];

export function idx(col, row) {
  return row * COLS + col;
}

export function inBounds(col, row) {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}

export function isWater(code) {
  return code === T_FLAT || code === T_SEA;
}

/** Smooth 0..1 noise from a few seeded blobs: enough to place woods, rock and bog in clumps. */
function blobField(random, count, radius) {
  const blobs = [];
  for (let i = 0; i < count; i += 1) blobs.push({ c: random() * COLS, r: random() * ROWS, s: radius * (0.6 + random() * 0.8) });
  return (col, row) => {
    let v = 0;
    for (const b of blobs) {
      const d = Math.hypot(col - b.c, (row - b.r) * 1.3) / b.s;
      if (d < 1) v = Math.max(v, 1 - d);
    }
    return v;
  };
}

/**
 * The starting estuary: rock and pine along the northern hill, a bog in the west, meadow in the middle,
 * a sand strip, then the flats and the sea from about row 13. The centre is kept clear for the Hall.
 */
export function generateMap(seed) {
  const random = createRandom(seed ^ 0x5a17);
  const terrain = new Uint8Array(COLS * ROWS);
  const shore = new Int16Array(COLS);
  let wobble = 0;
  for (let c = 0; c < COLS; c += 1) {
    wobble += (random() - 0.5) * 0.9;
    wobble = Math.max(-1.2, Math.min(0.9, wobble));
    const bay = Math.abs(c - 14) < 4 ? 1 : 0;
    shore[c] = Math.round(16 + wobble + bay * 0.6);
  }
  const pine = blobField(random, 7, 4.2);
  const rock = blobField(random, 4, 3.4);
  const bog = blobField(random, 3, 3.0);
  const meadow = blobField(random, 5, 4.0);
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      let code = T_GRASS;
      if (r > shore[c]) code = T_SEA;
      else if (r === shore[c]) code = T_FLAT;
      else if (r === shore[c] - 1) code = T_SAND;
      else {
        const north = 1 - r / 9;
        const centre = Math.abs(c - 14) < 6 && r > 4;
        if (!centre && rock(c, r) * 0.9 + north * 0.5 > 0.78 && r < 6) code = T_ROCK;
        else if (!centre && pine(c, r) + north * 0.35 > 0.72 && r < 9) code = T_PINE;
        else if (!centre && bog(c, r) > 0.45 && r > 3 && r < shore[c] - 2 && (c < 9 || c > 21)) code = T_BOG;
        else if (meadow(c, r) > 0.3 && r > 3) code = T_MEADOW;
      }
      terrain[idx(c, r)] = code;
    }
  }
  // The hill always has stone and timber within reach, whatever the seed.
  for (let c = 0; c < 4; c += 1) terrain[idx(c, 0)] = T_ROCK;
  for (let c = 24; c < COLS; c += 1) terrain[idx(c, 0)] = T_ROCK;
  for (let c = 4; c < 10; c += 1) if (terrain[idx(c, 1)] === T_GRASS) terrain[idx(c, 1)] = T_PINE;
  for (let c = 19; c < 24; c += 1) if (terrain[idx(c, 2)] === T_GRASS) terrain[idx(c, 2)] = T_PINE;
  for (let r = 6; r < 9; r += 1) for (let c = 1; c < 4; c += 1) terrain[idx(c, r)] = T_BOG;
  // A second, inland bog on the north-east hill: peat the sea cannot reach for a long while.
  for (let r = 3; r < 5; r += 1) for (let c = 21; c < 24; c += 1) terrain[idx(c, r)] = T_BOG;
  return { terrain, shore };
}

/** The terrain code at a tile, or the open sea beyond the map. */
export function terrainAt(world, col, row) {
  if (!inBounds(col, row)) return T_SEA;
  return world.terrain[idx(col, row)];
}

export function isLandAt(world, col, row) {
  return inBounds(col, row) && !isWater(world.terrain[idx(col, row)]);
}

/** Rows of dry land a column still has: the measure of what the sea has taken. */
export function landRows(world, col) {
  return world.shore[col];
}

/** Move a column's shoreline one row north: the edge tile becomes flats, the old flats open sea. */
export function floodColumn(world, col) {
  const s = world.shore[col];
  if (s <= 0) return;
  world.terrain[idx(col, s)] = T_SEA;
  world.terrain[idx(col, s - 1)] = T_FLAT;
  world.shore[col] = s - 1;
  if (s - 2 >= 0 && world.terrain[idx(col, s - 2)] !== T_POLDER) world.terrain[idx(col, s - 2)] = T_SAND;
}

/** Move a column's shoreline one row south: the flats become polder, the open sea below becomes flats. */
export function drainColumn(world, col) {
  const s = world.shore[col];
  if (s >= ROWS - 1) return;
  world.terrain[idx(col, s)] = T_POLDER;
  world.terrain[idx(col, s + 1)] = T_FLAT;
  world.shore[col] = s + 1;
}
