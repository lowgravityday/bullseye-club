// Win/loss records worked out from the list of finished games.
// A game record: { id, date, type: '301' | '501' | 'cricket', players: [names], winner: name }
// Names are matched ignoring case and surrounding spaces, so "Sam" and "sam " are one player.

export const nameKey = (name) => name.trim().toLowerCase();

export function filterGames(games, type) {
  return type === 'all' ? games : games.filter((g) => g.type === type);
}

// One row per player: games played, wins, win rate. Sorted best first.
export function standings(games) {
  const rows = new Map();
  const row = (name) => {
    const k = nameKey(name);
    if (!rows.has(k)) rows.set(k, { name: name.trim(), played: 0, wins: 0 });
    return rows.get(k);
  };
  for (const g of games) {
    for (const p of g.players) row(p).played++;
    row(g.winner).wins++;
  }
  return [...rows.values()]
    .map((r) => ({ ...r, rate: r.played ? r.wins / r.played : 0 }))
    .sort((a, b) => b.wins - a.wins || b.rate - a.rate || a.name.localeCompare(b.name));
}

// Head to head: the winner of a game beats every other player in it.
// Returns one entry per pair that has played together, most-played first.
export function headToHead(games) {
  const pairs = new Map();
  for (const g of games) {
    const w = nameKey(g.winner);
    const seen = new Set();
    for (const p of g.players) {
      const k = nameKey(p);
      if (k === w || seen.has(k)) continue;
      seen.add(k);
      const [a, b] = [g.winner.trim(), p.trim()].sort((x, y) => nameKey(x).localeCompare(nameKey(y)));
      const id = nameKey(a) + '|' + nameKey(b);
      if (!pairs.has(id)) pairs.set(id, { a, b, aWins: 0, bWins: 0 });
      const pair = pairs.get(id);
      if (nameKey(a) === w) pair.aWins++;
      else pair.bWins++;
    }
  }
  return [...pairs.values()].sort((x, y) => y.aWins + y.bWins - (x.aWins + x.bWins));
}

// Everyone who has played, most recent first, without repeats.
export function regulars(games, limit = 8) {
  const seen = new Map();
  for (let i = games.length - 1; i >= 0; i--) {
    for (const p of games[i].players) {
      const k = nameKey(p);
      if (!seen.has(k)) seen.set(k, p.trim());
    }
  }
  return [...seen.values()].slice(0, limit);
}

// Default seat names ("Player 1") aren't real people, so they never become regulars.
const isPlaceholder = (name) => !name.trim() || /^player \d+$/i.test(name.trim());

// Everyone who has started a game, most recent first. Starting a game moves
// its players to the front. Kept separate from results, so a game that's
// abandoned or saved for later still counts.
export function touchRoster(roster, names, cap = 50) {
  const fresh = names.map((n) => n.trim()).filter((n) => !isPlaceholder(n));
  const keys = new Set(fresh.map(nameKey));
  return [...fresh, ...roster.filter((n) => !keys.has(nameKey(n)))].slice(0, cap);
}

// The Regulars row: people from the roster first, then anyone only found in
// older finished games (from before the roster existed). No repeats.
export function regularsFrom(roster, games) {
  const seen = new Map();
  for (const n of [...roster, ...regulars(games, Infinity)]) {
    const k = nameKey(n);
    if (!isPlaceholder(n) && !seen.has(k)) seen.set(k, n.trim());
  }
  return [...seen.values()];
}

// Personal bests from finished games that carry per-player stats (games
// played before stats were recorded are skipped). A game record's `stats` is
// { [name]: { darts, scored, best, big } } and `checkout` is the winning
// turn's score in 301/501.
export function personalBests(games) {
  const rows = new Map();
  const row = (name) => {
    const k = nameKey(name);
    if (!rows.has(k)) {
      rows.set(k, { name: name.trim(), x01Darts: 0, x01Scored: 0, bestTurn: 0, tons180: 0, bestOut: 0, crDarts: 0, crMarks: 0, bestMarks: 0, nines: 0 });
    }
    return rows.get(k);
  };
  for (const g of games) {
    if (!g.stats) continue;
    const cricket = g.type === 'cricket';
    for (const [name, st] of Object.entries(g.stats)) {
      const r = row(name);
      if (cricket) {
        r.crDarts += st.darts;
        r.crMarks += st.scored;
        r.bestMarks = Math.max(r.bestMarks, st.best);
        r.nines += st.big;
      } else {
        r.x01Darts += st.darts;
        r.x01Scored += st.scored;
        r.bestTurn = Math.max(r.bestTurn, st.best);
        r.tons180 += st.big;
      }
    }
    if (!cricket && g.checkout) {
      const w = row(g.winner);
      w.bestOut = Math.max(w.bestOut, g.checkout);
    }
  }
  return [...rows.values()]
    .map((r) => ({
      ...r,
      avg: r.x01Darts ? (r.x01Scored / r.x01Darts) * 3 : null,
      mpr: r.crDarts ? (r.crMarks / r.crDarts) * 3 : null,
    }))
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || (b.mpr ?? -1) - (a.mpr ?? -1) || a.name.localeCompare(b.name));
}
