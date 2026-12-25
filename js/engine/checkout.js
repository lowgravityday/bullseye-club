// Suggests a finish for 301/501, e.g. 81 with 2 darts -> ['T19', 'D12'].
const range = (a, b) => Array.from({ length: a - b + 1 }, (_, i) => a - i);

const trebles = range(20, 1).map((n) => ({ label: 'T' + n, value: n * 3, double: false }));
const singles = range(20, 1).map((n) => ({ label: 'S' + n, value: n, double: false }));
const doubles = range(20, 1).map((n) => ({ label: 'D' + n, value: n * 2, double: true }));
const bull = { label: 'D-Bull', value: 50, double: true };
const outer = { label: 'S-Bull', value: 25, double: false };

const SETUP = [...trebles, bull, outer, ...singles, ...doubles];
const FAVOURITE_DOUBLES = [20, 16, 18, 12, 10, 8, 14, 6, 4, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];
const DOUBLE_FINISH = [...FAVOURITE_DOUBLES.map((n) => doubles[20 - n]), bull];

export function checkout(remaining, dartsLeft, doubleOut) {
  if (remaining <= 0 || remaining > (doubleOut ? 170 : 180)) return null;
  const finishers = doubleOut ? DOUBLE_FINISH : SETUP;

  for (let k = 1; k <= dartsLeft; k++) {
    const found = search(remaining, k, finishers);
    if (found) return found;
  }
  return null;
}

function search(remaining, darts, finishers) {
  if (darts === 1) {
    const hit = finishers.find((d) => d.value === remaining);
    return hit ? [hit.label] : null;
  }
  for (const d of SETUP) {
    if (d.value >= remaining) continue;
    const rest = search(remaining - d.value, darts - 1, finishers);
    if (rest) return [d.label, ...rest];
  }
  return null;
}
