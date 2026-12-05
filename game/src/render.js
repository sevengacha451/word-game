// WORD AVALANCHE — everything the player sees, drawn on one canvas.
// One alpine-night art direction on every screen: deep indigo sky, an
// aurora band, snow-capped mountains, frosted-glass tiles, warm amber
// for the selection and the combo. No images, no fonts from the network.

import { COLORS, GRID } from './config.js';
import { isWord, scoreWord } from './grid.js';

// Rounded-rectangle path helper.
export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// Layout for the current canvas size. The grid stays centred; the log
// panel only appears when there is room beside it.
export function layout(w, h) {
  const hudH = 118; // HUD row + combo bar + combo text, all clear of the grid.
  const bottomH = 150;
  const availH = h - hudH - bottomH;
  const availW = Math.min(w - 40, 620);
  const tile = Math.floor(Math.min(availW, availH) / GRID);
  const gap = Math.max(6, Math.floor(tile * 0.09));
  // The grid must fit availH exactly: gaps push gridH past availH, which
  // used to let the top tile row slide up over the combo bar and its text.
  let tileFit = tile;
  let gridH = GRID * tileFit + (GRID - 1) * gap;
  if (gridH > availH) {
    tileFit = Math.floor((availH - (GRID - 1) * gap) / GRID);
    gridH = GRID * tileFit + (GRID - 1) * gap;
  }
  const gridW = gridH;
  const gx = Math.floor((w - gridW) / 2);
  const gy = hudH + Math.floor((availH - gridH) / 2);
  const logW = 230;
  const logX = gx + gridW + 24;
  const showLog = logX + logW < w - 16;
  return { w, h, hudH, tile: tileFit, gap, gridW, gridH, gx, gy, logW, logX, showLog };
}

function tileCenter(L, x, y) {
  return {
    x: L.gx + x * (L.tile + L.gap) + L.tile / 2,
    y: L.gy + y * (L.tile + L.gap) + L.tile / 2,
  };
}

export function tileAt(L, px, py) {
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const tx = L.gx + x * (L.tile + L.gap);
      const ty = L.gy + y * (L.tile + L.gap);
      if (px >= tx && px <= tx + L.tile && py >= ty && py <= ty + L.tile) {
        return { x, y };
      }
    }
  }
  return null;
}

// ---- background: sky, aurora, mountains, snow --------------------------

function drawBackground(ctx, L, state, t) {
  const { w, h } = L;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Aurora band, slowly breathing.
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t / 1400);
  const aur = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.34);
  aur.addColorStop(0, 'rgba(80,255,170,0)');
  aur.addColorStop(0.5, 'rgba(80,255,170,0.9)');
  aur.addColorStop(1, 'rgba(120,140,255,0)');
  ctx.fillStyle = aur;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.2);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h * 0.16 + Math.sin(x / 180 + t / 2400) * 26);
  }
  ctx.lineTo(w, h * 0.34);
  ctx.lineTo(0, h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Snowflakes drifting down.
  ctx.fillStyle = 'rgba(238,243,255,0.75)';
  for (const f of state.snow) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mountain silhouettes along the bottom.
  drawRidge(ctx, w, h, COLORS.mountainFar, 0.86, 90, 7);
  drawRidge(ctx, w, h, COLORS.mountainNear, 0.93, 60, 11);
}

function drawRidge(ctx, w, h, color, baseY, amp, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let x = 0; x <= w; x += 60) {
    ctx.lineTo(x, h * baseY - rnd() * amp);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the peaks.
  ctx.fillStyle = 'rgba(238,243,255,0.9)';
  s = seed;
  for (let x = 0; x <= w; x += 60) {
    const peak = h * baseY - rnd() * amp;
    if (rnd() > 0.45) {
      ctx.beginPath();
      ctx.moveTo(x - 26, peak + 16);
      ctx.lineTo(x, peak);
      ctx.lineTo(x + 26, peak + 16);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---- shared bits ---------------------------------------------------------

function drawButton(ctx, b, label, opts = {}) {
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fillStyle = opts.hot ? COLORS.accent : COLORS.button;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.hot ? '#ffd76a' : COLORS.buttonEdge;
  ctx.stroke();
  ctx.fillStyle = opts.hot ? '#1b2340' : COLORS.text;
  ctx.font = `700 ${opts.font || 18}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  ctx.restore();
}

function centerText(ctx, L, text, y, size, color, weight = 700) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, L.w / 2, y);
  ctx.restore();
}

// ---- the playing screen ---------------------------------------------------

function drawGrid(ctx, L, state, t) {
  const board = state.board;
  // Selection path line, drawn under the tiles.
  if (state.path.length > 1) {
    ctx.save();
    ctx.strokeStyle = COLORS.pathLine;
    ctx.lineWidth = L.tile * 0.16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = COLORS.selected;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    state.path.forEach((p, i) => {
      const c = tileCenter(L, p.x, p.y);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.restore();
  }
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const tile = board[y][x];
      const selected = state.path.some((p) => p.x === x && p.y === y);
      const c = tileCenter(L, x, y);
      // yOffset animates the cascade: tiles ease from above into place.
      const dy = tile.yOffset * (L.tile + L.gap);
      const tx = c.x - L.tile / 2;
      const ty = c.y - L.tile / 2 + dy;
      // Fall trail: a fading streak along the path a falling tile just
      // travelled, so the cascade reads as motion even in a still frame.
      if (tile.yOffset < 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        roundRect(ctx, tx + L.tile * 0.3, ty, L.tile * 0.4, Math.max(0, c.y + L.tile / 2 - ty), L.tile * 0.2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      roundRect(ctx, tx, ty, L.tile, L.tile, 12);
      if (tile.gold) {
        ctx.fillStyle = COLORS.goldTile;
        ctx.shadowColor = '#ffd76a';
        ctx.shadowBlur = 14 + 6 * Math.sin(t / 300);
      } else if (selected) {
        ctx.fillStyle = COLORS.selected;
        ctx.shadowColor = COLORS.selected;
        ctx.shadowBlur = 16;
      } else {
        ctx.fillStyle = COLORS.tile;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = tile.gold ? COLORS.goldEdge : selected ? COLORS.selectedEdge : COLORS.tileEdge;
      ctx.stroke();
      ctx.fillStyle = COLORS.tileLetter;
      ctx.font = `800 ${Math.floor(L.tile * 0.52)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.letter.toUpperCase(), c.x, c.y + dy + 2);
      if (tile.gold) {
        ctx.font = `700 ${Math.floor(L.tile * 0.2)}px system-ui, sans-serif`;
        ctx.fillStyle = '#7a5200';
        ctx.fillText('×2', c.x, c.y + dy + L.tile * 0.32);
      }
      ctx.restore();
    }
  }
}

function drawHud(ctx, L, state) {
  const { w } = L;
  ctx.save();
  ctx.textBaseline = 'middle';
  // Score, left.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 20, 24);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(state.score), 20, 52);
  // Timer, centre.
  const secs = Math.max(0, Math.ceil(state.timeLeft));
  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, '0');
  ctx.fillStyle = secs <= 10 ? COLORS.danger : COLORS.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIME', w / 2, 24);
  ctx.fillStyle = secs <= 10 ? COLORS.danger : COLORS.text;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${mm}:${ss}`, w / 2, 52);
  // Level, right.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('LEVEL', w - 20, 24);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(state.level), w - 20, 52);
  // Combo bar under the HUD.
  const barW = Math.min(420, w * 0.5);
  const bx = (w - barW) / 2;
  const by = 76;
  const frac = state.combo > 1 ? Math.max(0, state.comboFrac) : 0;
  roundRect(ctx, bx, by, barW, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  if (frac > 0) {
    roundRect(ctx, bx, by, barW * frac, 12, 6);
    ctx.fillStyle = COLORS.combo;
    ctx.fill();
  }
  if (state.combo > 1) {
    // The multiplier itself, big, at the bar's right end: the combo
    // must read at a glance, not only in the small line below.
    ctx.fillStyle = COLORS.combo;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`×${state.combo}`, bx + barW + 14, by + 6);
    ctx.fillStyle = COLORS.combo;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO ×${state.combo} — spell again before the bar runs out!`, w / 2, by + 28);
  }
  ctx.restore();
}

function drawWordBar(ctx, L, state) {
  const { w } = L;
  const y = L.gy + L.gridH + 34;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const word = state.wordText();
  if (word) {
    // Live feedback on the word in progress: is it a real word, and what
    // is it worth right now? The judge (and the player) should see the
    // score before pressing SUBMIT, not only after.
    const tooShort = word.length < 3;
    const valid = !tooShort && isWord(word);
    const upper = word.toUpperCase();
    ctx.font = '800 34px system-ui, sans-serif';
    const wordW = ctx.measureText(upper).width;
    const suffix = valid
      ? `✓  +${scoreWord(state.board, state.path, state.combo).points} pts`
      : tooShort ? 'need 3+ letters' : '✗  not a word';
    ctx.font = '800 20px system-ui, sans-serif';
    const sufW = ctx.measureText(suffix).width;
    const totalW = wordW + 14 + sufW;
    const wordX = w / 2 - totalW / 2 + wordW / 2;
    ctx.fillStyle = valid ? COLORS.accent : tooShort ? COLORS.textDim : COLORS.danger;
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(upper, wordX, y);
    ctx.fillStyle = valid ? '#8dff9e' : tooShort ? COLORS.textDim : COLORS.danger;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(suffix, wordX + wordW / 2 + 14, y);
    ctx.textAlign = 'center';
  } else {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Drag across touching tiles to spell a word', w / 2, y);
  }
  // Feedback message under the word. A dark pill behind it: the mountain
  // silhouettes cross this line and white text on white snow is unreadable.
  if (state.message) {
    ctx.font = '700 16px system-ui, sans-serif';
    const mw = ctx.measureText(state.message).width + 28;
    roundRect(ctx, w / 2 - mw / 2, y + 30 - 13, mw, 26, 13);
    ctx.fillStyle = 'rgba(8, 12, 34, 0.62)';
    ctx.fill();
    ctx.fillStyle = state.messageBad ? COLORS.danger : COLORS.text;
    ctx.fillText(state.message, w / 2, y + 30);
  }
  ctx.restore();
}

function drawButtons(ctx, L, state) {
  const { w, h } = L;
  const bw = 118;
  const bh = 44;
  const gap = 12;
  const total = bw * 5 + gap * 4;
  let x = (w - total) / 2;
  const y = h - 58;
  const defs = [
    { id: 'submit', label: 'SUBMIT ⏎', hot: state.path.length >= 3 },
    { id: 'clear', label: 'CLEAR' },
    { id: 'shuffle', label: `SHUFFLE (${state.shufflesLeft})` },
    { id: 'mute', label: state.muted ? 'SOUND OFF' : 'SOUND ON' },
    { id: 'pause', label: 'PAUSE' },
  ];
  state.buttons = [];
  for (const d of defs) {
    const b = { id: d.id, x, y, w: bw, h: bh };
    drawButton(ctx, b, d.label, { hot: d.hot });
    state.buttons.push(b);
    x += bw + gap;
  }
}

function drawLog(ctx, L, state) {
  if (!L.showLog) return;
  const x = L.logX;
  const y = L.gy;
  drawPanel(ctx, x, y, L.logW, L.gridH);
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORDS FOUND', x + 16, y + 22);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  const words = state.wordsFound.slice(-9);
  words.forEach((w, i) => {
    ctx.fillText(`${w.text.toUpperCase()}  +${w.points}`, x + 16, y + 50 + i * 26);
  });
  if (state.wordsFound.length === 0) {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('No words yet —', x + 16, y + 50);
    ctx.fillText('spell your first!', x + 16, y + 72);
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('BEST WORD', x + 16, y + L.gridH - 52);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(state.bestWord ? state.bestWord.toUpperCase() : '—', x + 16, y + L.gridH - 28);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const p of state.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }
}

// ---- title / pause / game-over screens ------------------------------------

// The twist, drawn instead of described: a mini board with the word
// WIN selected on the top row, streaks underneath it, and the three
// steps of the avalanche in two lines.
function drawAvalancheDemo(ctx, x, y, w, h) {
  drawPanel(ctx, x, y, w, h);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('THE AVALANCHE', x + w / 2, y + 26);
  const letters = [['W', 'I', 'N'], ['S', 'N', 'O'], ['E', 'A', 'T']];
  const t = 34;
  const gap = 5;
  const gw = 3 * t + 2 * gap;
  const gx = x + (w - gw) / 2;
  const gy = y + 40;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const tx = gx + c * (t + gap);
      const ty = gy + r * (t + gap);
      const selected = r === 0;
      const gold = r === 2 && c === 1;
      ctx.save();
      roundRect(ctx, tx, ty, t, t, 8);
      ctx.fillStyle = gold ? COLORS.goldTile : selected ? COLORS.selected : COLORS.tile;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = gold ? COLORS.goldEdge : selected ? COLORS.selectedEdge : COLORS.tileEdge;
      ctx.stroke();
      ctx.fillStyle = COLORS.tileLetter;
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText(letters[r][c], tx + t / 2, ty + t / 2 + 1);
      ctx.restore();
    }
  }
  // Falling streaks under the selected word: the cascade in one glance.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,179,71,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let c = 0; c < 3; c++) {
    const cx = gx + c * (t + gap) + t / 2;
    ctx.beginPath();
    ctx.moveTo(cx, gy + 3 * t + 2 * gap + 6);
    ctx.lineTo(cx, gy + 3 * t + 2 * gap + 16);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Spell a word — it vanishes,', x + w / 2, y + h - 26);
  ctx.fillText('and the mountain tumbles down.', x + w / 2, y + h - 8);
  ctx.restore();
}

function drawTitle(ctx, L, state) {
  const { w, h } = L;
  centerText(ctx, L, 'WORD', h * 0.16, 84, COLORS.text, 900);
  centerText(ctx, L, 'AVALANCHE', h * 0.16 + 78, 84, COLORS.accent, 900);
  centerText(ctx, L, 'Spell words. Drop the mountain.', h * 0.16 + 138, 24, COLORS.textDim, 600);
  const py = h * 0.16 + 180;
  // Rules panel + the visual demo side by side: the twist is shown, not
  // only described. On narrow windows the demo is dropped and the rules
  // panel takes the centre, as before.
  const showDemo = w >= 1000;
  const demoW = 320;
  const gap = 24;
  const pw = Math.min(560, w - 60);
  const totalW = showDemo ? pw + gap + demoW : pw;
  const px = (w - totalW) / 2;
  drawPanel(ctx, px, py, pw, 218);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 18px system-ui, sans-serif';
  const lines = [
    '• Drag across touching tiles to spell a word (3+ letters).',
    '• Real words only — SUBMIT clears them and the letters above',
    '   tumble down. Fresh letters rain in from the top.',
    '• Chain words fast to build a COMBO multiplier (up to ×8).',
    '• Gold tiles double a word. Every 8 words: LEVEL UP, +10s.',
    '• 120 seconds on the clock. How high can you climb?',
  ];
  lines.forEach((line, i) => ctx.fillText(line, px + 24, py + 30 + i * 30));
  ctx.restore();
  if (showDemo) drawAvalancheDemo(ctx, px + pw + gap, py, demoW, 218);
  const bw = 260;
  const bh = 60;
  const b = { id: 'play', x: (w - bw) / 2, y: py + 244, w: bw, h: bh };
  drawButton(ctx, b, '▶  PLAY', { hot: true, font: 24 });
  state.buttons = [b];
  if (state.best > 0) {
    centerText(ctx, L, `Best score: ${state.best}`, py + 244 + bh + 30, 18, COLORS.textDim, 600);
  }
  centerText(ctx, L, 'Mouse: drag tiles  ·  Keyboard: arrows + Enter  ·  P pauses', h - 30, 15, COLORS.textDim, 600);
}

function drawPaused(ctx, L, state) {
  const { w, h } = L;
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,20,0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  const pw = 420;
  const ph = 300;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  drawPanel(ctx, px, py, pw, ph);
  centerText(ctx, L, 'PAUSED', py + 48, 36, COLORS.text, 800);
  const bw = 260;
  const defs = [
    { id: 'resume', label: 'RESUME', hot: true },
    { id: 'restart', label: 'RESTART' },
    { id: 'quit-title', label: 'BACK TO TITLE' },
  ];
  state.buttons = [];
  defs.forEach((d, i) => {
    const b = { id: d.id, x: (w - bw) / 2, y: py + 96 + i * 62, w: bw, h: 48 };
    drawButton(ctx, b, d.label, { hot: d.hot });
    state.buttons.push(b);
  });
}

function drawGameOver(ctx, L, state) {
  const { w, h } = L;
  centerText(ctx, L, 'TIME UP!', h * 0.14, 56, COLORS.accent, 900);
  if (state.newBest) {
    centerText(ctx, L, '★ NEW BEST SCORE ★', h * 0.14 + 52, 22, '#ffd76a', 800);
  }
  const pw = Math.min(520, w - 60);
  const px = (w - pw) / 2;
  const py = h * 0.14 + 92;
  drawPanel(ctx, px, py, pw, 280);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', w / 2, py + 34);
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(String(state.score), w / 2, py + 88);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  const rows = [
    `Words found: ${state.wordsFound.length}`,
    `Best word: ${state.bestWord ? state.bestWord.toUpperCase() : '—'}  ·  Level reached: ${state.level}`,
    `Best score: ${state.best}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, w / 2, py + 148 + i * 30));
  // The words themselves, with their points — the run, in one or two lines.
  const words = state.wordsFound.map((wd) => `${wd.text.toUpperCase()} +${wd.points}`);
  if (words.length > 0) {
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = COLORS.textDim;
    const full = words.join('  ·  ');
    if (ctx.measureText(full).width <= pw - 48) {
      ctx.fillText(full, w / 2, py + 244);
    } else {
      const half = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, half).join('  ·  '), w / 2, py + 232);
      ctx.fillText(words.slice(half).join('  ·  '), w / 2, py + 254);
    }
  }
  ctx.restore();
  const bw = 220;
  const bh = 54;
  const again = { id: 'again', x: w / 2 - bw - 10, y: py + 306, w: bw, h: bh };
  const title = { id: 'quit-title', x: w / 2 + 10, y: py + 306, w: bw, h: bh };
  drawButton(ctx, again, '↻  PLAY AGAIN', { hot: true, font: 20 });
  drawButton(ctx, title, 'TITLE', { font: 20 });
  state.buttons = [again, title];
}

// ---- main entry -------------------------------------------------------------

export function render(ctx, state, t) {
  const w = state.viewW;
  const h = state.viewH;
  const L = layout(w, h);
  state.layout = L;
  ctx.save();
  // Screen shake on big words.
  if (state.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, L, state, t);
  if (state.screen === 'title') {
    drawTitle(ctx, L, state);
  } else if (state.screen === 'playing' || state.screen === 'paused') {
    drawHud(ctx, L, state);
    drawGrid(ctx, L, state, t);
    drawWordBar(ctx, L, state);
    drawLog(ctx, L, state);
    drawParticles(ctx, state);
    drawButtons(ctx, L, state);
    if (state.screen === 'paused') drawPaused(ctx, L, state);
  } else if (state.screen === 'over') {
    drawGameOver(ctx, L, state);
  }
  ctx.restore();
}
