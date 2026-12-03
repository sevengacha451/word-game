// WORD AVALANCHE — the board: letters, selection, scoring and the
// cascade. This file knows nothing about the canvas; it only changes
// plain data, so the rules can be tested without a browser.

import {
  GRID, LETTER_FREQ, LETTER_POINTS, LONG_WORD_AT, LONG_WORD_MULT,
  GOLD_MULT,
} from './config.js';
import { WORD_SET } from './words.js';
import { pick } from './random.js';

export function makeTile(letter, gold = false) {
  // yOffset is in tiles: 0 sits in its cell, negative means still falling
  // in from above. The renderer animates it toward 0.
  return { letter, gold, yOffset: 0, justCleared: false };
}

export function newLetter(rng) {
  return pick(rng, LETTER_FREQ);
}

export function createBoard(rng) {
  const board = [];
  for (let y = 0; y < GRID; y++) {
    const row = [];
    for (let x = 0; x < GRID; x++) row.push(makeTile(newLetter(rng)));
    board.push(row);
  }
  placeGold(board, rng);
  return board;
}

// Keep exactly one gold tile on the board.
export function placeGold(board, rng) {
  for (const row of board) for (const t of row) t.gold = false;
  const x = Math.floor(rng() * GRID);
  const y = Math.floor(rng() * GRID);
  board[y][x].gold = true;
}

export function inBounds(x, y) {
  return x >= 0 && x < GRID && y >= 0 && y < GRID;
}

// Tiles touch when they are neighbours in any of the 8 directions.
export function isAdjacent(a, b) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0);
}

export function wordOf(board, path) {
  return path.map((p) => board[p.y][p.x].letter).join('');
}

export function isWord(text) {
  return WORD_SET.has(text);
}

// Score a word: letter points, a long-word bonus, gold doubling, and the
// running combo multiplier. Returns the points and a readable breakdown
// for the floating score popup.
export function scoreWord(board, path, combo) {
  const text = wordOf(board, path);
  let base = 0;
  let usesGold = false;
  for (const p of path) {
    const tile = board[p.y][p.x];
    base += LETTER_POINTS[tile.letter] || 1;
    if (tile.gold) usesGold = true;
  }
  const long = text.length >= LONG_WORD_AT;
  let points = base * (long ? LONG_WORD_MULT : 1);
  if (usesGold) points *= GOLD_MULT;
  points *= combo;
  points = Math.round(points);
  return { text, points, base, long, usesGold, combo };
}

// Remove the path's tiles, let the tiles above fall, and rain fresh
// letters in from the top. Returns the list of cleared cells (for
// particles) and the number of new tiles. Falling is animated: every
// moved tile gets a negative yOffset equal to how far it fell, and the
// renderer eases it back to 0.
export function clearPath(board, path, rng) {
  const cleared = path.map((p) => ({ x: p.x, y: p.y }));
  const gone = new Set(path.map((p) => `${p.x},${p.y}`));
  let spawned = 0;
  for (let x = 0; x < GRID; x++) {
    let write = GRID - 1;
    for (let y = GRID - 1; y >= 0; y--) {
      if (!gone.has(`${x},${y}`)) {
        const tile = board[y][x];
        if (write !== y) {
          tile.yOffset = -(write - y);
          board[write][x] = tile;
        }
        write--;
      }
    }
    // Fill the vacated cells at the top with fresh letters that fall in.
    for (let y = write; y >= 0; y--) {
      const tile = makeTile(newLetter(rng));
      tile.yOffset = -(y + 1);
      board[y][x] = tile;
      spawned++;
    }
  }
  // The gold tile may have been cleared: make sure one exists.
  if (!board.flat().some((t) => t.gold)) placeGold(board, rng);
  return { cleared, spawned };
}

// Re-roll every letter (SHUFFLE button). Keeps one gold tile.
export function shuffleBoard(board, rng) {
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      board[y][x] = makeTile(newLetter(rng));
    }
  }
  placeGold(board, rng);
}
