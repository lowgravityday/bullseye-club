import { replay, dartLabel, DARTS_PER_TURN } from './engine/game.js';
import { TARGETS } from './engine/cricket.js';
import { checkout } from './engine/checkout.js';
import { standings, headToHead, filterGames, regularsFrom, touchRoster, nameKey, personalBests } from './stats.js';
import { celebrate, dismissCelebration } from './celebrate.js';
import { prefs, setPref, play, haptic, keepAwake, unlockAudio, confetti, canVibrate, canKeepAwake } from './feedback.js';
import { putSaved, removeSaved, summarize } from './saved.js';
import { HOW_TO_PLAY, OPTION_HINTS } from './rules-text.js';

const STORAGE_KEY = 'bullseye-club-v1';
const HISTORY_KEY = 'bullseye-club-history';
const SAVED_KEY = 'bullseye-club-saved';
const HIDDEN_KEY = 'bullseye-club-hidden-regulars';
const ROSTER_KEY = 'bullseye-club-roster';
const MAX_PLAYERS = 4;
const APP_VERSION = '1.0';

// ---------- State ----------
// screen: 'setup' | 'play' | 'results' | 'leaders' | 'settings'
// game: the config of the game in progress; throws: every dart thrown so far.
const defaults = () => ({
  screen: 'setup',
  setup: {
    type: '501',
    doubleOut: true,
    doubleIn: false,
    cutthroat: false,
    players: ['', ''],
  },
  game: null,
  throws: [],
  mult: 1,
  gameId: null,
  boardType: 'all',
  backTo: 'setup',
  sheet: null,
  showHelp: false,
});

let app = load();

// Finished games, kept apart from the game in progress so starting or
// abandoning a game never touches the records.
let history = loadHistory();

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {}
  return [];
}

let saved = loadSaved();

function loadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY));
    if (Array.isArray(list)) return list;
  } catch {}
  return [];
}

function storeSaved() {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch {}
}

// Names removed from the Regulars row (by name key). Their games stay on the
// leaderboard; they come back to the row if they play another game.
let hiddenRegulars = loadHidden();

function loadHidden() {
  try {
    const list = JSON.parse(localStorage.getItem(HIDDEN_KEY));
    if (Array.isArray(list)) return list;
  } catch {}
  return [];
}

function storeHidden() {
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenRegulars)); } catch {}
}

// Everyone who has started a game, most recent first (feeds Regulars).
let roster = loadRoster();

function loadRoster() {
  try {
    const list = JSON.parse(localStorage.getItem(ROSTER_KEY));
    if (Array.isArray(list)) return list;
  } catch {}
  return [];
}

// Called whenever a game starts or resumes: its players become regulars,
// and anyone who'd been removed from Regulars comes back.
function notePlayers(names) {
  roster = touchRoster(roster, names);
  try { localStorage.setItem(ROSTER_KEY, JSON.stringify(roster)); } catch {}
  const playing = new Set(names.map(nameKey));
  if (hiddenRegulars.some((k) => playing.has(k))) {
    hiddenRegulars = hiddenRegulars.filter((k) => !playing.has(k));
    storeHidden();
  }
}

function saveHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch {}
}

// Called when a game is won. Solo games aren't recorded: there's no one to beat.
function recordWin(g) {
  const game = app.game;
  if (game.players.length < 2) return;
  history = history.filter((h) => h.id !== app.gameId);
  history.push({
    id: app.gameId,
    date: new Date().toISOString(),
    type: game.type === 'cricket' ? 'cricket' : String(game.start),
    players: game.players,
    winner: game.players[g.winner],
    stats: Object.fromEntries(game.players.map((p, i) => {
      const { darts, scored, best, big } = g.stats[i];
      return [p, { darts, scored, best, big }];
    })),
    checkout: game.type === 'cricket' ? null : g.lastTurn.scored,
  });
  saveHistory();
}

function unrecord() {
  const before = history.length;
  history = history.filter((h) => h.id !== app.gameId);
  if (history.length !== before) saveHistory();
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.setup) return { ...defaults(), ...saved, sheet: null, sheetName: null, showHelp: false };
  } catch {}
  return defaults();
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(app)); } catch {}
}

function commit() {
  save();
  render();
}

// ---------- Helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $app = document.getElementById('app');
const $toast = document.getElementById('toast');
let toastTimer;

function toast(msg, kind = '') {
  $toast.textContent = msg;
  $toast.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($toast.className = ''), 1600);
}

function gameTitle(g) {
  if (g.type === 'cricket') return g.cutthroat ? 'Cut-throat Cricket' : 'Cricket';
  return String(g.start);
}

function gameRules(g) {
  if (g.type === 'cricket') return g.cutthroat ? 'Lowest points wins' : 'Highest points wins';
  return [g.doubleIn ? 'Double in' : null, g.doubleOut ? 'Double out' : 'Straight out'].filter(Boolean).join(' · ');
}

// "Player 3" and blanks are seat placeholders, not real names.
const isDefaultName = (name) => !name.trim() || /^player \d+$/i.test(name.trim());

function buildGame(setup) {
  const players = setup.players.map((p, i) => p.trim() || `Player ${i + 1}`);
  if (setup.type === 'cricket') return { type: 'cricket', cutthroat: setup.cutthroat, players };
  return { type: 'x01', start: Number(setup.type), doubleOut: setup.doubleOut, doubleIn: setup.doubleIn, players };
}

// ---------- Actions ----------
const actions = {
  type(v) { app.setup.type = v; commit(); },
  toggle(key) { app.setup[key] = !app.setup[key]; commit(); },
  out(v) { app.setup.doubleOut = v === 'double'; commit(); },
  cricketMode(v) { app.setup.cutthroat = v === 'cutthroat'; commit(); },
  addPlayer() {
    if (app.setup.players.length >= MAX_PLAYERS) return;
    app.setup.players.push('');
    commit();
    // Straight into the new name field, keyboard up, nothing to delete.
    const input = $app.querySelector(`[data-player="${app.setup.players.length - 1}"]`);
    if (input) input.focus();
  },
  addRegular(name) {
    const players = app.setup.players;
    if (players.some((p) => nameKey(p) === nameKey(name))) return;
    // Fill a "Player N" placeholder first, otherwise pull up a new chair.
    const spare = players.findIndex((p) => isDefaultName(p));
    if (spare >= 0) players[spare] = name;
    else if (players.length < MAX_PLAYERS) players.push(name);
    else return toast("The table's full");
    commit();
  },
  removePlayer(i) {
    if (app.setup.players.length <= 1) return;
    app.setup.players.splice(Number(i), 1);
    commit();
  },
  start() {
    app.game = buildGame(app.setup);
    app.setup.players = [...app.game.players];
    notePlayers(app.game.players);
    app.gameId = Date.now();
    app.throws = [];
    app.mult = 1;
    app.screen = 'play';
    commit();
    toast(`${app.game.players[0]} to the oche`);
  },
  mult(v) { app.mult = app.mult === Number(v) ? 1 : Number(v); render(); },
  hit(seg) { throwDart(Number(seg), app.mult); },
  outer() { throwDart(25, 1); },
  bull() { throwDart(25, 2); },
  miss() { throwDart(0, 1); },
  endTurn() {
    const g = replay(app.game, app.throws);
    for (let i = 0; i < g.dartsLeft; i++) app.throws.push({ seg: 0, mult: 1 });
    // Ending a turn on purpose moves straight on: no pause.
    afterThrow(g, false);
  },
  undo() {
    if (!app.throws.length) return;
    if (app.screen === 'results') unrecord();
    app.throws.pop();
    app.mult = 1;
    app.screen = 'play';
    commit();
    play('undo');
    haptic('light');
    toast('Dart taken back');
  },
  rematch() {
    // Same table, next player breaks.
    const players = [...app.game.players];
    players.push(players.shift());
    app.game = { ...app.game, players };
    notePlayers(players);
    app.gameId = Date.now();
    app.throws = [];
    app.mult = 1;
    app.screen = 'play';
    commit();
    toast(`${players[0]} to the oche`);
  },
  newGame() {
    app.screen = 'setup';
    app.game = null;
    app.throws = [];
    commit();
  },
  leaders() {
    app.backTo = app.screen === 'leaders' ? app.backTo : app.screen;
    app.screen = 'leaders';
    commit();
    $app.scrollTop = 0;
  },
  back() {
    app.screen = app.game && app.backTo !== 'setup' ? app.backTo : 'setup';
    commit();
  },
  boardType(v) { app.boardType = v; commit(); },
  clearHistory() {
    if (!confirm('Wipe the whole leaderboard? This can\'t be undone.')) return;
    history = [];
    saveHistory();
    commit();
  },
  settings() {
    app.backTo = 'setup';
    app.screen = 'settings';
    commit();
  },
  pref(key) {
    setPref(key, !prefs[key]);
    if (key === 'sound' && prefs.sound) { unlockAudio(); play('hit'); }
    if (key === 'haptics' && prefs.haptics) haptic('medium');
    render();
  },
  askReset() { app.sheet = 'reset'; render(); },
  resetAll() {
    // Everything this app keeps on the device.
    ['bullseye-club-v1', HISTORY_KEY, SAVED_KEY, HIDDEN_KEY, ROSTER_KEY, 'bullseye-club-prefs'].forEach((k) => {
      try { localStorage.removeItem(k); } catch {}
    });
    location.reload();
  },
  quit() { app.sheet = 'leave'; render(); },
  closeSheet() { app.sheet = null; app.sheetName = null; render(); },
  noop() {},
  removeRegular() {
    const name = app.sheetName;
    app.sheet = null;
    app.sheetName = null;
    if (name && !hiddenRegulars.includes(nameKey(name))) {
      hiddenRegulars.push(nameKey(name));
      storeHidden();
    }
    render();
    if (name) toast(`${name} removed from Regulars`);
  },
  help() { app.showHelp = !app.showHelp; render(); },
  saveForLater() {
    if (!app.game) return;
    saved = putSaved(saved, { id: app.gameId || Date.now(), savedAt: new Date().toISOString(), game: app.game, throws: app.throws });
    storeSaved();
    app.sheet = null;
    actions.newGame();
    toast('Saved for later');
  },
  abandon() {
    app.sheet = null;
    actions.newGame();
  },
  resume(id) {
    const entry = saved.find((s) => String(s.id) === id);
    if (!entry) return;
    // If a game was already in progress (it shouldn't be from setup), keep it safe.
    if (app.game && app.screen === 'play') saved = putSaved(saved, { id: app.gameId, savedAt: new Date().toISOString(), game: app.game, throws: app.throws });
    saved = removeSaved(saved, entry.id);
    storeSaved();
    app.game = entry.game;
    app.throws = entry.throws;
    app.gameId = entry.id;
    app.setup.players = [...entry.game.players];
    notePlayers(entry.game.players);
    app.mult = 1;
    app.screen = 'play';
    commit();
    const g = replay(app.game, app.throws);
    toast(`${app.game.players[g.current]} to the oche`);
  },
  deleteSaved(id) {
    const entry = saved.find((s) => String(s.id) === id);
    if (!entry || !confirm(`Throw out this ${summarize(entry).title} game? It can't be brought back.`)) return;
    saved = removeSaved(saved, entry.id);
    storeSaved();
    commit();
  },
};

function throwDart(seg, mult) {
  const before = replay(app.game, app.throws);
  if (before.winner !== null) return;
  if (seg === 25 && mult === 3) mult = 2;
  app.throws.push({ seg, mult });
  app.mult = 1;
  play(seg ? 'hit' : 'miss');
  haptic('light');
  afterThrow(before);
}

// What the win celebration needs to know about the game that just ended.
function winFacts(g) {
  const game = app.game;
  const cricket = game.type === 'cricket';
  const w = g.winner;
  const others = game.players.map((name, i) => ({ name, i })).filter((p) => p.i !== w);
  let runner = null;
  let runnerScore = null;
  if (others.length) {
    if (cricket) {
      // Best of the rest: highest points (lowest in cut-throat).
      const by = (p) => g.state.points[p.i];
      const best = others.reduce((a, b) => ((game.cutthroat ? by(b) < by(a) : by(b) > by(a)) ? b : a));
      runner = best.name;
      runnerScore = by(best);
    } else {
      const best = others.reduce((a, b) => (g.state.scores[b.i] < g.state.scores[a.i] ? b : a));
      runner = best.name;
      runnerScore = g.state.scores[best.i];
    }
  }
  const lastDart = g.lastTurn.darts[g.lastTurn.darts.length - 1];
  return {
    winner: game.players[w],
    title: gameTitle(game),
    cricket,
    checkout: g.lastTurn.scored,
    finish: lastDart ? dartLabel(lastDart) : '',
    points: cricket ? g.state.points[w] : null,
    runner,
    runnerScore,
  };
}

// After a turn's last dart, the finished turn stays on screen for a moment
// (its darts in the boxes, the thrower still highlighted) before play passes.
// Any tap on the board ends the pause early.
const HOLD_MS = 1000;
let hold = null;
let holdTimer = null;

function startHold(g, before, announce) {
  const t = g.lastTurn;
  hold = { player: t.player, darts: t.darts, scored: t.scored, bust: t.bust, round: before.round, announce };
  clearTimeout(holdTimer);
  holdTimer = setTimeout(endHold, HOLD_MS);
}

function endHold() {
  if (!hold) return;
  const { announce } = hold;
  clearTimeout(holdTimer);
  hold = null;
  if (app.screen !== 'play' || !app.game) return;
  render();
  if (announce) toast(`${app.game.players[replay(app.game, app.throws).current]} to the oche`);
}

function afterThrow(before, pause = true) {
  const g = replay(app.game, app.throws);
  if (g.winner !== null) {
    $toast.className = '';
    recordWin(g);
    app.screen = 'results';
    commit();
    haptic('success');
    celebrate(winFacts(g));
    return;
  }
  const turnOver = g.current !== before.current || g.round !== before.round;
  const last = g.lastTurn;
  const isCricket = app.game.type === 'cricket';
  const special = last && (last.bust || last.scored >= (isCricket ? 9 : 180));
  if (turnOver && pause) startHold(g, before, !special);
  commit();
  if (turnOver) {
    if (last && last.bust) {
      play('bust');
      haptic('error');
      toast('Bust! Back to the bar', 'bad');
    } else if (last && last.scored >= (isCricket ? 9 : 180)) {
      play('big');
      haptic('success');
      confetti(60);
      toast(isCricket ? 'Nine marks! White horse!' : 'One hundred and eighty!', 'big');
    } else if (!pause) {
      toast(`${app.game.players[g.current]} to the oche`);
    }
  }
}

// Press and hold a Regulars chip to remove it. A quick tap still adds them.
const LONG_PRESS_MS = 550;
let pressTimer = null;
let pressStart = null;
let suppressClick = false;

function cancelPress() {
  clearTimeout(pressTimer);
  pressTimer = null;
}

document.addEventListener('pointerdown', unlockAudio, { once: true });

document.addEventListener('pointerdown', (e) => {
  const chip = e.target.closest('.chip[data-act="addRegular"]');
  if (!chip) return;
  pressStart = { x: e.clientX, y: e.clientY };
  cancelPress();
  pressTimer = setTimeout(() => {
    pressTimer = null;
    suppressClick = true;
    app.sheet = 'removeRegular';
    app.sheetName = chip.dataset.v;
    render();
  }, LONG_PRESS_MS);
});
document.addEventListener('pointermove', (e) => {
  if (pressTimer && pressStart && Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10) cancelPress();
});
document.addEventListener('pointerup', cancelPress);
document.addEventListener('pointercancel', cancelPress);
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.chip')) e.preventDefault();
});

document.addEventListener('click', (e) => {
  if (suppressClick) {
    // The click that ends a long press shouldn't also add the player.
    suppressClick = false;
    if (e.target.closest('.chip')) return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (hold && !['mult', 'noop'].includes(el.dataset.act)) endHold();
  if (fn) fn(el.dataset.v);
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-player]');
  if (!el) return;
  app.setup.players[Number(el.dataset.player)] = el.value;
  save();
});

// Return/Done closes the keyboard.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('[data-player]')) e.target.blur();
});

// A seat still called "Player 2" (from an older version, or a finished game
// with an unnamed seat) empties when tapped, so you can type straight away.
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!el.matches('[data-player]')) return;
  if (isDefaultName(el.value)) {
    el.value = '';
    app.setup.players[Number(el.dataset.player)] = '';
    save();
  }
});

// ---------- Screen fit (iPhone Home Screen app) ----------
// Some iPhones give a Home Screen app a page that stops short of the bottom of
// the screen, leaving a blank strip under the app, while still asking for room
// above the home-swipe line. Measure the strip and stretch the app down over
// it (never by more than that room, so nothing tappable can end up off screen).
const screenInfo = { gap: 0, fill: 0, safeTop: 0, safeBottom: 0 };

function safeArea() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const out = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
  probe.remove();
  return out;
}

function fitScreen() {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const portrait = window.innerHeight >= window.innerWidth;
  const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const safe = safeArea();
  const gap = standalone ? Math.max(0, Math.round(screenH - window.innerHeight)) : 0;
  const fill = Math.min(gap, safe.bottom);
  Object.assign(screenInfo, { gap, fill, safeTop: safe.top, safeBottom: safe.bottom });
  document.documentElement.style.setProperty('--below', fill + 'px');
}
fitScreen();
window.addEventListener('resize', () => { if (!document.body.classList.contains('kb-open')) fitScreen(); });
window.addEventListener('orientationchange', () => setTimeout(fitScreen, 300));

// ---------- Keyboard ----------
// iPhone doesn't shrink the page when the keyboard opens; it slides the whole
// page up, which can leave the name box under the keyboard. So while a name is
// being typed, the app is sized to the space above the keyboard and the box is
// scrolled to the middle of it.
function fitToKeyboard() {
  const vv = window.visualViewport;
  const el = document.activeElement;
  const typing = !!el?.matches?.('[data-player]');
  const kbOpen = typing && !!vv && window.innerHeight - vv.height > 120;
  const root = document.documentElement;
  document.body.classList.toggle('kb-open', kbOpen);
  if (kbOpen) {
    root.style.setProperty('--vvh', Math.round(vv.height) + 'px');
    window.scrollTo(0, 0);
  } else {
    root.style.removeProperty('--vvh');
  }
  if (typing) centerField(el);
}

function centerField(el) {
  const box = el.closest('section');
  if (!box) return;
  const b = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  box.scrollTop += r.top + r.height / 2 - (b.top + b.height / 2);
}

let fitTimer;
function fitSoon() {
  // Run now and again once the keyboard has finished sliding in.
  fitToKeyboard();
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fitToKeyboard, 350);
}
window.visualViewport?.addEventListener('resize', fitSoon);
window.visualViewport?.addEventListener('scroll', () => {
  if (document.body.classList.contains('kb-open') && window.scrollY) window.scrollTo(0, 0);
});
document.addEventListener('focusin', (e) => { if (e.target.matches('[data-player]')) fitSoon(); });
// Focus may be moving to the next name box, so check after it lands.
document.addEventListener('focusout', () => setTimeout(fitSoon, 50));

// ---------- Rendering ----------
function render() {
  // Keep the page where it was scrolled to (e.g. when a warning opens over it).
  const scroller = $app.querySelector('section');
  const keep = scroller && $app.className === 'screen-' + app.screen ? scroller.scrollTop : 0;

  let html;
  if (app.screen === 'play' && app.game) html = renderPlay();
  else if (app.screen === 'results' && app.game) html = renderResults();
  else if (app.screen === 'leaders') html = renderLeaders();
  else if (app.screen === 'settings') html = renderSettings();
  else html = renderSetup();
  if (app.sheet === 'reset' && app.screen === 'settings') html += renderResetSheet();
  if (app.sheet === 'leave' && app.screen === 'play') html += renderLeaveSheet();
  if (app.sheet === 'removeRegular' && app.screen !== 'play') html += renderRemoveRegularSheet();

  if (app.screen !== 'results') dismissCelebration();
  $app.innerHTML = html;
  $app.className = 'screen-' + app.screen;
  const section = $app.querySelector('section');
  if (section && keep) section.scrollTop = keep;
  keepAwake(app.screen === 'play');
}

const fan = `<div class="fan" aria-hidden="true"><span></span><svg viewBox="0 0 40 16"><path d="M20 15 L4 3 M20 15 L12 1 M20 15 L20 0 M20 15 L28 1 M20 15 L36 3" /><circle cx="20" cy="15" r="1.6"/></svg><span></span></div>`;

const TROPHY = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v10c0 10-6 18-14 18S18 28 18 18z"/><path d="M18 12H8c0 8 4 13 11 14M46 12h10c0 8-4 13-11 14M32 36v10M22 56h20l-2-10H24z"/></svg>`;

const GEAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>`;

// Says "Home" when it goes to the setup screen, "Back" when it returns to a finished game.
function backButton() {
  const label = app.game && app.backTo === 'results' ? 'Back' : 'Home';
  return `<button class="nav-btn" data-act="back">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L8 12 L15 19"/></svg>${label}
  </button>`;
}

// left: 'quit' | 'back' | 'home' | 'settings' | null; right: show the leaderboard button.
function header(title, sub, left = null, right = false) {
  return `<header class="marquee${left === 'back' || left === 'home' ? ' has-nav' : ''}">
    ${left === 'quit' ? `<button class="menu-btn" data-act="quit" aria-label="Leave game">✕</button>` : ''}
    ${left === 'back' ? backButton() : ''}
    ${left === 'home' ? `<button class="nav-btn" data-act="newGame">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L8 12 L15 19"/></svg>Home
    </button>` : ''}
    ${left === 'settings' ? `<button class="menu-btn" data-act="settings" aria-label="Settings">${GEAR}</button>` : ''}
    ${right ? `<button class="menu-btn right" data-act="leaders" aria-label="Leaderboard">${TROPHY}</button>` : ''}
    <h1>${esc(title)}</h1>
    ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
  </header>`;
}

function renderLeaveSheet() {
  return `<div class="sheet-backdrop" data-act="closeSheet">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Leave game" data-act="noop">
      <h2>Step away from the oche?</h2>
      <p>Save it and pick up where you left off, or abandon it for good.</p>
      <button class="cta" data-act="saveForLater">Save for later</button>
      <button class="ghost danger" data-act="abandon">Abandon game</button>
      <button class="ghost" data-act="closeSheet">Keep playing</button>
    </div>
  </div>`;
}

function renderRemoveRegularSheet() {
  const name = esc(app.sheetName || '');
  return `<div class="sheet-backdrop" data-act="closeSheet">
    <div class="sheet" role="alertdialog" aria-modal="true" aria-label="Remove ${name} from Regulars" data-act="noop">
      <h2>Remove ${name}?</h2>
      <p>${name} will be taken off the Regulars list. Their wins and games stay on the leaderboard, and they’ll come back to the list if they play again.</p>
      <button class="cta danger" data-act="removeRegular">Remove ${name}</button>
      <button class="ghost" data-act="closeSheet">Cancel</button>
    </div>
  </div>`;
}

function renderResetSheet() {
  return `<div class="sheet-backdrop" data-act="closeSheet">
    <div class="sheet" role="alertdialog" aria-modal="true" aria-label="Erase all data" data-act="noop">
      <h2>Erase everything?</h2>
      <p>This deletes every game, the leaderboard, saved games, regulars and settings from this phone. It can’t be undone.</p>
      <button class="cta danger" data-act="resetAll">Erase everything</button>
      <button class="ghost" data-act="closeSheet">Cancel</button>
    </div>
  </div>`;
}

function toggleRow(key, label, note, available = true) {
  const on = !!prefs[key];
  return `<div class="setting">
    <div class="setting-text">
      <span class="setting-label">${label}</span>
      <span class="setting-note">${available ? note : 'Works in the App Store version of the app.'}</span>
    </div>
    <button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${label}" data-act="pref" data-v="${key}"><i></i></button>
  </div>`;
}

function renderSettings() {
  return `${header('Settings', 'House rules', 'back')}
  <section class="settings">
    <h2>Feel</h2>
    <div class="setting-group">
      ${toggleRow('sound', 'Sound effects', 'A thud for each dart, a buzzer on a bust and a fanfare for the winner.')}
      ${toggleRow('haptics', 'Vibration', 'A tap you can feel with each dart, and a buzz on a bust or a win.', canVibrate())}
      ${toggleRow('awake', 'Keep screen awake', 'Stops the phone going to sleep while a game is on.', canKeepAwake())}
    </div>
    ${fan}
    <h2>Your privacy</h2>
    <p class="about">Everything stays on this phone: names, scores, the leaderboard and saved games. The Bullseye Club has no accounts, no ads and no tracking, and it doesn’t send anything anywhere.</p>
    <p class="links"><a href="privacy.html">Privacy policy</a> · <a href="support.html">Help and support</a> · <a href="https://github.com/lowgravityday/bullseye-club-support/issues/new/choose" target="_blank" rel="noopener">Report a bug</a></p>
    ${fan}
    <h2>About</h2>
    <p class="about">The Bullseye Club, version ${APP_VERSION}. A scorekeeper for 301, 501 and cricket, for one to four players.</p>
    <p class="screen-info">Screen ${screen.width}×${screen.height} · page ${window.innerWidth}×${window.innerHeight} · edges ${screenInfo.safeTop}/${screenInfo.safeBottom} · gap ${screenInfo.gap} · fill ${screenInfo.fill}</p>
    <button class="ghost danger erase" data-act="askReset">Erase all data</button>
  </section>`;
}

function renderSavedList() {
  if (!saved.length) return '';
  const cards = saved
    .map((entry) => {
      const s = summarize(entry);
      const when = new Date(entry.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return `<div class="saved-card">
        <button class="resume" data-act="resume" data-v="${entry.id}">
          <span class="top"><b>${esc(s.title)}</b> · Round ${s.round} · ${when}</span>
          <span class="scores">${s.scores.map((p) => `${esc(p.name)} <i>${esc(p.value)}</i>`).join(' · ')}</span>
          <span class="go">Resume — ${esc(s.up)} to throw ›</span>
        </button>
        <button class="del" data-act="deleteSaved" data-v="${entry.id}" aria-label="Delete saved ${esc(s.title)} game">✕</button>
      </div>`;
    })
    .join('');
  return `<h2>Unfinished games</h2><div class="saved">${cards}</div>${fan}`;
}

function seg(name, options, value) {
  return `<div class="segmented" role="group">${options
    .map(([v, label]) => `<button class="${v === value ? 'on' : ''}" data-act="${name}" data-v="${v}" aria-pressed="${v === value}">${label}</button>`)
    .join('')}</div>`;
}

const hint = (text) => (app.showHelp ? `<p class="hint-text">${text}</p>` : '');

function renderSetup() {
  const s = app.setup;
  const isX01 = s.type !== 'cricket';
  const players = s.players
    .map((name, i) => `<div class="player-row">
        <span class="num">${i + 1}</span>
        <input data-player="${i}" value="${isDefaultName(name) ? '' : esc(name)}" placeholder="Player ${i + 1}" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Player ${i + 1} name">
        ${s.players.length > 1 ? `<button class="remove" data-act="removePlayer" data-v="${i}" aria-label="Remove player ${i + 1}">✕</button>` : ''}
      </div>`)
    .join('');

  const inGame = new Set(s.players.map(nameKey));
  const hidden = new Set(hiddenRegulars);
  const regs = regularsFrom(roster, history)
    .filter((n) => !inGame.has(nameKey(n)) && !hidden.has(nameKey(n)))
    .slice(0, 8);
  const regChips = regs.length
    ? `<div class="regulars"><span class="lbl">Regulars <small>· hold a name to remove it</small></span>${regs
        .map((n) => `<button class="chip" data-act="addRegular" data-v="${esc(n)}">+ ${esc(n)}</button>`)
        .join('')}</div>`
    : '';

  return `${header('The Bullseye Club', 'Darts · Est. 1923', 'settings', true)}
  <section class="setup">
    ${renderSavedList()}
    <div class="heading-row">
      <h2>Choose your game</h2>
      <button class="help-btn ${app.showHelp ? 'on' : ''}" data-act="help" aria-expanded="${app.showHelp}">ⓘ ${app.showHelp ? 'Hide help' : 'How to play'}</button>
    </div>
    <div class="game-pick">
      ${['301', '501', 'cricket'].map((t) => `<button class="${s.type === t ? 'on' : ''}" data-act="type" data-v="${t}">${t === 'cricket' ? 'Cricket' : t}</button>`).join('')}
    </div>
    ${app.showHelp ? `<div class="howto">
      <h3>${HOW_TO_PLAY[s.type].title}</h3>
      <p>${HOW_TO_PLAY[s.type].text}</p>
    </div>` : ''}
    ${isX01
      ? `${seg('out', [['straight', 'Straight out'], ['double', 'Double out']], s.doubleOut ? 'double' : 'straight')}
         ${hint(OPTION_HINTS[s.doubleOut ? 'double' : 'straight'])}
         <label class="check"><input type="checkbox" ${s.doubleIn ? 'checked' : ''} data-act="toggle" data-v="doubleIn"> Double in</label>
         ${hint(OPTION_HINTS.doubleIn)}`
      : `${seg('cricketMode', [['standard', 'Standard'], ['cutthroat', 'Cut-throat']], s.cutthroat ? 'cutthroat' : 'standard')}
         ${hint(OPTION_HINTS[s.cutthroat ? 'cutthroat' : 'standard'])}`}
    ${fan}
    <h2>The players</h2>
    <div class="players">${players}</div>
    ${s.players.length < MAX_PLAYERS ? `<button class="add" data-act="addPlayer">+ Pull up a chair</button>` : ''}
    ${regChips}
  </section>
  <footer class="setup-foot"><button class="cta" data-act="start">Rack ’em up</button></footer>`;
}

function playerCards(g, game, valueFn, subFn) {
  return `<div class="cards n${game.players.length}">${game.players
    .map((name, i) => `<div class="card ${i === g.current ? 'active' : ''}">
        <div class="name">${esc(name)}</div>
        <div class="val">${valueFn(i)}</div>
        <div class="mini">${subFn(i)}</div>
      </div>`)
    .join('')}</div>`;
}

function dartSlots(g) {
  const slots = [];
  for (let i = 0; i < DARTS_PER_TURN; i++) {
    const d = g.turnDarts[i];
    slots.push(d ? `<span class="slot filled">${dartLabel(d)}</span>` : `<span class="slot"></span>`);
  }
  return slots.join('');
}

function lastTurnLine(g, game) {
  const t = g.lastTurn;
  if (!t) return '&nbsp;';
  const darts = t.darts.map(dartLabel).join(' · ');
  const tail = t.bust ? '<b class="bust">Bust</b>' : `<b>${t.scored}${game.type === 'cricket' ? ' marks' : ''}</b>`;
  return `Last: ${esc(game.players[t.player])} — ${darts} — ${tail}`;
}

function modifierRow() {
  return `<div class="mods">${[[1, 'Single'], [2, 'Double'], [3, 'Triple']]
    .map(([v, l]) => `<button class="${app.mult === v ? 'on' : ''}" data-act="mult" data-v="${v}" aria-pressed="${app.mult === v}">${l}</button>`)
    .join('')}</div>`;
}

function avg(st) {
  return st.darts ? ((st.scored / st.darts) * 3).toFixed(1) : '–';
}

function renderPlay() {
  const game = app.game;
  let g = replay(game, app.throws);
  // During the pause, show the turn that just finished, not the next one.
  if (hold) g = { ...g, current: hold.player, turnDarts: hold.darts, round: hold.round, dartsLeft: 0, held: hold };
  return game.type === 'cricket' ? renderCricket(game, g) : renderX01(game, g);
}

function renderX01(game, g) {
  const scores = g.state.scores;
  const remaining = scores[g.current];
  const opened = g.state.opened[g.current];
  const hint = opened ? checkout(remaining, g.dartsLeft, game.doubleOut) : null;
  const hintText = g.held ? (g.held.bust ? 'Bust' : `Scored ${g.held.scored}`) : !opened ? 'Needs a double to start' : hint ? `Out: ${hint.join(' · ')}` : remaining <= (game.doubleOut ? 170 : 180) ? 'No out this turn' : '&nbsp;';

  const nums = Array.from({ length: 20 }, (_, i) => `<button class="key" data-act="hit" data-v="${i + 1}">${i + 1}</button>`).join('');

  return `${header(gameTitle(game), `Round ${g.round} · ${gameRules(game)}`, 'quit')}
  <section class="play x01">
    ${playerCards(g, game, (i) => scores[i], (i) => `Avg ${avg(g.stats[i])}`)}
    <div class="up">
      <div class="who">${esc(game.players[g.current])} ${g.held ? 'threw' : 'to throw'}</div>
      <div class="big">${remaining}</div>
      <div class="hint">${hintText}</div>
    </div>
    <div class="turn">
      ${dartSlots(g)}
      <button class="end" data-act="endTurn">Next ›</button>
    </div>
    <div class="last">${lastTurnLine(g, game)}</div>
    <div class="pad">
      ${modifierRow()}
      <div class="keys">${nums}</div>
      <div class="row4">
        <button class="key" data-act="outer">25</button>
        <button class="key" data-act="bull">Bull</button>
        <button class="key" data-act="miss">Miss</button>
        <button class="key undo" data-act="undo">↶ Undo</button>
      </div>
    </div>
  </section>`;
}

const MARK_SVG = [
  '',
  '<svg viewBox="0 0 24 24"><path d="M6 19 L18 5"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M6 19 L18 5 M6 5 L18 19"/></svg>',
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7 17 L17 7 M7 7 L17 17"/></svg>',
];

function renderCricket(game, g) {
  const { marks, points } = g.state;
  const n = game.players.length;
  const cols = `style="grid-template-columns: 64px repeat(${n}, minmax(0, 1fr))"`;

  const head = `<div class="crow head" ${cols}><span></span>${game.players
    .map((p, i) => `<span class="pname ${i === g.current ? 'active' : ''}">${esc(p)}<b>${points[i]}</b></span>`)
    .join('')}</div>`;

  const rows = TARGETS.map((t) => {
    const dead = marks.every((m) => m[t] >= 3);
    return `<div class="crow ${dead ? 'dead' : ''}" ${cols}>
      <button class="target" data-act="hit" data-v="${t}">${t === 25 ? 'Bull' : t}</button>
      ${marks.map((m, i) => `<span class="mark ${i === g.current ? 'active' : ''}">${MARK_SVG[m[t]]}</span>`).join('')}
    </div>`;
  }).join('');

  return `${header(gameTitle(game), `Round ${g.round} · ${gameRules(game)}`, 'quit')}
  <section class="play cricket">
    <div class="board">${head}${rows}</div>
    <div class="up small">
      <div class="who">${g.held
        ? `${esc(game.players[g.current])} — ${g.held.scored} mark${g.held.scored === 1 ? '' : 's'}`
        : `${esc(game.players[g.current])} to throw`}</div>
    </div>
    <div class="turn">
      ${dartSlots(g)}
      <button class="end" data-act="endTurn">Next ›</button>
    </div>
    <div class="last">${lastTurnLine(g, game)}</div>
    <div class="pad">
      ${modifierRow()}
      <div class="row2">
        <button class="key" data-act="miss">Miss</button>
        <button class="key undo" data-act="undo">↶ Undo</button>
      </div>
    </div>
  </section>`;
}

function renderResults() {
  const game = app.game;
  const g = replay(game, app.throws);
  const winner = game.players[g.winner];
  const isCricket = game.type === 'cricket';

  const rows = game.players
    .map((p, i) => {
      const st = g.stats[i];
      const main = isCricket ? g.state.points[i] : g.state.scores[i];
      const closed = isCricket ? TARGETS.filter((t) => g.state.marks[i][t] >= 3).length + '/7' : st.darts;
      return `<tr class="${i === g.winner ? 'win' : ''}"><td>${esc(p)}</td><td>${main}</td><td>${avg(st)}</td><td>${closed}</td></tr>`;
    })
    .join('');

  return `${header('Last Call', gameTitle(game), 'home', true)}
  <section class="results">
    <div class="trophy">${TROPHY}</div>
    <p class="kicker">The winner is</p>
    <h2 class="winner">${esc(winner)}</h2>
    <p class="toast-line">Drinks are on the house.</p>
    ${fan}
    <table class="stats">
      <thead><tr><th>Player</th><th>${isCricket ? 'Points' : 'Left'}</th><th>${isCricket ? 'MPR' : 'Avg'}</th><th>${isCricket ? 'Closed' : 'Darts'}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="spacer"></div>
    <button class="cta" data-act="rematch">Rematch</button>
    <div class="row2">
      <button class="ghost" data-act="newGame">New game</button>
      <button class="ghost" data-act="undo">↶ Undo last dart</button>
    </div>
  </section>`;
}

const BOARD_TYPES = [['all', 'All'], ['301', '301'], ['501', '501'], ['cricket', 'Cricket']];
const TYPE_NAMES = { 301: '301', 501: '501', cricket: 'Cricket' };

function renderLeaders() {
  const games = filterGames(history, app.boardType);
  const table = standings(games);
  const rivals = headToHead(games);
  const recent = games.slice(-8).reverse();
  const bests = personalBests(games);
  const f1 = (n) => (n == null ? '–' : n.toFixed(1));
  const dash = (n) => (n ? n : '–');
  const showX01 = app.boardType !== 'cricket';
  const showCricket = app.boardType === 'cricket' || app.boardType === 'all';
  const cols = [
    ...(showX01 ? [['Avg', (r) => f1(r.avg)], ['180s', (r) => dash(r.tons180)], ['Best out', (r) => dash(r.bestOut)]] : []),
    ...(showCricket ? [['MPR', (r) => f1(r.mpr)]] : []),
    ...(app.boardType === 'cricket' ? [['Best rnd', (r) => dash(r.bestMarks)], ['9-mark', (r) => dash(r.nines)]] : []),
  ];
  const bestsHtml = bests.length
    ? `${fan}
      <h2>Personal bests</h2>
      <table class="stats bests">
        <thead><tr><th>Player</th>${cols.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${bests.map((r) => `<tr><td>${esc(r.name)}</td>${cols.map(([, f]) => `<td>${f(r)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      <p class="table-note">Avg is points per three darts; MPR is cricket marks per round.</p>`
    : '';

  const body = !games.length
    ? `<div class="empty">
        <p class="kicker">Nothing chalked up yet</p>
        <p>Finish a game with two or more players and the result goes on the board here.</p>
      </div>`
    : `<h2>Standings</h2>
      <table class="stats standings">
        <thead><tr><th></th><th>Player</th><th>Wins</th><th>Played</th><th>Win %</th></tr></thead>
        <tbody>${table
          .map((r, i) => `<tr class="${i === 0 ? 'win' : ''}">
            <td class="rank">${i + 1}</td><td>${esc(r.name)}</td><td>${r.wins}</td><td>${r.played}</td><td>${Math.round(r.rate * 100)}%</td>
          </tr>`)
          .join('')}</tbody>
      </table>
      ${bestsHtml}
      ${fan}
      <h2>Head to head</h2>
      <div class="rivals">${rivals
        .map((r) => {
          const total = r.aWins + r.bWins;
          const pct = Math.round((r.aWins / total) * 100);
          return `<div class="rival">
            <div class="names">
              <span class="${r.aWins > r.bWins ? 'lead' : ''}">${esc(r.a)}</span>
              <b>${r.aWins} – ${r.bWins}</b>
              <span class="${r.bWins > r.aWins ? 'lead' : ''}">${esc(r.b)}</span>
            </div>
            <div class="bar"><i style="width:${pct}%"></i></div>
          </div>`;
        })
        .join('')}</div>
      ${fan}
      <h2>Recent games</h2>
      <ul class="recent">${recent
        .map((g) => `<li>
          <span class="when">${new Date(g.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          <span class="what">${TYPE_NAMES[g.type]}</span>
          <span class="who"><b>${esc(g.winner)}</b> beat ${esc(g.players.filter((p) => nameKey(p) !== nameKey(g.winner)).join(', '))}</span>
        </li>`)
        .join('')}</ul>
      <button class="ghost clear" data-act="clearHistory">Wipe the board</button>`;

  return `${header('Leaderboard', 'The house records', 'back')}
  <section class="leaders">
    <div class="segmented">${BOARD_TYPES.map(([v, l]) => `<button class="${app.boardType === v ? 'on' : ''}" data-act="boardType" data-v="${v}" aria-pressed="${app.boardType === v}">${l}</button>`).join('')}</div>
    ${body}
  </section>`;
}

render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
