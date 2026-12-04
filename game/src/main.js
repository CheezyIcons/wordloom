// Boot and the one loop: path events and actions are taken every frame, the
// clock advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the board. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CONFIG, scoreWordLetters, comboMultiplier } from './config.js';
import { mulberry32 } from './random.js';
import { WORD_SET } from './world.js';
import { createWorld, EVENT_WORD, EVENT_THREAD, EVENT_PATTERN, EVENT_INVALID, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_HINT, ACTION_MUTE, ACTION_QUIT, ACTION_LANG, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const BEST_KEY = 'wordloom.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

// Debug handle for automated tests (and nothing else): the test drives the
// game through real pointer/keyboard events and reads state through this.
window.__wordloom = { world, renderer, version: 1 };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Live preview of the word being dragged: points if it is a word, else a nudge. */
function preview() {
  const word = world.pathWord(world.state.path);
  if (word.length < CONFIG.MIN_WORD) return `${word} — keep going…`;
  if (!WORD_SET.has(word)) return `${word} — not a word`;
  if (world.state.foundWords.has(word)) return `${word} — already found`;
  const gold = new Set();
  let star = false;
  world.state.path.forEach((cell, i) => {
    if (world.state.grid[cell].gold) gold.add(i);
    if (world.state.grid[cell].star) star = true;
  });
  const { base } = scoreWordLetters(word, gold);
  const points = base * comboMultiplier(world.state.combo) * (star ? 2 : 1);
  return `${word} — ${points} pts${star ? ' (star x2!)' : ''}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__wordloom.screen = () => scene.screen;
  if (scene.demoPath && scene.demoPath.length > 0) {
    world.startPath(scene.demoPath[0]);
    for (let i = 1; i < scene.demoPath.length; i++) world.extendPath(scene.demoPath[i]);
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { now: performance.now(), cursor: -1, muted: false, preview: preview(), lang: 'en' });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.tileAt(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let lang = 'en';
  window.__wordloom.screen = () => screen;
  window.__wordloom.lang = () => lang;
  let accumulator = 0;
  let last = performance.now();
  let lastTickSecond = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    lastTickSecond = -1;
    screen = SCREEN_PLAY;
    announce('Playing. 90 seconds. Weave the threads!');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Time's up. Score ${world.state.score}. Best ${best}.`);
  }

  function submitCurrentPath() {
    const events = world.submitPath();
    if (events & EVENT_PATTERN) audio.pattern();
    else if (events & EVENT_THREAD) audio.thread();
    else if (events & EVENT_WORD) audio.good(world.state.combo);
    else if (events & EVENT_INVALID) audio.bad();
  }

  function quitToTitle() {
    world.cancelPath();
    screen = SCREEN_TITLE;
    announce('Wordloom. Press Space or click to start.');
  }

  function handlePath() {
    for (const event of input.takePath()) {
      if (event.kind === 'tap') {
        // Buttons work on every screen: HUD buttons in play, the panel's
        // quit button on the paused / game-over screens.
        const button = renderer.hitButton(event.x, event.y) || renderer.hitPanelButton(event.x, event.y);
        if (button === 'hint' && screen === SCREEN_PLAY) {
          if (world.hint()) announce('Hint: a thread starts on the glowing tile.');
        } else if (button === 'sound') {
          audio.toggleMute();
        } else if (button === 'lang') {
          lang = lang === 'en' ? 'vi' : 'en';
        } else if (button === 'quit' && screen !== SCREEN_TITLE) {
          quitToTitle();
        } else if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
          // A click anywhere else on the title / game-over screen starts.
          startGame();
        }
        continue;
      }
      if (screen !== SCREEN_PLAY) {
        // Clicking a tile on the title / game-over screen also starts.
        if (event.kind === 'start' && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
        continue;
      }
      if (event.kind === 'start') {
        world.startPath(event.tile);
        audio.select();
      } else if (event.kind === 'extend') {
        if (world.extendPath(event.tile)) audio.select();
      } else if (event.kind === 'key') {
        if (world.state.path.length === 0) {
          world.startPath(event.tile);
          audio.select();
        } else if (world.extendPath(event.tile)) {
          audio.select();
        }
      } else if (event.kind === 'pop') {
        const path = world.state.path;
        if (path.length > 0) path.pop();
      } else if (event.kind === 'end') {
        if (world.state.path.length > 0) submitCurrentPath();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      if (world.hint()) announce('Hint: a thread starts on the glowing tile.');
    }
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_LANG) lang = lang === 'en' ? 'vi' : 'en';
    if (actions & ACTION_QUIT && screen !== SCREEN_TITLE) quitToTitle();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePath();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.tick(STEP);
        accumulator -= STEP;
        const secs = Math.ceil(world.state.timeLeft);
        if (secs <= 10 && secs !== lastTickSecond && secs > 0) {
          lastTickSecond = secs;
          audio.tick();
        }
        if (events & EVENT_OVER) endGame();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, {
      now,
      cursor: screen === SCREEN_PLAY ? input.cursor() : -1,
      muted: audio.muted,
      preview: preview(),
      lang,
    });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordloom. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
