const STORAGE_KEY = "nvr-streak-data";

// Streaks are derived from completed local-date keys, not timestamps.
// That keeps rollover logic stable across day boundaries and time zones as long
// as callers provide YYYY-MM-DD strings from the user's local date.

export function getStreakSummary(todayString) {
  const state = sanitizeState(readState());
  const current = hasMissedDay(state.lastCompletedDate, todayString)
    ? 0
    : computeContiguousStreak(state.completed, state.lastCompletedDate);

  return {
    current,
    best: state.best,
    lastCompletedDate: state.lastCompletedDate,
  };
}

export function markCompleted(dateString, result = {}) {
  const state = sanitizeState(readState());

  state.completed[dateString] = {
    ...(state.completed[dateString] || {}),
    ...result,
    solvedAt: Date.now(),
  };

  if (!state.lastCompletedDate || compareDateStrings(dateString, state.lastCompletedDate) > 0) {
    state.lastCompletedDate = dateString;
  }

  const current = computeContiguousStreak(state.completed, dateString);
  state.best = Math.max(state.best, current);
  writeState(state);

  return {
    current,
    best: state.best,
    lastCompletedDate: state.lastCompletedDate,
  };
}

export function hasCompletedOnDate(dateString) {
  const state = sanitizeState(readState());
  return Boolean(state.completed[dateString]);
}

function computeContiguousStreak(completed, fromDate) {
  if (!fromDate || !completed[fromDate]) {
    return 0;
  }

  let streak = 0;
  let cursor = fromDate;

  while (completed[cursor]) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }

  return streak;
}

function hasMissedDay(lastCompletedDate, todayString) {
  if (!lastCompletedDate) {
    return false;
  }

  const yesterday = shiftDate(todayString, -1);
  return compareDateStrings(lastCompletedDate, yesterday) < 0;
}

function compareDateStrings(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}

function shiftDate(dateString, offsetDays) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function sanitizeState(rawState) {
  const completed = rawState.completed && typeof rawState.completed === "object"
    ? rawState.completed
    : {};

  const dates = Object.keys(completed)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();

  let best = Number.isInteger(rawState.best) ? rawState.best : 0;
  for (const date of dates) {
    best = Math.max(best, computeContiguousStreak(completed, date));
  }

  const lastCompletedDate = typeof rawState.lastCompletedDate === "string" && completed[rawState.lastCompletedDate]
    ? rawState.lastCompletedDate
    : dates[dates.length - 1] || null;

  return {
    completed,
    best,
    lastCompletedDate,
  };
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { completed: {}, best: 0, lastCompletedDate: null };
    }
    return JSON.parse(raw);
  } catch {
    return { completed: {}, best: 0, lastCompletedDate: null };
  }
}

function writeState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
