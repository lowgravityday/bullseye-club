// The game is just a config plus a list of throws. Everything on screen is
// worked out by replaying the throws, so undo is "drop the last throw".
import { X01 } from './x01.js';
import { Cricket } from './cricket.js';

const RULES = { x01: X01, cricket: Cricket };
export const DARTS_PER_TURN = 3;

export function replay(config, throws) {
  const rules = RULES[config.type];
  const n = config.players.length;
  // best: best single turn (points, or marks in cricket).
  // big: maximum turns — 180s in 301/501, nine-mark rounds in cricket.
  const BIG = config.type === 'cricket' ? 9 : 180;
  const stats = config.players.map(() => ({ darts: 0, scored: 0, turns: 0, best: 0, big: 0 }));
  const creditTurn = (p, scored) => {
    stats[p].best = Math.max(stats[p].best, scored);
    if (scored >= BIG) stats[p].big++;
  };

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
    if (!bust) creditTurn(current, turnScored);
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
      creditTurn(current, turnScored);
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
  if (seg === 25) return mult === 2 ? 'D-Bull' : 'S-Bull';
  return ['', 'S', 'D', 'T'][mult] + seg;
}
