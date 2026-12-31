/**
 * Every delay on a screen goes through one clock, so leaving the screen stops
 * them all, the leave dialog can hold them, and a test can skip ahead with
 * `advance(ms)`: jobs then run at once, in the order they would have come.
 */
export function createClock({ speed = 1, now = () => globalThis.performance.now() } = {}) {
  let jobs = [];
  let time = 0;
  let last = now();
  let order = 0;
  let timer = 0;
  let paused = false;
  let stopped = false;
  let running = false;

  /** Take over the real time that has passed, without running anything yet. */
  function elapse() {
    const at = now();
    const passed = paused ? 0 : Math.max(0, at - last) * speed;
    last = at;
    return time + passed;
  }

  function runTo(target) {
    running = true;
    while (!paused && !stopped) {
      const [job] = jobs;
      if (!job || job.due > target) break;
      jobs = jobs.slice(1);
      time = Math.max(time, job.due);
      job.fn();
    }
    running = false;
    // A job that paused or stopped the clock leaves the rest of the time unused.
    const left = paused || stopped ? target - time : 0;
    if (!left) time = target;
    aim();
    return left;
  }

  function aim() {
    clearTimeout(timer);
    if (paused || stopped || running || !jobs.length) return;
    timer = setTimeout(() => runTo(elapse()), Math.max(0, (jobs[0].due - time) / speed));
  }

  /** Returns a function that calls the job off. */
  function later(fn, ms) {
    if (stopped) return () => {};
    if (!running) time = elapse();
    const job = { fn, due: time + ms, order };
    order += 1;
    jobs = [...jobs, job].sort((a, b) => a.due - b.due || a.order - b.order);
    aim();
    return () => {
      jobs = jobs.filter((other) => other !== job);
    };
  }

  return {
    later,
    /**
     * Play a sequence: a generator that yields how many ms to wait. Unlike
     * promises it goes on inside the clock, so `advance` can run right through
     * it. Returns a function that calls off the rest.
     */
    run(sequence) {
      let cancel = () => {};
      (function step() {
        const { value, done } = sequence.next();
        if (!done) cancel = later(step, value);
      })();
      return () => cancel();
    },
    /** Returns the milliseconds that were not used. */
    advance: (ms) => (paused || stopped ? ms : runTo(elapse() + ms)),
    pause() {
      if (paused) return;
      if (!running) time = elapse();
      paused = true;
      clearTimeout(timer);
    },
    resume() {
      if (!paused) return;
      elapse();
      paused = false;
      aim();
    },
    stop() {
      stopped = true;
      jobs = [];
      clearTimeout(timer);
    },
  };
}
