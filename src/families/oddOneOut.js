import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const SHAPES = ["circle", "square", "diamond", "triangle", "bar"];
// sharedShape is excluded: "find the tile that has a different shape" is trivially
// obvious and requires no reasoning — it's pattern-matching, not NVR.
// sharedMark uses tiny internal symbols (dot / line / cross) that require close
// inspection — only appropriate from Skilled (3) difficulty onwards.
const EASY_RULES = ["sharedFill", "sharedCount"];
const ALL_RULES   = ["sharedFill", "sharedCount", "sharedMark"];
const COUNTS = [1, 2];
const MARKS = [null, "dot", "line", "cross"];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const availableRules = difficulty >= 3 ? ALL_RULES : EASY_RULES;
    const rule = rng.choice(availableRules);
    const optionCount = difficulty >= 2 ? 5 : 4;
    const correctIndex = rng.randomInt(0, optionCount - 1);
    const options = buildOptions(optionCount, correctIndex, rule, difficulty, rng);

    const puzzle = {
      id: `odd-${seed}`,
      family: "oddOneOut",
      difficulty,
      prompt: "One tile breaks the rule. Select the odd one out.",
      stem: options,
      target: null,
      options,
      correctIndex,
      metadata: { rule },
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate oddOneOut puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const rule = puzzle.metadata?.rule || detectSharedRule(puzzle.options);
  if (!rule) {
    return -1;
  }

  const values = puzzle.options.map((tile) => readRuleValue(tile, rule));
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  const violatingValue = [...counts.entries()].find(([, count]) => count === 1)?.[0];

  return values.findIndex((value) => value === violatingValue);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle)) {
    return false;
  }

  const rule = detectSharedRule(puzzle.options);
  if (!rule || rule !== puzzle.metadata?.rule) {
    return false;
  }

  return solve(puzzle) === puzzle.correctIndex;
}

function buildOptions(optionCount, oddIndex, rule, difficulty, rng) {
  const sharedValue = createSharedValue(rule, rng);
  const violatingValue = createViolatingValue(rule, sharedValue);

  return Array.from({ length: optionCount }, (_, index) => {
    const tile = createBaseTile(rng, index, difficulty);
    const value = index === oddIndex ? violatingValue : sharedValue;
    applyRuleValue(tile, rule, value);
    return tile;
  });
}

function createBaseTile(rng, index, difficulty) {
  const count = rng.choice(COUNTS);
  const positions = count === 1
    ? ["c"]
    : [["w", "e"], ["n", "s"]][index % 2];

  return {
    shapeType: SHAPES[index % SHAPES.length],
    count,
    rotation: [0, 90, 180, 270, 0][index],
    fill: index % 2 === 0,
    size: 22,
    positions: [...positions],
    strokeWeight: 4,
    symmetry: null,
    // Only add mark noise at higher difficulty. At Foundation/Builder the mark
    // field should be silent so it doesn't accidentally compete with the rule.
    internalMark: difficulty >= 3 ? MARKS[(index + 1) % MARKS.length] : null,
  };
}

function createSharedValue(rule, rng) {
  if (rule === "sharedFill") return rng.choice([true, false]);
  if (rule === "sharedShape") return rng.choice(SHAPES);
  if (rule === "sharedCount") return rng.choice(COUNTS);
  if (rule === "sharedMark") return rng.choice(MARKS);
  return null;
}

function createViolatingValue(rule, sharedValue) {
  if (rule === "sharedFill") return !sharedValue;
  if (rule === "sharedShape") return SHAPES.find((shape) => shape !== sharedValue);
  if (rule === "sharedCount") return sharedValue === 1 ? 2 : 1;
  if (rule === "sharedMark") return MARKS.find((mark) => mark !== sharedValue);
  return null;
}

function applyRuleValue(tile, rule, value) {
  if (rule === "sharedFill") {
    tile.fill = value;
    return;
  }
  if (rule === "sharedShape") {
    tile.shapeType = value;
    return;
  }
  if (rule === "sharedCount") {
    tile.count = value;
    tile.positions = value === 1 ? ["c"] : [...tile.positions];
    if (value === 2 && tile.positions.length !== 2) {
      tile.positions = ["w", "e"];
    }
    return;
  }
  if (rule === "sharedMark") {
    tile.internalMark = value;
  }
}

function detectSharedRule(options) {
  const matches = ALL_RULES.filter((rule) => {
    const values = options.map((tile) => readRuleValue(tile, rule));
    const counts = new Map();
    values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
    const frequencies = [...counts.values()].sort((a, b) => b - a);
    return frequencies.length === 2 && frequencies[0] === options.length - 1 && frequencies[1] === 1;
  });

  return matches.length === 1 ? matches[0] : null;
}

function readRuleValue(tile, rule) {
  if (rule === "sharedFill") return String(Boolean(tile.fill));
  if (rule === "sharedShape") return tile.shapeType;
  if (rule === "sharedCount") return String(tile.count);
  if (rule === "sharedMark") return tile.internalMark ?? "none";
  return serializeTile(cloneTile(tile));
}
