/**
 * Timers that belong to one screen. `stop()` ends them for good, so nothing can
 * happen after the child has left; `pause()` holds them behind the leave dialog.
 */
export function createTimers({ now = () => Date.now(), set = setTimeout, clear = clearTimeout } = {}) {
  const live = new Map();
  let nextId = 1;
  let paused = false;
  let stopped = false;

  function arm(id) {
    const timer = live.get(id);
    timer.startedAt = now();
    timer.handle = set(() => {
      live.delete(id);
      timer.fn();
    }, timer.left);
  }

  return {
    later(ms, fn) {
      if (stopped) return 0;
      const id = nextId;
      nextId += 1;
      live.set(id, { fn, left: ms, handle: null, startedAt: 0 });
      if (!paused) arm(id);
      return id;
    },
    clearAll() {
      for (const timer of live.values()) clear(timer.handle);
      live.clear();
    },
    pause() {
      if (paused) return;
      paused = true;
      for (const timer of live.values()) {
        clear(timer.handle);
        timer.left = Math.max(0, timer.left - (now() - timer.startedAt));
      }
    },
    resume() {
      if (!paused) return;
      paused = false;
      for (const id of live.keys()) arm(id);
    },
    stop() {
      this.clearAll();
      stopped = true;
    },
  };
}
