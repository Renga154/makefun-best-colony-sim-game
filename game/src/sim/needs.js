// The colony's household: meals at dawn (spoiling food eaten first), peat burned in every home on a cold
// night, each colonist's spirit drifting toward what their life gives them, sickness from the cold, and
// settlers leaving when the spirit is gone.
import { NEED_WARN } from '../config.js';
import { FOODS, SPOIL } from '../data/buildings.js';
import { TRAITS } from '../data/colonists.js';
import { WEATHER, seasonOf } from './almanac.js';

export function totalFood(world) {
  let n = 0;
  for (const f of FOODS) n += world.stock[f] ?? 0;
  return n;
}

/** Days the food lasts at the current headcount. */
export function foodDays(world) {
  return world.colonists.length ? totalFood(world) / world.colonists.length : 99;
}

/** Overnight spoilage; a Granary halves it. */
export function spoilFood(world) {
  const granary = world.has('granary') ? 0.5 : 1;
  let lost = 0;
  for (const f of FOODS) {
    const gone = Math.floor((world.stock[f] ?? 0) * SPOIL[f] * granary);
    world.stock[f] -= gone;
    lost += gone;
  }
  world.stats.spoiled += lost;
  return lost;
}

/** Breakfast and the day's bread: one food each, eaten in spoiling order. Returns how many went hungry. */
export function serveMeals(world) {
  let hungry = 0;
  for (const person of world.colonists) {
    let ate = false;
    for (const f of FOODS) {
      if ((world.stock[f] ?? 0) >= 1) {
        world.stock[f] -= 1;
        ate = true;
        break;
      }
    }
    if (ate) person.needs.food = Math.min(100, person.needs.food + 55);
    else {
      hungry += 1;
      person.needs.food = Math.max(0, person.needs.food - 30);
    }
    person.ateToday = ate;
  }
  return hungry;
}

/** A cold night: each home burns peat for its sleepers. The unwarmed lose warmth; the frozen fall sick. */
export function warmHomes(world, random) {
  const season = seasonOf(world.day);
  const cold = season.cold + (world.weather === 'frost' || world.weather === 'snow' ? 1 : 0);
  if (cold === 0) {
    for (const p of world.colonists) p.needs.warmth = Math.min(100, p.needs.warmth + 30);
    return { burned: 0, cold: 0 };
  }
  let burned = 0;
  let chilled = 0;
  // Oiled cloaks: whoever wears one feels half the cold. A few wear through each cold night.
  let cloaks = Math.floor(world.stock.cloaks ?? 0);
  const cloakFactor = () => {
    if (cloaks <= 0) return 1;
    cloaks -= 1;
    return 0.5;
  };
  if (world.stock.cloaks > 0 && random() < 0.15) world.stock.cloaks -= 1;
  for (const b of world.buildings) {
    if (b.progress < 1 || !b.def.beds) continue;
    const sleepers = world.colonists.filter((p) => p.home === b.uid);
    if (!sleepers.length) continue;
    const need = b.type === 'longhouse' ? Math.ceil(cold / 2) + 1 : cold;
    const warm = world.stock.peat >= need;
    if (warm) {
      world.stock.peat -= need;
      burned += need;
    }
    for (const p of sleepers) {
      if (warm) p.needs.warmth = Math.min(100, p.needs.warmth + 40);
      else p.needs.warmth = Math.max(0, p.needs.warmth - 22 * cold * (TRAITS[p.trait].cold ?? 1) * cloakFactor());
    }
  }
  for (const p of world.colonists) {
    if (!p.home) p.needs.warmth = Math.max(0, p.needs.warmth - 14 * cold * (TRAITS[p.trait].cold ?? 1) * cloakFactor());
    if (p.needs.warmth < 15 && p.sick === 0 && random() < 0.45) {
      p.sick = 1.5;
      chilled += 1;
      world.log(`${p.name} took a chill and keeps to bed.`, 'bad');
    }
  }
  world.stats.peatBurned += burned;
  return { burned, cold, chilled };
}

/** Each dawn spirit moves a third of the way toward what the colonist's life gives them. */
export function settleSpirit(world) {
  const weather = WEATHER[world.weather];
  const chapel = world.has('chapel');
  const devout = world.colonists.some((p) => p.trait === 'devout');
  const aleEach = world.stock.ale >= Math.ceil(world.colonists.length / 2);
  if (aleEach) world.stock.ale -= Math.ceil(world.colonists.length / 2);
  for (const p of world.colonists) {
    let target = 58 + weather.spirit * 2;
    if (chapel) target += 12 + (world.recentDrowning > 0 ? 8 : 0);
    if (devout) target += 4;
    if (aleEach) target += 9;
    if (world.bathedDay === world.day - 1) target += 8;
    if (!p.home) target -= 16;
    if (!p.ateToday) target -= 22;
    if (p.needs.warmth < NEED_WARN) target -= 12;
    if (p.sick) target -= 8;
    target -= world.recentDrowning * 5;
    target += TRAITS[p.trait].spirit ?? 0;
    target += world.flags.feast ?? 0;
    p.needs.spirit = Math.max(0, Math.min(100, p.needs.spirit + (target - p.needs.spirit) / 3));
    p.low = p.needs.spirit < 15 ? p.low + 1 : 0;
  }
  return aleEach;
}

/** Anyone whose spirit has been gone for two dawns leaves on the next cog. */
export function departures(world) {
  const leaving = world.colonists.filter((p) => p.low >= 2);
  for (const p of leaving) {
    world.colonists = world.colonists.filter((x) => x !== p);
    world.log(`${p.name} has had enough of the sea and left on a cog.`, 'bad');
    world.stats.departed += 1;
  }
  return leaving.length;
}
