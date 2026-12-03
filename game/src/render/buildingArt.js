// The look of every building, resource and build category of Saltmarrow, drawn with plain Canvas 2D shapes.
// No images and no fonts: each building is one small function that draws into its own footprint
// (def.w x def.h tiles of 32 px, top-left at 0,0), seen from above with a slight tilt, so roofs are seen
// from the top and a strip of front wall shows at the bottom. A dispatch table maps building ids to them.
// The shared wrappers add the construction site, the drowned ruin and the season's snow.

import { TILE } from '../config.js';

const INK = '#1d2a2f';
const TAU = Math.PI * 2;

/** The hamlet's palette: rust, slate and thatch roofs, whitewash and tar walls, grey stone, sea glass. */
const C = {
  white: '#f1ece0', whiteD: '#cfc4ac',
  timber: '#a8774a', timberD: '#7a5332', timberL: '#c99c68',
  stone: '#aeada1', stoneD: '#82817a', stoneL: '#c9c8bd', stoneDD: '#62615a',
  tarWall: '#3d3833', tarLine: '#57504a',
  door: '#5b3d27', glass: '#36505c', lit: '#ffd27a',
  snow: '#f6fafc',
  flat: '#cfe9e3', water: '#5e9fb0', waterD: '#2f6f86', foam: '#e9f6f2',
  soil: '#7a5a3a', soilD: '#5a4128',
  iron: '#3b4146', ironL: '#69737b', ember: '#ff8a2a', fire: '#ffd04a',
  gold: '#e8c45a', goldD: '#c49a32', goldL: '#f6df8e',
  sack: '#dcc58f', sackD: '#b49c62',
  red: '#d23b2f',
};

/** Roof palettes: [base, shade/ridge, lit north slope], plus the texture drawn on them. */
const ROOF = {
  rust: { pal: ['#b5523b', '#86392a', '#cd6c52'], tex: 'tiles' },
  slate: { pal: ['#55687a', '#3e4d5c', '#71879a'], tex: 'slate' },
  thatch: { pal: ['#c9a35a', '#9c7a3a', '#dcbd7c'], tex: 'thatch' },
  shingle: { pal: ['#8c6a46', '#664b31', '#a7835a'], tex: 'tiles' },
  tar: { pal: ['#3a3531', '#24201d', '#514841'], tex: 'tiles' },
  herb: { pal: ['#5d8f74', '#416a55', '#79ab8e'], tex: 'slate' },
  barn: { pal: ['#6f6a62', '#4f4b45', '#8a857b'], tex: 'tiles' },
};

// ---------------------------------------------------------------------------------------------------
// Primitive helpers. Fills are flat; every shape gets a 1 px ink outline unless stroke is null.

function R(ctx, x, y, w, h, fill, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}

function paint(ctx, fill, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function poly(ctx, pts, fill, stroke = INK) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  paint(ctx, fill, stroke);
}

function ell(ctx, x, y, rx, ry, fill, stroke = INK) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  paint(ctx, fill, stroke);
}

function circ(ctx, x, y, r, fill, stroke = INK) { ell(ctx, x, y, r, r, fill, stroke); }

function line(ctx, pts, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  const w0 = ctx.lineWidth;
  ctx.lineWidth = width * w0;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.lineWidth = w0;
}

/** A thick line with an ink outline (poles, handles, fences). */
function beam(ctx, pts, color, width = 2) {
  line(ctx, pts, INK, width + 2);
  line(ctx, pts, color, width);
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shadow(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,28,30,0.22)';
  ctx.fillRect(x + 2, y + 3, w, h);
}

const snowy = (o) => o.season === 'rime';
const isNight = (o) => (o.night || 0) > 0.4;

/** A small four-point glint. */
function star(ctx, x, y, s, fill = '#ffffff') {
  poly(ctx, [x, y - s, x + s * 0.28, y - s * 0.28, x + s, y, x + s * 0.28, y + s * 0.28,
    x, y + s, x - s * 0.28, y + s * 0.28, x - s, y, x - s * 0.28, y - s * 0.28], fill, null);
}

/** Puffs of smoke or steam rising from (x, y), looping over time t. */
function smoke(ctx, x, y, t = 0, col = '#eef2f0', n = 3, scale = 1) {
  const a0 = ctx.globalAlpha;
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.42 + i / n) % 1;
    ctx.globalAlpha = a0 * 0.75 * (1 - ph);
    ctx.beginPath();
    ctx.arc(x + Math.sin(ph * 5 + i) * 1.5 + ph * 6 * scale, y - 2 - ph * 16 * scale, (1.8 + ph * 3.4) * scale, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = a0;
}

// ---------------------------------------------------------------------------------------------------
// Building parts.

function roofTexture(ctx, x, y, w, h, col, tex) {
  if (h < 3) return;
  ctx.strokeStyle = col;
  ctx.beginPath();
  if (tex === 'thatch') {
    for (let i = x + 2; i < x + w - 1; i += 3) {
      ctx.moveTo(i + 0.5, y + 1);
      ctx.lineTo(i + 0.5, y + h - 1 - ((i * 5) % 3));
    }
  } else {
    for (let yy = y + 3; yy < y + h - 1; yy += 3) {
      ctx.moveTo(x + 1, yy + 0.5);
      ctx.lineTo(x + w - 1, yy + 0.5);
      if (tex === 'slate') {
        const off = ((yy / 3) | 0) % 2 ? 3 : 0;
        for (let i = x + 2 + off; i < x + w - 1; i += 6) { ctx.moveTo(i + 0.5, yy - 2); ctx.lineTo(i + 0.5, yy); }
      }
    }
  }
  ctx.stroke();
}

/** Snow lying on a roof area, with a few drips over the eave below. */
function snowCap(ctx, x, y, w, h) {
  ctx.fillStyle = C.snow;
  ctx.fillRect(x, y, w, h);
  for (let i = x + 2; i < x + w - 3; i += 6) ctx.fillRect(i, y + h, 3, 1 + ((i * 7) % 3));
}

/** A gable roof with an east-west ridge: a short lit north slope and a longer south slope. */
function gableRoof(ctx, x, y, w, h, kind, o) {
  const { pal, tex } = ROOF[kind];
  const n = Math.max(3, Math.round(h * 0.4));
  R(ctx, x, y, w, n, pal[2], null);
  R(ctx, x, y + n, w, h - n, pal[0], null);
  roofTexture(ctx, x, y, w, n, pal[0], tex);
  roofTexture(ctx, x, y + n, w, h - n, pal[1], tex);
  if (snowy(o)) snowCap(ctx, x, y, w, n + 2);
  R(ctx, x, y + n - 1, w, 2, pal[1], null);
  R(ctx, x, y, w, h, null);
}

/** A hipped roof: the ridge stops short of both ends, with sloped triangles east and west. */
function hipRoof(ctx, x, y, w, h, kind, o) {
  const { pal, tex } = ROOF[kind];
  const ry = y + Math.round(h * 0.42);
  const inset = Math.round(h * 0.55);
  poly(ctx, [x, y, x + w, y, x + w - inset, ry, x + inset, ry], snowy(o) ? C.snow : pal[2], null);
  poly(ctx, [x, y + h, x + inset, ry, x + w - inset, ry, x + w, y + h], pal[0], null);
  ctx.save();
  ctx.clip();
  roofTexture(ctx, x, ry, w, y + h - ry, pal[1], tex);
  ctx.restore();
  poly(ctx, [x, y, x + inset, ry, x, y + h], pal[1], null);
  poly(ctx, [x + w, y, x + w - inset, ry, x + w, y + h], pal[1], null);
  line(ctx, [x, y, x + inset, ry, x + w - inset, ry, x + w, y], INK);
  line(ctx, [x, y + h, x + inset, ry], INK);
  line(ctx, [x + w, y + h, x + w - inset, ry], INK);
  R(ctx, x, y, w, h, null);
}

/** A front wall strip with a plinth and an eave shadow; optional vertical planks. */
function wall(ctx, x, y, w, h, col, dark, planks = false) {
  R(ctx, x, y, w, h, col, null);
  ctx.fillStyle = dark;
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y, w, 2);
  if (planks) {
    ctx.strokeStyle = dark;
    ctx.beginPath();
    for (let i = x + 4; i < x + w - 1; i += 4) { ctx.moveTo(i + 0.5, y + 2); ctx.lineTo(i + 0.5, y + h - 2); }
    ctx.stroke();
  }
  R(ctx, x, y, w, h, null);
}

/** Walls plus a gable roof; returns the y of the wall strip. */
function house(ctx, x, y, w, h, wh, roof, wallCol, wallDark, o, planks = false) {
  shadow(ctx, x, y, w, h);
  wall(ctx, x, y + h - wh, w, wh, wallCol, wallDark, planks);
  gableRoof(ctx, x - 1, y, w + 2, h - wh + 1, roof, o);
  return y + h - wh;
}

/** A window; glows warm at night when canLight. */
function win(ctx, x, y, w, h, o, canLight = false) {
  const lit = canLight && isNight(o);
  if (lit) ell(ctx, x + w / 2, y + h / 2, w + 3, h + 2, 'rgba(255,190,90,0.35)', null);
  R(ctx, x, y, w, h, lit ? C.lit : C.glass);
  if (!lit && h > 2) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x + 1, y + 1, 1, h - 2); }
}

function door(ctx, x, y, w, h, col = C.door) {
  R(ctx, x, y, w, h, col);
  ctx.fillStyle = '#e0c070';
  ctx.fillRect(x + w - 3, y + (h >> 1), 1, 1);
}

function chimney(ctx, x, y, w, h, o, col = C.stone) {
  R(ctx, x, y, w, h, col);
  R(ctx, x + 1, y + 1, w - 2, 2, '#2a2a28', null);
  if (snowy(o)) R(ctx, x, y, w, 1, C.snow, null);
  if (o.working) smoke(ctx, x + w / 2, y, o.t);
}

function fish(ctx, x, y, len, ang, col = '#c9dbe2') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  poly(ctx, [len * 0.22, 0, len * 0.5, -len * 0.22, len * 0.5, len * 0.22], col);
  ell(ctx, -len * 0.06, 0, len * 0.34, len * 0.17, col);
  ctx.fillStyle = INK;
  ctx.fillRect(-len * 0.27, -len * 0.06, 1, 1);
  ctx.restore();
}

function stook(ctx, x, y, s) {
  poly(ctx, [x - s * 0.22, y - s * 0.05, x + s * 0.22, y - s * 0.05, x + s * 0.34, y + s * 0.5, x - s * 0.34, y + s * 0.5], '#d6b04c');
  ell(ctx, x, y - s * 0.24, s * 0.4, s * 0.26, C.gold);
  line(ctx, [x - s * 0.2, y - s * 0.3, x - s * 0.08, y - s * 0.1, x, y - s * 0.4, x + s * 0.08, y - s * 0.1, x + s * 0.2, y - s * 0.3], C.goldD);
  R(ctx, x - s * 0.24, y + s * 0.04, s * 0.48, 2, '#8a6a2a', null);
}

function crate(ctx, x, y, s) {
  R(ctx, x, y, s, s, C.timberL);
  line(ctx, [x + 1.5, y + 1.5, x + s - 1.5, y + s - 1.5], C.timberD);
  line(ctx, [x + s - 1.5, y + 1.5, x + 1.5, y + s - 1.5], C.timberD);
}

function sack(ctx, x, y, s) {
  ell(ctx, x, y, s * 0.5, s * 0.42, C.sack);
  ell(ctx, x, y - s * 0.42, s * 0.18, s * 0.1, C.sackD);
}

function barrel(ctx, x, y, r) {
  circ(ctx, x, y, r, C.timber);
  circ(ctx, x, y, r - 2, C.timberL, C.timberD);
  circ(ctx, x, y, r * 0.3, null, C.timberD);
}

// ---------------------------------------------------------------------------------------------------
// Coast.

function drawSeawall(ctx, w, h, o) {
  R(ctx, 0, 3, 32, 18, C.stoneL);
  ctx.strokeStyle = C.stoneD;
  ctx.beginPath();
  for (const yy of [9, 15]) { ctx.moveTo(1, yy + 0.5); ctx.lineTo(31, yy + 0.5); }
  for (const [xx, y0] of [[9, 3], [21, 3], [4, 9], [15, 9], [27, 9], [10, 15], [22, 15]]) { ctx.moveTo(xx + 0.5, y0 + 1); ctx.lineTo(xx + 0.5, y0 + 6); }
  ctx.stroke();
  // white salt crust on the top and in the joints
  ctx.fillStyle = '#ffffff';
  for (const [x, y, bw, bh] of [[1, 3, 6, 3], [8, 4, 8, 2], [18, 3, 5, 3], [25, 4, 6, 2], [4, 11, 3, 2], [20, 12, 5, 2], [12, 17, 4, 2], [27, 17, 3, 2]]) ctx.fillRect(x, y, bw, bh);
  // the south face, heavy blocks
  R(ctx, 0, 21, 32, 8, C.stoneD);
  ctx.strokeStyle = C.stoneDD;
  ctx.beginPath();
  ctx.moveTo(1, 25.5); ctx.lineTo(31, 25.5);
  for (const [xx, y0] of [[6, 21], [15, 21], [24, 21], [10, 25], [20, 25], [28, 25]]) { ctx.moveTo(xx + 0.5, y0 + 1); ctx.lineTo(xx + 0.5, y0 + 4); }
  ctx.stroke();
  // wave-break toe: foam curling against the south foot
  const sway = Math.sin((o.t || 0) * 2) * 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(4 + i * 8 + sway, 31, 4, Math.PI, TAU);
    paint(ctx, C.foam, '#6fb3bf');
  }
  if (snowy(o)) wallSnow(ctx, 0, 3, 32);
  if (o.unpaid) unpaidWall(ctx, 0, 3, 32, 26);
}

/** Rime snow along the top of a wall, leaving the white salt crust visible as a bluish-white edge. */
function wallSnow(ctx, x, y, w) {
  ctx.fillStyle = C.snow;
  ctx.fillRect(x, y, w, 3);
  for (let i = x + 1; i < x + w - 3; i += 5) ctx.fillRect(i, y + 3, 3, 1 + ((i * 7) % 3));
  ctx.fillStyle = '#c9dbe6';
  ctx.fillRect(x, y + 3, w, 1);
}

/** The unpaid-wall warning: red tint, cracks every 16 px and a red outline. */
function unpaidWall(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(210,59,47,0.42)';
  ctx.fillRect(x, y, w, h);
  for (let cx = x; cx < x + w; cx += 32) {
    line(ctx, [cx + 9, y, cx + 13, y + 6, cx + 10, y + 11, cx + 15, y + 17, cx + 12, y + h - 1], INK, 1.6);
    line(ctx, [cx + 24, y + 1, cx + 21, y + 8, cx + 25, y + 14, cx + 22, y + 20], INK, 1.6);
    line(ctx, [cx + 13, y + 6, cx + 17, y + 8], INK, 1);
  }
  const w0 = ctx.lineWidth;
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.red;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.lineWidth = w0;
}

function drawSaltPan(ctx, w, h, o) {
  R(ctx, 1, 1, 30, 30, C.timber);
  R(ctx, 3, 3, 26, 26, '#a9d6d0', null);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const x = 3 + i * 9, y = 3 + j * 9;
      R(ctx, x, y, 8, 8, '#ffffff', null);
      poly(ctx, [x + 8, y + 2, x + 8, y + 8, x + 2, y + 8], '#dbecef', null);
      ctx.fillStyle = '#c3dde2';
      ctx.fillRect(x + 2, y + 2, 2, 1);
    }
  }
  R(ctx, 3, 3, 26, 26, null, C.timberD);
  const t = o.t || 0;
  star(ctx, 9, 8, 2.5);
  const spots = [[7, 7], [24, 6], [15, 16], [6, 25], [25, 24], [16, 26]];
  for (let k = 0; k < spots.length; k++) {
    const ph = (t * 0.7 + k * 0.37) % 1;
    if (ph < 0.4) {
      const s = Math.sin((ph / 0.4) * Math.PI) * 3.2;
      star(ctx, spots[k][0], spots[k][1], s, '#ffffff');
      circ(ctx, spots[k][0], spots[k][1], 0.8, '#9fe3ff', null);
    }
  }
}

function drawWeir(ctx, w, h, o) {
  ell(ctx, 16, 17, 15, 13, 'rgba(47,111,134,0.55)', null);
  const t = o.t || 0;
  line(ctx, [6, 27 + Math.sin(t) * 0.5, 11, 28], C.foam);
  line(ctx, [21, 28, 27, 27 + Math.cos(t) * 0.5], C.foam);
  fish(ctx, 16 + Math.sin(t * 1.5) * 1.5, 12, 13, Math.PI * 0.5 + Math.sin(t * 3) * 0.15);
  // the wattle V, apex to the south
  line(ctx, [3, 3, 16, 24, 29, 3], INK, 6);
  line(ctx, [3, 3, 16, 24, 29, 3], C.timber, 4);
  ctx.strokeStyle = C.timberD;
  ctx.beginPath();
  for (let k = 1; k < 7; k++) {
    const f = k / 7;
    const ax = 3 + 13 * f, ay = 3 + 21 * f, bx = 29 - 13 * f;
    ctx.moveTo(ax - 1.5, ay + 0.5); ctx.lineTo(ax + 1.5, ay - 0.5);
    ctx.moveTo(bx - 1.5, ay - 0.5); ctx.lineTo(bx + 1.5, ay + 0.5);
  }
  ctx.stroke();
  for (const [x, y] of [[3, 3], [29, 3], [9.5, 13.5], [22.5, 13.5]]) circ(ctx, x, y, 2, C.timberD);
  R(ctx, 12, 22, 9, 8, C.timberD);
  line(ctx, [14.5, 23, 14.5, 29], C.timberL);
  line(ctx, [18.5, 23, 18.5, 29], C.timberL);
}

function drawKelpRake(ctx, w, h, o) {
  const heaps = [[10, 21, 9, 6, '#5d5a2e'], [23, 24, 8, 5.5, '#6e5a30'], [17, 12, 7, 4.5, '#4f6a35']];
  for (const [x, y, rx, ry, c] of heaps) {
    ell(ctx, x, y, rx, ry, c);
    line(ctx, [x - rx * 0.6, y, x - rx * 0.2, y - ry * 0.5, x + rx * 0.2, y + ry * 0.1, x + rx * 0.6, y - ry * 0.4], '#9a9a4c');
    circ(ctx, x + rx * 0.3, y + ry * 0.35, 1.2, '#b2a052', null);
  }
  // the rake, handle across the tile and toothed head at the top right
  beam(ctx, [4, 30, 25, 6], C.timberL, 2);
  beam(ctx, [20, 2, 31, 11], C.timberD, 2);
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const x = 21 + k * 2.4, y = 3 + k * 2;
    ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y + 2.5);
  }
  ctx.stroke();
}

function drawWindpump(ctx, w, h, o) {
  R(ctx, 13, 26, 6, 6, C.water);
  ell(ctx, 16, 25, 9, 5, C.stoneD);
  R(ctx, 10, 13, 12, 13, C.timber);
  ctx.strokeStyle = C.timberD;
  ctx.beginPath();
  for (const x of [13.5, 16.5, 19.5]) { ctx.moveTo(x, 14); ctx.lineTo(x, 25); }
  ctx.stroke();
  poly(ctx, [9, 14, 16, 8, 23, 14], snowy(o) ? C.snow : ROOF.shingle.pal[0]);
  const a = o.working ? (o.t || 0) * 2.4 : 0.35;
  ctx.save();
  ctx.translate(16, 12);
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate(a + k * Math.PI / 2);
    R(ctx, -0.5, -15, 1.5, 13, C.timberD, null);
    poly(ctx, [1, -15, 6, -15, 6, -3, 1, -3], '#efe6cf');
    line(ctx, [1, -11, 6, -11], '#b9ad8c');
    line(ctx, [1, -7, 6, -7], '#b9ad8c');
    ctx.restore();
  }
  circ(ctx, 0, 0, 2.5, C.iron);
  ctx.restore();
}

function drawTideClock(ctx, w, h, o) {
  shadow(ctx, 6, 4, 20, 56);
  R(ctx, 5, 58, 22, 4, C.stoneD);
  wall(ctx, 7, 15, 18, 44, C.stoneL, C.stoneD);
  ctx.strokeStyle = C.stone;
  ctx.beginPath();
  for (let y = 40; y < 56; y += 5) { ctx.moveTo(8, y + 0.5); ctx.lineTo(24, y + 0.5); }
  ctx.stroke();
  // the pyramid cap seen from above
  const pal = ROOF.slate.pal;
  const top = snowy(o) ? C.snow : pal[2];
  poly(ctx, [4, 3, 28, 3, 16, 9], top);
  poly(ctx, [4, 3, 16, 9, 4, 16], pal[1]);
  poly(ctx, [28, 3, 16, 9, 28, 16], pal[1]);
  poly(ctx, [4, 16, 16, 9, 28, 16], pal[0]);
  circ(ctx, 16, 9, 1.5, C.gold);
  // the moon dial
  circ(ctx, 16, 27, 8.5, '#f4ecd2', '#24384c');
  circ(ctx, 16, 27, 8.5, null, INK);
  ctx.fillStyle = '#24384c';
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * TAU;
    ctx.fillRect(16 + Math.cos(an) * 7 - 0.5, 27 + Math.sin(an) * 7 - 0.5, 1, 1);
  }
  circ(ctx, 16, 27, 5, '#e3b93e', null);
  circ(ctx, 18.6, 25.8, 4.4, '#f4ecd2', null);
  // tide gauge marks and a door
  R(ctx, 10, 38, 4, 15, '#f6f3ea');
  ctx.fillStyle = C.waterD;
  for (let y = 40; y < 52; y += 4) ctx.fillRect(10, y, 4, 2);
  door(ctx, 17, 50, 6, 9);
}

function drawLighthouse(ctx, w, h, o) {
  ell(ctx, 32, 55, 26, 8, C.stoneD);
  ell(ctx, 32, 53, 23, 6, C.stone);
  // the tapered tower, banded white and rust
  const pts = [21, 53, 25, 15, 39, 15, 43, 53];
  ctx.save();
  poly(ctx, pts, C.white, null);
  ctx.clip();
  ctx.fillStyle = '#c2472f';
  for (let y = 15; y < 53; y += 14) ctx.fillRect(18, y + 7, 30, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(36, 10, 10, 46);
  ctx.restore();
  poly(ctx, pts, null);
  door(ctx, 29, 44, 6, 9);
  win(ctx, 31, 28, 3, 4, o);
  R(ctx, 21, 12, 22, 4, C.iron);
  const lamp = (o.night || 0) > 0.3;
  R(ctx, 25, 4, 14, 9, lamp ? '#ffe58a' : '#bfe0e6');
  line(ctx, [29.5, 5, 29.5, 12], INK);
  line(ctx, [34.5, 5, 34.5, 12], INK);
  ctx.beginPath();
  ctx.ellipse(32, 4.5, 8, 4, 0, Math.PI, TAU);
  paint(ctx, snowy(o) ? C.snow : '#b5523b');
  if (lamp) {
    const a0 = ctx.globalAlpha;
    const g = ctx.createRadialGradient(32, 8, 2, 32, 8, 30);
    g.addColorStop(0, 'rgba(255,230,140,0.75)');
    g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(2, -22, 60, 60);
    const ang = (o.t || 0) * 0.8;
    ctx.globalAlpha = a0 * 0.28;
    ctx.fillStyle = '#fff1b0';
    for (const s of [0, Math.PI]) {
      const b = ang + s;
      poly(ctx, [32, 8, 32 + Math.cos(b - 0.12) * 46, 8 + Math.sin(b - 0.12) * 30,
        32 + Math.cos(b + 0.12) * 46, 8 + Math.sin(b + 0.12) * 30], '#fff1b0', null);
    }
    ctx.globalAlpha = a0;
  }
}

// ---------------------------------------------------------------------------------------------------
// Food.

function drawBarley(ctx, w, h, o) {
  const season = o.season || 'highsun';
  R(ctx, 2, 2, 60, 60, season === 'rime' ? '#866a4c' : C.soil);
  for (let i = 0; i < 6; i++) {
    const y = 5 + i * 9.5;
    if (season === 'thaw') {
      R(ctx, 5, y, 54, 6, '#8cc152', null);
      ctx.strokeStyle = '#5f9a3a';
      ctx.beginPath();
      for (let x = 7; x < 58; x += 4) { ctx.moveTo(x + 0.5, y + 5); ctx.lineTo(x + 1.5, y + 1); }
      ctx.stroke();
    } else if (season === 'rime') {
      R(ctx, 5, y + 2, 54, 3, C.soilD, null);
      ctx.fillStyle = C.snow;
      for (let x = 6 + (i % 2) * 5; x < 58; x += 10) ctx.fillRect(x, y, 4, 2);
    } else {
      const tall = season === 'highsun';
      R(ctx, 5, y, 54, tall ? 7 : 4, tall ? C.gold : '#d9bf78', null);
      ctx.fillStyle = tall ? C.goldL : '#ead79c';
      ctx.fillRect(5, y, 54, 2);
      ctx.strokeStyle = C.goldD;
      ctx.beginPath();
      for (let x = 7; x < 58; x += 3) { ctx.moveTo(x + 0.5, y + (tall ? 6 : 3)); ctx.lineTo(x + 1.5, y + 2); }
      ctx.stroke();
    }
  }
  if (season === 'gale') {
    stook(ctx, 18, 22, 16);
    stook(ctx, 44, 18, 16);
    stook(ctx, 32, 44, 16);
  } else if (season === 'highsun') {
    stook(ctx, 50, 48, 14);
  }
  for (const [x, y] of [[1, 1], [59, 1], [1, 59], [59, 59]]) R(ctx, x, y, 4, 4, C.timberD);
  R(ctx, 2, 2, 60, 60, null, '#5e4329');
}

function drawBakehouse(ctx, w, h, o) {
  const wy = house(ctx, 3, 8, 34, 40, 11, 'rust', C.white, C.whiteD, o);
  door(ctx, 8, wy + 2, 6, 9);
  win(ctx, 21, wy + 3, 6, 5, o);
  // the domed clay oven
  shadow(ctx, 33, 26, 28, 28);
  ell(ctx, 47, 40, 14, 13, '#c47a4c');
  ell(ctx, 43, 35, 7, 5, '#d99a6a', null);
  ctx.strokeStyle = '#9a5a36';
  ctx.beginPath();
  ctx.ellipse(47, 40, 9, 8, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.moveTo(38, 45); ctx.ellipse(47, 45, 9, 6, 0, Math.PI, TAU);
  ctx.stroke();
  if (snowy(o)) ell(ctx, 47, 33, 10, 5, C.snow, null);
  ctx.beginPath();
  ctx.ellipse(47, 52, 6, 6, 0, Math.PI, TAU);
  ctx.closePath();
  paint(ctx, o.working ? '#ff9a3a' : '#2a1a12');
  if (o.working) ell(ctx, 47, 50, 3, 2, C.fire, null);
  chimney(ctx, 50, 22, 5, 9, o, '#9a6a4a');
  R(ctx, 38, 52, 22, 3, '#8a5a3a');
  // a loaf on the sill
  drawResourceIcon(ctx, 'bread', 25, 56, 13);
}

function drawSmokehouse(ctx, w, h, o) {
  const wy = house(ctx, 5, 5, 54, 38, 11, 'tar', C.tarWall, '#26221f', o, true);
  R(ctx, 25, 8, 14, 5, '#5a514a');
  line(ctx, [27, 10.5, 37, 10.5], '#24201d');
  if (o.working) smoke(ctx, 32, 8, o.t, '#c8ccc8', 4, 1.1);
  door(ctx, 28, wy + 1, 8, 10, '#2a2420');
  // the fish rack in front
  beam(ctx, [9, 61, 9, 46], C.timberD, 2);
  beam(ctx, [55, 61, 55, 46], C.timberD, 2);
  beam(ctx, [8, 47, 56, 47], C.timber, 2);
  for (let x = 15; x <= 50; x += 7) {
    line(ctx, [x, 48, x, 50], INK);
    fish(ctx, x, 55, 12, -Math.PI / 2, '#d6c7a4');
  }
}

function drawAlehouse(ctx, w, h, o) {
  const wy = house(ctx, 3, 5, 46, 42, 12, 'thatch', C.white, C.whiteD, o);
  door(ctx, 20, wy + 2, 7, 10);
  win(ctx, 8, wy + 3, 7, 5, o, true);
  win(ctx, 34, wy + 3, 7, 5, o, true);
  chimney(ctx, 10, 8, 5, 7, o);
  // the hanging tankard sign
  beam(ctx, [49, 36, 61, 36], C.iron, 1.5);
  line(ctx, [54, 37, 54, 40], INK);
  line(ctx, [60, 37, 60, 40], INK);
  R(ctx, 50, 40, 14, 14, '#2e4a3c');
  drawResourceIcon(ctx, 'ale', 57, 47, 13);
  barrel(ctx, 10, 56, 5.5);
  barrel(ctx, 22, 57, 5.5);
  barrel(ctx, 34, 56, 5);
}

function drawGranary(ctx, w, h, o) {
  ctx.fillStyle = 'rgba(16,28,30,0.3)';
  ctx.fillRect(4, 44, 44, 14);
  for (const x of [8, 26, 44]) {
    R(ctx, x - 2, 46, 4, 9, C.stoneD);
    ell(ctx, x, 46, 5.5, 2.2, C.stoneL);
  }
  wall(ctx, 3, 32, 46, 12, C.timber, C.timberD);
  ctx.strokeStyle = C.timberD;
  ctx.beginPath();
  for (const y of [35.5, 38.5, 41.5]) { ctx.moveTo(4, y); ctx.lineTo(48, y); }
  ctx.stroke();
  door(ctx, 22, 33, 8, 10);
  gableRoof(ctx, 2, 4, 48, 29, 'thatch', o);
  sack(ctx, 56, 33, 10);
  sack(ctx, 56, 45, 10);
  sack(ctx, 55, 57, 10);
  sack(ctx, 45, 59, 9);
}

// ---------------------------------------------------------------------------------------------------
// Industry.

function drawWoodcutter(ctx, w, h, o) {
  const wy = house(ctx, 3, 4, 32, 32, 9, 'shingle', C.timber, C.timberD, o, true);
  door(ctx, 15, wy + 1, 6, 8);
  chimney(ctx, 27, 7, 4, 6, o);
  // long logs and the end-on pile
  for (const y of [22, 29]) {
    R(ctx, 38, y, 22, 6, '#8a6038');
    ell(ctx, 60, y + 3, 2.5, 3, '#d8b07a');
  }
  for (const [x, y] of [[42, 57], [50, 57], [58, 57], [46, 50], [54, 50], [50, 43]]) {
    circ(ctx, x, y, 4, '#d8b07a');
    circ(ctx, x, y, 1.8, null, C.timber);
  }
  // the stump with the axe in it
  R(ctx, 8, 48, 14, 6, '#6e4c2c');
  ell(ctx, 15, 48, 7, 4, '#d1a46c');
  ell(ctx, 15, 48, 3.5, 2, null, C.timber);
  beam(ctx, [15, 47, 26, 39], C.timberL, 1.5);
  poly(ctx, [12, 44, 17, 47, 15, 50, 11, 48], C.ironL);
}

function drawQuarry(ctx, w, h, o) {
  const levels = [[2, '#bdbcb0'], [9, '#a6a598'], [16, '#8c8b80'], [23, '#6c6b62']];
  for (const [inset, col] of levels) {
    R(ctx, inset, inset, 64 - inset * 2, 64 - inset * 2, col);
    if (inset > 2) R(ctx, inset, inset, 64 - inset * 2, 3, 'rgba(30,30,28,0.35)', null);
  }
  ctx.strokeStyle = 'rgba(40,40,36,0.45)';
  ctx.beginPath();
  for (const [x, y] of [[20, 4], [40, 4], [12, 11], [50, 11], [30, 18], [5, 30], [58, 34], [11, 40], [52, 26]]) {
    ctx.moveTo(x + 0.5, y); ctx.lineTo(x + 0.5, y + 4);
  }
  ctx.stroke();
  ell(ctx, 32, 33, 6, 3, '#4e6f7a', null);
  // cut blocks on the rim
  for (const [x, y] of [[44, 50], [52, 46], [6, 52]]) {
    R(ctx, x, y, 9, 4, C.stoneL);
    R(ctx, x, y + 4, 9, 4, C.stoneD);
  }
  beam(ctx, [17, 58, 29, 50], C.timberL, 1.5);
  poly(ctx, [24, 47, 33, 52, 31, 54, 26, 50], C.ironL);
  if (snowy(o)) { ctx.fillStyle = C.snow; ctx.fillRect(2, 2, 60, 3); ctx.fillRect(9, 9, 46, 2); }
}

function drawPeatCut(ctx, w, h, o) {
  R(ctx, 2, 2, 60, 60, '#5d5838');
  for (const y of [6, 17, 28]) {
    R(ctx, 5, y, 54, 7, '#2b2116');
    R(ctx, 5, y, 54, 2, '#4a3522', null);
    ctx.fillStyle = '#7a7048';
    ctx.fillRect(5, y + 7, 54, 2);
  }
  // stacked peat bricks drying
  const brick = (x, y) => {
    R(ctx, x, y + 3, 9, 3, '#5b4128');
    R(ctx, x, y, 9, 4, '#8a6a44');
  };
  for (const [bx, by] of [[6, 41], [30, 41]]) {
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 3 - r; i++) brick(bx + r * 4.5 + i * 9, by + 14 - r * 6);
    }
  }
  beam(ctx, [52, 58, 60, 40], C.timberL, 1.5);
  poly(ctx, [49, 54, 55, 57, 53, 62, 48, 60], C.ironL);
  if (snowy(o)) { ctx.fillStyle = C.snow; for (const y of [13, 24, 35]) ctx.fillRect(5, y, 54, 1); }
}

function drawBoilingHouse(ctx, w, h, o) {
  const wy = house(ctx, 3, 2, 58, 24, 7, 'slate', C.stone, C.stoneD, o);
  door(ctx, 10, wy + 1, 6, 6);
  chimney(ctx, 50, 4, 6, 8, o, '#9a5a3e');
  // brick hearth with the great iron pan on it
  shadow(ctx, 8, 28, 48, 30);
  R(ctx, 8, 28, 48, 30, '#a2603f');
  ctx.strokeStyle = '#7c4329';
  ctx.beginPath();
  for (let y = 50; y < 58; y += 3) { ctx.moveTo(9, y + 0.5); ctx.lineTo(55, y + 0.5); }
  ctx.stroke();
  R(ctx, 26, 50, 12, 8, o.working ? '#ff8a2a' : '#2a1a12');
  if (o.working) {
    const f = 1 + Math.sin((o.t || 0) * 9) * 0.6;
    ell(ctx, 32, 55, 3 + f, 2, C.fire, null);
  }
  R(ctx, 10, 29, 44, 20, C.iron);
  R(ctx, 13, 31, 38, 15, '#e3ebe6', null);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(13, 31, 38, 3);
  const t = o.t || 0;
  for (let k = 0; k < 6; k++) {
    const ph = (t * 1.3 + k * 0.29) % 1;
    circ(ctx, 16 + ((k * 13) % 32), 35 + ((k * 7) % 9), 0.8 + ph * 1.6, null, '#9fb3ad');
  }
  if (o.working) {
    smoke(ctx, 22, 30, t, '#ffffff', 3, 1.4);
    smoke(ctx, 40, 30, t + 1.3, '#ffffff', 3, 1.4);
  } else {
    smoke(ctx, 32, 30, t, '#ffffff', 2, 0.8);
  }
}

function drawOrePit(ctx, w, h, o) {
  poly(ctx, [6, 10, 26, 3, 50, 6, 60, 22, 56, 44, 36, 54, 12, 50, 3, 30], '#9a4a30');
  poly(ctx, [14, 16, 28, 11, 46, 14, 51, 26, 46, 40, 30, 45, 15, 40, 11, 28], '#6a2c1c');
  ell(ctx, 31, 30, 11, 6, '#b8673e', null);
  ell(ctx, 29, 29, 5, 2, '#d58858', null);
  beam(ctx, [44, 20, 54, 40], C.timberL, 2);
  // ore heaps
  const heap = (x, y) => {
    for (const [dx, dy, r] of [[-5, 2, 4], [5, 2, 4], [0, -2, 5], [-2, 4, 3.5], [3, 5, 3.5]]) circ(ctx, x + dx, y + dy, r, '#a2513a');
    ctx.fillStyle = '#e08a5a';
    ctx.fillRect(x - 1, y - 4, 2, 1);
    ctx.fillRect(x + 4, y + 1, 2, 1);
    ctx.fillRect(x - 5, y + 3, 1, 1);
  };
  heap(52, 54);
  heap(40, 58);
  // a barrow
  poly(ctx, [6, 52, 20, 52, 18, 59, 8, 59], C.timber);
  circ(ctx, 22, 58, 3, C.iron);
  ctx.fillStyle = '#a2513a';
  ctx.fillRect(9, 53, 9, 3);
}

function drawSmithy(ctx, w, h, o) {
  const wy = house(ctx, 3, 5, 42, 38, 12, 'slate', C.stone, C.stoneD, o);
  const t = o.t || 0;
  // the open forge front
  const fl = o.working ? 0.6 + Math.sin(t * 7) * 0.2 + Math.sin(t * 13) * 0.1 : 0;
  R(ctx, 10, wy + 2, 20, 10, '#1a1410');
  if (o.working) {
    ell(ctx, 20, wy + 7, 12, 8, `rgba(255,140,40,${(0.35 * fl).toFixed(3)})`, null);
    R(ctx, 13, wy + 6, 14, 5, '#ff7a20', null);
    R(ctx, 15, wy + 7, 10, 3, C.fire, null);
  } else {
    R(ctx, 13, wy + 7, 14, 4, '#5a2a16', null);
  }
  win(ctx, 35, wy + 3, 5, 5, o);
  chimney(ctx, 31, 2, 8, 11, o, C.stoneD);
  if (o.working) circ(ctx, 35, 3.5, 2, '#ff9a3a', null);
  // the anvil, big and black
  ell(ctx, 52, 60, 10, 2.5, 'rgba(16,28,30,0.3)', null);
  R(ctx, 48, 52, 8, 8, C.timberD);
  poly(ctx, [41, 44, 52, 44, 62, 44, 62, 48, 57, 49, 56, 53, 48, 53, 47, 49, 44, 48], C.iron);
  R(ctx, 46, 44, 16, 2, C.ironL, null);
  barrel(ctx, 52, 30, 5);
  ell(ctx, 52, 30, 2.5, 2, '#3f6f80', null);
}

function drawRopewalk(ctx, w, h, o) {
  shadow(ctx, 2, 3, 92, 19);
  wall(ctx, 2, 16, 92, 7, C.timber, C.timberD);
  ctx.fillStyle = '#2a2420';
  for (let x = 6; x < 90; x += 10) ctx.fillRect(x, 18, 6, 4);
  gableRoof(ctx, 1, 2, 94, 15, 'shingle', o);
  // the stretched strand with the twist on it
  line(ctx, [12, 27, 82, 27], INK, 3.5);
  line(ctx, [12, 27, 82, 27], '#c9b17a', 2);
  ctx.strokeStyle = '#8a7444';
  ctx.beginPath();
  for (let x = 14; x < 82; x += 3) { ctx.moveTo(x, 28); ctx.lineTo(x + 2, 26); }
  ctx.stroke();
  // the twisting wheel and the finished coil
  circ(ctx, 7, 27, 4.5, C.timberL);
  line(ctx, [3, 27, 11, 27], C.timberD);
  line(ctx, [7, 23, 7, 31], C.timberD);
  drawResourceIcon(ctx, 'rope', 88, 25, 15);
}

function drawStorehouse(ctx, w, h, o) {
  shadow(ctx, 3, 4, 58, 46);
  wall(ctx, 3, 34, 58, 16, '#8a3b2e', '#5e2620', true);
  hipRoof(ctx, 2, 3, 60, 32, 'barn', o);
  R(ctx, 28, 10, 8, 7, C.timberL);
  // the great double doors
  R(ctx, 21, 36, 22, 14, '#6e2e24', '#f1ece0');
  line(ctx, [32, 37, 32, 49], '#f1ece0');
  line(ctx, [22, 37, 31, 49], '#e7dcc6');
  line(ctx, [31, 37, 22, 49], '#e7dcc6');
  line(ctx, [33, 37, 42, 49], '#e7dcc6');
  line(ctx, [42, 37, 33, 49], '#e7dcc6');
  crate(ctx, 3, 52, 10);
  crate(ctx, 13, 53, 9);
  crate(ctx, 50, 52, 10);
  sack(ctx, 45, 58, 8);
}

// ---------------------------------------------------------------------------------------------------
// Homes.

function drawCottage(ctx, w, h, o) {
  R(ctx, 29, 49, 6, 13, '#cdb88c', null);
  const wy = house(ctx, 9, 12, 46, 37, 11, 'rust', C.white, C.whiteD, o);
  door(ctx, 29, wy + 2, 6, 9);
  win(ctx, 15, wy + 3, 7, 5, o, true);
  win(ctx, 42, wy + 3, 7, 5, o, true);
  chimney(ctx, 42, 14, 5, 8, o);
  // a picket edge and flowers
  ctx.fillStyle = C.white;
  for (let x = 6; x < 28; x += 3) ctx.fillRect(x, 56, 1, 4);
  for (let x = 37; x < 59; x += 3) ctx.fillRect(x, 56, 1, 4);
  ctx.fillRect(6, 57, 22, 1);
  ctx.fillRect(37, 57, 22, 1);
  if (!snowy(o)) for (const [x, y, c] of [[12, 52, '#e86a8a'], [19, 53, '#f2d24a'], [44, 52, '#e86a8a'], [51, 53, '#f2f2f2']]) circ(ctx, x, y, 1.5, c, null);
}

function drawLonghouse(ctx, w, h, o) {
  shadow(ctx, 4, 6, 88, 50);
  wall(ctx, 10, 42, 76, 14, C.stoneL, C.stoneD);
  ctx.strokeStyle = C.stone;
  ctx.beginPath();
  for (let x = 14; x < 86; x += 7) { ctx.moveTo(x + 0.5, 46); ctx.lineTo(x + 0.5, 50); }
  ctx.stroke();
  door(ctx, 44, 46, 8, 10);
  win(ctx, 20, 47, 6, 5, o, true);
  win(ctx, 70, 47, 6, 5, o, true);
  // the turf roof over a thatch eave
  rrect(ctx, 3, 4, 90, 42, 16);
  paint(ctx, ROOF.thatch.pal[0]);
  rrect(ctx, 7, 7, 82, 35, 13);
  paint(ctx, snowy(o) ? C.snow : '#7f9a4e', null);
  rrect(ctx, 7, 7, 82, 14, 10);
  paint(ctx, snowy(o) ? '#ffffff' : '#9db866', null);
  if (!snowy(o)) {
    ctx.fillStyle = '#62793a';
    for (const [x, y] of [[18, 28], [30, 34], [62, 30], [76, 26], [50, 36], [24, 14], [68, 13]]) { ctx.fillRect(x, y, 1, 2); ctx.fillRect(x + 2, y - 1, 1, 3); }
  }
  line(ctx, [16, 21, 80, 21], '#556b33', 2);
  R(ctx, 44, 17, 8, 6, '#2a2420');
  if (o.working) smoke(ctx, 48, 17, o.t, '#eef2f0', 4);
}

function drawStilthouse(ctx, w, h, o) {
  ctx.fillStyle = 'rgba(16,28,30,0.22)';
  ctx.fillRect(6, 44, 54, 16);
  for (const x of [9, 23, 41, 55]) {
    ell(ctx, x, 60, 4.5, 1.6, null, '#5e9fb0');
    beam(ctx, [x, 44, x, 60], C.timberD, 2.5);
  }
  line(ctx, [9, 46, 23, 58], C.timberD);
  line(ctx, [41, 58, 55, 46], C.timberD);
  // the ladder
  beam(ctx, [29, 44, 28, 62], C.timberL, 1);
  beam(ctx, [35, 44, 36, 62], C.timberL, 1);
  ctx.fillStyle = C.timberL;
  for (let y = 47; y < 62; y += 4) ctx.fillRect(29, y, 6, 1);
  R(ctx, 3, 40, 58, 4, C.timberD);
  const wy = house(ctx, 6, 4, 52, 36, 10, 'thatch', C.timberL, C.timber, o, true);
  door(ctx, 29, wy + 1, 6, 9);
  win(ctx, 12, wy + 3, 6, 5, o, true);
  win(ctx, 45, wy + 3, 6, 5, o, true);
  chimney(ctx, 14, 7, 5, 7, o);
}

// ---------------------------------------------------------------------------------------------------
// Civic.

function drawHall(ctx, w, h, o) {
  R(ctx, 38, 56, 20, 6, C.stone);
  R(ctx, 41, 53, 14, 4, C.stoneL);
  shadow(ctx, 3, 8, 90, 46);
  wall(ctx, 4, 38, 88, 16, C.white, C.whiteD);
  hipRoof(ctx, 2, 6, 92, 33, 'slate', o);
  // the double door, the tally board and windows
  R(ctx, 41, 40, 14, 14, C.door);
  line(ctx, [48, 41, 48, 53], INK);
  ctx.beginPath();
  ctx.ellipse(48, 41, 7, 3, 0, Math.PI, TAU);
  paint(ctx, C.door);
  R(ctx, 9, 40, 24, 12, '#f3ead6', '#5b3d27');
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (const bx of [12, 23]) {
    for (let k = 0; k < 4; k++) { ctx.moveTo(bx + k * 2 + 0.5, 42); ctx.lineTo(bx + k * 2 + 0.5, 50); }
    ctx.moveTo(bx - 1, 49); ctx.lineTo(bx + 8, 43);
  }
  ctx.stroke();
  win(ctx, 61, 42, 6, 6, o, true);
  win(ctx, 72, 42, 6, 6, o, true);
  win(ctx, 83, 42, 6, 6, o, true);
  chimney(ctx, 18, 10, 6, 8, o);
  // the flag
  beam(ctx, [74, 22, 74, 0], '#e7dcc6', 1);
  const t = o.t || 0;
  const wv = Math.sin(t * 4) * 1.5;
  poly(ctx, [75, 0, 84, -1 + wv, 93, 1, 93, 10, 84, 9 + wv, 75, 9], C.waterD);
  poly(ctx, [84, 1.5 + wv * 0.5, 87, 4.5 + wv * 0.5, 84, 7.5 + wv * 0.5, 81, 4.5 + wv * 0.5], '#ffffff', null);
}

function drawChapel(ctx, w, h, o) {
  shadow(ctx, 12, 4, 40, 50);
  wall(ctx, 12, 36, 40, 18, C.stoneL, C.stoneD);
  // a steep roof, ridge running north-south
  const pal = ROOF.slate.pal;
  R(ctx, 10, 4, 22, 34, snowy(o) ? C.snow : pal[2], null);
  R(ctx, 32, 4, 22, 34, pal[0], null);
  roofTexture(ctx, 10, 4, 22, 34, snowy(o) ? '#dfe7ee' : pal[0], 'slate');
  roofTexture(ctx, 32, 4, 22, 34, pal[1], 'slate');
  R(ctx, 31, 4, 2, 32, pal[1], null);
  R(ctx, 10, 4, 44, 34, null);
  // the front gable rising into the roof
  poly(ctx, [12, 37, 32, 18, 52, 37], C.stoneL);
  R(ctx, 13, 36, 38, 2, C.stoneL, null);
  // bell-cote at the north end
  R(ctx, 27, 1, 10, 8, C.stoneL);
  circ(ctx, 32, 5.5, 2, C.gold);
  // the wave-and-star plaque
  circ(ctx, 32, 33, 7.5, C.waterD);
  ctx.save();
  ctx.beginPath();
  ctx.arc(32, 33, 7, 0, TAU);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(24, 36);
  ctx.quadraticCurveTo(28, 31, 32, 36);
  ctx.quadraticCurveTo(36, 41, 40, 36);
  ctx.lineTo(40, 41);
  ctx.lineTo(24, 41);
  ctx.closePath();
  paint(ctx, '#ffffff', null);
  ctx.restore();
  star(ctx, 32, 29.5, 3.5, C.gold);
  door(ctx, 29, 45, 6, 9);
  win(ctx, 17, 44, 4, 7, o, true);
  win(ctx, 43, 44, 4, 7, o, true);
}

function drawInfirmary(ctx, w, h, o) {
  const wy = house(ctx, 4, 5, 56, 40, 12, 'herb', C.white, C.whiteD, o);
  door(ctx, 29, wy + 2, 7, 10);
  win(ctx, 10, wy + 3, 7, 5, o);
  win(ctx, 46, wy + 3, 7, 5, o);
  // the herb emblem on the roof
  circ(ctx, 32, 20, 9, '#ffffff');
  line(ctx, [32, 27, 32, 14], '#2f7a4a', 2);
  for (const [dx, dy, s] of [[-1, -1, -1], [1, -1, 1], [-1, 1, -1], [1, 1, 1]]) {
    ctx.save();
    ctx.translate(32 + dx * 3, 18 + dy * 3);
    ctx.rotate(s * 0.7);
    ell(ctx, 0, 0, 3.2, 1.6, '#3e8e5a', null);
    ctx.restore();
  }
  ell(ctx, 32, 13, 1.6, 2.4, '#3e8e5a', null);
  // herb beds
  for (const x of [5, 39]) {
    R(ctx, x, 50, 20, 10, C.soil, C.timberD);
    for (let k = 0; k < 4; k++) circ(ctx, x + 4 + k * 4, 55 + (k % 2), 1.8, snowy(o) ? C.snow : (k % 2 ? '#5aa05a' : '#7cc07a'), null);
  }
}

function drawWell(ctx, w, h, o) {
  ell(ctx, 16, 21, 14, 9, '#c8c1a8', null);
  ell(ctx, 16, 19, 11, 8, C.stone);
  ctx.strokeStyle = C.stoneD;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    ctx.moveTo(16 + Math.cos(a) * 7, 19 + Math.sin(a) * 5);
    ctx.lineTo(16 + Math.cos(a) * 10.5, 19 + Math.sin(a) * 7.6);
  }
  ctx.stroke();
  ell(ctx, 16, 19, 6.5, 4.5, '#1c3a48');
  ell(ctx, 14, 18, 2.5, 1, '#5e9fb0', null);
  if (snowy(o)) { ctx.beginPath(); ctx.ellipse(16, 19, 11, 8, 0, Math.PI, TAU); ctx.lineWidth = 2; ctx.strokeStyle = C.snow; ctx.stroke(); ctx.lineWidth = 1; }
  beam(ctx, [5, 22, 5, 4], C.timber, 2);
  beam(ctx, [27, 22, 27, 4], C.timber, 2);
  beam(ctx, [3, 5, 29, 5], C.timberD, 2);
  line(ctx, [16, 6, 16, 10], INK);
  poly(ctx, [12, 10, 20, 10, 19, 16, 13, 16], C.timberL);
  line(ctx, [12.5, 12.5, 19.5, 12.5], INK);
}

function drawGeneric(ctx, w, h, o) {
  shadow(ctx, 3, 3, w - 6, h - 6);
  R(ctx, 3, 3, w - 6, h - 6, C.timberL);
  line(ctx, [4, 4, w - 4, h - 4], C.timberD, 2);
  line(ctx, [w - 4, 4, 4, h - 4], C.timberD, 2);
  R(ctx, 6, 6, w - 12, h - 12, null, C.timberD);
}

// ---------------------------------------------------------------------------------------------------
// Round-two buildings: the heavier walls, oysters, nets, sheep, cloth, the bathhouse and the exchange.

function drawOysterBed(ctx, w, h, o) {
  ell(ctx, 16, 16, 15, 14, 'rgba(47,111,134,0.45)', null);
  for (const y of [5, 18]) {
    // a trestle: two rails on legs, a mesh bag of shells on top
    for (const x of [4, 27]) R(ctx, x, y + 7, 2, 4, C.timberD);
    R(ctx, 2, y + 6, 28, 2, C.timber);
    R(ctx, 4, y, 24, 7, '#4c5a5e');
    ctx.strokeStyle = '#6e8086';
    ctx.beginPath();
    for (let x = 6; x < 28; x += 3) { ctx.moveTo(x + 0.5, y + 1); ctx.lineTo(x + 0.5, y + 6); }
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const sx = 8 + k * 5.5, sy = y + 3.5 + (k % 2 ? 0.5 : -0.5);
      ell(ctx, sx, sy, 3, 2.2, k % 2 ? '#e4e2d8' : '#c9c8bf');
      line(ctx, [sx - 1.5, sy, sx + 1.5, sy], '#8f8e86');
    }
  }
  const t = o.t || 0;
  line(ctx, [5, 30, 10, 29.5 + Math.sin(t * 1.4) * 0.5], C.foam);
  line(ctx, [20, 30, 27, 29.5 + Math.cos(t * 1.4) * 0.5], C.foam);
}

function drawNetLoft(ctx, w, h, o) {
  // nets hung from poles on both sides of the loft
  const net = (x0, x1, y0, y1, sag) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.lineTo(x1 - sag, y1);
    ctx.lineTo(x0 + sag, y1);
    ctx.closePath();
    paint(ctx, 'rgba(92,106,70,0.55)');
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#3e4a30';
    ctx.beginPath();
    for (let d = -40; d < 40; d += 3) {
      ctx.moveTo(x0 + d, y0); ctx.lineTo(x0 + d + (y1 - y0), y1);
      ctx.moveTo(x1 - d, y0); ctx.lineTo(x1 - d - (y1 - y0), y1);
    }
    ctx.stroke();
    ctx.restore();
    for (let x = x0 + 2; x <= x1 - 1; x += 4) circ(ctx, x, y0 + 1, 1.8, '#e86a2a');
  };
  beam(ctx, [3, 62, 3, 18], C.timberD, 2);
  beam(ctx, [2, 18, 17, 18], C.timber, 1.5);
  net(3, 17, 18, 56, 2);
  beam(ctx, [61, 62, 61, 22], C.timberD, 2);
  beam(ctx, [47, 22, 62, 22], C.timber, 1.5);
  net(47, 61, 22, 50, 3);
  // the tall narrow tarred loft, its front face shown tall
  shadow(ctx, 19, 3, 26, 58);
  wall(ctx, 19, 21, 26, 39, C.tarWall, '#26221f', true);
  gableRoof(ctx, 18, 2, 28, 20, 'tar', o);
  R(ctx, 26, 25, 12, 10, '#1a1714');
  beam(ctx, [32, 25, 32, 16], C.timberL, 1);
  beam(ctx, [26, 16, 38, 16], C.timberL, 1);
  // a net spilling out of the loft door
  poly(ctx, [27, 26, 37, 26, 39, 40, 25, 40], 'rgba(120,134,88,0.9)');
  ctx.strokeStyle = '#3e4a30';
  ctx.beginPath();
  for (let y = 29; y < 40; y += 3) { ctx.moveTo(26, y + 0.5); ctx.lineTo(38, y + 0.5); }
  for (let x = 28; x < 38; x += 3) { ctx.moveTo(x + 0.5, 27); ctx.lineTo(x + 0.5, 39); }
  ctx.stroke();
  for (const x of [28, 32, 36]) circ(ctx, x, 40, 1.8, '#e86a2a');
  door(ctx, 28, 49, 8, 11, '#2a2420');
}

function drawBreakwater(ctx, w, h, o) {
  // massive dark granite top
  R(ctx, 0, 1, 64, 17, '#8a8b84');
  ctx.strokeStyle = '#5e5f59';
  ctx.beginPath();
  ctx.moveTo(1, 9.5); ctx.lineTo(63, 9.5);
  for (const [xx, y0] of [[13, 1], [29, 1], [46, 1], [6, 9], [22, 9], [38, 9], [54, 9]]) { ctx.moveTo(xx + 0.5, y0 + 1); ctx.lineTo(xx + 0.5, y0 + 8); }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const [x, y, bw, bh] of [[1, 1, 8, 3], [15, 2, 10, 2], [32, 1, 9, 3], [49, 2, 12, 2], [8, 11, 4, 2], [27, 12, 6, 2], [44, 11, 5, 2], [58, 13, 4, 2]]) ctx.fillRect(x, y, bw, bh);
  R(ctx, 0, 17, 64, 7, '#5f605a');
  ctx.strokeStyle = '#45463f';
  ctx.beginPath();
  for (const xx of [10, 24, 38, 52]) { ctx.moveTo(xx + 0.5, 18); ctx.lineTo(xx + 0.5, 23); }
  ctx.stroke();
  // angled rock armour along the south foot
  const rocks = [[1, 23, 9, 19, 16, 27, 12, 32, 2, 32], [13, 25, 21, 20, 28, 26, 24, 32, 14, 32],
    [27, 22, 35, 21, 40, 28, 34, 32, 27, 31], [39, 24, 47, 19, 53, 25, 50, 32, 41, 32], [52, 22, 60, 21, 64, 27, 63, 32, 53, 32]];
  for (const r of rocks) {
    poly(ctx, r, '#73746d');
    poly(ctx, [r[0], r[1], r[2], r[3], r[4], r[5]], '#9a9b93', null);
  }
  // spray
  const t = o.t || 0;
  for (let k = 0; k < 4; k++) {
    const ph = (t * 0.9 + k * 0.27) % 1;
    const x = 8 + k * 16;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (1 - ph);
    circ(ctx, x, 30 - ph * 8, 1.5 + ph * 2, '#ffffff', null);
    circ(ctx, x + 4, 31 - ph * 5, 1 + ph * 1.5, '#ffffff', null);
    ctx.globalAlpha = a0;
  }
  if (snowy(o)) wallSnow(ctx, 0, 1, 64);
  if (o.unpaid) unpaidWall(ctx, 0, 1, 64, 30);
}

function drawSeaDyke(ctx, w, h, o) {
  // the grassed earth bank, crest path along the top
  R(ctx, 0, 1, 96, 19, snowy(o) ? C.snow : '#7fa858');
  R(ctx, 0, 1, 96, 5, snowy(o) ? '#e6eef3' : '#9cc274', null);
  R(ctx, 0, 6, 96, 3, snowy(o) ? '#d9e3ea' : '#c8b48a', null);
  if (!snowy(o)) {
    ctx.fillStyle = '#5f8a42';
    for (let x = 4; x < 92; x += 9) { ctx.fillRect(x, 12 + (x % 3), 1, 2); ctx.fillRect(x + 2, 11 + (x % 3), 1, 3); }
  }
  R(ctx, 0, 1, 96, 19, null);
  // the stone revetment on the sea face
  R(ctx, 0, 19, 96, 10, C.stone);
  ctx.strokeStyle = C.stoneD;
  ctx.beginPath();
  ctx.moveTo(1, 23.5); ctx.lineTo(95, 23.5);
  for (let x = 4; x < 96; x += 7) { ctx.moveTo(x + 0.5, 20); ctx.lineTo(x + 0.5, 23); ctx.moveTo(x + 4, 24); ctx.lineTo(x + 4, 28); }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const x of [6, 30, 62, 84]) ctx.fillRect(x, 20, 5, 1);
  // the sluice gate in the middle
  R(ctx, 42, 4, 12, 26, '#3f7f92');
  R(ctx, 44, 8, 8, 16, C.timberD);
  ctx.strokeStyle = C.timberL;
  ctx.beginPath();
  for (const y of [12.5, 16.5, 20.5]) { ctx.moveTo(45, y); ctx.lineTo(51, y); }
  ctx.stroke();
  beam(ctx, [40, 6, 56, 6], C.timber, 2);
  beam(ctx, [42, 6, 42, 26], C.timberD, 1.5);
  beam(ctx, [54, 6, 54, 26], C.timberD, 1.5);
  circ(ctx, 48, 3, 2.5, C.iron);
  // foam on the toe
  const sway = Math.sin((o.t || 0) * 2);
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(4 + i * 8 + sway, 31.5, 3.5, Math.PI, TAU);
    paint(ctx, C.foam, '#6fb3bf');
  }
  if (o.unpaid) unpaidWall(ctx, 0, 1, 96, 28);
}

function sheep(ctx, x, y, face) {
  ell(ctx, x, y + 3, 6, 1.5, 'rgba(16,28,30,0.25)', null);
  ctx.beginPath();
  for (const [dx, dy, r] of [[-3, 0, 3], [0, -1.5, 3.2], [3, 0, 3], [0, 1.5, 3], [-1.5, 1, 2.6], [1.5, 1, 2.6]]) {
    ctx.moveTo(x + dx + r, y + dy);
    ctx.arc(x + dx, y + dy, r, 0, TAU);
  }
  const w0 = ctx.lineWidth;
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = w0;
  ctx.fillStyle = '#f7f5ee';
  ctx.fill();
  ell(ctx, x + face * 6, y - 0.5, 2.2, 1.8, '#2e2a28');
}

function drawSheepfold(ctx, w, h, o) {
  R(ctx, 3, 3, 58, 58, snowy(o) ? '#e8eef0' : '#9cbf6e', null);
  // drystone wall with a gap for the gate
  ctx.fillStyle = C.stone;
  const segs = [[2, 2, 60, 5], [2, 2, 5, 60], [57, 2, 5, 60], [2, 57, 22, 5], [40, 57, 22, 5]];
  for (const [x, y, sw, sh] of segs) R(ctx, x, y, sw, sh, C.stone);
  ctx.fillStyle = C.stoneD;
  for (let i = 4; i < 60; i += 4) {
    ctx.fillRect(i, 3 + (i % 8 ? 0 : 2), 2, 1);
    ctx.fillRect(3 + (i % 8 ? 0 : 2), i, 1, 2);
    ctx.fillRect(58 + (i % 8 ? 0 : 2), i, 1, 2);
  }
  ctx.fillStyle = '#ffffff';
  if (snowy(o)) for (const [x, y, sw, sh] of segs) ctx.fillRect(x, y, sw, 2);
  beam(ctx, [24, 59, 31, 55], C.timberL, 1.5);
  // the hay rack
  R(ctx, 44, 9, 13, 11, C.timberD);
  R(ctx, 45, 9, 11, 6, '#e3c56a', null);
  ctx.strokeStyle = '#b8942e';
  ctx.beginPath();
  for (let x = 46; x < 56; x += 2) { ctx.moveTo(x + 0.5, 10); ctx.lineTo(x + 1.5, 14); }
  ctx.stroke();
  line(ctx, [44, 15.5, 57, 15.5], INK);
  // the flock
  const t = o.t || 0;
  sheep(ctx, 16, 16, 1);
  sheep(ctx, 33, 22 + Math.sin(t) * 0.5, -1);
  sheep(ctx, 18, 38, 1);
  sheep(ctx, 40, 42, -1);
  sheep(ctx, 48, 30, 1);
}

function drawWeaver(ctx, w, h, o) {
  const wy = house(ctx, 3, 3, 58, 33, 11, 'shingle', C.white, C.whiteD, o);
  door(ctx, 8, wy + 1, 6, 10);
  win(ctx, 50, wy + 3, 6, 5, o);
  // a drying line of dyed cloth along the wall
  line(ctx, [18, wy + 2.5, 46, wy + 2.5], INK);
  for (const [x, c] of [[19, '#3f6fa8'], [27, '#b5523b'], [35, '#3f6fa8'], [42, '#c9a03a']]) R(ctx, x, wy + 2, 5, 8, c);
  // the loom frame in the yard, warp threads and a woven band
  R(ctx, 5, 42, 30, 3, C.timberD);
  R(ctx, 5, 57, 30, 3, C.timberD);
  beam(ctx, [6, 40, 6, 61], C.timber, 2);
  beam(ctx, [34, 40, 34, 61], C.timber, 2);
  ctx.strokeStyle = '#e7e0cc';
  ctx.beginPath();
  for (let x = 9; x < 32; x += 2) { ctx.moveTo(x + 0.5, 45); ctx.lineTo(x + 0.5, 57); }
  ctx.stroke();
  R(ctx, 8, 51, 25, 6, '#3f6fa8');
  ctx.fillStyle = '#6f9ad0';
  ctx.fillRect(8, 53, 25, 1);
  // bolts of cloth
  const bolt = (x, y, c, cl) => {
    R(ctx, x, y, 16, 6, c);
    ctx.fillStyle = cl;
    ctx.fillRect(x + 1, y + 1, 14, 1);
    ell(ctx, x + 16, y + 3, 2, 3, cl);
  };
  bolt(40, 54, '#b5523b', '#d9826a');
  bolt(42, 47, '#3f6fa8', '#7ea4d6');
  bolt(41, 40, '#c9a03a', '#ecd07a');
}

function drawBathhouse(ctx, w, h, o) {
  // the blue pool in front
  R(ctx, 14, 49, 36, 13, C.stoneL);
  R(ctx, 17, 51, 30, 9, '#4fa3c4', null);
  ctx.fillStyle = '#9fd8ea';
  ctx.fillRect(19, 53, 9, 1);
  ctx.fillRect(33, 56, 8, 1);
  // round house: a drum wall under a copper-green dome
  shadow(ctx, 9, 6, 46, 42);
  wall(ctx, 10, 30, 44, 17, C.white, C.whiteD);
  for (const x of [15, 41]) {
    ctx.beginPath();
    ctx.moveTo(x, 44); ctx.lineTo(x, 37); ctx.arc(x + 3, 37, 3, Math.PI, TAU); ctx.lineTo(x + 6, 44);
    ctx.closePath();
    paint(ctx, isNight(o) ? C.lit : C.glass);
  }
  door(ctx, 28, 36, 8, 11);
  ell(ctx, 32, 24, 24, 17, snowy(o) ? C.snow : '#5f9e90');
  ell(ctx, 28, 19, 13, 8, snowy(o) ? '#ffffff' : '#7fbcae', null);
  ctx.strokeStyle = snowy(o) ? '#d3dee6' : '#3f7568';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    ctx.moveTo(32 + Math.cos(a) * 4, 22 + Math.sin(a) * 3);
    ctx.lineTo(32 + Math.cos(a) * 23, 24 + Math.sin(a) * 16);
  }
  ctx.stroke();
  ell(ctx, 32, 24, 24, 17, null);
  ell(ctx, 32, 22, 4.5, 3.5, '#2a3a3c');
  const t = o.t || 0;
  if (o.working) {
    smoke(ctx, 32, 21, t, '#ffffff', 4, 1.3);
    smoke(ctx, 22, 52, t + 0.7, '#ffffff', 2, 0.8);
    smoke(ctx, 40, 52, t + 1.9, '#ffffff', 2, 0.8);
  } else {
    smoke(ctx, 32, 21, t, '#ffffff', 2, 0.7);
  }
}

function scaleEmblem(ctx, x, y) {
  circ(ctx, x, y, 9, C.gold);
  line(ctx, [x, y - 6, x, y + 5], INK, 1.5);
  line(ctx, [x - 5, y + 5.5, x + 5, y + 5.5], INK, 1.5);
  line(ctx, [x - 6.5, y - 4, x + 6.5, y - 4], INK, 1.5);
  for (const sx of [-5.5, 5.5]) {
    line(ctx, [x + sx, y - 4, x + sx - 2.5, y + 1], INK);
    line(ctx, [x + sx, y - 4, x + sx + 2.5, y + 1], INK);
    ctx.beginPath();
    ctx.arc(x + sx, y + 1, 3, 0, Math.PI);
    ctx.closePath();
    paint(ctx, '#ffffff');
  }
}

function drawExchange(ctx, w, h, o) {
  const wy = house(ctx, 3, 3, 58, 39, 14, 'rust', C.stoneL, C.stoneD, o);
  win(ctx, 8, wy + 3, 6, 5, o);
  win(ctx, 50, wy + 3, 6, 5, o);
  door(ctx, 28, wy + 3, 8, 11);
  scaleEmblem(ctx, 32, 15);
  // a striped awning over the trading front
  const ay = wy + 1;
  for (let i = 0; i < 8; i++) R(ctx, 4 + i * 7, ay, 7, 7, i % 2 ? '#f1ece0' : '#2f6f86', null);
  line(ctx, [4, ay, 4, ay + 7], INK);
  line(ctx, [60, ay, 60, ay + 7], INK);
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(7.5 + i * 7, ay + 7, 3.5, 0, Math.PI);
    paint(ctx, i % 2 ? '#f1ece0' : '#2f6f86');
  }
  line(ctx, [4, ay + 0.5, 60, ay + 0.5], INK);
  // salt sacks for sale
  for (const [x, y] of [[9, 58], [18, 59], [46, 58], [55, 59], [13, 52]]) {
    sack(ctx, x, y, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 4, 4, 2);
  }
}

const ART = {
  seawall: drawSeawall, saltpan: drawSaltPan, weir: drawWeir, kelprake: drawKelpRake,
  windpump: drawWindpump, tideclock: drawTideClock, lighthouse: drawLighthouse,
  barley: drawBarley, bakehouse: drawBakehouse, smokehouse: drawSmokehouse, alehouse: drawAlehouse,
  granary: drawGranary,
  woodcutter: drawWoodcutter, quarry: drawQuarry, peatcut: drawPeatCut, boilinghouse: drawBoilingHouse,
  orepit: drawOrePit, smithy: drawSmithy, ropewalk: drawRopewalk, storehouse: drawStorehouse,
  cottage: drawCottage, longhouse: drawLonghouse, stilthouse: drawStilthouse,
  hall: drawHall, chapel: drawChapel, infirmary: drawInfirmary, well: drawWell,
  oysterbed: drawOysterBed, netloft: drawNetLoft, breakwater: drawBreakwater, seadyke: drawSeaDyke,
  sheepfold: drawSheepfold, weaver: drawWeaver, bathhouse: drawBathhouse, exchange: drawExchange,
};

// ---------------------------------------------------------------------------------------------------
// Construction sites and drowned ruins.

function drawConstruction(ctx, w, h, p, fn, o) {
  ctx.fillStyle = 'rgba(122,90,58,0.45)';
  ctx.fillRect(3, 3, w - 6, h - 6);
  ctx.save();
  ctx.setLineDash([3, 2]);
  ctx.strokeStyle = '#efe2b8';
  ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
  ctx.restore();
  if (p > 0) {
    const top = Math.round((h - 2) * (1 - p));
    ctx.save();
    ctx.beginPath();
    ctx.rect(-4, top, w + 8, h - top + 4);
    ctx.clip();
    fn(ctx, w, h, { ...o, working: false, night: 0 });
    ctx.restore();
    // timber scaffold over the unfinished part
    // timber scaffold standing up out of the finished part
    const y0 = Math.max(3, top - 10);
    const poles = [5, w - 6];
    for (let x = 5 + 30; x < w - 20; x += 30) poles.push(x);
    for (const x of poles) beam(ctx, [x, Math.min(h - 4, top + 8), x, y0], C.timberL, 1.5);
    beam(ctx, [3, top + 0.5, w - 3, top + 0.5], C.timberL, 2);
    if (top - 6 > y0) beam(ctx, [poles[0], top, poles[1] > 40 ? 35 : poles[1], y0 + 1], C.timberL, 1);
    if (w > 40) {
      R(ctx, w - 24, Math.max(4, top - 5), 16, 3, '#d9c28c');
      R(ctx, w - 22, Math.max(4, top - 8), 14, 3, '#d9c28c');
    }
  }
  for (const [x, y] of [[2, 2], [w - 5, 2], [2, h - 7], [w - 5, h - 7]]) R(ctx, x, y, 3, 6, C.timberD);
}

function drawDrowned(ctx, w, h, fn, o) {
  R(ctx, 0, 0, w, h, C.waterD, null);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  fn(ctx, w, h, { ...o, working: false, night: 0, unpaid: false });
  // broken roof and snapped beams
  ctx.fillStyle = 'rgba(18,24,26,0.8)';
  poly(ctx, [w * 0.3, h * 0.2, w * 0.45, h * 0.15, w * 0.5, h * 0.32, w * 0.36, h * 0.38], 'rgba(18,24,26,0.8)', null);
  poly(ctx, [w * 0.62, h * 0.3, w * 0.75, h * 0.26, w * 0.72, h * 0.42], 'rgba(18,24,26,0.8)', null);
  beam(ctx, [w * 0.34, h * 0.3, w * 0.5, h * 0.12], C.timberD, 1.5);
  beam(ctx, [w * 0.66, h * 0.36, w * 0.78, h * 0.18], C.timberD, 1.5);
  ctx.fillStyle = 'rgba(47,111,134,0.3)';
  ctx.fillRect(0, 0, w, h);
  const wl = Math.round(h * 0.5);
  ctx.fillStyle = 'rgba(31,78,102,0.8)';
  ctx.fillRect(0, wl, w, h - wl);
  const t = o.t || 0;
  ctx.strokeStyle = C.foam;
  ctx.beginPath();
  for (let y = wl; y < h; y += 7) {
    const off = ((t * 6 + y) % 10);
    for (let x = -10 + off; x < w; x += 12) { ctx.moveTo(x, y + 1); ctx.quadraticCurveTo(x + 3, y - 1, x + 6, y + 1); }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw building `def` (a BUILDINGS entry) with its top-left at pixel (px, py).
 * opts: progress 0..1, season, night 0..1, t seconds, working, unpaid (seawall), drowned.
 */
export function drawBuilding(ctx, def, px, py, opts = {}) {
  const w = (def.w || 1) * TILE;
  const h = (def.h || 1) * TILE;
  const fn = ART[def.id] || drawGeneric;
  const p = opts.progress == null ? 1 : Math.max(0, Math.min(1, opts.progress));
  ctx.save();
  ctx.translate(px, py);
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  if (opts.drowned) drawDrowned(ctx, w, h, fn, opts);
  else if (p < 1) drawConstruction(ctx, w, h, p, fn, opts);
  else fn(ctx, w, h, opts);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------------
// Resource icons, drawn on a 16-unit grid centred on (0, 0) and scaled to `size`.

const ICONS = {
  salt(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7.5, 6);
    ctx.quadraticCurveTo(-5, -1, -1, -5.5);
    ctx.quadraticCurveTo(0, -6.5, 1, -5.5);
    ctx.quadraticCurveTo(5, -1, 7.5, 6);
    ctx.closePath();
    paint(ctx, '#ffffff');
    poly(ctx, [1, -5, 7, 5.5, 2, 5.5], '#d4e4ea', null);
    star(ctx, -2.5, 0.5, 2.2, '#9fd3e6');
    ctx.fillStyle = '#b9d3dc';
    ctx.fillRect(1, 2, 1.5, 1.5);
  },
  fish(ctx) {
    poly(ctx, [3.5, 0, 8, -4.5, 8, 4.5], '#8fb8c8');
    ell(ctx, -1.5, 0, 6.2, 4, '#8fb8c8');
    ell(ctx, -1.5, -1.2, 4.5, 1.6, '#b9d6e0', null);
    line(ctx, [-3, -3, -2, 0, -3, 3], '#4f7888');
    circ(ctx, -5, -0.8, 0.9, INK, null);
  },
  bread(ctx) {
    ell(ctx, 0, 1.5, 7.5, 4.8, '#c98a45');
    ell(ctx, -0.5, 0.2, 6.2, 3.4, '#e0a85e', null);
    line(ctx, [-4, 2, -2, -1.5], '#9a6230', 1.2);
    line(ctx, [-0.5, 2.2, 1.5, -1.6], '#9a6230', 1.2);
    line(ctx, [3, 2, 5, -1.2], '#9a6230', 1.2);
  },
  preserves(ctx) {
    rrect(ctx, -5.5, -3.5, 11, 11, 2.5);
    paint(ctx, '#c46d4a');
    R(ctx, -4.5, -1, 9, 4, '#f3ead6', null);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-4, 4, 1.5, 2.5);
    R(ctx, -4.5, -7, 9, 3.5, '#d8b75a');
    line(ctx, [-2.5, 1, 2.5, 1], '#8a4a30', 1);
  },
  grain(ctx) {
    poly(ctx, [-2, -1, 2, -1, 4, 7.5, -4, 7.5], '#d6b04c');
    for (const [x, y, a] of [[-3.5, -3.5, -0.5], [0, -5, 0], [3.5, -3.5, 0.5]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ell(ctx, 0, 0, 1.9, 3.8, '#e8c45a');
      ctx.restore();
    }
    R(ctx, -3, 1.5, 6, 2, '#8a6a2a', null);
  },
  wood(ctx) {
    for (const [x, y] of [[-3.6, 3.2], [3.6, 3.2], [0, -3]]) {
      circ(ctx, x, y, 3.8, '#d8b07a');
      circ(ctx, x, y, 1.6, null, '#a8774a');
    }
  },
  stone(ctx) {
    const block = (x, y, bw, bh) => {
      R(ctx, x, y + 3, bw, bh, '#9c9b8f');
      R(ctx, x, y, bw, 3.5, '#dcdbd0');
    };
    block(-7.5, 0, 7.5, 4.5);
    block(0.5, 0, 7, 4.5);
    block(-4, -7.5, 8, 4.5);
  },
  peat(ctx) {
    for (const [x, y, bw] of [[-7, 2.5, 7], [0, 2.5, 7], [-3.5, -2, 7], [-2, -6.5, 5]]) {
      R(ctx, x, y, bw, 4.5, '#6e5a3c');
      ctx.fillStyle = '#8a7350';
      ctx.fillRect(x + 1, y + 1, bw - 2, 1);
    }
  },
  kelp(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-3, 3, 3, -1, -1, -8);
    const w0 = ctx.lineWidth;
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#5f8a4a';
    ctx.stroke();
    ctx.lineWidth = w0;
    for (const [x, y, a] of [[-3.5, 3, -0.9], [3, 0, 0.8], [-3, -4, -0.7]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ell(ctx, 0, 0, 3.6, 1.7, '#6f9a52');
      ctx.restore();
    }
    circ(ctx, 1.5, 4, 1.3, '#b2a052');
  },
  ore(ctx) {
    poly(ctx, [-7, 2, -4, -5, 2, -6.5, 7, -2, 6, 5, -1, 7, -6, 5.5], '#a2513a');
    poly(ctx, [-4, -5, 2, -6.5, 1, -1, -3.5, 0], '#c46a4a', null);
    poly(ctx, [1, -1, 7, -2, 6, 5], '#7e3a28', null);
    ctx.fillStyle = '#f0a070';
    ctx.fillRect(-2, -4, 1.5, 1.5);
    ctx.fillRect(-4, 2.5, 1.5, 1.5);
    ctx.fillRect(3, 1, 1.2, 1.2);
    poly(ctx, [-7, 2, -4, -5, 2, -6.5, 7, -2, 6, 5, -1, 7, -6, 5.5], null);
  },
  tools(ctx) {
    ctx.save();
    ctx.rotate(-0.7);
    R(ctx, -1.8, -3, 3.6, 11.5, '#b98450');
    R(ctx, -6.5, -8, 13, 6, '#8aa0ad');
    R(ctx, 3.5, -8, 3, 6, '#6c818e', null);
    ctx.fillStyle = '#d3dee5';
    ctx.fillRect(-5.5, -7, 9, 1.5);
    R(ctx, -6.5, -8, 13, 6, null);
    ctx.restore();
  },
  rope(ctx) {
    ell(ctx, 0, -0.5, 7, 6.5, '#c9b17a');
    ell(ctx, 0, -0.5, 4.8, 4.4, null, '#8a7444');
    ell(ctx, 0, -0.5, 2.5, 2.2, '#7d6a3c');
    ctx.strokeStyle = '#8a7444';
    ctx.beginPath();
    for (let a = 0; a < 12; a++) {
      const an = (a / 12) * TAU;
      ctx.moveTo(Math.cos(an) * 5.6, -0.5 + Math.sin(an) * 5.2);
      ctx.lineTo(Math.cos(an + 0.25) * 6.8, -0.5 + Math.sin(an + 0.25) * 6.3);
    }
    ctx.stroke();
    ell(ctx, 0, -0.5, 7, 6.5, null);
    ctx.beginPath();
    ctx.moveTo(-2, 5.8);
    ctx.quadraticCurveTo(3, 8.5, 8, 6.5);
    const w0 = ctx.lineWidth;
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#c9b17a';
    ctx.stroke();
    ctx.lineWidth = w0;
  },
  wool(ctx) {
    const puffs = [[-4, 1, 3.6], [0, -3, 4], [4, 1, 3.6], [0, 3.5, 3.6], [-3.5, -2.5, 3], [3.5, -2.5, 3]];
    ctx.beginPath();
    for (const [x, y, r] of puffs) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    const w0 = ctx.lineWidth;
    ctx.lineWidth = w0 * 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = w0;
    ctx.fillStyle = '#f2efe6';
    ctx.fill();
    ctx.strokeStyle = '#c8c2b0';
    ctx.beginPath();
    ctx.arc(-1, 0, 2.2, 0.3, 2.6);
    ctx.moveTo(4.5, -1);
    ctx.arc(2.5, -1, 2, 0, 2.2);
    ctx.stroke();
  },
  cloaks(ctx) {
    poly(ctx, [-4, -3, 4, -3, 7, 7.5, -7, 7.5], '#b5523b');
    poly(ctx, [0, -3, 4, -3, 7, 7.5, 1.5, 7.5], '#8f3c2b', null);
    ctx.beginPath();
    ctx.arc(0, -3, 4.5, Math.PI, TAU);
    ctx.closePath();
    paint(ctx, '#c96650');
    ell(ctx, 0, -3.5, 2.4, 2, '#5e2620', null);
    poly(ctx, [-4, -3, 4, -3, 7, 7.5, -7, 7.5], null);
    line(ctx, [-2, 0, -3, 7], '#8f3c2b');
    circ(ctx, 0, -1, 1.3, C.gold);
  },
  ale(ctx) {
    ctx.beginPath();
    ctx.arc(4.8, 1.5, 3.2, -Math.PI / 2, Math.PI / 2);
    const w0 = ctx.lineWidth;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#b06a1c';
    ctx.stroke();
    ctx.lineWidth = w0;
    R(ctx, -5.5, -3.5, 10, 11, '#d88b2c');
    R(ctx, -5.5, -1, 10, 1.5, '#9a5a1a', null);
    R(ctx, -5.5, 4, 10, 1.5, '#9a5a1a', null);
    R(ctx, -5.5, -3.5, 10, 11, null);
    for (const [x, r] of [[-4, 2.4], [-0.5, 2.8], [3, 2.4]]) circ(ctx, x, -4, r, '#ffffff', null);
    ctx.beginPath();
    ctx.moveTo(-6.4, -3.5);
    ctx.arc(-4, -4, 2.4, Math.PI, TAU * 0.83);
    ctx.arc(-0.5, -4.8, 2.8, Math.PI * 1.15, TAU * 0.92);
    ctx.arc(3, -4, 2.4, Math.PI * 1.2, TAU);
    ctx.strokeStyle = INK;
    ctx.stroke();
  },
};

function withUnitGrid(ctx, cx, cy, size, draw) {
  const u = size / 16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(u, u);
  ctx.lineWidth = 1 / u;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  draw(ctx, u);
  ctx.restore();
}

/** A crisp icon for resource `id`, centred at (cx, cy), `size` px across (reads at 14..22). */
export function drawResourceIcon(ctx, id, cx, cy, size = 18) {
  const f = ICONS[id];
  withUnitGrid(ctx, cx, cy, size, (c) => {
    if (f) f(c);
    else R(c, -6, -6, 12, 12, '#c9b17a');
  });
}

const CATS = {
  coast(ctx) {
    circ(ctx, 0, 0, 7.5, '#2f6f86');
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(-3, -5, 2, -2);
    ctx.quadraticCurveTo(-1, -1, 0, 2);
    ctx.quadraticCurveTo(3, 0, 7, 2);
    ctx.lineTo(6, 5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    paint(ctx, '#e9f6f2', null);
    circ(ctx, 0, 0, 7.5, null);
  },
  food(ctx) {
    circ(ctx, 0, 0, 7.5, '#e9d39a');
    ctx.save();
    ctx.scale(0.8, 0.8);
    ICONS.bread(ctx);
    ctx.restore();
  },
  industry(ctx) {
    circ(ctx, 0, 0, 7.5, '#8b6a52');
    ctx.save();
    ctx.scale(0.75, 0.75);
    ICONS.tools(ctx);
    ctx.restore();
  },
  homes(ctx) {
    circ(ctx, 0, 0, 7.5, '#8fb36a');
    poly(ctx, [-5, -0.5, 0, -5.5, 5, -0.5], '#b5523b');
    R(ctx, -3.8, -0.5, 7.6, 5.5, '#f1ece0');
    R(ctx, -1, 1.5, 2, 3.5, '#5b3d27', null);
  },
  civic(ctx) {
    circ(ctx, 0, 0, 7.5, '#55687a');
    line(ctx, [-3, 5.5, -3, -5.5], '#f1ece0', 1.4);
    poly(ctx, [-2.5, -5.5, 5, -4, -2.5, -0.5], '#e0a83a');
  },
};

/** An icon for build category `catId` (coast, food, industry, homes, civic), centred at (cx, cy). */
export function drawCategoryIcon(ctx, catId, cx, cy, size = 18) {
  const f = CATS[catId];
  withUnitGrid(ctx, cx, cy, size, (c) => {
    if (f) f(c);
    else circ(c, 0, 0, 7, '#a9bcbf');
  });
}
