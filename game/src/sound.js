// Synthesised sound, no audio files: a kick thump, a referee's whistle and a
// goal cheer, all from the Web Audio API. Everything is guarded, so a browser
// without audio (or a screenshot run) simply stays silent.
export function createSfx(enabled) {
  let ctx = null;
  let on = enabled;

  function context() {
    if (ctx !== null) return ctx;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    } catch {
      return null;
    }
    return ctx;
  }

  // One note: an oscillator through a gain envelope that fades to silence.
  // `slideTo` bends the pitch down for the thump; `at` delays the note.
  function note({ freq, slideTo = null, dur, type, gain, at = 0 }) {
    const ac = context();
    if (ac === null || !on) return;
    try {
      const t0 = ac.currentTime + at;
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Silence is always acceptable.
    }
  }

  return {
    setEnabled(value) {
      on = value;
    },
    isEnabled() {
      return on;
    },
    /** Call from a user gesture at least once, so later sounds are allowed. */
    unlock() {
      const ac = context();
      if (ac !== null && ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
    },
    kick() {
      note({ freq: 150, slideTo: 55, dur: 0.1, type: 'sine', gain: 0.5 });
    },
    save() {
      note({ freq: 150, slideTo: 55, dur: 0.1, type: 'sine', gain: 0.5 });
      note({ freq: 520, dur: 0.08, type: 'triangle', gain: 0.18, at: 0.02 });
    },
    goal() {
      // A little rising cheer: C E G C.
      const cheer = [523, 659, 784, 1047];
      cheer.forEach((freq, i) => {
        note({ freq, dur: i === 3 ? 0.3 : 0.12, type: 'triangle', gain: 0.3, at: i * 0.1 });
      });
    },
    whistle(long) {
      note({ freq: 2350, dur: long ? 0.7 : 0.18, type: 'square', gain: 0.12 });
      if (long) note({ freq: 2350, dur: 0.5, type: 'square', gain: 0.12, at: 0.8 });
    },
  };
}
