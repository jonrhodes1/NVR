import { formatElapsed } from "../ui/timer.js";
import { LEVEL_NAMES } from "../core/difficulty.js";

export function createShareString({ dateString, puzzleNumber, level, elapsedMs, attempts, errors, streak, correct }) {
  const levelName = LEVEL_NAMES[level] || `Level ${level}`;
  const trail = buildEmojiTrail(errors, correct);
  const timeStr = formatElapsed(elapsedMs);
  const resultWord = correct ? "Solved" : "Missed";
  const puzzleNum = puzzleNumber != null ? ` #${puzzleNumber}` : "";
  const streakLine = streak > 0 ? `🔥 ${streak} day streak` : "";

  const lines = [
    `NVR Daily${puzzleNum}`,
    `${formatDateShort(dateString)} · ${levelName}`,
    trail,
    `${resultWord} · ${timeStr}`,
  ];

  if (streakLine) lines.push(streakLine);
  lines.push("nvrdaily.app");

  return lines.join("\n");
}

export async function copyShareString(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "true");
  field.style.cssText = "position:absolute;left:-9999px;";
  document.body.appendChild(field);
  field.select();
  document.execCommand("copy");
  document.body.removeChild(field);
}

// Build a row of emoji squares: 🟥 for each wrong attempt, 🟩 for the final correct.
// If not correct, all squares are 🟥 with ⬛ indicating "gave up".
function buildEmojiTrail(errors, correct) {
  const misses = Math.max(0, Math.min(errors, 5));
  const squares = Array.from({ length: misses }, () => "🟥");
  if (correct) {
    squares.push("🟩");
  } else {
    squares.push("⬛");
  }
  return squares.join("");
}

function formatDateShort(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
