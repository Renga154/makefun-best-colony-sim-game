// The colonists on the map: a small figure in the colonist's own colours, walking, swinging a tool or
// carrying a sack, with a name tag over the head and a glyph for what they are doing.
import { LOOKS } from '../data/colonists.js';
import { drawResourceIcon } from './buildingArt.js';

const TOOL_GLYPH = {
  hammer: 'build', sleep: 'sleep', sick: 'sick', wait: 'wait', sack: 'carry',
};

function drawTool(ctx, tool, swing) {
  ctx.save();
  ctx.rotate(-0.6 + Math.sin(swing) * 0.7);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -9);
  ctx.stroke();
  if (tool === 'saltpan' || tool === 'kelprake' || tool === 'barley') {
    ctx.strokeStyle = tool === 'saltpan' ? '#e9eef0' : '#c9a55a';
    ctx.beginPath();
    ctx.moveTo(-3, -9);
    ctx.lineTo(3, -9);
    ctx.stroke();
  } else if (tool === 'woodcutter' || tool === 'hammer' || tool === 'quarry' || tool === 'smithy' || tool === 'orepit') {
    ctx.fillStyle = '#8a959c';
    ctx.fillRect(-3, -11, 6, 3);
  } else if (tool === 'peatcut') {
    ctx.fillStyle = '#8a959c';
    ctx.fillRect(-2, -12, 4, 4);
  } else if (tool === 'weir') {
    ctx.strokeStyle = '#d8c79a';
    ctx.beginPath();
    ctx.arc(0, -10, 3, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/** One colonist at pixel (px, py), the middle of their feet. */
export function drawColonist(ctx, person, px, py, t, options = {}) {
  const look = LOOKS[person.look % LOOKS.length];
  const walking = person.path && person.path.length > 0;
  const step = walking ? Math.sin(t * 14 + person.id) : 0;
  const sleeping = person.tool === 'sleep' || person.tool === 'sick';
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (sleeping && options.showSleepers === false) {
    ctx.restore();
    return;
  }
  // legs
  ctx.strokeStyle = '#3a3530';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -5);
  ctx.lineTo(-2 + step * 2, 0);
  ctx.moveTo(2, -5);
  ctx.lineTo(2 - step * 2, 0);
  ctx.stroke();
  // body
  ctx.fillStyle = look.shirt;
  ctx.strokeStyle = '#1d2a2f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-4.5, -13, 9, 9, 3);
  ctx.fill();
  ctx.stroke();
  // head
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(0, -16, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(0, -17, 3.6, Math.PI, Math.PI * 2);
  ctx.fill();
  if (person.carrying) {
    ctx.fillStyle = '#c9b17a';
    ctx.strokeStyle = '#5a4a2a';
    ctx.beginPath();
    ctx.ellipse(person.facing * 5, -14, 4.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (person.tool && !TOOL_GLYPH[person.tool]) {
    ctx.save();
    ctx.translate(person.facing * 5, -10);
    drawTool(ctx, person.tool, person.workAnim);
    ctx.restore();
  } else if (person.tool === 'hammer') {
    ctx.save();
    ctx.translate(person.facing * 5, -10);
    drawTool(ctx, 'hammer', person.workAnim * 1.5);
    ctx.restore();
  }
  ctx.restore();
}

/** The name tag, drawn in a second pass so tags sit over every building. */
export function drawNameTag(ctx, person, px, py, selected) {
  const first = person.name.split(' ')[0];
  ctx.font = 'bold 10px Georgia, serif';
  const w = ctx.measureText(first).width + 8;
  const y = py - 31;
  ctx.fillStyle = selected ? '#f1c453' : 'rgba(22,34,38,0.82)';
  ctx.beginPath();
  ctx.roundRect(px - w / 2, y, w, 12, 4);
  ctx.fill();
  ctx.fillStyle = selected ? '#1d2a2f' : '#f4efe2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(first, px, y + 6.5);
  const glyph = TOOL_GLYPH[person.tool];
  const gx = px + w / 2 + 6;
  const gy = y + 6;
  if (person.carrying) {
    drawResourceIcon(ctx, person.carrying.res, gx, gy, 11);
  } else if (glyph === 'sleep') {
    ctx.fillStyle = '#cfe3ff';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.fillText('z', gx - 1, gy + 1);
    ctx.fillText('z', gx + 3, gy - 3);
  } else if (glyph === 'sick') {
    ctx.fillStyle = '#7fd08a';
    ctx.beginPath();
    ctx.arc(gx, gy, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'wait' && person.activity.startsWith('Idle: no')) {
    ctx.fillStyle = '#d23b2f';
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.fillText('!', gx, gy + 1);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
