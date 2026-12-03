// Small drawing helpers shared by the panels: text, boxes, bars and buttons. A button registers its
// rectangle and action in ui.hits while it is drawn, so what is clickable is always what is on screen.
import { PALETTE } from '../config.js';

export const FONT = 'Georgia, "Times New Roman", serif';

export function text(ctx, str, x, y, size = 12, color = PALETTE.text, weight = '', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

/** Text cut with an ellipsis to fit `width`. */
export function fitText(ctx, str, x, y, width, size = 12, color = PALETTE.text, weight = '') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  let s = str;
  if (ctx.measureText(s).width > width) {
    while (s.length > 1 && ctx.measureText(`${s}…`).width > width) s = s.slice(0, -1);
    s = `${s}…`;
  }
  text(ctx, s, x, y, size, color, weight);
}

export function box(ctx, x, y, w, h, fill = PALETTE.panel, stroke = '#0f1a1e', radius = 6) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function bar(ctx, x, y, w, h, value, color, back = 'rgba(0,0,0,0.35)') {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, value)) * w, h);
}

/** Colour for a 0..100 need: green, amber, red. */
export function needColor(v) {
  if (v >= 60) return '#6cc070';
  if (v >= 35) return '#e0a83a';
  return '#e0503f';
}

export function button(ctx, ui, x, y, w, h, label, onClick, options = {}) {
  const hover = ui.mouse && ui.mouse.x >= x && ui.mouse.x < x + w && ui.mouse.y >= y && ui.mouse.y < y + h;
  const active = options.active;
  const fill = options.disabled ? '#3a4a50' : active ? '#f1c453' : hover ? '#4d6b75' : options.fill ?? PALETTE.panelLight;
  box(ctx, x, y, w, h, fill, '#0f1a1e', options.radius ?? 5);
  if (label) {
    text(ctx, label, x + w / 2, y + h / 2 + (options.size ?? 12) * 0.36, options.size ?? 12, active ? PALETTE.ink : options.disabled ? '#8a9a9e' : PALETTE.text, 'bold', 'center');
  }
  if (onClick && !options.disabled) ui.hits.push({ x, y, w, h, onClick, tip: options.tip });
  else if (options.tip) ui.hits.push({ x, y, w, h, onClick: null, tip: options.tip });
  return hover;
}

/** A region with a tooltip only. */
export function tip(ui, x, y, w, h, tipText) {
  ui.hits.push({ x, y, w, h, onClick: null, tip: tipText });
}
