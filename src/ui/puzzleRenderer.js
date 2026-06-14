import { buildTileSVG } from "../core/tileBuilder.js";

const FAMILY_LABELS = {
  analogy: "Analogy",
  rotationMatch: "Rotation Match",
  oddOneOut: "Odd One Out",
  sequence: "Sequence",
  matrix2x2single: "2×2 Matrix Single Rule",
  matrix2x2dual: "2×2 Matrix Dual Rule",
};

export function createPuzzleRenderer(stage) {
  return {
    optionButtons: [],
    render(puzzle, onSelect) {
      // Prompt/meta are set by main.js; only populate stage here.
      stage.innerHTML = "";
      this.optionButtons = [];

      if (puzzle.family === "oddOneOut") {
        stage.appendChild(createOptions(puzzle.options, onSelect, this.optionButtons, "option-grid option-grid-odd", "Select the odd tile"));
        return;
      }

      renderStem(stage, puzzle);
      stage.appendChild(createOptions(puzzle.options, onSelect, this.optionButtons, getOptionGridClass(puzzle.family)));
    },
  };
}

function renderStem(stage, puzzle) {
  if (puzzle.family === "rotationMatch") {
    stage.appendChild(createSection("Target", (() => {
      const card = document.createElement("div");
      card.className = "tile-card hero-tile";
      card.innerHTML = buildTileSVG(puzzle.target);
      return card;
    })()));
    return;
  }

  if (puzzle.family === "analogy") {
    const grid = document.createElement("div");
    grid.className = "analogy-stem";

    const labels = ["A", "B", "C"];
    puzzle.stem.forEach((tile, i) => {
      if (i === 2) {
        const sep = document.createElement("span");
        sep.className = "analogy-sep";
        sep.textContent = "∷";
        grid.appendChild(sep);
      } else if (i === 1) {
        const sep = document.createElement("span");
        sep.className = "analogy-sep";
        sep.textContent = ":";
        grid.appendChild(sep);
      }
      const wrap = document.createElement("div");
      wrap.className = "analogy-tile-wrap";
      const card = document.createElement("div");
      card.className = "tile-card";
      card.innerHTML = buildTileSVG(tile);
      const lbl = document.createElement("span");
      lbl.className = "analogy-tile-label";
      lbl.textContent = labels[i];
      wrap.appendChild(card);
      wrap.appendChild(lbl);
      grid.appendChild(wrap);
    });

    // "?" placeholder
    const sep2 = document.createElement("span");
    sep2.className = "analogy-sep";
    sep2.textContent = ":";
    grid.appendChild(sep2);

    const qWrap = document.createElement("div");
    qWrap.className = "analogy-tile-wrap";
    const qCard = document.createElement("div");
    qCard.className = "tile-card analogy-question";
    qCard.textContent = "?";
    const qLbl = document.createElement("span");
    qLbl.className = "analogy-tile-label";
    qLbl.textContent = "D";
    qWrap.appendChild(qCard);
    qWrap.appendChild(qLbl);
    grid.appendChild(qWrap);

    stage.appendChild(createSection("Pattern", grid));
    return;
  }

  if (puzzle.family === "sequence") {
    const grid = document.createElement("div");
    grid.className = "frame-grid";
    puzzle.stem.forEach((tile) => {
      const card = document.createElement("div");
      card.className = "tile-card";
      card.innerHTML = buildTileSVG(tile);
      grid.appendChild(card);
    });
    stage.appendChild(createSection("Sequence", grid));
    return;
  }

  if (puzzle.family.startsWith("matrix2x2")) {
    const grid = document.createElement("div");
    grid.className = "matrix-grid";
    puzzle.stem.forEach((tile) => {
      const card = document.createElement("div");
      card.className = `tile-card${tile ? "" : " missing"}`;
      if (tile) {
        card.innerHTML = buildTileSVG(tile);
      }
      grid.appendChild(card);
    });
    stage.appendChild(createSection("Matrix", grid));
  }
}

function createOptions(options, onSelect, bucket, gridClass = "option-grid", labelText = "Options") {
  const grid = document.createElement("div");
  grid.className = gridClass;

  options.forEach((tile, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-button";
    button.setAttribute("aria-label", `Option ${index + 1}`);
    button.dataset.optionIndex = String(index + 1);
    button.innerHTML = buildTileSVG(tile);
    button.addEventListener("click", () => onSelect(index, button));
    grid.appendChild(button);
    bucket.push(button);
  });

  return createSection(labelText, grid);
}

function getOptionGridClass(family) {
  if (family === "sequence") {
    return "option-grid option-grid-wide";
  }
  if (family.startsWith("matrix2x2")) {
    return "option-grid option-grid-square";
  }
  return "option-grid option-grid-wide";
}

function createSection(labelText, content) {
  const wrapper = document.createElement("section");
  wrapper.className = "puzzle-section";

  const label = document.createElement("p");
  label.className = "section-label";
  label.textContent = labelText;

  wrapper.appendChild(label);
  wrapper.appendChild(content);
  return wrapper;
}
