// Unfinished games put aside to finish later.
// An entry: { id, savedAt, game, throws } — the same config + throw list the
// app plays from, so resuming is just loading them back.
import { replay } from './engine/game.js';

export const MAX_SAVED = 12;

// Adds or replaces the entry for this game, newest first, oldest dropped past the cap.
export function putSaved(list, entry) {
  return [entry, ...list.filter((s) => s.id !== entry.id)].slice(0, MAX_SAVED);
}

export function removeSaved(list, id) {
  return list.filter((s) => s.id !== id);
}

// What the resume card shows: game name, round, whose turn, and each score.
export function summarize(entry) {
  const { game, throws } = entry;
  const g = replay(game, throws);
  const isCricket = game.type === 'cricket';
  return {
    title: isCricket ? (game.cutthroat ? 'Cut-throat Cricket' : 'Cricket') : String(game.start),
    round: g.round,
    up: game.players[g.current],
    scores: game.players.map((name, i) => ({
      name,
      value: isCricket ? `${g.state.points[i]} pts` : String(g.state.scores[i]),
    })),
  };
}
