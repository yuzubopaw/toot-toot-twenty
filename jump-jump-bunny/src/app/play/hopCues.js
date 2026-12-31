/** Quiet time after a hop before the burrow calls for a tap. */
export const CALL_AFTER = 3000;

/** The dotted arc says "you can hop here": only in the first round, before any hop. */
export const showsArc = (round) => round.index === 0 && round.hopped === 0 && round.misses === 0;

/**
 * How the burrow looks: 'dark' before a hop, 'lit' (it can be tapped) after
 * one, 'calling' once the bunny has stood still for a while. It never knows
 * the answer, so it looks the same whether the count is right or wrong.
 */
export function createBurrowCue(clock, show) {
  let cancel = () => {};
  const set = (look) => {
    cancel();
    cancel = () => {};
    show(look);
  };
  const lit = () => {
    set('lit');
    cancel = clock.later(() => show('calling'), CALL_AFTER);
  };
  return {
    lit,
    dark: () => set('dark'),
    /** After the game has counted and says "Now you tap it!". */
    call: () => set('calling'),
  };
}
