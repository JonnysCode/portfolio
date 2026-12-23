// ─────────────────────────────────────────────────────────────────────────────
// Sound effects — all synthesized: wooden clicks, paper page flips, a soft
// whoosh for glides, the discovery chime, a secret twinkle, critter babble for
// speech bubbles, and the Swiss PostAuto three-tone horn (C♯–E–A).
//
// Short UI sounds sit a little under the forest bed (≈ −41 vs −39 LUFS); the
// discovery chime and the horn about 9–10 LU above it (≈ −30 / −29 LUFS
// momentary). node scripts/audio-tour.mjs measures each.
//
//   createSfx(ac, { out, reverb }) → play(name, opts)
// ─────────────────────────────────────────────────────────────────────────────
import { noiseBuffer, envelope, midi, rand } from './synth.js';

/** Noise the effects read: 2 s for the short ones, 6 s so every whoosh is a different stretch of air. */
export const SFX_NOISE = [['white', 2], ['pink', 2], ['brown', 2], ['pink', 6]];

export function createSfx(ac, { out, reverb }) {
  const wet = ac.createGain();
  wet.gain.value = 0.55;
  wet.connect(reverb);

  function osc(type, f, t, dest) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(dest);
    o.start(t);
    return o;
  }
  function gain(v = 0, dest = out) {
    const g = ac.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }
  function noise(t, dur, dest, kind = 'white') {
    const s = ac.createBufferSource();
    const seconds = dur > 1 ? 6 : 2;
    s.buffer = noiseBuffer(ac, kind, seconds);
    s.connect(dest);
    // a random point of the buffer that still leaves the whole sound to play
    s.start(t, Math.random() * Math.max(0, seconds - dur - 0.05));
    s.stop(t + dur + 0.05);
    return s;
  }

  /** A bell-ish tone: a sine with an inharmonic partial (music box / chime). */
  function bell(t, f, { peak = 0.2, decay = 1.2, dest = out, send = 0.4 } = {}) {
    const g = gain(0, dest);
    envelope(g.gain, t, { peak, attack: 0.003, decay });
    const o1 = osc('sine', f, t, g);
    const g2 = gain(0, g);
    envelope(g2.gain, t, { peak: 0.35, attack: 0.002, decay: decay * 0.35 });
    const o2 = osc('sine', f * 2.76, t, g2);
    if (send) {
      const s = gain(send, wet);
      g.connect(s);
    }
    o1.stop(t + decay + 0.1);
    o2.stop(t + decay + 0.1);
  }

  const SOUNDS = {
    // a small wooden tick
    click(t) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.22, attack: 0.001, decay: 0.07 });
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 3;
      bp.connect(g);
      noise(t, 0.06, bp);
      const g2 = gain(0);
      envelope(g2.gain, t, { peak: 0.12, attack: 0.001, decay: 0.05 });
      const o = osc('triangle', 900, t, g2);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.05);
      o.stop(t + 0.08);
    },
    // hover: a soft wooden "pok"
    pop(t) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.09, attack: 0.002, decay: 0.09 });
      const o = osc('sine', 520, t, g);
      o.frequency.exponentialRampToValueAtTime(880, t + 0.06);
      o.stop(t + 0.12);
    },
    // a secret under the cursor: three high glints
    twinkle(t) {
      [2093, 2794, 3520].forEach((f, i) => bell(t + i * 0.055, f * rand(0.99, 1.01), { peak: 0.032, decay: 0.5, send: 0.8 }));
    },
    // paper: a page turned in the journal
    page(t) {
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.4, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(4200, t + 0.22);
      bp.connect(g);
      noise(t, 0.35, bp, 'pink');
    },
    open(t) {
      SOUNDS.page(t);
    },
    close(t) {
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(3200, t);
      bp.frequency.exponentialRampToValueAtTime(700, t + 0.2);
      bp.connect(g);
      noise(t, 0.25, bp, 'pink');
      const g2 = gain(0);
      envelope(g2.gain, t + 0.16, { peak: 0.08, attack: 0.002, decay: 0.12 });
      const o = osc('sine', 140, t + 0.16, g2);
      o.frequency.exponentialRampToValueAtTime(70, t + 0.3);
      o.stop(t + 0.35);
    },
    // gliding between spots: a soft breath of air through the leaves — low and
    // dark, so it carries the move without becoming a rush of noise
    whoosh(t) {
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(220, t);
      bp.frequency.exponentialRampToValueAtTime(560, t + 0.6);
      bp.frequency.exponentialRampToValueAtTime(240, t + 1.7);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      bp.connect(lp).connect(g);
      noise(t, 1.8, bp, 'pink');
    },
    // a discovery: a little rising arpeggio of bells
    chime(t) {
      [72, 76, 79, 84, 88].forEach((n, i) => bell(t + i * 0.085, midi(n), { peak: 0.042 - i * 0.0038, decay: 1.6, send: 0.7 }));
    },
    // the Swiss PostAuto three-tone horn: C♯ – E – A (the "Dü-da-do")
    horn(t) {
      const notes = [
        [midi(73), 0, 0.42], // C♯5
        [midi(64), 0.5, 0.42], // E4
        [midi(69), 1.0, 0.85], // A4
      ];
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2.2;
      const g = gain(0);
      g.gain.value = 0.034;
      lp.connect(g);
      const s = gain(0.5, wet);
      g.connect(s);
      for (const [f, at, dur] of notes) {
        const t0 = t + at;
        const env = ac.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(1, t0 + 0.04);
        env.gain.setValueAtTime(0.85, t0 + dur - 0.06);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.08);
        env.connect(lp);
        // the brassy "blat": the filter opens on each attack
        lp.frequency.setValueAtTime(700, t0);
        lp.frequency.exponentialRampToValueAtTime(2600, t0 + 0.07);
        lp.frequency.exponentialRampToValueAtTime(1500, t0 + dur);
        for (const det of [-6, 0, 7]) {
          const o = osc('sawtooth', f, t0, env);
          o.detune.value = det;
          o.frequency.setValueAtTime(f * 0.97, t0);
          o.frequency.exponentialRampToValueAtTime(f, t0 + 0.05);
          o.stop(t0 + dur + 0.12);
        }
      }
    },
    // speech bubble: critter babble (a few voice blips)
    chirp(t) {
      const n = 3 + Math.floor(Math.random() * 3);
      const base = rand(420, 640);
      for (let i = 0; i < n; i++) {
        const t0 = t + i * rand(0.06, 0.09);
        const g = gain(0);
        envelope(g.gain, t0, { peak: 0.05, attack: 0.008, decay: 0.07 });
        const o = osc('triangle', base * rand(0.85, 1.35), t0, g);
        o.frequency.exponentialRampToValueAtTime(base * rand(0.9, 1.5), t0 + 0.06);
        o.stop(t0 + 0.1);
      }
    },
    step(t) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.06, attack: 0.002, decay: 0.08 });
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      lp.connect(g);
      noise(t, 0.1, lp, 'brown');
    },
  };

  // ── the playful things (src/play, src/scene/zinke.js) ─────────────────────
  Object.assign(SOUNDS, {
    // two pieces of wood meeting: a joint seating, a stone on a plank
    knock(t, { pitch = 1, gain: k = 1 } = {}) {
      for (const [f, p, d] of [[310, 0.2, 0.09], [742, 0.09, 0.05], [1480, 0.035, 0.03]]) {
        const g = gain(0);
        envelope(g.gain, t, { peak: p * k, attack: 0.001, decay: d });
        const o = osc('sine', f * pitch, t, g);
        o.frequency.exponentialRampToValueAtTime(f * pitch * 0.8, t + d);
        o.stop(t + d + 0.05);
      }
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.09 * k, attack: 0.001, decay: 0.03 });
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900;
      bp.Q.value = 1.4;
      bp.connect(g);
      noise(t, 0.04, bp);
    },
    // one pull of a dovetail saw
    saw(t, { dur = 0.16, gain: k = 1 } = {}) {
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * k, t + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(2100, t);
      bp.frequency.linearRampToValueAtTime(3100, t + dur);
      bp.connect(g);
      noise(t, dur + 0.05, bp);
    },
    // the bicycle bell: ding-a-ding
    bikebell(t) {
      for (const at of [0, 0.085, 0.17, 0.42, 0.505]) {
        bell(t + at, 2349, { peak: 0.07, decay: 0.7, send: 0.25 });
        bell(t + at, 3136, { peak: 0.03, decay: 0.45, send: 0.2 });
      }
    },
    // a mushroom cap underfoot
    boing(t, { pitch = 1 } = {}) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.16, attack: 0.004, decay: 0.42 });
      const o = osc('sine', 150 * pitch, t, g);
      o.frequency.exponentialRampToValueAtTime(420 * pitch, t + 0.12);
      o.frequency.exponentialRampToValueAtTime(250 * pitch, t + 0.4);
      const lfo = osc('sine', 19, t, gain(26, o.frequency));
      o.stop(t + 0.5);
      lfo.stop(t + 0.5);
    },
    // a stone (or a wheel) meeting water
    splash(t, { size = 1 } = {}) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.13 * size, attack: 0.004, decay: 0.12 + 0.24 * size });
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(2600, t);
      bp.frequency.exponentialRampToValueAtTime(700, t + 0.3);
      bp.connect(g);
      noise(t, 0.2 + 0.3 * size, bp, 'pink');
      const g2 = gain(0);
      envelope(g2.gain, t + 0.02, { peak: 0.09 * size, attack: 0.004, decay: 0.11 });
      const o = osc('sine', 340, t + 0.02, g2);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.12);
      o.stop(t + 0.2);
    },
    // one plate of the mushroom organ / a found acorn: a wooden bell at a MIDI note
    note(t, { midi: n = 72, peak = 0.11, decay = 1.1 } = {}) {
      bell(t, midi(n), { peak, decay, send: 0.5 });
      const g = gain(0);
      envelope(g.gain, t, { peak: peak * 0.6, attack: 0.002, decay: 0.12 });
      const o = osc('triangle', midi(n + 12), t, g);
      o.stop(t + 0.2);
    },
    acorn(t, { n = 0 } = {}) {
      const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98];
      bell(t, midi(scale[n % 12]), { peak: 0.09, decay: 0.7, send: 0.5 });
      bell(t + 0.07, midi(scale[n % 12] + 7), { peak: 0.07, decay: 1.1, send: 0.6 });
    },
    wrong(t) {
      [58, 52].forEach((n, i) => {
        const g = gain(0);
        envelope(g.gain, t + i * 0.13, { peak: 0.08, attack: 0.005, decay: 0.24 });
        const o = osc('triangle', midi(n), t + i * 0.13, g);
        o.stop(t + i * 0.13 + 0.3);
      });
    },
    // fanfare for the big finishes
    fanfare(t) {
      [[72, 0], [72, 0.13], [72, 0.26], [76, 0.39], [79, 0.62], [76, 0.8], [84, 0.98]].forEach(([n, at], i) => {
        bell(t + at, midi(n), { peak: 0.075, decay: i === 6 ? 2.4 : 0.6, send: 0.6 });
        bell(t + at, midi(n - 12), { peak: 0.04, decay: i === 6 ? 2 : 0.5, send: 0.4 });
      });
      [60, 67, 76].forEach((n) => bell(t + 0.98, midi(n), { peak: 0.05, decay: 2.6, send: 0.7 }));
    },
    // a firework far above the crown: a soft thump, then crackle
    firework(t) {
      const g = gain(0);
      envelope(g.gain, t, { peak: 0.2, attack: 0.004, decay: 0.55 });
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(110, t + 0.5);
      lp.connect(g);
      g.connect(gain(0.6, wet));
      noise(t, 0.6, lp, 'brown');
      for (let i = 0; i < 9; i++) {
        const t0 = t + 0.25 + Math.random() * 0.7;
        const c = gain(0);
        envelope(c.gain, t0, { peak: 0.02, attack: 0.001, decay: 0.03 });
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3000;
        hp.connect(c);
        noise(t0, 0.04, hp);
      }
    },
    // the snow globe turned over: a glassy shimmer going up (or down again)
    globe(t, { down = false } = {}) {
      const n = [79, 83, 86, 91, 95, 98];
      (down ? n.reverse() : n).forEach((m, i) => bell(t + i * 0.09, midi(m), { peak: 0.035, decay: 1.5, send: 0.9 }));
    },
    // the camera of the photo mode
    shutter(t) {
      for (const at of [0, 0.09]) {
        const g = gain(0);
        envelope(g.gain, t + at, { peak: 0.2, attack: 0.001, decay: 0.035 });
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = at ? 1500 : 2600;
        bp.Q.value = 1.2;
        bp.connect(g);
        noise(t + at, 0.05, bp);
      }
    },
  });

  /** play(name, { delay, …the sound's own options }) */
  return function play(name, { delay = 0, ...opts } = {}) {
    const fn = SOUNDS[name];
    if (!fn) return;
    fn(ac.currentTime + 0.01 + delay, opts);
  };
}
