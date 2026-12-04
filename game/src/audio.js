// Sound only: tiny WebAudio bleeps, no audio files, no network.
// Everything is guarded: in a headless screenshot run there is no gesture
// and no AudioContext, and the game must still paint.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    try {
      if (!context) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        context = new Ctor();
      }
      if (context.state === 'suspended') void context.resume();
      return context;
    } catch {
      return null;
    }
  }

  function tone(freq, seconds, type, gain, delay) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + (delay || 0);
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(gain || 0.08, t + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish: never break the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A tile joined the drag path. */
    select() {
      tone(620, 0.06, 'triangle', 0.05);
    },
    /** A valid word scored: a rising note per combo step. */
    good(combo) {
      const base = 523;
      tone(base, 0.1, 'sine', 0.09);
      tone(base * 1.25, 0.12, 'sine', 0.09, 0.07);
      if (combo >= 3) tone(base * 1.5, 0.16, 'sine', 0.09, 0.14);
    },
    /** Not a word (or too short, or already found). */
    bad() {
      tone(160, 0.16, 'sawtooth', 0.05);
    },
    /** A pattern thread was woven: a little arpeggio. */
    thread() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'sine', 0.08, i * 0.06));
    },
    /** The whole pattern completed: a short fanfare. */
    pattern() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, i * 0.08));
    },
    /** The clock's last ten seconds. */
    tick() {
      tone(880, 0.05, 'square', 0.03);
    },
  };
}
