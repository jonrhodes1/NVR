import { RNG } from "../core/rng.js";
import { cloneTile, serializeTile } from "../core/tileBuilder.js";
import { validatePuzzleObject } from "../core/validator.js";

const SHAPES = ["arrow", "triangle", "chevron", "L-shape"];
const MARKS = [null, "dot", "bar"];
const ROTATIONS = [0, 90, 180, 270];
const ROTATION_DELTAS = [90, 180, 270];

// Rotation Match asks a narrower question than Exact Match:
// which option is the same tile after rotation only.
// Production safety here means two things:
// 1. the target must not be rotationally ambiguous for the chosen features
// 2. distractors must look plausible while failing the "rotation only" test
export function generate(seed, difficulty) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const rng = new RNG(seed + attempt);
    const target = createTarget(rng, difficulty);
    const delta = rng.choice(ROTATION_DELTAS);
    const correct = rotateOnly(target, delta);
    const distractors = buildDistractors(target, correct, delta, rng);

    if (distractors.length !== 3) {
      continue;
    }

    const options = rng.shuffle([correct, ...distractors]);
    const metadata = {
      rotationDelta: delta,
      targetSignature: rotationInvariantSignature(target),
    };

    const puzzle = {
      id: `rotation-${seed}`,
      family: "rotationMatch",
      difficulty,
      prompt: "Select the option that is the same tile viewed at a different rotation.",
      stem: null,
      target: cloneTile(target),
      options,
      correctIndex: solve({ target, options, metadata }),
      metadata,
    };

    if (validate(puzzle)) {
      return puzzle;
    }
  }

  throw new Error(`Unable to generate rotationMatch puzzle for seed ${seed}`);
}

export function validate(puzzle) {
  if (!validatePuzzleObject(puzzle) || !puzzle.target) {
    return false;
  }

  const solutionIndex = solve(puzzle);
  if (solutionIndex !== puzzle.correctIndex) {
    return false;
  }

  const matchingOptions = puzzle.options.filter((option) => isRotationEquivalent(puzzle.target, option));
  return matchingOptions.length === 1;
}

export function solve(puzzle) {
  return puzzle.options.findIndex((option) => isRotationEquivalent(puzzle.target, option));
}

function createTarget(rng, difficulty) {
  return {
    shapeType: rng.choice(SHAPES),
    count: 1,
    rotation: rng.choice(ROTATIONS),
    fill: difficulty >= 3 ? rng.choice([true, false]) : false,
    size: rng.choice(difficulty >= 2 ? [20, 22, 24] : [22, 24]),
    positions: ["c"],
    strokeWeight: rng.choice(difficulty >= 3 ? [4, 5, 6] : [5, 6]),
    symmetry: null,
    internalMark: rng.choice(MARKS),
  };
}

function buildDistractors(target, correct, delta, rng) {
  const seen = new Set([serializeTile(correct)]);
  const distractors = [];

  // Each distractor stays visually close to the correct answer but breaks the
  // family rule in exactly one way: wrong angle, mirror, or one altered feature.
  const candidates = [
    () => wrongRotation(target, delta),
    () => mirrored(correct),
    () => changedMark(correct),
    () => changedFill(correct),
    () => changedStroke(correct),
    () => changedShape(correct),
  ];

  for (const build of rng.shuffle(candidates)) {
    const candidate = build();
    if (!candidate || isRotationEquivalent(target, candidate)) {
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
  }

  return distractors;
}

function rotateOnly(tile, delta) {
  return {
    ...cloneTile(tile),
    rotation: (tile.rotation + delta) % 360,
    symmetry: null,
  };
}

function wrongRotation(target, correctDelta) {
  const alternative = ROTATION_DELTAS.find((delta) => delta !== correctDelta);
  return alternative === undefined ? null : rotateOnly(target, alternative);
}

function mirrored(tile) {
  return {
    ...cloneTile(tile),
    symmetry: "mirrorX",
  };
}

function changedMark(tile) {
  const alternatives = MARKS.filter((mark) => mark !== tile.internalMark);
  return alternatives.length ? { ...cloneTile(tile), internalMark: alternatives[0] } : null;
}

function changedFill(tile) {
  return { ...cloneTile(tile), fill: !tile.fill };
}

function changedStroke(tile) {
  const nextStroke = tile.strokeWeight >= 6 ? 4 : 6;
  return nextStroke === tile.strokeWeight ? null : { ...cloneTile(tile), strokeWeight: nextStroke };
}

function changedShape(tile) {
  const alternatives = SHAPES.filter((shapeType) => shapeType !== tile.shapeType);
  return alternatives.length ? { ...cloneTile(tile), shapeType: alternatives[0] } : null;
}

function isRotationEquivalent(target, option) {
  if (!target || !option) {
    return false;
  }

  if (target.symmetry || option.symmetry) {
    return false;
  }

  if (target.shapeType !== option.shapeType) {
    return false;
  }

  if ((target.count ?? 1) !== (option.count ?? 1)) {
    return false;
  }

  if (Boolean(target.fill) !== Boolean(option.fill)) {
    return false;
  }

  if ((target.size ?? 20) !== (option.size ?? 20)) {
    return false;
  }

  if ((target.strokeWeight ?? 4) !== (option.strokeWeight ?? 4)) {
    return false;
  }

  if ((target.internalMark ?? null) !== (option.internalMark ?? null)) {
    return false;
  }

  if (JSON.stringify(target.positions ?? []) !== JSON.stringify(option.positions ?? [])) {
    return false;
  }

  return normalizeRotation(target.rotation) !== normalizeRotation(option.rotation);
}

function rotationInvariantSignature(tile) {
  return JSON.stringify({
    shapeType: tile.shapeType,
    count: tile.count ?? 1,
    fill: Boolean(tile.fill),
    size: tile.size ?? 20,
    positions: tile.positions ?? ["c"],
    strokeWeight: tile.strokeWeight ?? 4,
    internalMark: tile.internalMark ?? null,
    symmetry: tile.symmetry ?? null,
  });
}

function normalizeRotation(value) {
  return ((value % 360) + 360) % 360;
}
