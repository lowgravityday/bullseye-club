// Rules for 301 / 501.
// config: { start: 301 | 501, doubleOut: boolean, doubleIn: boolean }
// A throw is { seg, mult }: seg 1-20, 25 for the bull ring, 0 for a miss.
// The inner bull is { seg: 25, mult: 2 } and counts as a double.

export const X01 = {
  init(config, playerCount) {
    return {
      scores: Array(playerCount).fill(config.start),
      opened: Array(playerCount).fill(!config.doubleIn),
    };
  },

  apply(state, player, dart, config) {
    const next = { scores: [...state.scores], opened: [...state.opened] };
    const value = dart.seg * dart.mult;

    if (!next.opened[player]) {
      if (dart.seg && dart.mult === 2) next.opened[player] = true;
      else return { state: next, scored: 0 };
    }

    const remaining = next.scores[player] - value;
    if (remaining < 0) return { bust: true };
    if (config.doubleOut && remaining === 1) return { bust: true };
    if (remaining === 0 && config.doubleOut && dart.mult !== 2) return { bust: true };

    next.scores[player] = remaining;
    return { state: next, scored: value, won: remaining === 0 };
  },
};
