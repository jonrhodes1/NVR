import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Shapes that are visually distinct under 90° rotation.
// circle, square, diamond all have rotational symmetry and must not be used
// when the rule is rotate90 — an identical-looking tile cannot be a clue.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];

// General shapes for rules that don't involve rotation
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron"];

const SINGLE_RULES = ["rotate90", "toggleFill", "incrementCount", "shiftPositionClockwise"];
const ORIENTATIONS = ["row", "column"];

// Mobile positions: these shift visibly when rotated clockwise.
// Centre ("c") maps to itself and must never be used for shiftPositionClockwise.
const MOBILE_POSITION_PATTERNS = {
  1: [["n"], ["e"], ["s"], ["w"]],
  2: [["w", "e"], ["n", "s"]],
  3: [["n", "e", "s"]],
};

// Position patterns for rules other than shiftPositionClockwise (centre allowed)
const POSITION_PATTERNS = {
  1: [["c"], ["n"], ["e"], ["s"], ["w"]],
  2: [["w", "e"], ["n", "s"]],
  3: [["n", "e", "s"]],
};

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const rule = rng.choice(SINGLE_RULES);
    const orientation = rng.choice(ORIENTATIONS);
    const topLeft = createBaseTile(rng, rule, difficulty);
    const expected = deriveSingleMatrix(topLeft, rule, orientation);
    const distractors = buildDistractors(expected.missing, rule, orientation, rng);

    if (distractors.length !== 3) {
      continue;
    }

    const options = rng.shuffle([expected.missing, ...distractors]);
    const puzzle = {
      id: `matrix-single-${seed}`,
      family: "matrix2x2single",
      difficulty,
      prompt: "Complete the 2×2 matrix using one consistent rule.",
      stem: [expected.topLeft, expected.topRight, expected.bottomLeft, null],
      target: null,
      options,
      correctIndex: solve({
        stem: [expected.topLeft, expected.topRight, expected.bottomLeft, null],
        options,
        metadata: { rule, orientation },
      }),
      metadata: { rule, orientation },
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate matrix2x2single puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const derived = deriveSingleFromStem(puzzle.stem);
  if (!derived) {
    return -1;
  }

  const expectedSignature = serializeTile(derived.missing);
  return puzzle.options.findIndex((option) => serializeTile(option) === expectedSignature);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !Array.isArray(puzzle.stem) || puzzle.stem.length !== 4) {
    return false;
  }

  const derived = deriveSingleFromStem(puzzle.stem);
  if (!derived) {
    return false;
  }

  if (puzzle.metadata?.rule !== derived.rule || puzzle.metadata?.orientation !== derived.orientation) {
    return false;
  }

  // Extra: rotation rule must only apply to asymmetric shapes
  if (derived.rule === "rotate90") {
    if (!ROTATION_SHAPES.includes(puzzle.stem[0].shapeType)) {
      return false;
    }
  }

  // Extra: position rule must only apply to mobile starting positions
  if (derived.rule === "shiftPositionClockwise") {
    const startPositions = puzzle.stem[0].positions;
    if (startPositions.includes("c")) {
      return false;
    }
  }

  const expectedSignature = serializeTile(derived.missing);
  const matches = puzzle.options.filter((option) => serializeTile(option) === expectedSignature).length;
  return matches === 1 && solve(puzzle) === puzzle.correctIndex;
}

function createBaseTile(rng, rule, difficulty) {
  if (rule === "rotate90") {
    // Only asymmetric shapes produce visually distinct tiles when rotated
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

  if (rule === "shiftPositionClockwise") {
    const count = rng.choice([1, 2]);
    // Must start at a mobile position so the shift produces a visible change
    return {
      shapeType: rng.choice(SHAPES),
      count,
      rotation: rng.choice([0, 90, 180, 270]),
      fill: rng.choice([true, false]),
      size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
      positions: [...rng.choice(MOBILE_POSITION_PATTERNS[count])],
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

  // toggleFill: any shape and any position is fine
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

function deriveSingleMatrix(topLeft, rule, orientation) {
  // The "unrelated" tile (second row or column) uses a different shape.
  // This is intentional: it demonstrates that the same rule applies across
  // different shapes, which is the core NVR skill being tested.
  const unrelated = createUnrelatedVariant(topLeft, rule);

  if (orientation === "row") {
    return {
      topLeft: cloneTile(topLeft),
      topRight: applyMatrixRule(topLeft, rule),
      bottomLeft: unrelated,
      missing: applyMatrixRule(unrelated, rule),
    };
  }

  return {
    topLeft: cloneTile(topLeft),
    topRight: unrelated,
    bottomLeft: applyMatrixRule(topLeft, rule),
    missing: applyMatrixRule(unrelated, rule),
  };
}

function deriveSingleFromStem(stem) {
  const [topLeft, topRight, bottomLeft] = stem;
  const candidates = [];

  for (const rule of SINGLE_RULES) {
    try {
      const rowWorks = serializeTile(applyMatrixRule(topLeft, rule)) === serializeTile(topRight);
      if (rowWorks) {
        candidates.push({ rule, orientation: "row", missing: applyMatrixRule(bottomLeft, rule) });
      }

      const columnWorks = serializeTile(applyMatrixRule(topLeft, rule)) === serializeTile(bottomLeft);
      if (columnWorks) {
        candidates.push({ rule, orientation: "column", missing: applyMatrixRule(topRight, rule) });
      }
    } catch {
      // skip rules that fail for this tile configuration
    }
  }

  return candidates.length === 1 ? candidates[0] : null;
}

function buildDistractors(correct, rule, orientation, rng) {
  const seen = new Set([serializeTile(correct)]);
  const variants = rng.shuffle([
    () => wrongRuleVariant(correct, rule),
    () => unchangedFeatureVariant(correct, rule),
    () => oppositeOrientationVariant(correct, rule, orientation),
    () => featureSlipVariant(correct, rule),
    () => adjacentRuleSlip(correct, rule),
  ]);

  const distractors = [];
  for (const build of variants) {
    try {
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
    } catch {
      // skip
    }
  }

  return distractors;
}

function applyMatrixRule(tile, rule) {
  const next = cloneTile(tile);

  if (rule === "rotate90") {
    next.rotation = normalizeRotation(next.rotation + 90);
    return next;
  }

  if (rule === "toggleFill") {
    next.fill = !next.fill;
    return next;
  }

  if (rule === "incrementCount") {
    const nextCount = Math.min(3, next.count + 1);
    next.count = nextCount;
    next.positions = [...(MOBILE_POSITION_PATTERNS[nextCount]?.[0] ?? POSITION_PATTERNS[nextCount][0])];
    return next;
  }

  if (rule === "shiftPositionClockwise") {
    next.positions = next.positions.map(rotatePositionClockwise);
    return next;
  }

  throw new Error(`Unsupported single matrix rule: ${rule}`);
}

function wrongRuleVariant(correct, originalRule) {
  const alternate = SINGLE_RULES.find((rule) => rule !== originalRule);
  return alternate ? applyMatrixRule(correct, alternate) : null;
}

function unchangedFeatureVariant(correct, rule) {
  if (rule === "rotate90") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation - 90) };
  }
  if (rule === "toggleFill") {
    return { ...cloneTile(correct), fill: !correct.fill };
  }
  if (rule === "incrementCount") {
    const count = Math.max(1, correct.count - 1);
    return { ...cloneTile(correct), count, positions: [...(MOBILE_POSITION_PATTERNS[count]?.[0] ?? POSITION_PATTERNS[count][0])] };
  }
  if (rule === "shiftPositionClockwise") {
    return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
  }
  return null;
}

function oppositeOrientationVariant(correct, rule, orientation) {
  if (orientation === "row" && rule === "toggleFill") {
    return { ...cloneTile(correct), fill: !correct.fill };
  }
  if (orientation === "column" && rule === "rotate90") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 180) };
  }
  return featureSlipVariant(correct, rule);
}

function featureSlipVariant(correct, rule) {
  if (rule === "rotate90") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 180) };
  }
  if (rule === "toggleFill") {
    return { ...cloneTile(correct), fill: !correct.fill };
  }
  if (rule === "incrementCount") {
    const count = Math.max(1, correct.count - 1);
    return { ...cloneTile(correct), count, positions: [...(MOBILE_POSITION_PATTERNS[count]?.[0] ?? POSITION_PATTERNS[count][0])] };
  }
  if (rule === "shiftPositionClockwise") {
    return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
  }
  return null;
}

function adjacentRuleSlip(correct, rule) {
  if (rule !== "rotate90") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 90) };
  }
  return { ...cloneTile(correct), fill: !correct.fill };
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

function createUnrelatedVariant(tile, rule) {
  // Pick the second shape. For rotation rules it must also be asymmetric
  // so its rotation is visually detectable.
  const shapePool = rule === "rotate90" ? ROTATION_SHAPES : SHAPES;
  const altShape = shapePool.find((shape) => shape !== tile.shapeType) ?? shapePool[0];

  // Vary the fill so the two rows/columns look clearly distinct at a glance
  const candidate = {
    ...cloneTile(tile),
    shapeType: altShape,
    fill: !tile.fill,
  };

  // Sanity: the variant must not already satisfy the rule applied to the original
  const rulesCollide = SINGLE_RULES.some(
    (r) => serializeTile(applyMatrixRule(tile, r)) === serializeTile(candidate),
  );

  if (rulesCollide) {
    return { ...candidate, rotation: normalizeRotation(candidate.rotation + 90) };
  }

  return candidate;
}
