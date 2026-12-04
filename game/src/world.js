// world.js — Wordloom's rules and state. No drawing, no browser in it.
// Pure logic so Node tests can import it too.
//
// The game: a 5x5 grid of letter tiles. Drag a path through neighbouring
// tiles (8 directions, no tile twice) to spell a word of 3-8 letters.
// The twist: 4 hidden "pattern threads" (seed words) are woven into every
// board as paths. Finding one weaves its thread onto the board (a coloured
// line that stays). Weave all 4 and the pattern completes: +200 and a fresh
// board. A word that crosses a woven thread earns +10 per crossing
// (cross-weave). Consecutive valid words build a combo multiplier.

import { CONFIG, comboMultiplier, scoreWordLetters } from './config.js';
import { mulberry32, int, pick, shuffle } from './random.js';
import { WORDS } from './words.js';

export const EVENT_WORD = 1; // a valid word scored
export const EVENT_THREAD = 2; // a pattern thread was woven
export const EVENT_PATTERN = 4; // the whole pattern completed
export const EVENT_INVALID = 8; // the submitted path was not a word
export const EVENT_OVER = 16; // time ran out

// The default HUD message (shown before the first word). The renderer
// translates this one line; live feedback ("CORN +78") stays English.
export const DEFAULT_MESSAGE = 'Drag through letters to spell a word!';

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export const WORD_SET = new Set(WORDS);
// Every prefix of every word, for the autopilot's search and live feedback.
export const PREFIX_SET = new Set();
for (const w of WORDS) for (let i = 1; i < w.length; i++) PREFIX_SET.add(w.slice(0, i));

export function rowCol(index) {
  return [Math.floor(index / CONFIG.GRID), index % CONFIG.GRID];
}

export function isAdjacent(a, b) {
  const [ra, ca] = rowCol(a);
  const [rb, cb] = rowCol(b);
  return Math.max(Math.abs(ra - rb), Math.abs(ca - cb)) === 1;
}

/** A random self-avoiding walk of `length` cells, or null when it gets stuck. */
function randomWalk(rng, length, blocked) {
  const cells = new Set(blocked);
  const start = int(rng, CONFIG.GRID * CONFIG.GRID);
  if (cells.has(start)) return null;
  const path = [start];
  cells.add(start);
  while (path.length < length) {
    const [r, c] = rowCol(path[path.length - 1]);
    const options = [];
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= CONFIG.GRID || nc < 0 || nc >= CONFIG.GRID) continue;
      const ni = nr * CONFIG.GRID + nc;
      if (!cells.has(ni)) options.push(ni);
    }
    if (options.length === 0) return null;
    const next = pick(rng, options);
    path.push(next);
    cells.add(next);
  }
  return path;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    grid: [], // { letter, star, gold, thread } per cell
    threads: [], // { word, path, found, color }
    foundWords: new Set(),
    foundList: [], // { word, points } newest last
    score: 0,
    combo: 0,
    bestCombo: 0,
    wordsFound: 0,
    threadsFound: 0,
    patternsDone: 0,
    timeLeft: CONFIG.ROUND_SECONDS,
    over: false,
    hintCooldown: 0,
    hintTile: -1,
    path: [], // indices of the path being dragged
    message: '', // last feedback line for the HUD
    messageKind: '', // 'good' | 'bad' | 'info'
    flash: 0, // counts down after a thread/pattern, for the renderer
  };

  function placeBoard() {
    // Pick seed words: 4 distinct words, lengths 4-7, that fit as paths.
    const candidates = shuffle(rng, WORDS.filter((w) => w.length >= 4 && w.length <= 7));
    const threads = [];
    const usedCells = new Set();
    const letters = new Array(CONFIG.GRID * CONFIG.GRID).fill('');
    for (const word of candidates) {
      if (threads.length >= CONFIG.SEED_WORDS_PER_BOARD) break;
      let path = null;
      for (let attempt = 0; attempt < 40 && !path; attempt++) {
        path = randomWalk(rng, word.length, usedCells);
      }
      if (!path) continue;
      for (let i = 0; i < word.length; i++) {
        letters[path[i]] = word[i];
        usedCells.add(path[i]);
      }
      threads.push({
        word,
        path,
        found: false,
        color: CONFIG.PALETTES[state.patternsDone % CONFIG.PALETTES.length][threads.length % 5],
      });
    }
    // Fill the rest with weighted random letters.
    for (let i = 0; i < letters.length; i++) {
      if (letters[i] === '') letters[i] = weightedLetter(rng);
    }
    // Star and gold tiles on random cells.
    const spots = shuffle(rng, [...Array(letters.length).keys()]);
    const grid = letters.map((letter) => ({ letter, star: false, gold: false, thread: -1 }));
    for (let i = 0; i < CONFIG.STAR_TILES; i++) grid[spots[i]].star = true;
    for (let i = 0; i < CONFIG.GOLD_TILES; i++) grid[spots[CONFIG.STAR_TILES + i]].gold = true;
    for (let t = 0; t < threads.length; t++) {
      for (const cell of threads[t].path) grid[cell].thread = t;
    }
    state.grid = grid;
    state.threads = threads;
    state.hintTile = -1;
  }

  function weightedLetter(r) {
    let total = 0;
    for (const [, w] of CONFIG.LETTER_FREQ) total += w;
    let roll = r() * total;
    for (const [ch, w] of CONFIG.LETTER_FREQ) {
      roll -= w;
      if (roll <= 0) return ch;
    }
    return 'E';
  }

  function reset() {
    state.foundWords = new Set();
    state.foundList = [];
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.wordsFound = 0;
    state.threadsFound = 0;
    state.patternsDone = 0;
    state.timeLeft = CONFIG.ROUND_SECONDS;
    state.over = false;
    state.hintCooldown = 0;
    state.hintTile = -1;
    state.path = [];
    state.message = DEFAULT_MESSAGE;
    state.messageKind = 'info';
    state.flash = 0;
    placeBoard();
  }

  function pathWord(path) {
    return path.map((i) => state.grid[i].letter).join('');
  }

  function startPath(index) {
    state.path = [index];
    state.hintTile = -1;
  }

  /** Extend the drag to `index`; returns true when the tile joined the path. */
  function extendPath(index) {
    const path = state.path;
    if (path.length === 0) return false;
    if (path.length >= CONFIG.MAX_WORD) return false;
    if (path.includes(index)) {
      // Dragging back over the previous tile unwinds one step.
      if (path.length > 1 && path[path.length - 2] === index) {
        path.pop();
        return true;
      }
      return false;
    }
    if (!isAdjacent(path[path.length - 1], index)) return false;
    path.push(index);
    return true;
  }

  function cancelPath() {
    state.path = [];
  }

  /** Score the current path. Returns an EVENT_* bitmask. */
  function submitPath() {
    const path = state.path;
    state.path = [];
    if (path.length < CONFIG.MIN_WORD) {
      state.message = `Words need ${CONFIG.MIN_WORD}+ letters.`;
      state.messageKind = 'bad';
      state.combo = 0;
      return EVENT_INVALID;
    }
    const word = pathWord(path);
    if (!WORD_SET.has(word)) {
      state.message = `${word} is not a word.`;
      state.messageKind = 'bad';
      state.combo = 0;
      return EVENT_INVALID;
    }
    if (state.foundWords.has(word)) {
      state.message = `${word} already found.`;
      state.messageKind = 'bad';
      state.combo = 0;
      return EVENT_INVALID;
    }
    const goldPositions = new Set();
    let hasStar = false;
    for (let i = 0; i < path.length; i++) {
      if (state.grid[path[i]].gold) goldPositions.add(i);
      if (state.grid[path[i]].star) hasStar = true;
    }
    const { base } = scoreWordLetters(word, goldPositions);
    const mult = comboMultiplier(state.combo);
    let points = base * mult * (hasStar ? 2 : 1);
    // Cross-weave: +10 per woven-thread cell this path crosses (not its own).
    let crossings = 0;
    const threadIndex = state.threads.findIndex((t) => t.word === word && !t.found);
    for (const cell of path) {
      const t = state.grid[cell].thread;
      if (t >= 0 && state.threads[t].found && t !== threadIndex) crossings++;
    }
    points += crossings * CONFIG.CROSS_WEAVE_BONUS;

    let events = EVENT_WORD;
    let note = `+${points}`;
    if (threadIndex >= 0) {
      const thread = state.threads[threadIndex];
      thread.found = true;
      state.threadsFound += 1;
      points += CONFIG.LOOM_PER_PATTERN;
      note = `Thread woven! +${points}`;
      state.flash = 1.2;
      events |= EVENT_THREAD;
      if (state.threads.every((t) => t.found)) {
        points += CONFIG.PATTERN_BONUS;
        state.patternsDone += 1;
        note = `Pattern complete! +${points}`;
        events |= EVENT_PATTERN;
        state.flash = 2;
      }
    } else if (crossings > 0) {
      note = `Cross-weave x${crossings}! +${points}`;
    } else if (hasStar) {
      note = `Star word! +${points}`;
    }
    state.score += points;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.wordsFound += 1;
    state.foundWords.add(word);
    state.foundList.push({ word, points });
    if (state.foundList.length > 6) state.foundList.shift();
    state.message = `${word} — ${note}`;
    state.messageKind = 'good';
    if (events & EVENT_PATTERN) {
      // Fresh board, same round: the loom keeps weaving.
      placeBoard();
    } else if (findWordPath() === null) {
      // Nothing left to find on this board: fresh letters, same round.
      placeBoard();
      state.message = `${word} — ${note} Fresh letters!`;
    }
    return events;
  }

  /** A hint: light up the first tile of an unwoven thread. 15 s cooldown. */
  function hint() {
    if (state.hintCooldown > 0 || state.over) return false;
    const thread = state.threads.find((t) => !t.found);
    if (!thread) {
      state.message = 'No threads left — find any word!';
      state.messageKind = 'info';
      return false;
    }
    state.hintTile = thread.path[0];
    state.hintCooldown = CONFIG.HINT_COOLDOWN_S;
    state.message = `Hint: a thread starts on the glowing tile.`;
    state.messageKind = 'info';
    return true;
  }

  function tick(dt) {
    if (state.over) return EVENT_OVER;
    state.timeLeft -= dt;
    if (state.hintCooldown > 0) state.hintCooldown = Math.max(0, state.hintCooldown - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    // Once a second, while the player is not mid-drag: if the board has no
    // word left to find, deal fresh letters so the game never stalls.
    state.stuckCheck = (state.stuckCheck || 0) + dt;
    if (state.stuckCheck >= 1 && state.path.length === 0) {
      state.stuckCheck = 0;
      if (findWordPath() === null) {
        placeBoard();
        state.message = 'Fresh letters — the board ran dry!';
        state.messageKind = 'info';
      }
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.path = [];
      return EVENT_OVER;
    }
    return 0;
  }

  /**
   * Find a playable word path on the current board (for the screenshot
   * autopilot): depth-first search with prefix pruning, longest first.
   * Returns { word, path } or null.
   */
  function findWordPath() {
    const n = CONFIG.GRID;
    let best = null;
    const visited = new Set();
    function dfs(cell, word, path) {
      if (WORD_SET.has(word) && !state.foundWords.has(word) && word.length >= CONFIG.MIN_WORD) {
        if (!best || word.length > best.word.length) best = { word, path: path.slice() };
      }
      if (word.length >= CONFIG.MAX_WORD) return;
      if (!PREFIX_SET.has(word)) return;
      const [r, c] = rowCol(cell);
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        const ni = nr * n + nc;
        if (visited.has(ni)) continue;
        visited.add(ni);
        path.push(ni);
        dfs(ni, word + state.grid[ni].letter, path);
        path.pop();
        visited.delete(ni);
      }
    }
    for (let i = 0; i < n * n; i++) {
      visited.add(i);
      dfs(i, state.grid[i].letter, [i]);
      visited.delete(i);
    }
    return best;
  }

  reset();
  return { state, reset, startPath, extendPath, cancelPath, submitPath, hint, tick, findWordPath, pathWord };
}
