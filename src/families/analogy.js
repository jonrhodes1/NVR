import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// Only asymmetric shapes produce a visible change under 90° rotation.
const ROTATION_SHAPES = ["triangle", "chevron", "arrow", "L-shape"];

// General shape pool for non-rotation rules.
const SHAPES = ["circle", "square", "triangle", "diamond", "chevron", "bar"];

// Rules that can run at Foundation/Builder (no rotation needed).
const EASY_RULES = ["fillFlip", "countUp", "strokeChange"];
// All rules including rotation (Skilled and above).
const ALL_RULES = ["fillFlip", "rotate90", "countUp", "strokeChange"];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = new RNG(seed + attempt);
    const availableRules = difficulty >= 3 ? ALL_RULES : EASY_RULES;
    const rule = rng.choice(availableRules);

    const shapePool = rule === "rotate90" ? ROTATION_SHAPES : SHAPES;
    const shapeA = rng.choice(shapePool);
    // Shape C must differ from A so the analogy isn't trivially obvious.
    const shapeC = rng.choice(shapePool.filter((s) => s !== shapeA));

    const tileA = createBaseTile(rng, shapeA, difficulty);
    const tileB = applyRule(tileA, rule);
    if (!tileB) continue;

    // C uses a different shape but same structural features as A.
    const tileC = { ...cloneTile(tileA), shapeType: shapeC };
    const correctD = applyRule(tileC, rule);
    if (!correctD) continue;

    // Build exactly 3 distractors for D.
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

  // All options must be distinct.
  const sigs = puzzle.options.map(serializeTile);
  return new Set(sigs).size === puzzle.options.length;
}

// ─── Rule application ─────────────────────────────────────────────────────────

function applyRule(tile, rule) {
  if (rule === "fillFlip") {
    return { ...cloneTile(tile), fill: !tile.fill };
  }

  if (rule === "rotate90") {
    if (!ROTATION_SHAPES.includes(tile.shapeType)) return null;
    const nextRotation = (((tile.rotation ?? 0) + 90) % 360);
    return { ...cloneTile(tile), rotation: nextRotation };
  }

  if (rule === "countUp") {
    if (tile.count === 1) {
      return { ...cloneTile(tile), count: 2, positions: ["w", "e"] };
    }
    // If already 2, rule goes down to 1 for variety.
    return { ...cloneTile(tile), count: 1, positions: ["c"] };
  }

  if (rule === "strokeChange") {
    const nextStroke = tile.strokeWeight <= 3 ? 5 : 3;
    return { ...cloneTile(tile), strokeWeight: nextStroke };
  }

  return null;
}

// ─── Distractor builder ───────────────────────────────────────────────────────

function buildDistractors(tileC, correctD, rule, rng) {
  const seen = new Set([serializeTile(correctD)]);
  const distractors = [];

  const candidates = [
    // Wrong transformation: apply no change (just return C)
    () => cloneTile(tileC),
    // Wrong fill
    () => ({ ...cloneTile(correctD), fill: !correctD.fill }),
    // Wrong rotation
    () => {
      const r = (((correctD.rotation ?? 0) + 90) % 360);
      const t = { ...cloneTile(correctD), rotation: r };
      return serializeTile(t) !== serializeTile(correctD) ? t : null;
    },
    // Wrong count/layout
    () => {
      if (correctD.count === 1) return { ...cloneTile(correctD), count: 2, positions: ["w", "e"] };
      if (correctD.count === 2) return { ...cloneTile(correctD), count: 1, positions: ["c"] };
      return null;
    },
    // Wrong stroke
    () => {
      const s = correctD.strokeWeight <= 3 ? 5 : 3;
      const t = { ...cloneTile(correctD), strokeWeight: s };
      return serializeTile(t) !== serializeTile(correctD) ? t : null;
    },
    // Wrong shape (use C's shape — "copy C without transformation")
    () => {
      if (correctD.shapeType !== tileC.shapeType) {
        return { ...cloneTile(correctD), shapeType: tileC.shapeType };
      }
      return null;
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

// ─── Tile builder ─────────────────────────────────────────────────────────────

function createBaseTile(rng, shapeType, difficulty) {
  const count = difficulty >= 2 ? rng.choice([1, 2]) : 1;
  const rotation = difficulty >= 3 ? rng.choice([0, 90, 180, 270]) : 0;
  const strokeWeight = difficulty >= 3 ? rng.choice([3, 4, 5]) : 4;

  return {
    shapeType,
    count,
    rotation,
    fill: rng.choice([true, false]),
    size: 22,
    positions: count === 1 ? ["c"] : ["w", "e"],
    strokeWeight,
    symmetry: null,
    internalMark: null,
  };
}
