// Paints one frame: top bar, map, side panel, then what floats over the map (the build menu, the dawn
// event with its choice, the morning's tide report), the tooltip, the footer of keys, and the title or
// end card. Every clickable rectangle is registered in ui.hits as it is drawn.
import { MAP, PALETTE, VIEW } from '../config.js';
import { almanacNights } from '../sim/world.js';
import { planTide } from '../sim/tide.js';
import { drawBuildMenu } from './buildMenu.js';
import { drawTopBar } from './hud.js';
import { drawMap } from './mapView.js';
import { drawPanel } from './panel.js';
import { box, button, fitText, text } from './widgets.js';

function wrapLines(ctx, str, width) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > width && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function drawEventCard(ctx, world, ui, x, y) {
  const e = world.pending.event;
  const w = 330;
  const h = 128;
  box(ctx, x, y, w, h, PALETTE.paper, PALETTE.paperEdge, 8);
  text(ctx, 'AT DAWN', x + 12, y + 18, 10, '#8a6a3a', 'bold');
  text(ctx, e.title, x + 12, y + 38, 17, PALETTE.ink, 'bold');
  ctx.font = 'italic 11.5px Georgia, serif';
  wrapLines(ctx, e.text, w - 24).slice(0, 2).forEach((l, i) => text(ctx, l, x + 12, y + 56 + i * 14, 11.5, '#4a3a24', 'italic'));
  e.choice.forEach((opt, i) => {
    button(ctx, ui, x + 10, y + 78 + i * 24, w - 20, 21, opt.label, () => ui.choose(i), { size: 11, fill: i === 0 ? '#2f6f86' : '#5b5346' });
  });
  return y + h + 8;
}

function drawTideReport(ctx, world, x, y) {
  const r = world.lastTide;
  const w = 330;
  const lost = r.lost.map((b) => b.def.name);
  const lines = [];
  if (r.rows === 0) lines.push('The sea kept to its flats. The walls were not called on.');
  else {
    lines.push(`${r.plan.tide.kind}: the sea took ${r.rows} tiles from ${r.plan.open.length} open columns.`);
    const paid = r.plan.walls.filter((wl) => wl.pays);
    lines.push(`${paid.length} wall columns paid ${paid.reduce((a, wl) => a + wl.cost, 0)} salt and held.`);
    if (lost.length) lines.push(`Drowned: ${[...new Set(lost)].join(', ')}.`);
  }
  ctx.font = '11.5px Georgia, serif';
  const wrapped = lines.flatMap((l) => wrapLines(ctx, l, w - 24));
  const h = 30 + wrapped.length * 15;
  box(ctx, x, y, w, h, 'rgba(27,43,49,0.93)', '#0f1a1e', 8);
  text(ctx, 'LAST NIGHT AT HIGH WATER', x + 12, y + 17, 10, '#9fd3e6', 'bold');
  wrapped.forEach((l, i) => text(ctx, l, x + 12, y + 33 + i * 15, 11.5, lost.length && i === wrapped.length - 1 ? '#ffb3a8' : '#f4efe2'));
  return y + h + 8;
}

function drawTooltip(ctx, ui) {
  if (!ui.mouse) return;
  let found = null;
  for (let i = ui.hits.length - 1; i >= 0; i -= 1) {
    const h = ui.hits[i];
    if (ui.mouse.x >= h.x && ui.mouse.x < h.x + h.w && ui.mouse.y >= h.y && ui.mouse.y < h.y + h.h) {
      found = h;
      break;
    }
  }
  if (!found || !found.tip) return;
  ctx.font = '11.5px Georgia, serif';
  const lines = wrapLines(ctx, found.tip, 260);
  const w = Math.min(272, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14);
  const h = lines.length * 14 + 10;
  const x = Math.min(VIEW.width - w - 4, ui.mouse.x + 14);
  const y = Math.min(VIEW.height - h - 4, ui.mouse.y + 16);
  box(ctx, x, y, w, h, 'rgba(15,26,30,0.95)', '#f1c453', 4);
  lines.forEach((l, i) => text(ctx, l, x + 7, y + 16 + i * 14, 11.5, '#f4efe2'));
}

function drawFooter(ctx) {
  ctx.fillStyle = '#16252a';
  ctx.fillRect(0, MAP.y + MAP.height + 2, MAP.x + MAP.width + 4, VIEW.height - MAP.y - MAP.height - 2);
  text(ctx, 'B build · click to select · click a colonist, then a workplace, to send them · Space pause · 1-4 speed · T tide line · H rules', MAP.x + 2, VIEW.height - 6, 10.5, '#8fa7ad');
}

function drawTitleCard(ctx, ui) {
  ctx.fillStyle = 'rgba(10,20,26,0.55)';
  ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  const w = 560;
  const h = 330;
  const x = MAP.x + (MAP.width - w) / 2;
  const y = MAP.y + 120;
  box(ctx, x, y, w, h, PALETTE.paper, PALETTE.paperEdge, 10);
  text(ctx, 'SALTMARROW', x + w / 2, y + 52, 40, PALETTE.ink, 'bold', 'center');
  text(ctx, 'The sea takes a row every night, unless the wall is paid in salt.', x + w / 2, y + 80, 14, '#8a4a2a', 'italic', 'center');
  const lines = [
    'Eight founders hold a stretch of estuary. On every spring tide the sea takes',
    'the edge row of each column no paid Seawall holds; a storm surge takes two.',
    'Salt is made on the very flats the sea is taking. A pan in front of a wall is safe;',
    'a pan on open coast is free salt until the next spring tide drowns it.',
    'Stockpile salt in High Sun for the Gale and Rime surges. Feed, warm and house',
    'your colonists; reclaim the sea with windpumps. Lose the Hall and it ends.',
  ];
  lines.forEach((l, i) => text(ctx, l, x + w / 2, y + 112 + i * 18, 12.5, PALETTE.ink, '', 'center'));
  text(ctx, 'B build menu · click a building or colonist · Space pause · 1-4 speed · T tide line', x + w / 2, y + 236, 11.5, '#6a5a3a', 'italic', 'center');
  button(ctx, ui, x + w / 2 - 110, y + 258, 220, 40, 'Found the colony', () => { ui.title = false; ui.speed = 1; }, { size: 15, fill: '#2f6f86' });
}

function drawEndCard(ctx, world, ui) {
  ctx.fillStyle = 'rgba(10,20,26,0.6)';
  ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  const w = 520;
  const h = 250;
  const x = MAP.x + (MAP.width - w) / 2;
  const y = MAP.y + 160;
  box(ctx, x, y, w, h, PALETTE.paper, PALETTE.paperEdge, 10);
  text(ctx, 'SALTMARROW IS LOST', x + w / 2, y + 46, 28, '#8a2a1a', 'bold', 'center');
  text(ctx, world.over.reason, x + w / 2, y + 74, 14, PALETTE.ink, 'italic', 'center');
  const s = world.stats;
  const lines = [
    `Held ${world.over.day + 1} days. Built ${s.built} buildings; ${s.drowned} drowned.`,
    `Paid ${s.saltToSea} salt to the sea; it still took ${s.rowsLost} tiles.`,
    `${s.arrived} settlers came, ${s.departed} left. ${s.reclaimed} rows reclaimed.`,
  ];
  lines.forEach((l, i) => text(ctx, l, x + w / 2, y + 110 + i * 20, 13, PALETTE.ink, '', 'center'));
  button(ctx, ui, x + w / 2 - 100, y + 186, 200, 38, 'Try another estuary', () => ui.restart(), { size: 14, fill: '#2f6f86' });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    ctx,
    draw(world, ui, t) {
      ui.hits = [];
      ctx.fillStyle = '#16252a';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const nights = almanacNights(world);
      const plan = planTide(world, nights[0]);
      drawTopBar(ctx, world, ui);
      drawMap(ctx, world, ui, plan, t);
      drawPanel(ctx, world, ui, plan, nights);
      drawFooter(ctx);
      if (ui.buildOpen) drawBuildMenu(ctx, world, ui);
      let cy = MAP.y + 8;
      const cx = MAP.x + MAP.width - 338;
      if (world.pending) cy = drawEventCard(ctx, world, ui, cx, cy);
      if (world.lastTide && world.lastTide.day === world.day - 1 && world.hour >= 6 && world.hour < 11 && !ui.hideReports) drawTideReport(ctx, world, cx, cy);
      if (ui.toast && ui.toast.until > t) {
        ctx.font = 'bold 13px Georgia, serif';
        const w = ctx.measureText(ui.toast.text).width + 20;
        box(ctx, MAP.x + MAP.width / 2 - w / 2, MAP.y + MAP.height - 40, w, 26, 'rgba(15,26,30,0.92)', '#f1c453', 6);
        fitText(ctx, ui.toast.text, MAP.x + MAP.width / 2 - w / 2 + 10, MAP.y + MAP.height - 22, w - 16, 13, '#ffffff', 'bold');
      }
      if (world.over) drawEndCard(ctx, world, ui);
      else if (ui.title) drawTitleCard(ctx, ui);
      drawTooltip(ctx, ui);
    },
  };
}
