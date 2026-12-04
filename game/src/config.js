// config.js — one job: every tunable number for Wordloom.
// No DOM, no imports. Pure data so Node tests can import it too.

export const CONFIG = {
  GRID: 5,
  ROUND_SECONDS: 90,
  MIN_WORD: 3,
  MAX_WORD: 8,

  // Loom meter: points per completed pattern.
  LOOM_PER_PATTERN: 150,
  PATTERN_BONUS: 200, // flat bonus when all 4 threads of a pattern are woven

  // Combo: multiplier = 1 + floor(combo / 3), capped at 3.
  COMBO_STEP: 3,
  COMBO_MAX_MULT: 3,

  // Cross-weave: flat bonus per earlier thread a new path crosses.
  CROSS_WEAVE_BONUS: 10,

  // Hint: cooldown between hints, in seconds.
  HINT_COOLDOWN_S: 15,

  // Board generation.
  SEED_WORDS_PER_BOARD: 4, // words deliberately placed as paths
  STAR_TILES: 2, // ★ doubles the whole word
  GOLD_TILES: 2, // ◆ doubles that letter's value

  // Letter values (Scrabble-like).
  LETTER_VALUES: {
    E: 1, A: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
    D: 2, G: 2,
    B: 3, C: 3, M: 3, P: 3,
    F: 4, H: 4, V: 4, W: 4, Y: 4,
    K: 5,
    J: 8, X: 8,
    Q: 10, Z: 10,
  },

  // Length bonus by word length (index = length).
  LENGTH_BONUS: [0, 0, 0, 0, 2, 5, 9, 14, 20],

  // Frequency weights for filler letters (common letters first).
  LETTER_FREQ: [
    ['E', 12], ['A', 9], ['R', 8], ['I', 8], ['O', 8], ['T', 7],
    ['N', 7], ['S', 7], ['L', 6], ['C', 5], ['U', 5], ['D', 5],
    ['P', 4], ['M', 4], ['H', 4], ['G', 3], ['B', 3], ['F', 2],
    ['Y', 2], ['W', 2], ['K', 2], ['V', 2], ['X', 1], ['Z', 1],
    ['J', 1], ['Q', 1],
  ],

  // Thread palettes — one per completed pattern (cycles).
  PALETTES: [
    ['#C9A86A', '#6B1D2A', '#2F5D50', '#D97B29', '#7A5A24'],
    ['#2F5D50', '#C9A86A', '#6B1D2A', '#4E7A6B', '#D97B29'],
    ['#D97B29', '#2F5D50', '#C9A86A', '#6B1D2A', '#8A6D3B'],
    ['#6B1D2A', '#D97B29', '#2F5D50', '#C9A86A', '#5B2A33'],
  ],
};

// Score a word before multipliers. Returns { base, letters } where base
// already includes the length bonus and gold-letter doubling.
export function scoreWordLetters(word, goldPositions = new Set()) {
  let letters = 0;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    let v = CONFIG.LETTER_VALUES[ch] ?? 1;
    if (goldPositions.has(i)) v *= 2;
    letters += v;
  }
  const bonus = CONFIG.LENGTH_BONUS[Math.min(word.length, 8)] ?? 20;
  return { base: letters + bonus, letters };
}

export function comboMultiplier(combo) {
  return Math.min(1 + Math.floor(combo / CONFIG.COMBO_STEP), CONFIG.COMBO_MAX_MULT);
}
