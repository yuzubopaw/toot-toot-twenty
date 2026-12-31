/** Columns from biggest to smallest, in the order written digits use. */
export const KINDS = Object.freeze(['h', 't', 'o']);
export const VALUE = Object.freeze({ h: 100, t: 10, o: 1 });

export function digits(n) {
  return { h: Math.floor(n / 100), t: Math.floor(n / 10) % 10, o: n % 10 };
}

/** Which columns make a new bigger unit when `a` and `b` are joined. */
export function carries(a, b) {
  const x = digits(a);
  const y = digits(b);
  const ones = x.o + y.o >= 10;
  const tens = x.t + y.t + (ones ? 1 : 0) >= 10;
  return { ones, tens };
}
