import { serializeTile } from "./tileBuilder.js";

// Validation runs at two levels:
// 1. structural checks: every tile is renderable and every option is unique
// 2. answer checks: exactly one option satisfies the family-specific solve rule
//
// Families can use the generic helpers below to reject duplicate options,
// ambiguous answer sets, or malformed tiles before a puzzle reaches the UI.

export function validateTile(tile) {
  if (!tile || !tile.shapeType) {
    return false;
  }

  if (!Number.isInteger(tile.count ?? 0) || (tile.count ?? 0) < 1) {
    return false;
  }

  if (!Array.isArray(tile.positions) || tile.positions.length < 1) {
    return false;
  }

  if ((tile.count ?? 0) > tile.positions.length) {
    return false;
  }

  if ((tile.size ?? 0) < 10 || (tile.size ?? 0) > 30) {
    return false;
  }

  if ((tile.strokeWeight ?? 0) < 2 || (tile.strokeWeight ?? 0) > 8) {
    return false;
  }

  return true;
}

export function getTileSignature(tile) {
  return serializeTile(tile);
}

export function getOptionSignatures(options) {
  return options.map(getTileSignature);
}

export function validateUniqueTiles(tiles) {
  const signatures = getOptionSignatures(tiles);
  return new Set(signatures).size === signatures.length;
}

export function countMatchingOptions(options, predicate) {
  return options.reduce((count, option, index) => count + (predicate(option, index) ? 1 : 0), 0);
}

export function findMatchingOptionIndices(options, predicate) {
  return options
    .map((option, index) => (predicate(option, index) ? index : -1))
    .filter((index) => index !== -1);
}

export function validateExactlyOneMatch(options, predicate) {
  return countMatchingOptions(options, predicate) === 1;
}

export function validateCorrectIndexAgainstPredicate(options, correctIndex, predicate) {
  if (correctIndex < 0 || correctIndex >= options.length) {
    return false;
  }

  const matchingIndices = findMatchingOptionIndices(options, predicate);
  return matchingIndices.length === 1 && matchingIndices[0] === correctIndex;
}

export function validatePuzzleObject(puzzle) {
  if (!puzzle || typeof puzzle.correctIndex !== "number") {
    return false;
  }

  if (!Array.isArray(puzzle.options) || puzzle.options.length < 4) {
    return false;
  }

  if (puzzle.correctIndex < 0 || puzzle.correctIndex >= puzzle.options.length) {
    return false;
  }

  if (!validateUniqueTiles(puzzle.options)) {
    return false;
  }

  if (Array.isArray(puzzle.stem)) {
    for (const tile of puzzle.stem) {
      if (tile && !validateTile(tile)) {
        return false;
      }
    }
  } else if (puzzle.stem && !validateTile(puzzle.stem)) {
    return false;
  }

  if (puzzle.target && !validateTile(puzzle.target)) {
    return false;
  }

  for (const option of puzzle.options) {
    if (!validateTile(option)) {
      return false;
    }
  }

  return true;
}

export function validatePuzzleWithSolver(puzzle, solve) {
  if (!validatePuzzleObject(puzzle) || typeof solve !== "function") {
    return false;
  }

  const solvedIndex = solve(puzzle);
  return Number.isInteger(solvedIndex) && solvedIndex === puzzle.correctIndex;
}

export function validatePuzzleByPredicate(puzzle, predicate) {
  if (!validatePuzzleObject(puzzle) || typeof predicate !== "function") {
    return false;
  }

  return validateCorrectIndexAgainstPredicate(puzzle.options, puzzle.correctIndex, predicate);
}
