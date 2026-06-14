const RULE_PHRASES = {
  rotate: "rotate 90° clockwise",
  rotate90: "rotate 90° clockwise",
  rotate180: "rotate 180°",
  rotate270: "rotate 270° (or 90° counter-clockwise)",
  incrementCount: "add one shape per step",
  alternateFill: "alternate between solid and outline",
  movePositionClockwise: "shift the shape's position clockwise",
  toggleFill: "toggle between solid and outline",
  shiftPositionClockwise: "shift position one step clockwise",
  mirrorX: "mirror left and right",
  mirrorY: "mirror top and bottom",
  scaleUp: "increase size",
  scaleDown: "decrease size",
  sharedFill: "fill style (solid or outline)",
  sharedShape: "shape type",
  sharedCount: "number of shapes",
  sharedMark: "internal mark",
};

const REASONING_MOVES = {
  analogy: "Find what changed from A to B. Apply exactly that change to C.",
  rotationMatch: "Strip out rotation. What shape and fill remain?",
  oddOneOut: "Find what the majority share. The exception breaks that rule.",
  sequence: "Track the change between each pair of frames. Then project it forward.",
  matrix2x2single: "Choose a row or column where you have all the data. Find the rule.",
  matrix2x2dual: "Row rule and column rule are independent. Satisfy both.",
};

export function getExplanation(puzzle) {
  switch (puzzle.family) {
    case "analogy": {
      const ruleDesc = {
        fillFlip: "The fill flips from solid to outline (or vice versa). The same fill-change applied to C gives you D.",
        rotate90: "The shape rotates 90° clockwise from A to B. Apply the same 90° turn to C to get D.",
        countUp: "The number of shapes changes from A to B. Apply that same count-change to C.",
        strokeChange: "The stroke thickness changes from A to B. Apply that same change to C to get D.",
      };
      const rule = puzzle.metadata?.rule;
      return ruleDesc[rule] || "One feature changes from A to B. Apply the same change to C to find D.";
    }

    case "rotationMatch": {
      const delta = puzzle.metadata?.rotationDelta;
      return `The tile was rotated ${delta}°. Shape, fill, count, and position are unchanged — only orientation differs. One option shows the same tile after that rotation.`;
    }

    case "oddOneOut": {
      const rule = puzzle.metadata?.rule;
      const property = RULE_PHRASES[rule] || "a shared property";
      return `All tiles but one share the same ${property}. The odd tile breaks that rule. The majority tells you what the rule is.`;
    }

    case "sequence": {
      const rule = puzzle.metadata?.rule;
      const descriptions = {
        rotate: "Each tile rotates 90° clockwise. The fifth tile continues that turn.",
        incrementCount: "Each tile adds one shape. Counting 1, 2, 3, 4 — five is next.",
        alternateFill: "Fill alternates: solid → outline → solid. Track the position to predict the next.",
        movePositionClockwise: "The shape steps one position clockwise each frame: N → E → S → W → N.",
      };
      return descriptions[rule] || "A single rule transforms each tile into the next. Track what changes between every consecutive pair.";
    }

    case "matrix2x2single": {
      const rule = puzzle.metadata?.rule;
      const orientation = puzzle.metadata?.orientation;
      const dir = orientation === "row" ? "across each row" : "down each column";
      return `The rule — ${RULE_PHRASES[rule] || rule} — applies ${dir}. The missing cell follows that same rule from its neighbour.`;
    }

    case "matrix2x2dual": {
      const rowRule = puzzle.metadata?.rowRule;
      const colRule = puzzle.metadata?.colRule;
      return `Two rules operate simultaneously: rows follow "${RULE_PHRASES[rowRule] || rowRule}" and columns follow "${RULE_PHRASES[colRule] || colRule}". The missing cell must satisfy both.`;
    }

    default:
      return "Track what changes between each item to identify the rule, then apply it to complete the set.";
  }
}

export function getHint(puzzle) {
  switch (puzzle.family) {
    case "analogy": {
      const hints = {
        fillFlip: "Compare A and B. Is the fill solid or outline? Which one changed? Now apply that same flip to C.",
        rotate90: "Which direction is A pointing? Which direction is B pointing? Apply the same turn to C.",
        countUp: "How many shapes are in A? How many in B? Apply that count change to C.",
        strokeChange: "Look at the line thickness. Did it get thicker or thinner from A to B? Apply the same change to C.",
      };
      const rule = puzzle.metadata?.rule;
      return hints[rule] || "Compare A and B carefully. Name the one thing that changed. Then look for the option that shows C with that same change.";
    }

    case "rotationMatch":
      return "Ignore orientation entirely. Which option shares the same shape type and fill as the target?";

    case "oddOneOut": {
      const rule = puzzle.metadata?.rule;
      const hints = {
        sharedFill: "Look at how each tile is filled — solid or outline. Most tiles agree.",
        sharedShape: "Focus on shape alone. What shape do most tiles use?",
        sharedCount: "Count the shapes in each tile. Most tiles have the same number.",
        sharedMark: "Look inside each tile for a small mark — dot, line, or cross.",
      };
      return hints[rule] || "Most tiles share one property. Find it, then find the one tile that doesn't have it.";
    }

    case "sequence":
      return "Compare only the first two frames. What changed? Confirm the same change between frames two and three, then predict frame five.";

    case "matrix2x2single":
      return "Find the one row or column where you can already see all three tiles. What rule links them?";

    case "matrix2x2dual":
      return "Start with the row rule — it's usually easier to spot. Then apply the column rule on top of it.";

    default:
      return "Start with what changes between the first two items. Then verify that the same rule applies to the next pair.";
  }
}

export function getReasoningMove(puzzle) {
  return REASONING_MOVES[puzzle.family] || "Track the rule. Apply it. Commit.";
}
