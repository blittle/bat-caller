// The crickets, the owl, the hawk and the thunder are recordings (see tools/sounds.sh). All other sounds are made here.
// Bat calls are far too high for people to hear, so these are pitched down.
const LOOP = [0.5, 41.36]; // seconds into crickets.mp3 between which it repeats without a seam
const CRICKETS = 0.22, OWL = 0.8, THUNDER = 0.7, HAWK = 0.55;   // how loud each recording plays
import { lullaby } from "./music.js";
export function openSound() {
  let tune, ctx, out, hiss, air, wet, field, mains, hoots = [], claps = [], screams = [], calls = 0, muted = false;
  const env = (g, t, peak, attack, fall) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + fall); };
  const chain = (pan, g) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(out); };
  const sweep = (from, to, at, peak, length, pan = 0, type = "sine") => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
    env(g, at, peak, 0.002, length); o.connect(g); chain(pan, g); o.start(at); o.stop(at + length + 0.05);
  };
  const noise = (at, peak, length, freq, pan = 0) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.2;
    env(g, at, peak, 0.003, length); s.connect(f); f.connect(g); chain(pan, g); s.start(at, Math.random()); s.stop(at + length + 0.05);
  };
  const load = name => fetch(`sounds/${name}.mp3`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)));
  // The game plays on without a recording that fails to load.
  const recordings = () => {
    load("crickets").then(b => {
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; [s.loopStart, s.loopEnd] = LOOP;
      s.connect(field); s.start(0, LOOP[0] + Math.random() * 30);
    }).catch(e => console.warn("No crickets:", e));
    for (const i of [1, 2]) load("thunder-" + i).then(b => claps.push(b)).catch(e => console.warn("No thunder:", e));
    load("hawk").then(b => screams.push(b)).catch(e => console.warn("No hawk:", e));
    for (const i of [1, 2, 3]) load("owl-" + i).then(b => hoots.push(b)).catch(e => console.warn("No owl call:", e));
  };
  const on = f => (...a) => { if (ctx && ctx.state === "running") f(ctx.currentTime, ...a); };
  return {
    start() {
      if (ctx) { ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.7; out.connect(ctx.destination);
      hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      wind.buffer = hiss; wind.loop = true; f.type = "lowpass"; f.frequency.value = 420; g.gain.value = 0.035;
      wind.connect(f); f.connect(g); g.connect(out); wind.start(); air = g;
      const rain = ctx.createBufferSource(), h = ctx.createBiquadFilter(); wet = ctx.createGain();
      rain.buffer = hiss; rain.loop = true; h.type = "highpass"; h.frequency.value = 2600; wet.gain.value = 0;
      rain.connect(h); h.connect(wet); wet.connect(out); rain.start();
      field = ctx.createGain(); field.gain.value = 0; field.connect(out);
      // The datacenter: the drone of the mains, at twice 60 Hz and above, two motors a little out of tune, and rushing fans.
      mains = ctx.createGain(); mains.gain.value = 0; mains.connect(out);
      for (const [hz, loud, type] of [[120, 0.7, "sine"], [118.3, 0.5, "sine"], [240, 0.4, "triangle"], [237.1, 0.3, "triangle"], [487, 0.10, "sawtooth"]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = hz; v.gain.value = loud; o.connect(v); v.connect(mains); o.start(); }
      for (const [hz, loud, q] of [[330, 2.2, 0.5], [1250, 0.8, 0.8]]) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = hiss; s.loop = true; b.type = "bandpass"; b.frequency.value = hz; b.Q.value = q; v.gain.value = loud; s.connect(b); b.connect(v); v.connect(mains); s.start(0, loud % 1); }
      recordings();
    },
    rest: () => ctx?.suspend(),
    /** The tune for the pup's flight. Its first bar comes after `lead` seconds. */
    lullaby(lead) { tune?.stop(0.1); tune = ctx ? lullaby(ctx, out, lead) : null; },
    hushTune() { tune?.stop(); tune = null; },
    mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.7; return muted; },
    quiet: on((t, buzz) => sweep(5200, 3000, t, buzz ? 0.022 : 0.014, 0.012)),
    /** A call, then its echoes: each is { far, pan } with far in meters. */
    loud: on((t, loudness, echoes) => {
      sweep(7600, 2100, t, 0.10 + 0.16 * loudness, 0.055);
      for (const e of echoes) sweep(6000, 2000, t + 0.06 + e.far / 90, (0.075 * (0.4 + loudness)) / (1 + e.far / 9), 0.05, e.pan);
    }),
    /** Locked onto an insect, or still on the same one. */
    lock: on((t, same) => sweep(same ? 1500 : 1050, same ? 1600 : 1500, t + 0.05, 0.05, 0.05, 0, "triangle")),
    midge: on(t => noise(t, 0.12, 0.035, 3600)),
    moth: on(t => { noise(t, 0.3, 0.07, 1500); noise(t + 0.09, 0.22, 0.06, 1900); noise(t + 0.17, 0.16, 0.05, 1600); }),
    flutter: on((t, pan) => { for (let i = 0; i < 6; i++) noise(t + i * 0.035, 0.09, 0.02, 850, pan); }),
    /** Stop the drone at once, even while the sound rests. */
    hushMains() { if (mains) { mains.gain.cancelScheduledValues(0); mains.gain.setValueAtTime(0, ctx.currentTime); } },
    /** A floodlight switching on, somewhere to the side. */
    clunk: on((t, pan) => { noise(t, 0.3, 0.09, 260, pan); sweep(95, 60, t, 0.28, 0.16, pan); noise(t + 0.03, 0.05, 0.35, 2400, pan); }),
    /** The food was bad. */
    sick: on(t => { sweep(300, 170, t, 0.07, 0.7, 0, "triangle"); sweep(318, 176, t, 0.05, 0.75, 0, "triangle"); }),
    bump: on(t => { noise(t, 0.4, 0.12, 320); sweep(150, 60, t, 0.3, 0.12); }),
    pup: on((t, pan, near) => { for (let i = 0; i < 3; i++) sweep(2300, 3300 + i * 150, t + i * 0.13, 0.035 + 0.065 * near, 0.07, pan, "triangle"); }),
    /** How hard it rains and blows, from 0 to 1, how near sunrise is, and how high she flies in meters. Crickets go quiet in rain. */
    weather: on((t, rain, gust, dawn, height, life = 1, hum = 0) => {
      mains.gain.setTargetAtTime(hum, t, 0.4);
      field.gain.setTargetAtTime(CRICKETS * life * Math.max(0, 1 - 1.3 * rain) * (1 - 0.35 * gust) * (1 - 0.6 * dawn) / (1 + Math.max(0, height) / 30), t, 0.8);
      wet.gain.setTargetAtTime(rain * 0.05, t, 0.6); air.gain.setTargetAtTime(0.035 + gust * 0.10, t, 0.6); }),
    /** An owl's call from its perch. Farther ones are quieter and duller. */
    hoot: on((t, pan, near) => {
      if (!hoots.length) { [[0, 0.16], [0.32, 0.12], [0.5, 0.12], [0.85, 0.34], [1.35, 0.34]].forEach(([at, long]) => sweep(335, 300, t + at, 0.05 + 0.16 * near, long, pan)); return; }
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = hoots[calls++ % hoots.length]; f.type = "lowpass"; f.frequency.value = 500 + 900 * near; g.gain.value = OWL * (0.25 + 0.75 * near);
      s.connect(f); f.connect(g); chain(pan * 0.8, g); s.start(t);
    }),
    /** Her own calls coming back off the owl: higher and louder as it nears. */
    danger: on((t, pan, near) => { const f = 620 * 2.6 ** near; sweep(f, f * 0.82, t, 0.05 + 0.13 * near, 0.07, pan, "triangle"); sweep(f * 2, f * 1.7, t + 0.07, 0.015 + 0.04 * near, 0.09, pan); }),
    dodge: on((t, pan) => { noise(t, 0.3, 0.16, 1300, pan); noise(t + 0.06, 0.25, 0.22, 700, -pan); }),
    swoop: on((t, pan) => { noise(t, 0.35, 0.7, 500, pan); sweep(190, 95, t, 0.22, 0.5, pan, "triangle"); }),
    /** Thunder, some seconds from now. Far away, only the low rumble is left. */
    thunder: on((t, wait, pan, near) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = claps.length ? claps[Math.floor(Math.random() * claps.length)] : hiss;
      f.type = "lowpass"; f.frequency.value = (claps.length ? 260 : 90) * 14 ** near; g.gain.value = 0;
      const loud = THUNDER * (0.3 + 0.7 * near), at = t + wait;
      if (claps.length) g.gain.setValueAtTime(loud, at); else { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.9); }
      s.connect(f); f.connect(g); chain(pan, g); s.start(at);
    }),
    hawk: on((t, pan) => {
      if (!screams.length) { sweep(3300, 1900, t, 0.25, 1.1, pan, "sawtooth"); return; }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = screams[0]; g.gain.value = HAWK; s.connect(g); chain(pan * 0.7, g); s.start(t);
    }),
    home: on(t => [523, 659, 784].forEach((f, i) => sweep(f, f, t + i * 0.16, 0.09, 0.9))),
    lost: on(t => [330, 262].forEach((f, i) => sweep(f, f * 0.97, t + i * 0.3, 0.09, 1.1))),
  };
}
