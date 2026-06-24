import { buildTileSVG } from "../core/tileBuilder.js";
import { LEVEL_NAMES } from "../core/difficulty.js";

// ─── Screen: Landing ──────────────────────────────────────────────────────────

export function renderLanding(root, { streak, totalSolved, todayResult, puzzleNumber, dateString, onStart, onStats }) {
  const solvedToday = Boolean(todayResult?.solved);
  const isNewUser = streak.current === 0 && streak.best === 0 && totalSolved === 0;
  const heading = solvedToday ? "Nice work today!" : isNewUser ? "Welcome to NVR Daily" : getTimeGreeting();
  const formattedDate = formatDateLong(dateString);

  root.innerHTML = `
    <div class="screen screen-landing">
      <div class="landing-wordmark">
        <span class="wordmark-nvr">NVR</span><span class="wordmark-daily">Daily</span>
      </div>

      <div class="morph-wrap">
        <svg class="morph-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <filter id="mglow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.8" result="blur"/>
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <polygon class="morph-halo" points="50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50"/>
          <polygon class="morph-main" points="50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50 50,50" filter="url(#mglow)"/>
        </svg>
      </div>

      <div class="welcome-block">
        <h1 class="welcome-heading">${heading}</h1>
        <p class="puzzle-dateline">${formattedDate} &middot; Puzzle&nbsp;#${puzzleNumber}</p>
      </div>

      ${solvedToday ? `
        <div class="today-solved-card">
          <span class="today-solved-pip"></span>
          <span class="today-summary">
            Solved in ${todayResult.errors + 1}&nbsp;attempt${todayResult.errors === 0 ? "" : "s"}
            &middot; ${formatElapsed(todayResult.elapsedMs)}
          </span>
        </div>
      ` : ""}

      <div class="stats-trio">
        <div class="stats-trio-item">
          <span class="stats-trio-value">${streak.current}</span>
          <span class="stats-trio-label">Streak</span>
        </div>
        <div class="stats-trio-divider"></div>
        <div class="stats-trio-item">
          <span class="stats-trio-value">${streak.best}</span>
          <span class="stats-trio-label">Best</span>
        </div>
        <div class="stats-trio-divider"></div>
        <div class="stats-trio-item">
          <span class="stats-trio-value">${totalSolved}</span>
          <span class="stats-trio-label">Solved</span>
        </div>
      </div>

      <div class="landing-actions">
        <button class="btn btn-primary" id="btn-start" type="button">
          ${solvedToday ? "See Today's Result" : "Play Today's Pattern"}
        </button>
        <button class="btn btn-ghost" id="btn-stats" type="button">Stats &amp; History</button>
      </div>

      ${solvedToday ? `
        <div class="next-puzzle-box">
          <span class="next-puzzle-label">Next puzzle in</span>
          <span class="next-puzzle-countdown" id="countdown"></span>
        </div>
      ` : `<p class="landing-footnote">New pattern every midnight</p>`}

      <button class="btn-dev-reset" id="btn-dev-reset" type="button">↺ Reset today</button>
    </div>
  `;

  root.querySelector("#btn-start").addEventListener("click", onStart);
  root.querySelector("#btn-stats").addEventListener("click", onStats);
  startMorphAnimation(root.querySelector(".morph-svg"));
  root.querySelector("#btn-dev-reset").addEventListener("click", () => {
    localStorage.removeItem("nvr-daily-result");
    location.reload();
  });

  if (solvedToday) {
    startCountdown(root.querySelector("#countdown"));
  }
}

// ─── Screen: Puzzle ───────────────────────────────────────────────────────────

export function renderPuzzleShell(root, { dateString, streak }) {
  root.innerHTML = `
    <div class="screen screen-puzzle" data-shell>
      <header class="puzzle-header">
        <button class="btn-icon back-btn" id="btn-back" aria-label="Back to home" type="button">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M12.5 15L7.5 10L12.5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <span class="wordmark-sm"><span class="wordmark-nvr">NVR</span><span class="wordmark-daily">Daily</span></span>
        <div class="header-stats">
          <span class="header-streak" title="Current streak">${streak.current > 0 ? `${streak.current}` : ""}</span>
          <span class="header-timer" data-timer>0:00</span>
        </div>
      </header>

      <main class="puzzle-main" role="main">
        <div class="puzzle-meta-row">
          <span class="meta-pill" data-family></span>
        </div>
        <h2 class="puzzle-prompt" data-prompt></h2>

        <div class="puzzle-stage-wrap">
          <div class="puzzle-stage" data-stage></div>
        </div>

        <div class="hint-row" id="hint-row" hidden>
          <div class="hint-box" id="hint-box" hidden>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/>
              <path d="M8 7V11M8 5V5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span id="hint-text"></span>
          </div>
          <button class="btn btn-hint" id="btn-hint" type="button">Show hint</button>
        </div>

        <div class="feedback-row" data-feedback-row>
          <div class="feedback" data-feedback>Study the pattern, then choose below.</div>
        </div>

        <div class="actions-row" data-actions></div>
      </main>
    </div>
  `;
}

// ─── Screen: Completion ───────────────────────────────────────────────────────

export function renderCompletion(root, { puzzle, correct, explanation, reasoningMove, elapsedMs, attempts, errors, streak, hintUsed, level, dateString, onShare, onHome }) {
  const timeStr = formatElapsed(elapsedMs);
  const resultClass = correct ? "result-correct" : "result-incorrect";
  const resultIcon = correct ? "✓" : "✗";
  const resultLabel = correct ? "Correct" : "Incorrect";
  const streakMsg = streak.current > 0
    ? `${streak.current}-day streak`
    : "Start your streak tomorrow";
  const levelLabel = getLevelName(level);

  root.innerHTML = `
    <div class="screen screen-completion">
      <header class="completion-header">
        <div class="wordmark-sm"><span class="wordmark-nvr">NVR</span><span class="wordmark-daily">Daily</span></div>
        <span class="completion-level-badge">${levelLabel}</span>
      </header>

      <div class="completion-result ${resultClass}">
        <div class="result-badge">
          <span class="result-icon">${resultIcon}</span>
        </div>
        <h2 class="result-label">${resultLabel}</h2>
        <p class="result-sub">${correct ? getCorrectPhrase(errors, elapsedMs) : "Study the answer below."}</p>
      </div>

      <div class="completion-stats-row">
        <div class="c-stat">
          <span class="c-stat-value">${timeStr}</span>
          <span class="c-stat-label">time</span>
        </div>
        <div class="c-stat">
          <span class="c-stat-value">${attempts}</span>
          <span class="c-stat-label">${attempts === 1 ? "attempt" : "attempts"}</span>
        </div>
        <div class="c-stat">
          <span class="c-stat-value">${streak.current}</span>
          <span class="c-stat-label">day streak</span>
        </div>
      </div>

      <div class="explanation-card">
        <p class="explanation-heading">The rule</p>
        <p class="explanation-body">${explanation}</p>
        <div class="reasoning-move">
          <span class="reasoning-arrow">&#8594;</span>
          <span>${reasoningMove}</span>
        </div>
      </div>

      <div class="replay-section" id="replay-section">
        <p class="replay-label">THE ANSWER</p>
      </div>

      ${hintUsed ? '<p class="hint-used-note">Hint used on this puzzle.</p>' : ""}

      <div class="completion-actions">
        <button class="btn btn-primary" id="btn-share" type="button">Share Result</button>
        <button class="btn btn-ghost" id="btn-home" type="button">Back to Home</button>
      </div>

      <div class="next-puzzle-box">
        <span class="next-puzzle-label">Next puzzle in</span>
        <span class="next-puzzle-countdown" id="countdown"></span>
      </div>

      <p class="completion-streak-msg">${streakMsg}</p>
    </div>
  `;

  // Render puzzle visual replay
  if (puzzle) {
    const replayEl = root.querySelector("#replay-section");
    renderPuzzleReplay(replayEl, puzzle);
  }

  root.querySelector("#btn-share").addEventListener("click", async (e) => {
    e.currentTarget.textContent = "Copied!";
    e.currentTarget.disabled = true;
    await onShare();
    setTimeout(() => {
      const btn = root.querySelector("#btn-share");
      if (btn) { btn.textContent = "Share Result"; btn.disabled = false; }
    }, 2000);
  });

  root.querySelector("#btn-home").addEventListener("click", onHome);

  startCountdown(root.querySelector("#countdown"));
}

// ─── Screen: Stats ────────────────────────────────────────────────────────────

export function renderStats(root, { streak, completedDates, onHome }) {
  const days = buildCalendarDays(completedDates, 30);
  const total = Object.keys(completedDates).length;

  root.innerHTML = `
    <div class="screen screen-stats">
      <header class="puzzle-header">
        <button class="btn-icon back-btn" id="btn-back" aria-label="Back to home" type="button">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M12.5 15L7.5 10L12.5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <div class="header-meta">
          <span class="wordmark-sm"><span class="wordmark-nvr">NVR</span><span class="wordmark-daily">Daily</span></span>
          <span class="header-level">Stats</span>
        </div>
        <div></div>
      </header>

      <main class="stats-main">
        <div class="stats-hero-row">
          <div class="stats-hero-card">
            <span class="stats-hero-value">${streak.current}</span>
            <span class="stats-hero-label">Current Streak</span>
            ${streak.current > 0 ? '<span class="stats-flame-dot"></span>' : ""}
          </div>
          <div class="stats-hero-card">
            <span class="stats-hero-value">${streak.best}</span>
            <span class="stats-hero-label">Best Streak</span>
          </div>
          <div class="stats-hero-card">
            <span class="stats-hero-value">${total}</span>
            <span class="stats-hero-label">Total Solved</span>
          </div>
        </div>

        <section class="calendar-section">
          <h3 class="section-heading">Last 30 Days</h3>
          <div class="calendar-grid" aria-label="Completion calendar">
            ${days.map((d) => `
              <div
                class="cal-day ${d.completed ? "cal-day--done" : ""} ${d.isToday ? "cal-day--today" : ""}"
                title="${d.label}"
                aria-label="${d.label}${d.completed ? " - completed" : ""}"
              ></div>
            `).join("")}
          </div>
          <div class="cal-legend">
            <span class="cal-swatch cal-swatch--done"></span><span>Completed</span>
            <span class="cal-swatch"></span><span>Missed</span>
          </div>
        </section>

        <div class="stats-footer">
          <button class="btn btn-ghost" id="btn-back-stats" type="button">Back to Home</button>
          <button class="btn btn-danger-ghost" id="btn-reset" type="button">Reset Data</button>
        </div>
      </main>
    </div>
  `;

  root.querySelector("#btn-back").addEventListener("click", onHome);
  root.querySelector("#btn-back-stats").addEventListener("click", onHome);
  root.querySelector("#btn-reset").addEventListener("click", () => {
    if (confirm("Reset all NVR Daily data? This cannot be undone.")) {
      localStorage.removeItem("nvr-streak-data");
      localStorage.removeItem("nvr-daily-result");
      localStorage.removeItem("patteriq-level");
      onHome();
    }
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  if (h >= 17 && h < 22) return "Good evening";
  return "Welcome back";
}

function formatDateLong(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function buildCalendarDays(completedDates, count) {
  const days = [];
  const today = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({
      key,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      completed: Boolean(completedDates[key]),
      isToday: i === 0,
    });
  }
  return days;
}

function startCountdown(el) {
  if (!el) return;
  function tick() {
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const diff = midnight - now;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  tick();
  const id = setInterval(tick, 1000);
  // Clean up when element leaves DOM
  const observer = new MutationObserver(() => {
    if (!document.contains(el)) { clearInterval(id); observer.disconnect(); }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function getCorrectPhrase(errors, elapsedMs) {
  const secs = Math.floor(elapsedMs / 1000);
  if (errors === 0 && secs < 30) return "Sharp and fast. You spotted it immediately.";
  if (errors === 0) return "Clean solve. You found the structure.";
  if (errors === 1) return "Strong recovery. One miss, then clarity.";
  return "You stayed with it and found the answer.";
}

function getLevelName(level) {
  return LEVEL_NAMES[level] || `Level ${level}`;
}

function renderPuzzleReplay(container, puzzle) {
  if (!puzzle) return;

  // Render the stem (sequence of tiles or matrix or analogy)
  const stemWrap = document.createElement("div");
  stemWrap.className = "replay-stem";

  if (puzzle.family === "oddOneOut") {
    // No separate stem for oddOneOut — options ARE the tiles
    stemWrap.style.display = "none";
  } else if (puzzle.stem) {
    if (puzzle.family === "analogy") {
      const row = document.createElement("div");
      row.className = "replay-analogy-row";
      const labels = ["A", "B", "C"];
      puzzle.stem.forEach((tile, i) => {
        if (i > 0) {
          const sep = document.createElement("span");
          sep.className = "replay-sep";
          sep.textContent = i === 2 ? ":" : ":";
          row.appendChild(sep);
        }
        const wrap = document.createElement("div");
        wrap.className = "replay-tile-wrap";
        const card = document.createElement("div");
        card.className = "tile-card replay-tile";
        card.innerHTML = buildTileSVG(tile);
        const lbl = document.createElement("span");
        lbl.className = "replay-tile-lbl";
        lbl.textContent = labels[i];
        wrap.appendChild(card);
        wrap.appendChild(lbl);
        row.appendChild(wrap);
      });
      stemWrap.appendChild(row);
    } else if (puzzle.family === "matrix3x3") {
      const grid = document.createElement("div");
      grid.className = "replay-matrix-3x3";
      puzzle.stem.forEach((tile) => {
        const card = document.createElement("div");
        card.className = `tile-card replay-tile${tile ? "" : " missing"}`;
        if (tile) card.innerHTML = buildTileSVG(tile);
        grid.appendChild(card);
      });
      stemWrap.appendChild(grid);
  } else if (puzzle.family.startsWith("matrix2x2")) {
      const grid = document.createElement("div");
      grid.className = "replay-matrix";
      puzzle.stem.forEach((tile) => {
        const card = document.createElement("div");
        card.className = `tile-card replay-tile${tile ? "" : " missing"}`;
        if (tile) card.innerHTML = buildTileSVG(tile);
        grid.appendChild(card);
      });
      stemWrap.appendChild(grid);
    } else {
      // sequence or rotationMatch
      const row = document.createElement("div");
      row.className = "replay-sequence-row";
      if (puzzle.target) {
        const card = document.createElement("div");
        card.className = "tile-card replay-tile";
        card.innerHTML = buildTileSVG(puzzle.target);
        row.appendChild(card);
      } else {
        puzzle.stem.forEach((tile) => {
          const card = document.createElement("div");
          card.className = "tile-card replay-tile";
          card.innerHTML = buildTileSVG(tile);
          row.appendChild(card);
        });
      }
      stemWrap.appendChild(row);
    }
    container.appendChild(stemWrap);
  }

  // Render options row — highlight correct, fade others
  const optWrap = document.createElement("div");
  optWrap.className = "replay-options";
  const optLabel = document.createElement("p");
  optLabel.className = "replay-options-label";
  optLabel.textContent = "OPTIONS";
  optWrap.appendChild(optLabel);

  const optGrid = document.createElement("div");
  optGrid.className = "replay-option-grid";
  puzzle.options.forEach((tile, i) => {
    const card = document.createElement("div");
    card.className = `tile-card replay-option-tile${i === puzzle.correctIndex ? " replay-correct" : " replay-dim"}`;
    card.innerHTML = buildTileSVG(tile);
    if (i === puzzle.correctIndex) {
      const badge = document.createElement("span");
      badge.className = "replay-correct-badge";
      badge.textContent = "correct";
      card.appendChild(badge);
    }
    optGrid.appendChild(card);
  });
  optWrap.appendChild(optGrid);
  container.appendChild(optWrap);
}

function startMorphAnimation(svgEl) {
  if (!svgEl) return;
  const mainPoly = svgEl.querySelector(".morph-main");
  const haloPoly = svgEl.querySelector(".morph-halo");
  if (!mainPoly) return;

  const N = 12;
  const CX = 50, CY = 50, R = 36;
  const PI = Math.PI;

  function pgon(n, r, rotOffset = 0) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const v = Math.round((i * n) / N) % n;
      const a = (2 * PI * v / n) - PI / 2 + rotOffset;
      pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
    }
    return pts;
  }

  function dot() {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const a = (2 * PI * i / N) - PI / 2;
      pts.push([CX + 1.4 * Math.cos(a), CY + 1.4 * Math.sin(a)]);
    }
    return pts;
  }

  function star6(r1 = R, r2 = R * 0.44) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = (2 * PI * i / N) - PI / 2;
      pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
    }
    return pts;
  }

  function arrowUp() {
    return [
      [50,  8], [78, 44], [63, 44], [63, 57],
      [63, 88], [56, 92], [44, 92], [37, 88],
      [37, 57], [37, 44], [22, 44], [50,  8],
    ];
  }

  // Keyframes: dot between every shape so shapes "bloom" out and collapse back
  const KEYFRAMES = [
    dot(),
    pgon(3, R),             // triangle
    dot(),
    pgon(6, R),             // hexagon
    dot(),
    star6(),                // 6-point star
    dot(),
    arrowUp(),              // arrow
    dot(),
    pgon(5, R),             // pentagon
    dot(),
    pgon(4, R, PI / 4),    // diamond
    dot(),
    pgon(8, R),             // octagon
  ];

  const DOT_HOLD = 100;
  const SHAPE_HOLD = 520;
  const MORPH_DUR = 880;

  const isDot = (i) => i % 2 === 0;
  const segDur = KEYFRAMES.map((_, i) => (isDot(i) ? DOT_HOLD : SHAPE_HOLD) + MORPH_DUR);
  const totalMs = segDur.reduce((a, b) => a + b, 0);

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function lerpPts(f0, f1, t) {
    const e = easeInOut(t);
    return f0.map(([x0, y0], idx) => [
      x0 + (f1[idx][0] - x0) * e,
      y0 + (f1[idx][1] - y0) * e,
    ]);
  }

  function rotatePts(pts, angle) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return pts.map(([x, y]) => {
      const dx = x - CX, dy = y - CY;
      return [CX + dx * cos - dy * sin, CY + dx * sin + dy * cos];
    });
  }

  function scalePts(pts, s) {
    return pts.map(([x, y]) => [CX + (x - CX) * s, CY + (y - CY) * s]);
  }

  function toAttr(pts) {
    return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  }

  let rafId = null;
  let running = true;
  let startTs = null;

  function tick(ts) {
    if (!running) return;
    if (!startTs) startTs = ts;

    const elapsed = (ts - startTs) % totalMs;
    let acc = 0, segIdx = 0, segT = 0;
    for (let i = 0; i < KEYFRAMES.length; i++) {
      if (elapsed < acc + segDur[i]) {
        segT = (elapsed - acc) / segDur[i];
        segIdx = i;
        break;
      }
      acc += segDur[i];
    }

    const holdFrac = (isDot(segIdx) ? DOT_HOLD : SHAPE_HOLD) / segDur[segIdx];
    const f0 = KEYFRAMES[segIdx];
    const f1 = KEYFRAMES[(segIdx + 1) % KEYFRAMES.length];

    let pts;
    if (segT < holdFrac) {
      pts = f0;
    } else {
      pts = lerpPts(f0, f1, (segT - holdFrac) / (1 - holdFrac));
    }

    // One full rotation every 45 seconds
    const rotated = rotatePts(pts, ts * 0.0001396);
    mainPoly.setAttribute("points", toAttr(rotated));
    if (haloPoly) haloPoly.setAttribute("points", toAttr(scalePts(rotated, 1.22)));

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  const obs = new MutationObserver(() => {
    if (!document.contains(svgEl)) {
      running = false;
      cancelAnimationFrame(rafId);
      obs.disconnect();
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

function formatElapsed(elapsedMs) {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
