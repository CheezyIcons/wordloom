// random.js — one job: small seeded RNG helpers.
// No DOM, no imports. Pure functions so Node tests can import them too.

// Mulberry32 — tiny, fast, deterministic.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

// Integer in [0, n).
export function int(rng, n) {
  return Math.floor(rng() * n);
}

// Random element of an array.
export function pick(rng, arr) {
  return arr[int(rng, arr.length)];
}

// Fisher–Yates shuffle (returns a new array).
export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Weighted pick from [[value, weight], ...].
export function weightedPick(rng, pairs) {
  let total = 0;
  for (const [, w] of pairs) total += w;
  let r = rng() * total;
  for (const [v, w] of pairs) {
    r -= w;
    if (r <= 0) return v;
  }
  return pairs[pairs.length - 1][0];
}
