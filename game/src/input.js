// Keyboard and pointer input for Wordloom.
// The loop takes two queues: one-shot actions (start, pause, hint, mute) and
// path events (a drag's start / extend / end, a tap, a keyboard pop), so a
// press between two frames is never lost and never counted twice.
// Pointer drags spell words on the grid; the keyboard moves a cursor tile
// (arrows), adds it (Enter), pops one tile (Backspace) and submits (Space).

import { CONFIG } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_MUTE = 8;
export const ACTION_QUIT = 16;
export const ACTION_LANG = 32;

const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Space', 'Enter']);

export function createInput(canvas, tileAt) {
  let actions = 0;
  let pathEvents = [];
  let dragging = false;
  let cursor = 12; // centre tile of the 5x5 grid

  function pushPath(event) {
    pathEvents.push(event);
  }

  function moveCursor(dr, dc) {
    const n = CONFIG.GRID;
    const r = Math.floor(cursor / n);
    const c = cursor % n;
    const nr = Math.min(n - 1, Math.max(0, r + dr));
    const nc = Math.min(n - 1, Math.max(0, c + dc));
    cursor = nr * n + nc;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        moveCursor(0, -1);
        break;
      case 'ArrowRight':
      case 'KeyD':
        moveCursor(0, 1);
        break;
      case 'ArrowUp':
      case 'KeyW':
        moveCursor(-1, 0);
        break;
      case 'ArrowDown':
      case 'KeyS':
        moveCursor(1, 0);
        break;
      case 'Enter':
        pushPath({ kind: 'key', tile: cursor });
        // Enter also confirms: on the title / game-over screen it starts.
        actions |= ACTION_CONFIRM;
        break;
      case 'Backspace':
        pushPath({ kind: 'pop' });
        break;
      case 'Space':
        pushPath({ kind: 'end' });
        actions |= ACTION_CONFIRM;
        break;
      case 'KeyH':
        actions |= ACTION_HINT;
        break;
      case 'KeyM':
        actions |= ACTION_MUTE;
        break;
      case 'KeyQ':
        actions |= ACTION_QUIT;
        break;
      case 'KeyL':
        actions |= ACTION_LANG;
        break;
      default:
        if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
        else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
        else return;
    }
    event.preventDefault();
  });

  // A key released while the tab is hidden never sends keyup: nothing held here.
  window.addEventListener('blur', () => {
    dragging = false;
  });

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { x, y } = point(event);
    const tile = tileAt(x, y);
    if (tile >= 0) {
      dragging = true;
      pushPath({ kind: 'start', tile });
    } else {
      pushPath({ kind: 'tap', x, y });
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const { x, y } = point(event);
    const tile = tileAt(x, y);
    if (tile >= 0) pushPath({ kind: 'extend', tile });
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    pushPath({ kind: 'end' });
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return {
    /** The keyboard cursor tile (drawn as a faint ring). */
    cursor() {
      return cursor;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Path events since the last call, in order. */
    takePath() {
      const taken = pathEvents;
      pathEvents = [];
      return taken;
    },
  };
}
