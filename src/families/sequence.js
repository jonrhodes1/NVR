import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Only shapes that look visually distinct at every 90° rotation.
// circle/square/diamond are excluded: circle never changes, square and diamond
// both have 4-fold rotational symmetry and look identical after 90° turns.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];

// Non-rotation shapes: anything goes (rotation isn't tracked)
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron"];

const RULES = ["rotate", "incrementCount", "alternateFill", "movePositionClockwise"];

// Positions that actually move when shifted clockwise.
// "c" (centre) maps to itself and must be excluded from position rules.
const MOBILE_POSITION_SETS = {
  1: [["n"], ["e"], ["s"], ["w"]],
  2: [["n", "s"], ["e", "w"]],
  3: [["n", "e", "s"], ["e", "s", "w"]],
  4: [["n", "e", "s", "w"]],
};

// Generic position sets used for non-position rules (centre allowed)
const POSITION_PATTERNS = {
  1: [["n"], ["e"], ["s"], ["w"], ["c"]],
  2: [["n", "s"], ["e", "w"]],
  3: [["n", "e", "s"], ["e", "s", "w"]],
  4: [["n", "e", "s", "w"]],
};

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const rule = rng.choice(RULES);
    const base = createBaseTile(rng, rule, difficulty);
    const stem = [cloneTile(base)];

    for (let index = 1; index < 4; index += 1) {
      stem.push(applySequenceRule(stem[index - 1], rule));
    }

    const correct = applySequenceRule(stem[3], rule);
    const distractors = buildDistractors(rule, stem, correct, rng);
    if (distractors.length !== 3) {
      continue;
    }

    const options = rng.shuffle([correct, ...distractors]);
    const puzzle = {
      id: `sequence-${seed}`,
      family: "sequence",
      difficulty,
      prompt: "Find the next tile in the sequence.",
      stem,
      target: null,
      options,
      correctIndex: solve({ stem, options, metadata: { rule } }),
      metadata: { rule },
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate sequence puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const expected = deriveExpectedNextTile(puzzle);
  const signature = serializeTile(expected);
  return puzzle.options.findIndex((option) => serializeTile(option) === signature);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !Array.isArray(puzzle.stem) || puzzle.stem.length !== 4) {
    return false;
  }

  const rule = detectRule(puzzle.stem);
  if (!rule || rule !== puzzle.metadata?.rule) {
    return false;
  }

  // Extra: for rotate rule, shape must be asymmetric under 90° rotation
  if (rule === "rotate") {
    const shape = puzzle.stem[0].shapeType;
    if (!ROTATION_SHAPES.includes(shape)) {
      return false;
    }
  }

  const expected = applySequenceRule(puzzle.stem[3], rule);
  const expectedSignature = serializeTile(expected);
  const matches = puzzle.options.filter((option) => serializeTile(option) === expectedSignature).length;

  return matches === 1 && puzzle.correctIndex === solve(puzzle);
}

function createBaseTile(rng, rule, difficulty) {
  if (rule === "rotate") {
    // Must use an asymmetric shape so rotation is visually detectable
    const shape = rng.choice(ROTATION_SHAPES);
    return {
      shapeType: shape,
      count: 1,
      rotation: rng.choice([0, 90, 180, 270]),
      fill: rng.choice([true, false]),
      size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
      positions: ["c"],
      strokeWeight: 4,
      symmetry: null,
      internalMark: null,
    };
  }

  if (rule === "movePositionClockwise") {
    const count = rng.choice([1, 2]);
    return {
      shapeType: rng.choice(SHAPES),
      count,
      rotation: rng.choice([0, 90, 180, 270]),
      fill: rng.choice([true, false]),
      size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
      // Must start at a mobile (non-centre) position so movement is visible
      positions: [...rng.choice(MOBILE_POSITION_SETS[count])],
      strokeWeight: 4,
      symmetry: null,
      internalMark: null,
    };
  }

  if (rule === "incrementCount") {
    return {
      shapeType: rng.choice(SHAPES),
      count: 1,
      rotation: rng.choice([0, 90, 180, 270]),
      fill: rng.choice([true, false]),
      size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
      positions: ["c"],
      strokeWeight: 4,
      symmetry: null,
      internalMark: null,
    };
  }

  // alternateFill
  const count = rng.choice([1, 2]);
  return {
    shapeType: rng.choice(SHAPES),
    count,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: rng.choice([true, false]),
    size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
    positions: [...rng.choice(POSITION_PATTERNS[count])],
    strokeWeight: 4,
    symmetry: null,
    internalMark: null,
  };
}

function applySequenceRule(tile, rule) {
  const next = cloneTile(tile);

  if (rule === "rotate") {
    next.rotation = normalizeRotation((next.rotation ?? 0) + 90);
    return next;
  }

  if (rule === "incrementCount") {
    const nextCount = Math.min(4, (next.count ?? 1) + 1);
    next.count = nextCount;
    next.positions = [...(MOBILE_POSITION_SETS[nextCount]?.[0] ?? ["c"])];
    return next;
  }

  if (rule === "alternateFill") {
    next.fill = !next.fill;
    return next;
  }

  if (rule === "movePositionClockwise") {
    next.positions = next.positions.map(rotatePositionClockwise);
    return next;
  }

  throw new Error(`Unsupported sequence rule: ${rule}`);
}

function buildDistractors(rule, stem, correct, rng) {
  const candidates = rng.shuffle([
    () => wrongNextByPreviousFrame(stem),
    () => wrongNextByWrongRule(rule, stem),
    () => singleFeatureMistake(rule, correct),
    () => adjacentRotationMistake(rule, correct),
    () => adjacentFillMistake(correct),
    () => adjacentCountMistake(correct),
    () => adjacentPositionMistake(correct),
  ]);

  const seen = new Set([serializeTile(correct)]);
  const distractors = [];

  for (const create of candidates) {
    const candidate = create();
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

function wrongNextByPreviousFrame(stem) {
  return cloneTile(stem[3]);
}

function wrongNextByWrongRule(rule, stem) {
  const alternative = RULES.find((candidate) => candidate !== rule);
  if (!alternative) return null;
  try {
    return applySequenceRule(stem[3], alternative);
  } catch {
    return null;
  }
}

function singleFeatureMistake(rule, correct) {
  if (rule === "rotate") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 180) };
  }
  if (rule === "incrementCount") {
    const count = Math.max(1, correct.count - 1);
    return { ...cloneTile(correct), count, positions: [...(MOBILE_POSITION_SETS[count]?.[0] ?? ["c"])] };
  }
  if (rule === "alternateFill") {
    return { ...cloneTile(correct), fill: !correct.fill };
  }
  if (rule === "movePositionClockwise") {
    return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
  }
  return null;
}

function adjacentRotationMistake(rule, correct) {
  if (correct.shapeType === "circle") return null;
  if (rule === "rotate") {
    // One step too few: show the previous rotation instead of the next
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation - 180) };
  }
  return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 90) };
}

function adjacentFillMistake(correct) {
  return { ...cloneTile(correct), fill: !correct.fill };
}

function adjacentCountMistake(correct) {
  const nextCount = correct.count >= 4 ? 3 : correct.count + 1;
  return { ...cloneTile(correct), count: nextCount, positions: [...(MOBILE_POSITION_SETS[nextCount]?.[0] ?? ["c"])] };
}

function adjacentPositionMistake(correct) {
  return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
}

function detectRule(stem) {
  const candidates = RULES.filter((rule) => {
    try {
      return (
        serializeTile(applySequenceRule(stem[0], rule)) === serializeTile(stem[1]) &&
        serializeTile(applySequenceRule(stem[1], rule)) === serializeTile(stem[2]) &&
        serializeTile(applySequenceRule(stem[2], rule)) === serializeTile(stem[3])
      );
    } catch {
      return false;
    }
  });
  return candidates.length === 1 ? candidates[0] : null;
}

function deriveExpectedNextTile(puzzle) {
  const rule = puzzle.metadata?.rule || detectRule(puzzle.stem);
  return applySequenceRule(puzzle.stem[3], rule);
}

function rotatePositionClockwise(position) {
  return { n: "e", e: "s", s: "w", w: "n", ne: "se", se: "sw", sw: "nw", nw: "ne", c: "c" }[position] ?? position;
}

function rotatePositionCounterClockwise(position) {
  return { n: "w", w: "s", s: "e", e: "n", ne: "nw", nw: "sw", sw: "se", se: "ne", c: "c" }[position] ?? position;
}

function normalizeRotation(value) {
  return ((value % 360) + 360) % 360;
}
