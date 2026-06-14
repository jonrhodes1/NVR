export class RNG {
  constructor(seed) {
    // Force the incoming seed into an unsigned 32-bit integer so the sequence
    // is identical anywhere JavaScript runs.
    this.state = seed >>> 0;
  }

  randomFloat() {
    // Mulberry32 uses only 32-bit integer operations plus a final division by
    // 2^32, which keeps the output stable across browsers for the same seed.
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  next() {
    return this.randomFloat();
  }

  randomInt(min, max) {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new Error("randomInt(min, max) requires integer bounds with max >= min.");
    }

    return Math.floor(this.randomFloat() * (max - min + 1)) + min;
  }

  choice(array) {
    if (!Array.isArray(array) || array.length === 0) {
      throw new Error("choice(array) requires a non-empty array.");
    }

    return array[this.randomInt(0, array.length - 1)];
  }

  shuffle(array) {
    if (!Array.isArray(array)) {
      throw new Error("shuffle(array) requires an array.");
    }

    // Fisher-Yates on a shallow copy preserves determinism without mutating
    // the caller's input.
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = this.randomInt(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}
