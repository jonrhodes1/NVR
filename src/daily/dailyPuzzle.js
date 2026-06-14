import { dateStringToSeed } from "../core/seed.js";
import { RNG } from "../core/rng.js";
import { getDifficultyForLevel } from "../core/difficulty.js";
import * as analogy from "../families/analogy.js";
import * as matrix2x2dual from "../families/matrix2x2dual.js";
import * as matrix2x2single from "../families/matrix2x2single.js";
import * as oddOneOut from "../families/oddOneOut.js";
import * as rotationMatch from "../families/rotationMatch.js";
import * as sequence from "../families/sequence.js";

// Level-specific prime offsets keep each level's puzzle stream independent
// while still being derived from the same date seed.
const LEVEL_OFFSETS = [0, 0x9e3779b9, 0x6c62272e, 0x517cc1b7, 0x27d4eb2f];

const FAMILY_POOL = [
  { name: "analogy",         weight: 14, module: analogy },
  { name: "rotationMatch",   weight: 18, module: rotationMatch },
  { name: "oddOneOut",       weight: 16, module: oddOneOut },
  { name: "sequence",        weight: 20, module: sequence },
  { name: "matrix2x2single", weight: 16, module: matrix2x2single },
  { name: "matrix2x2dual",   weight: 16, module: matrix2x2dual },
];

export function createDailyPuzzle(dateString, level = 1) {
  const baseSeed = dateStringToSeed(dateString);
  const levelOffset = LEVEL_OFFSETS[Math.max(0, Math.min(4, level - 1))];
  const difficulty = getDifficultyForLevel(level);
  let seed = (baseSeed ^ levelOffset) >>> 0;

  for (let attempts = 0; attempts < 50; attempts += 1) {
    const rng = new RNG(seed);
    const family = pickWeightedFamily(rng);
    const puzzle = family.module.generate(seed, difficulty);

    if (family.module.validate(puzzle)) {
      return { ...puzzle, level };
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
    if (roll <= 0) {
      return item;
    }
  }

  return FAMILY_POOL[0];
}
