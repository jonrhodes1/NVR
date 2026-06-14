export function createTimer(element) {
  let intervalId = null;
  let startedAt = 0;
  let elapsedMs = 0;

  function render() {
    element.textContent = formatElapsed(elapsedMs);
  }

  function tick() {
    elapsedMs = Date.now() - startedAt;
    render();
  }

  return {
    start() {
      if (intervalId) {
        return elapsedMs;
      }

      startedAt = Date.now() - elapsedMs;
      tick();
      intervalId = window.setInterval(tick, 200);
      return elapsedMs;
    },
    stop(preserveElapsed = false) {
      if (intervalId) {
        window.clearInterval(intervalId);
        intervalId = null;
      }

      if (!preserveElapsed) {
        elapsedMs = Math.max(0, Date.now() - startedAt);
      }

      render();
      return elapsedMs;
    },
    reset() {
      if (intervalId) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      startedAt = 0;
      elapsedMs = 0;
      render();
    },
    set(value) {
      elapsedMs = Math.max(0, value);
      render();
    },
    getElapsed() {
      return intervalId ? Date.now() - startedAt : elapsedMs;
    },
    isRunning() {
      return intervalId !== null;
    },
  };
}

export function formatElapsed(elapsedMs) {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
