// The game is just a config plus a list of throws. Everything on screen is
// worked out by replaying the throws, so undo is "drop the last throw".
import { X01 } from './x01.js';
import { Cricket } from './cricket.js';

const RULES = { x01: X01, cricket: Cricket };
export const DARTS_PER_TURN = 3;

export function replay(config, throws) {
  const rules = RULES[config.type];
  const n = config.players.length;
  const stats = config.players.map(() => ({ darts: 0, scored: 0, turns: 0 }));

  let state = rules.init(config, n);
  let turnStart = state;
  let current = 0;
  let dart = 0;
  let round = 1;
  let turnDarts = [];
  let turnScored = 0;
  let lastTurn = null;
  let winner = null;

  const endTurn = (bust) => {
    lastTurn = { player: current, darts: turnDarts, scored: bust ? 0 : turnScored, bust };
    stats[current].turns++;
    current = (current + 1) % n;
    if (current === 0) round++;
    dart = 0;
    turnDarts = [];
    turnScored = 0;
    turnStart = state;
  };

  for (const t of throws) {
    if (winner !== null) break;
    const res = rules.apply(state, current, t, config);
    stats[current].darts++;
    turnDarts.push(t);

    if (res.bust) {
      state = turnStart;
      stats[current].scored -= turnScored;
      endTurn(true);
      continue;
    }

    state = res.state;
    stats[current].scored += res.scored;
    turnScored += res.scored;

    if (res.won) {
      winner = current;
      lastTurn = { player: current, darts: turnDarts, scored: turnScored, bust: false };
      stats[current].turns++;
      break;
    }
    if (++dart === DARTS_PER_TURN) endTurn(false);
  }

  return {
    state,
    current,
    round,
    dartsLeft: DARTS_PER_TURN - dart,
    turnDarts,
    turnScored,
    lastTurn,
    winner,
    stats,
  };
}

export function dartLabel({ seg, mult }) {
  if (!seg) return 'Miss';
  if (seg === 25) return mult === 2 ? 'Bull' : '25';
  return ['', 'S', 'D', 'T'][mult] + seg;
}
