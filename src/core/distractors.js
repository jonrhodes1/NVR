import { cloneTile, serializeTile } from "./tileBuilder.js";

// Good distractors should be close enough to feel plausible, but each should
// miss the rule for a concrete reason. This helper accepts named mutations so
// families can keep only meaningful feature changes and avoid random noise.

export function createSingleFeatureDistractors(baseTile, candidates, count, options = {}) {
  const prepared = candidates.map(normalizeCandidate);
  return createMeaningfulDistractors(baseTile, prepared, count, options);
}

export function createMeaningfulDistractors(baseTile, candidates, count, options = {}) {
  const {
    isValid = () => true,
    isCorrect = () => false,
    requiredDistinctChanges = 1,
  } = options;

  const seenTiles = new Set([serializeTile(baseTile)]);
  const seenReasons = new Set();
  const distractors = [];

  for (const candidate of candidates) {
    const workingTile = cloneTile(baseTile);
    const nextTile = candidate.mutate(workingTile);
    if (!nextTile) {
      continue;
    }

    const signature = serializeTile(nextTile);
    if (seenTiles.has(signature) || isCorrect(nextTile) || !isValid(nextTile)) {
      continue;
    }

    const reasons = normalizeReasons(candidate.reason);
    const distinctReasonCount = reasons.filter((reason) => !seenReasons.has(reason)).length;
    if (reasons.length > 0 && distinctReasonCount < requiredDistinctChanges) {
      continue;
    }

    seenTiles.add(signature);
    reasons.forEach((reason) => seenReasons.add(reason));
    distractors.push(nextTile);

    if (distractors.length === count) {
      break;
    }
  }

  return distractors;
}

function normalizeCandidate(candidate) {
  if (typeof candidate === "function") {
    return { mutate: candidate, reason: [] };
  }

  return {
    mutate: candidate.mutate,
    reason: candidate.reason ?? candidate.reasons ?? [],
  };
}

function normalizeReasons(reason) {
  if (!reason) {
    return [];
  }

  return Array.isArray(reason) ? reason : [reason];
}
