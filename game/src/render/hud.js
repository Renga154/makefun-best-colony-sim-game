// The top bar: the colony's name and its one rule, every resource with its count, the date, the hour,
// the weather, the headcount and the speed buttons.
import { PALETTE, SPEEDS, VIEW } from '../config.js';
import { RESOURCES } from '../data/buildings.js';
import { WEATHER, dateLabel, seasonOf } from '../sim/almanac.js';
import { foodDays } from '../sim/needs.js';
import { bedCount } from '../sim/world.js';
import { drawResourceIcon } from './buildingArt.js';
import { button, text, tip } from './widgets.js';

const SPEED_LABELS = ['II', '1x', '2x', '4x', '8x'];

function clock(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60 / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function weatherGlyph(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'sun' || kind === 'frost') {
    ctx.fillStyle = kind === 'sun' ? '#f6c544' : '#bfe3f5';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = kind === 'gale' ? '#8d9aa3' : '#d9e2e6';
    ctx.beginPath();
    ctx.arc(-4, 0, 5, 0, Math.PI * 2);
    ctx.arc(3, -2, 6, 0, Math.PI * 2);
    ctx.arc(8, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    if (kind === 'rain' || kind === 'gale') {
      ctx.strokeStyle = '#7fb6d8';
      ctx.lineWidth = 1.5;
      for (let k = -1; k < 2; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 5, 6);
        ctx.lineTo(k * 5 - 2, 11);
        ctx.stroke();
      }
    }
    if (kind === 'snow') {
      ctx.fillStyle = '#fff';
      for (let k = -1; k < 2; k += 1) ctx.fillRect(k * 5 - 1, 8, 2, 2);
    }
    if (kind === 'fog') {
      ctx.fillStyle = 'rgba(230,235,238,0.8)';
      ctx.fillRect(-10, 6, 20, 2);
    }
  }
  ctx.restore();
}

/** Counts that are short show red: salt below what the walls want, food under 3 days, peat on a cold night. */
function isShort(world, id) {
  const s = world.stock[id] ?? 0;
  if (id === 'salt') return s < world.saltWanted / 2;
  if (id === 'peat') return seasonOf(world.day).cold > 0 && s < 10;
  if (id === 'fish' || id === 'bread' || id === 'preserves' || id === 'grain') return foodDays(world) < 3;
  return false;
}

export function drawTopBar(ctx, world, ui) {
  const g = ctx.createLinearGradient(0, 0, 0, 56);
  g.addColorStop(0, '#2b434b');
  g.addColorStop(1, '#1c2e34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, 56);
  ctx.fillStyle = '#0f1a1e';
  ctx.fillRect(0, 54, VIEW.width, 2);
  text(ctx, 'SALTMARROW', 12, 30, 27, '#ffffff', 'bold');
  text(ctx, 'The sea takes a row every night,', 13, 43, 10.5, '#f1c453', 'italic');
  text(ctx, 'unless the wall is paid in salt.', 13, 53, 10.5, '#f1c453', 'italic');
  let x = 236;
  const step = 45;
  for (const r of RESOURCES) {
    const short = isShort(world, r.id);
    if (short) {
      ctx.fillStyle = 'rgba(210,59,47,0.35)';
      ctx.beginPath();
      ctx.roundRect(x - 1, 6, step - 2, 42, 5);
      ctx.fill();
    }
    drawResourceIcon(ctx, r.id, x + step / 2 - 1, 18, 19);
    text(ctx, String(Math.floor(world.stock[r.id] ?? 0)), x + step / 2 - 1, 44, 14, short ? '#ffb3a8' : '#ffffff', 'bold', 'center');
    tip(ui, x, 4, step - 2, 46, `${r.name}: ${Math.floor(world.stock[r.id] ?? 0)}`);
    x += step;
  }
  const dx = 918;
  text(ctx, dateLabel(world.day), dx, 19, 14, '#ffffff', 'bold');
  ctx.save();
  ctx.translate(dx + 9, 32);
  ctx.scale(0.7, 0.7);
  weatherGlyph(ctx, world.weather, 0, 0);
  ctx.restore();
  text(ctx, `${clock(world.hour)} · ${WEATHER[world.weather].name}`, dx + 22, 36, 12, '#d6e2e4');
  const beds = bedCount(world);
  text(ctx, `${world.colonists.length} people · ${beds} beds`, dx, 51, 11, world.colonists.length > beds ? '#ffb3a8' : PALETTE.textDim);
  let sx = 1112;
  SPEEDS.forEach((s, i) => {
    button(ctx, ui, sx, 14, 30, 26, SPEED_LABELS[i], () => { ui.speed = i; }, { active: ui.speed === i, size: 11, tip: i === 0 ? 'Pause (Space)' : `Speed ${s}x (key ${i})` });
    sx += 32;
  });
}
