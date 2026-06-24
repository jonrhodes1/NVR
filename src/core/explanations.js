const RULE_PHRASES = {
  rotate: "rotate 90 degrees clockwise",
  rotate90: "rotate 90 degrees clockwise",
  rotate180: "rotate 180 degrees",
  rotate270: "rotate 270 degrees (or 90 degrees counter-clockwise)",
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
  rotationMatch: "Picture the shape spinning 90 degrees clockwise in your head. One option matches exactly.",
  oddOneOut: "All tiles share one property. Identify what most tiles have in common, then find the exception.",
  sequence: "Track what changes between each consecutive pair. If two things change each step, both must be right in the answer.",
  matrix2x2single: "Pick the row or column where you already have all data. Find the rule.",
  matrix2x2dual: "Row rule and column rule are independent. Satisfy both at once.",
  matrix3x3: "Find the row rule first (compare columns in row 1). Then find the column rule (compare rows in column 1). Apply both to find the missing cell.",
};

export function getExplanation(puzzle) {
  switch (puzzle.family) {
    case "analogy": {
      const ruleDesc = {
        fillFlip: "The fill flips from solid to outline (or vice versa). The same change applied to C produces D. All other features stay identical.",
        rotate90: "The shape rotates 90 degrees clockwise from A to B. Applying the same turn to C produces D. Shape, fill, and count are unchanged.",
        mirrorX: "The shape is reflected horizontally (left becomes right) from A to B. Applying the same reflection to C produces D.",
        countUp: "The number of shapes increases (or decreases) from A to B. Applying that same count shift to C produces D.",
        strokeChange: "The stroke weight changes from A to B. Applying that same thickness change to C produces D. Shape and fill are unchanged.",
        sizeChange: "The shape changes size from A to B. Applying the same size shift to C produces D.",
      };
      const rule = puzzle.metadata?.rule;
      return ruleDesc[rule] || "One feature changes from A to B. Applying the same change to C produces D.";
    }

    case "rotationMatch": {
      const delta = puzzle.metadata?.rotationDelta;
      return `The tile was rotated ${delta} degrees. Shape, fill, count, and position are unchanged. Only orientation differs. One option shows the same tile at that rotation.`;
    }

    case "oddOneOut": {
      const rule = puzzle.metadata?.rule;
      const descriptions = {
        sharedFill: "All tiles but one share the same fill (solid or outline). The odd tile uses the opposite fill.",
        sharedCount: "All tiles but one contain the same number of shapes. The odd tile has a different count.",
        sharedMark: "All tiles but one carry the same internal mark. The odd tile has a different mark.",
        sharedRotation: "All tiles but one face the same direction. Every tile shows the same shape, but one is rotated to a different angle.",
      };
      return descriptions[rule] || `All tiles but one share the same ${RULE_PHRASES[rule] || "property"}. The odd tile breaks that rule.`;
    }

    case "sequence": {
      const rule = puzzle.metadata?.rule;
      const ruleB = puzzle.metadata?.ruleB;
      const mode = puzzle.metadata?.mode;

      if (mode === "dual" && ruleB) {
        const ruleNames = {
          rotate: "rotation 90 clockwise",
          alternateFill: "fill alternation",
          movePositionClockwise: "position shift clockwise",
          incrementCount: "count increase",
        };
        return `Two rules operate at once. Each step applies ${ruleNames[rule] || rule} AND ${ruleNames[ruleB] || ruleB} simultaneously. Both must be correct in the answer.`;
      }

      const descriptions = {
        rotate: "Each tile rotates 90 degrees clockwise. The sequence continues that turn.",
        incrementCount: "Each tile adds one shape to the count. The sequence continues adding.",
        alternateFill: "Fill alternates between solid and outline at each step. Track the current position in the alternation.",
        movePositionClockwise: "The shape steps one position clockwise each frame: N, E, S, W, N...",
      };
      return descriptions[rule] || "A single rule transforms each tile into the next. Track what changes between every consecutive pair.";
    }

    case "matrix2x2single": {
      const rule = puzzle.metadata?.rule;
      const orientation = puzzle.metadata?.orientation;
      const dir = orientation === "row" ? "across each row" : "down each column";
      return `The rule (${RULE_PHRASES[rule] || rule}) applies ${dir}. The missing cell follows that same rule applied to its neighbour.`;
    }

    case "matrix2x2dual": {
      const rowRule = puzzle.metadata?.rowRule;
      const colRule = puzzle.metadata?.colRule;
      return `Two rules operate at once. Rows follow: ${RULE_PHRASES[rowRule] || rowRule}. Columns follow: ${RULE_PHRASES[colRule] || colRule}. The missing cell must satisfy both.`;
    }

    case "matrix3x3": {
      const rowRule = puzzle.metadata?.rowRule;
      const colRule = puzzle.metadata?.colRule;
      const rowDesc = RULE_PHRASES[rowRule] || rowRule;
      const colDesc = RULE_PHRASES[colRule] || colRule;
      return `The matrix has two rules. Going left to right across each row: ${rowDesc}. Going top to bottom down each column: ${colDesc}. The missing cell (bottom right) must follow both rules simultaneously.`;
    }

    default:
      return "Track what changes between each item to identify the rule, then apply it to find the answer.";
  }
}

export function getHint(puzzle) {
  switch (puzzle.family) {
    case "analogy": {
      const hints = {
        fillFlip: "Compare A and B. One is solid, one is outline. Now apply that same fill change to C.",
        rotate90: "Which direction does A face? Which direction does B face? Apply the same turn to C.",
        mirrorX: "Does B look like a horizontal flip of A? Find the option that is a horizontal flip of C.",
        countUp: "How many shapes are in A? How many in B? Apply that count difference to C.",
        strokeChange: "Look at the line thickness in A versus B. Did it get heavier or lighter? Apply the same change to C.",
        sizeChange: "Is B bigger or smaller than A? Find the option where C has changed in the same way.",
      };
      const rule = puzzle.metadata?.rule;
      return hints[rule] || "Compare A and B. Name the single thing that changed. Then find the option where that same change has been applied to C.";
    }

    case "rotationMatch":
      return "Ignore which way the shape is pointing. Focus only on shape type and fill. Find the option that matches those two features.";

    case "oddOneOut": {
      const rule = puzzle.metadata?.rule;
      const hints = {
        sharedFill: "Look at how each tile is filled: solid or outline. Most tiles agree on one style.",
        sharedShape: "Focus on shape only. What shape do most tiles use?",
        sharedCount: "Count the shapes in each tile. Most tiles have the same number.",
        sharedMark: "Look inside each tile for a small mark: dot, line, or cross. Most tiles share the same one.",
        sharedRotation: "Every tile shows the same shape. Look at which direction each one is pointing. Most face the same way.",
      };
      return hints[rule] || "Most tiles share one property. Find it, then find the one tile that does not have it.";
    }

    case "sequence": {
      const mode = puzzle.metadata?.mode;
      if (mode === "dual") {
        return "Find what changed between frames one and two. There are two things. Confirm both changes hold for every consecutive pair. Both must appear in the next frame.";
      }
      return "Compare only the first two frames. Name what changed. Confirm the same change between frames two and three. Then predict the next frame.";
    }

    case "matrix2x2single":
      return "Find the row or column where you can already see all filled tiles. What rule links them?";

    case "matrix2x2dual":
      return "Start with the row rule. Once you have that, apply the column rule on top.";

    case "matrix3x3":
      return "Look at the top row only. What changes from cell 1 to cell 2? That is the row rule. Now look at the left column. What changes from cell 1 to cell 2? That is the column rule. Apply both to find the missing cell.";

    default:
      return "Start with the first two items. Name what changed. Verify it holds for the next pair.";
  }
}

export function getReasoningMove(puzzle) {
  return REASONING_MOVES[puzzle.family] || "Track the rule. Apply it. Commit.";
}
