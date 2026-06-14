import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Shapes that produce visually distinct results under 90° rotation.
// circle/square/diamond have rotational symmetry — excluded from rotate90 rule.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron"];

const ROW_RULES = ["rotate90", "toggleFill"];
const COLUMN_RULES = ["incrementCount", "shiftPositionClockwise"];

// Mobile positions for shiftPositionClockwise — centre cannot appear here
// because it maps to itself and the shift would be invisible.
const MOBILE_POSITION_PATTERNS = {
  1: [["n"], ["e"], ["s"], ["w"]],
  2: [["w", "e"], ["n", "s"]],
};

const POSITION_PATTERNS = {
  1: [["c"], ["n"], ["e"], ["s"], ["w"]],
  2: [["w", "e"], ["n", "s"]],
};

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const rowRule = rng.choice(ROW_RULES);
    const columnRule = rng.choice(COLUMN_RULES);
    const topLeft = createBaseTile(rng, rowRule, columnRule, difficulty);
    const derived = deriveDualMatrix(topLeft, rowRule, columnRule);
    const distractors = buildDistractors(derived.missing, rowRule, columnRule, rng);

    if (distractors.length !== 3) {
      continue;
    }

    const options = rng.shuffle([derived.missing, ...distractors]);
    const puzzle = {
      id: `matrix-dual-${seed}`,
      family: "matrix2x2dual",
      difficulty,
      prompt: "Complete the matrix. Both the row and the column pattern matter.",
      stem: [derived.topLeft, derived.topRight, derived.bottomLeft, null],
      target: null,
      options,
      correctIndex: solve({
        stem: [derived.topLeft, derived.topRight, derived.bottomLeft, null],
        options,
        metadata: { rowRule, colRule: columnRule },
      }),
      metadata: { rowRule, colRule: columnRule },
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate matrix2x2dual puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const derived = deriveDualFromStem(puzzle.stem);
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

  const derived = deriveDualFromStem(puzzle.stem);
  if (!derived) {
    return false;
  }

  if (puzzle.metadata?.rowRule !== derived.rowRule || puzzle.metadata?.colRule !== derived.colRule) {
    return false;
  }

  // Rotation rule must use asymmetric shapes only
  if (derived.rowRule === "rotate90") {
    if (!ROTATION_SHAPES.includes(puzzle.stem[0].shapeType)) {
      return false;
    }
  }

  // Position rule must start from a mobile position
  if (derived.colRule === "shiftPositionClockwise") {
    if (puzzle.stem[0].positions.includes("c")) {
      return false;
    }
  }

  const expectedSignature = serializeTile(derived.missing);
  const matches = puzzle.options.filter((option) => serializeTile(option) === expectedSignature).length;
  return matches === 1 && solve(puzzle) === puzzle.correctIndex;
}

function createBaseTile(rng, rowRule, columnRule, difficulty) {
  // For shiftPositionClockwise, count must match available mobile position sets
  const count = columnRule === "incrementCount" ? 1 : rng.choice([1, 2]);

  // For rotate90, shape must be asymmetric; otherwise any shape is fine
  const shapePool = rowRule === "rotate90" ? ROTATION_SHAPES : SHAPES;

  // For shiftPositionClockwise, starting position must be mobile
  const positionPool = columnRule === "shiftPositionClockwise"
    ? MOBILE_POSITION_PATTERNS[count]
    : POSITION_PATTERNS[count];

  return {
    shapeType: rng.choice(shapePool),
    count,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: rng.choice([true, false]),
    size: rng.choice(difficulty >= 3 ? [18, 20, 22] : [20, 22]),
    positions: [...rng.choice(positionPool)],
    strokeWeight: 4,
    symmetry: null,
    internalMark: null,
  };
}

function deriveDualMatrix(topLeft, rowRule, columnRule) {
  const topRight = applyDualRule(topLeft, rowRule);
  const bottomLeft = applyDualRule(topLeft, columnRule);
  const missing = applyDualRule(topRight, columnRule);

  return {
    topLeft: cloneTile(topLeft),
    topRight,
    bottomLeft,
    missing,
  };
}

function deriveDualFromStem(stem) {
  const [topLeft, topRight, bottomLeft] = stem;
  const candidates = [];

  for (const rowRule of ROW_RULES) {
    try {
      if (serializeTile(applyDualRule(topLeft, rowRule)) !== serializeTile(topRight)) {
        continue;
      }
    } catch {
      continue;
    }

    for (const colRule of COLUMN_RULES) {
      try {
        if (serializeTile(applyDualRule(topLeft, colRule)) !== serializeTile(bottomLeft)) {
          continue;
        }

        candidates.push({
          rowRule,
          colRule,
          missing: applyDualRule(topRight, colRule),
        });
      } catch {
        // skip
      }
    }
  }

  return candidates.length === 1 ? candidates[0] : null;
}

function buildDistractors(correct, rowRule, columnRule, rng) {
  const seen = new Set([serializeTile(correct)]);
  const variants = rng.shuffle([
    () => applyDualRule(correct, rowRule),
    () => applyDualRule(correct, columnRule),
    () => featureSlip(correct, rowRule),
    () => featureSlip(correct, columnRule),
    () => combineWrongly(correct, rowRule, columnRule),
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

function applyDualRule(tile, rule) {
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
    next.count = 2;
    next.positions = [...MOBILE_POSITION_PATTERNS[2][0]];
    return next;
  }

  if (rule === "shiftPositionClockwise") {
    next.positions = next.positions.map(rotatePositionClockwise);
    return next;
  }

  throw new Error(`Unsupported dual matrix rule: ${rule}`);
}

function featureSlip(correct, rule) {
  if (rule === "rotate90") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 180) };
  }
  if (rule === "toggleFill") {
    return { ...cloneTile(correct), fill: !correct.fill };
  }
  if (rule === "incrementCount") {
    // Show count=1 but at a valid mobile position (not centre)
    return { ...cloneTile(correct), count: 1, positions: ["n"] };
  }
  if (rule === "shiftPositionClockwise") {
    return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
  }
  return null;
}

function combineWrongly(correct, rowRule, columnRule) {
  if (rowRule === "rotate90" && columnRule === "incrementCount") {
    return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 90), count: 1, positions: ["n"] };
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
