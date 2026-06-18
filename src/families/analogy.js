import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Only asymmetric shapes produce a visible change under rotation/reflection.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];

// General shape pool for non-rotation rules.
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron", "bar"];

// Rules for lower difficulties (no rotation needed).
const EASY_RULES = ["fillFlip", "countUp", "strokeChange"];
// Full rule set for difficulty 3.
const MID_RULES = ["fillFlip", "rotate90", "countUp", "strokeChange"];
// Harder rules including reflection (difficulty 4+).
const HARD_RULES = ["fillFlip", "rotate90", "mirrorX", "countUp", "strokeChange", "sizeChange"];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = new RNG(seed + attempt);
    const availableRules = difficulty >= 4 ? HARD_RULES : difficulty >= 3 ? MID_RULES : EASY_RULES;
    const rule = rng.choice(availableRules);

    const needsAsymShape = rule === "rotate90" || rule === "mirrorX";
    const shapePool = needsAsymShape ? ROTATION_SHAPES : SHAPES;
    const shapeA = rng.choice(shapePool);
    const shapeC = rng.choice(shapePool.filter((s) => s !== shapeA));

    const tileA = createBaseTile(rng, shapeA, difficulty, rule);
    const tileB = applyRule(tileA, rule);
    if (!tileB) continue;

    const tileC = { ...cloneTile(tileA), shapeType: shapeC };
    const correctD = applyRule(tileC, rule);
    if (!correctD) continue;

    const distractors = buildDistractors(tileC, correctD, rule, rng);
    if (distractors.length < 3) continue;

    const shuffled = rng.shuffle([cloneTile(correctD), ...distractors.slice(0, 3)]);
    const correctSig = serializeTile(correctD);
    const correctIndex = shuffled.findIndex((t) => serializeTile(t) === correctSig);

    const puzzle = {
      id: `analogy-${seed}`,
      family: "analogy",
      difficulty,
      prompt: "A is to B as C is to which option?",
      stem: [tileA, tileB, tileC],
      target: null,
      options: shuffled,
      correctIndex,
      metadata: { rule },
    };

    if (validate(puzzle)) return puzzle;
  }

  throw new Error(`Unable to generate analogy puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  const rule = puzzle.metadata?.rule;
  if (!rule || !puzzle.stem || puzzle.stem.length < 3) return -1;

  const tileC = puzzle.stem[2];
  const correctD = applyRule(tileC, rule);
  if (!correctD) return -1;

  const correctSig = serializeTile(correctD);
  return puzzle.options.findIndex((t) => serializeTile(t) === correctSig);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle)) return false;
  if (!puzzle.stem || puzzle.stem.length !== 3) return false;

  const computed = solve(puzzle);
  if (computed < 0 || computed !== puzzle.correctIndex) return false;

  const sigs = puzzle.options.map(serializeTile);
  return new Set(sigs).size === puzzle.options.length;
}

// ── Rule application ──────────────────────────────────────────────────────────

function applyRule(tile, rule) {
  if (rule === "fillFlip") {
    return { ...cloneTile(tile), fill: !tile.fill };
  }

  if (rule === "rotate90") {
    if (!ROTATION_SHAPES.includes(tile.shapeType)) return null;
    return { ...cloneTile(tile), rotation: ((tile.rotation ?? 0) + 90) % 360 };
  }

  // Horizontal reflection: toggle mirrorX symmetry.
  if (rule === "mirrorX") {
    if (!ROTATION_SHAPES.includes(tile.shapeType)) return null;
    const next = cloneTile(tile);
    next.symmetry = next.symmetry === "mirrorX" ? null : "mirrorX";
    return next;
  }

  if (rule === "countUp") {
    if (tile.count === 1) return { ...cloneTile(tile), count: 2, positions: ["w", "e"] };
    return { ...cloneTile(tile), count: 1, positions: ["c"] };
  }

  if (rule === "strokeChange") {
    return { ...cloneTile(tile), strokeWeight: tile.strokeWeight <= 3 ? 5 : 3 };
  }

  if (rule === "sizeChange") {
    // Toggle between two clearly different sizes so the change is obvious.
    return { ...cloneTile(tile), size: (tile.size ?? 20) <= 18 ? 26 : 16 };
  }

  return null;
}

// ── Distractor builder ────────────────────────────────────────────────────────

function buildDistractors(tileC, correctD, rule, rng) {
  const seen = new Set([serializeTile(correctD)]);
  const distractors = [];

  const candidates = [
    () => cloneTile(tileC),
    () => ({ ...cloneTile(correctD), fill: !correctD.fill }),
    () => {
      const r = (((correctD.rotation ?? 0) + 90) % 360);
      const t = { ...cloneTile(correctD), rotation: r };
      return serializeTile(t) !== serializeTile(correctD) ? t : null;
    },
    () => {
      if (correctD.count === 1) return { ...cloneTile(correctD), count: 2, positions: ["w", "e"] };
      if (correctD.count === 2) return { ...cloneTile(correctD), count: 1, positions: ["c"] };
      return null;
    },
    () => {
      const s = correctD.strokeWeight <= 3 ? 5 : 3;
      const t = { ...cloneTile(correctD), strokeWeight: s };
      return serializeTile(t) !== serializeTile(correctD) ? t : null;
    },
    () => {
      if (correctD.shapeType !== tileC.shapeType) {
        return { ...cloneTile(correctD), shapeType: tileC.shapeType };
      }
      return null;
    },
    // For mirror rule: distractor with wrong mirror direction
    () => {
      if (rule === "mirrorX") {
        const t = { ...cloneTile(correctD), symmetry: "mirrorY" };
        return serializeTile(t) !== serializeTile(correctD) ? t : null;
      }
      return null;
    },
    // Wrong size (use original C size instead of transformed size)
    () => {
      const orig = tile => tile.size;
      const mid = 20;
      const t = { ...cloneTile(correctD), size: mid };
      return serializeTile(t) !== serializeTile(correctD) ? t : null;
    },
  ];

  for (const build of rng.shuffle(candidates)) {
    const candidate = build();
    if (!candidate) continue;
    const sig = serializeTile(candidate);
    if (seen.has(sig)) continue;
    seen.add(sig);
    distractors.push(candidate);
    if (distractors.length === 3) break;
  }

  return distractors;
}

// ── Tile builder ──────────────────────────────────────────────────────────────

function createBaseTile(rng, shapeType, difficulty, rule) {
  const count = difficulty >= 2 ? rng.choice([1, 2]) : 1;
  const rotation = difficulty >= 3 ? rng.choice([0, 90, 180, 270]) : 0;
  const strokeWeight = difficulty >= 3 ? rng.choice([3, 4, 5]) : 4;
  // For sizeChange: start at 18 so the jump to 26 is clearly visible.
  const size = rule === "sizeChange" ? 18 : difficulty >= 4 ? rng.choice([18, 20, 22]) : 22;

  return {
    shapeType,
    count,
    rotation,
    fill: rng.choice([true, false]),
    size,
    positions: count === 1 ? ["c"] : ["w", "e"],
    strokeWeight,
    symmetry: null,
    internalMark: null,
  };
}
