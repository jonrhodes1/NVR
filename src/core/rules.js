import {
  incrementCount,
  mirrorX,
  mirrorY,
  rotate,
  scaleDown,
  scaleUp,
  shiftPositionClockwise,
  toggleFill,
} from "./transforms.js";

// Rules are registered once here so every family uses the same deterministic
// transformations and can inspect rule metadata during generation/validation.
const RULES = {
  rotate90: {
    family: "rotation",
    apply: (tile) => rotate(tile, 90),
  },
  rotate180: {
    family: "rotation",
    apply: (tile) => rotate(tile, 180),
  },
  rotate270: {
    family: "rotation",
    apply: (tile) => rotate(tile, 270),
  },
  mirrorX: {
    family: "symmetry",
    apply: mirrorX,
  },
  mirrorY: {
    family: "symmetry",
    apply: mirrorY,
  },
  toggleFill: {
    family: "fill",
    apply: toggleFill,
  },
  incrementCount: {
    family: "count",
    apply: incrementCount,
  },
  shiftPositionClockwise: {
    family: "position",
    apply: shiftPositionClockwise,
  },
  scaleUp: {
    family: "size",
    apply: scaleUp,
  },
  scaleDown: {
    family: "size",
    apply: scaleDown,
  },
};

export function getRule(ruleName) {
  const rule = RULES[ruleName];
  if (!rule) {
    throw new Error(`Unknown rule: ${ruleName}`);
  }
  return rule;
}

export function applyRule(tile, ruleName) {
  return getRule(ruleName).apply(tile);
}

export function applyRulePair(tile, ruleNames) {
  return applyRules(tile, ruleNames);
}

export function applyRules(tile, ruleNames) {
  return ruleNames.reduce((current, ruleName) => applyRule(current, ruleName), tile);
}

export function getRuleNames() {
  return Object.keys(RULES);
}

export function getRuleNamesByFamily(family) {
  return Object.entries(RULES)
    .filter(([, rule]) => rule.family === family)
    .map(([name]) => name);
}
