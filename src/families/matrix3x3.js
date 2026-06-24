// 3×3 matrix completion: two independent rules, one applied left→right (rowRule)
// and one applied top→down (colRule). The bottom-right cell is always missing.
// Rules must commute (operate on independent tile dimensions) so that the grid
// is consistent regardless of which order you derive the missing cell.

import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const ROTATION_SHAPES = ["triangle", "arrow", "L-shape", "chevron"];
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron", "bar"];

// Valid pairs: [rowRule, colRule]. Rules must be distinct and commutative.
// Each pair tests a different combination of reasoning dimensions.
const RULE_PAIRS = [
  ["rotate90",   "toggleFill"],
  ["rotate90",   "incrementCount"],
  ["rotate90",   "shiftPosition"],
  ["toggleFill", "incrementCount"],
  ["toggleFill", "shiftPosition"],
  ["incrementCount", "shiftPosition"],
];

// Starting positions that allow exactly 2 clockwise steps to distinct locations.
const SHIFT_START_POSITIONS = [
  ["n"],   // n → e → s
  ["e"],   // e → s → w
  ["s"],   // s → w → n
  ["w"],   // w → n → e
];

const POSITION_STEP = {
  n: "e", e: "s", s: "w", w: "n",
  ne: "se", se: "sw", sw: "nw", nw: "ne", c: "c",
};

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const rng = new RNG(seed + attempt);
    const [rowRule, colRule] = rng.choice(RULE_PAIRS);

    const topLeft = createBaseTile(rng, rowRule, colRule);
    if (!topLeft) continue;

    // Build 3×3 grid: grid[row][col].
    // Each cell = colRule^row(rowRule^col(topLeft))
    const grid = buildGrid(topLeft, rowRule, colRule);
    if (!grid) continue;

    // Verify all 9 cells are valid tiles
    if (!allCellsValid(grid)) continue;

    const correct = grid[2][2];

    // Build distractors
    const distractors = buildDistractors(correct, rowRule, colRule, grid, rng);
    if (distractors.length < 4) continue;

    const allOptions = [correct, ...distractors.slice(0, 4)];
    const options = rng.shuffle(allOptions);
    const correctSig = serializeTile(correct);
    const correctIndex = options.findIndex((t) => serializeTile(t) === correctSig);

    const stem = [
      grid[0][0], grid[0][1], grid[0][2],
      grid[1][0], grid[1][1], grid[1][2],
      grid[2][0], grid[2][1], null,
    ];

    const puzzle = {
      id: `matrix3x3-${seed}`,
      family: "matrix3x3",
      difficulty,
      prompt: "Complete the 3×3 matrix. One rule applies across each row, another applies down each column.",
      stem,
      target: null,
      options,
      correctIndex,
      metadata: { rowRule, colRule },
    };

    if (validate(puzzle)) return puzzle;
  }

  throw new Error(`Unable to generate matrix3x3 for seed ${seed}`);
}

export function solve(puzzle) {
  const { rowRule, colRule } = puzzle.metadata || {};
  if (!rowRule || !colRule) return -1;
  if (!Array.isArray(puzzle.stem) || puzzle.stem.length !== 9) return -1;

  // Missing is at index 8 (row 2, col 2).
  // Derive from grid[2][1] via rowRule, OR from grid[1][2] via colRule.
  const cell_2_1 = puzzle.stem[7]; // grid[2][1]
  if (!cell_2_1) return -1;

  try {
    const expected = applyRule(cell_2_1, rowRule);
    const sig = serializeTile(expected);
    return puzzle.options.findIndex((t) => serializeTile(t) === sig);
  } catch {
    return -1;
  }
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle)) return false;
  if (!Array.isArray(puzzle.stem) || puzzle.stem.length !== 9) return false;

  const { rowRule, colRule } = puzzle.metadata || {};
  if (!rowRule || !colRule) return false;

  // Check that the 8 known cells are internally consistent with both rules.
  // Row consistency: grid[r][c+1] = rowRule(grid[r][c]) for c in {0,1}
  // Col consistency: grid[r+1][c] = colRule(grid[r][c]) for r in {0,1}
  try {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const cell = puzzle.stem[r * 3 + c];
        const next = puzzle.stem[r * 3 + c + 1];
        if (!cell || !next) continue; // null (missing) is always bottom-right
        const expected = applyRule(cell, rowRule);
        if (serializeTile(expected) !== serializeTile(next)) return false;
      }
    }

    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 2; r++) {
        const cell = puzzle.stem[r * 3 + c];
        const below = puzzle.stem[(r + 1) * 3 + c];
        if (!cell || !below) continue;
        const expected = applyRule(cell, colRule);
        if (serializeTile(expected) !== serializeTile(below)) return false;
      }
    }
  } catch {
    return false;
  }

  // Exactly one option matches the missing cell.
  const computed = solve(puzzle);
  if (computed < 0 || computed !== puzzle.correctIndex) return false;

  const sig = serializeTile(puzzle.stem[7] ? applyRule(puzzle.stem[7], rowRule) : null);
  const matches = puzzle.options.filter((t) => serializeTile(t) === sig).length;
  return matches === 1;
}

// ── Grid builder ──────────────────────────────────────────────────────────────

function buildGrid(topLeft, rowRule, colRule) {
  const grid = Array.from({ length: 3 }, () => Array(3).fill(null));
  try {
    // Build first row using rowRule
    grid[0][0] = cloneTile(topLeft);
    grid[0][1] = applyRule(grid[0][0], rowRule);
    grid[0][2] = applyRule(grid[0][1], rowRule);

    // Build remaining rows using colRule on the row above
    for (let r = 1; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        grid[r][c] = applyRule(grid[r - 1][c], colRule);
      }
    }
  } catch {
    return null;
  }

  // Verify row rule holds across all rows (required if rules don't commute perfectly)
  try {
    for (let r = 1; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        if (serializeTile(applyRule(grid[r][c], rowRule)) !== serializeTile(grid[r][c + 1])) {
          return null;
        }
      }
    }
  } catch {
    return null;
  }

  return grid;
}

function allCellsValid(grid) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cell = grid[r][c];
      if (!cell || !cell.shapeType) return false;
      if ((cell.size ?? 0) < 10 || (cell.size ?? 0) > 30) return false;
      if ((cell.count ?? 0) < 1 || (cell.count ?? 0) > 4) return false;
      if (!Array.isArray(cell.positions) || cell.positions.length < 1) return false;
    }
  }
  return true;
}

// ── Rule application ──────────────────────────────────────────────────────────

function applyRule(tile, rule) {
  const next = cloneTile(tile);

  if (rule === "rotate90") {
    next.rotation = normalizeRotation((next.rotation ?? 0) + 90);
    return next;
  }

  if (rule === "toggleFill") {
    next.fill = !next.fill;
    return next;
  }

  if (rule === "incrementCount") {
    const c = Math.min(3, (next.count ?? 1) + 1);
    next.count = c;
    next.positions = positionsForCount(c);
    return next;
  }

  if (rule === "shiftPosition") {
    next.positions = next.positions.map((p) => POSITION_STEP[p] ?? p);
    return next;
  }

  throw new Error(`Unknown rule: ${rule}`);
}

function positionsForCount(count) {
  if (count === 1) return ["c"];
  if (count === 2) return ["w", "e"];
  if (count === 3) return ["n", "e", "s"];
  return ["n", "e", "s", "w"]; // count 4
}

function normalizeRotation(v) {
  return ((v % 360) + 360) % 360;
}

// ── Base tile builder ─────────────────────────────────────────────────────────

function createBaseTile(rng, rowRule, colRule) {
  const needsRotShape = rowRule === "rotate90" || colRule === "rotate90";
  const needsMobilePos = rowRule === "shiftPosition" || colRule === "shiftPosition";
  const needsStartCount1 = rowRule === "incrementCount" || colRule === "incrementCount";

  const shapePool = needsRotShape ? ROTATION_SHAPES : SHAPES;

  // For incrementCount: must start at 1 so we can reach 3 in 2 steps.
  const count = needsStartCount1 ? 1 : rng.choice([1, 2]);

  // For shiftPosition: must start at a mobile position that has 2 distinct steps.
  let positions;
  if (needsMobilePos) {
    positions = [...rng.choice(SHIFT_START_POSITIONS)];
  } else {
    positions = count === 1 ? [rng.choice(["c", "n", "e", "s", "w"])] : ["w", "e"];
  }

  return {
    shapeType: rng.choice(shapePool),
    count,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: rng.choice([true, false]),
    size: 20,
    positions,
    strokeWeight: 4,
    symmetry: null,
    internalMark: null,
  };
}

// ── Distractor builder ────────────────────────────────────────────────────────

function buildDistractors(correct, rowRule, colRule, grid, rng) {
  const seen = new Set([serializeTile(correct)]);
  const candidates = [];

  function tryAdd(tile) {
    if (!tile || !tile.shapeType) return;
    try {
      const sig = serializeTile(tile);
      if (!seen.has(sig)) { seen.add(sig); candidates.push(cloneTile(tile)); }
    } catch { /* skip */ }
  }

  // Each distractor represents a plausible mistake:
  // "apply one rule but not the other", "apply wrong rule", "stop one step early"
  try { tryAdd(applyRule(correct, rowRule)); }     catch {} // extra rowRule step
  try { tryAdd(applyRule(correct, colRule)); }     catch {} // extra colRule step
  tryAdd(grid[2][1]);                                      // stopped before final rowRule
  tryAdd(grid[1][2]);                                      // stopped before final colRule
  tryAdd(grid[1][1]);                                      // diagonal shortcut
  tryAdd(grid[0][2]);                                      // only applied rowRule, no colRule
  tryAdd(grid[2][0]);                                      // only applied colRule, no rowRule
  // Feature flip
  tryAdd({ ...cloneTile(correct), fill: !correct.fill });
  // Wrong rotation
  if (correct.shapeType !== "circle") {
    try { tryAdd({ ...cloneTile(correct), rotation: normalizeRotation((correct.rotation ?? 0) + 90) }); } catch {}
    try { tryAdd({ ...cloneTile(correct), rotation: normalizeRotation((correct.rotation ?? 0) + 180) }); } catch {}
  }
  // Wrong count
  if ((correct.count ?? 1) > 1) {
    tryAdd({ ...cloneTile(correct), count: correct.count - 1, positions: positionsForCount(correct.count - 1) });
  }
  if ((correct.count ?? 1) < 3) {
    tryAdd({ ...cloneTile(correct), count: correct.count + 1, positions: positionsForCount(correct.count + 1) });
  }
  // Wrong position step (back one step)
  const STEP_BACK = { n: "w", e: "n", s: "e", w: "s", c: "c" };
  tryAdd({ ...cloneTile(correct), positions: correct.positions.map((p) => STEP_BACK[p] ?? p) });

  return rng.shuffle(candidates).slice(0, 4);
}
