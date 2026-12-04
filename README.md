# wordloom

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/cheezyicons/wordloom/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/cheezyicons/wordloom/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wordloom — weave words into a tapestry. A 90-second word game on a 5×5 letter grid: drag through neighbouring letters to spell words of 3–8 letters. Four hidden pattern threads are woven into every board as paths; find one to weave its coloured thread onto the board, weave all four to complete the pattern (+200) and get a fresh board. A word that crosses a woven thread earns +10 per crossing. Star tiles (★) double a whole word, gold tiles (◆) double a letter, and chaining words without a miss raises the combo multiplier up to ×3. Keyboard and mouse/touch, with WebAudio bleeps and no network at all. The interface is bilingual (English / Tiếng Việt, L key or the language button), there is a quit button on every screen (Q key), and the dictionary holds 3,000 common English words.

## Controls

- **Mouse / touch:** drag through tiles, release to submit; click a button.
- **Keyboard:** arrow keys move the cursor, Enter adds a tile, Space submits, Backspace undoes a tile, H hints (15 s cooldown), P pauses, M toggles sound, L switches language, Q quits to the title screen.
- **Screens:** title → 90-second round → results. The countdown ends the round on its own; the board refreshes itself when it runs out of words.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

---

<sub>Entered on [make.fun](https://make.fun/?ref=k5kh69e2&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
