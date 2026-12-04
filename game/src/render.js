// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Flat
// tiles and panels, canvas text for the HUD. The grid sits left; the right
// panel holds score, clock, loom meter, the word being spelled and the
// words already found. Woven threads are coloured lines across their tiles.

import { CONFIG } from './config.js';
import { DEFAULT_MESSAGE } from './world.js';
import { t } from './strings.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FIELD = { width: 1280, height: 720 };
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Grid geometry (logical pixels).
const TILE = 96;
const GAP = 10;
const GRID_X = 64;
const GRID_Y = 110;
const GRID_W = CONFIG.GRID * TILE + (CONFIG.GRID - 1) * GAP;

// Right panel.
const PANEL_X = 640;
const PANEL_W = 576;

const COLORS = {
  backdrop: '#171009',
  board: '#241a12',
  panel: '#2a1e14',
  panelLine: '#4a3524',
  tile: '#f5efe6',
  tilePath: '#c9a86a',
  text: '#f5efe6',
  dark: '#2b1a12',
  muted: '#b8a88f',
  gold: '#c9a86a',
  maroon: '#6b1d2a',
  teal: '#2f5d50',
  orange: '#d97b29',
  good: '#7ec98a',
  bad: '#e5534b',
};

function tileCenter(index) {
  const r = Math.floor(index / CONFIG.GRID);
  const c = index % CONFIG.GRID;
  return {
    x: GRID_X + c * (TILE + GAP) + TILE / 2,
    y: GRID_Y + r * (TILE + GAP) + TILE / 2,
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view.dpr = dpr;
    view.scale = Math.min(cssW / FIELD.width, cssH / FIELD.height);
    view.x = (cssW - FIELD.width * view.scale) / 2;
    view.y = (cssH - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** CSS-pixel point -> tile index, or -1. */
  function tileAt(cssX, cssY) {
    const lx = (cssX - view.x) / view.scale;
    const ly = (cssY - view.y) / view.scale;
    const c = Math.floor((lx - GRID_X) / (TILE + GAP));
    const r = Math.floor((ly - GRID_Y) / (TILE + GAP));
    if (r < 0 || r >= CONFIG.GRID || c < 0 || c >= CONFIG.GRID) return -1;
    const ox = lx - (GRID_X + c * (TILE + GAP));
    const oy = ly - (GRID_Y + r * (TILE + GAP));
    if (ox < 0 || ox > TILE || oy < 0 || oy > TILE) return -1;
    return r * CONFIG.GRID + c;
  }

  const hintRect = { x: PANEL_X + 24, y: 560, w: 168, h: 56 };
  const soundRect = { x: PANEL_X + 204, y: 560, w: 168, h: 56 };
  const langRect = { x: PANEL_X + 384, y: 560, w: 168, h: 56 };
  const quitRect = { x: PANEL_X + 24, y: 628, w: 528, h: 40 };
  // The quit button drawn inside a title/pause/over panel, if any.
  let panelQuitRect = null;

  /** CSS-pixel point -> 'hint' | 'sound' | 'lang' | 'quit' | null. */
  function hitButton(cssX, cssY) {
    const lx = (cssX - view.x) / view.scale;
    const ly = (cssY - view.y) / view.scale;
    for (const [name, r] of [['hint', hintRect], ['sound', soundRect], ['lang', langRect], ['quit', quitRect]]) {
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return name;
    }
    return null;
  }

  /** CSS-pixel point -> 'quit' | null, for the quit button inside a panel. */
  function hitPanelButton(cssX, cssY) {
    if (!panelQuitRect) return null;
    const lx = (cssX - view.x) / view.scale;
    const ly = (cssY - view.y) / view.scale;
    const r = panelQuitRect;
    if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return 'quit';
    return null;
  }

  function drawTimer(state) {
    const total = CONFIG.ROUND_SECONDS;
    const frac = Math.max(0, state.timeLeft / total);
    const x = GRID_X;
    const y = 66;
    const w = GRID_W;
    context.fillStyle = '#3a2c1e';
    roundRect(x, y, w, 16, 8);
    context.fill();
    context.fillStyle = state.timeLeft <= 10 ? COLORS.bad : COLORS.gold;
    if (frac > 0) {
      roundRect(x, y, Math.max(16, w * frac), 16, 8);
      context.fill();
    }
    // Seconds sit at the header's far right, above the panel's top edge.
    const secs = Math.ceil(state.timeLeft);
    text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, FIELD.width - 64, y - 32, 22, state.timeLeft <= 10 ? COLORS.bad : COLORS.text, 'right', '700');
  }

  function drawGrid(state, now, cursor) {
    // Phase 1: tile backgrounds (+ rings on woven-thread tiles).
    for (let i = 0; i < state.grid.length; i++) {
      const cell = state.grid[i];
      const [r, c] = [Math.floor(i / CONFIG.GRID), i % CONFIG.GRID];
      const x = GRID_X + c * (TILE + GAP);
      const y = GRID_Y + r * (TILE + GAP);
      context.fillStyle = state.path.includes(i) ? COLORS.tilePath : COLORS.tile;
      roundRect(x, y, TILE, TILE, 14);
      context.fill();
      if (cell.thread >= 0 && state.threads[cell.thread] && state.threads[cell.thread].found) {
        context.strokeStyle = state.threads[cell.thread].color;
        context.lineWidth = 5;
        roundRect(x + 3, y + 3, TILE - 6, TILE - 6, 11);
        context.stroke();
      }
    }
    // Phase 2: woven threads as coloured lines across their tiles, then the
    // gold flash that follows a weave.
    for (let t = 0; t < state.threads.length; t++) {
      const thread = state.threads[t];
      if (!thread.found) continue;
      context.strokeStyle = thread.color;
      context.globalAlpha = 0.55;
      context.lineWidth = 12;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      thread.path.forEach((cell, i) => {
        const p = tileCenter(cell);
        if (i === 0) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
      });
      context.stroke();
      context.globalAlpha = 1;
    }
    if (state.flash > 0 && now !== undefined) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 120);
      context.globalAlpha = 0.25 + 0.3 * pulse;
      context.fillStyle = COLORS.gold;
      roundRect(GRID_X - 8, GRID_Y - 8, GRID_W + 16, GRID_W + 16, 18);
      context.fill();
      context.globalAlpha = 1;
    }
    // Phase 3: letters, star/gold marks, the drag path, hint and cursor.
    const pathSet = new Set(state.path);
    for (let i = 0; i < state.grid.length; i++) {
      const cell = state.grid[i];
      const [r, c] = [Math.floor(i / CONFIG.GRID), i % CONFIG.GRID];
      const x = GRID_X + c * (TILE + GAP);
      const y = GRID_Y + r * (TILE + GAP);
      if (cell.star) text('★', x + TILE - 12, y + 24, 20, COLORS.maroon, 'right', '700');
      if (cell.gold) text('◆', x + 12, y + 24, 16, '#8a6d1f', 'left', '700');
      text(cell.letter, x + TILE / 2, y + TILE / 2 + 17, 46, pathSet.has(i) ? '#4a2f10' : COLORS.dark, 'center', '700');
    }
    // The path's connecting line, over the tiles.
    if (state.path.length > 1) {
      context.strokeStyle = '#7a5a24';
      context.lineWidth = 7;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      state.path.forEach((cell, i) => {
        const p = tileCenter(cell);
        if (i === 0) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
      });
      context.stroke();
    }
    // Hint tile: a pulsing ring.
    if (state.hintTile >= 0 && now !== undefined) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 150);
      const p = tileCenter(state.hintTile);
      context.strokeStyle = COLORS.orange;
      context.lineWidth = 4 + 3 * pulse;
      context.beginPath();
      context.arc(p.x, p.y, TILE / 2 - 4, 0, Math.PI * 2);
      context.stroke();
    }
    // Keyboard cursor: a faint ring on its tile.
    if (cursor !== undefined && cursor >= 0) {
      const p = tileCenter(cursor);
      context.strokeStyle = 'rgba(245,239,230,0.55)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, TILE / 2 - 8, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPanel(state, best, ui) {
    const L = (ui && ui.lang) || 'en';
    const x = PANEL_X;
    context.fillStyle = COLORS.panel;
    roundRect(x, 40, PANEL_W, 640, 18);
    context.fill();
    context.strokeStyle = COLORS.panelLine;
    context.lineWidth = 2;
    roundRect(x, 40, PANEL_W, 640, 18);
    context.stroke();

    let y = 96;
    text(t(L, 'score'), x + 24, y, 18, COLORS.muted, 'left', '700');
    text(String(state.score), x + 24, y + 52, 52, COLORS.text, 'left', '700');
    text(`${t(L, 'best')} ${Math.max(best, state.score)}`, x + PANEL_W - 24, y + 8, 18, COLORS.muted, 'right', '700');
    y += 84;
    const mult = 1 + Math.floor(state.combo / CONFIG.COMBO_STEP);
    text(t(L, 'combo', state.combo, Math.min(mult, CONFIG.COMBO_MAX_MULT)), x + 24, y, 20, state.combo >= 3 ? COLORS.gold : COLORS.muted, 'left', '700');
    y += 44;
    // Loom meter: threads woven in the CURRENT pattern (0-4).
    const wovenNow = state.threads.filter((tt) => tt.found).length;
    text(t(L, 'loom', wovenNow), x + 24, y, 20, COLORS.text, 'left', '700');
    y += 16;
    for (let t = 0; t < 4; t++) {
      const cx = x + 40 + t * 44;
      const cy = y + 20;
      const thread = state.threads[t];
      context.fillStyle = thread && thread.found ? thread.color : '#4a3524';
      context.beginPath();
      context.arc(cx, cy, 13, 0, Math.PI * 2);
      context.fill();
      if (thread && thread.found) {
        context.strokeStyle = COLORS.text;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, cy, 13, 0, Math.PI * 2);
        context.stroke();
      }
    }
    y += 62;
    // The word being spelled + its preview.
    const word = state.path.map((i) => state.grid[i].letter).join('');
    text(word || '—', x + 24, y, 34, word ? COLORS.gold : COLORS.muted, 'left', '700');
    y += 30;
    text(word ? (ui.preview || '') : t(L, 'currentWordEmpty'), x + 24, y, 18, COLORS.muted, 'left');
    y += 44;
    // Feedback message (the default line is translated; live word
    // feedback stays English — the words are English).
    const msgColor = state.messageKind === 'good' ? COLORS.good : state.messageKind === 'bad' ? COLORS.bad : COLORS.muted;
    const msgText = state.message === DEFAULT_MESSAGE ? t(L, 'currentWordEmpty') : state.message;
    text(msgText, x + 24, y, 20, msgColor, 'left', '700');
    y += 52;
    text(t(L, 'found'), x + 24, y, 18, COLORS.muted, 'left', '700');
    y += 28;
    const found = state.foundList.slice(-5);
    if (found.length === 0) text(t(L, 'foundEmpty'), x + 24, y, 18, COLORS.muted, 'left');
    for (let i = 0; i < found.length; i++) {
      text(`${found[i].word}  +${found[i].points}`, x + 24, y + i * 26, 18, COLORS.text, 'left');
    }
    // Buttons: hint, sound, language — then quit, full width.
    const hintReady = state.hintCooldown <= 0;
    context.fillStyle = hintReady ? COLORS.gold : '#4a3524';
    roundRect(hintRect.x, hintRect.y, hintRect.w, hintRect.h, 12);
    context.fill();
    text(hintReady ? t(L, 'hint') : t(L, 'hintWait', Math.ceil(state.hintCooldown)), hintRect.x + hintRect.w / 2, hintRect.y + 36, 19, hintReady ? COLORS.dark : COLORS.muted, 'center', '700');
    context.fillStyle = COLORS.teal;
    roundRect(soundRect.x, soundRect.y, soundRect.w, soundRect.h, 12);
    context.fill();
    text(ui.muted ? t(L, 'soundOff') : t(L, 'soundOn'), soundRect.x + soundRect.w / 2, soundRect.y + 36, 19, COLORS.text, 'center', '700');
    context.fillStyle = '#4a3524';
    roundRect(langRect.x, langRect.y, langRect.w, langRect.h, 12);
    context.fill();
    text(t(L, 'langButton'), langRect.x + langRect.w / 2, langRect.y + 36, 19, COLORS.text, 'center', '700');
    context.fillStyle = COLORS.maroon;
    roundRect(quitRect.x, quitRect.y, quitRect.w, quitRect.h, 12);
    context.fill();
    text(t(L, 'quit'), quitRect.x + quitRect.w / 2, quitRect.y + 28, 19, COLORS.text, 'center', '700');
  }

  function drawScreenPanel(title, lines, prompt, accent, withQuit, lang) {
    panelQuitRect = null;
    context.fillStyle = 'rgba(10, 6, 3, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 860;
    const h = 150 + lines.length * 34 + 70 + (withQuit ? 68 : 0);
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = COLORS.panel;
    roundRect(x, y, w, h, 20);
    context.fill();
    context.strokeStyle = COLORS.gold;
    context.lineWidth = 3;
    roundRect(x, y, w, h, 20);
    context.stroke();
    text(title, FIELD.width / 2, y + 76, 52, accent || COLORS.gold, 'center', '700');
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], FIELD.width / 2, y + 126 + i * 34, 22, COLORS.text, 'center');
    }
    if (withQuit) {
      panelQuitRect = { x: FIELD.width / 2 - 140, y: y + h - 108, w: 280, h: 52 };
      context.fillStyle = COLORS.maroon;
      roundRect(panelQuitRect.x, panelQuitRect.y, panelQuitRect.w, panelQuitRect.h, 12);
      context.fill();
      text(t(lang || 'en', 'quit'), FIELD.width / 2, y + h - 108 + 35, 20, COLORS.text, 'center', '700');
    }
    text(prompt, FIELD.width / 2, y + h - 32, 22, COLORS.gold, 'center', '700');
  }

  function draw(state, screen, best, ui) {
    const now = (ui && ui.now) || 0;
    const L = (ui && ui.lang) || 'en';
    const dpr = view.dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = COLORS.backdrop;
    context.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    context.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
    // Title + timer (the title screen hides the clock: the board behind
    // the panel needs no countdown).
    text('WORDLOOM', GRID_X, 52, 40, COLORS.gold, 'left', '700');
    text(t(L, 'tagline'), GRID_X + 268, 48, 20, COLORS.muted, 'left');
    if (screen !== SCREEN_TITLE) drawTimer(state);
    drawGrid(state, now, ui ? ui.cursor : -1);
    drawPanel(state, best, ui || {});
    text(t(L, 'controls'), GRID_X, 676, 16, COLORS.muted, 'left');

    if (screen === SCREEN_TITLE) {
      const lines = t(L, 'titleLines').concat(best > 0 ? [`${t(L, 'best')}: ${best}`] : []);
      drawScreenPanel('WORDLOOM', lines, t(L, 'titlePrompt'), undefined, false, L);
    } else if (screen === SCREEN_PAUSED) {
      drawScreenPanel(t(L, 'pausedTitle'), t(L, 'pausedLines'), t(L, 'pausedPrompt'), undefined, true, L);
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `${t(L, 'score')} ${state.score}   •   ${t(L, 'best')} ${Math.max(best, state.score)}`,
        `${state.wordsFound} words found   •   ${state.threadsFound} threads woven   •   ${state.patternsDone} patterns done`,
        `Best combo x${Math.min(1 + Math.floor(state.bestCombo / CONFIG.COMBO_STEP), CONFIG.COMBO_MAX_MULT)} (${state.bestCombo} words in a row)`,
        '',
        state.score >= best && state.score > 0 ? t(L, 'overNewBest') : t(L, 'overTip'),
      ];
      drawScreenPanel(t(L, 'overTitle'), lines, t(L, 'overPrompt'), undefined, true, L);
    }
  }

  /** Logical point -> canvas (viewport) point, for automated tests. */
  function toScreen(lx, ly) {
    return { x: view.x + lx * view.scale, y: view.y + ly * view.scale };
  }

  /** Canvas (viewport) point of a tile centre, for automated tests. */
  function tileCenterScreen(i) {
    const p = tileCenter(i);
    return toScreen(p.x, p.y);
  }

  /** Canvas (viewport) point of the panel quit button's centre, or null. */
  function panelQuitCenter() {
    if (!panelQuitRect) return null;
    return toScreen(panelQuitRect.x + panelQuitRect.w / 2, panelQuitRect.y + panelQuitRect.h / 2);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, tileAt, tileCenter: tileCenterScreen, toScreen, panelQuitCenter, hitButton, hitPanelButton };
}
