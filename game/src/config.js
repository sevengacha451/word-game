// WORD AVALANCHE — tuning and constants. One place for every number the
// game balances on, so a tweak never means hunting through the logic.

export const GRID = 5; // the board is GRID x GRID tiles
export const GAME_SECONDS = 120; // one game lasts two minutes
export const MIN_WORD = 3; // a word must be at least this long
export const COMBO_WINDOW_MS = 6000; // spell again within this to raise the combo
export const COMBO_MAX = 8; // combo multiplier caps here (x8)
export const LEVEL_EVERY_WORDS = 8; // level up after this many words
export const LEVEL_BONUS_SECONDS = 10; // seconds a level-up adds
export const SHUFFLES_PER_GAME = 3; // SHUFFLE button uses per game

// Scrabble-style letter points.
export const LETTER_POINTS = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1,
  m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8,
  y: 4, z: 10,
};

// How often each letter appears on a fresh tile (rough English frequency).
export const LETTER_FREQ =
  'aaaaaaaaaaaa' + 'eeeeeeeeeeee' + 'iiiiiiii' + 'oooooooo' + 'nnnnnn' +
  'rrrrrr' + 'tttttt' + 'llll' + 'ssss' + 'uuuu' + 'dddd' + 'gggg' +
  'bbbb' + 'cccc' + 'mmmm' + 'pppp' + 'ffff' + 'hhhh' + 'vvvv' + 'wwww' +
  'yyyy' + 'kk' + 'jj' + 'xx' + 'qq' + 'zz';

// Length bonus: a word of this length or more earns a multiplier.
export const LONG_WORD_AT = 5;
export const LONG_WORD_MULT = 1.5;
export const GOLD_MULT = 2; // a word using the gold tile scores double

// The palette: one alpine night, used on every screen.
export const COLORS = {
  skyTop: '#0b1026',
  skyMid: '#16204a',
  skyLow: '#2c3a6e',
  snow: '#eef3ff',
  mountainFar: '#232c52',
  mountainNear: '#161d3d',
  tile: 'rgba(238,243,255,0.92)',
  tileEdge: '#c9d4f2',
  tileLetter: '#1b2340',
  goldTile: '#ffd76a',
  goldEdge: '#e8a91c',
  selected: '#ffb347',
  selectedEdge: '#ff8c1a',
  pathLine: 'rgba(255,179,71,0.85)',
  text: '#f4f7ff',
  textDim: '#aab6dd',
  accent: '#ffb347',
  danger: '#ff5d6c',
  combo: '#ff9f43',
  button: '#2e3a6e',
  buttonEdge: '#4a5a9e',
  panel: 'rgba(11,16,38,0.72)',
  panelEdge: 'rgba(170,182,221,0.35)',
};
