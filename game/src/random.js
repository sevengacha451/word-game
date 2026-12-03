// WORD AVALANCHE — a small seeded random generator. Normal play seeds
// from the clock; the screenshot states seed from a fixed number so a
// screenshot is the same every time it is taken.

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

export function randomSeed() {
  return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
}

// Pick one element of a string or array with the given rng.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A fresh shuffled copy of an array (Fisher-Yates).
export function shuffled(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
