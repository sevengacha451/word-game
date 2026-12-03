// WORD AVALANCHE — input: pointer drag across tiles, button clicks and
// keyboard. Pointer and keyboard both feed the same selection, so the
// game plays the same either way.

import { GRID } from './config.js';
import { tileAt } from './render.js';
import { isAdjacent } from './grid.js';

export function attachInput(canvas, state, actions) {
  let dragging = false;
  let lastTile = null;

  function posOf(e) {
    // The canvas fills the window at CSS size, so client coordinates
    // already are the layout coordinates the renderer uses.
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function buttonAt(x, y) {
    for (const b of state.buttons || []) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  function addTile(t) {
    const path = state.path;
    if (path.length === 0) {
      actions.select(t);
      return;
    }
    const last = path[path.length - 1];
    if (last.x === t.x && last.y === t.y) return;
    // Dragging back over the previous tile undoes the last step.
    if (path.length > 1) {
      const prev = path[path.length - 2];
      if (prev.x === t.x && prev.y === t.y) {
        actions.undoStep();
        return;
      }
    }
    if (path.some((p) => p.x === t.x && p.y === t.y)) return;
    if (!isAdjacent(last, t)) return;
    actions.select(t);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    actions.wakeAudio();
    const p = posOf(e);
    const btn = buttonAt(p.x, p.y);
    if (btn) {
      actions.press(btn);
      return;
    }
    if (state.screen !== 'playing') return;
    const t = tileAt(state.layout, p.x, p.y);
    if (!t) return;
    dragging = true;
    lastTile = t;
    // Starting a fresh drag on a tile already in the path restarts the word.
    if (state.path.some((q) => q.x === t.x && q.y === t.y)) actions.clearPath();
    addTile(t);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || state.screen !== 'playing') return;
    const p = posOf(e);
    const t = tileAt(state.layout, p.x, p.y);
    if (t && (!lastTile || t.x !== lastTile.x || t.y !== lastTile.y)) {
      lastTile = t;
      addTile(t);
    }
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    lastTile = null;
    if (e && e.type === 'pointerup' && state.screen === 'playing') {
      actions.release();
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  // Keyboard: arrows move a cursor, Enter/Space adds the tile, Backspace
  // undoes a step, Enter submits when the word is long enough, S submits,
  // C clears, P pauses, M mutes, Esc clears or pauses.
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key;
    if (key === 'm' || key === 'M') {
      actions.press('mute');
      return;
    }
    if (key === 'p' || key === 'P' || key === 'Escape') {
      if (state.screen === 'playing') actions.press('pause');
      else if (state.screen === 'paused') actions.press('resume');
      else if (state.screen === 'title' || state.screen === 'over') actions.clearPath();
      return;
    }
    if (state.screen === 'title' && (key === 'Enter' || key === ' ')) {
      e.preventDefault();
      actions.press('play');
      return;
    }
    if (state.screen === 'over' && key === 'Enter') {
      actions.press('again');
      return;
    }
    if (state.screen !== 'playing') return;
    if (key === 'Enter') {
      if (state.path.length >= 3) actions.press('submit');
      return;
    }
    if (key === 'Backspace') {
      actions.undoStep();
      return;
    }
    if (key === 's' || key === 'S') {
      actions.press('submit');
      return;
    }
    if (key === 'c' || key === 'C') {
      actions.clearPath();
      return;
    }
    const moves = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    const mv = moves[key];
    if (mv) {
      e.preventDefault();
      const cur = state.cursor || { x: 2, y: 2 };
      const nx = Math.max(0, Math.min(GRID - 1, cur.x + mv.x));
      const ny = Math.max(0, Math.min(GRID - 1, cur.y + mv.y));
      state.cursor = { x: nx, y: ny };
      if (state.path.length > 0) addTile({ x: nx, y: ny });
    }
    if (key === ' ') {
      e.preventDefault();
      const cur = state.cursor || { x: 2, y: 2 };
      addTile(cur);
    }
  });
}
