// Rotation Match: shows a target shape and asks which option is the same
// shape rotated exactly 90° clockwise. Using a fixed 90° delta removes all
// ambiguity — there is only ever ONE correct answer.
//
// Only arrow and L-shape are used because they are visually asymmetric at
// every quarter-turn — no two rotations of these shapes look the same.

import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

// These two shapes are the most visually distinctive under 90° rotation.
// Triangle and chevron have ambiguous "near-symmetric" appearances at 180°.
const SHAPES = ["arrow", "L-shape"];
const STROKE_WEIGHTS = [4, 5, 6];

export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = new RNG(seed + attempt);
    const target = createTarget(rng, difficulty);

    // Always rotate exactly 90° clockwise — unambiguous single correct answer.
    const correct = rotateBy90(target);

    const distractors = buildDistractors(target, correct, rng);
    if (distractors.length < 3) continue;

    const options = rng.shuffle([correct, ...distractors.slice(0, 3)]);

    const puzzle = {
      id: `rotation-${seed}`,
      family: "rotationMatch",
      difficulty,
      prompt: "Which option shows this shape rotated 90° clockwise?",
      stem: null,
      target: cloneTile(target),
      options,
      correctIndex: solve({ target, options }),
      metadata: { rotationDelta: 90 },
    };

    if (validate(puzzle)) return puzzle;
  }

  throw new Error(`Unable to generate rotationMatch puzzle for seed ${seed}`);
}

export function solve(puzzle) {
  return puzzle.options.findIndex((opt) => isExact90CW(puzzle.target, opt));
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !puzzle.target) return false;

  const matches = puzzle.options.filter((opt) => isExact90CW(puzzle.target, opt));
  if (matches.length !== 1) return false;

  return solve(puzzle) === puzzle.correctIndex;
}

// ── Core check ────────────────────────────────────────────────────────────────

// Returns true iff `option` is exactly the target rotated 90° clockwise.
function isExact90CW(target, option) {
  if (!target || !option) return false;
  if (target.shapeType !== option.shapeType) return false;
  if (Boolean(target.fill) !== Boolean(option.fill)) return false;
  if ((target.size ?? 20) !== (option.size ?? 20)) return false;
  if ((target.strokeWeight ?? 4) !== (option.strokeWeight ?? 4)) return false;
  if ((target.internalMark ?? null) !== (option.internalMark ?? null)) return false;
  if ((target.symmetry ?? null) !== (option.symmetry ?? null)) return false;

  const targetRot = normalizeRotation(target.rotation ?? 0);
  const optRot = normalizeRotation(option.rotation ?? 0);
  return optRot === normalizeRotation(targetRot + 90);
}

// ── Builders ──────────────────────────────────────────────────────────────────

function createTarget(rng, difficulty) {
  return {
    shapeType: rng.choice(SHAPES),
    count: 1,
    rotation: rng.choice([0, 90, 180, 270]),
    fill: difficulty >= 3 ? rng.choice([true, false]) : false,
    size: rng.choice([20, 22, 24]),
    positions: ["c"],
    strokeWeight: rng.choice(STROKE_WEIGHTS),
    symmetry: null,
    internalMark: difficulty >= 4 ? rng.choice([null, "dot"]) : null,
  };
}

function rotateBy90(tile) {
  return { ...cloneTile(tile), rotation: normalizeRotation((tile.rotation ?? 0) + 90) };
}

function buildDistractors(target, correct, rng) {
  const seen = new Set([serializeTile(correct)]);
  const out = [];

  function tryAdd(tile) {
    if (!tile) return;
    // Reject if it accidentally satisfies the 90°-CW check.
    if (isExact90CW(target, tile)) return;
    const sig = serializeTile(tile);
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push(tile);
  }

  // 180° rotation of target (same shape, wrong angle — common mistake)
  tryAdd({ ...cloneTile(target), rotation: normalizeRotation((target.rotation ?? 0) + 180) });
  // 270° rotation
  tryAdd({ ...cloneTile(target), rotation: normalizeRotation((target.rotation ?? 0) + 270) });
  // Target itself (no rotation — "I forgot to rotate" trap)
  tryAdd(cloneTile(target));
  // Mirror of the correct answer (reflection vs rotation confusion)
  tryAdd({ ...cloneTile(correct), symmetry: "mirrorX" });
  // Wrong fill on the correct rotation
  tryAdd({ ...cloneTile(correct), fill: !correct.fill });
  // Wrong shape at correct rotation
  const altShape = SHAPES.find((s) => s !== target.shapeType);
  if (altShape) tryAdd({ ...cloneTile(correct), shapeType: altShape });

  return rng.shuffle(out).slice(0, 3);
}

function normalizeRotation(v) {
  return ((v % 360) + 360) % 360;
}
