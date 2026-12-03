// The screenshot scenes behind ?shot=NAME. Each one founds the colony from a fixed seed and lets the
// autopilot (a rule-abiding player) play the real rules forward to a chosen day and hour, then opens the
// panels a player would have open at that moment. Same seed, same frame.
import { MAP, STEP_HOURS, TILE } from './config.js';
import { createAutopilot } from './autopilot.js';
import { createWorld, stepWorld } from './sim/world.js';
import { buildingAt } from './sim/structures.js';
import { guardOf } from './sim/tide.js';

/** name -> seed, day, hour and the panels open. Hours before 06:00 belong to the night after `day`. */
const SCENES = {
  cover: { seed: 11, day: 18, hour: 11.5, tab: 'colonists', build: 'coast', ghost: 'seawall' },
  storm: { seed: 11, day: 24, hour: 21.1, tab: 'ledger', select: 'seawall' },
  rime: { seed: 11, day: 34, hour: 10.2, tab: 'colonists', select: 'colonist' },
  year2: { seed: 11, day: 47, hour: 14.5, tab: 'stores', select: 'smithy' },
};

function targetClock(day, hour) {
  return day * 24 + (hour < 6 ? 24 + hour : hour);
}

/** A free shore tile beside a held stretch: where the cover's ghost wall goes. */
function ghostTile(world) {
  const hall = world.buildings.find((b) => b.type === 'hall');
  const centre = hall.col + 1;
  for (let d = 1; d < 14; d += 1) {
    for (const col of [centre + d, centre - d]) {
      if (col < 0 || col >= world.shore.length) continue;
      const row = world.shore[col] - 1;
      if (guardOf(world, col) || buildingAt(world, col, row)) continue;
      const neighbour = guardOf(world, col - 1) || guardOf(world, col + 1);
      if (neighbour) return { col, row };
    }
  }
  return null;
}

export function stageShot(name, fallbackSeed) {
  const params = new URLSearchParams(window.location.search);
  const base = SCENES[name] ?? SCENES.cover;
  const scene = {
    ...base,
    seed: Number(params.get('sseed') ?? base.seed ?? fallbackSeed),
    day: Number(params.get('day') ?? base.day),
    hour: Number(params.get('hour') ?? base.hour),
  };
  const world = createWorld(scene.seed);
  const pilot = createAutopilot(world);
  const target = targetClock(scene.day, scene.hour);
  let guard = 0;
  while (world.clock < target && !world.over && guard < 200000) {
    pilot.think(world);
    stepWorld(world, STEP_HOURS);
    guard += 1;
  }
  const ui = {
    speed: 1, title: false, tab: scene.tab, selected: null, buildOpen: false, buildCat: 'coast', buildType: null,
    showTide: true, mouse: null, hover: null, hits: [], ghost: null, toast: null, hideReports: false,
  };
  if (scene.build) {
    ui.buildOpen = true;
    ui.buildCat = scene.build;
    ui.buildType = scene.ghost;
    const tile = ghostTile(world);
    if (tile) {
      ui.hover = tile;
      ui.mouse = { x: MAP.x + tile.col * TILE + 16, y: MAP.y + tile.row * TILE + 16 };
    }
  }
  if (scene.select === 'colonist') {
    const p = world.colonists.find((c) => c.job && c.tool && c.tool !== 'wait') ?? world.colonists[0];
    if (p) ui.selected = { kind: 'colonist', id: p.id };
  } else if (scene.select) {
    const b = world.buildings.find((x) => x.type === scene.select && x.progress >= 1) ?? world.buildings.find((x) => x.type === 'seawall');
    if (b) ui.selected = { kind: 'building', id: b.uid };
  }
  return { world, ui, t: scene.day * 7.3 + scene.hour };
}
