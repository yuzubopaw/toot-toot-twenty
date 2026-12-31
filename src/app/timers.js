/** Milliseconds a test has skipped; always 0 for a child. */
let skipped = 0;
const inUse = new Set();

/** The time every wait in the game is measured by. */
export const gameNow = () => Date.now() + skipped;

/**
 * Timers that belong to one screen. `stop()` ends them for good, so nothing can
 * happen after the child has left; `pause()` holds them behind the leave dialog.
 */
export function createTimers() {
  const live = new Map();
  let nextId = 1;
  let paused = false;
  let stopped = false;

  function run(id) {
    const timer = live.get(id);
    clearTimeout(timer.handle);
    live.delete(id);
    timer.fn();
  }

  function arm(id) {
    const timer = live.get(id);
    timer.due = gameNow() + timer.left;
    timer.handle = setTimeout(() => run(id), timer.left);
  }

  /** Stop the real timeouts and note how much of each is left. */
  function freeze() {
    for (const timer of live.values()) {
      clearTimeout(timer.handle);
      timer.left = Math.max(0, timer.due - gameNow());
    }
  }

  const timers = {
    later(ms, fn) {
      if (stopped) return 0;
      const id = nextId;
      nextId += 1;
      live.set(id, { fn, left: ms, handle: null, due: 0 });
      if (!paused) arm(id);
      return id;
    },
    clearAll() {
      for (const timer of live.values()) clearTimeout(timer.handle);
      live.clear();
    },
    pause() {
      if (paused) return;
      paused = true;
      freeze();
    },
    resume() {
      if (!paused) return;
      paused = false;
      for (const id of live.keys()) arm(id);
    },
    stop() {
      timers.clearAll();
      stopped = true;
      inUse.delete(timers);
    },
    /** For `fastForward`: the next job that is not held back, as `{ due, run }`. */
    next() {
      let first = null;
      if (!paused) for (const [id, { due }] of live) if (!first || due < first.due) first = { due, run: () => run(id) };
      return first;
    },
    /** For `fastForward`: aim the real timeouts again after the time has moved. */
    rearm() {
      if (paused) return;
      freeze();
      for (const id of live.keys()) arm(id);
    },
  };
  inUse.add(timers);
  return timers;
}

/** Skip `ms` ahead, running every job of every screen in the order it would have come. */
export function fastForward(ms) {
  const end = gameNow() + ms;
  for (;;) {
    const jobs = [...inUse].map((timers) => timers.next()).filter((job) => job && job.due <= end);
    if (!jobs.length) break;
    const job = jobs.reduce((a, b) => (b.due < a.due ? b : a));
    skipped += Math.max(0, job.due - gameNow());
    job.run();
  }
  skipped += Math.max(0, end - gameNow());
  inUse.forEach((timers) => timers.rearm());
}
