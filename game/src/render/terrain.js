// The ground and the water. Land tiles are painted once into an offscreen layer (again only when the
// shoreline or the season changes); the sea, its waves, the foam on the tide line and the glitter on the
// flats are painted live over it every frame.
import { COLS, MAP, PALETTE, ROWS, TILE } from '../config.js';
import { hashInts } from '../random.js';
import { idx, T_BOG, T_FLAT, T_GRASS, T_MEADOW, T_PINE, T_POLDER, T_ROCK, T_SAND, T_SEA } from '../sim/map.js';

const GROUND = {
  thaw: { grass: '#8db866', grass2: '#7fa95a', meadow: '#a5c873', flower: '#f4e7a1', pine: '#3d6a45', pine2: '#2f5638' },
  highsun: { grass: '#a2b95d', grass2: '#93ab52', meadow: '#c3c56c', flower: '#f6d35b', pine: '#3f6a40', pine2: '#30553a' },
  gale: { grass: '#9e9f5c', grass2: '#8c8c50', meadow: '#b7a463', flower: '#d78a4a', pine: '#3d5f45', pine2: '#2f4b38' },
  rime: { grass: '#e3e9ea', grass2: '#cfd9dc', meadow: '#eef1f0', flower: '#ffffff', pine: '#3f5d55', pine2: '#2f4a44' },
};

function noise(col, row, k) {
  return (hashInts(col, row, k) % 1000) / 1000;
}

function paintGrass(g, x, y, col, row, p, meadow) {
  g.fillStyle = meadow ? p.meadow : noise(col, row, 1) < 0.5 ? p.grass : p.grass2;
  g.fillRect(x, y, TILE, TILE);
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let i = 0; i < 4; i += 1) {
    const tx = x + 3 + noise(col, row, 10 + i) * 26;
    const ty = y + 4 + noise(col, row, 20 + i) * 24;
    g.fillRect(tx, ty, 2, 3);
  }
  if (meadow) {
    g.fillStyle = p.flower;
    for (let i = 0; i < 3; i += 1) g.fillRect(x + 4 + noise(col, row, 30 + i) * 24, y + 4 + noise(col, row, 40 + i) * 24, 2, 2);
  }
}

function paintPine(g, x, y, col, row, p) {
  paintGrass(g, x, y, col, row, p, false);
  const trees = 2 + Math.floor(noise(col, row, 3) * 2);
  for (let i = 0; i < trees; i += 1) {
    const cx = x + 7 + noise(col, row, 50 + i) * 18;
    const cy = y + 9 + noise(col, row, 60 + i) * 14;
    g.fillStyle = 'rgba(20,40,25,0.3)';
    g.beginPath();
    g.ellipse(cx + 3, cy + 7, 7, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = p.pine2;
    g.beginPath();
    g.moveTo(cx, cy - 10);
    g.lineTo(cx + 8, cy + 6);
    g.lineTo(cx - 8, cy + 6);
    g.closePath();
    g.fill();
    g.fillStyle = p.pine;
    g.beginPath();
    g.moveTo(cx, cy - 10);
    g.lineTo(cx + 4, cy + 4);
    g.lineTo(cx - 6, cy + 5);
    g.closePath();
    g.fill();
  }
}

function paintRock(g, x, y, col, row) {
  g.fillStyle = noise(col, row, 4) < 0.5 ? '#9b9a8d' : '#a6a597';
  g.fillRect(x, y, TILE, TILE);
  g.strokeStyle = 'rgba(40,40,35,0.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + 4 + noise(col, row, 5) * 8, y + 2);
  g.lineTo(x + 12 + noise(col, row, 6) * 10, y + 16);
  g.lineTo(x + 6 + noise(col, row, 7) * 20, y + 30);
  g.stroke();
  g.fillStyle = '#bdbcae';
  g.beginPath();
  g.ellipse(x + 20 + noise(col, row, 8) * 6, y + 10 + noise(col, row, 9) * 10, 6, 4, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(x + 16 + noise(col, row, 8) * 6, y + 14 + noise(col, row, 9) * 10, 10, 2);
}

function paintBog(g, x, y, col, row, season) {
  g.fillStyle = season === 'rime' ? '#a7a68a' : '#6e6c45';
  g.fillRect(x, y, TILE, TILE);
  g.fillStyle = season === 'rime' ? '#c9d6dc' : '#4a5a4a';
  g.beginPath();
  g.ellipse(x + 10 + noise(col, row, 11) * 12, y + 12 + noise(col, row, 12) * 10, 7, 4, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#8f8a4f';
  g.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    const rx = x + 4 + noise(col, row, 70 + i) * 24;
    const ry = y + 26 - noise(col, row, 80 + i) * 6;
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx + 1, ry - 7);
    g.stroke();
  }
}

function paintSand(g, x, y, col, row, season) {
  g.fillStyle = season === 'rime' ? '#e9e4d4' : PALETTE.sand;
  g.fillRect(x, y, TILE, TILE);
  g.fillStyle = 'rgba(120,90,40,0.18)';
  for (let i = 0; i < 5; i += 1) g.fillRect(x + noise(col, row, 90 + i) * 30, y + noise(col, row, 95 + i) * 30, 2, 1);
}

function paintPolder(g, x, y, col, row) {
  g.fillStyle = noise(col, row, 13) < 0.5 ? '#9cc77a' : '#94c072';
  g.fillRect(x, y, TILE, TILE);
  g.fillStyle = '#5f9fa8';
  g.fillRect(x, y + TILE - 4, TILE, 2);
  g.fillStyle = 'rgba(255,255,255,0.15)';
  g.fillRect(x + 2, y + 6, TILE - 4, 1);
}

/** Paint every land tile (and the flats' and sea's base colour) into an offscreen layer. */
export function paintGround(layer, world, season) {
  const g = layer.getContext('2d');
  const p = GROUND[season];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const x = col * TILE;
      const y = row * TILE;
      const code = world.terrain[idx(col, row)];
      if (code === T_GRASS) paintGrass(g, x, y, col, row, p, false);
      else if (code === T_MEADOW) paintGrass(g, x, y, col, row, p, true);
      else if (code === T_PINE) paintPine(g, x, y, col, row, p);
      else if (code === T_ROCK) paintRock(g, x, y, col, row);
      else if (code === T_BOG) paintBog(g, x, y, col, row, season);
      else if (code === T_SAND) paintSand(g, x, y, col, row, season);
      else if (code === T_POLDER) paintPolder(g, x, y, col, row);
      else if (code === T_FLAT) {
        g.fillStyle = season === 'rime' ? '#9cc3c4' : PALETTE.flat;
        g.fillRect(x, y, TILE, TILE);
      } else {
        g.fillStyle = PALETTE.sea;
        g.fillRect(x, y, TILE, TILE);
      }
    }
  }
}

/** The live water: depth shading, moving wave strokes, foam on the shore, glints on the flats. */
export function drawWater(ctx, world, t) {
  for (let col = 0; col < COLS; col += 1) {
    const shore = world.shore[col];
    const x = MAP.x + col * TILE;
    for (let row = shore; row < ROWS; row += 1) {
      const y = MAP.y + row * TILE;
      const depth = row - shore;
      if (depth === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        const glint = (Math.sin(t * 2 + col * 1.7) + 1) / 2;
        ctx.fillRect(x + 6 + glint * 14, y + 10, 5, 1);
        ctx.fillRect(x + 18 - glint * 10, y + 22, 4, 1);
        continue;
      }
      ctx.fillStyle = `rgba(16,52,72,${Math.min(0.55, 0.12 * depth)})`;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(220,240,240,0.28)';
      ctx.lineWidth = 1.2;
      const phase = t * 0.9 + col * 0.6 + row * 1.3;
      const wx = x + ((phase * 8) % TILE);
      ctx.beginPath();
      ctx.moveTo(wx - 6, y + 12 + Math.sin(phase) * 2);
      ctx.quadraticCurveTo(wx, y + 8 + Math.sin(phase) * 2, wx + 6, y + 12 + Math.sin(phase) * 2);
      ctx.stroke();
    }
    // Foam where the flats meet the sand, and where the open sea meets the flats.
    const fy = MAP.y + shore * TILE;
    ctx.fillStyle = PALETTE.foam;
    for (let k = 0; k < 4; k += 1) {
      const w = 5 + ((Math.sin(t * 1.3 + col + k) + 1) * 3);
      ctx.fillRect(x + k * 8, fy - 1 + Math.sin(t * 2 + k + col) * 1, w, 2);
    }
    ctx.fillStyle = 'rgba(233,246,242,0.55)';
    ctx.fillRect(x, fy + TILE - 1, TILE, 2);
  }
}

/** A signature of everything the ground layer depends on: repaint when it changes. */
export function groundKey(world, season) {
  return `${season}:${world.shore.join(',')}:${world.stats.reclaimed}`;
}

export { T_SEA };
