// The colony as one object and its clock. createWorld lays out the founding village from the seed;
// stepWorld advances the game hours, runs the colonists, and fires the day's fixed moments: dawn (meals,
// spirit, weather, settlers, the day's event), dusk, the cold night's peat at 22:00, and high water at
// 02:00, when the sea takes its rows.
import { COLS, DAWN, DUSK, HIGH_WATER, START_STOCK } from '../config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { FOUNDERS, TRAITS } from '../data/colonists.js';
import { EVENTS } from '../data/events.js';
import { createRandom, dayRandom } from '../random.js';
import { forecast, seasonOf, tideFor, weatherFor } from './almanac.js';
import { createColonist, newSettler, stepColonist } from './colonists.js';
import { generateMap } from './map.js';
import { departures, foodDays, serveMeals, settleSpirit, spoilFood, warmHomes } from './needs.js';
import { crowded, findSpot } from './siting.js';
import { addBuilding, countBuilt, hasBuilt, removeBuilding, storeCapacity } from './structures.js';
import { guardOf, resolveTide } from './tide.js';

/** The order jobs are filled in when there are not enough hands. */
const JOB_PRIORITY = [
  'saltpan', 'weir', 'oysterbed', 'barley', 'peatcut', 'woodcutter', 'quarry', 'kelprake', 'smokehouse', 'netloft',
  'bakehouse', 'boilinghouse', 'windpump', 'orepit', 'smithy', 'ropewalk', 'sheepfold', 'weaver', 'alehouse',
  'infirmary', 'bathhouse', 'exchange', 'lighthouse',
];

export function createWorld(seed) {
  const { terrain, shore } = generateMap(seed);
  const world = {
    seed,
    random: createRandom(seed ^ 0x9e3779b9),
    terrain,
    shore,
    occupy: new Int32Array(terrain.length),
    buildings: [],
    byId: new Map(),
    colonists: [],
    nextUid: 1,
    clock: DAWN,
    day: 0,
    hour: DAWN,
    weather: weatherFor(seed, 0),
    stock: { ...START_STOCK },
    made: {},
    flags: {},
    fx: [],
    ledger: [],
    history: [],
    pending: null,
    lastEvent: null,
    lastTide: null,
    recentDrowning: 0,
    builderReserve: 2,
    saltWanted: 24, // salt the walls will want for two spring tides; set again each dawn
    jobsDirty: true,
    over: null,
    stats: { rowsLost: 0, saltToSea: 0, drowned: 0, reclaimed: 0, spoiled: 0, peatBurned: 0, departed: 0, arrived: 0, toolsWorn: 0, built: 0 },
  };
  world.has = (type) => hasBuilt(world, type);
  world.count = (type) => countBuilt(world, type);
  world.log = (text, tone = 'info') => {
    world.ledger.unshift({ day: world.day, hour: Math.floor(world.hour), text, tone });
    if (world.ledger.length > 60) world.ledger.length = 60;
  };
  world.deliver = (res, amount) => {
    const cap = storeCapacity(world);
    const held = Object.values(world.stock).reduce((a, b) => a + b, 0);
    const room = Math.max(0, cap - held);
    const kept = Math.min(room, amount);
    world.stock[res] = (world.stock[res] ?? 0) + kept;
    if (kept < amount && !world.flags.fullWarned) {
      world.flags.fullWarned = true;
      world.log('The stores are full: build a Storehouse or goods are left to rot.', 'bad');
    }
  };
  world.completeBuilding = (b) => {
    b.progress = 1;
    b.builtDay = world.day;
    world.stats.built += 1;
    world.jobsDirty = true;
    for (const p of world.colonists) if (p.site === b.uid) p.site = null;
    world.log(`${b.def.name} finished.`, 'good');
    if (b.def.beds) assignHomes(world);
  };
  world.drown = (b) => {
    world.fx.push({ kind: 'drown', col: b.col, row: b.row, w: b.def.w, h: b.def.h, type: b.type, age: 0 });
    removeBuilding(world, b);
    world.stats.drowned += 1;
    world.recentDrowning = Math.min(3, world.recentDrowning + 1);
    world.jobsDirty = true;
    if (b.type === 'hall') world.over = { reason: 'The sea took the Hall of Tallies.', day: world.day };
    if (b.def.beds) assignHomes(world);
  };
  world.demolish = (b) => {
    if (b.type === 'hall') return;
    const share = b.progress >= 1 ? 0.5 : 1;
    for (const [res, n] of Object.entries(b.def.cost)) world.stock[res] = (world.stock[res] ?? 0) + Math.floor(n * share);
    removeBuilding(world, b);
    world.jobsDirty = true;
    if (b.def.beds) assignHomes(world);
    world.log(`${b.def.name} pulled down; ${share === 1 ? 'all' : 'half'} its materials saved.`, 'info');
  };
  foundVillage(world);
  world.log('Eight founders raise the Hall of Tallies above the flats. The sea takes a row every night, unless the wall is paid in salt.', 'good');
  recordHistory(world);
  return world;
}

/** The founding village: the Hall, two cottages, three paid walls with a pan before them, a weir and the first trades. */
function foundVillage(world) {
  const mid = 14;
  const hallRow = Math.min(world.shore[13], world.shore[14], world.shore[15]) - 7;
  addBuilding(world, 'hall', 13, hallRow, 1);
  const place = (type, col, row) => {
    const spot = findSpot(world, type, col, row, true, (c, r, def) => crowded(world, c, r, def));
    if (spot) return addBuilding(world, type, spot.col, spot.row, 1);
    return null;
  };
  place('cottage', mid - 4, hallRow + 1);
  place('cottage', mid + 4, hallRow + 1);
  place('cottage', mid - 3, hallRow - 3);
  for (let col = 11; col <= 17; col += 1) addBuilding(world, 'seawall', col, world.shore[col] - 1, 1);
  addBuilding(world, 'saltpan', 14, world.shore[14], 1);
  addBuilding(world, 'saltpan', 13, world.shore[13], 1);
  addBuilding(world, 'saltpan', 15, world.shore[15], 1);
  addBuilding(world, 'weir', 17, world.shore[17], 1);
  addBuilding(world, 'kelprake', 11, world.shore[11], 1);
  place('woodcutter', 6, 3);
  place('peatcut', 3, 7);
  place('barley', mid + 2, hallRow - 3);
  const hall = world.buildings[0];
  FOUNDERS.forEach((f, i) => createColonist(world, f.name, f.trait, f.look, hall.col + (i % 3), hall.row + 2 + Math.floor(i / 3) * 0));
  assignHomes(world);
}

/** Give every colonist without a bed one in the nearest home with room. */
export function assignHomes(world) {
  const homes = world.buildings.filter((b) => b.progress >= 1 && b.def.beds && b.type !== 'hall');
  const hall = world.buildings.find((b) => b.type === 'hall');
  if (hall) homes.push(hall);
  const used = new Map();
  for (const p of world.colonists) {
    if (p.home && world.byId.get(p.home)) used.set(p.home, (used.get(p.home) ?? 0) + 1);
    else p.home = null;
  }
  for (const p of world.colonists) {
    if (p.home) continue;
    const home = homes.find((h) => (used.get(h.uid) ?? 0) < h.def.beds);
    if (home) {
      p.home = home.uid;
      used.set(home.uid, (used.get(home.uid) ?? 0) + 1);
    }
  }
}

export function bedCount(world) {
  let beds = 0;
  for (const b of world.buildings) if (b.progress >= 1 && b.def.beds) beds += b.def.beds;
  return beds;
}

/**
 * How urgently the colony wants more of a resource, as a shift in job rank: negative jumps the queue,
 * positive waits. Food and peat look at the days they last; building stuff at the heap in the stores.
 */
function scarcity(world, res, type) {
  if (!res) return 0;
  const season = seasonOf(world.day);
  if (type === 'barley' && season.grain === 0) return 200;
  const stock = world.stock[res] ?? 0;
  if (res === 'fish' || res === 'bread' || res === 'grain' || res === 'preserves') {
    const days = foodDays(world);
    const cold = seasonOf(world.day + 6).id === 'rime' || season.id === 'rime';
    if (days < 4) return -35;
    if (days < (cold ? 14 : 8)) return -12;
    if (days > 25) return 90;
    if (days > 18) return 25;
    return 0;
  }
  if (res === 'peat') {
    const homes = world.buildings.filter((b) => b.def.beds && b.progress >= 1).length;
    const cold = Math.max(season.cold, seasonOf(world.day + 5).cold);
    const nights = stock / Math.max(1, homes * Math.max(1, cold) + 2);
    if (nights < 4) return -30;
    if (nights < 10) return -8;
    if (nights > 30) return 40;
    return 10;
  }
  if (res === 'salt') return stock > world.saltWanted * 2 ? 10 : 0;
  if (res === 'wood' || res === 'stone') return stock < 20 ? -15 : stock > 150 ? 90 : stock > 80 ? 40 : 0;
  if (res === 'kelp') return stock > 40 ? 60 : 0;
  return stock > 30 ? 40 : 0;
}

/** Fill job slots by priority, matching traits where they help; keep hands free for blueprints. */
export function assignJobs(world) {
  world.jobsDirty = false;
  const slots = [];
  const seen = {};
  for (const b of world.buildings) {
    if (b.progress < 1 || !b.def.workers) continue;
    let rank = JOB_PRIORITY.indexOf(b.type);
    if (rank < 0) rank = 50;
    // Round-robin by trade: the second pan waits behind the first quarry. A scarce output jumps the queue.
    const nth = seen[b.type] ?? 0;
    seen[b.type] = nth + 1;
    const out = b.def.recipe ? Object.keys(b.def.recipe.out)[0] : null;
    rank += scarcity(world, out, b.type);
    let spread = 20;
    if (out === 'salt' && world.stock.salt < world.saltWanted) {
      rank -= 25;
      spread = 6; // the walls are short: every pan matters
    }
    for (let k = 0; k < (b.wanted ?? b.def.workers); k += 1) slots.push({ b, rank: rank + (nth + k) * spread });
  }
  slots.sort((a, z) => a.rank - z.rank || a.b.uid - z.b.uid);
  const blueprints = world.buildings.some((b) => b.progress < 1);
  const able = world.colonists.filter((p) => p.sick === 0);
  const keep = new Map();
  for (const p of able) {
    if (p.job && p.pinned) {
      const b = world.byId.get(p.job);
      if (b) keep.set(p.id, b.uid);
    }
  }
  let free = able.filter((p) => !keep.has(p.id));
  const reserve = blueprints ? Math.min(world.builderReserve, Math.max(0, free.length - 1)) : 0;
  const filled = new Map();
  for (const [, uid] of keep) filled.set(uid, (filled.get(uid) ?? 0) + 1);
  for (const p of free) p.nextJob = null;
  let budget = free.length - reserve;
  for (const slot of slots) {
    if (budget <= 0) break;
    const n = filled.get(slot.b.uid) ?? 0;
    if (n >= (slot.b.wanted ?? slot.b.def.workers)) continue;
    const candidates = free.filter((p) => !p.nextJob);
    if (!candidates.length) break;
    let pickP = candidates.find((p) => p.job === slot.b.uid);
    if (!pickP) pickP = candidates.find((p) => TRAITS[p.trait].work?.[slot.b.type]);
    if (!pickP) {
      const s = slot.b;
      candidates.sort((a, z) => Math.hypot(a.x - s.col, a.y - s.row) - Math.hypot(z.x - s.col, z.y - s.row));
      pickP = candidates.find((p) => !p.job) ?? candidates[0];
    }
    pickP.nextJob = slot.b.uid;
    filled.set(slot.b.uid, n + 1);
    budget -= 1;
  }
  for (const p of free) {
    if (p.job !== p.nextJob) p.path = null;
    p.job = p.nextJob;
  }
  for (const b of world.buildings) b.workers = world.colonists.filter((p) => p.job === b.uid).map((p) => p.id);
}

function recordHistory(world) {
  world.history.push({
    day: world.day,
    salt: world.stock.salt,
    food: Math.round(foodDays(world) * 10) / 10,
    pop: world.colonists.length,
    land: world.shore.reduce((a, b) => a + b, 0),
  });
  if (world.history.length > 80) world.history.shift();
}

function rollEvent(world) {
  const random = dayRandom(world.seed, world.day, 37);
  if (random() > 0.6) return;
  const season = seasonOf(world.day).id;
  const fits = EVENTS.filter((e) => (!e.seasons || e.seasons.includes(season)) && (!e.when || e.when(world)) && e.id !== world.lastEvent?.id);
  let total = 0;
  for (const e of fits) total += e.weight;
  let roll = random() * total;
  for (const e of fits) {
    roll -= e.weight;
    if (roll >= 0) continue;
    if (e.choice) {
      world.pending = { event: e, day: world.day };
      world.log(`${e.title}: ${e.text}`, 'event');
    } else {
      const result = e.apply(world, random);
      world.log(`${e.title}: ${result}`, 'event');
    }
    world.lastEvent = { id: e.id, title: e.title, text: e.text, day: world.day };
    return;
  }
}

/** Answer the waiting choice event with option `index`. */
export function chooseEvent(world, index) {
  if (!world.pending) return;
  const option = world.pending.event.choice[index];
  if (option) world.log(`${world.pending.event.title}: ${option.apply(world)}`, 'event');
  world.pending = null;
}

function arrivals(world) {
  const random = dayRandom(world.seed, world.day, 51);
  const free = bedCount(world) - world.colonists.length;
  if (free <= 0) return;
  const spirit = world.colonists.reduce((a, p) => a + p.needs.spirit, 0) / Math.max(1, world.colonists.length);
  const chance = (spirit > 50 ? 0.45 : 0.1) + (world.has('lighthouse') ? 0.25 : 0);
  if (random() > chance) return;
  const n = Math.min(free, random() < 0.4 ? 2 : 1);
  const hall = world.buildings.find((b) => b.type === 'hall');
  for (let i = 0; i < n; i += 1) {
    const col = hall ? hall.col + 1 : 14;
    const p = newSettler(world, random, col, Math.max(0, world.shore[col] - 1));
    world.log(`A cog put in at the flats: ${p.name} (${TRAITS[p.trait].name}) joins Saltmarrow.`, 'good');
    world.stats.arrived += 1;
  }
  assignHomes(world);
  world.jobsDirty = true;
}

function dawn(world) {
  world.day += 1;
  world.flags = {};
  world.weather = weatherFor(world.seed, world.day);
  if (world.pending) chooseEvent(world, world.pending.event.choice.length - 1);
  const hungry = serveMeals(world);
  if (hungry) world.log(`${hungry} went without breakfast. Food lasts ${foodDays(world).toFixed(1)} days.`, 'bad');
  rollEvent(world);
  settleSpirit(world);
  departures(world);
  world.recentDrowning = Math.max(0, world.recentDrowning - 1);
  // Enough salt for two spring tides on every wall: below that, salt-makers jump the job queue.
  let wallColumns = 0;
  for (let col = 0; col < COLS; col += 1) {
    const g = guardOf(world, col);
    if (g && g.type !== 'lighthouse') wallColumns += 1;
  }
  world.saltWanted = wallColumns * 4 + 8;
  arrivals(world);
  if (world.colonists.length === 0) world.over = { reason: 'Everyone has left Saltmarrow.', day: world.day };
  if (world.day % 10 === 0) world.log(`${seasonOf(world.day).name} begins.`, 'season');
  world.jobsDirty = true;
  recordHistory(world);
}

function highWater(world) {
  const tide = tideFor(world.seed, world.day);
  world.lastTide = resolveTide(world, tide);
  world.lastTide.day = world.day;
  spoilFood(world);
}

/** Advance the colony by `dt` game hours (one fixed step). */
export function stepWorld(world, dt) {
  if (world.over) return;
  const before = world.hour;
  world.clock += dt;
  world.hour = world.clock % 24;
  const after = world.hour;
  const crossed = (h) => (before < h && after >= h) || (before > after && (h > before || h <= after));
  if (crossed(22)) warmHomes(world, dayRandom(world.seed, world.day, 61));
  if (crossed(HIGH_WATER)) highWater(world);
  if (crossed(DAWN)) dawn(world);
  if (crossed(DUSK) && world.pending) chooseEvent(world, world.pending.event.choice.length - 1);
  if (world.jobsDirty) assignJobs(world);
  for (const person of world.colonists) stepColonist(world, person, dt);
  for (const f of world.fx) f.age += dt;
  if (world.fx.length) world.fx = world.fx.filter((f) => f.age < 6);
}

/** Tonight and the nights the almanac can show after it: none, or 4 with a Tide Clock. */
export function almanacNights(world) {
  return forecast(world.seed, world.day, world.has('tideclock') ? 5 : 1);
}

export function isNight(world) {
  return world.hour >= DUSK || world.hour < DAWN;
}

export { BUILDING_BY_ID, COLS };
