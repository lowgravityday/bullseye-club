// Sound, vibration and keep-awake, each with an on/off setting.
//
// Sounds are synthesized with Web Audio (no audio files to license or load).
// Vibration goes to the native iPhone wrapper when there is one
// (window.webkit.messageHandlers.haptic), or navigator.vibrate on Android;
// Safari on iPhone has no vibration for web pages, so there it's a no-op.

const PREFS_KEY = 'bullseye-club-prefs';

export const prefs = { sound: true, haptics: true, awake: true, ...loadPrefs() };

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY));
    if (p && typeof p === 'object') return p;
  } catch {}
  return {};
}

export function setPref(key, value) {
  prefs[key] = value;
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
  if (key === 'awake') value ? keepAwake(lastAwakeWanted) : releaseAwake();
}

// ---------- Sound ----------
let ctx = null;

// iPhone only allows audio after a tap, so the context is created/resumed on the first one.
export function unlockAudio() {
  if (!prefs.sound) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}

function tone(freq, start, dur, { type = 'sine', gain = 0.2, slideTo = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function thud(start, { gain = 0.35, cutoff = 900 } = {}) {
  const len = Math.floor(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(start);
  tone(140, start, 0.09, { gain: gain * 0.6, slideTo: 70 });
}

// Filtered noise: the basis of pops, rustles, rattles and clicks.
function noise(start, dur, { gain = 0.2, type = 'bandpass', freq = 1000, q = 1, decay = 2 } = {}) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(start);
}

const SOUNDS = {
  hit: (t) => thud(t),
  miss: (t) => thud(t, { gain: 0.15, cutoff: 400 }),
  undo: (t) => tone(660, t, 0.06, { type: 'triangle', gain: 0.08, slideTo: 440 }),
  bust: (t) => {
    tone(220, t, 0.22, { type: 'square', gain: 0.07, slideTo: 180 });
    tone(165, t + 0.24, 0.35, { type: 'square', gain: 0.07, slideTo: 110 });
  },
  big: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.35, { type: 'triangle', gain: 0.12 })),
  // Newspaper spinning in, then landing on the table.
  whoosh: (t) => noise(t, 0.9, { gain: 0.12, type: 'bandpass', freq: 700, q: 0.7, decay: 0.6 }),
  paper: (t) => {
    thud(t, { gain: 0.4, cutoff: 600 });
    noise(t, 0.25, { gain: 0.18, type: 'highpass', freq: 2500, decay: 3 });
  },
  // Champagne cork, then two glasses touching.
  pop: (t) => {
    noise(t, 0.06, { gain: 0.5, type: 'bandpass', freq: 1400, q: 2, decay: 4 });
    tone(520, t, 0.08, { type: 'sine', gain: 0.18, slideTo: 260 });
    noise(t + 0.08, 0.7, { gain: 0.05, type: 'highpass', freq: 5000, decay: 1 });
  },
  clink: (t) => {
    [2637, 3520, 4186].forEach((f) => tone(f, t, 0.9, { type: 'sine', gain: 0.05 }));
    [2793, 3729].forEach((f) => tone(f, t + 0.012, 0.7, { type: 'sine', gain: 0.035 }));
  },
  // Film projector: a run of soft clicks.
  rattle: (t) => {
    for (let i = 0; i < 44; i++) noise(t + i * 0.075, 0.025, { gain: 0.09, type: 'bandpass', freq: 1800 + Math.random() * 600, q: 3, decay: 3 });
  },
  // Poker chips landing on each other.
  clatter: (t) => {
    for (let i = 0; i < 4; i++) {
      const at = t + Math.random() * 0.12;
      noise(at, 0.03, { gain: 0.14, type: 'bandpass', freq: 3200 + Math.random() * 1500, q: 6, decay: 4 });
      tone(2400 + Math.random() * 1200, at, 0.05, { type: 'triangle', gain: 0.02 });
    }
  },
  win: (t) => {
    [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.12, 0.3, { type: 'triangle', gain: 0.13 }));
    [523, 659, 784, 1047].forEach((f) => tone(f, t + 0.55, 0.9, { type: 'triangle', gain: 0.07 }));
  },
};

export function play(name) {
  if (!prefs.sound || !SOUNDS[name]) return;
  unlockAudio();
  if (!ctx) return;
  try { SOUNDS[name](ctx.currentTime + 0.01); } catch {}
}

// ---------- Vibration ----------
const PATTERNS = { light: 10, medium: 25, heavy: [30, 40, 30], success: [15, 60, 15, 60, 40], error: [60, 50, 60] };

export function haptic(kind = 'light') {
  if (!prefs.haptics) return;
  try {
    const native = window.webkit?.messageHandlers?.haptic;
    if (native) return native.postMessage(kind);
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(PATTERNS[kind] ?? 10);
  } catch {}
}

export const canVibrate = () => !!(window.webkit?.messageHandlers?.haptic || navigator.vibrate);

// ---------- Keep the screen awake during a game ----------
let wakeLock = null;
let lastAwakeWanted = false;

export async function keepAwake(wanted) {
  lastAwakeWanted = wanted;
  if (!wanted || !prefs.awake) return releaseAwake();
  try {
    const native = window.webkit?.messageHandlers?.keepAwake;
    if (native) return native.postMessage(true);
    if (!wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    }
  } catch {}
}

function releaseAwake() {
  try {
    window.webkit?.messageHandlers?.keepAwake?.postMessage(false);
    wakeLock?.release();
  } catch {}
  wakeLock = null;
}

// The browser drops the lock when the app goes to the background; take it back on return.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && lastAwakeWanted) keepAwake(true);
});

export const canKeepAwake = () => !!(window.webkit?.messageHandlers?.keepAwake || 'wakeLock' in navigator);

// ---------- Confetti ----------
const COLORS = ['#c9a24a', '#e6c46a', '#f3e6c4', '#7a1f1f', '#9a2a2a'];

export function confetti(count = 70) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = COLORS[i % COLORS.length];
    p.style.animationDelay = Math.random() * 0.5 + 's';
    p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
    p.style.setProperty('--drift', (Math.random() * 120 - 60).toFixed(0) + 'px');
    p.style.setProperty('--spin', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3400);
}
