// Synthesized sound only: every effect is an oscillator (or a short filtered noise burst)
// built in code, so the game ships no audio files and makes no network request. There is
// no human voice anywhere. Sounds start only after the player's first gesture, and M mutes.

export function createAudio() {
  let context = null;
  let muted = false;
  let birdTimer = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + when + dur);
    amp.gain.setValueAtTime(0, ctx.currentTime + when);
    amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  /** A soft splash: filtered noise made from a fast descending triangle wave. */
  function splash() {
    const ctx = ensure();
    if (!ctx || muted) return;
    tone(900, 0.18, 'triangle', 0.12, 0, 300);
    tone(1400, 0.12, 'sine', 0.08, 0.05, 500);
    tone(600, 0.2, 'triangle', 0.08, 0.08, 250);
  }

  /** A random bird chirp: two quick rising glissandi, high and quiet. */
  function chirp() {
    const base = 2200 + Math.random() * 1200;
    tone(base, 0.09, 'sine', 0.05, 0, base * 1.4);
    tone(base * 1.1, 0.08, 'sine', 0.04, 0.12, base * 1.6);
  }

  function startBirds() {
    if (birdTimer !== null) return;
    birdTimer = window.setInterval(() => {
      if (!muted && Math.random() < 0.6) chirp();
    }, 5000);
  }

  return {
    /** Call from the first user gesture so the browser allows audio. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startBirds();
    },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    plant() { tone(520, 0.1, 'sine', 0.12, 0, 780); },
    water() { splash(); },
    harvest() {
      tone(660, 0.12, 'sine', 0.12, 0);
      tone(880, 0.14, 'sine', 0.12, 0.09);
      tone(1320, 0.2, 'sine', 0.1, 0.18);
    },
    coin() {
      tone(988, 0.09, 'square', 0.06, 0);
      tone(1319, 0.16, 'square', 0.06, 0.08);
    },
    click() { tone(440, 0.05, 'sine', 0.07, 0); },
    pest() { tone(300, 0.08, 'sawtooth', 0.06, 0, 180); },
    denied() { tone(220, 0.12, 'square', 0.05, 0, 160); },
    day() {
      tone(523, 0.12, 'sine', 0.1, 0);
      tone(659, 0.12, 'sine', 0.1, 0.1);
      tone(784, 0.18, 'sine', 0.1, 0.2);
    },
    festival() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.16, 'triangle', 0.1, i * 0.11));
    },
  };
}
