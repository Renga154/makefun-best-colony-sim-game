// Work cycles: a building's cycle takes its inputs from the stores when it starts, runs at the worker's
// rate (weather, season, tools, trait, needs) and hands the worker one batch to carry when it ends.
// The windpump's cycle is the one that gives land back: it drains its flat into polder.
import { NEED_WARN } from '../config.js';
import { TRAITS } from '../data/colonists.js';
import { WEATHER, seasonOf } from './almanac.js';
import { drainColumn } from './map.js';
import { removeBuilding } from './structures.js';

/** Take a cycle's inputs; returns the name of the first missing input, or null when it started. */
export function startCycle(world, b) {
  const need = b.def.recipe.in;
  for (const [res, amount] of Object.entries(need)) if ((world.stock[res] ?? 0) < amount) return res;
  for (const [res, amount] of Object.entries(need)) world.stock[res] -= amount;
  b.started = true;
  return null;
}

/** How many cycle-hours one hour of this colonist's work is worth here. */
export function workRate(world, person, b) {
  const weather = WEATHER[world.weather];
  let rate = weather.work;
  const boost = b.def.boost;
  if (boost === 'sun') rate = weather.salt * (seasonOf(world.day).id === 'rime' ? 0.6 : 1);
  if (boost === 'season') rate *= seasonOf(world.day).grain * (world.flags.blight ? 0.5 : 1);
  if (boost === 'tools' && world.stock.tools > 0) rate *= 1.25;
  const trait = TRAITS[person.trait];
  rate *= trait.work?.[b.type] ?? 1;
  const n = person.needs;
  if (n.food < NEED_WARN || n.rest < NEED_WARN || n.warmth < NEED_WARN) rate *= 0.6;
  if (n.spirit < NEED_WARN) rate *= 0.8;
  rate *= world.flags.workBoost ?? 1;
  if (b.type === 'weir' && world.flags.herring) rate *= 2;
  return rate;
}

/** End a cycle: returns the batch for the worker to carry, or null (the windpump's land needs no carrying). */
export function finishCycle(world, b) {
  b.cycle = 0;
  b.started = false;
  b.made += 1;
  if (b.type === 'windpump') {
    const col = b.col;
    removeBuilding(world, b);
    drainColumn(world, col);
    world.log(`The windpump drained column ${col + 1}: the sea gave back a row of polder.`, 'good');
    world.stats.reclaimed += 1;
    return null;
  }
  if (b.type === 'bathhouse') world.bathedDay = world.day;
  const out = Object.entries(b.def.recipe.out);
  if (out.length === 0) return null;
  const [res, base] = out[0];
  let amount = base;
  if (b.type === 'weir' && world.has('lighthouse')) amount += 1;
  if (b.def.boost === 'tools' && world.stock.tools > 0 && world.random() < 0.06) {
    world.stock.tools -= 1;
    world.stats.toolsWorn += 1;
  }
  world.made[res] = (world.made[res] ?? 0) + amount;
  return { res, amount };
}
