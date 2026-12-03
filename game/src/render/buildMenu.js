// The build menu, opened over the map's north-west corner (the hill and the woods, never the coast):
// five category tabs, a card for every building with its picture, its cost and whether it is unlocked,
// and a footer saying what the chosen building does and where it may stand.
import { MAP, PALETTE } from '../config.js';
import { BUILDINGS, BUILDING_BY_ID, CATEGORIES } from '../data/buildings.js';
import { seasonOf } from '../sim/almanac.js';
import { canAfford } from '../sim/structures.js';
import { drawBuilding, drawCategoryIcon, drawResourceIcon } from './buildingArt.js';
import { box, button, fitText, text } from './widgets.js';

const PLACE_TEXT = {
  edge: 'Stands on the shore, facing the flats',
  flat: 'Stands on the tidal flats',
  bog: 'Must touch the bog',
  rock: 'Must touch bare rock',
  woods: 'Must touch the pinewood',
  meadow: 'Grass, meadow or polder',
  land: 'Any dry land',
};

export const MENU = { x: MAP.x + 8, y: MAP.y + 8, w: 376 };

function preview(ctx, def, x, y, size, season) {
  const scale = Math.min(size / (def.w * 32), size / (def.h * 32));
  ctx.save();
  ctx.translate(x + (size - def.w * 32 * scale) / 2, y + (size - def.h * 32 * scale) / 2);
  ctx.scale(scale, scale);
  drawBuilding(ctx, def, 0, 0, { progress: 1, season, t: 0 });
  ctx.restore();
}

export function drawBuildMenu(ctx, world, ui) {
  const list = BUILDINGS.filter((b) => b.cat === ui.buildCat && !b.nobuild);
  const rows = Math.ceil(list.length / 2);
  const h = 84 + rows * 56 + 52;
  const { x, y, w } = MENU;
  ui.menuRect = { x, y, w, h };
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 5, w, h, 8);
  ctx.fill();
  box(ctx, x, y, w, h, PALETTE.paper, PALETTE.paperEdge, 8);
  ui.hits.push({ x, y, w, h, onClick: () => {} });
  text(ctx, 'BUILD', x + 12, y + 24, 18, PALETTE.ink, 'bold');
  text(ctx, 'B closes · click the map to place · right-click cancels', x + 74, y + 22, 10, '#7a6a4a', 'italic');
  button(ctx, ui, x + w - 28, y + 8, 20, 20, 'x', () => { ui.buildOpen = false; ui.buildType = null; }, { size: 11 });
  const tw = (w - 16) / CATEGORIES.length;
  CATEGORIES.forEach((c, i) => {
    const tx = x + 8 + i * tw;
    const active = ui.buildCat === c.id;
    box(ctx, tx, y + 34, tw - 4, 38, active ? '#2f4750' : PALETTE.paperDark, PALETTE.paperEdge, 5);
    drawCategoryIcon(ctx, c.id, tx + 15, y + 53, 18);
    text(ctx, c.name, tx + 28, y + 57, 11.5, active ? '#ffffff' : PALETTE.ink, 'bold');
    ui.hits.push({ x: tx, y: y + 34, w: tw - 4, h: 38, onClick: () => { ui.buildCat = c.id; }, tip: `${c.name} (${c.key})` });
  });
  const season = seasonOf(world.day).id;
  const cw = (w - 20) / 2;
  list.forEach((def, i) => {
    const cx = x + 8 + (i % 2) * (cw + 4);
    const cy = y + 80 + Math.floor(i / 2) * 56;
    const locked = def.requires && !world.has(def.requires);
    const afford = canAfford(world, def.cost);
    const chosen = ui.buildType === def.id;
    const hover = ui.mouse && ui.mouse.x >= cx && ui.mouse.x < cx + cw && ui.mouse.y >= cy && ui.mouse.y < cy + 52;
    box(ctx, cx, cy, cw, 52, chosen ? '#f6d77a' : hover ? '#efe3c4' : '#e9dcbc', chosen ? '#b07a16' : PALETTE.paperEdge, 5);
    ctx.globalAlpha = locked ? 0.4 : 1;
    preview(ctx, def, cx + 4, cy + 4, 44, season);
    fitText(ctx, def.name, cx + 52, cy + 17, cw - 56, 12, PALETTE.ink, 'bold');
    if (locked) {
      fitText(ctx, `Needs ${BUILDING_BY_ID[def.requires].name}`, cx + 52, cy + 38, cw - 56, 10.5, '#8a3b2a', 'italic');
    } else {
      let ix = cx + 52;
      for (const [res, n] of Object.entries(def.cost)) {
        drawResourceIcon(ctx, res, ix + 7, cy + 34, 13);
        const have = (world.stock[res] ?? 0) >= n;
        text(ctx, String(n), ix + 15, cy + 39, 11, have ? PALETTE.ink : '#c0392b', 'bold');
        ix += 15 + ctx.measureText(String(n)).width + 8;
      }
      if (def.workers) text(ctx, `${def.workers}h`, cx + cw - 6, cy + 47, 9.5, '#6a5a3a', '', 'right');
    }
    ctx.globalAlpha = 1;
    if (!locked) {
      ui.hits.push({
        x: cx, y: cy, w: cw, h: 52,
        onClick: () => { ui.buildType = chosen ? null : def.id; },
        tip: afford ? `${def.name}: ${def.desc}` : `${def.name}: not enough materials yet`,
      });
    }
  });
  const shown = BUILDING_BY_ID[ui.buildType] ?? list.find((d) => {
    const i = list.indexOf(d);
    const cx = x + 8 + (i % 2) * (cw + 4);
    const cy = y + 80 + Math.floor(i / 2) * 56;
    return ui.mouse && ui.mouse.x >= cx && ui.mouse.x < cx + cw && ui.mouse.y >= cy && ui.mouse.y < cy + 52;
  }) ?? list[0];
  const fy = y + h - 46;
  ctx.fillStyle = '#e2d4b4';
  ctx.fillRect(x + 8, fy, w - 16, 38);
  fitText(ctx, shown.desc, x + 14, fy + 15, w - 28, 11.5, PALETTE.ink, 'bold');
  const staff = shown.workers ? ` · ${shown.workers} worker${shown.workers > 1 ? 's' : ''}` : '';
  fitText(ctx, `${PLACE_TEXT[shown.place]} · builds in ${shown.buildHours}h${staff}`, x + 14, fy + 31, w - 28, 10.5, '#6a5a3a', 'italic');
}
