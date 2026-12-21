// Win celebrations in a 1920s style. One is dealt at random for each win, like
// a shuffled deck: every effect appears once before any repeats, and never the
// same one twice in a row. Everything is drawn with HTML/CSS/SVG (no images).
//
// facts: { winner, title, cricket, checkout, finish, runner, runnerScore, points }

import { play } from './feedback.js';

const DECK_KEY = 'bullseye-club-celebrations';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rand = (a, b) => a + Math.random() * (b - a);
const later = (ms, fn) => setTimeout(fn, ms);

// ---------- 1. "Extra! Extra!" newspaper ----------
const BOARD_SVG = `<svg viewBox="-50 -50 100 100" aria-hidden="true">
  <circle r="48" fill="#2b2b2b"/><circle r="40" fill="#d9d2bf"/><circle r="30" fill="#2b2b2b"/>
  <circle r="20" fill="#d9d2bf"/><circle r="10" fill="#2b2b2b"/><circle r="4" fill="#d9d2bf"/>
  <path d="M-48 0H48M0 -48V48M-34 -34L34 34M34 -34L-34 34" stroke="#888" stroke-width="0.8"/>
  <path d="M6 -2 L40 -26" stroke="#111" stroke-width="2.4"/><path d="M38 -28l8 -4 -2 8z" fill="#111"/>
</svg>`;

function newspaper(layer, f) {
  const W = esc(f.winner.toUpperCase());
  const headline = pick([`${W} TAKES THE CLUB!`, `${W} CLEANS UP!`, `${W} STEALS THE SHOW!`, `${W} WINS BIG AT THE OCHE!`]);
  const deck = f.cricket
    ? `Closes the board with ${f.points} points${f.runner ? `; ${esc(f.runner)} finishes on ${f.runnerScore}` : ''}.`
    : `Checks out ${f.checkout} on ${esc(f.finish)}${f.runner ? `; ${esc(f.runner)} left stranded on ${f.runnerScore}` : ''}.`;
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  layer.innerHTML = `<div class="paper">
    <div class="masthead"><span>Extra!</span><b>The Bullseye Gazette</b><span>Two cents</span></div>
    <div class="dateline">${date} · Late edition</div>
    <h2>${headline}</h2>
    <p class="deck">${deck}</p>
    <div class="cols"><div class="photo">${BOARD_SVG}</div><div class="lines">${'<i></i>'.repeat(9)}</div></div>
  </div>`;
  layer.querySelector('.paper').animate(
    [
      { transform: 'scale(0.04) rotate(0deg)', opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: 'scale(1.06) rotate(-1080deg)', offset: 0.85 },
      { transform: 'scale(1) rotate(-1083deg)', opacity: 1 },
    ],
    { duration: 1100, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'forwards' },
  );
  play('whoosh');
  later(950, () => play('paper'));
  return 4200;
}

// ---------- 2. Art Deco sunburst ----------
function sunburst(layer, f) {
  const rays = 28;
  const step = 360 / rays;
  const poly = Array.from({ length: rays }, (_, i) => {
    const a1 = ((i * step - step / 4) * Math.PI) / 180;
    const a2 = ((i * step + step / 4) * Math.PI) / 180;
    const r = 160;
    return `<polygon points="0,0 ${(r * Math.cos(a1)).toFixed(1)},${(r * Math.sin(a1)).toFixed(1)} ${(r * Math.cos(a2)).toFixed(1)},${(r * Math.sin(a2)).toFixed(1)}" class="${i % 2 ? 'ray-b' : 'ray-a'}"/>`;
  }).join('');
  layer.innerHTML = `<svg class="rays" viewBox="-160 -160 320 320" aria-hidden="true">${poly}
      <circle r="30" class="halo"/><circle r="27" class="ring"/></svg>
    <div class="cel-card"><span class="kicker">Champion</span><b>${esc(f.winner)}</b><span class="sub">${esc(f.title)}</span></div>`;
  layer.querySelector('.rays').animate(
    [{ transform: 'scale(0.2) rotate(0deg)', opacity: 0 }, { transform: 'scale(1) rotate(25deg)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.08) rotate(70deg)', opacity: 1 }],
    { duration: 4000, easing: 'ease-out', fill: 'forwards' },
  );
  layer.querySelector('.cel-card').animate(
    [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }],
    { duration: 700, delay: 250, easing: 'ease-out', fill: 'both' },
  );
  play('win');
  return 4000;
}

// ---------- 3. Theatre marquee lights ----------
function marquee(layer, f) {
  const w = Math.min(window.innerWidth * 0.86, 330);
  const h = 190;
  const gap = 22;
  const bulbs = [];
  const along = (x1, y1, x2, y2) => {
    const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / gap);
    for (let i = 0; i < n; i++) bulbs.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const m = 11;
  along(m, m, w - m, m);
  along(w - m, m, w - m, h - m);
  along(w - m, h - m, m, h - m);
  along(m, h - m, m, m);
  layer.innerHTML = `<div class="sign" style="width:${w}px;height:${h}px">
    ${bulbs.map(([x, y], i) => `<i style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;animation-delay:${(i % 3) * 0.18}s"></i>`).join('')}
    <div class="sign-text"><span class="kicker">Tonight’s champion</span><b>${esc(f.winner)}</b><span class="sub">${esc(f.title)} · The Bullseye Club</span></div>
  </div>`;
  layer.querySelector('.sign').animate(
    [{ transform: 'translateY(-120vh)' }, { transform: 'translateY(12px)', offset: 0.75 }, { transform: 'translateY(-4px)', offset: 0.9 }, { transform: 'translateY(0)' }],
    { duration: 900, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' },
  );
  play('win');
  return 4200;
}

// ---------- 4. Champagne toast ----------
const COUPE = `<svg viewBox="0 0 60 72" aria-hidden="true">
  <path d="M4 10 Q30 12 56 10 Q54 30 30 32 Q6 30 4 10 Z" class="fizz"/>
  <path d="M3 8 H57 Q55 32 30 34 Q5 32 3 8 Z" class="glass"/>
  <path d="M30 34 V62 M17 66 Q30 60 43 66" class="glass"/>
</svg>`;

function champagne(layer, f) {
  const bubbles = Array.from({ length: 46 }, () => {
    const s = rand(5, 14).toFixed(0);
    return `<i style="left:${rand(2, 98).toFixed(1)}%;width:${s}px;height:${s}px;animation-delay:${rand(0, 1.8).toFixed(2)}s;animation-duration:${rand(2.2, 3.6).toFixed(2)}s"></i>`;
  }).join('');
  layer.innerHTML = `<div class="bubbles">${bubbles}</div>
    <div class="toast-stage">
      <div class="glasses"><span class="g left">${COUPE}</span><span class="g right">${COUPE}</span></div>
      <div class="cel-card"><span class="kicker">A toast to</span><b>${esc(f.winner)}</b><span class="sub">Drinks are on the house</span></div>
    </div>`;
  const left = layer.querySelector('.g.left');
  const right = layer.querySelector('.g.right');
  const meet = { duration: 750, easing: 'cubic-bezier(.4,1.4,.6,1)', fill: 'forwards', delay: 250 };
  left.animate([{ transform: 'translateX(-160px) rotate(-8deg)' }, { transform: 'translateX(-4px) rotate(14deg)' }], meet);
  right.animate([{ transform: 'translateX(160px) rotate(8deg)' }, { transform: 'translateX(4px) rotate(-14deg)' }], meet);
  layer.querySelector('.cel-card').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1000, fill: 'both' });
  play('pop');
  later(900, () => play('clink'));
  return 4200;
}

// ---------- 5. Silent film title card ----------
function film(layer, f) {
  const W = `<b>${esc(f.winner)}</b>`;
  const line = pick([`And so, ${W} took the pot.`, `${W}, the toast of the town.`, `The house tips its hat to ${W}.`, `Not a dry eye in the joint. ${W} wins.`]);
  layer.innerHTML = `<div class="grain"></div>
    <div class="title-card"><div class="orn">✦ ❧ ✦</div><p>${line}</p><div class="orn">✦ ❧ ✦</div></div>
    <div class="scratches"><i></i><i></i></div>`;
  layer.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(80% at 50% 50%)' }], { duration: 600, easing: 'ease-out', fill: 'both' });
  layer.querySelector('.title-card').animate(
    [{ opacity: 1 }, { opacity: 0.82 }, { opacity: 1 }, { opacity: 0.9 }, { opacity: 1 }],
    { duration: 260, iterations: Infinity },
  );
  play('rattle');
  return 4000;
}

// ---------- 6. Ticker-tape parade ----------
function ticker(layer) {
  const colors = ['#f7f1e1', '#ffffff', '#efe2bd', '#e6c46a', '#f3e6c4'];
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('i');
    s.style.left = rand(-5, 100).toFixed(1) + '%';
    s.style.height = rand(26, 70).toFixed(0) + 'px';
    s.style.width = rand(3, 6).toFixed(1) + 'px';
    s.style.background = colors[i % colors.length];
    layer.appendChild(s);
    const sway = rand(-80, 80);
    s.animate(
      [
        { transform: `translate(0, -12vh) rotateX(0deg) rotateZ(${rand(-30, 30)}deg)` },
        { transform: `translate(${sway / 2}px, 45vh) rotateX(540deg) rotateZ(${rand(-60, 60)}deg)`, offset: 0.5 },
        { transform: `translate(${sway}px, 112vh) rotateX(1080deg) rotateZ(${rand(-90, 90)}deg)` },
      ],
      { duration: rand(2400, 3800), delay: rand(0, 1200), easing: 'linear', fill: 'both' },
    );
  }
  play('win');
  return 5000;
}

// ---------- 7. Raining poker chips ----------
function chips(layer) {
  const colors = ['#7a1f1f', '#f3e6c4', '#c9a24a', '#1b4b3a', '#2a140d'];
  const cols = 8;
  const height = Array(cols).fill(0);
  const colW = Math.min(window.innerWidth, 520) / cols;
  const floor = window.innerHeight;
  for (let i = 0; i < 44; i++) {
    const c = Math.floor(Math.random() * cols);
    const k = height[c]++;
    const chip = document.createElement('i');
    chip.style.left = (c * colW + colW / 2 - 21 + rand(-6, 6)).toFixed(0) + 'px';
    chip.style.setProperty('--chip', colors[i % colors.length]);
    layer.appendChild(chip);
    const land = floor - 50 - k * 9 - rand(0, 4);
    const spin = rand(-540, 540);
    const delay = i * 45 + rand(0, 120);
    chip.animate(
      [
        { transform: `translateY(-80px) rotate(0deg) scaleY(1)` },
        { transform: `translateY(${land}px) rotate(${spin}deg) scaleY(0.35)`, offset: 0.72 },
        { transform: `translateY(${land - 16}px) rotate(${spin}deg) scaleY(0.35)`, offset: 0.86 },
        { transform: `translateY(${land}px) rotate(${spin}deg) scaleY(0.35)` },
      ],
      { duration: 1100, delay, easing: 'ease-in', fill: 'both' },
    );
    if (i % 6 === 0) later(delay + 800, () => play('clatter'));
  }
  return 4600;
}

const EFFECTS = { newspaper, sunburst, marquee, champagne, film, ticker, chips };
export const EFFECT_NAMES = Object.keys(EFFECTS);

// Text-free effects let taps through to the results screen; the others close on a tap.
const PASS_THROUGH = new Set(['ticker', 'chips']);

function nextEffect() {
  let deck = [];
  let last = null;
  try {
    const saved = JSON.parse(localStorage.getItem(DECK_KEY));
    if (saved && Array.isArray(saved.deck)) ({ deck, last } = saved);
  } catch {}
  deck = deck.filter((n) => EFFECTS[n]);
  if (!deck.length) {
    deck = [...EFFECT_NAMES].sort(() => Math.random() - 0.5);
    if (deck[0] === last) deck.push(deck.shift());
  }
  const name = deck.shift();
  try { localStorage.setItem(DECK_KEY, JSON.stringify({ deck, last: name })); } catch {}
  return name;
}

export function celebrate(facts, force) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
  const name = force && EFFECTS[force] ? force : nextEffect();
  document.querySelector('.celebration')?.remove();
  const layer = document.createElement('div');
  layer.className = `celebration cel-${name}${PASS_THROUGH.has(name) ? ' pass' : ''}`;
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  const duration = EFFECTS[name](layer, facts);
  let timer;
  const close = () => {
    if (!layer.isConnected || layer.classList.contains('out')) return;
    clearTimeout(timer);
    layer.classList.add('out');
    setTimeout(() => layer.remove(), 450);
  };
  timer = setTimeout(close, duration);
  layer.addEventListener('pointerdown', close);
  return name;
}

export function dismissCelebration() {
  document.querySelector('.celebration')?.remove();
}
