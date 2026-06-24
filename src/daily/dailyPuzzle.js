import { dateStringToSeed } from "../core/seed.js";
import { RNG } from "../core/rng.js";
import { getDifficultyForLevel } from "../core/difficulty.js";
import * as analogy from "../families/analogy.js";
import * as matrix2x2dual from "../families/matrix2x2dual.js";
import * as matrix2x2single from "../families/matrix2x2single.js";
import * as matrix3x3 from "../families/matrix3x3.js";
import * as oddOneOut from "../families/oddOneOut.js";
import * as rotationMatch from "../families/rotationMatch.js";
import * as sequence from "../families/sequence.js";

const LEVEL_OFFSETS = [0, 0x9e3779b9, 0x6c62272e, 0x517cc1b7, 0x27d4eb2f];

// Weights reflect puzzle quality and variety goals.
// matrix3x3 is highest weight: most rigorous NVR format, least ambiguous.
// rotationMatch is lowest: simple single-skill test, less cognitively demanding.
const FAMILY_POOL = [
  { name: "matrix3x3",     weight: 22, module: matrix3x3 },
  { name: "sequence",      weight: 18, module: sequence },
  { name: "analogy",       weight: 16, module: analogy },
  { name: "oddOneOut",     weight: 14, module: oddOneOut },
  { name: "matrix2x2dual", weight: 14, module: matrix2x2dual },
  { name: "matrix2x2single", weight: 10, module: matrix2x2single },
  { name: "rotationMatch", weight: 6,  module: rotationMatch },
];

export function createDailyPuzzle(dateString, level = 1) {
  const baseSeed = dateStringToSeed(dateString);
  const levelOffset = LEVEL_OFFSETS[Math.max(0, Math.min(4, level - 1))];
  const difficulty = getDifficultyForLevel(level);
  let seed = (baseSeed ^ levelOffset) >>> 0;

  for (let attempts = 0; attempts < 80; attempts++) {
    const rng = new RNG(seed);
    const family = pickWeightedFamily(rng);
    try {
      const puzzle = family.module.generate(seed, difficulty);
      if (family.module.validate(puzzle)) {
        return { ...puzzle, level };
      }
    } catch {
      // this family failed for this seed; try next seed
    }
    seed = (seed + 1) >>> 0;
  }

  throw new Error(`Unable to create a valid puzzle for ${dateString} level ${level}`);
}

function pickWeightedFamily(rng) {
  const total = FAMILY_POOL.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng.randomInt(1, total);
  for (const item of FAMILY_POOL) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return FAMILY_POOL[0];
}
