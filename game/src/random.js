// A tiny seeded RNG (mulberry32) so the same seed always grows the same
// world — screenshots are reproducible, and the game stays deterministic.

/** Returns a function that yields a float in [0, 1) from `seed`. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from `rng`. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max) from `rng`. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `items` from `rng`. */
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
