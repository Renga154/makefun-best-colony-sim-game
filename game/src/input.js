// Mouse and keyboard. The canvas is drawn at 1280x720 and scaled to the window, so pointer positions
// are mapped back to that logical size. A click goes to the topmost registered button first, then to the
// map: place the chosen building, send the selected colonist to a workplace, or select what is there.
import { MAP, TILE, VIEW } from './config.js';
import { CATEGORIES } from './data/buildings.js';
import { orderBuilding, buildingAt } from './sim/structures.js';

function toLogical(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((event.clientX - rect.left) / rect.width) * VIEW.width, y: ((event.clientY - rect.top) / rect.height) * VIEW.height };
}

function mapTile(p) {
  if (p.x < MAP.x || p.y < MAP.y || p.x >= MAP.x + MAP.width || p.y >= MAP.y + MAP.height) return null;
  return { col: Math.floor((p.x - MAP.x) / TILE), row: Math.floor((p.y - MAP.y) / TILE) };
}

function colonistNear(world, p) {
  let best = null;
  let bestD = 0.75;
  for (const c of world.colonists) {
    const d = Math.hypot((p.x - MAP.x) / TILE - c.x, (p.y - MAP.y) / TILE - (c.y - 0.3));
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function clickMap(game, p) {
  const { world, ui } = game;
  const tile = mapTile(p);
  if (!tile) return;
  if (ui.buildType) {
    const g = ui.ghost;
    if (!g) return;
    const result = orderBuilding(world, ui.buildType, g.col, g.row);
    game.toast(result.ok ? `${result.building.def.name} ordered: free hands will build it` : result.reason);
    if (result.ok) world.jobsDirty = true;
    return;
  }
  const person = colonistNear(world, p);
  const b = buildingAt(world, tile.col, tile.row);
  if (ui.selected?.kind === 'colonist' && b && b.progress >= 1 && b.def.workers) {
    const c = world.colonists.find((x) => x.id === ui.selected.id);
    if (c) {
      c.job = b.uid;
      c.pinned = true;
      c.path = null;
      c.site = null;
      world.jobsDirty = true;
      game.toast(`${c.name.split(' ')[0]} goes to the ${b.def.name}`);
      return;
    }
  }
  if (person) ui.selected = { kind: 'colonist', id: person.id };
  else if (b) ui.selected = { kind: 'building', id: b.uid };
  else ui.selected = null;
}

export function attachInput(canvas, game) {
  const { ui } = game;
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(canvas, e);
    ui.mouse = p;
    ui.hover = mapTile(p);
  });
  canvas.addEventListener('mouseleave', () => {
    ui.mouse = null;
    ui.hover = null;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(canvas, e);
    ui.mouse = p;
    if (e.button === 2) {
      if (ui.buildType) ui.buildType = null;
      else ui.selected = null;
      return;
    }
    for (let i = ui.hits.length - 1; i >= 0; i -= 1) {
      const h = ui.hits[i];
      if (p.x >= h.x && p.x < h.x + h.w && p.y >= h.y && p.y < h.y + h.h) {
        if (h.onClick) h.onClick();
        if (h.onClick || h.block) return;
        break;
      }
    }
    if (ui.title || game.world.over) return;
    clickMap(game, p);
  });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ') {
      e.preventDefault();
      if (ui.title) {
        ui.title = false;
        ui.speed = 1;
        return;
      }
      if (ui.speed === 0) ui.speed = ui.lastSpeed || 1;
      else {
        ui.lastSpeed = ui.speed;
        ui.speed = 0;
      }
    } else if (k >= '1' && k <= '4') ui.speed = Number(k);
    else if (k === 'b') {
      ui.buildOpen = !ui.buildOpen;
      if (!ui.buildOpen) ui.buildType = null;
    } else if (k === 'escape') {
      if (ui.buildType) ui.buildType = null;
      else if (ui.buildOpen) ui.buildOpen = false;
      else ui.selected = null;
    } else if (k === 't') ui.showTide = !ui.showTide;
    else if (ui.buildOpen && CATEGORIES.some((c) => c.key.toLowerCase() === k)) ui.buildCat = CATEGORIES.find((c) => c.key.toLowerCase() === k).id;
    else if (k === 'h') ui.title = !ui.title;
    else if (k === 'tab') {
      e.preventDefault();
      const tabs = ['colonists', 'stores', 'ledger'];
      ui.tab = tabs[(tabs.indexOf(ui.tab) + 1) % tabs.length];
      ui.selected = null;
    }
  });
}
