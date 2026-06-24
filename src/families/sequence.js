import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron"];

const SINGLE_RULES = ["rotate", "incrementCount", "alternateFill", "movePositionClockwise"];

// Only one reliable dual-rule pair: rotate+alternateFill.
// - rotate: direction cycles 0→90→180→270→0 (always 4 distinct states)
// - alternateFill: solid/outline flips every step (always 2 distinct states)
// Both are visually obvious and produce exactly 3 unique distractors every time.
// incrementCount is excluded — starting at 1, four stem tiles exhaust the max (4),
// making the 5th tile indistinguishable from the 4th.
// movePositionClockwise is excluded from dual pairs — at size 22 the position
// range is clamped so narrow (~11px) it becomes invisible when paired with rotation.
const DUAL_RULE_PAIRS = [
  ["rotate", "alternateFill"],
];

const MOBILE_POSITION_SETS = {
  1: [["n"], ["e"], ["s"], ["w"]],
  2: [["n", "s"], ["e", "w"]],
  3: [["n", "e", "s"], ["e", "s", "w"]],
  4: [["n", "e", "s", "w"]],
};

const POSITION_PATTERNS = {
  1: [["n"], ["e"], ["s"], ["w"], ["c"]],
  2: [["n", "s"], ["e", "w"]],
  3: [["n", "e", "s"], ["e", "s", "w"]],
  4: [["n", "e", "s", "w"]],
};

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const rng = new RNG(seed + attempt);

    // At difficulty 4+, 45% chance of a dual-rule sequence.
    const useDual = difficulty >= 4 && rng.randomInt(0, 99) < 45;

    if (useDual) {
      const result = tryGenerateDual(rng, seed, difficulty);
      if (result) return result;
      continue;
    }

    const rule = rng.choice(SINGLE_RULES);
    const base = createBaseTile(rng, rule, difficulty);
    const stem = [cloneTile(base)];

    for (let i = 1; i < 4; i++) {
      stem.push(applySingleRule(stem[i - 1], rule));
    }

    const correct = applySingleRule(stem[3], rule);
    const distractors = buildSingleDistractors(rule, stem, correct, rng);
    if (distractors.length !== 3) continue;

    const options = rng.shuffle([correct, ...distractors]);
    const puzzle = {
      id: `sequence-${seed}`,
      family: "sequence",
      difficulty,
      prompt: difficulty >= 4
        ? "Find the next tile. More than one thing may be changing."
        : "Find the next tile in the sequence.",
      stem,
      target: null,
      options,
      correctIndex: solve({ stem, options, metadata: { rule, mode: "single" } }),
      metadata: { rule, mode: "single" },
    };

    if (validate(puzzle)) return puzzle;
  }

  throw new Error(`Unable to generate sequence puzzle for seed ${seed}`);
}

function tryGenerateDual(rng, seed, difficulty) {
  const [ruleA, ruleB] = rng.choice(DUAL_RULE_PAIRS);

  // rotate+alternateFill always needs an asymmetric shape.
  const needsRotShape = ruleA === "rotate" || ruleB === "rotate";
  const base = createDualBaseTile(rng, difficulty, needsRotShape);

  const stem = [cloneTile(base)];
  for (let i = 1; i < 4; i++) {
    stem.push(applyDualRule(stem[i - 1], ruleA, ruleB));
  }

  const correct = applyDualRule(stem[3], ruleA, ruleB);

  // Make sure all 4 stem tiles look different from each other.
  const stemSigs = stem.map(serializeTile);
  if (new Set(stemSigs).size < 4) return null;

  // Build distractors: each misses exactly one of the two rules.
  const wrongA = applySingleRule(stem[3], ruleA); // only ruleA, not ruleB
  const wrongB = applySingleRule(stem[3], ruleB); // only ruleB, not ruleA
  const wrongBoth = cloneTile(stem[3]);            // apply neither = same as last frame

  const correctSig = serializeTile(correct);
  const candidates = [wrongA, wrongB, wrongBoth].filter(
    (t) => serializeTile(t) !== correctSig,
  );
  const unique = [];
  const seen = new Set([correctSig]);
  for (const c of candidates) {
    const sig = serializeTile(c);
    if (!seen.has(sig)) { seen.add(sig); unique.push(c); }
  }

  if (unique.length < 3) return null;
  const distractors = unique.slice(0, 3);

  const options = rng.shuffle([correct, ...distractors]);
  const correctIndex = options.findIndex((t) => serializeTile(t) === correctSig);

  const puzzle = {
    id: `sequence-${seed}`,
    family: "sequence",
    difficulty,
    prompt: "Find the next tile. More than one thing is changing each step.",
    stem,
    target: null,
    options,
    correctIndex,
    metadata: { rule: ruleA, ruleB, mode: "dual" },
  };

  return validateDualPuzzle(puzzle) ? puzzle : null;
}

// ── Rule application ──────────────────────────────────────────────────────────

export function solve(puzzle) {
  const { rule, ruleB, mode } = puzzle.metadata || {};
  let expected;
  if (mode === "dual" && ruleB) {
    expected = applyDualRule(puzzle.stem[3], rule, ruleB);
  } else {
    expected = applySingleRule(puzzle.stem[3], rule);
  }
  const sig = serializeTile(expected);
  return puzzle.options.findIndex((o) => serializeTile(o) === sig);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !Array.isArray(puzzle.stem) || puzzle.stem.length !== 4) return false;
  const mode = puzzle.metadata?.mode;
  if (mode === "dual") return validateDualPuzzle(puzzle);

  const rule = detectSingleRule(puzzle.stem);
  if (!rule || rule !== puzzle.metadata?.rule) return false;
  if (rule === "rotate" && !ROTATION_SHAPES.includes(puzzle.stem[0].shapeType)) return false;

  const expected = applySingleRule(puzzle.stem[3], rule);
  const expSig = serializeTile(expected);
  const matches = puzzle.options.filter((o) => serializeTile(o) === expSig).length;
  return matches === 1 && puzzle.correctIndex === solve(puzzle);
}

function validateDualPuzzle(puzzle) {
  if (!validatePuzzleObject(puzzle) || !Array.isArray(puzzle.stem) || puzzle.stem.length !== 4) return false;
  const { rule, ruleB } = puzzle.metadata || {};
  if (!rule || !ruleB) return false;

  const expected = applyDualRule(puzzle.stem[3], rule, ruleB);
  const expSig = serializeTile(expected);
  const matches = puzzle.options.filter((o) => serializeTile(o) === expSig).length;
  if (matches !== 1) return false;

  const correctIdx = puzzle.options.findIndex((o) => serializeTile(o) === expSig);
  return correctIdx === puzzle.correctIndex;
}

function applySingleRule(tile, rule) {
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

function applyDualRule(tile, ruleA, ruleB) {
  return applySingleRule(applySingleRule(tile, ruleA), ruleB);
}

// ── Tile builders ─────────────────────────────────────────────────────────────

function createBaseTile(rng, rule, difficulty) {
  if (rule === "rotate") {
    return {
      shapeType: rng.choice(ROTATION_SHAPES),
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

function createDualBaseTile(rng, difficulty, needsRotShape) {
  // For rotate+alternateFill, shapes must be closed polygons so fill is visible.
  // Of the ROTATION_SHAPES, only triangle is both closed and asymmetric at all
  // four 90° steps (arrow and L-shape are open paths; fill has no visual effect).
  const shapePool = needsRotShape ? ["triangle"] : SHAPES;
  return {
    shapeType: rng.choice(shapePool),
    count: 1,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: rng.choice([true, false]),
    size: 22,
    positions: ["c"],
    strokeWeight: 4,
    symmetry: null,
    internalMark: null,
  };
}

// ── Distractor builders ───────────────────────────────────────────────────────

function buildSingleDistractors(rule, stem, correct, rng) {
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
    if (!candidate) continue;
    const sig = serializeTile(candidate);
    if (seen.has(sig)) continue;
    seen.add(sig);
    distractors.push(candidate);
    if (distractors.length === 3) break;
  }

  return distractors;
}

function wrongNextByPreviousFrame(stem) { return cloneTile(stem[3]); }

function wrongNextByWrongRule(rule, stem) {
  const alt = SINGLE_RULES.find((r) => r !== rule);
  if (!alt) return null;
  try { return applySingleRule(stem[3], alt); } catch { return null; }
}

function singleFeatureMistake(rule, correct) {
  if (rule === "rotate") return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 180) };
  if (rule === "incrementCount") {
    const count = Math.max(1, correct.count - 1);
    return { ...cloneTile(correct), count, positions: [...(MOBILE_POSITION_SETS[count]?.[0] ?? ["c"])] };
  }
  if (rule === "alternateFill") return { ...cloneTile(correct), fill: !correct.fill };
  if (rule === "movePositionClockwise") return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) };
  return null;
}

function adjacentRotationMistake(rule, correct) {
  if (correct.shapeType === "circle") return null;
  if (rule === "rotate") return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation - 180) };
  return { ...cloneTile(correct), rotation: normalizeRotation(correct.rotation + 90) };
}

function adjacentFillMistake(correct) { return { ...cloneTile(correct), fill: !correct.fill }; }
function adjacentCountMistake(correct) {
  const n = correct.count >= 4 ? 3 : correct.count + 1;
  return { ...cloneTile(correct), count: n, positions: [...(MOBILE_POSITION_SETS[n]?.[0] ?? ["c"])] };
}
function adjacentPositionMistake(correct) { return { ...cloneTile(correct), positions: correct.positions.map(rotatePositionCounterClockwise) }; }

// ── Rule detection ────────────────────────────────────────────────────────────

function detectSingleRule(stem) {
  const candidates = SINGLE_RULES.filter((rule) => {
    try {
      return (
        serializeTile(applySingleRule(stem[0], rule)) === serializeTile(stem[1]) &&
        serializeTile(applySingleRule(stem[1], rule)) === serializeTile(stem[2]) &&
        serializeTile(applySingleRule(stem[2], rule)) === serializeTile(stem[3])
      );
    } catch { return false; }
  });
  return candidates.length === 1 ? candidates[0] : null;
}

// ── Position helpers ──────────────────────────────────────────────────────────

function rotatePositionClockwise(p) {
  return { n: "e", e: "s", s: "w", w: "n", ne: "se", se: "sw", sw: "nw", nw: "ne", c: "c" }[p] ?? p;
}

function rotatePositionCounterClockwise(p) {
  return { n: "w", w: "s", s: "e", e: "n", ne: "nw", nw: "sw", sw: "se", se: "ne", c: "c" }[p] ?? p;
}

function normalizeRotation(v) { return ((v % 360) + 360) % 360; }
