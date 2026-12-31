/**
 * Every delay on a screen goes through one clock, so leaving the screen stops
 * them all and the leave dialog can hold them. A wait on a stopped clock never
 * finishes, which ends the sequence that was waiting on it.
 */
export function createClock() {
  const jobs = new Set();
  let paused = false;
  let stopped = false;

  function start(job) {
    job.startedAt = Date.now();
    job.id = setTimeout(() => {
      jobs.delete(job);
      job.fn();
    }, job.left);
  }

  function later(fn, ms) {
    if (stopped) return () => {};
    const job = { fn, left: ms, id: 0, startedAt: 0 };
    jobs.add(job);
    if (!paused) start(job);
    return () => {
      clearTimeout(job.id);
      jobs.delete(job);
    };
  }

  return {
    later,
    wait: (ms) => new Promise((resolve) => { later(resolve, ms); }),
    pause() {
      if (paused) return;
      paused = true;
      for (const job of jobs) {
        clearTimeout(job.id);
        job.left = Math.max(0, job.left - (Date.now() - job.startedAt));
      }
    },
    resume() {
      if (!paused) return;
      paused = false;
      for (const job of jobs) start(job);
    },
    stop() {
      stopped = true;
      for (const job of jobs) clearTimeout(job.id);
      jobs.clear();
    },
  };
}
