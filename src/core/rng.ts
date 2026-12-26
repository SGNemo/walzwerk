/** Returns a number in [0, 1). The core never calls Math.random, it always gets one of these. */
export type Rng = () => number;

/** Seeded generator, taken over from tools/load.js. Same seed, same sequence. */
export function rng32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
