import { formatElapsed } from "../ui/timer.js";
import { LEVEL_NAMES } from "../core/difficulty.js";

export function createShareString({ dateString, level, elapsedMs, attempts, errors, streak, correct }) {
  const levelName = LEVEL_NAMES[level] || `Level ${level}`;
  const trail = buildAttemptTrail(errors, correct);
  const resultWord = correct ? "Solved" : "Missed";
  const streakLine = streak > 0 ? `Streak: ${streak}` : "Streak: 0";

  return [
    `NVR Daily  ${dateString}`,
    `Level: ${levelName}`,
    `${resultWord}  Time: ${formatElapsed(elapsedMs)}`,
    streakLine,
    trail,
  ].join("\n");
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

function buildAttemptTrail(errors, correct) {
  const misses = Math.max(0, Math.min(errors, 5));
  const block = (filled) => filled ? "[X]" : "[ ]";
  return Array.from({ length: misses }, () => block(false)).concat(correct ? [block(true)] : []).join(" ");
}
