export const DIFFICULTY_TIERS = {
  1: { optionCount: 4, gridCount: 4, allowedRules: 1 },
  2: { optionCount: 4, gridCount: 5, allowedRules: 1 },
  3: { optionCount: 4, gridCount: 5, allowedRules: 2 },
  4: { optionCount: 5, gridCount: 6, allowedRules: 2 },
  5: { optionCount: 6, gridCount: 6, allowedRules: 3 },
};

export const LEVEL_NAMES = {
  1: "Explorer",
  2: "Chaser",
  3: "Sharp",
  4: "Elite",
  5: "Legend",
};

export const LEVEL_DESCRIPTIONS = {
  1: "One rule. Warm up.",
  2: "Two rules. Getting interesting.",
  3: "Rules interact. Real thinking.",
  4: "Complex logic. No shortcuts.",
  5: "Layered, hidden, unfair. Good luck.",
};

// Map user-selected level (1–5) to puzzle difficulty (1–5).
// Level 1 always generates easy puzzles; Level 5 always generates hard ones.
export function getDifficultyForLevel(level) {
  return Math.max(1, Math.min(5, level));
}

export function getDailyDifficulty(rng) {
  const roll = rng.randomInt(1, 100);
  if (roll <= 40) {
    return 1;
  }
  if (roll <= 75) {
    return 2;
  }
  return 3;
}
