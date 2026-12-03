// The one rule: at high water the sea takes a row from every column no paid wall holds, two in a storm
// surge, and drowns what stands there. planTide says beforehand exactly what tonight will cost (the
// almanac panel and the map's dashed tide line draw it); resolveTide makes it happen.
import { COLS, SALT_PER_TIDE_ROW } from '../config.js';
import { floodColumn } from './map.js';
import { buildingAt } from './structures.js';

/** Every building that holds back the sea: walls are paid in salt, the lighthouse's footing holds for free. */
export const GUARDS = new Set(['seawall', 'breakwater', 'seadyke', 'lighthouse']);

/** The completed wall (or lighthouse) standing on a column's shore tile, if any. */
export function guardOf(world, col) {
  const row = world.shore[col] - 1;
  if (row < 0) return null;
  const b = buildingAt(world, col, row);
  if (!b || b.progress < 1) return null;
  return GUARDS.has(b.type) ? b : null;
}

/** What one column of this wall costs tonight. */
export function wallCost(b, tide) {
  return tide.rows * (b.def.saltRate ?? SALT_PER_TIDE_ROW);
}

/**
 * What tonight's tide will do: the salt due, which walls get paid (nearest the Hall first, while the salt
 * lasts), which columns lie open and what stands in the sea's way there.
 */
export function planTide(world, tide) {
  const hall = world.buildings.find((b) => b.type === 'hall');
  const hx = hall ? hall.col + 1 : 14;
  const walls = [];
  const held = new Array(COLS).fill(false);
  for (let col = 0; col < COLS; col += 1) {
    const g = guardOf(world, col);
    if (!g) continue;
    if (g.type === 'lighthouse') held[col] = true;
    else walls.push({ b: g, col, pays: false, cost: wallCost(g, tide) });
  }
  walls.sort((a, z) => Math.abs(a.col - hx) - Math.abs(z.col - hx));
  let salt = world.stock.salt;
  let due = 0;
  for (const w of walls) {
    if (tide.rows === 0) {
      w.pays = true;
      held[w.col] = true;
      continue;
    }
    if (!w.b.paid) continue;
    due += w.cost;
    if (salt >= w.cost) {
      salt -= w.cost;
      w.pays = true;
      held[w.col] = true;
    }
  }
  const open = [];
  const doomed = new Set();
  if (tide.rows > 0) {
    for (let col = 0; col < COLS; col += 1) {
      if (held[col]) continue;
      open.push(col);
      for (let k = 0; k <= tide.rows; k += 1) {
        const row = world.shore[col] - k;
        const b = buildingAt(world, col, row);
        if (b && !b.def.stilts) doomed.add(b);
      }
    }
  }
  const short = walls.filter((w) => w.b.paid && !w.pays).length;
  return { tide, due, walls, held, open, doomed: [...doomed], short, saltLeft: salt };
}

/** High water: pay the walls, flood the open columns and drown what stood there. Returns what was lost. */
export function resolveTide(world, tide) {
  const plan = planTide(world, tide);
  if (tide.rows === 0) {
    world.log(`${tide.kind} (${tide.moon} moon): the sea keeps to its flats.`, 'calm');
    return { plan, lost: [], rows: 0 };
  }
  let paid = 0;
  for (const w of plan.walls) if (w.pays) paid += w.cost;
  world.stock.salt -= paid;
  world.stats.saltToSea += paid;
  const lost = [];
  for (const w of plan.walls) {
    if (!w.pays) {
      if (!lost.includes(w.b)) lost.push(w.b);
      world.log(`The wall at column ${w.col + 1} went ${w.b.paid ? 'unpaid' : 'unkept'} and broke.`, 'bad');
    }
  }
  for (const b of plan.doomed) if (!lost.includes(b)) lost.push(b);
  for (const b of lost) world.drown(b);
  let rowsTaken = 0;
  for (const col of plan.open) {
    for (let k = 0; k < tide.rows; k += 1) {
      floodColumn(world, col);
      rowsTaken += 1;
      world.fx.push({ kind: 'surge', col, row: world.shore[col], age: 0 });
    }
  }
  world.stats.rowsLost += rowsTaken;
  const names = lost.map((b) => b.def.name);
  const summary = names.length ? `; drowned: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` +${names.length - 4}` : ''}` : '';
  world.log(`${tide.kind}: ${paid} salt paid to the walls, ${rowsTaken} tiles taken from ${plan.open.length} open columns${summary}.`, lost.length ? 'bad' : 'tide');
  return { plan, lost, rows: rowsTaken };
}
