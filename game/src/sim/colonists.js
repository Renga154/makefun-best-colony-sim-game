// The colonists' day: where each one goes and what they do there. By day they work their job (take the
// inputs, work the cycle, carry the batch to the nearest store) or raise a blueprint; at dusk they walk
// home and sleep. Every state has a short activity line the roster and the map tags show.
import { DAWN, DUSK, NEED_WARN, WALK_TILES_PER_HOUR } from '../config.js';
import { FAMILY_NAMES, GIVEN_NAMES, TRAITS, TRAIT_IDS } from '../data/colonists.js';
import { WEATHER } from './almanac.js';
import { findPath } from './pathing.js';
import { stores, workSpot } from './structures.js';
import { finishCycle, startCycle, workRate } from './production.js';
import { pick } from '../random.js';

const VERB = {
  saltpan: 'Raking salt', weir: 'Emptying the weir', kelprake: 'Raking kelp', windpump: 'Pumping the flat',
  lighthouse: 'Trimming the lamp', barley: 'Tending barley', bakehouse: 'Baking bread', smokehouse: 'Smoking fish',
  alehouse: 'Brewing ale', woodcutter: 'Felling pine', quarry: 'Cutting stone', peatcut: 'Cutting peat',
  boilinghouse: 'Boiling kelp', orepit: 'Digging bog iron', smithy: 'Forging tools', ropewalk: 'Twisting rope',
  infirmary: 'Nursing the sick', oysterbed: 'Tending the oysters', netloft: 'Mending nets', sheepfold: 'Shearing sheep',
  weaver: 'Weaving cloaks', bathhouse: 'Firing the baths', exchange: 'Haggling with a cog',
};

export function createColonist(world, name, trait, look, col, row) {
  const person = {
    id: world.nextUid++,
    name,
    trait,
    look,
    x: col + 0.5,
    y: row + 0.5,
    path: null,
    goal: null,
    job: null,
    home: null,
    site: null,
    carrying: null,
    needs: { food: 80, warmth: 90, rest: 85, spirit: 65 },
    sick: 0,
    low: 0,
    activity: 'Arriving',
    tool: null,
    workAnim: 0,
    facing: 1,
    worked: 0,
  };
  world.colonists.push(person);
  return person;
}

/** A newcomer's name and trait, never repeating a name already in the colony. */
export function newSettler(world, random, col, row) {
  const taken = new Set(world.colonists.map((p) => p.name));
  let name = '';
  for (let tries = 0; tries < 40; tries += 1) {
    name = `${pick(random, GIVEN_NAMES)} ${pick(random, FAMILY_NAMES)}`;
    if (!taken.has(name)) break;
  }
  const trait = pick(random, TRAIT_IDS);
  return createColonist(world, name, trait, Math.floor(random() * 8), col, row);
}

function tileOf(person) {
  return { col: Math.floor(person.x), row: Math.floor(person.y) };
}

function walkSpeed(world, person) {
  const t = TRAITS[person.trait];
  const weather = WEATHER[world.weather];
  return WALK_TILES_PER_HOUR * (t.walk ?? 1) * (0.7 + 0.3 * weather.work) * (person.needs.rest < NEED_WARN ? 0.75 : 1);
}

/** Head for a tile; returns true once standing on it. Re-plans when the goal changes or the sea cuts the way. */
function goTo(world, person, col, row, dt) {
  const here = tileOf(person);
  const key = col * 100 + row;
  if (person.goal !== key || person.path === null) {
    person.goal = key;
    person.path = findPath(world, here.col, here.row, col, row) ?? [];
  }
  if (person.path.length === 0) {
    const tx = col + 0.5;
    const ty = row + 0.5;
    const d = Math.hypot(tx - person.x, ty - person.y);
    if (d < 0.05) return true;
    if (d > 1.5) return true; // no way through (the sea cut it): work from where they stand
    const step = Math.min(d, walkSpeed(world, person) * dt);
    if (d > 0) {
      person.x += ((tx - person.x) / d) * step;
      person.y += ((ty - person.y) / d) * step;
    }
    return d - step < 0.05;
  }
  let budget = walkSpeed(world, person) * dt;
  while (budget > 0 && person.path.length > 0) {
    const next = person.path[0];
    const tx = next.col + 0.5;
    const ty = next.row + 0.5;
    const d = Math.hypot(tx - person.x, ty - person.y);
    if (tx !== person.x) person.facing = tx > person.x ? 1 : -1;
    if (d <= budget) {
      person.x = tx;
      person.y = ty;
      budget -= d;
      person.path.shift();
    } else {
      person.x += ((tx - person.x) / d) * budget;
      person.y += ((ty - person.y) / d) * budget;
      budget = 0;
    }
  }
  return person.path.length === 0 && Math.hypot(col + 0.5 - person.x, row + 0.5 - person.y) < 0.05;
}

function nearestStore(world, person) {
  let best = null;
  let bestD = Infinity;
  for (const b of stores(world)) {
    const s = workSpot(b);
    const d = Math.hypot(s.col - person.x, s.row - person.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function homeOf(world, person) {
  const home = person.home ? world.byId.get(person.home) : null;
  if (home && home.progress >= 1) return home;
  return world.buildings.find((b) => b.type === 'hall') ?? null;
}

/** Deliver what the colonist carries to a store. */
function haul(world, person, dt) {
  const store = nearestStore(world, person);
  if (!store) return;
  const spot = workSpot(store);
  const { res, amount } = person.carrying;
  person.activity = `Hauling ${amount} ${res}`;
  person.tool = 'sack';
  if (goTo(world, person, spot.col, spot.row, dt)) {
    world.deliver(res, amount, store);
    person.carrying = null;
  }
}

function doJob(world, person, b, dt) {
  const spot = workSpot(b);
  if (!goTo(world, person, spot.col, spot.row, dt)) {
    person.activity = `To the ${b.def.name}`;
    person.tool = null;
    return;
  }
  if (b.def.recipe) {
    if (!b.started) {
      const missing = startCycle(world, b);
      if (missing) {
        person.activity = `Idle: no ${missing}`;
        person.tool = 'wait';
        b.idleReason = `No ${missing}`;
        return;
      }
    }
    b.idleReason = '';
    const rate = workRate(world, person, b);
    if (rate <= 0) {
      person.activity = b.type === 'barley' ? 'Waiting on the frost' : 'Idle';
      person.tool = 'wait';
      b.idleReason = b.type === 'barley' ? 'Frozen ground' : 'No yield';
      return;
    }
    b.cycle += dt * rate;
    person.workAnim += dt * 8;
    person.activity = VERB[b.type] ?? 'Working';
    person.tool = b.type;
    person.worked += dt;
    if (b.cycle >= b.def.recipe.hours) {
      const batch = finishCycle(world, b);
      if (batch) person.carrying = batch;
    }
  } else {
    person.activity = VERB[b.type] ?? 'Keeping watch';
    person.tool = b.type;
    person.workAnim += dt * 4;
  }
}

function doBuild(world, person, site, dt) {
  const spot = { col: site.col + Math.floor(site.def.w / 2), row: site.row + site.def.h - 1 };
  if (site.def.place === 'flat' || site.def.place === 'edge') {
    spot.col = site.col;
    spot.row = site.row;
  }
  if (!goTo(world, person, spot.col, spot.row, dt)) {
    person.activity = `To build the ${site.def.name}`;
    person.tool = null;
    return;
  }
  const t = TRAITS[person.trait];
  const weather = WEATHER[world.weather];
  site.progress = Math.min(1, site.progress + (dt / site.def.buildHours) * (t.build ?? 1) * weather.work);
  person.activity = `Building the ${site.def.name}`;
  person.tool = 'hammer';
  person.workAnim += dt * 10;
  if (site.progress >= 1) world.completeBuilding(site);
}

function pickSite(world, person) {
  const current = person.site ? world.byId.get(person.site) : null;
  if (current && current.progress < 1) return current;
  let best = null;
  let bestScore = Infinity;
  for (const b of world.buildings) {
    if (b.progress >= 1) continue;
    const crew = world.colonists.filter((p) => p.site === b.uid).length;
    if (crew >= 3) continue;
    const score = Math.hypot(b.col - person.x, b.row - person.y) + crew * 6 + (b.order ?? 0) * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  person.site = best ? best.uid : null;
  return best;
}

function sleep(world, person, dt) {
  const home = homeOf(world, person);
  if (!home) return;
  const spot = workSpot(home);
  if (!goTo(world, person, spot.col, spot.row, dt)) {
    person.activity = person.home ? 'Walking home' : 'To the Hall (no bed)';
    person.tool = null;
    return;
  }
  person.activity = person.home ? 'Asleep' : 'Sleeping on the Hall floor';
  person.tool = 'sleep';
  person.needs.rest = Math.min(100, person.needs.rest + dt * 9 * (person.home ? 1 : 0.7));
}

/** Advance one colonist by `dt` game hours. */
export function stepColonist(world, person, dt) {
  const hour = world.hour;
  const t = TRAITS[person.trait];
  if (!(hour >= 22 || hour < DAWN - 0.5)) person.needs.rest = Math.max(0, person.needs.rest - dt * 3.2 * (t.rest ?? 1));
  person.needs.food = Math.max(0, person.needs.food - dt * 1.6);
  const working = hour >= DAWN && hour < DUSK;
  if (person.sick > 0) {
    person.sick = Math.max(0, person.sick - dt / 24 * (world.has('infirmary') ? 2 : 1));
    sleep(world, person, dt);
    person.activity = person.home ? 'Sick in bed' : 'Sick on the Hall floor';
    person.tool = 'sick';
    return;
  }
  if (!working) {
    if (person.carrying) {
      haul(world, person, dt);
      return;
    }
    sleep(world, person, dt);
    return;
  }
  if (person.carrying) {
    haul(world, person, dt);
    return;
  }
  const job = person.job ? world.byId.get(person.job) : null;
  if (job && job.progress >= 1) {
    person.site = null;
    doJob(world, person, job, dt);
    return;
  }
  const site = pickSite(world, person);
  if (site) {
    doBuild(world, person, site, dt);
    return;
  }
  const hall = world.buildings.find((b) => b.type === 'hall');
  if (hall) {
    const spot = { col: hall.col + (person.id % 3), row: hall.row + hall.def.h };
    if (goTo(world, person, spot.col, Math.min(spot.row, world.shore[spot.col] - 1), dt)) {
      person.activity = 'Idle at the Hall';
      person.tool = 'wait';
    } else person.activity = 'Looking for work';
  }
}

export function isLow(person) {
  const n = person.needs;
  return n.food < NEED_WARN || n.warmth < NEED_WARN || n.rest < NEED_WARN || n.spirit < NEED_WARN;
}
