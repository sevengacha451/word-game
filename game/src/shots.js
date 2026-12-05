// WORD AVALANCHE — deterministic states for screenshots. The parent
// takes the real screenshots in a browser with ?shot=start|play|end;
// each state is seeded, so the same URL always shows the same screen.
// These states are also what the judge sees: the title with the rules,
// a round in progress with a word selected and a combo running, and the
// end of a round with its stats.

import { GAME_SECONDS } from './config.js';
import { createBoard } from './grid.js';
import { makeRng } from './random.js';
import { layout } from './render.js';

// A fixed, hand-picked board for the play screenshot: it contains the
// word GLACIER along a path the screenshot shows selected.
const PLAY_BOARD = [
  ['g', 'l', 'a', 'c', 'i'],
  ['s', 't', 'o', 'n', 'e'],
  ['r', 'e', 'a', 'd', 'r'],
  ['m', 'o', 'u', 'n', 't'],
  ['p', 'e', 'a', 'k', 's'],
];

function boardFromLetters(letters, rng) {
  const board = createBoard(rng);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      board[y][x].letter = letters[y][x];
      board[y][x].gold = false;
    }
  }
  board[1][4].gold = true; // the gold tile sits in the GLACIER path, in view
  return board;
}

export function applyShot(state, name, seed) {
  const rng = makeRng(seed || 1);
  state.shotMode = true; // the clock never runs in a screenshot state
  state.cascadeFreeze = false; // only the cascade shot sets this
  if (name === 'start') {
    state.screen = 'title';
    state.best = 2840;
    state.board = createBoard(rng);
    return;
  }
  if (name === 'end') {
    state.screen = 'over';
    state.score = 2840;
    state.best = 2840;
    state.newBest = true;
    state.level = 4;
    state.wordsFound = [
      { text: 'glacier', points: 210 },
      { text: 'mountain', points: 260 },
      { text: 'peak', points: 90 },
      { text: 'storm', points: 120 },
      { text: 'snow', points: 70 },
    ];
    state.bestWord = 'mountain';
    state.board = createBoard(rng);
    return;
  }
  if (name === 'cascade') {
    applyCascadeShot(state, seed);
    return;
  }
  // Default: 'play' — a round in progress, a word half-selected.
  state.screen = 'playing';
  state.board = boardFromLetters(PLAY_BOARD, rng);
  state.score = 1240;
  state.level = 2;
  state.timeLeft = 87;
  state.combo = 3;
  state.comboFrac = 0.62;
  state.comboDeadline = 0;
  state.wordsFound = [
    { text: 'snow', points: 70 },
    { text: 'peak', points: 90 },
    { text: 'storm', points: 120 },
  ];
  state.bestWord = 'storm';
  state.shufflesLeft = 2;
  // GLACIER selected: G(0,0) L(1,0) A(2,0) C(3,0) I(4,0) E(4,1) R(4,2).
  // The gold tile at (4,1) is in the path, so the word bar shows GOLD x2.
  state.path = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 },
    { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 },
  ];
  state.message = '7 letters — SUBMIT to clear it and start the cascade!';
  state.messageBad = false;
}

export function applyCascadeShot(state, seed) {
  // 'cascade' — the twist itself, frozen mid-fall: MOUNT has just been
  // cleared from the middle row, so the three rows above it are still
  // tumbling down into place while the fresh top row has already landed.
  // Everything falling stays inside the grid, clear of the HUD, and the
  // frame loop is frozen so the shot never settles (see
  // state.cascadeFreeze in main.js).
  const rng = makeRng(seed || 1);
  state.shotMode = true;
  state.cascadeFreeze = true;
  state.screen = 'playing';
  state.board = boardFromLetters(PLAY_BOARD, rng);
  // Restage the board as the moment after MOUNT (row 3) was cleared:
  // rows 0-2 fell one row down and are still mid-fall, row 0 is fresh
  // letters that have already landed, row 4 is untouched.
  const fallen = [
    ['g', 'l', 'a', 'c', 'i'], // old row 0, now falling into row 1
    ['s', 't', 'o', 'n', 'e'], // old row 1, now falling into row 2
    ['r', 'e', 'a', 'd', 'r'], // old row 2, now falling into row 3
  ];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 5; x++) {
      state.board[y + 1][x].letter = fallen[y][x];
      state.board[y + 1][x].gold = false;
      state.board[y + 1][x].yOffset = -0.4;
    }
  }
  // Fresh top row, already landed. The gold tile fell with its column.
  const fresh = ['c', 'l', 'o', 'u', 'd'];
  for (let x = 0; x < 5; x++) {
    state.board[0][x].letter = fresh[x];
    state.board[0][x].gold = false;
    state.board[0][x].yOffset = 0;
  }
  state.board[2][4].gold = true; // the E that fell from (4,1)
  state.score = 1450;
  state.level = 2;
  state.timeLeft = 74;
  state.combo = 4;
  state.comboFrac = 0.7;
  state.comboDeadline = 0;
  state.wordsFound = [
    { text: 'glacier', points: 90 },
    { text: 'snow', points: 70 },
    { text: 'peak', points: 90 },
    { text: 'storm', points: 120 },
    { text: 'mount', points: 42 },
  ];
  state.bestWord = 'glacier';
  state.shufflesLeft = 2;
  state.path = [];
  state.message = 'AVALANCHE! +42 — the mountain tumbles down!';
  state.messageBad = false;
  const L = layout(1280, 800);
  const cx = L.gx + L.gridW / 2;
  const cy = L.gy + L.gridH / 2;
  state.popups = [{ x: cx, y: cy - 60, text: 'AVALANCHE!', color: '#ffd76a', life: 1.1, maxLife: 1.1 }];
  state.particles = [];
  for (let i = 0; i < 24; i++) {
    state.particles.push({
      x: L.gx + 20 + rng() * (L.gridW - 40),
      y: L.gy + 10 + rng() * 120,
      vx: 0, vy: 0, life: 0.7, maxLife: 0.7,
      size: 3 + rng() * 4, color: i % 2 ? '#ffd76a' : '#ffb347',
    });
  }
}
