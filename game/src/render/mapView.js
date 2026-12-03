// The map panel: ground, water, tonight's tide drawn onto the coast (the tiles the sea will take hatched
// red, a dashed line where the new shore will be, each paid wall's salt), buildings in depth order,
// colonists with name tags, splashes and drownings, the night, and the build ghost under the mouse.
import { DAWN, DUSK, MAP, PALETTE, TILE } from '../config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { seasonOf } from '../sim/almanac.js';
import { placementProblem } from '../sim/structures.js';
import { drawBuilding } from './buildingArt.js';
import { drawColonist, drawNameTag } from './colonistArt.js';
import { drawWater, groundKey, paintGround } from './terrain.js';

let ground = null;
let groundSig = '';

function ensureGround(world, season) {
  const sig = groundKey(world, season);
  if (ground && sig === groundSig) return ground;
  if (!ground) {
    ground = document.createElement('canvas');
    ground.width = MAP.width;
    ground.height = MAP.height;
  }
  paintGround(ground, world, season);
  groundSig = sig;
  return ground;
}

/** How dark the map is at this hour: 0 by day, 0.6 at midnight. */
export function darkness(hour) {
  if (hour >= DAWN + 1 && hour < DUSK - 1.5) return 0;
  if (hour >= DUSK - 1.5 && hour < DUSK + 2) return ((hour - (DUSK - 1.5)) / 3.5) * 0.6;
  if (hour >= DAWN - 2 && hour < DAWN + 1) return (1 - (hour - (DAWN - 2)) / 3) * 0.6;
  return 0.6;
}

/** Rain, snow and sea fog over the whole map, from the day's weather. */
function drawWeather(ctx, world, t) {
  const kind = world.weather;
  if (kind === 'rain' || kind === 'gale') {
    const slant = kind === 'gale' ? 9 : 4;
    ctx.strokeStyle = 'rgba(205,228,242,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 260; i += 1) {
      const x = MAP.x + ((i * 97.3 + t * (80 + slant * 20)) % MAP.width);
      const y = MAP.y + ((i * 53.7 + t * 420) % MAP.height);
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant, y + 12);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,60,80,0.12)';
    ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  } else if (kind === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 200; i += 1) {
      const x = MAP.x + ((i * 71.9 + Math.sin(t + i) * 12 + t * 14) % MAP.width);
      const y = MAP.y + ((i * 43.1 + t * 40) % MAP.height);
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'fog') {
    const g = ctx.createLinearGradient(0, MAP.y + MAP.height, 0, MAP.y);
    g.addColorStop(0, 'rgba(225,232,234,0.42)');
    g.addColorStop(1, 'rgba(225,232,234,0.05)');
    ctx.fillStyle = g;
    ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  }
}

function hatch(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(210,59,47,0.34)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let k = -h; k < w; k += 7) {
    ctx.beginPath();
    ctx.moveTo(x + k, y + h);
    ctx.lineTo(x + k + h, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Tonight's tide on the map: what will go, where the shore will be, and which walls are paid. */
/** The banner on the open sea: tonight's tide in words, so the rule reads even in a still frame. */
function drawSeaBanner(ctx, world, plan) {
  const tide = plan.tide;
  const label = tide.rows === 0
    ? `TONIGHT · ${tide.kind.toUpperCase()} · the sea rests`
    : `TONIGHT · ${tide.kind.toUpperCase()} · the sea takes every hatched tile`;
  ctx.font = 'bold 14px Georgia, serif';
  const w = ctx.measureText(label).width + 28;
  const x = MAP.x + MAP.width / 2 - w / 2 + 90;
  const y = MAP.y + MAP.height - 36;
  ctx.fillStyle = tide.rows ? 'rgba(120,28,22,0.88)' : 'rgba(24,70,60,0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 18);
  ctx.textAlign = 'left';
}

function drawTideForecast(ctx, world, plan, t) {
  const tide = plan.tide;
  if (tide.rows === 0) return;
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  for (const col of plan.open) {
    const shore = world.shore[col];
    const x = MAP.x + col * TILE;
    const top = Math.max(0, shore - tide.rows);
    hatch(ctx, x, MAP.y + top * TILE, TILE, (shore - top) * TILE, `rgba(170,30,22,${0.8 * pulse})`);
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x, MAP.y + top * TILE);
    ctx.lineTo(x + TILE, MAP.y + top * TILE);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const w of plan.walls) {
    const x = MAP.x + w.col * TILE + TILE / 2;
    const y = MAP.y + w.b.row * TILE - 4;
    ctx.fillStyle = w.pays ? 'rgba(255,255,255,0.92)' : PALETTE.danger;
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 8, 18, 12, 4);
    ctx.fill();
    ctx.fillStyle = w.pays ? PALETTE.ink : '#fff';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(w.pays ? `${w.cost}` : '!', x, y + 1);
    ctx.textAlign = 'left';
  }
}

function drawFx(ctx, world, t) {
  for (const f of world.fx) {
    const a = Math.max(0, 1 - f.age / 6);
    if (f.kind === 'surge') {
      const x = MAP.x + f.col * TILE + TILE / 2;
      const y = MAP.y + f.row * TILE + TILE / 2;
      ctx.strokeStyle = `rgba(233,246,242,${a})`;
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k += 1) {
        ctx.beginPath();
        ctx.arc(x, y, 4 + ((f.age * 6 + k * 5) % 16), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (f.kind === 'drown') {
      const x = MAP.x + f.col * TILE;
      const y = MAP.y + f.row * TILE;
      ctx.globalAlpha = a;
      drawBuilding(ctx, BUILDING_BY_ID[f.type], x, y, { drowned: true, t });
      ctx.globalAlpha = 1;
    }
  }
}

function drawNight(ctx, world, dark) {
  if (dark <= 0) return;
  ctx.fillStyle = `rgba(14,24,48,${dark})`;
  ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.buildings) {
    if (b.progress < 1) continue;
    const lit = b.def.beds || b.type === 'lighthouse' || b.type === 'alehouse' || b.type === 'chapel' || b.type === 'smithy';
    if (!lit) continue;
    const cx = MAP.x + (b.col + b.def.w / 2) * TILE;
    const cy = MAP.y + (b.row + b.def.h / 2) * TILE;
    const r = b.type === 'lighthouse' ? 120 : 34 + b.def.w * 8;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(255,190,90,${dark * 0.55})`);
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
}

function drawGhost(ctx, world, ui) {
  if (!ui.buildType || !ui.hover) return;
  const def = BUILDING_BY_ID[ui.buildType];
  const col = ui.hover.col - Math.floor((def.w - 1) / 2);
  const row = ui.hover.row - (def.h - 1);
  const problem = placementProblem(world, def, col, row);
  const x = MAP.x + col * TILE;
  const y = MAP.y + row * TILE;
  ctx.globalAlpha = 0.72;
  drawBuilding(ctx, def, x, y, { progress: 1, season: seasonOf(world.day).id });
  ctx.globalAlpha = 1;
  ctx.fillStyle = problem ? 'rgba(210,59,47,0.35)' : 'rgba(62,142,90,0.35)';
  ctx.fillRect(x, y, def.w * TILE, def.h * TILE);
  ctx.strokeStyle = problem ? PALETTE.danger : '#7be08f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, def.w * TILE - 2, def.h * TILE - 2);
  ui.ghost = { col, row, problem };
  const label = problem ?? `Place ${def.name}`;
  ctx.font = 'bold 12px Georgia, serif';
  const w = ctx.measureText(label).width + 12;
  const lx = Math.min(MAP.x + MAP.width - w - 4, Math.max(MAP.x + 4, x + (def.w * TILE) / 2 - w / 2));
  const ly = Math.max(MAP.y + 4, y - 22);
  ctx.fillStyle = problem ? PALETTE.danger : PALETTE.ok;
  ctx.beginPath();
  ctx.roundRect(lx, ly, w, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, lx + 6, ly + 13);
}

/** Paint the whole map panel. `plan` is tonight's planTide. */
export function drawMap(ctx, world, ui, plan, t) {
  const season = seasonOf(world.day).id;
  ctx.save();
  ctx.beginPath();
  ctx.rect(MAP.x, MAP.y, MAP.width, MAP.height);
  ctx.clip();
  ctx.drawImage(ensureGround(world, season), MAP.x, MAP.y);
  drawWater(ctx, world, t);
  if (ui.showTide) drawTideForecast(ctx, world, plan, t);
  const dark = darkness(world.hour);
  const unpaid = new Set(plan.walls.filter((w) => !w.pays && plan.tide.rows > 0).map((w) => w.b.uid));
  const order = [...world.buildings].sort((a, z) => a.row + a.def.h - (z.row + z.def.h));
  for (const b of order) {
    const working = b.workers.some((id) => {
      const p = world.colonists.find((c) => c.id === id);
      return p && p.tool === b.type;
    });
    drawBuilding(ctx, b.def, MAP.x + b.col * TILE, MAP.y + b.row * TILE, {
      progress: b.progress, season, night: dark / 0.6, t, working: working || (b.def.beds && dark > 0.2), unpaid: unpaid.has(b.uid),
    });
    if (b.progress < 1) {
      const x = MAP.x + b.col * TILE;
      const y = MAP.y + (b.row + b.def.h) * TILE - 5;
      ctx.fillStyle = 'rgba(20,30,35,0.75)';
      ctx.fillRect(x + 2, y, b.def.w * TILE - 4, 4);
      ctx.fillStyle = '#f1c453';
      ctx.fillRect(x + 2, y, (b.def.w * TILE - 4) * b.progress, 4);
    }
  }
  drawFx(ctx, world, t);
  const people = [...world.colonists].sort((a, z) => a.y - z.y);
  for (const p of people) {
    if (p.tool === 'sleep' && dark > 0.3) continue;
    drawColonist(ctx, p, MAP.x + p.x * TILE, MAP.y + p.y * TILE + 6, t);
  }
  drawWeather(ctx, world, t);
  drawNight(ctx, world, dark);
  for (const p of people) {
    if ((p.tool === 'sleep' || p.tool === 'sick') && dark > 0.3) continue;
    drawNameTag(ctx, p, MAP.x + p.x * TILE, MAP.y + p.y * TILE + 6, ui.selected?.kind === 'colonist' && ui.selected.id === p.id);
  }
  if (ui.selected?.kind === 'building') {
    const b = world.byId.get(ui.selected.id);
    if (b) {
      ctx.strokeStyle = '#f1c453';
      ctx.lineWidth = 3;
      ctx.strokeRect(MAP.x + b.col * TILE - 2, MAP.y + b.row * TILE - 2, b.def.w * TILE + 4, b.def.h * TILE + 4);
    }
  }
  if (ui.hover && !ui.buildType) {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(MAP.x + ui.hover.col * TILE + 0.5, MAP.y + ui.hover.row * TILE + 0.5, TILE - 1, TILE - 1);
  }
  if (ui.showTide) drawSeaBanner(ctx, world, plan);
  drawGhost(ctx, world, ui);
  ctx.restore();
  ctx.strokeStyle = '#0f1a1e';
  ctx.lineWidth = 2;
  ctx.strokeRect(MAP.x - 1, MAP.y - 1, MAP.width + 2, MAP.height + 2);
}
