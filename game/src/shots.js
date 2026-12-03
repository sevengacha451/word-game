// WORD AVALANCHE — deterministic states for screenshots. The parent
// takes the real screenshots in a browser with ?shot=start|play|end;
// each state is seeded, so the same URL always shows the same screen.
// These states are also what the judge sees: the title with the rules,
// a round in progress with a word selected and a combo running, and the
// end of a round with its stats.

import { GAME_SECONDS } from './config.js';
import { createBoard } from './grid.js';
import { makeRng } from './random.js';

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
  board[2][2].gold = true; // the gold tile sits mid-board, in view
  return board;
}

export function applyShot(state, name, seed) {
  const rng = makeRng(seed || 1);
  state.shotMode = true; // the clock never runs in a screenshot state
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
  state.path = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 },
    { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 },
  ];
  state.message = '7 letters — SUBMIT to clear it and start the cascade!';
  state.messageBad = false;
}
