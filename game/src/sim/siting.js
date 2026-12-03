// Finding room: the free spot nearest a preferred tile where a building may stand, and the nearest free
// shore tile for a wall. Used to lay out the founding village and by the autopilot.
import { COLS, ROWS } from '../config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { placementProblem } from './structures.js';

/** The top-left tile nearest (col,row) where `type` may stand, or null. Ignores cost when asked. */
export function findSpot(world, type, col, row, ignoreCost = true, avoid = null) {
  const def = BUILDING_BY_ID[type];
  let best = null;
  let bestD = Infinity;
  for (let r = 0; r <= ROWS - def.h; r += 1) {
    for (let c = 0; c <= COLS - def.w; c += 1) {
      const d = Math.hypot(c + def.w / 2 - col, (r + def.h / 2 - row) * 1.2);
      if (d >= bestD) continue;
      if (avoid && avoid(c, r, def)) continue;
      if (placementProblem(world, def, c, r, ignoreCost)) continue;
      best = { col: c, row: r };
      bestD = d;
    }
  }
  return best;
}

/** Keeps a one-tile lane free around a footprint, so the village does not grow into a solid block. */
export function crowded(world, c, r, def) {
  for (let y = r - 1; y <= r + def.h; y += 1) {
    for (let x = c - 1; x <= c + def.w; x += 1) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (y >= r && y < r + def.h && x >= c && x < c + def.w) continue;
      const id = world.occupy[y * COLS + x];
      if (id) {
        const other = world.byId.get(id);
        if (other && other.def.place !== 'edge' && other.def.place !== 'flat') return true;
      }
    }
  }
  return false;
}
