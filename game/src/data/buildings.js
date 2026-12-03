// Every building of Saltmarrow as data: its footprint, what it costs, where it may stand, how many work
// there, what one work cycle takes in and gives out, and which building must stand first. The build
// menu, the placement check, the workers and the renderer all read this one table.
//
// place:  'edge'   a land tile with the flats directly south of it (the shore)
//         'flat'   a tidal-flat tile (the shallow row in front of the shore)
//         'bog' | 'rock' | 'woods'  land that touches that terrain
//         'meadow' grass, meadow or polder only
//         'land'   any dry land
// recipe: one cycle of `hours` of work turns `in` (taken from the stores) into `out` (carried to a store).
// boost:  what scales the output: 'sun' (weather), 'season' (barley), 'tools' (+25% while tools last).

export const CATEGORIES = [
  { id: 'coast', name: 'Coast', key: 'C' },
  { id: 'food', name: 'Food', key: 'F' },
  { id: 'industry', name: 'Industry', key: 'I' },
  { id: 'homes', name: 'Homes', key: 'H' },
  { id: 'civic', name: 'Civic', key: 'V' },
];

export const BUILDINGS = [
  // ---- Coast: the rule itself ----
  {
    id: 'seawall', name: 'Seawall', cat: 'coast', w: 1, h: 1, place: 'edge',
    cost: { stone: 5, wood: 2 }, buildHours: 6, workers: 0,
    desc: 'Holds its column. Paid 2 salt a spring tide, 4 a surge.',
  },
  {
    id: 'saltpan', name: 'Salt Pan', cat: 'coast', w: 1, h: 1, place: 'flat',
    cost: { wood: 4 }, buildHours: 4, workers: 1,
    recipe: { hours: 3, in: {}, out: { salt: 4 } }, boost: 'sun',
    desc: 'Evaporates the flats into salt. Sun is everything.',
  },
  {
    id: 'weir', name: 'Fish Weir', cat: 'coast', w: 1, h: 1, place: 'flat',
    cost: { wood: 6 }, buildHours: 5, workers: 1,
    recipe: { hours: 4, in: {}, out: { fish: 4 } },
    desc: 'Wattle fence that traps fish on the ebb.',
  },
  {
    id: 'kelprake', name: 'Kelp Rake', cat: 'coast', w: 1, h: 1, place: 'flat',
    cost: { wood: 3 }, buildHours: 3, workers: 1,
    recipe: { hours: 3, in: {}, out: { kelp: 3 } },
    desc: 'Rakes kelp off the flats for rope and the boiling house.',
  },
  {
    id: 'windpump', name: 'Windpump', cat: 'coast', w: 1, h: 1, place: 'flat', requires: 'ropewalk',
    cost: { wood: 10, rope: 4, tools: 2 }, buildHours: 10, workers: 1,
    recipe: { hours: 20, in: {}, out: {} },
    desc: 'Drains its flat into polder: the sea gives a row back.',
  },
  {
    id: 'oysterbed', name: 'Oyster Bed', cat: 'coast', w: 1, h: 1, place: 'flat', requires: 'weir',
    cost: { wood: 5 }, buildHours: 4, workers: 1,
    recipe: { hours: 4, in: {}, out: { fish: 3 } },
    desc: 'Racks of oysters: food from the flats in every season.',
  },
  {
    id: 'breakwater', name: 'Breakwater', cat: 'coast', w: 2, h: 1, place: 'edge', requires: 'quarry', saltRate: 1,
    cost: { stone: 14, tools: 1 }, buildHours: 14, workers: 0,
    desc: 'Holds two columns for 1 salt a column each tide row.',
  },
  {
    id: 'seadyke', name: 'Sea Dyke', cat: 'coast', w: 3, h: 1, place: 'edge', requires: 'smithy', saltRate: 1,
    cost: { stone: 24, rope: 3, tools: 2 }, buildHours: 24, workers: 0,
    desc: 'An earth bank for three columns, 1 salt a column a row.',
  },
  {
    id: 'netloft', name: 'Net Loft', cat: 'coast', w: 2, h: 2, place: 'land', requires: 'ropewalk',
    cost: { wood: 12, rope: 2 }, buildHours: 12, workers: 1,
    recipe: { hours: 5, in: { rope: 1 }, out: { fish: 7 } },
    desc: 'Rope into deep-water nets: 1 rope brings in 7 fish.',
  },
  {
    id: 'tideclock', name: 'Tide Clock', cat: 'coast', w: 1, h: 2, place: 'land', requires: 'saltpan',
    cost: { wood: 8, stone: 8, tools: 1 }, buildHours: 12, workers: 0,
    desc: 'Reads the moon: the almanac shows 4 nights ahead, not 1.',
  },
  {
    id: 'lighthouse', name: 'Lighthouse', cat: 'coast', w: 2, h: 2, place: 'edge', requires: 'smithy',
    cost: { stone: 24, wood: 10, tools: 3 }, buildHours: 30, workers: 1,
    desc: 'Guides the cogs: more traders, settlers, and weirs +1.',
  },

  // ---- Food ----
  {
    id: 'barley', name: 'Barley Plot', cat: 'food', w: 2, h: 2, place: 'meadow',
    cost: { wood: 4 }, buildHours: 6, workers: 2,
    recipe: { hours: 6, in: {}, out: { grain: 3 } }, boost: 'season',
    desc: 'Grain in Thaw and High Sun. Nothing grows in Rime.',
  },
  {
    id: 'bakehouse', name: 'Bakehouse', cat: 'food', w: 2, h: 2, place: 'land', requires: 'barley',
    cost: { wood: 10, stone: 8 }, buildHours: 14, workers: 1,
    recipe: { hours: 4, in: { grain: 2, peat: 1 }, out: { bread: 5 } },
    desc: '2 grain and 1 peat bake 5 loaves. Bread keeps a week.',
  },
  {
    id: 'smokehouse', name: 'Smokehouse', cat: 'food', w: 2, h: 2, place: 'land', requires: 'weir',
    cost: { wood: 12, stone: 4 }, buildHours: 12, workers: 1,
    recipe: { hours: 4, in: { fish: 3, salt: 1 }, out: { preserves: 4 } },
    desc: 'Salts fish into preserves that never spoil. Uses salt.',
  },
  {
    id: 'alehouse', name: 'Alehouse', cat: 'food', w: 2, h: 2, place: 'land', requires: 'barley',
    cost: { wood: 12, stone: 6 }, buildHours: 14, workers: 1,
    recipe: { hours: 5, in: { grain: 2 }, out: { ale: 3 } },
    desc: 'Grain into ale. Ale at supper lifts spirit.',
  },
  {
    id: 'granary', name: 'Granary', cat: 'food', w: 2, h: 2, place: 'land', requires: 'barley',
    cost: { wood: 14, stone: 10 }, buildHours: 16, workers: 0,
    desc: 'Dry store: fish and bread spoil half as fast.',
  },

  // ---- Industry ----
  {
    id: 'woodcutter', name: "Woodcutter's Hut", cat: 'industry', w: 2, h: 2, place: 'woods',
    cost: { wood: 6 }, buildHours: 6, workers: 2,
    recipe: { hours: 4, in: {}, out: { wood: 4 } }, boost: 'tools',
    desc: 'Fells the hill pines. Tools make it quicker.',
  },
  {
    id: 'quarry', name: 'Quarry', cat: 'industry', w: 2, h: 2, place: 'rock',
    cost: { wood: 8 }, buildHours: 8, workers: 2,
    recipe: { hours: 4, in: {}, out: { stone: 4 } }, boost: 'tools',
    desc: 'Cuts stone for walls. Every seawall is 5 stone.',
  },
  {
    id: 'peatcut', name: 'Peat Cutting', cat: 'industry', w: 2, h: 2, place: 'bog',
    cost: { wood: 4 }, buildHours: 5, workers: 2,
    recipe: { hours: 4, in: {}, out: { peat: 5 } },
    desc: 'Peat warms homes in Gale and Rime, and fires ovens.',
  },
  {
    id: 'boilinghouse', name: 'Boiling House', cat: 'industry', w: 2, h: 2, place: 'land', requires: 'kelprake',
    cost: { wood: 10, stone: 10 }, buildHours: 14, workers: 1,
    recipe: { hours: 5, in: { kelp: 3, peat: 2 }, out: { salt: 3 } },
    desc: 'Boils kelp ash into salt, sun or none. Burns peat.',
  },
  {
    id: 'orepit', name: 'Bog-Iron Pit', cat: 'industry', w: 2, h: 2, place: 'bog', requires: 'peatcut',
    cost: { wood: 8 }, buildHours: 8, workers: 1,
    recipe: { hours: 6, in: {}, out: { ore: 2 } },
    desc: 'Digs red bog iron out of the fen.',
  },
  {
    id: 'smithy', name: 'Smithy', cat: 'industry', w: 2, h: 2, place: 'land', requires: 'orepit',
    cost: { wood: 10, stone: 12 }, buildHours: 16, workers: 1,
    recipe: { hours: 6, in: { ore: 2, peat: 1 }, out: { tools: 1 } },
    desc: 'Forges tools: needed for pumps, clocks and the light.',
  },
  {
    id: 'ropewalk', name: 'Ropewalk', cat: 'industry', w: 3, h: 1, place: 'land', requires: 'kelprake',
    cost: { wood: 12 }, buildHours: 10, workers: 1,
    recipe: { hours: 5, in: { kelp: 3 }, out: { rope: 2 } },
    desc: 'Twists kelp into rope for windpumps and stilts.',
  },
  {
    id: 'sheepfold', name: 'Sheepfold', cat: 'industry', w: 2, h: 2, place: 'meadow',
    cost: { wood: 10, stone: 4 }, buildHours: 10, workers: 1,
    recipe: { hours: 6, in: {}, out: { wool: 3 } },
    desc: 'Salt-marsh sheep: wool for the weaver.',
  },
  {
    id: 'weaver', name: "Weaver's Shed", cat: 'industry', w: 2, h: 2, place: 'land', requires: 'sheepfold',
    cost: { wood: 10, stone: 6 }, buildHours: 12, workers: 1,
    recipe: { hours: 5, in: { wool: 2 }, out: { cloaks: 1 } },
    desc: 'Wool into oiled cloaks. Cloaked colonists feel half the cold.',
  },
  {
    id: 'exchange', name: 'Salt Exchange', cat: 'industry', w: 2, h: 2, place: 'land', requires: 'lighthouse',
    cost: { wood: 16, stone: 12 }, buildHours: 18, workers: 1,
    recipe: { hours: 6, in: { salt: 8 }, out: { tools: 2 } },
    desc: 'Sells salt to passing cogs: 8 salt buys 2 tools.',
  },
  {
    id: 'storehouse', name: 'Storehouse', cat: 'industry', w: 2, h: 2, place: 'land',
    cost: { wood: 16, stone: 4 }, buildHours: 12, workers: 0, store: 200,
    desc: 'Another drop-off point, and 200 more storage.',
  },

  // ---- Homes ----
  {
    id: 'cottage', name: 'Cottage', cat: 'homes', w: 2, h: 2, place: 'land',
    cost: { wood: 12, stone: 4 }, buildHours: 10, workers: 0, beds: 3,
    desc: 'Beds for 3. Burns peat on cold nights.',
  },
  {
    id: 'longhouse', name: 'Longhouse', cat: 'homes', w: 3, h: 2, place: 'land', requires: 'quarry',
    cost: { wood: 20, stone: 14 }, buildHours: 18, workers: 0, beds: 6,
    desc: 'Beds for 6 round one hearth: half the peat a head.',
  },
  {
    id: 'stilthouse', name: 'Stilt House', cat: 'homes', w: 2, h: 2, place: 'land', requires: 'ropewalk',
    cost: { wood: 18, rope: 3 }, buildHours: 14, workers: 0, beds: 3, stilts: true,
    desc: 'Beds for 3 on piles. The sea cannot drown it.',
  },

  // ---- Civic ----
  {
    id: 'hall', name: 'Hall of Tallies', cat: 'civic', w: 3, h: 2, place: 'land', unique: true, nobuild: true,
    cost: {}, buildHours: 0, workers: 0, store: 400, beds: 2,
    desc: 'The colony ledger and main store. If it drowns, Saltmarrow ends.',
  },
  {
    id: 'chapel', name: 'Chapel of the Ebb', cat: 'civic', w: 2, h: 2, place: 'land',
    cost: { wood: 10, stone: 16 }, buildHours: 18, workers: 0,
    desc: 'Evening prayers: +12 spirit for all, +20 after a drowning.',
  },
  {
    id: 'infirmary', name: 'Infirmary', cat: 'civic', w: 2, h: 2, place: 'land', requires: 'chapel',
    cost: { wood: 12, stone: 10, tools: 1 }, buildHours: 16, workers: 1,
    desc: 'Nurses the chilled and the sick back to work.',
  },
  {
    id: 'bathhouse', name: 'Bathhouse', cat: 'civic', w: 2, h: 2, place: 'land', requires: 'peatcut',
    cost: { wood: 12, stone: 12 }, buildHours: 16, workers: 1,
    recipe: { hours: 6, in: { peat: 2 }, out: {} },
    desc: 'Hot water against the sea cold: +8 spirit on days it is fired.',
  },
  {
    id: 'well', name: 'Well', cat: 'civic', w: 1, h: 1, place: 'land',
    cost: { stone: 5 }, buildHours: 5, workers: 0,
    desc: 'Fresh water: homes within 5 tiles rest better.',
  },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

/** The resources shown in the top bar, in order, with the colour of their icon. */
export const RESOURCES = [
  { id: 'salt', name: 'Salt', color: '#ffffff' },
  { id: 'fish', name: 'Fish', color: '#8fb8c8' },
  { id: 'bread', name: 'Bread', color: '#d9a35b' },
  { id: 'preserves', name: 'Preserves', color: '#c46d4a' },
  { id: 'grain', name: 'Grain', color: '#e8cf6a' },
  { id: 'wood', name: 'Wood', color: '#a8774a' },
  { id: 'stone', name: 'Stone', color: '#b9b9ad' },
  { id: 'peat', name: 'Peat', color: '#6e5a3c' },
  { id: 'kelp', name: 'Kelp', color: '#5f8a4a' },
  { id: 'ore', name: 'Bog Iron', color: '#a2513a' },
  { id: 'tools', name: 'Tools', color: '#8aa0ad' },
  { id: 'rope', name: 'Rope', color: '#c9b17a' },
  { id: 'ale', name: 'Ale', color: '#d88b2c' },
  { id: 'wool', name: 'Wool', color: '#f2efe6' },
  { id: 'cloaks', name: 'Cloaks', color: '#b5523b' },
];

/** Which resources are food, eaten in this order (what spoils first is eaten first). */
export const FOODS = ['fish', 'bread', 'grain', 'preserves'];
/** The share of each food that spoils overnight (halved by a Granary). */
export const SPOIL = { fish: 0.2, bread: 0.08, grain: 0.02, preserves: 0 };
