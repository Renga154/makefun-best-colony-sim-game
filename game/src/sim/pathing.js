// Walking routes on the tile grid: a breadth-first search over every tile but open sea (colonists wade the
// flats to reach pans and weirs). The map is 29x20, so a search is a few hundred steps.
import { COLS, ROWS } from '../config.js';
import { idx, T_SEA } from './map.js';

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

const prev = new Int32Array(COLS * ROWS);
const queue = new Int32Array(COLS * ROWS);

function passable(world, c, r) {
  return c >= 0 && r >= 0 && c < COLS && r < ROWS && world.terrain[idx(c, r)] !== T_SEA;
}

/**
 * The tiles from (fc,fr) to (tc,tr), excluding the start, or null when the sea cuts the way. Diagonal steps
 * are taken only when both side tiles are passable, so nobody cuts across a corner of the sea.
 */
export function findPath(world, fc, fr, tc, tr) {
  if (fc === tc && fr === tr) return [];
  if (!passable(world, tc, tr)) return null;
  prev.fill(-1);
  const start = idx(fc, fr);
  const goal = idx(tc, tr);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  prev[start] = start;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === goal) break;
    const c = cur % COLS;
    const r = (cur - c) / COLS;
    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (!passable(world, nc, nr)) continue;
      if (dc && dr && (!passable(world, c + dc, r) || !passable(world, c, r + dr))) continue;
      const n = idx(nc, nr);
      if (prev[n] !== -1) continue;
      prev[n] = cur;
      queue[tail++] = n;
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let cur = goal; cur !== start; cur = prev[cur]) path.push({ col: cur % COLS, row: Math.floor(cur / COLS) });
  path.reverse();
  return path;
}
