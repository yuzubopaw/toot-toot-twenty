/** Milliseconds a test has skipped; always 0 for a child. */
let skipped = 0;

/** The time every wait in the game is measured by. */
export const gameNow = () => Date.now() + skipped;

/** Timers that belong to one screen; `clear()` stops them all. */
export function createScope() {
  let jobs = [];

  function run(job) {
    clearTimeout(job.timer);
    jobs = jobs.filter((other) => other !== job);
    job.fn();
  }

  function arm(job) {
    clearTimeout(job.timer);
    job.timer = setTimeout(() => run(job), Math.max(0, job.due - gameNow()));
  }

  return {
    later(fn, ms) {
      const job = { fn, due: gameNow() + ms, timer: 0 };
      jobs.push(job);
      arm(job);
    },
    clear() {
      jobs.forEach((job) => clearTimeout(job.timer));
      jobs = [];
    },
    /** Skips `ms` ahead; jobs run at once, in the order they would have come. */
    advance(ms) {
      const end = gameNow() + ms;
      for (;;) {
        const ready = jobs.filter((job) => job.due <= end);
        if (!ready.length) break;
        const job = ready.reduce((a, b) => (b.due < a.due ? b : a));
        skipped += Math.max(0, job.due - gameNow());
        run(job);
      }
      skipped += Math.max(0, end - gameNow());
      jobs.forEach(arm);
    },
  };
}
