// Odd One Out: all tiles share one property, one tile violates it.
//
// Core fix for visual ambiguity: all tiles use THE SAME SHAPE TYPE.
// This forces the user to reason about the rule dimension (fill, count,
// rotation, mark) rather than getting distracted by shape differences.
// Validation additionally ensures that exactly ONE rule can explain the
// odd tile — if two rules both independently identify the same odd tile,
// the puzzle is rejected and regenerated.

import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Shapes that are visually distinct under rotation (for sharedRotation rule).
const ROTATION_SHAPES = ["triangle", "arrow", "L-shape", "chevron"];
// General shapes for non-rotation rules.
const SHAPES = ["circle", "square", "triangle", "diamond", "bar"];

const MARKS  = [null, "dot", "line", "cross"];
const ROTATIONS = [0, 90, 180, 270];

// Rules by difficulty. Higher difficulties add subtler dimensions.
const EASY_RULES = ["sharedFill", "sharedCount"];
const MID_RULES  = ["sharedFill", "sharedCount", "sharedMark"];
const HARD_RULES = ["sharedFill", "sharedCount", "sharedMark", "sharedRotation"];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const rng = new RNG(seed + attempt);
    const availableRules = difficulty >= 4 ? HARD_RULES : difficulty >= 3 ? MID_RULES : EASY_RULES;
    const rule = rng.choice(availableRules);
    const optionCount = difficulty >= 2 ? 5 : 4;

    // All tiles share the same shape type — this is the critical fix.
    // For sharedRotation, we need an asymmetric shape.
    const shapePool = rule === "sharedRotation" ? ROTATION_SHAPES : SHAPES;
    const commonShape = rng.choice(shapePool);

    const correctIndex = rng.randomInt(0, optionCount - 1);
    const options = buildOptions(optionCount, correctIndex, rule, commonShape, difficulty, rng);
    if (!options) continue;

    const puzzle = {
      id: `odd-${seed}`,
      family: "oddOneOut",
      difficulty,
      prompt: promptForRule(rule),
      stem: options,
      target: null,
      options,
      correctIndex,
      metadata: { rule },
    };

    if (validate(puzzle)) return puzzle;
  }

  throw new Error(`Unable to generate oddOneOut puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const rule = puzzle.metadata?.rule || detectRule(puzzle.options);
  if (!rule) return -1;

  const values = puzzle.options.map((t) => readValue(t, rule));
  const counts = new Map();
  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  const oddValue = [...counts.entries()].find(([, c]) => c === 1)?.[0];
  return values.findIndex((v) => v === oddValue);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle)) return false;

  const rule = detectRule(puzzle.options);
  if (!rule || rule !== puzzle.metadata?.rule) return false;

  // Ensure NO OTHER rule also identifies the same (or a different) odd tile.
  // If another rule returns a unique violating tile, the puzzle is ambiguous.
  const ALL = ["sharedFill", "sharedCount", "sharedMark", "sharedRotation"];
  const multipleRules = ALL.filter((r) => r !== rule && ruleHasUniqueViolator(puzzle.options, r));
  if (multipleRules.length > 0) return false;

  // All tiles must share the same shape type (enforced by generator, double-checked here).
  const shapes = new Set(puzzle.options.map((t) => t.shapeType));
  if (shapes.size !== 1) return false;

  return solve(puzzle) === puzzle.correctIndex;
}

// ── Option builder ────────────────────────────────────────────────────────────

function buildOptions(optionCount, oddIndex, rule, commonShape, difficulty, rng) {
  const sharedValue  = createSharedValue(rule, rng);
  if (sharedValue === null && rule !== "sharedFill") return null;
  const violating    = createViolatingValue(rule, sharedValue, rng);
  if (violating === null) return null;

  const options = Array.from({ length: optionCount }, (_, i) => {
    const tile = createBaseTile(rng, i, difficulty, rule, commonShape);
    applyRuleValue(tile, rule, i === oddIndex ? violating : sharedValue);
    return tile;
  });

  // Verify all tiles are visually distinct from each other.
  const sigs = options.map(serializeTile);
  if (new Set(sigs).size !== optionCount) return null;

  return options;
}

function createBaseTile(rng, index, difficulty, rule, commonShape) {
  // All tiles share the same shape. Vary other neutral features (size, stroke)
  // so the tiles don't all look identical — only the RULE dimension is shared.
  const count = 1; // Always 1 shape per tile; count is the rule dimension for sharedCount

  // Vary neutral visual features to make each tile look slightly distinct while
  // keeping the rule dimension as the ONLY systematically varying property.
  const sizeCycle = [18, 20, 22, 18, 20]; // subtle size variation for visual interest
  const rotationBase = rng.choice([0, 90, 180, 270]);

  return {
    shapeType: commonShape,
    count,
    rotation: (rotationBase + index * 0) % 360, // same base; rule will override for sharedRotation
    fill: index % 2 === 0, // alternating; rule will override for sharedFill
    size: sizeCycle[index % sizeCycle.length],
    positions: ["c"],
    strokeWeight: 4,
    symmetry: null,
    internalMark: null,
  };
}

function createSharedValue(rule, rng) {
  if (rule === "sharedFill")     return rng.choice([true, false]);
  if (rule === "sharedCount")    return rng.choice([1, 2]);
  if (rule === "sharedMark")     return rng.choice(MARKS);
  if (rule === "sharedRotation") return rng.choice(ROTATIONS);
  return null;
}

function createViolatingValue(rule, sharedValue, rng) {
  if (rule === "sharedFill")     return !sharedValue;
  if (rule === "sharedCount")    return sharedValue === 1 ? 2 : 1;
  if (rule === "sharedMark")     return MARKS.find((m) => m !== sharedValue) ?? null;
  if (rule === "sharedRotation") return rng.choice(ROTATIONS.filter((r) => r !== sharedValue));
  return null;
}

function applyRuleValue(tile, rule, value) {
  if (rule === "sharedFill") {
    tile.fill = value;
  } else if (rule === "sharedCount") {
    tile.count = value;
    tile.positions = value === 1 ? ["c"] : ["w", "e"];
  } else if (rule === "sharedMark") {
    tile.internalMark = value;
  } else if (rule === "sharedRotation") {
    tile.rotation = value;
  }
}

// ── Rule detection ────────────────────────────────────────────────────────────

const ALL_RULES = ["sharedFill", "sharedCount", "sharedMark", "sharedRotation"];

function ruleHasUniqueViolator(options, rule) {
  const values = options.map((t) => readValue(t, rule));
  const counts = new Map();
  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  const freqs = [...counts.values()].sort((a, b) => b - a);
  return freqs.length === 2 && freqs[0] === options.length - 1 && freqs[1] === 1;
}

function detectRule(options) {
  const matching = ALL_RULES.filter((r) => ruleHasUniqueViolator(options, r));

  // For sharedRotation, additionally require all tiles share the same shape.
  const filtered = matching.filter((r) => {
    if (r !== "sharedRotation") return true;
    return new Set(options.map((t) => t.shapeType)).size === 1;
  });

  return filtered.length === 1 ? filtered[0] : null;
}

function readValue(tile, rule) {
  if (rule === "sharedFill")     return String(Boolean(tile.fill));
  if (rule === "sharedCount")    return String(tile.count ?? 1);
  if (rule === "sharedMark")     return tile.internalMark ?? "none";
  if (rule === "sharedRotation") return String(normalizeRotation(tile.rotation ?? 0));
  return serializeTile(tile);
}

function normalizeRotation(v) {
  return ((v % 360) + 360) % 360;
}

function promptForRule(rule) {
  if (rule === "sharedRotation") return "One tile faces a different direction. Which is the odd one out?";
  if (rule === "sharedFill")     return "One tile is filled differently from the rest. Which is the odd one out?";
  if (rule === "sharedCount")    return "One tile has a different number of shapes. Which is the odd one out?";
  if (rule === "sharedMark")     return "One tile has a different internal mark. Which is the odd one out?";
  return "One tile breaks the rule shared by all others. Which is the odd one out?";
}
