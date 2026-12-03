// Fixed numbers of Saltmarrow: the canvas layout, the map grid, the clock and the tide's salt price.
// Everything that is a rule of the colony (what a building makes, what a tide costs) lives here or
// in the data/ tables, so the simulation files only say how the rules play out.

/** The logical canvas; the page scales it to fit the window and keeps the aspect. */
export const VIEW = { width: 1280, height: 720 };

/** The map: 29 columns by 20 rows of 32 px tiles, north at the top and the sea to the south. */
export const TILE = 32;
export const COLS = 29;
export const ROWS = 20;
export const MAP = { x: 8, y: 60, width: COLS * TILE, height: ROWS * TILE };

/** The right-hand panel beside the map, and the top bar above both. */
export const PANEL = { x: 944, y: 60, width: 328, height: 652 };
export const TOPBAR = { height: 54 };

/** The simulation's fixed step, in game hours. One game hour lasts 1.6 s at 1x speed. */
export const STEP_HOURS = 1 / 30;
export const SECONDS_PER_HOUR = 1.6;
export const SPEEDS = [0, 1, 2, 4, 8];

/** The working day and the night. The tide comes in at high water, 02:00. */
export const DAWN = 6;
export const DUSK = 20;
export const HIGH_WATER = 2;

/** The calendar: four seasons of ten days. */
export const DAYS_PER_SEASON = 10;
export const SEASONS = [
  { id: 'thaw', name: 'Thaw', storm: 0.08, sun: 0.45, cold: 1, grain: 1.0, tint: '#cfe6c4' },
  { id: 'highsun', name: 'High Sun', storm: 0.03, sun: 0.7, cold: 0, grain: 1.4, tint: '#f2e3a6' },
  { id: 'gale', name: 'Gale', storm: 0.2, sun: 0.3, cold: 1, grain: 0.6, tint: '#d9b98a' },
  { id: 'rime', name: 'Rime', storm: 0.26, sun: 0.2, cold: 2, grain: 0, tint: '#dfe8ef' },
];

/**
 * The moon's tide over an 8-night cycle: 0 is a neap tide (the sea stays put), 1 a spring tide (it takes
 * one row from every open column). A storm surge adds one row on top.
 */
export const MOON_TIDES = [1, 0, 0, 0, 1, 0, 0, 0];
export const MOON_NAMES = ['New', 'Waxing', 'Half', 'Gibbous', 'Full', 'Waning', 'Last', 'Old'];

/** The salt a paid wall costs per row of tide it holds back. */
export const SALT_PER_TIDE_ROW = 2;

/** Needs, each 0..100. Below the warning mark the colonist works slower; at zero they suffer. */
export const NEED_WARN = 35;
export const WALK_TILES_PER_HOUR = 9;

/** The colony's starting stock. */
export const START_STOCK = {
  salt: 24, fish: 14, grain: 10, bread: 6, preserves: 8, wood: 40, stone: 26, peat: 12, kelp: 4, ore: 0,
  tools: 4, rope: 0, ale: 0, wool: 0, cloaks: 0,
};

/** Shared colours: one palette for the whole game. */
export const PALETTE = {
  ink: '#1d2a2f',
  paper: '#f3ead6',
  paperDark: '#e2d4b4',
  paperEdge: '#a8916a',
  sea: '#2f6f86',
  seaDeep: '#1f4e66',
  flat: '#7fb6b4',
  foam: '#e9f6f2',
  sand: '#e3cf9a',
  grass: '#8fb36a',
  grassDark: '#7aa25a',
  meadow: '#a7c47a',
  bog: '#6b6a45',
  rock: '#9a9a8e',
  pine: '#3f6b46',
  polder: '#9cc27a',
  salt: '#ffffff',
  rust: '#b5523b',
  danger: '#d23b2f',
  ok: '#3e8e5a',
  gold: '#e0a83a',
  panel: '#22343b',
  panelLight: '#2f4750',
  text: '#f4efe2',
  textDim: '#a9bcbf',
};
