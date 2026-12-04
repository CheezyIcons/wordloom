// strings.js — one job: every fixed UI label in English and Vietnamese.
// The words themselves stay English (it is an English word game); only the
// chrome around them translates. Dynamic game feedback from world.js
// ("CORN — Cross-weave x3! +78") stays English in both languages.

export const LANGS = ['en', 'vi'];

export const STRINGS = {
  en: {
    tagline: 'weave words into a tapestry',
    score: 'SCORE',
    best: 'BEST',
    combo: (n, mult) => `COMBO x${mult}  (${n} in a row)`,
    loom: (n) => `LOOM — PATTERN ${n}/4`,
    currentWordEmpty: 'Drag through letters to spell a word',
    found: 'FOUND',
    foundEmpty: 'Nothing yet — weave your first word!',
    hint: 'HINT  (H)',
    hintWait: (s) => `HINT ${s}s`,
    soundOn: 'SOUND ON  (M)',
    soundOff: 'SOUND OFF  (M)',
    langButton: 'TIẾNG VIỆT',
    quit: 'QUIT TO TITLE  (Q)',
    controls: 'Drag • Arrows + Enter • Space submit • H hint • P pause • M sound',
    titleLines: [
      'Drag through neighbouring letters to spell words of 3–8 letters.',
      'Four hidden pattern threads are woven into the board — find them',
      'to weave the tapestry. Weave all 4: +200 and a fresh board.',
      'Cross a woven thread: +10.  Star ★ doubles a word, gold ◆ a letter.',
      'Chain words without a miss to raise the combo multiplier (up to x3).',
      '90 seconds. Mouse / touch: drag. Keyboard: arrows + Enter, Space to',
      'submit, Backspace to undo, H for a hint, P to pause, M for sound.',
    ],
    titlePrompt: 'Press Space or click to start',
    pausedTitle: 'Paused',
    pausedLines: ['The loom waits for you.'],
    pausedPrompt: 'Press P to resume',
    overTitle: "Time's up!",
    overPrompt: 'Press Space or click to play again',
    overTip: 'Tip: thread words hide as paths — follow the letters.',
    overNewBest: 'A new best — the tapestry grows!',
  },
  vi: {
    tagline: 'dệt chữ thành tấm thảm',
    score: 'ĐIỂM',
    best: 'KỶ LỤC',
    combo: (n, mult) => `CHUỖI x${mult}  (${n} từ liên tiếp)`,
    loom: (n) => `KHUNG CỬI — MẪU ${n}/4`,
    currentWordEmpty: 'Kéo qua các chữ cái để ghép thành từ',
    found: 'ĐÃ TÌM',
    foundEmpty: 'Chưa có từ nào — dệt từ đầu tiên đi!',
    hint: 'GỢI Ý  (H)',
    hintWait: (s) => `GỢI Ý ${s} giây`,
    soundOn: 'BẬT TIẾNG  (M)',
    soundOff: 'TẮT TIẾNG  (M)',
    langButton: 'ENGLISH',
    quit: 'THOÁT VỀ TRANG CHÍNH  (Q)',
    controls: 'Kéo • Mũi tên + Enter • Space để nộp • H gợi ý • P tạm dừng • M tiếng',
    titleLines: [
      'Kéo qua các chữ cái kề nhau để ghép từ có 3–8 chữ cái.',
      'Bốn sợi chỉ mẫu ẩn trong bảng — tìm ra để dệt tấm thảm.',
      'Dệt đủ 4 sợi: +200 và bảng mới.',
      'Cắt qua sợi đã dệt: +10. Sao ★ nhân đôi cả từ, vàng ◆ nhân đôi một chữ.',
      'Ghép từ liên tiếp không trượt để tăng hệ số chuỗi (tối đa x3).',
      '90 giây. Chuột / cảm ứng: kéo. Bàn phím: mũi tên + Enter, Space',
      'để nộp, Backspace để lùi, H gợi ý, P tạm dừng, M bật/tắt tiếng.',
    ],
    titlePrompt: 'Bấm Space hoặc nhấp chuột để chơi',
    pausedTitle: 'Tạm dừng',
    pausedLines: ['Khung cửi đang đợi bạn.'],
    pausedPrompt: 'Bấm P để chơi tiếp',
    overTitle: 'Hết giờ!',
    overPrompt: 'Bấm Space hoặc nhấp chuột để chơi lại',
    overTip: 'Mẹo: từ chỉ mẫu ẩn thành đường đi — lần theo các chữ cái.',
    overNewBest: 'Kỷ lục mới — tấm thảm dài thêm!',
  },
};

export function t(lang, key, ...args) {
  const table = STRINGS[lang] || STRINGS.en;
  const value = table[key];
  return typeof value === 'function' ? value(...args) : value;
}
