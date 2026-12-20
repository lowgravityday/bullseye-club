// Rules for cricket.
// config: { cutthroat: boolean }
// Three marks close a number. Extra marks score points while any opponent
// still has that number open: to yourself in standard, to the open
// opponents in cut-throat. You win once every number is closed and your
// points are the best (highest in standard, lowest in cut-throat).

export const TARGETS = [20, 19, 18, 17, 16, 15, 25];

const emptyMarks = () => Object.fromEntries(TARGETS.map((t) => [t, 0]));

export const Cricket = {
  init(config, playerCount) {
    return {
      marks: Array.from({ length: playerCount }, emptyMarks),
      points: Array(playerCount).fill(0),
    };
  },

  apply(state, player, dart, config) {
    const next = {
      marks: state.marks.map((m) => ({ ...m })),
      points: [...state.points],
    };
    if (!TARGETS.includes(dart.seg)) return { state: next, scored: 0 };

    const hits = dart.seg === 25 ? Math.min(dart.mult, 2) : dart.mult;
    const have = next.marks[player][dart.seg];
    const closing = Math.min(hits, 3 - have);
    const extra = hits - closing;
    next.marks[player][dart.seg] = have + closing;

    let scored = closing;
    if (extra > 0) {
      const open = next.marks
        .map((m, i) => i)
        .filter((i) => i !== player && next.marks[i][dart.seg] < 3);
      if (open.length) {
        scored += extra;
        const pts = extra * dart.seg;
        if (config.cutthroat) open.forEach((i) => (next.points[i] += pts));
        else next.points[player] += pts;
      }
    }

    return { state: next, scored, won: hasWon(next, player, config) };
  },
};

export function hasWon(state, player, config) {
  const closedAll = TARGETS.every((t) => state.marks[player][t] >= 3);
  if (!closedAll) return false;
  const mine = state.points[player];
  const others = state.points.filter((_, i) => i !== player);
  return config.cutthroat ? others.every((p) => mine <= p) : others.every((p) => mine >= p);
}
