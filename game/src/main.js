// WORD AVALANCHE — the game itself: one state object, a state machine
// (title / playing / paused / over) and the animation loop. All rules
// live in grid.js; this file only moves the game from one state to the
// next and keeps the feedback (particles, popups, shake, combo clock)
// in step.

import {
  GAME_SECONDS, COMBO_WINDOW_MS, COMBO_MAX, LEVEL_EVERY_WORDS,
  LEVEL_BONUS_SECONDS, SHUFFLES_PER_GAME, MIN_WORD, COLORS,
} from './config.js';
import { makeRng, randomSeed } from './random.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';
import { createBoard, wordOf, isWord, scoreWord, clearPath, shuffleBoard } from './grid.js';
import { render, layout } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

function loadBest() {
  try {
    return Number(localStorage.getItem('word-avalanche-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem('word-avalanche-best', String(value));
  } catch {
    // No storage: the best score just lives for this session.
  }
}

const state = {
  screen: 'title',
  board: null,
  path: [],
  cursor: { x: 2, y: 2 },
  score: 0,
  best: loadBest(),
  newBest: false,
  level: 1,
  wordsThisLevel: 0,
  wordsFound: [],
  bestWord: '',
  timeLeft: GAME_SECONDS,
  combo: 1,
  comboFrac: 0,
  comboDeadline: 0,
  shufflesLeft: SHUFFLES_PER_GAME,
  message: '',
  messageBad: false,
  messageUntil: 0,
  particles: [],
  popups: [],
  snow: [],
  shake: 0,
  muted: isMuted(),
  buttons: [],
  layout: null,
  shotMode: false,
  rng: makeRng(randomSeed()),
};

state.wordText = function () {
  if (!state.board || state.path.length === 0) return '';
  return wordOf(state.board, state.path);
};

function setMessage(text, bad = false, ms = 2600) {
  state.message = text;
  state.messageBad = bad;
  state.messageUntil = performance.now() + ms;
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 220;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.7, maxLife: 0.7,
      size: 3 + Math.random() * 4,
      color,
    });
  }
}

function popup(x, y, text, color) {
  state.popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function startGame() {
  state.rng = makeRng(randomSeed());
  state.board = createBoard(state.rng);
  state.path = [];
  state.score = 0;
  state.newBest = false;
  state.level = 1;
  state.wordsThisLevel = 0;
  state.wordsFound = [];
  state.bestWord = '';
  state.timeLeft = GAME_SECONDS;
  state.combo = 1;
  state.comboFrac = 0;
  state.comboDeadline = 0;
  state.shufflesLeft = SHUFFLES_PER_GAME;
  state.message = '';
  state.messageBad = false;
  state.particles = [];
  state.popups = [];
  state.shake = 0;
  state.screen = 'playing';
  state.cursor = { x: 2, y: 2 };
  setMessage('Spell your first word — drag across the tiles!');
}

function submitWord() {
  const path = state.path;
  if (path.length === 0) return;
  const text = wordOf(state.board, path);
  if (text.length < MIN_WORD) {
    setMessage(`"${text.toUpperCase()}" is too short — words need ${MIN_WORD}+ letters.`, true);
    sfx.invalid();
    state.shake = 6;
    return;
  }
  if (!isWord(text)) {
    setMessage(`"${text.toUpperCase()}" is not in the dictionary. Try another!`, true);
    sfx.invalid();
    state.shake = 8;
    return;
  }
  // Combo: a word inside the window raises the multiplier.
  const now = performance.now();
  if (now <= state.comboDeadline) {
    state.combo = Math.min(COMBO_MAX, state.combo + 1);
  } else {
    state.combo = 1;
  }
  state.comboDeadline = now + COMBO_WINDOW_MS;
  const result = scoreWord(state.board, path, state.combo);
  state.score += result.points;
  state.wordsFound.push({ text, points: result.points });
  if (!state.bestWord || text.length > state.bestWord.length) state.bestWord = text;
  // Particles and a floating score over the cleared tiles.
  // (layout is set by the first rendered frame; fall back to computing
  // it so a submit before that frame cannot crash.)
  const L = state.layout || layout(state.viewW || 1280, state.viewH || 800);
  let cx = 0;
  let cy = 0;
  for (const p of path) {
    const px = L.gx + p.x * (L.tile + L.gap) + L.tile / 2;
    const py = L.gy + p.y * (L.tile + L.gap) + L.tile / 2;
    cx += px;
    cy += py;
    burst(px, py, result.usesGold ? '#ffd76a' : '#ffb347', 8);
  }
  cx /= path.length;
  cy /= path.length;
  popup(cx, cy - 10, `+${result.points}`, result.usesGold ? '#ffd76a' : '#ffb347');
  const bits = [];
  if (result.long) bits.push('long word!');
  if (result.usesGold) bits.push('GOLD ×2!');
  if (state.combo > 1) bits.push(`combo ×${state.combo}`);
  setMessage(`+${result.points} ${text.toUpperCase()}${bits.length ? ' — ' + bits.join(' ') : ''}`);
  sfx.word(text.length);
  if (text.length >= 6) state.shake = 7;
  // The avalanche moment: a long word visibly drops the mountain.
  if (text.length >= 5) {
    popup(L.gx + L.gridW / 2, L.gy + L.gridH / 2 - 20, 'AVALANCHE!', '#ffd76a');
    state.shake = Math.max(state.shake, 10);
    for (const p of path) {
      const px = L.gx + p.x * (L.tile + L.gap) + L.tile / 2;
      burst(px, L.gy, '#ffd76a', 4);
    }
  }
  const { cleared } = clearPath(state.board, path, state.rng);
  void cleared;
  sfx.cascade();
  state.path = [];
  // Level up every LEVEL_EVERY_WORDS words: +10 seconds and a fanfare.
  state.wordsThisLevel++;
  if (state.wordsThisLevel >= LEVEL_EVERY_WORDS) {
    state.wordsThisLevel = 0;
    state.level++;
    state.timeLeft += LEVEL_BONUS_SECONDS;
    const bonus = 100 * state.level;
    state.score += bonus;
    setMessage(`LEVEL ${state.level}! +${LEVEL_BONUS_SECONDS}s and +${bonus} bonus!`);
    sfx.levelUp();
    popup(L.gx + L.gridW / 2, L.gy + L.gridH / 2, `LEVEL ${state.level}!`, '#ffd76a');
  }
}

function endGame() {
  state.screen = 'over';
  state.path = [];
  state.newBest = state.score > state.best;
  if (state.newBest) {
    state.best = state.score;
    saveBest(state.best);
  }
  sfx.gameOver();
}

function pressButton(id) {
  ensureAudio();
  if (id === 'play') {
    startGame();
  } else if (id === 'again' || id === 'restart') {
    startGame();
  } else if (id === 'quit-title') {
    state.screen = 'title';
    state.board = createBoard(makeRng(randomSeed()));
    state.path = [];
    state.message = '';
  } else if (id === 'submit') {
    submitWord();
  } else if (id === 'clear') {
    state.path = [];
    setMessage('');
  } else if (id === 'shuffle') {
    if (state.shufflesLeft <= 0) {
      setMessage('No shuffles left — spell your way out!', true);
      return;
    }
    state.shufflesLeft--;
    shuffleBoard(state.board, state.rng);
    state.path = [];
    setMessage('Board shuffled!');
    sfx.cascade();
  } else if (id === 'mute') {
    setMuted(!isMuted());
    state.muted = isMuted();
  } else if (id === 'pause') {
    if (state.screen === 'playing') state.screen = 'paused';
  } else if (id === 'resume') {
    state.screen = 'playing';
  }
}

const actions = {
  wakeAudio: ensureAudio,
  select(tile) {
    if (state.screen !== 'playing') return;
    state.path.push(tile);
    sfx.select();
  },
  undoStep() {
    state.path.pop();
  },
  clearPath() {
    state.path = [];
  },
  release() {
    // Releasing the drag after a long word submits it; short drags just
    // leave the word selected for the SUBMIT button or Enter.
    if (state.path.length >= 5) submitWord();
  },
  press: pressButton,
};

attachInput(canvas, state, actions);

// Test/deep-link hook: the parent can drive the game from a browser
// console or a harness (window.__wordAvalanche.state / .actions).
window.__wordAvalanche = { state, actions, startGame, submitWord, endGame };

// ---- sizing, snow, loop ----------------------------------------------------

// The canvas backing store is the window size times the device pixel
// ratio; the renderer works in CSS pixels, so the context is scaled by
// the ratio and state.viewW/viewH carry the CSS size.
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.dpr = dpr;
  state.viewW = window.innerWidth;
  state.viewH = window.innerHeight;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}

function initSnow() {
  state.snow = [];
  for (let i = 0; i < 70; i++) {
    state.snow.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1 + Math.random() * 2.2,
      vy: 12 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 12,
    });
  }
}

let lastT = performance.now();
let lastWholeSecond = GAME_SECONDS;

function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now;

  // Snow always drifts.
  for (const f of state.snow) {
    f.y += f.vy * dt;
    f.x += f.vx * dt + Math.sin(t / 900 + f.y / 60) * 0.2;
    if (f.y > window.innerHeight + 4) {
      f.y = -4;
      f.x = Math.random() * window.innerWidth;
    }
  }
  // Falling tiles ease into place (frozen in the cascade screenshot state).
  if (state.board && !state.cascadeFreeze) {
    for (const row of state.board) {
      for (const tile of row) {
        if (tile.yOffset !== 0) {
          tile.yOffset += dt * 6;
          if (tile.yOffset > 0) tile.yOffset = 0;
        }
      }
    }
  }
  // Particles and popups (frozen in the cascade screenshot state).
  if (!state.cascadeFreeze) {
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const p of state.popups) {
      p.y -= 42 * dt;
      p.life -= dt;
    }
    state.popups = state.popups.filter((p) => p.life > 0);
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);

  if (state.screen === 'playing' && !state.shotMode) {
    state.timeLeft -= dt;
    const whole = Math.ceil(state.timeLeft);
    if (whole !== lastWholeSecond) {
      lastWholeSecond = whole;
      if (whole <= 10 && whole > 0) sfx.tick();
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame();
    }
    // Combo bar drains; when it empties the combo resets.
    if (state.combo > 1) {
      const left = state.comboDeadline - now;
      state.comboFrac = Math.max(0, left / COMBO_WINDOW_MS);
      if (left <= 0) {
        state.combo = 1;
        state.comboFrac = 0;
      }
    } else {
      state.comboFrac = 0;
    }
    if (state.message && now > state.messageUntil) {
      state.message = '';
      state.messageBad = false;
    }
  }

  // Screen-reader status line.
  if (statusEl) {
    statusEl.textContent =
      state.screen === 'playing'
        ? `Score ${state.score}. ${Math.ceil(state.timeLeft)} seconds left. Level ${state.level}.`
        : state.screen === 'over'
          ? `Game over. Final score ${state.score}.`
          : 'Word Avalanche. Press Play to start.';
  }

  if (canvas.width !== Math.floor(window.innerWidth * (state.dpr || 1))) resize();
  ctx.setTransform(state.dpr || 1, 0, 0, state.dpr || 1, 0, 0);
  render(ctx, state, t);
  requestAnimationFrame(frame);
}

// ---- boot ------------------------------------------------------------------

function boot() {
  resize();
  initSnow();
  state.board = createBoard(state.rng);
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    applyShot(state, shot, Number(params.get('seed') || 1));
  }
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
}

boot();
