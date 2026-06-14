import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const SHAPES = ["circle", "square", "triangle", "diamond", "chevron", "bar"];
const MARKS = [null, "dot", "cross", "line"];
const POSITION_PATTERNS = {
  1: [["c"]],
  2: [["w", "e"], ["n", "s"]],
  4: [["nw", "ne", "sw", "se"]],
};

// Exact Match is the cleanest family in the set:
// one target tile is shown and exactly one option reproduces every feature.
// Distractors should each differ by one meaningful feature only, so misses feel
// fair rather than arbitrary.
export function generate(seed, difficulty) {
  const rng = new RNG(seed);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const local = new RNG(seed + attempt);
    const target = createTarget(local, difficulty);
    const distractors = buildDistractors(target, local);

    if (distractors.length !== 3) {
      continue;
    }

    const options = local.shuffle([cloneTile(target), ...distractors]);
    const correctIndex = solve({ target, options });
    const puzzle = {
      id: `exact-${seed}`,
      family: "exactMatch",
      difficulty,
      prompt: "Select the option that is exactly identical to the target.",
      stem: null,
      target,
      options,
      correctIndex,
      metadata: {
        answerSignature: serializeTile(target),
      },
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate exactMatch puzzle for seed ${seed}`);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !puzzle.target) {
    return false;
  }

  const targetSignature = serializeTile(puzzle.target);
  const matches = puzzle.options.filter((option) => serializeTile(option) === targetSignature);

  if (matches.length !== 1) {
    return false;
  }

  if (puzzle.correctIndex !== solve(puzzle)) {
    return false;
  }

  const distractorSignatures = new Set(
    puzzle.options
      .filter((_, index) => index !== puzzle.correctIndex)
      .map(serializeTile),
  );

  return distractorSignatures.size === puzzle.options.length - 1;
}

export function solve(puzzle) {
  const targetSignature = serializeTile(puzzle.target);
  return puzzle.options.findIndex((option) => serializeTile(option) === targetSignature);
}

function createTarget(rng, difficulty) {
  const count = rng.choice(difficulty >= 2 ? [1, 2, 4] : [1, 2]);
  const positions = rng.choice(POSITION_PATTERNS[count]);
  const markPool = count === 4 ? [null, "dot", "line"] : MARKS;

  return {
    shapeType: rng.choice(SHAPES),
    count,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: rng.choice([true, false]),
    size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
    positions: [...positions],
    strokeWeight: rng.choice(difficulty >= 3 ? [3, 4, 5] : [4, 5]),
    symmetry: null,
    internalMark: rng.choice(markPool),
  };
}

function buildDistractors(target, rng) {
  const seen = new Set([serializeTile(target)]);
  const distractors = [];

  // Every distractor mutates exactly one visible feature of the target.
  const candidates = [
    () => mutateShape(target),
    () => mutateRotation(target),
    () => mutateFill(target),
    () => mutateMark(target),
    () => mutateCountOrLayout(target),
    () => mutateSize(target),
    () => mutateStroke(target),
  ];

  for (const build of rng.shuffle(candidates)) {
    const candidate = build();
    if (!candidate) {
      continue;
    }

    const signature = serializeTile(candidate);
    if (seen.has(signature)) {
      continue;
    }

    seen.add(signature);
    distractors.push(candidate);
    if (distractors.length === 3) {
      break;
    }
  }

  return distractors;
}

function mutateShape(tile) {
  const alternatives = SHAPES.filter((shapeType) => shapeType !== tile.shapeType);
  if (!alternatives.length) {
    return null;
  }
  return { ...tile, shapeType: alternatives[0] };
}

// Shapes excluded from rotation distractors because they look identical
// after any 90° rotation (they have 4-fold or infinite rotational symmetry).
const ROTATION_INVARIANT_SHAPES = ["circle", "square", "diamond"];

function mutateRotation(tile) {
  if (ROTATION_INVARIANT_SHAPES.includes(tile.shapeType)) {
    return null;
  }

  const nextRotation = (tile.rotation + 90) % 360;
  if (nextRotation === tile.rotation) {
    return null;
  }

  return { ...tile, rotation: nextRotation };
}

function mutateFill(tile) {
  return { ...tile, fill: !tile.fill };
}

function mutateMark(tile) {
  const alternatives = MARKS.filter((mark) => mark !== tile.internalMark);
  return alternatives.length ? { ...tile, internalMark: alternatives[0] } : null;
}

function mutateCountOrLayout(tile) {
  if (tile.count === 1) {
    return { ...tile, count: 2, positions: ["w", "e"] };
  }

  if (tile.count === 2) {
    const nextPositions = tile.positions.join(",") === "w,e" ? ["n", "s"] : ["w", "e"];
    return { ...tile, positions: nextPositions };
  }

  if (tile.count === 4) {
    return { ...tile, count: 2, positions: ["w", "e"] };
  }

  return null;
}

function mutateSize(tile) {
  const nextSize = tile.size >= 22 ? 18 : 22;
  return nextSize === tile.size ? null : { ...tile, size: nextSize };
}

function mutateStroke(tile) {
  const nextStroke = tile.strokeWeight >= 5 ? 3 : 5;
  return nextStroke === tile.strokeWeight ? null : { ...tile, strokeWeight: nextStroke };
}
