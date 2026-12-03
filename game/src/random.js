// Seeded randomness. One stream per question: the weather, the tide's storms and the day's events each
// draw from a stream seeded by (game seed, day, topic), so the almanac's forecast and the night that
// follows always agree, and the same seed always plays the same year.

/** mulberry32: a small, fast generator; returns a function giving floats in [0, 1). */
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 32-bit mix of several integers (seed, day, topic). */
export function hashInts(...values) {
  let h = 0x811c9dc5;
  for (const v of values) {
    h ^= v | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

/** The generator for one topic on one day. */
export function dayRandom(seed, day, topic) {
  return createRandom(hashInts(seed, day, topic));
}

export function pick(random, list) {
  return list[Math.floor(random() * list.length) % list.length];
}
