// Deterministic daily generation works in two steps:
// 1. Convert a local calendar date string like "2026-04-04" into one stable
//    unsigned 32-bit integer seed.
// 2. Feed that seed into the RNG so every random choice for that date repeats.
//
// Because the input is only YYYY-MM-DD, puzzle generation changes only when the
// user's local day changes.
export function dateStringToSeed(dateString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new Error(`Invalid date seed "${dateString}". Expected YYYY-MM-DD.`);
  }

  // FNV-1a over the date string gives a compact, deterministic 32-bit seed
  // using only integer operations supported consistently by browsers.
  let hash = 2166136261;
  for (const char of dateString) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function localDateToDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
