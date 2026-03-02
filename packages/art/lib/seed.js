/**
 * Standard Art — Seed Utilities
 *
 * The universal number source for all generative art.
 * Art styles don't care where numbers come from — they just consume them.
 * Strategies define HOW numbers are produced from a seed.
 */

// ── Hash ────────────────────────────────────────────

/** Deterministic hash from any string */
export function hashCode(str) {
  let hash = 0;
  const s = str || "default";
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// ── Strategies ──────────────────────────────────────

/** 1. Hash — totally different per seed (default) */
export function hashStrategy(seed) {
  let t = typeof seed === "number" ? seed : hashCode(seed);
  return () => {
    t |= 0;
    t = (t + 0x6d2b79f5) | 0;
    let imul = Math.imul(t ^ (t >>> 15), 1 | t);
    imul = (imul + Math.imul(imul ^ (imul >>> 7), 61 | imul)) ^ imul;
    return ((imul ^ (imul >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2. Parametric — smooth, continuous, neighbors look similar */
export function parametricStrategy(t) {
  let call = 0;
  return () => {
    call++;
    // Each "slot" gets its own smooth sine wave
    // Golden angle (137.508°) spreads values evenly across calls
    return Math.sin(t * 0.1 + call * 137.508) * 0.5 + 0.5;
  };
}

/** 3. Lerp — morph between two hashed states */
export function lerpStrategy(seedA, seedB, blend) {
  const rngA = hashStrategy(seedA);
  const rngB = hashStrategy(seedB);
  return () => {
    const a = rngA();
    const b = rngB();
    return a + (b - a) * blend;
  };
}

// ── Factory ─────────────────────────────────────────

/**
 * Create an RNG from a seed and strategy.
 *
 * @param {string|number|{a: any, b: any, blend: number}} seed
 * @param {"hash"|"parametric"|"lerp"} strategy
 * @returns {() => number} A function that returns floats [0, 1)
 */
export function createRng(seed, strategy = "hash") {
  if (strategy === "parametric") return parametricStrategy(seed);
  if (strategy === "lerp") return lerpStrategy(seed.a, seed.b, seed.blend);
  return hashStrategy(seed);
}

// ── Utilities ───────────────────────────────────────

/**
 * Creates utility helpers from any number source.
 * Art styles use these — they never call rng() directly.
 *
 * @param {() => number} rng - Any function that returns floats [0, 1)
 */
export function createUtils(rng) {
  const rand = (min = 0, max = 1) => min + rng() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const hueShift = (base, offset) => ((base + offset) % 360 + 360) % 360;

  return { rand, randInt, pick, hueShift };
}
