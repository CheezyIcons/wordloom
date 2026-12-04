// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (always
// take the longest word the board offers), so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 45;
const END_LIMIT_SECONDS = 600;

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it, the best score to show and,
 * for the play scene, a half-finished drag to draw.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0, demoPath: null };
  }
  const playFor = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(playFor / STEP);
  // Human pace: one word about every 1.5 s, so the scores on screen look
  // like a person's game, not a machine's.
  const WORD_EVERY_STEPS = 90;
  let sinceSubmit = WORD_EVERY_STEPS;
  for (let index = 0; index < steps; index += 1) {
    if (world.state.over) break;
    sinceSubmit += 1;
    if (world.state.path.length === 0 && sinceSubmit >= WORD_EVERY_STEPS) {
      const found = world.findWordPath();
      if (found) {
        world.startPath(found.path[0]);
        for (let i = 1; i < found.path.length; i++) world.extendPath(found.path[i]);
        world.submitPath();
        sinceSubmit = 0;
      }
    }
    world.tick(STEP);
  }
  if (world.state.over) {
    return { screen: SCREEN_OVER, best: world.state.score, demoPath: null };
  }
  // Leave a fresh drag half-drawn so the play shot shows the spelling itself:
  // the whole next word, so its preview reads as a real word with points.
  const next = world.findWordPath();
  const demoPath = next ? next.path : null;
  return { screen: SCREEN_PLAY, best: world.state.score, demoPath };
}
