// WORD AVALANCHE — synthesized sound. Every effect is an oscillator
// through a gain envelope, so the game needs no audio files and makes no
// network request. The AudioContext starts on the first user gesture
// (browsers refuse sound before one) and stays muted when the player
// asked for silence.

let ctx = null;
let muted = false;
try {
  muted = localStorage.getItem('word-avalanche-muted') === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = !!value;
  try {
    localStorage.setItem('word-avalanche-muted', muted ? '1' : '0');
  } catch {
    // Private mode or no storage: the mute still holds for this session.
  }
}

// Make sure an AudioContext exists (call from a user gesture).
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
}

function tone(freq, startIn, dur, type, vol) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + startIn;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  // Short blip while a tile joins the selection.
  select() {
    tone(520, 0, 0.07, 'sine', 0.12);
  },
  // A rising arpeggio when a word clears; longer words climb higher.
  word(length) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
    const steps = Math.min(2 + length, notes.length);
    for (let i = 0; i < steps; i++) tone(notes[i], i * 0.055, 0.16, 'triangle', 0.16);
  },
  // Low buzz when a word is not in the dictionary.
  invalid() {
    tone(140, 0, 0.18, 'sawtooth', 0.1);
    tone(110, 0.05, 0.2, 'sawtooth', 0.08);
  },
  // Soft tick as tiles cascade down.
  cascade() {
    tone(880, 0, 0.05, 'sine', 0.06);
  },
  // Little fanfare on level-up.
  levelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.16));
  },
  // Last-seconds tick.
  tick() {
    tone(1200, 0, 0.04, 'square', 0.05);
  },
  // Game over: three descending notes.
  gameOver() {
    [392, 329.63, 261.63].forEach((f, i) => tone(f, i * 0.16, 0.3, 'triangle', 0.14));
  },
};
