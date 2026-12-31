const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Words for a whole number 0..999, as said aloud: 342 -> "three hundred and forty-two". */
export function numberWords(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 999) return String(value);
  if (n < 20) return ONES[n];
  if (n < 100) {
    const ones = n % 10;
    return TENS[Math.floor(n / 10)] + (ones ? `-${ONES[ones]}` : '');
  }
  const rest = n % 100;
  return `${ONES[Math.floor(n / 100)]} hundred${rest ? ` and ${numberWords(rest)}` : ''}`;
}
