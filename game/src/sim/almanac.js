// The almanac: the calendar, each day's weather and each night's tide. All of it comes from the seed, so
// a forecast is never wrong: what the Tide Clock shows four nights ahead is what will come.
import { DAYS_PER_SEASON, MOON_NAMES, MOON_TIDES, SALT_PER_TIDE_ROW, SEASONS } from '../config.js';
import { dayRandom } from '../random.js';

export const WEATHER = {
  sun: { name: 'Sun', salt: 1.5, work: 1, spirit: 2 },
  cloud: { name: 'Cloud', salt: 0.9, work: 1, spirit: 0 },
  fog: { name: 'Sea fog', salt: 0.5, work: 0.9, spirit: -1 },
  rain: { name: 'Rain', salt: 0.2, work: 0.85, spirit: -2 },
  gale: { name: 'Gale', salt: 0.4, work: 0.75, spirit: -3 },
  snow: { name: 'Snow', salt: 0.1, work: 0.7, spirit: -2 },
  frost: { name: 'Hard frost', salt: 0.6, work: 0.85, spirit: -1 },
};

/** Weather odds by season: [kind, weight]. */
const WEATHER_ODDS = {
  thaw: [['sun', 4], ['cloud', 4], ['rain', 3], ['fog', 2], ['gale', 1]],
  highsun: [['sun', 8], ['cloud', 3], ['rain', 1], ['fog', 1]],
  gale: [['cloud', 4], ['rain', 4], ['gale', 4], ['fog', 2], ['sun', 2]],
  rime: [['frost', 4], ['snow', 4], ['cloud', 2], ['gale', 2], ['sun', 1]],
};

export function seasonOf(day) {
  return SEASONS[Math.floor(day / DAYS_PER_SEASON) % SEASONS.length];
}

export function yearOf(day) {
  return 1 + Math.floor(day / (DAYS_PER_SEASON * SEASONS.length));
}

export function dayOfSeason(day) {
  return 1 + (day % DAYS_PER_SEASON);
}

/** "High Sun 6, Year 1" */
export function dateLabel(day) {
  return `${seasonOf(day).name} ${dayOfSeason(day)} · Year ${yearOf(day)}`;
}

export function weatherFor(seed, day) {
  const season = seasonOf(day);
  const odds = WEATHER_ODDS[season.id];
  const random = dayRandom(seed, day, 11);
  let total = 0;
  for (const [, w] of odds) total += w;
  let roll = random() * total;
  for (const [kind, w] of odds) {
    roll -= w;
    if (roll < 0) return kind;
  }
  return odds[0][0];
}

/**
 * The tide of the night that ends day `day`: the moon's rows (0 neap, 1 spring) plus one more for a storm
 * surge. `rows` is how many rows the sea takes from every open column.
 */
/** The colony is founded at the half moon, so the first spring tide comes on the third night. */
const MOON_START = 2;

export function tideFor(seed, day) {
  const season = seasonOf(day);
  const phase = (day + MOON_START) % MOON_TIDES.length;
  const moon = MOON_TIDES[phase];
  const weather = weatherFor(seed, day);
  const random = dayRandom(seed, day, 23);
  let storm = random() < season.storm;
  if (weather === 'gale' && random() < 0.5) storm = true;
  const rows = moon + (storm ? 1 : 0);
  let kind = 'Neap tide';
  if (moon && storm) kind = 'Storm surge';
  else if (storm) kind = 'Storm tide';
  else if (moon) kind = 'Spring tide';
  return { day, rows, moon: MOON_NAMES[phase], storm, kind, saltPerWall: rows * SALT_PER_TIDE_ROW };
}

/** The next `count` nights, tonight first. */
export function forecast(seed, day, count) {
  const nights = [];
  for (let i = 0; i < count; i += 1) nights.push(tideFor(seed, day + i));
  return nights;
}
