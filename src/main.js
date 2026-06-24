import { createDailyPuzzle } from "./daily/dailyPuzzle.js";
import { getTodayLocalDateString } from "./daily/dailySeed.js";
import { createShareString, copyShareString } from "./daily/shareString.js";
import { getStreakSummary, markCompleted } from "./daily/streak.js";
import { getExplanation, getHint, getReasoningMove } from "./core/explanations.js";
import { renderLanding, renderPuzzleShell, renderCompletion, renderStats } from "./ui/layout.js";
import { createPuzzleRenderer } from "./ui/puzzleRenderer.js";
import { createTimer } from "./ui/timer.js";

// Single daily difficulty — no user-facing levels.
const DAILY_DIFFICULTY = 4;

const FAMILY_LABELS = {
  analogy:         "Analogy",
  rotationMatch:   "Rotation",
  oddOneOut:       "Odd One Out",
  sequence:        "Sequence",
  matrix2x2single: "2×2 Matrix",
  matrix2x2dual:   "2×2 Matrix",
  matrix3x3:       "3×3 Matrix",
};

const root = document.getElementById("app");
const today = getTodayLocalDateString();

// Puzzle #1 = 14 June 2026 (launch date).
function getPuzzleNumber(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = Date.UTC(y, m - 1, d);
  const epoch = Date.UTC(2026, 5, 14);
  return Math.round((date - epoch) / 86400000) + 1;
}

function getTotalSolved() {
  try {
    const raw = localStorage.getItem("nvr-streak-data");
    if (!raw) return 0;
    const data = JSON.parse(raw);
    return Object.keys(data.completed || {}).length;
  } catch { return 0; }
}

function getDailyResult() {
  try {
    const raw = localStorage.getItem("nvr-daily-result");
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p.date === today ? p : null;
  } catch { return null; }
}

function saveDailyResult(data) {
  try {
    localStorage.setItem("nvr-daily-result", JSON.stringify({ date: today, ...data }));
  } catch {}
}

let state = {
  screen: "landing",
  puzzle: null,
  errors: 0,
  hintUsed: false,
  isSolved: false,
  correct: false,
  elapsedMs: 0,
};

function goLanding() {
  state.screen = "landing";
  const streak = getStreakSummary(today);
  const todayResult = getDailyResult();
  renderLanding(root, {
    streak,
    totalSolved: getTotalSolved(),
    todayResult,
    puzzleNumber: getPuzzleNumber(today),
    dateString: today,
    onStart: () => {
      if (todayResult?.solved) {
        // Re-generate today's puzzle for the explanation screen
        const puzzle = createDailyPuzzle(today, DAILY_DIFFICULTY);
        goCompletion({
          puzzle,
          correct: todayResult.correct ?? true,
          errors: todayResult.errors ?? 0,
          elapsedMs: todayResult.elapsedMs ?? 0,
          hintUsed: todayResult.hintUsed ?? false,
        }, streak);
      } else {
        goToPuzzle();
      }
    },
    onStats: goStats,
  });
}

function goToPuzzle() {
  state.screen = "puzzle";
  const streak = getStreakSummary(today);

  state.puzzle = createDailyPuzzle(today, DAILY_DIFFICULTY);

  const persisted = getDailyResult();
  const alreadySolvedThisLevel = persisted?.solved;

  state.errors = 0;
  state.hintUsed = false;
  state.isSolved = false;
  state.correct = false;
  state.elapsedMs = 0;

  renderPuzzleShell(root, { dateString: today, streak });

  const timerEl = root.querySelector("[data-timer]");
  const promptEl = root.querySelector("[data-prompt]");
  const familyEl = root.querySelector("[data-family]");
  const feedbackEl = root.querySelector("[data-feedback]");
  const stageEl = root.querySelector("[data-stage]");
  const hintRow = root.querySelector("#hint-row");
  const hintBox = root.querySelector("#hint-box");
  const hintText = root.querySelector("#hint-text");
  const hintBtn = root.querySelector("#btn-hint");
  const actionsEl = root.querySelector("[data-actions]");

  const timer = createTimer(timerEl);

  promptEl.textContent = state.puzzle.prompt;
  familyEl.textContent = FAMILY_LABELS[state.puzzle.family] || state.puzzle.family;

  const renderer = createPuzzleRenderer(stageEl);
  renderer.render(state.puzzle, handleSelect);

  if (hintRow) hintRow.hidden = false;
  if (hintBtn) {
    hintBtn.addEventListener("click", () => {
      if (!state.isSolved) state.hintUsed = true;
      hintText.textContent = getHint(state.puzzle);
      hintBox.hidden = false;
      hintBtn.hidden = true;
    });
  }

  root.querySelector("#btn-back")?.addEventListener("click", goLanding);

  if (alreadySolvedThisLevel) {
    state.isSolved = true;
    state.correct = persisted.correct ?? true;
    state.errors = persisted.errors ?? 0;
    state.elapsedMs = persisted.elapsedMs ?? 0;
    state.hintUsed = persisted.hintUsed ?? false;
    timer.set(state.elapsedMs);

    disableAllOptions(renderer.optionButtons, state.puzzle.correctIndex);

    feedbackEl.className = "feedback feedback-success";
    feedbackEl.textContent = "Already solved today. Come back tomorrow for a new pattern.";
    showPostSolveButton(actionsEl, state, streak);
    return;
  }

  timer.start();

  function handleSelect(index, button) {
    if (state.isSolved) return;

    if (index === state.puzzle.correctIndex) {
      state.isSolved = true;
      state.correct = true;
      state.elapsedMs = timer.stop();
      const attempts = state.errors + 1;

      button.classList.add("is-correct");
      disableAllOptions(renderer.optionButtons, index);

      feedbackEl.className = "feedback feedback-success";
      feedbackEl.textContent = getFeedbackText(state.errors, state.elapsedMs);

      const streakAfter = markCompleted(today, {
        family: state.puzzle.family,
        attempts,
        errors: state.errors,
        elapsedMs: state.elapsedMs,
        hintUsed: state.hintUsed,
      });

      saveDailyResult({
        solved: true,
        correct: true,
        errors: state.errors,
        elapsedMs: state.elapsedMs,
        hintUsed: state.hintUsed,
        correctIndex: state.puzzle.correctIndex,
      });

      const headerStreak = root.querySelector(".header-streak");
      if (headerStreak) headerStreak.textContent = streakAfter.current > 0 ? `${streakAfter.current}` : "";

      showPostSolveButton(actionsEl, { ...state, puzzle: state.puzzle }, streakAfter);

    } else {
      state.errors += 1;
      button.classList.add("is-incorrect");
      button.disabled = true;

      feedbackEl.className = "feedback feedback-warn";
      feedbackEl.textContent = state.errors === 1
        ? "Not quite. One feature is off. Keep looking."
        : `${state.errors} misses so far. Stay with it.`;
    }
  }

  function showPostSolveButton(actionsEl, resolvedState, streakData) {
    actionsEl.innerHTML = "";
    const btn = document.createElement("button");
    btn.className = "btn btn-primary";
    btn.type = "button";
    btn.textContent = "See Explanation";
    btn.addEventListener("click", () => {
      goCompletion(resolvedState, streakData || getStreakSummary(today));
    });
    actionsEl.appendChild(btn);
  }
}

function goCompletion(resolvedState, streak) {
  const puzzle = resolvedState.puzzle || state.puzzle;
  const streakData = streak || getStreakSummary(today);

  renderCompletion(root, {
    puzzle,
    correct: resolvedState.correct,
    explanation: getExplanation(puzzle),
    reasoningMove: getReasoningMove(puzzle),
    elapsedMs: resolvedState.elapsedMs,
    attempts: (resolvedState.errors || 0) + 1,
    errors: resolvedState.errors || 0,
    streak: streakData,
    hintUsed: resolvedState.hintUsed,
    level: DAILY_DIFFICULTY,
    dateString: today,
    onShare: async () => {
      const text = createShareString({
        dateString: today,
        puzzleNumber: getPuzzleNumber(today),
        level: DAILY_DIFFICULTY,
        elapsedMs: resolvedState.elapsedMs,
        attempts: (resolvedState.errors || 0) + 1,
        errors: resolvedState.errors || 0,
        streak: streakData.current,
        correct: resolvedState.correct,
      });
      await copyShareString(text);
    },
    onHome: goLanding,
  });
}

function goStats() {
  const streak = getStreakSummary(today);
  let completedDates = {};
  try {
    const raw = localStorage.getItem("nvr-streak-data");
    if (raw) completedDates = JSON.parse(raw).completed || {};
  } catch {}

  renderStats(root, {
    streak,
    completedDates,
    onHome: goLanding,
  });
}

function disableAllOptions(buttons, correctIndex) {
  buttons.forEach((btn, i) => {
    btn.disabled = true;
    if (i === correctIndex) btn.classList.add("is-correct");
  });
}

function getFeedbackText(errors, elapsedMs) {
  const secs = Math.floor(elapsedMs / 1000);
  if (errors === 0 && secs < 30) return "Sharp and fast. You spotted it straight away.";
  if (errors === 0) return "Clean solve. You found the structure.";
  if (errors === 1) return "Strong recovery. One miss, then clarity.";
  return "You stayed with it and found the answer.";
}

goLanding();
