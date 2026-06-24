import { buildTileSVG } from "../core/tileBuilder.js";

export function createPuzzleRenderer(stage) {
  return {
    optionButtons: [],
    render(puzzle, onSelect) {
      stage.innerHTML = "";
      this.optionButtons = [];

      if (puzzle.family === "oddOneOut") {
        stage.appendChild(createOptions(puzzle.options, onSelect, this.optionButtons, "option-grid option-grid-odd"));
        return;
      }

      renderStem(stage, puzzle);
      stage.appendChild(createOptions(puzzle.options, onSelect, this.optionButtons, getOptionGridClass(puzzle)));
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
    const row = document.createElement("div");
    row.className = "analogy-stem";
    const labels = ["A", "B", "C"];
    puzzle.stem.forEach((tile, i) => {
      if (i === 1 || i === 2) {
        const sep = document.createElement("span");
        sep.className = "analogy-sep";
        sep.textContent = i === 2 ? "∷" : ":";
        row.appendChild(sep);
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
      row.appendChild(wrap);
    });
    // "?" placeholder for D
    const sep2 = document.createElement("span");
    sep2.className = "analogy-sep";
    sep2.textContent = ":";
    row.appendChild(sep2);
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
    row.appendChild(qWrap);
    stage.appendChild(createSection("Pattern", row));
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

  if (puzzle.family === "matrix2x2single" || puzzle.family === "matrix2x2dual") {
    const grid = document.createElement("div");
    grid.className = "matrix-grid";
    puzzle.stem.forEach((tile) => {
      const card = document.createElement("div");
      card.className = `tile-card${tile ? "" : " missing"}`;
      if (tile) card.innerHTML = buildTileSVG(tile);
      grid.appendChild(card);
    });
    stage.appendChild(createSection("Matrix", grid));
    return;
  }

  if (puzzle.family === "matrix3x3") {
    const grid = document.createElement("div");
    grid.className = "matrix-3x3-grid";
    puzzle.stem.forEach((tile) => {
      const card = document.createElement("div");
      card.className = `tile-card${tile ? "" : " missing"}`;
      if (tile) card.innerHTML = buildTileSVG(tile);
      grid.appendChild(card);
    });
    stage.appendChild(createSection("Matrix", grid));
  }
}

function createOptions(options, onSelect, bucket, gridClass = "option-grid option-grid-wide") {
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
  return createSection("Options", grid);
}

function getOptionGridClass(puzzle) {
  if (puzzle.family === "matrix2x2single" || puzzle.family === "matrix2x2dual") {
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
