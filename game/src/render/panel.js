// The right-hand panel: the tide almanac (tonight's tide, the salt due, the coast it will cost, the
// nights ahead), the selected building or colonist, and three tabs: the colonist roster, the stores with
// their history, and the ledger of what has happened.
import { PALETTE, PANEL } from '../config.js';
import { BUILDING_BY_ID, RESOURCES } from '../data/buildings.js';
import { LOOKS, TRAITS } from '../data/colonists.js';
import { seasonOf } from '../sim/almanac.js';
import { foodDays } from '../sim/needs.js';
import { storeCapacity } from '../sim/structures.js';
import { drawResourceIcon } from './buildingArt.js';
import { bar, box, button, fitText, needColor, text, tip } from './widgets.js';

const X = PANEL.x;
const W = PANEL.width;
const TONE = { good: '#8fd694', bad: '#ff9d8f', tide: '#9fd3e6', calm: '#b9c8ca', event: '#f1c453', season: '#ffffff', info: '#d8d2c0' };

function tideColor(tide) {
  if (tide.rows === 0) return '#8fd694';
  if (tide.rows === 1) return '#f1c453';
  return '#ff7a66';
}

function moonGlyph(ctx, x, y, phase) {
  const names = ['New', 'Waxing', 'Half', 'Gibbous', 'Full', 'Waning', 'Last', 'Old'];
  const i = names.indexOf(phase);
  ctx.fillStyle = '#3a4c54';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  const lit = i <= 4 ? i / 4 : (8 - i) / 4;
  ctx.fillStyle = '#f3ead6';
  ctx.beginPath();
  ctx.ellipse(x, y, 7 * lit, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f1a1e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAlmanac(ctx, world, ui, plan, nights) {
  const y = PANEL.y;
  box(ctx, X, y, W, 150, '#1b2b31');
  const tide = plan.tide;
  text(ctx, 'TONIGHT AT HIGH WATER · 02:00', X + 10, y + 17, 10.5, PALETTE.textDim, 'bold');
  moonGlyph(ctx, X + W - 20, y + 15, tide.moon);
  text(ctx, tide.kind.toUpperCase(), X + 10, y + 40, 20, tideColor(tide), 'bold');
  text(ctx, `${tide.moon} moon`, X + W - 34, y + 40, 11, PALETTE.textDim, 'italic', 'right');
  const held = plan.held.filter(Boolean).length;
  if (tide.rows === 0) {
    text(ctx, 'The sea keeps to its flats. No salt due.', X + 10, y + 60, 12, PALETTE.text);
  } else {
    text(ctx, `Takes ${tide.rows} row${tide.rows > 1 ? 's' : ''} from ${plan.open.length} open columns`, X + 10, y + 60, 12.5, PALETTE.text, 'bold');
  }
  const short = plan.short > 0 && tide.rows > 0;
  text(ctx, `Salt due ${plan.due}`, X + 10, y + 79, 13, short ? '#ff9d8f' : '#ffffff', 'bold');
  text(ctx, `of ${Math.floor(world.stock.salt)} in store · ${held} columns held`, X + 92, y + 79, 11.5, PALETTE.textDim);
  if (short) text(ctx, `${plan.short} wall${plan.short > 1 ? 's' : ''} unpaid: they break tonight`, X + 10, y + 96, 11.5, '#ff9d8f', 'bold');
  else if (plan.doomed.length) {
    const names = [...new Set(plan.doomed.map((b) => b.def.name))];
    fitText(ctx, `Will drown: ${names.join(', ')}`, X + 10, y + 96, W - 20, 11.5, '#ffb3a8', 'bold');
  } else text(ctx, tide.rows ? 'Nothing of ours stands in its way.' : 'A night to build.', X + 10, y + 96, 11.5, '#8fd694');
  // The nights ahead.
  const cells = 4;
  const cw = (W - 20) / cells;
  for (let i = 0; i < cells; i += 1) {
    const cx = X + 10 + i * cw;
    const cy = y + 104;
    const n = nights[i + 1];
    box(ctx, cx + 1, cy, cw - 3, 40, n ? '#25393f' : '#1f3036', '#0f1a1e', 4);
    if (n) {
      moonGlyph(ctx, cx + 12, cy + 13, n.moon);
      text(ctx, n.rows === 0 ? 'Neap' : n.storm ? (n.rows > 1 ? 'Surge' : 'Storm') : 'Spring', cx + 24, cy + 17, 11, tideColor(n), 'bold');
      text(ctx, n.rows ? `${n.saltPerWall} salt/wall` : 'no salt', cx + 6, cy + 33, 10, PALETTE.textDim);
    } else {
      text(ctx, '?', cx + cw / 2 - 2, cy + 26, 16, '#56707a', 'bold', 'center');
    }
  }
  if (nights.length < 2) text(ctx, 'Build a Tide Clock to read 4 nights ahead', X + W / 2, y + 147, 9.5, '#7f979d', 'italic', 'center');
  tip(ui, X, y, W, 150, 'Every spring tide the sea takes a row from each column no paid wall holds; a storm surge takes two.');
}

function drawTabs(ctx, ui) {
  const y = PANEL.y + 156;
  const tabs = [['colonists', 'Colonists'], ['stores', 'Stores'], ['ledger', 'Ledger']];
  const tw = W / tabs.length;
  tabs.forEach(([id, label], i) => {
    button(ctx, ui, X + i * tw, y, tw - 4, 24, label, () => { ui.tab = id; ui.selected = null; }, { active: ui.tab === id && !ui.selected, size: 12 });
  });
}

function drawRoster(ctx, world, ui, top, bottom) {
  const people = world.colonists;
  const rowH = 25;
  const fit = Math.floor((bottom - top) / rowH);
  text(ctx, `${people.length} colonists`, X + 6, top + 12, 11, PALETTE.textDim, 'bold');
  text(ctx, 'food warm rest spirit', X + W - 6, top + 12, 9, PALETTE.textDim, '', 'right');
  let y = top + 18;
  for (let i = 0; i < Math.min(people.length, fit - 1); i += 1) {
    const p = people[i];
    const look = LOOKS[p.look % LOOKS.length];
    const sel = ui.selected?.kind === 'colonist' && ui.selected.id === p.id;
    box(ctx, X + 2, y, W - 4, rowH - 2, sel ? '#4a5f3a' : i % 2 ? '#22343b' : '#263a41', null, 3);
    ctx.fillStyle = look.shirt;
    ctx.beginPath();
    ctx.arc(X + 12, y + 11, 6, 0, Math.PI * 2);
    ctx.fill();
    fitText(ctx, p.name, X + 22, y + 11, 120, 11.5, '#ffffff', 'bold');
    fitText(ctx, p.activity, X + 22, y + 21, 168, 9.5, p.activity.startsWith('Idle: no') ? '#ff9d8f' : '#bcd0d3');
    text(ctx, TRAITS[p.trait].name, X + 196, y + 11, 9.5, '#f1c453', 'italic', 'right');
    const needs = [p.needs.food, p.needs.warmth, p.needs.rest, p.needs.spirit];
    needs.forEach((v, k) => bar(ctx, X + 202 + k * 30, y + 8, 26, 6, v / 100, needColor(v)));
    if (p.sick) text(ctx, 'sick', X + 202, y + 22, 9, '#7fd08a', 'bold');
    ui.hits.push({ x: X + 2, y, w: W - 4, h: rowH - 2, onClick: () => { ui.selected = { kind: 'colonist', id: p.id }; } });
    y += rowH;
  }
  if (people.length > fit - 1) text(ctx, `+${people.length - fit + 1} more on the map`, X + 8, y + 12, 10, PALETTE.textDim, 'italic');
}

function drawChart(ctx, world, x, y, w, h) {
  box(ctx, x, y, w, h, '#1b2b31', '#0f1a1e', 4);
  const hist = world.history.slice(-30);
  if (hist.length < 2) {
    text(ctx, 'History builds from the first dawn.', x + 8, y + h / 2, 10, PALETTE.textDim, 'italic');
    return;
  }
  const series = [
    { key: 'salt', color: '#ffffff', label: 'salt' },
    { key: 'land', color: '#8fd694', label: 'land' },
    { key: 'pop', color: '#f1c453', label: 'people' },
  ];
  series.forEach((s, k) => {
    const vals = hist.map((d) => d[s.key]);
    const max = Math.max(...vals, 1);
    const min = s.key === 'land' ? Math.min(...vals) - 5 : 0;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    vals.forEach((v, i) => {
      const px = x + 6 + (i / (vals.length - 1)) * (w - 12);
      const py = y + h - 16 - ((v - min) / Math.max(1, max - min)) * (h - 30);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    text(ctx, `${s.label} ${vals[vals.length - 1]}`, x + 8 + k * 92, y + h - 4, 9.5, s.color, 'bold');
  });
  text(ctx, `last ${hist.length} days`, x + w - 6, y + 11, 9, PALETTE.textDim, '', 'right');
}

function drawStores(ctx, world, ui, top, bottom) {
  let y = top + 4;
  const colW = (W - 8) / 2;
  RESOURCES.forEach((r, i) => {
    const cx = X + 4 + (i % 2) * colW;
    const cy = y + Math.floor(i / 2) * 22;
    box(ctx, cx, cy, colW - 4, 20, '#22343b', null, 3);
    drawResourceIcon(ctx, r.id, cx + 12, cy + 10, 15);
    text(ctx, r.name, cx + 24, cy + 14, 11, '#d8e2e4');
    text(ctx, String(Math.floor(world.stock[r.id] ?? 0)), cx + colW - 10, cy + 14, 12, '#ffffff', 'bold', 'right');
  });
  y += Math.ceil(RESOURCES.length / 2) * 22 + 6;
  const cap = storeCapacity(world);
  const held = Object.values(world.stock).reduce((a, b) => a + b, 0);
  text(ctx, `Storage ${Math.floor(held)} / ${cap}`, X + 6, y + 10, 11, '#ffffff', 'bold');
  bar(ctx, X + 130, y + 3, W - 140, 8, held / Math.max(1, cap), held > cap * 0.9 ? '#e0503f' : '#7fb6b4');
  y += 18;
  const days = foodDays(world);
  const homes = world.buildings.filter((b) => b.def.beds && b.progress >= 1).length;
  const cold = seasonOf(world.day).cold;
  const lines = [
    [`Food lasts ${days.toFixed(1)} days`, days < 3 ? '#ff9d8f' : '#d8e2e4'],
    [cold ? `Peat: ${Math.floor(world.stock.peat / Math.max(1, homes * cold))} cold nights in hand` : 'No peat burned in High Sun', '#d8e2e4'],
    [`Salt paid to the sea: ${world.stats.saltToSea}`, '#d8e2e4'],
    [`Tiles lost: ${world.stats.rowsLost} · drowned: ${world.stats.drowned} · reclaimed: ${world.stats.reclaimed}`, '#d8e2e4'],
    [`Settlers came: ${world.stats.arrived} · left: ${world.stats.departed}`, '#d8e2e4'],
  ];
  for (const [s, c] of lines) {
    fitText(ctx, s, X + 6, y + 10, W - 12, 11, c);
    y += 16;
  }
  drawChart(ctx, world, X + 4, y + 2, W - 8, Math.min(110, bottom - y - 4));
}

function wrap(ctx, str, width) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > width && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawLedger(ctx, world, top, bottom) {
  let y = top + 4;
  ctx.font = '11px Georgia, serif';
  for (const entry of world.ledger) {
    const lines = wrap(ctx, entry.text, W - 52).slice(0, 3);
    const h = lines.length * 13 + 6;
    if (y + h > bottom) break;
    box(ctx, X + 2, y, W - 4, h, '#22343b', null, 3);
    text(ctx, `D${entry.day + 1}`, X + 8, y + 13, 10, PALETTE.textDim, 'bold');
    lines.forEach((l, i) => text(ctx, l, X + 40, y + 13 + i * 13, 11, TONE[entry.tone] ?? TONE.info));
    y += h + 3;
  }
}

function drawBuildingCard(ctx, world, ui, b, top) {
  const def = b.def;
  const h = 176;
  box(ctx, X, top, W, h, '#2a3d36', '#0f1a1e');
  text(ctx, def.name, X + 10, top + 20, 16, '#ffffff', 'bold');
  button(ctx, ui, X + W - 26, top + 6, 20, 20, 'x', () => { ui.selected = null; }, { size: 11 });
  fitText(ctx, def.desc, X + 10, top + 37, W - 20, 10.5, '#c9d8cf', 'italic');
  let y = top + 56;
  if (b.progress < 1) {
    const crew = world.colonists.filter((p) => p.site === b.uid).map((p) => p.name.split(' ')[0]);
    text(ctx, `Under construction ${Math.floor(b.progress * 100)}%`, X + 10, y, 12, '#f1c453', 'bold');
    bar(ctx, X + 10, y + 6, W - 20, 8, b.progress, '#f1c453');
    fitText(ctx, crew.length ? `Builders: ${crew.join(', ')}` : 'Waiting for free hands', X + 10, y + 30, W - 20, 11, '#d8e2e4');
  } else if (def.recipe) {
    const ins = Object.entries(def.recipe.in).map(([r, n]) => `${n} ${r}`).join(' + ') || 'nothing';
    const outs = Object.entries(def.recipe.out).map(([r, n]) => `${n} ${r}`).join(' + ') || 'a row of land';
    fitText(ctx, `${ins} → ${outs} every ${def.recipe.hours}h of work`, X + 10, y, W - 20, 11.5, '#ffffff', 'bold');
    bar(ctx, X + 10, y + 7, W - 20, 7, b.cycle / def.recipe.hours, '#7fb6b4');
    const names = b.workers.map((id) => world.colonists.find((p) => p.id === id)?.name.split(' ')[0]).filter(Boolean);
    fitText(ctx, `Hands ${names.length}/${b.wanted}: ${names.join(', ') || 'nobody'}`, X + 10, y + 30, W - 20, 11, '#d8e2e4');
    text(ctx, b.idleReason ? `Idle: ${b.idleReason}` : `Batches made: ${b.made}`, X + 10, y + 46, 11, b.idleReason ? '#ff9d8f' : '#bcd0d3');
    button(ctx, ui, X + 10, y + 58, 96, 22, '- hand', () => { b.wanted = Math.max(0, b.wanted - 1); world.jobsDirty = true; }, { disabled: b.wanted <= 0, size: 11 });
    button(ctx, ui, X + 112, y + 58, 96, 22, '+ hand', () => { b.wanted = Math.min(def.workers, b.wanted + 1); world.jobsDirty = true; }, { disabled: b.wanted >= def.workers, size: 11 });
  } else if (def.place === 'edge' && b.type !== 'lighthouse') {
    const col = b.col;
    const cols = def.w > 1 ? `columns ${col + 1}-${col + def.w}` : `column ${col + 1}`;
    text(ctx, `Holds ${cols} · ${def.saltRate ?? 2} salt a column a row`, X + 10, y, 11.5, '#ffffff', 'bold');
    fitText(ctx, b.paid ? 'Paid each spring tide while salt lasts (nearest the Hall first).' : 'UNKEPT: the sea will take it at the next spring tide.', X + 10, y + 18, W - 20, 10.5, b.paid ? '#d8e2e4' : '#ff9d8f');
    button(ctx, ui, X + 10, y + 30, 150, 24, b.paid ? 'Pay salt: ON' : 'Pay salt: OFF', () => { b.paid = !b.paid; }, { active: b.paid, size: 11 });
  } else if (def.beds) {
    const sleepers = world.colonists.filter((p) => p.home === b.uid).map((p) => p.name.split(' ')[0]);
    text(ctx, `Beds ${sleepers.length}/${def.beds}`, X + 10, y, 12, '#ffffff', 'bold');
    fitText(ctx, sleepers.join(', ') || 'empty', X + 10, y + 18, W - 20, 11, '#d8e2e4');
    if (def.store) text(ctx, `Store: ${def.store}`, X + 10, y + 36, 11, '#d8e2e4');
  } else {
    text(ctx, def.store ? `Holds ${def.store} goods` : 'Standing.', X + 10, y, 12, '#ffffff', 'bold');
  }
  if (b.type !== 'hall') {
    button(ctx, ui, X + W - 96, top + h - 30, 86, 22, 'Demolish', () => { world.demolish(b); ui.selected = null; }, { size: 11, fill: '#5a3530' });
  }
  return top + h + 4;
}

function drawColonistCard(ctx, world, ui, p, top) {
  const h = 176;
  box(ctx, X, top, W, h, '#2a3a44', '#0f1a1e');
  text(ctx, p.name, X + 10, top + 21, 16, '#ffffff', 'bold');
  button(ctx, ui, X + W - 26, top + 6, 20, 20, 'x', () => { ui.selected = null; }, { size: 11 });
  const trait = TRAITS[p.trait];
  text(ctx, `${trait.name}: ${trait.note}`, X + 10, top + 38, 10.5, '#f1c453', 'italic');
  fitText(ctx, p.activity, X + 10, top + 56, W - 20, 12, '#ffffff', 'bold');
  const job = p.job ? world.byId.get(p.job) : null;
  const home = p.home ? world.byId.get(p.home) : null;
  fitText(ctx, `Works: ${job ? job.def.name : 'free hand (builds)'} · Home: ${home ? home.def.name : 'none'}`, X + 10, top + 73, W - 20, 10.5, '#d8e2e4');
  const needs = [['Food', p.needs.food], ['Warmth', p.needs.warmth], ['Rest', p.needs.rest], ['Spirit', p.needs.spirit]];
  needs.forEach(([label, v], i) => {
    const y = top + 86 + i * 15;
    text(ctx, label, X + 10, y + 9, 10.5, '#d8e2e4');
    bar(ctx, X + 64, y + 2, W - 110, 8, v / 100, needColor(v));
    text(ctx, String(Math.round(v)), X + W - 12, y + 10, 10, '#ffffff', 'bold', 'right');
  });
  text(ctx, 'Click a workplace on the map to send them there.', X + 10, top + h - 10, 10, '#9fd3e6', 'italic');
  return top + h + 4;
}

export function drawPanel(ctx, world, ui, plan, nights) {
  ctx.fillStyle = '#16252a';
  ctx.fillRect(PANEL.x - 4, PANEL.y - 4, PANEL.width + 8, PANEL.height + 8);
  drawAlmanac(ctx, world, ui, plan, nights);
  drawTabs(ctx, ui);
  let top = PANEL.y + 184;
  const bottom = PANEL.y + PANEL.height;
  if (ui.selected?.kind === 'building') {
    const b = world.byId.get(ui.selected.id);
    if (b) top = drawBuildingCard(ctx, world, ui, b, top);
    else ui.selected = null;
  } else if (ui.selected?.kind === 'colonist') {
    const p = world.colonists.find((c) => c.id === ui.selected.id);
    if (p) top = drawColonistCard(ctx, world, ui, p, top);
    else ui.selected = null;
  }
  if (ui.tab === 'colonists') drawRoster(ctx, world, ui, top, bottom);
  else if (ui.tab === 'stores') drawStores(ctx, world, ui, top, bottom);
  else drawLedger(ctx, world, top, bottom);
}

export { BUILDING_BY_ID };
