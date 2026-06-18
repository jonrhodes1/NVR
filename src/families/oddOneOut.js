import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const SHAPES = ["circle", "square", "diamond", "triangle", "bar"];
// For rotation-based rule, only asymmetric shapes matter.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];

// Rules by difficulty bracket.
// sharedFill, sharedCount: easy, always available.
// sharedMark: added from difficulty 3 (requires inspection of tiny marks).
// sharedRotation: added from difficulty 4 (requires tracking orientation).
const EASY_RULES = ["sharedFill", "sharedCount"];
const MID_RULES  = ["sharedFill", "sharedCount", "sharedMark"];
const HARD_RULES = ["sharedFill", "sharedCount", "sharedMark", "sharedRotation"];

const COUNTS = [1, 2];
const MARKS  = [null, "dot", "line", "cross"];
const ROTATIONS = [0, 90, 180, 270];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const availableRules = difficulty >= 4 ? HARD_RULES : difficulty >= 3 ? MID_RULES : EASY_RULES;
    const rule = rng.choice(availableRules);
    const optionCount = difficulty >= 2 ? 5 : 4;
    const correctIndex = rng.randomInt(0, optionCount - 1);
    const options = buildOptions(optionCount, correctIndex, rule, difficulty, rng);
    if (!options) continue;

    const puzzle = {
      id: `odd-${seed}`,
      family: "oddOneOut",
      difficulty,
      prompt: rule === "sharedRotation"
        ? "One tile faces a different direction. Select the odd one out."
        : "One tile breaks the rule. Select the odd one out.",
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
  const rule = puzzle.metadata?.rule || detectSharedRule(puzzle.options);
  if (!rule) return -1;

  const values = puzzle.options.map((tile) => readRuleValue(tile, rule));
  const counts = new Map();
  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  const violating = [...counts.entries()].find(([, c]) => c === 1)?.[0];
  return values.findIndex((v) => v === violating);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle)) return false;
  const rule = detectSharedRule(puzzle.options);
  if (!rule || rule !== puzzle.metadata?.rule) return false;
  return solve(puzzle) === puzzle.correctIndex;
}

// ── Option builder ────────────────────────────────────────────────────────────

function buildOptions(optionCount, oddIndex, rule, difficulty, rng) {
  const sharedValue = createSharedValue(rule, rng);
  if (sharedValue === null && rule !== "sharedFill") return null;

  const violatingValue = createViolatingValue(rule, sharedValue, rng);
  if (violatingValue === null) return null;

  // For sharedRotation: all tiles must share the same shape (so rotation is the only variable).
  const commonShape = rule === "sharedRotation"
    ? rng.choice(ROTATION_SHAPES)
    : null;

  const options = Array.from({ length: optionCount }, (_, i) => {
    const tile = createBaseTile(rng, i, difficulty, rule, commonShape);
    const value = i === oddIndex ? violatingValue : sharedValue;
    applyRuleValue(tile, rule, value);
    return tile;
  });

  // Ensure the odd tile visually differs from the rest in the rule dimension only.
  return options;
}

function createBaseTile(rng, index, difficulty, rule, commonShape) {
  const count = rng.choice(COUNTS);
  const positions = count === 1
    ? ["c"]
    : [["w", "e"], ["n", "s"]][index % 2];

  // For sharedRotation: all tiles same shape, different rotations for variety.
  const shapeType = commonShape
    ? commonShape
    : SHAPES[index % SHAPES.length];

  return {
    shapeType,
    count,
    rotation: [0, 90, 180, 270, 0][index % 5],
    fill: index % 2 === 0,
    size: 22,
    positions: [...positions],
    strokeWeight: 4,
    symmetry: null,
    internalMark: difficulty >= 3 && rule !== "sharedMark" && rule !== "sharedRotation"
      ? null  // Keep marks clean unless the rule uses them
      : null,
  };
}

function createSharedValue(rule, rng) {
  if (rule === "sharedFill")     return rng.choice([true, false]);
  if (rule === "sharedCount")    return rng.choice(COUNTS);
  if (rule === "sharedMark")     return rng.choice(MARKS);
  if (rule === "sharedRotation") return rng.choice(ROTATIONS);
  return null;
}

function createViolatingValue(rule, sharedValue, rng) {
  if (rule === "sharedFill")     return !sharedValue;
  if (rule === "sharedCount")    return sharedValue === 1 ? 2 : 1;
  if (rule === "sharedMark")     return MARKS.find((m) => m !== sharedValue) ?? null;
  if (rule === "sharedRotation") {
    const others = ROTATIONS.filter((r) => r !== sharedValue);
    return rng.choice(others);
  }
  return null;
}

function applyRuleValue(tile, rule, value) {
  if (rule === "sharedFill") {
    tile.fill = value;
    return;
  }
  if (rule === "sharedCount") {
    tile.count = value;
    tile.positions = value === 1 ? ["c"] : ["w", "e"];
    return;
  }
  if (rule === "sharedMark") {
    tile.internalMark = value;
    return;
  }
  if (rule === "sharedRotation") {
    tile.rotation = value;
    return;
  }
}

// ── Rule detection ────────────────────────────────────────────────────────────

const ALL_RULES = ["sharedFill", "sharedCount", "sharedMark", "sharedRotation"];

function detectSharedRule(options) {
  const matches = ALL_RULES.filter((rule) => {
    const values = options.map((tile) => readRuleValue(tile, rule));
    const counts = new Map();
    values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    const freqs = [...counts.values()].sort((a, b) => b - a);
    return freqs.length === 2 && freqs[0] === options.length - 1 && freqs[1] === 1;
  });

  // For sharedRotation, additionally verify all tiles share the same shape.
  const filtered = matches.filter((rule) => {
    if (rule !== "sharedRotation") return true;
    const shapes = new Set(options.map((t) => t.shapeType));
    return shapes.size === 1;
  });

  return filtered.length === 1 ? filtered[0] : null;
}

function readRuleValue(tile, rule) {
  if (rule === "sharedFill")     return String(Boolean(tile.fill));
  if (rule === "sharedCount")    return String(tile.count);
  if (rule === "sharedMark")     return tile.internalMark ?? "none";
  if (rule === "sharedRotation") return String(tile.rotation ?? 0);
  return serializeTile(cloneTile(tile));
}
